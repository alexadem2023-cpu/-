import {
  collection,
  doc,
  DocumentData,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  AttendanceDeductionBreakdown,
  AttendanceRecord,
  CafeAttendanceSettings,
  CashAdvance,
  PayrollAdjustmentItem,
  PayrollAdvanceLine,
  PayrollSlip,
  PayrollStatus,
  Shift,
  UserAccount,
} from '../types/models';
import {requireCafeId} from '../utils/formatters';
import {
  buildAttendanceDeductionBreakdown,
  recomputePayrollFields,
} from '../utils/payroll';
import {roundTND} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {
  buildNotificationPayload,
  createNotificationDocRef,
} from './notificationService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

function mapAdjustments(raw: unknown): PayrollAdjustmentItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => ({
      id: String(item.id || ''),
      type: (item.type === 'deduction' ? 'deduction' : 'bonus') as 'bonus' | 'deduction',
      amount: Number(item.amount || 0),
      reason: String(item.reason || ''),
      dateKey: String(item.dateKey || ''),
    }))
    .filter((i) => i.id && i.amount > 0);
}

function mapBreakdown(raw: unknown): AttendanceDeductionBreakdown {
  const b = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    enabled: Boolean(b.enabled),
    totalLateMinutes: Number(b.totalLateMinutes || 0),
    latePenaltyPerMinute: Number(b.latePenaltyPerMinute || 0),
    lateDeductionAmount: Number(b.lateDeductionAmount || 0),
    absentDays: Number(b.absentDays || 0),
    absencePenaltyPerDay: Number(b.absencePenaltyPerDay || 0),
    absenceDeductionAmount: Number(b.absenceDeductionAmount || 0),
    totalCalculated: Number(b.totalCalculated || 0),
    appliedAmount: Number(b.appliedAmount || 0),
    overridden: Boolean(b.overridden),
  };
}

function mapAdvanceLines(raw: unknown): PayrollAdvanceLine[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null)
    .map((item) => ({
      advanceId: String(item.advanceId || ''),
      plannedAmount: Number(item.plannedAmount || 0),
      deductedAmount: Number(item.deductedAmount || 0),
      carriedOverAmount: Number(item.carriedOverAmount || 0),
      note: String(item.note || ''),
    }))
    .filter((l) => l.advanceId);
}

