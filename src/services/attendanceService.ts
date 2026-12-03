import {
  collection,
  doc,
  DocumentData,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  runTransaction,
  serverTimestamp,
  startAfter,
  Timestamp,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  AttendanceRecord,
  CafeAttendanceSettings,
  ManualAttendanceInput,
  PaginatedResult,
  Shift,
  UserAccount,
  VerificationMethod,
  WifiNetworkInfo,
} from '../types/models';
import {
  buildDateFromKeyAndTime,
  computeEarlyLeaveMinutes,
  computeLateMinutes,
  computeWorkedMinutes,
  getCurrentMonthKey,
  getMonthKeyFromDateKey,
  parseTimeToMinutes,
} from '../utils/attendance';
import {requireCafeId} from '../utils/formatters';
import {getTodayDateKey} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {normalizeBssid, normalizeSsid} from './wifiProvider';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function mapAttendanceDoc(
  id: string,
  data: DocumentData
): AttendanceRecord {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    workerUid: String(data.workerUid || ''),
    workerUsername: String(data.workerUsername || ''),
    workerFullName: String(data.workerFullName || ''),
    shiftId: String(data.shiftId || ''),
    shiftName: String(data.shiftName || ''),
    shiftStartTime: String(data.shiftStartTime || ''),
    shiftEndTime: String(data.shiftEndTime || ''),
    dateKey: String(data.dateKey || ''),
    monthKey: String(data.monthKey || ''),
    checkInAt: toDate(data.checkInAt),
    checkOutAt: toDate(data.checkOutAt),
    verificationMethod: (data.verificationMethod || 'wifi_mock') as VerificationMethod,
    ssid: String(data.ssid || ''),
    bssid: normalizeBssid(String(data.bssid || '')),
    isMock: Boolean(data.isMock),
    lateMinutes: Number(data.lateMinutes || 0),
    earlyLeaveMinutes: Number(data.earlyLeaveMinutes || 0),
    workedMinutes: Number(data.workedMinutes || 0),
    isManualEdit: Boolean(data.isManualEdit),
    manualEditReason: String(data.manualEditReason || ''),
    editedByUid: String(data.editedByUid || ''),
    editedByUsername: String(data.editedByUsername || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function sortAttendanceDesc(records: AttendanceRecord[]): AttendanceRecord[] {
  return records.sort((a, b) => {
    const aMs = a.checkInAt?.getTime() || a.createdAt?.getTime() || 0;
    const bMs = b.checkInAt?.getTime() || b.createdAt?.getTime() || 0;
    return bMs - aMs;
  });
}

function isMissingIndexError(error: unknown): boolean {
  const code = (error as {code?: string})?.code || '';
  const msg = (error as {message?: string})?.message || '';
  return code === 'failed-precondition' || msg.includes('index');
}

function mergeAttendanceLists(
  monthRecords: AttendanceRecord[],
  openRecords: AttendanceRecord[]
): AttendanceRecord[] {
  const byId = new Map<string, AttendanceRecord>();
  for (const r of openRecords) {
    byId.set(r.id, r);
  }
  for (const r of monthRecords) {
    byId.set(r.id, r);
  }
  return sortAttendanceDesc(Array.from(byId.values()));
}

let cachedServerOffsetMs = 0;
let cachedOffsetFetchedAt = 0;
const OFFSET_CACHE_TTL_MS = 10 * 60 * 1000;

async function getServerAlignedNow(): Promise<Date> {
  const nowMs = Date.now();
  if (cachedOffsetFetchedAt > 0 && nowMs - cachedOffsetFetchedAt < OFFSET_CACHE_TTL_MS) {
    return new Date(nowMs + cachedServerOffsetMs);
  }

  try {
    if (auth.currentUser) {
      const tokenRes = await auth.currentUser.getIdTokenResult(true);
      const issuedMs = Date.parse(tokenRes.issuedAtTime);
      if (Number.isFinite(issuedMs) && issuedMs > 0) {
        cachedServerOffsetMs = issuedMs - Date.now();
        cachedOffsetFetchedAt = Date.now();
        return new Date(Date.now() + cachedServerOffsetMs);
      }
    }
  } catch {
    // Fallback below
  }

  try {
    if (typeof window !== 'undefined' && /^https?:$/.test(window.location.protocol)) {
      const resp = await fetch(window.location.origin + '/', {
        method: 'HEAD',
        cache: 'no-store',
      });
      const dateHeader = resp.headers.get('date');
      if (dateHeader) {
        const headerMs = Date.parse(dateHeader);
        if (Number.isFinite(headerMs) && headerMs > 0) {
          cachedServerOffsetMs = headerMs - Date.now();
          cachedOffsetFetchedAt = Date.now();
          return new Date(Date.now() + cachedServerOffsetMs);
        }
      }
    }
  } catch {
    // Use local clock as last resort
  }

  return new Date();
}

export function subscribeToAllAttendance(
  cafeId: string,
  onData: (records: AttendanceRecord[]) => void,
  onError?: (err: Error) => void,
  monthKey: string = getCurrentMonthKey()
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'attendance';
  let monthRecords: AttendanceRecord[] = [];
  let openRecords: AttendanceRecord[] = [];
  let monthReady = false;

  const emit = () => {
    if (!monthReady) return;
    onData(mergeAttendanceLists(monthRecords, openRecords));
  };

  let monthUnsub: Unsubscribe = () => {};
  let openUnsub: Unsubscribe = () => {};
  let monthFallbackUsed = false;
  let openFallbackUsed = false;
  let disposed = false;

  const attachMonthFallback = () => {
    if (disposed) return;
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    monthUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        monthRecords = sortAttendanceDesc(
          snapshot.docs
            .map((d) => mapAttendanceDoc(d.id, d.data()))
            .filter((r) => r.monthKey === monthKey)
        );
        monthReady = true;
        emit();
      },
      (error) => {
        if (onError) onError(error);
        else handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  };

  const attachOpenFallback = () => {
    if (disposed) return;
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    openUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        openRecords = snapshot.docs
          .map((d) => mapAttendanceDoc(d.id, d.data()))
          .filter((r) => r.checkOutAt === null);
        emit();
      },
      () => {
        // Primary month listener handles surfaceable permission/network errors
      }
    );
  };

  const qMonthIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('monthKey', '==', monthKey),
    orderBy('checkInAt', 'desc')
  );

  monthUnsub = onSnapshot(
    qMonthIndexed,
    (snapshot) => {
      monthRecords = snapshot.docs.map((d) => mapAttendanceDoc(d.id, d.data()));
      monthReady = true;
      emit();
    },
    (error) => {
      if (!monthFallbackUsed && isMissingIndexError(error)) {
        monthFallbackUsed = true;
        monthUnsub();
        attachMonthFallback();
        return;
      }
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  const qOpenIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('checkOutAt', '==', null)
  );

  openUnsub = onSnapshot(
    qOpenIndexed,
    (snapshot) => {
      openRecords = snapshot.docs.map((d) => mapAttendanceDoc(d.id, d.data()));
      emit();
    },
    (error) => {
      if (!openFallbackUsed && isMissingIndexError(error)) {
        openFallbackUsed = true;
        openUnsub();
        attachOpenFallback();
      }
    }
  );

  return () => {
    disposed = true;
    monthUnsub();
    openUnsub();
  };
}

