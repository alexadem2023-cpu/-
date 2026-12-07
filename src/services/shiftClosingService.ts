import {
  collection,
  doc,
  DocumentData,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  CafeAttendanceSettings,
  Order,
  Shift,
  ShiftClosing,
  ShiftClosingInput,
  UserAccount,
} from '../types/models';
import {getMonthKeyFromDateKey} from '../utils/attendance';
import {requireCafeId} from '../utils/formatters';
import {getTodayDateKey, roundTND} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {
  buildNotificationPayload,
  createNotificationDocRef,
} from './notificationService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

function isMissingIndexError(error: unknown): boolean {
  const code = (error as {code?: string})?.code || '';
  const msg = (error as {message?: string})?.message || '';
  return code === 'failed-precondition' || msg.includes('index');
}

export function getShiftKeyForUser(worker: UserAccount): string {
  return worker.shiftId ? worker.shiftId : `worker_${worker.uid}`;
}

export function getShiftClosingId(
  cafeId: string,
  shiftKey: string,
  dateKey: string
): string {
  return `${cafeId}_${shiftKey}_${dateKey}`;
}

export function mapShiftClosingDoc(id: string, data: DocumentData): ShiftClosing {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    dateKey: String(data.dateKey || ''),
    monthKey: String(data.monthKey || ''),
    shiftId: String(data.shiftId || ''),
    shiftKey: String(data.shiftKey || ''),
    shiftName: String(data.shiftName || ''),
    workerUid: String(data.workerUid || ''),
    workerUsername: String(data.workerUsername || ''),
    workerFullName: String(data.workerFullName || ''),
    expectedCash: Number(data.expectedCash || 0),
    actualCash: Number(data.actualCash || 0),
    difference: Number(data.difference || 0),
    ordersCount: Number(data.ordersCount || 0),
    note: String(data.note || ''),
    isAdminEdited: Boolean(data.isAdminEdited),
    editReason: String(data.editReason || ''),
    editedByUid: String(data.editedByUid || ''),
    editedByUsername: String(data.editedByUsername || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function computeExpectedCashForShift(
  orders: Order[],
  worker: UserAccount,
  dateKey: string = getTodayDateKey()
): {expectedCash: number; ordersCount: number} {
  let expectedCash = 0;
  let ordersCount = 0;

  for (const order of orders) {
    if (worker.cafeId && order.cafeId && order.cafeId !== worker.cafeId) continue;
    if (order.dateKey !== dateKey) continue;
    if (order.status !== 'completed') continue;
    if (order.paymentMethod === 'credit') continue;
    if (worker.shiftId) {
      if (order.shiftId !== worker.shiftId) continue;
    } else if (order.workerUid !== worker.uid) {
      continue;
    }
    expectedCash = roundTND(expectedCash + Number(order.totalAmount || 0));
    ordersCount += 1;
  }

  return {expectedCash, ordersCount};
}

export function subscribeToAllShiftClosings(
  cafeId: string,
  onData: (closings: ShiftClosing[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'shiftClosings';
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    orderBy('dateKey', 'desc'),
    limit(150)
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    activeUnsub = onSnapshot(
      qFallback,
      (snap) => {
        const list = snap.docs
          .map((d) => mapShiftClosingDoc(d.id, d.data()))
          .sort((a, b) => {
            const cmp = b.dateKey.localeCompare(a.dateKey);
            if (cmp !== 0) return cmp;
            return (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
          })
          .slice(0, 150);
        onData(list);
      },
      (err) => {
        if (onError) onError(err);
        else handleFirestoreError(err, OperationType.LIST, path);
      }
    );
  };

  activeUnsub = onSnapshot(
    qIndexed,
    (snap) => {
      onData(snap.docs.map((d) => mapShiftClosingDoc(d.id, d.data())));
    },
    (err) => {
      if (!fallbackUsed && isMissingIndexError(err)) {
        fallbackUsed = true;
        activeUnsub();
        attachFallback();
        return;
      }
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, path);
    }
  );

  return () => activeUnsub();
}

export function subscribeToWorkerTodayShiftClosing(
  worker: UserAccount,
  onData: (closing: ShiftClosing | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!worker.cafeId || !worker.uid) {
    onData(null);
    return () => {};
  }
  const cafeId = worker.cafeId;
  const shiftKey = getShiftKeyForUser(worker);
  const dateKey = getTodayDateKey();
  const closingId = getShiftClosingId(cafeId, shiftKey, dateKey);
  const path = `shiftClosings/${closingId}`;

  return onSnapshot(
    doc(db, 'shiftClosings', closingId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
      } else {
        onData(mapShiftClosingDoc(snap.id, snap.data()));
      }
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, path);
    }
  );
}

export async function createShiftClosing(params: {
  worker: UserAccount;
  shift: Shift | null;
  orders: Order[];
  settings: CafeAttendanceSettings;
  input: ShiftClosingInput;
  dateKey?: string;
}): Promise<ShiftClosing> {
  const {worker, shift, orders, settings, input} = params;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('OFFLINE_NOT_ALLOWED');
  }

  const cafeId = requireCafeId(worker.cafeId);
  const dateKey = params.dateKey || getTodayDateKey();
  const monthKey = getMonthKeyFromDateKey(dateKey);
  const shiftId = worker.shiftId || '';
  const shiftKey = getShiftKeyForUser(worker);
  const closingId = getShiftClosingId(cafeId, shiftKey, dateKey);
  const closingRef = doc(db, 'shiftClosings', closingId);

  const {expectedCash, ordersCount} = computeExpectedCashForShift(
    orders,
    worker,
    dateKey
  );
  const actualCash = roundTND(
    Math.max(0, Math.min(10000000, Number(input.actualCash) || 0))
  );
  const difference = roundTND(actualCash - expectedCash);
  const cleanNote = input.note.trim().slice(0, 300);
  const shiftName = (shift?.name || '').slice(0, 60);

  try {
    await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(closingRef);
      if (existingSnap.exists()) {
        throw new Error('ALREADY_CLOSED');
      }

      const now = serverTimestamp();
      tx.set(closingRef, {
        id: closingId,
        cafeId,
        dateKey,
        monthKey,
        shiftId,
        shiftKey,
        shiftName,
        workerUid: worker.uid,
        workerUsername: worker.username.slice(0, 60),
        workerFullName: worker.fullName.slice(0, 100),
        expectedCash,
        actualCash,
        difference,
        ordersCount,
        note: cleanNote,
        isAdminEdited: false,
        editReason: '',
        editedByUid: '',
        editedByUsername: '',
        createdAt: now,
        updatedAt: now,
      });

      const threshold = Math.max(0, Number(settings.shiftClosingDiffThreshold ?? 5));
      if (Math.abs(difference) > threshold) {
        const notifRef = createNotificationDocRef();
        tx.set(
          notifRef,
          buildNotificationPayload({
            id: notifRef.id,
            cafeId,
            recipientRole: 'admin',
            type: 'shift_closing_diff',
            targetTab: 'shiftClosings',
            referenceId: closingId,
            actorName: worker.fullName || worker.username,
            itemName: shiftName,
            amount: difference,
            dateKey,
            createdByUid: worker.uid,
          })
        );
      }

      const auditRef = createAuditDocRef();
      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'CREATE_SHIFT_CLOSING',
          targetUid: closingId,
          targetUsername: shiftName || worker.username,
          performedByUid: worker.uid,
          performedByUsername: worker.username,
          details: `Closed shift ${dateKey}: expected=${expectedCash.toFixed(3)}, actual=${actualCash.toFixed(3)}, diff=${difference.toFixed(3)} TND.`,
        })
      );
    });

    return {
      id: closingId,
      cafeId,
      dateKey,
      monthKey,
      shiftId,
      shiftKey,
      shiftName,
      workerUid: worker.uid,
      workerUsername: worker.username,
      workerFullName: worker.fullName,
      expectedCash,
      actualCash,
      difference,
      ordersCount,
      note: cleanNote,
      isAdminEdited: false,
      editReason: '',
      editedByUid: '',
      editedByUsername: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  } catch (error) {
    if (error instanceof Error && (error.message === 'ALREADY_CLOSED' || error.message === 'OFFLINE_NOT_ALLOWED')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `shiftClosings/${closingId}`);
  }
}