export function mapPayrollSlipDoc(id: string, data: DocumentData): PayrollSlip {
  const status: PayrollStatus =
    data.status === 'paid' || data.status === 'approved' ? data.status : 'draft';
  return {
    id,
    cafeId: String(data.cafeId || ''),
    workerUid: String(data.workerUid || ''),
    workerUsername: String(data.workerUsername || ''),
    workerFullName: String(data.workerFullName || ''),
    monthKey: String(data.monthKey || ''),
    workerReadKey: String(data.workerReadKey || `${data.workerUid}_${status}`),
    baseSalary: Number(data.baseSalary || 0),
    bonuses: mapAdjustments(data.bonuses),
    deductions: mapAdjustments(data.deductions),
    attendanceBreakdown: mapBreakdown(data.attendanceBreakdown),
    advanceInstallments: mapAdvanceLines(data.advanceInstallments),
    totalBonuses: Number(data.totalBonuses || 0),
    totalManualDeductions: Number(data.totalManualDeductions || 0),
    attendanceDeductionAmount: Number(data.attendanceDeductionAmount || 0),
    totalAdvancesDeducted: Number(data.totalAdvancesDeducted || 0),
    carriedOverAdvanceAmount: Number(data.carriedOverAdvanceAmount || 0),
    netSalary: Number(data.netSalary || 0),
    status,
    approvedByUid: String(data.approvedByUid || ''),
    approvedByUsername: String(data.approvedByUsername || ''),
    approvedAt: toDate(data.approvedAt),
    paidAt: toDate(data.paidAt),
    paidByUid: String(data.paidByUid || ''),
    paidByUsername: String(data.paidByUsername || ''),
    paymentMethod: 'cash',
    cancelPaymentReason: String(data.cancelPaymentReason || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function isMissingIndexError(error: unknown): boolean {
  const code = (error as {code?: string})?.code || '';
  const msg = (error as {message?: string})?.message || '';
  return code === 'failed-precondition' || msg.includes('index');
}

export function subscribeToAllPayroll(
  cafeId: string,
  onData: (slips: PayrollSlip[]) => void,
  onError?: (err: Error) => void,
  monthKey?: string
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'payroll';
  const qPrimary = monthKey
    ? query(collection(db, path), where('cafeId', '==', cafeId), where('monthKey', '==', monthKey))
    : query(collection(db, path), where('cafeId', '==', cafeId));

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const sortSlips = (docs: {id: string; data: () => DocumentData}[]) =>
    docs
      .map((d) => mapPayrollSlipDoc(d.id, d.data()))
      .filter((s) => (!monthKey ? true : s.monthKey === monthKey))
      .sort((a, b) => {
        const mCmp = b.monthKey.localeCompare(a.monthKey);
        return mCmp !== 0 ? mCmp : a.workerFullName.localeCompare(b.workerFullName);
      });

  const attachFallback = () => {
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    activeUnsub = onSnapshot(
      qFallback,
      (snap) => onData(sortSlips(snap.docs)),
      (err) => {
        if (onError) onError(err);
        else handleFirestoreError(err, OperationType.LIST, path);
      }
    );
  };

  activeUnsub = onSnapshot(
    qPrimary,
    (snapshot) => onData(sortSlips(snapshot.docs)),
    (error) => {
      if (!fallbackUsed && isMissingIndexError(error)) {
        fallbackUsed = true;
        activeUnsub();
        attachFallback();
        return;
      }
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );

  return () => activeUnsub();
}

export async function fetchPaidPayrollForMonths(
  cafeId: string,
  monthKeys: string[]
): Promise<PayrollSlip[]> {
  if (!cafeId || monthKeys.length === 0 || !auth.currentUser) return [];
  const path = 'payroll';
  const monthSet = new Set(monthKeys);
  try {
    const qPrimary = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('status', '==', 'paid')
    );
    const snap = await getDocs(qPrimary);
    return snap.docs
      .map((d) => mapPayrollSlipDoc(d.id, d.data()))
      .filter((s) => monthSet.has(s.monthKey));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      return snap.docs
        .map((d) => mapPayrollSlipDoc(d.id, d.data()))
        .filter((s) => s.status === 'paid' && monthSet.has(s.monthKey));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPayrollByMonth(
  cafeId: string,
  monthKey: string
): Promise<PayrollSlip[]> {
  if (!cafeId || !auth.currentUser) return [];
  const path = 'payroll';
  try {
    const qPrimary = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('monthKey', '==', monthKey)
    );
    const snap = await getDocs(qPrimary);
    return snap.docs
      .map((d) => mapPayrollSlipDoc(d.id, d.data()))
      .sort((a, b) => a.workerFullName.localeCompare(b.workerFullName));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      return snap.docs
        .map((d) => mapPayrollSlipDoc(d.id, d.data()))
        .filter((s) => s.monthKey === monthKey)
        .sort((a, b) => a.workerFullName.localeCompare(b.workerFullName));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Worker-safe zero-index subscription: queries ONLY approved & paid slips
 * matching workerReadKey (`${uid}_approved` and `${uid}_paid`).
 */
export function subscribeToWorkerPayroll(
  cafeId: string,
  workerUid: string,
  onData: (slips: PayrollSlip[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId || !workerUid) {
    onData([]);
    return () => {};
  }
  const path = 'payroll';
  let approvedList: PayrollSlip[] = [];
  let paidList: PayrollSlip[] = [];

  const emit = () => {
    const merged = new Map<string, PayrollSlip>();
    for (const s of approvedList) merged.set(s.id, s);
    for (const s of paidList) merged.set(s.id, s);
    const list = Array.from(merged.values()).sort((a, b) =>
      b.monthKey.localeCompare(a.monthKey)
    );
    onData(list);
  };

  const qApproved = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('workerReadKey', '==', `${workerUid}_approved`)
  );
  const qPaid = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('workerReadKey', '==', `${workerUid}_paid`)
  );

  const unsub1 = onSnapshot(
    qApproved,
    (snap) => {
      approvedList = snap.docs.map((d) => mapPayrollSlipDoc(d.id, d.data()));
      emit();
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, path);
    }
  );

  const unsub2 = onSnapshot(
    qPaid,
    (snap) => {
      paidList = snap.docs.map((d) => mapPayrollSlipDoc(d.id, d.data()));
      emit();
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, path);
    }
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export async function generateOrRecalculateMonthPayrolls(params: {
  adminUser: UserAccount;
  workers: UserAccount[];
  attendanceRecords: AttendanceRecord[];
  advances: CashAdvance[];
  existingSlips: PayrollSlip[];
  settings: CafeAttendanceSettings;
  monthKey: string;
  shifts?: Shift[];
}): Promise<number> {
  const {
    adminUser,
    workers,
    attendanceRecords,
    advances,
    existingSlips,
    settings,
    monthKey,
    shifts = [],
  } = params;

  const cafeId = requireCafeId(adminUser.cafeId);
  const activeWorkers = workers.filter(
    (w) => w.cafeId === cafeId && w.role === 'worker' && w.status === 'active'
  );
  const cafeAttendance = attendanceRecords.filter((a) => a.cafeId === cafeId);
  const cafeAdvances = advances.filter((a) => a.cafeId === cafeId);
  const cafeShifts = shifts.filter((s) => s.cafeId === cafeId);
  const slipMap = new Map(
    existingSlips.filter((s) => s.cafeId === cafeId).map((s) => [s.id, s])
  );

  const batch = writeBatch(db);
  const now = serverTimestamp();
  let affected = 0;

  for (const worker of activeWorkers) {
    const payrollId = `${worker.uid}_${monthKey}`;
    const existing = slipMap.get(payrollId);

    // Do NOT overwrite approved or paid slips
    if (existing && (existing.status === 'approved' || existing.status === 'paid')) {
      continue;
    }

    const baseSalary = existing ? existing.baseSalary : worker.monthlySalary;
    const bonuses = existing ? existing.bonuses : [];
    const deductions = existing ? existing.deductions : [];

    const attendanceBreakdown = buildAttendanceDeductionBreakdown({
      worker,
      attendanceRecords: cafeAttendance,
      monthKey,
      settings,
      shifts: cafeShifts,
      existingOverride: existing
        ? {
            overridden: existing.attendanceBreakdown.overridden,
            appliedAmount: existing.attendanceBreakdown.appliedAmount,
          }
        : undefined,
    });

    const workerAdvances = cafeAdvances.filter((a) => a.workerUid === worker.uid);
    const computed = recomputePayrollFields({
      baseSalary,
      bonuses,
      deductions,
      attendanceBreakdown,
      workerAdvances,
      monthKey,
    });

    const ref = doc(db, 'payroll', payrollId);
    if (existing) {
      batch.update(ref, {
        workerReadKey: `${worker.uid}_draft`,
        baseSalary: computed.baseSalary,
        bonuses,
        deductions,
        attendanceBreakdown,
        advanceInstallments: computed.advanceInstallments,
        totalBonuses: computed.totalBonuses,
        totalManualDeductions: computed.totalManualDeductions,
        attendanceDeductionAmount: computed.attendanceDeductionAmount,
        totalAdvancesDeducted: computed.totalAdvancesDeducted,
        carriedOverAdvanceAmount: computed.carriedOverAdvanceAmount,
        netSalary: computed.netSalary,
        status: 'draft',
        approvedByUid: '',
        approvedByUsername: '',
        approvedAt: null,
        updatedAt: now,
      });
    } else {
      batch.set(ref, {
        id: payrollId,
        cafeId,
        workerUid: worker.uid,
        workerUsername: worker.username,
        workerFullName: worker.fullName,
        monthKey,
        workerReadKey: `${worker.uid}_draft`,
        baseSalary: computed.baseSalary,
        bonuses,
        deductions,
        attendanceBreakdown,
        advanceInstallments: computed.advanceInstallments,
        totalBonuses: computed.totalBonuses,
        totalManualDeductions: computed.totalManualDeductions,
        attendanceDeductionAmount: computed.attendanceDeductionAmount,
        totalAdvancesDeducted: computed.totalAdvancesDeducted,
        carriedOverAdvanceAmount: computed.carriedOverAdvanceAmount,
        netSalary: computed.netSalary,
        status: 'draft',
        approvedByUid: '',
        approvedByUsername: '',
        approvedAt: null,
        paidAt: null,
        paidByUid: '',
        paidByUsername: '',
        paymentMethod: 'cash',
        cancelPaymentReason: '',
        createdAt: now,
        updatedAt: now,
      });
    }
    affected++;
  }

  if (affected === 0) return 0;

  const auditRef = createAuditDocRef();
  batch.set(
    auditRef,
    buildAuditPayload({
      id: auditRef.id,
      cafeId,
      action: 'GENERATE_PAYROLL_DRAFTS',
      targetUid: cafeId,
      targetUsername: monthKey,
      performedByUid: adminUser.uid,
      performedByUsername: adminUser.username,
      details: `Generated/recalculated ${affected} draft payroll slip(s) for ${monthKey}.`,
    })
  );

  try {
    await batch.commit();
    return affected;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'payroll');
  }
}

export async function updatePayrollDraft(params: {
  adminUser: UserAccount;
  slip: PayrollSlip;
  baseSalary: number;
  bonuses: PayrollAdjustmentItem[];
  deductions: PayrollAdjustmentItem[];
  attendanceBreakdown: AttendanceDeductionBreakdown;
  workerAdvances: CashAdvance[];
}): Promise<void> {
  const {
    adminUser,
    slip,
    baseSalary,
    bonuses,
    deductions,
    attendanceBreakdown,
    workerAdvances,
  } = params;
  const cafeId = requireCafeId(adminUser.cafeId);
  if (slip.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }

  const cleanBonuses = bonuses.slice(0, 50).map((b) => ({
    ...b,
    amount: roundTND(Math.max(0.001, b.amount)),
    reason: b.reason.trim().slice(0, 200),
  }));
  const cleanDeductions = deductions.slice(0, 50).map((d) => ({
    ...d,
    amount: roundTND(Math.max(0.001, d.amount)),
    reason: d.reason.trim().slice(0, 200),
  }));

  const computed = recomputePayrollFields({
    baseSalary,
    bonuses: cleanBonuses,
    deductions: cleanDeductions,
    attendanceBreakdown,
    workerAdvances,
    monthKey: slip.monthKey,
  });

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payroll', slip.id), {
      workerReadKey: `${slip.workerUid}_draft`,
      baseSalary: computed.baseSalary,
      bonuses: cleanBonuses,
      deductions: cleanDeductions,
      attendanceBreakdown,
      advanceInstallments: computed.advanceInstallments,
      totalBonuses: computed.totalBonuses,
      totalManualDeductions: computed.totalManualDeductions,
      attendanceDeductionAmount: computed.attendanceDeductionAmount,
      totalAdvancesDeducted: computed.totalAdvancesDeducted,
      carriedOverAdvanceAmount: computed.carriedOverAdvanceAmount,
      netSalary: computed.netSalary,
      status: 'draft',
      approvedByUid: '',
      approvedByUsername: '',
      approvedAt: null,
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_PAYROLL_DRAFT',
        targetUid: slip.workerUid,
        targetUsername: slip.workerUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated payroll draft ${slip.monthKey} for @${slip.workerUsername}: net=${computed.netSalary.toFixed(3)} TND.`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payroll/${slip.id}`);
  }
}

export async function approvePayrollSlip(
  adminUser: UserAccount,
  slip: PayrollSlip
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (slip.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'payroll', slip.id), {
      status: 'approved',
      workerReadKey: `${slip.workerUid}_approved`,
      approvedByUid: adminUser.uid,
      approvedByUsername: adminUser.username,
      approvedAt: now,
      updatedAt: now,
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'APPROVE_PAYROLL',
        targetUid: slip.workerUid,
        targetUsername: slip.workerUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Approved payroll ${slip.monthKey} for @${slip.workerUsername} (${slip.netSalary.toFixed(3)} TND).`,
      })
    );

    const notifRef = createNotificationDocRef();
    batch.set(
      notifRef,
      buildNotificationPayload({
        id: notifRef.id,
        cafeId,
        recipientRole: 'worker',
        recipientUid: slip.workerUid,
        type: 'payroll_approved',
        targetTab: 'payroll',
        referenceId: slip.id,
        actorName: adminUser.fullName || adminUser.username,
        monthKey: slip.monthKey,
        amount: slip.netSalary,
        createdByUid: adminUser.uid,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payroll/${slip.id}`);
  }
}

export async function unapprovePayrollSlip(
  adminUser: UserAccount,
  slip: PayrollSlip
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (slip.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'payroll', slip.id), {
      status: 'draft',
      workerReadKey: `${slip.workerUid}_draft`,
      approvedByUid: '',
      approvedByUsername: '',
      approvedAt: null,
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UNAPPROVE_PAYROLL',
        targetUid: slip.workerUid,
        targetUsername: slip.workerUsername,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Reverted approved payroll ${slip.monthKey} for @${slip.workerUsername} to draft.`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payroll/${slip.id}`);
  }
}