export function subscribeToWorkerAttendance(
  cafeId: string,
  workerUid: string,
  onData: (records: AttendanceRecord[]) => void,
  onError?: (err: Error) => void,
  monthKey: string = getCurrentMonthKey()
): Unsubscribe {
  if (!cafeId || !workerUid) {
    onData([]);
    return () => {};
  }
  const path = 'attendance';
  let monthRecords: AttendanceRecord[] = [];
  let openRecords: AttendanceRecord[] = [];
  let monthReady = false;

  const emit = () => {
    if (!monthReady) return;
    onData(mergeAttendanceLists(monthRecords, openRecords));
  };

  let monthUnsub: Unsubscribe = () => {};
  let openUnsub: Unsubscribe = () => {};
  let monthFallbackUsed = false;
  let openFallbackUsed = false;
  let disposed = false;

  const attachMonthFallback = () => {
    if (disposed) return;
    const qFallback = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('workerUid', '==', workerUid)
    );
    monthUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        monthRecords = sortAttendanceDesc(
          snapshot.docs
            .map((d) => mapAttendanceDoc(d.id, d.data()))
            .filter((r) => r.monthKey === monthKey || r.checkOutAt === null)
        );
        monthReady = true;
        emit();
      },
      (error) => {
        if (onError) onError(error);
        else handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  };

  const attachOpenFallback = () => {
    if (disposed) return;
    const qFallback = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('workerUid', '==', workerUid)
    );
    openUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        openRecords = snapshot.docs
          .map((d) => mapAttendanceDoc(d.id, d.data()))
          .filter((r) => r.checkOutAt === null);
        emit();
      },
      () => {
        // Primary month listener handles surfaceable permission/network errors
      }
    );
  };

  const qMonthIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('workerUid', '==', workerUid),
    where('monthKey', '==', monthKey),
    orderBy('checkInAt', 'desc')
  );

  monthUnsub = onSnapshot(
    qMonthIndexed,
    (snapshot) => {
      monthRecords = snapshot.docs.map((d) => mapAttendanceDoc(d.id, d.data()));
      monthReady = true;
      emit();
    },
    (error) => {
      if (!monthFallbackUsed && isMissingIndexError(error)) {
        monthFallbackUsed = true;
        monthUnsub();
        attachMonthFallback();
        return;
      }
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  const qOpenIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('workerUid', '==', workerUid),
    where('checkOutAt', '==', null)
  );

  openUnsub = onSnapshot(
    qOpenIndexed,
    (snapshot) => {
      openRecords = snapshot.docs.map((d) => mapAttendanceDoc(d.id, d.data()));
      emit();
    },
    (error) => {
      if (!openFallbackUsed && isMissingIndexError(error)) {
        openFallbackUsed = true;
        openUnsub();
        attachOpenFallback();
      }
    }
  );

  return () => {
    disposed = true;
    monthUnsub();
    openUnsub();
  };
}

