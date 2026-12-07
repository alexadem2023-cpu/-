import {
  collection,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {Shift, ShiftInput, UserAccount} from '../types/models';
import {requireCafeId} from '../utils/formatters';
import {buildAuditPayload, createAuditDocRef} from './auditService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function mapShiftDoc(id: string, data: DocumentData): Shift {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    name: String(data.name || ''),
    startTime: String(data.startTime || '08:00'),
    endTime: String(data.endTime || '16:00'),
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function subscribeToShifts(
  cafeId: string,
  onData: (shifts: Shift[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'shifts';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapShiftDoc(d.id, d.data()))
        .sort((a, b) => a.startTime.localeCompare(b.startTime));
      onData(list);
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function getShiftById(shiftId: string): Promise<Shift | null> {
  if (!shiftId) return null;
  const path = `shifts/${shiftId}`;
  try {
    const snap = await getDoc(doc(db, 'shifts', shiftId));
    if (!snap.exists()) return null;
    return mapShiftDoc(snap.id, snap.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeToShiftById(
  shiftId: string,
  onData: (shift: Shift | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!shiftId) {
    onData(null);
    return () => {};
  }
  const path = `shifts/${shiftId}`;
  return onSnapshot(
    doc(db, 'shifts', shiftId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapShiftDoc(snap.id, snap.data()));
    },
    (error) => {
      if (onError) {
        onError(error);
      } else {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function createShift(adminUser: UserAccount, input: ShiftInput): Promise<string> {
  const cafeId = requireCafeId(adminUser.cafeId);
  const shiftRef = doc(collection(db, 'shifts'));
  const path = `shifts/${shiftRef.id}`;
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(shiftRef, {
      id: shiftRef.id,
      cafeId,
      name: input.name.trim().slice(0, 60),
      startTime: input.startTime,
      endTime: input.endTime,
      createdBy: adminUser.uid,
      createdAt: now,
      updatedAt: now,
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CREATE_SHIFT',
        targetUid: shiftRef.id,
        targetUsername: input.name.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Created shift "${input.name.trim()}" (${input.startTime} - ${input.endTime}).`,
      })
    );

    await batch.commit();
    return shiftRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShift(
  adminUser: UserAccount,
  shift: Shift,
  input: ShiftInput
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (shift.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const path = `shifts/${shift.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'shifts', shift.id), {
      name: input.name.trim().slice(0, 60),
      startTime: input.startTime,
      endTime: input.endTime,
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_SHIFT',
        targetUid: shift.id,
        targetUsername: input.name.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated shift "${input.name.trim()}" (${input.startTime} - ${input.endTime}).`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteShift(adminUser: UserAccount, shift: Shift): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (shift.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const path = `shifts/${shift.id}`;
  try {
    const assignedSnap = await getDocs(
      query(
        collection(db, 'users'),
        where('cafeId', '==', cafeId),
        where('shiftId', '==', shift.id)
      )
    );

    const batch = writeBatch(db);
    const now = serverTimestamp();

    assignedSnap.docs.forEach((d) => {
      if (d.data().role === 'worker') {
        batch.update(d.ref, {
          shiftId: '',
          updatedAt: now,
        });
      }
    });

    batch.delete(doc(db, 'shifts', shift.id));

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'DELETE_SHIFT',
        targetUid: shift.id,
        targetUsername: shift.name,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Deleted shift "${shift.name}" and cleared ${assignedSnap.size} worker assignments.`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