export async function payPayrollSlip(
  adminUser: UserAccount,
  slip: PayrollSlip
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (slip.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const path = `payroll/${slip.id}`;

  try {
    await runTransaction(db, async (tx) => {
      const slipRef = doc(db, 'payroll', slip.id);
      const slipSnap = await tx.get(slipRef);
      if (!slipSnap.exists()) {
        throw new Error('PAYROLL_NOT_FOUND');
      }
      const data = slipSnap.data();
      if (String(data.cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      if (data.status !== 'approved') {
        throw new Error('PAYROLL_NOT_APPROVED');
      }

      const lines = mapAdvanceLines(data.advanceInstallments).filter(
        (l) => l.deductedAmount > 0
      );

      // Read all advances first before any writes
      const advReads = [];
      for (const line of lines) {
        const advRef = doc(db, 'advances', line.advanceId);
        const advSnap = await tx.get(advRef);
        advReads.push({line, advRef, advSnap});
      }

      const now = serverTimestamp();

      for (const {line, advRef, advSnap} of advReads) {
        if (!advSnap.exists()) continue;
        const advData = advSnap.data();
        if (String(advData.cafeId || '') !== cafeId) {
          throw new Error('CROSS_TENANT_ACCESS_DENIED');
        }
        const currentRemaining = Number(advData.remainingBalance || 0);
        const rawNext = roundTND(Math.max(0, currentRemaining - line.deductedAmount));
        const nextRemaining = rawNext <= 0.001 ? 0 : rawNext;
        const nextPaidCount = Math.min(120, Number(advData.paidInstallmentsCount || 0) + 1);
        const nextStatus = nextRemaining === 0 ? 'closed' : advData.status;

        tx.update(advRef, {
          remainingBalance: nextRemaining,
          paidInstallmentsCount: nextPaidCount,
          status: nextStatus,
          updatedAt: now,
        });
      }

      tx.update(slipRef, {
        status: 'paid',
        workerReadKey: `${slip.workerUid}_paid`,
        paidAt: now,
        paidByUid: adminUser.uid,
        paidByUsername: adminUser.username,
        updatedAt: now,
      });

      const auditRef = createAuditDocRef();
      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'PAY_PAYROLL',
          targetUid: slip.workerUid,
          targetUsername: slip.workerUsername,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Paid payroll ${slip.monthKey} in cash to @${slip.workerUsername}: net=${slip.netSalary.toFixed(3)} TND, advances=${slip.totalAdvancesDeducted.toFixed(3)} TND.`,
        })
      );
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cancelPayrollPayment(
  adminUser: UserAccount,
  slip: PayrollSlip,
  reason: string
): Promise<void> {
  if (reason.trim().length < 2) {
    throw new Error('REASON_REQUIRED');
  }
  const cafeId = requireCafeId(adminUser.cafeId);
  if (slip.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const path = `payroll/${slip.id}`;

  try {
    await runTransaction(db, async (tx) => {
      const slipRef = doc(db, 'payroll', slip.id);
      const slipSnap = await tx.get(slipRef);
      if (!slipSnap.exists()) {
        throw new Error('PAYROLL_NOT_FOUND');
      }
      const data = slipSnap.data();
      if (String(data.cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      if (data.status !== 'paid') {
        throw new Error('PAYROLL_NOT_PAID');
      }

      const lines = mapAdvanceLines(data.advanceInstallments).filter(
        (l) => l.deductedAmount > 0
      );

      const advReads = [];
      for (const line of lines) {
        const advRef = doc(db, 'advances', line.advanceId);
        const advSnap = await tx.get(advRef);
        advReads.push({line, advRef, advSnap});
      }

      const now = serverTimestamp();

      for (const {line, advRef, advSnap} of advReads) {
        if (!advSnap.exists()) continue;
        const advData = advSnap.data();
        if (String(advData.cafeId || '') !== cafeId) {
          throw new Error('CROSS_TENANT_ACCESS_DENIED');
        }
        const totalAmount = Number(advData.totalAmount || 0);
        const currentRemaining = Number(advData.remainingBalance || 0);
        const restoredRemaining = roundTND(
          Math.min(totalAmount, currentRemaining + line.deductedAmount)
        );
        const restoredPaidCount = Math.max(
          0,
          Number(advData.paidInstallmentsCount || 0) - 1
        );
        const restoredStatus = restoredRemaining > 0 ? 'active' : advData.status;

        tx.update(advRef, {
          remainingBalance: restoredRemaining,
          paidInstallmentsCount: restoredPaidCount,
          status: restoredStatus,
          updatedAt: now,
        });
      }

      tx.update(slipRef, {
        status: 'draft',
        workerReadKey: `${slip.workerUid}_draft`,
        approvedByUid: '',
        approvedByUsername: '',
        approvedAt: null,
        paidAt: null,
        paidByUid: '',
        paidByUsername: '',
        cancelPaymentReason: reason.trim().slice(0, 300),
        updatedAt: now,
      });

      const auditRef = createAuditDocRef();
      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'CANCEL_PAYROLL_PAYMENT',
          targetUid: slip.workerUid,
          targetUsername: slip.workerUsername,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Cancelled payment for ${slip.monthKey} (@${slip.workerUsername}) and restored advances. Reason: ${reason.trim()}`,
        })
      );
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