export async function adminUpdateShiftClosing(params: {
  adminUser: UserAccount;
  closing: ShiftClosing;
  actualCash: number;
  note: string;
  editReason: string;
}): Promise<void> {
  const {adminUser, closing, actualCash, note, editReason} = params;
  const cleanReason = editReason.trim().slice(0, 300);
  if (cleanReason.length < 2) {
    throw new Error('REASON_REQUIRED');
  }

  const cafeId = requireCafeId(adminUser.cafeId);
  if (closing.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const closingRef = doc(db, 'shiftClosings', closing.id);
  const auditRef = createAuditDocRef();
  const safeActual = roundTND(
    Math.max(0, Math.min(10000000, Number(actualCash) || 0))
  );
  const nextDiff = roundTND(safeActual - closing.expectedCash);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(closingRef);
      if (!snap.exists()) {
        throw new Error('NOT_FOUND');
      }
      if (String(snap.data().cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }

      const now = serverTimestamp();
      tx.update(closingRef, {
        actualCash: safeActual,
        difference: nextDiff,
        note: note.trim().slice(0, 300),
        isAdminEdited: true,
        editReason: cleanReason,
        editedByUid: adminUser.uid,
        editedByUsername: adminUser.username.slice(0, 60),
        updatedAt: now,
      });

      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'UPDATE_SHIFT_CLOSING',
          targetUid: closing.id,
          targetUsername: closing.shiftName || closing.workerUsername,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Edited shift closing ${closing.dateKey} (${closing.workerUsername}): actual ${closing.actualCash.toFixed(3)} -> ${safeActual.toFixed(3)} TND | ${cleanReason}`,
        })
      );
    });
  } catch (error) {
    if (error instanceof Error && (error.message === 'REASON_REQUIRED' || error.message === 'NOT_FOUND')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `shiftClosings/${closing.id}`);
  }
}
