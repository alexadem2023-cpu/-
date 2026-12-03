import {
  collection,
  doc,
  DocumentData,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  AdvanceRequest,
  AdvanceRequestStatus,
  AdvanceStatus,
  CashAdvance,
  CreateAdvanceInput,
  UserAccount,
} from '../types/models';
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

export function mapCashAdvanceDoc(id: string, data: DocumentData): CashAdvance {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    workerUid: String(data.workerUid || ''),
    workerUsername: String(data.workerUsername || ''),
    workerFullName: String(data.workerFullName || ''),
    totalAmount: Number(data.totalAmount || 0),
    remainingBalance: Number(data.remainingBalance || 0),
    installmentAmount: Number(data.installmentAmount || 0),
    installmentsCount: Number(data.installmentsCount || 1),
    paidInstallmentsCount: Number(data.paidInstallmentsCount || 0),
    advanceDate: String(data.advanceDate || ''),
    deferredMonths: Array.isArray(data.deferredMonths)
      ? data.deferredMonths.map((m) => String(m)).filter((m) => /^\d{4}-\d{2}$/.test(m))
      : [],
    note: String(data.note || ''),
    status: (data.status === 'closed' ? 'closed' : 'active') as AdvanceStatus,
    requestId: String(data.requestId || ''),
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapAdvanceRequestDoc(id: string, data: DocumentData): AdvanceRequest {
  const status: AdvanceRequestStatus =
    data.status === 'approved' || data.status === 'rejected' ? data.status : 'pending';
  return {
    id,
    cafeId: String(data.cafeId || ''),
    workerUid: String(data.workerUid || ''),
    workerUsername: String(data.workerUsername || ''),
    workerFullName: String(data.workerFullName || ''),
    amount: Number(data.amount || 0),
    installmentsCount: Number(data.installmentsCount || 1),
    reason: String(data.reason || ''),
    status,
    reviewedByUid: String(data.reviewedByUid || ''),
    reviewedByUsername: String(data.reviewedByUsername || ''),
    reviewNote: String(data.reviewNote || ''),
    createdAdvanceId: String(data.createdAdvanceId || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function subscribeToAllAdvances(
  cafeId: string,
  onData: (advances: CashAdvance[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'advances';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapCashAdvanceDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToWorkerAdvances(
  cafeId: string,
  workerUid: string,
  onData: (advances: CashAdvance[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId || !workerUid) {
    onData([]);
    return () => {};
  }
  const path = 'advances';
  const q = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('workerUid', '==', workerUid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapCashAdvanceDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToAllAdvanceRequests(
  cafeId: string,
  onData: (requests: AdvanceRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'advanceRequests';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapAdvanceRequestDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToWorkerAdvanceRequests(
  cafeId: string,
  workerUid: string,
  onData: (requests: AdvanceRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId || !workerUid) {
    onData([]);
    return () => {};
  }
  const path = 'advanceRequests';
  const q = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('workerUid', '==', workerUid)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapAdvanceRequestDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCashAdvance(
  adminUser: UserAccount,
  worker: UserAccount,
  input: CreateAdvanceInput
): Promise<string> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (worker.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const totalAmount = roundTND(Math.max(0.001, Math.min(1000000, Number(input.totalAmount) || 0)));

  let installmentsCount = 1;
  let installmentAmount = totalAmount;

  if (input.mode === 'by_count') {
    installmentsCount = Math.max(1, Math.min(120, Math.round(Number(input.installmentsCount) || 1)));
    installmentAmount = roundTND(Math.max(0.001, totalAmount / installmentsCount));
  } else {
    installmentAmount = roundTND(
      Math.max(0.001, Math.min(totalAmount, Number(input.installmentAmount) || totalAmount))
    );
    installmentsCount = Math.min(120, Math.max(1, Math.ceil(totalAmount / installmentAmount)));
  }

  const advRef = doc(collection(db, 'advances'));
  const now = serverTimestamp();

  try {
    const batch = writeBatch(db);
    batch.set(advRef, {
      id: advRef.id,
      cafeId,
      workerUid: worker.uid,
      workerUsername: worker.username,
      workerFullName: worker.fullName,
      totalAmount,
      remainingBalance: totalAmount,
      installmentAmount,
      installmentsCount,
      paidInstallmentsCount: 0,
      advanceDate: input.advanceDate || getTodayDateKey(),
      deferredMonths: [],
      note: input.note.trim().slice(0, 300),
      status: 'active',
      requestId: '',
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
        action: 'CREATE_ADVANCE',
        targetUid: worker.uid,
        targetUsername: worker.username,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Issued ${totalAmount.toFixed(3)} TND cash advance (${installmentsCount} x ${installmentAmount.toFixed(3)} TND) to @${worker.username}.`,
      })
    );

    await batch.commit();
    return advRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `advances/${advRef.id}`);
  }
}

export async function updateAdvanceInstallment(
  adminUser: UserAccount,
  advance: CashAdvance,
  newInstallmentAmount: number,
  reason: string
): Promise<void> {
  if (reason.trim().length < 2) {
    throw new Error('REASON_REQUIRED');
  }
  const cafeId = requireCafeId(adminUser.cafeId);
  if (advance.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const safeAmount = roundTND(
    Math.max(0.001, Math.min(1000000, Number(newInstallmentAmount) || 0))
  );
  const remainingInst = Math.max(1, Math.ceil(advance.remainingBalance / safeAmount));
  const nextCount = Math.min(120, advance.paidInstallmentsCount + remainingInst);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'advances', advance.id), {
      installmentAmount: safeAmount,
      installmentsCount: nextCount,
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_ADVANCE_INSTALLMENT',
        targetUid: advance.workerUid,
        targetUsername: advance.workerUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Advance ${advance.id}: installment ${advance.installmentAmount.toFixed(3)} -> ${safeAmount.toFixed(3)} TND. Reason: ${reason.trim()}`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `advances/${advance.id}`);
  }
}

export async function deferAdvanceMonth(
  adminUser: UserAccount,
  advance: CashAdvance,
  monthKey: string,
  reason: string
): Promise<void> {
  if (reason.trim().length < 2) {
    throw new Error('REASON_REQUIRED');
  }
  if (!/^\d{4}-\d{2}$/.test(monthKey)) {
    throw new Error('INVALID_MONTH');
  }

  const cafeId = requireCafeId(adminUser.cafeId);
  if (advance.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const nextDeferred = Array.from(new Set([...(advance.deferredMonths || []), monthKey]))
    .sort()
    .slice(0, 36);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'advances', advance.id), {
      deferredMonths: nextDeferred,
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'DEFER_ADVANCE_MONTH',
        targetUid: advance.workerUid,
        targetUsername: advance.workerUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Advance ${advance.id}: deferred month ${monthKey} for @${advance.workerUsername}. Reason: ${reason.trim()}`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `advances/${advance.id}`);
  }
}

export async function closeAdvance(
  adminUser: UserAccount,
  advance: CashAdvance,
  reason: string
): Promise<void> {
  if (reason.trim().length < 2) {
    throw new Error('REASON_REQUIRED');
  }

  const cafeId = requireCafeId(adminUser.cafeId);
  if (advance.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'advances', advance.id), {
      status: 'closed',
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CLOSE_ADVANCE',
        targetUid: advance.workerUid,
        targetUsername: advance.workerUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Closed advance ${advance.id} (remaining ${advance.remainingBalance.toFixed(3)} TND). Reason: ${reason.trim()}`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `advances/${advance.id}`);
  }
}

export async function submitAdvanceRequest(
  workerUser: UserAccount,
  input: {amount: number; installmentsCount: number; reason: string}
): Promise<string> {
  if (input.reason.trim().length < 2) {
    throw new Error('REASON_REQUIRED');
  }

  const cafeId = requireCafeId(workerUser.cafeId);
  const amount = roundTND(Math.max(0.001, Math.min(1000000, Number(input.amount) || 0)));
  const installmentsCount = Math.max(
    1,
    Math.min(36, Math.round(Number(input.installmentsCount) || 1))
  );

  const reqRef = doc(collection(db, 'advanceRequests'));
  const now = serverTimestamp();

  try {
    const batch = writeBatch(db);
    batch.set(reqRef, {
      id: reqRef.id,
      cafeId,
      workerUid: workerUser.uid,
      workerUsername: workerUser.username,
      workerFullName: workerUser.fullName,
      amount,
      installmentsCount,
      reason: input.reason.trim().slice(0, 300),
      status: 'pending',
      reviewedByUid: '',
      reviewedByUsername: '',
      reviewNote: '',
      createdAdvanceId: '',
      createdAt: now,
      updatedAt: now,
    });

    const notifRef = createNotificationDocRef();
    batch.set(
      notifRef,
      buildNotificationPayload({
        id: notifRef.id,
        cafeId,
        recipientRole: 'admin',
        type: 'advance_request',
        targetTab: 'advanceRequests',
        referenceId: reqRef.id,
        actorName: workerUser.fullName || workerUser.username,
        amount,
        createdByUid: workerUser.uid,
      })
    );

    await batch.commit();
    return reqRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `advanceRequests/${reqRef.id}`);
  }
}

export async function reviewAdvanceRequest(
  adminUser: UserAccount,
  request: AdvanceRequest,
  decision: 'approved' | 'rejected',
  reviewNote: string
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (request.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const reqPath = `advanceRequests/${request.id}`;

  try {
    await runTransaction(db, async (tx) => {
      const reqRef = doc(db, 'advanceRequests', request.id);
      const reqSnap = await tx.get(reqRef);
      if (!reqSnap.exists()) {
        throw new Error('REQUEST_NOT_FOUND');
      }
      if (String(reqSnap.data()?.cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      if (reqSnap.data()?.status !== 'pending') {
        throw new Error('REQUEST_ALREADY_REVIEWED');
      }

      const now = serverTimestamp();
      let createdAdvanceId = '';

      if (decision === 'approved') {
        const advRef = doc(collection(db, 'advances'));
        createdAdvanceId = advRef.id;
        const installmentAmount = roundTND(
          Math.max(0.001, request.amount / Math.max(1, request.installmentsCount))
        );

        tx.set(advRef, {
          id: advRef.id,
          cafeId,
          workerUid: request.workerUid,
          workerUsername: request.workerUsername,
          workerFullName: request.workerFullName,
          totalAmount: roundTND(request.amount),
          remainingBalance: roundTND(request.amount),
          installmentAmount,
          installmentsCount: Math.max(1, Math.min(36, request.installmentsCount)),
          paidInstallmentsCount: 0,
          advanceDate: getTodayDateKey(),
          deferredMonths: [],
          note: request.reason.slice(0, 300),
          status: 'active',
          requestId: request.id,
          createdBy: adminUser.uid,
          createdAt: now,
          updatedAt: now,
        });
      }

      tx.update(reqRef, {
        status: decision,
        reviewedByUid: adminUser.uid,
        reviewedByUsername: adminUser.username,
        reviewNote: reviewNote.trim().slice(0, 300),
        createdAdvanceId,
        updatedAt: now,
      });

      const auditRef = createAuditDocRef();
      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: decision === 'approved' ? 'APPROVE_ADVANCE_REQUEST' : 'REJECT_ADVANCE_REQUEST',
          targetUid: request.workerUid,
          targetUsername: request.workerUsername,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `${decision === 'approved' ? 'Approved' : 'Rejected'} advance request (${request.amount.toFixed(3)} TND) for @${request.workerUsername}. ${reviewNote.trim()}`,
        })
      );

      const notifRef = createNotificationDocRef();
      tx.set(
        notifRef,
        buildNotificationPayload({
          id: notifRef.id,
          cafeId,
          recipientRole: 'worker',
          recipientUid: request.workerUid,
          type: 'advance_reviewed',
          targetTab: 'payroll',
          referenceId: request.id,
          actorName: adminUser.fullName || adminUser.username,
          amount: request.amount,
          decision,
          createdByUid: adminUser.uid,
        })
      );
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, reqPath);
  }
}