export async function fetchAttendancePage(params: {
  cafeId: string;
  dateKey?: string;
  workerUid?: string;
  shiftId?: string;
  pageSize?: number;
  cursor?: unknown | null;
}): Promise<PaginatedResult<AttendanceRecord>> {
  const {cafeId, dateKey = '', workerUid = 'all', shiftId = 'all', pageSize = 30, cursor = null} = params;
  if (!cafeId || !auth.currentUser) {
    return {items: [], hasMore: false, lastDoc: null};
  }
  const path = 'attendance';

  try {
    const constraints: QueryConstraint[] = [where('cafeId', '==', cafeId)];
    if (dateKey) {
      constraints.push(where('dateKey', '==', dateKey));
    }
    constraints.push(orderBy('checkInAt', 'desc'));
    if (cursor) {
      constraints.push(startAfter(cursor as QueryDocumentSnapshot));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    let items = docs.map((d) => mapAttendanceDoc(d.id, d.data()));
    if (workerUid !== 'all') items = items.filter((r) => r.workerUid === workerUid);
    if (shiftId !== 'all') items = items.filter((r) => r.shiftId === shiftId);
    return {
      items,
      hasMore,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      let list = sortAttendanceDesc(snap.docs.map((d) => mapAttendanceDoc(d.id, d.data())));
      if (dateKey) list = list.filter((r) => r.dateKey === dateKey);
      if (workerUid !== 'all') list = list.filter((r) => r.workerUid === workerUid);
      if (shiftId !== 'all') list = list.filter((r) => r.shiftId === shiftId);
      return {items: list, hasMore: false, lastDoc: null};
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAttendanceByMonth(
  cafeId: string,
  monthKey: string
): Promise<AttendanceRecord[]> {
  if (!cafeId || !auth.currentUser) return [];
  const path = 'attendance';
  try {
    const qIndexed = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('monthKey', '==', monthKey),
      orderBy('checkInAt', 'desc')
    );
    const snap = await getDocs(qIndexed);
    return snap.docs.map((d) => mapAttendanceDoc(d.id, d.data()));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      return sortAttendanceDesc(
        snap.docs
          .map((d) => mapAttendanceDoc(d.id, d.data()))
          .filter((r) => r.monthKey === monthKey)
      );
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function checkInWorkerTransaction(params: {
  worker: UserAccount;
  shift: Shift | null;
  networkInfo: WifiNetworkInfo;
  settings: CafeAttendanceSettings;
  isMock: boolean;
}): Promise<string> {
  const {worker, shift, networkInfo, settings, isMock} = params;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('OFFLINE_NOT_ALLOWED');
  }
  const cafeId = requireCafeId(worker.cafeId);
  const now = await getServerAlignedNow();
  const dateKey = getTodayDateKey(now);
  const monthKey = getMonthKeyFromDateKey(dateKey);

  const ssid = normalizeSsid(networkInfo.ssid).slice(0, 64);
  const bssid = normalizeBssid(networkInfo.bssid).slice(0, 32);

  if (!ssid || !bssid) {
    throw new Error('WIFI_REQUIRED');
  }

  const attendanceRef = doc(collection(db, 'attendance'));
  const lockRef = doc(db, 'attendanceLocks', worker.uid);

  await runTransaction(db, async (tx) => {
    const [lockSnap, userSnap] = await Promise.all([
      tx.get(lockRef),
      tx.get(doc(db, 'users', worker.uid)),
    ]);
    if (lockSnap.exists()) {
      throw new Error('ALREADY_CHECKED_IN');
    }

    const resolvedShiftId = userSnap.exists()
      ? String(userSnap.data().shiftId || '').slice(0, 128)
      : (worker.shiftId || '').slice(0, 128);

    let shiftName = '';
    let shiftStartTime = '';
    let shiftEndTime = '';
    if (resolvedShiftId) {
      const shiftSnap = await tx.get(doc(db, 'shifts', resolvedShiftId));
      if (shiftSnap.exists()) {
        const sData = shiftSnap.data();
        shiftName = String(sData.name || '').slice(0, 60);
        shiftStartTime = String(sData.startTime || '').slice(0, 5);
        shiftEndTime = String(sData.endTime || '').slice(0, 5);
      } else if (shift && shift.id === resolvedShiftId) {
        shiftName = (shift.name || '').slice(0, 60);
        shiftStartTime = (shift.startTime || '').slice(0, 5);
        shiftEndTime = (shift.endTime || '').slice(0, 5);
      }
    }

    const lateMinutes = shiftStartTime
      ? computeLateMinutes(now, dateKey, shiftStartTime, settings.lateToleranceMinutes)
      : 0;

    tx.set(attendanceRef, {
      id: attendanceRef.id,
      cafeId,
      workerUid: worker.uid,
      workerUsername: worker.username.slice(0, 60),
      workerFullName: worker.fullName.slice(0, 100),
      shiftId: resolvedShiftId,
      shiftName,
      shiftStartTime,
      shiftEndTime,
      dateKey,
      monthKey,
      checkInAt: serverTimestamp(),
      checkOutAt: null,
      verificationMethod: isMock ? 'wifi_mock' : 'wifi_capacitor',
      ssid,
      bssid,
      isMock: Boolean(isMock),
      lateMinutes: Math.round(lateMinutes),
      earlyLeaveMinutes: 0,
      workedMinutes: 0,
      isManualEdit: false,
      manualEditReason: '',
      editedByUid: '',
      editedByUsername: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    tx.set(lockRef, {
      workerUid: worker.uid,
      cafeId,
      attendanceId: attendanceRef.id,
      checkInAt: serverTimestamp(),
    });
  });

  return attendanceRef.id;
}

export async function checkOutWorkerTransaction(params: {
  worker: UserAccount;
  openRecord: AttendanceRecord;
  shift: Shift | null;
  settings: CafeAttendanceSettings;
}): Promise<void> {
  const {worker, openRecord, shift, settings} = params;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('OFFLINE_NOT_ALLOWED');
  }
  const now = await getServerAlignedNow();
  const attendanceRef = doc(db, 'attendance', openRecord.id);
  const lockRef = doc(db, 'attendanceLocks', worker.uid);

  await runTransaction(db, async (tx) => {
    const [attSnap, lockSnap] = await Promise.all([
      tx.get(attendanceRef),
      tx.get(lockRef),
    ]);

    if (!attSnap.exists()) {
      throw new Error('RECORD_NOT_FOUND');
    }

    const cafeId = requireCafeId(worker.cafeId);
    const attData = attSnap.data();
    if (String(attData.cafeId || '') !== cafeId) {
      throw new Error('CROSS_TENANT_ACCESS_DENIED');
    }
    if (attData.checkOutAt !== null) {
      throw new Error('ALREADY_CHECKED_OUT');
    }

    const checkInDate = toDate(attData.checkInAt) || openRecord.checkInAt || now;
    const shiftStart = String(attData.shiftStartTime || openRecord.shiftStartTime || shift?.startTime || '');
    const shiftEnd = String(attData.shiftEndTime || openRecord.shiftEndTime || shift?.endTime || '');

    const workedMinutes = computeWorkedMinutes(checkInDate, now);
    const earlyLeaveMinutes =
      shiftStart && shiftEnd
        ? computeEarlyLeaveMinutes(
            now,
            String(attData.dateKey || openRecord.dateKey),
            shiftStart,
            shiftEnd,
            settings.earlyLeaveToleranceMinutes
          )
        : 0;

    tx.update(attendanceRef, {
      checkOutAt: serverTimestamp(),
      workedMinutes: Math.round(workedMinutes),
      earlyLeaveMinutes: Math.round(earlyLeaveMinutes),
      updatedAt: serverTimestamp(),
    });

    if (lockSnap.exists()) {
      tx.delete(lockRef);
    }
  });
}

function resolveManualDates(
  dateKey: string,
  checkInTime: string,
  checkOutTime: string
): {checkInDate: Date; checkOutDate: Date | null} {
  const checkInDate = buildDateFromKeyAndTime(dateKey, checkInTime);
  if (!checkOutTime.trim()) {
    return {checkInDate, checkOutDate: null};
  }
  const checkOutDate = buildDateFromKeyAndTime(dateKey, checkOutTime);
  const inMin = parseTimeToMinutes(checkInTime);
  const outMin = parseTimeToMinutes(checkOutTime);
  if (inMin !== null && outMin !== null && outMin <= inMin) {
    checkOutDate.setDate(checkOutDate.getDate() + 1);
  }
  return {checkInDate, checkOutDate};
}

export async function adminCreateManualAttendance(params: {
  adminUser: UserAccount;
  targetWorker: UserAccount;
  shift: Shift | null;
  input: ManualAttendanceInput;
  settings: CafeAttendanceSettings;
}): Promise<string> {
  const {adminUser, targetWorker, shift, input, settings} = params;
  const reason = input.reason.trim();
  if (reason.length < 2) {
    throw new Error('REASON_REQUIRED');
  }

  const cafeId = requireCafeId(adminUser.cafeId);
  if (targetWorker.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const monthKey = getMonthKeyFromDateKey(input.dateKey);
  const {checkInDate, checkOutDate} = resolveManualDates(
    input.dateKey,
    input.checkInTime,
    input.checkOutTime
  );

  const shiftStartTime = shift?.startTime || '';
  const shiftEndTime = shift?.endTime || '';
  const lateMinutes = shiftStartTime
    ? computeLateMinutes(
        checkInDate,
        input.dateKey,
        shiftStartTime,
        settings.lateToleranceMinutes
      )
    : 0;
  const earlyLeaveMinutes =
    checkOutDate && shiftStartTime && shiftEndTime
      ? computeEarlyLeaveMinutes(
          checkOutDate,
          input.dateKey,
          shiftStartTime,
          shiftEndTime,
          settings.earlyLeaveToleranceMinutes
        )
      : 0;
  const workedMinutes = checkOutDate
    ? computeWorkedMinutes(checkInDate, checkOutDate)
    : 0;

  const attendanceRef = doc(collection(db, 'attendance'));
  const lockRef = doc(db, 'attendanceLocks', targetWorker.uid);
  const auditRef = createAuditDocRef();

  await runTransaction(db, async (tx) => {
    const lockSnap = await tx.get(lockRef);
    if (!checkOutDate && lockSnap.exists()) {
      throw new Error('ALREADY_CHECKED_IN');
    }

    tx.set(attendanceRef, {
      id: attendanceRef.id,
      cafeId,
      workerUid: targetWorker.uid,
      workerUsername: targetWorker.username.slice(0, 60),
      workerFullName: targetWorker.fullName.slice(0, 100),
      shiftId: (shift?.id || targetWorker.shiftId || '').slice(0, 128),
      shiftName: (shift?.name || '').slice(0, 60),
      shiftStartTime: shiftStartTime.slice(0, 5),
      shiftEndTime: shiftEndTime.slice(0, 5),
      dateKey: input.dateKey,
      monthKey,
      checkInAt: Timestamp.fromDate(checkInDate),
      checkOutAt: checkOutDate ? Timestamp.fromDate(checkOutDate) : null,
      verificationMethod: 'manual_admin',
      ssid: 'MANUAL',
      bssid: 'ADMIN',
      isMock: false,
      lateMinutes: Math.round(lateMinutes),
      earlyLeaveMinutes: Math.round(earlyLeaveMinutes),
      workedMinutes: Math.round(workedMinutes),
      isManualEdit: true,
      manualEditReason: reason.slice(0, 300),
      editedByUid: adminUser.uid,
      editedByUsername: adminUser.username.slice(0, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (!checkOutDate) {
      tx.set(lockRef, {
        workerUid: targetWorker.uid,
        cafeId,
        attendanceId: attendanceRef.id,
        checkInAt: Timestamp.fromDate(checkInDate),
      });
    }

    tx.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'MANUAL_ATTENDANCE_CREATE',
        targetUid: targetWorker.uid,
        targetUsername: targetWorker.username,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `${input.dateKey} ${input.checkInTime}-${input.checkOutTime || 'open'} | ${reason}`,
      })
    );
  });

  return attendanceRef.id;
}

export async function adminUpdateManualAttendance(params: {
  adminUser: UserAccount;
  existingRecord: AttendanceRecord;
  shift: Shift | null;
  input: ManualAttendanceInput;
  settings: CafeAttendanceSettings;
}): Promise<void> {
  const {adminUser, existingRecord, shift, input, settings} = params;
  const reason = input.reason.trim();
  if (reason.length < 2) {
    throw new Error('REASON_REQUIRED');
  }

  const cafeId = requireCafeId(adminUser.cafeId);
  if (existingRecord.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const monthKey = getMonthKeyFromDateKey(input.dateKey);
  const {checkInDate, checkOutDate} = resolveManualDates(
    input.dateKey,
    input.checkInTime,
    input.checkOutTime
  );

  const shiftStartTime = existingRecord.shiftStartTime || shift?.startTime || '';
  const shiftEndTime = existingRecord.shiftEndTime || shift?.endTime || '';
  const lateMinutes = shiftStartTime
    ? computeLateMinutes(
        checkInDate,
        input.dateKey,
        shiftStartTime,
        settings.lateToleranceMinutes
      )
    : 0;
  const earlyLeaveMinutes =
    checkOutDate && shiftStartTime && shiftEndTime
      ? computeEarlyLeaveMinutes(
          checkOutDate,
          input.dateKey,
          shiftStartTime,
          shiftEndTime,
          settings.earlyLeaveToleranceMinutes
        )
      : 0;
  const workedMinutes = checkOutDate
    ? computeWorkedMinutes(checkInDate, checkOutDate)
    : 0;

  const attendanceRef = doc(db, 'attendance', existingRecord.id);
  const lockRef = doc(db, 'attendanceLocks', existingRecord.workerUid);
  const auditRef = createAuditDocRef();

  await runTransaction(db, async (tx) => {
    const [attSnap, lockSnap] = await Promise.all([
      tx.get(attendanceRef),
      tx.get(lockRef),
    ]);
    if (!attSnap.exists()) {
      throw new Error('RECORD_NOT_FOUND');
    }
    if (String(attSnap.data().cafeId || '') !== cafeId) {
      throw new Error('CROSS_TENANT_ACCESS_DENIED');
    }

    tx.update(attendanceRef, {
      dateKey: input.dateKey,
      monthKey,
      checkInAt: Timestamp.fromDate(checkInDate),
      checkOutAt: checkOutDate ? Timestamp.fromDate(checkOutDate) : null,
      lateMinutes: Math.round(lateMinutes),
      earlyLeaveMinutes: Math.round(earlyLeaveMinutes),
      workedMinutes: Math.round(workedMinutes),
      isManualEdit: true,
      manualEditReason: reason.slice(0, 300),
      editedByUid: adminUser.uid,
      editedByUsername: adminUser.username.slice(0, 60),
      updatedAt: serverTimestamp(),
    });

    if (checkOutDate) {
      if (lockSnap.exists() && lockSnap.data().attendanceId === existingRecord.id) {
        tx.delete(lockRef);
      }
    } else {
      tx.set(lockRef, {
        workerUid: existingRecord.workerUid,
        cafeId,
        attendanceId: existingRecord.id,
        checkInAt: Timestamp.fromDate(checkInDate),
      });
    }

    tx.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'MANUAL_ATTENDANCE_UPDATE',
        targetUid: existingRecord.workerUid,
        targetUsername: existingRecord.workerUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `${input.dateKey} ${input.checkInTime}-${input.checkOutTime || 'open'} | ${reason}`,
      })
    );
  });
}

export async function adminDeleteManualAttendance(params: {
  adminUser: UserAccount;
  record: AttendanceRecord;
  reason: string;
}): Promise<void> {
  const {adminUser, record, reason} = params;
  const trimmedReason = reason.trim();
  if (trimmedReason.length < 2) {
    throw new Error('REASON_REQUIRED');
  }

  const cafeId = requireCafeId(adminUser.cafeId);
  if (record.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const attendanceRef = doc(db, 'attendance', record.id);
  const lockRef = doc(db, 'attendanceLocks', record.workerUid);
  const auditRef = createAuditDocRef();

  await runTransaction(db, async (tx) => {
    const lockSnap = await tx.get(lockRef);

    tx.delete(attendanceRef);

    if (lockSnap.exists() && lockSnap.data().attendanceId === record.id) {
      tx.delete(lockRef);
    }

    tx.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'MANUAL_ATTENDANCE_DELETE',
        targetUid: record.workerUid,
        targetUsername: record.workerUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `${record.dateKey} | ${trimmedReason}`,
      })
    );
  });
}
