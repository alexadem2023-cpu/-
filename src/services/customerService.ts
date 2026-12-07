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
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  CafeAttendanceSettings,
  CustomerAccount,
  CustomerInput,
  CustomerStatus,
  CustomerTransaction,
  CustomerTransactionType,
  UserAccount,
} from '../types/models';
import {requireCafeId} from '../utils/formatters';
import {getTodayDateKey, roundTND} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

function isMissingIndexError(error: unknown): boolean {
  const code = (error as {code?: string})?.code || '';
  const msg = (error as {message?: string})?.message || '';
  return code === 'failed-precondition' || msg.includes('index');
}

export function mapCustomerDoc(id: string, data: DocumentData): CustomerAccount {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    fullName: String(data.fullName || ''),
    phone: String(data.phone || ''),
    note: String(data.note || ''),
    creditLimit: roundTND(Number(data.creditLimit || 0)),
    currentDebt: roundTND(Number(data.currentDebt || 0)),
    totalCreditSales: roundTND(Number(data.totalCreditSales || 0)),
    totalPaid: roundTND(Number(data.totalPaid || 0)),
    status: (data.status as CustomerStatus) === 'blocked' ? 'blocked' : 'active',
    lastTxId: String(data.lastTxId || ''),
    lastTransactionAt: toDate(data.lastTransactionAt),
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapCustomerTransactionDoc(
  id: string,
  data: DocumentData
): CustomerTransaction {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    customerId: String(data.customerId || ''),
    customerName: String(data.customerName || ''),
    type: (data.type as CustomerTransactionType) || 'credit_sale',
    amount: roundTND(Number(data.amount || 0)),
    signedDelta: roundTND(Number(data.signedDelta || 0)),
    balanceAfter: roundTND(Number(data.balanceAfter || 0)),
    orderId: String(data.orderId || ''),
    orderNumber: Number(data.orderNumber || 0),
    note: String(data.note || ''),
    dateKey: String(data.dateKey || ''),
    performedByUid: String(data.performedByUid || ''),
    performedByUsername: String(data.performedByUsername || ''),
    createdAt: toDate(data.createdAt),
  };
}

export function subscribeToCustomers(
  cafeId: string,
  onData: (customers: CustomerAccount[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'customers';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapCustomerDoc(d.id, d.data()))
        .sort((a, b) => {
          if (b.currentDebt !== a.currentDebt) return b.currentDebt - a.currentDebt;
          return a.fullName.localeCompare(b.fullName);
        });
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToCustomerTransactions(
  cafeId: string,
  onData: (txs: CustomerTransaction[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'customerTransactions';
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    orderBy('createdAt', 'desc'),
    limit(200)
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    activeUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapCustomerTransactionDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
          .slice(0, 200);
        onData(list);
      },
      (error) => {
        if (onError) onError(error);
        else handleFirestoreError(error, OperationType.LIST, path);
      }
    );
  };

  activeUnsub = onSnapshot(
    qIndexed,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapCustomerTransactionDoc(d.id, d.data())));
    },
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

export async function createCustomer(
  adminUser: UserAccount,
  input: CustomerInput,
  settings?: CafeAttendanceSettings
): Promise<string> {
  if (adminUser.role !== 'admin') {
    throw new Error('UNAUTHORIZED');
  }
  const cafeId = requireCafeId(adminUser.cafeId);
  const fullName = input.fullName.trim().slice(0, 100);
  if (fullName.length < 2) {
    throw new Error('INVALID_CUSTOMER_NAME');
  }

  const creditLimit = roundTND(
    Math.max(0, Math.min(1000000, Number(input.creditLimit) || 0))
  );
  const maxCap = Number(settings?.maxCustomerCreditLimit || 0);
  if (maxCap > 0 && creditLimit > roundTND(maxCap + 0.001)) {
    throw new Error('EXCEEDS_GLOBAL_CREDIT_LIMIT');
  }

  const custRef = doc(collection(db, 'customers'));
  const auditRef = createAuditDocRef();

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(custRef, {
      id: custRef.id,
      cafeId,
      fullName,
      phone: input.phone.trim().slice(0, 24),
      note: input.note.trim().slice(0, 300),
      creditLimit,
      currentDebt: 0,
      totalCreditSales: 0,
      totalPaid: 0,
      status: input.status === 'blocked' ? 'blocked' : 'active',
      lastTxId: '',
      lastTransactionAt: null,
      createdBy: adminUser.uid,
      createdAt: now,
      updatedAt: now,
    });

    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CREATE_CUSTOMER',
        targetUid: custRef.id,
        targetUsername: fullName,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Created customer "${fullName}" with credit limit ${creditLimit.toFixed(3)} TND.`,
      })
    );

    await batch.commit();
    return custRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `customers/${custRef.id}`);
  }
}

export async function updateCustomer(
  adminUser: UserAccount,
  customer: CustomerAccount,
  input: CustomerInput,
  settings?: CafeAttendanceSettings
): Promise<void> {
  if (adminUser.role !== 'admin') {
    throw new Error('UNAUTHORIZED');
  }
  const cafeId = requireCafeId(adminUser.cafeId);
  if (customer.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }

  const fullName = input.fullName.trim().slice(0, 100);
  if (fullName.length < 2) {
    throw new Error('INVALID_CUSTOMER_NAME');
  }

  const creditLimit = roundTND(
    Math.max(0, Math.min(1000000, Number(input.creditLimit) || 0))
  );
  const maxCap = Number(settings?.maxCustomerCreditLimit || 0);
  if (maxCap > 0 && creditLimit > roundTND(maxCap + 0.001)) {
    throw new Error('EXCEEDS_GLOBAL_CREDIT_LIMIT');
  }

  const custRef = doc(db, 'customers', customer.id);
  const auditRef = createAuditDocRef();

  try {
    const batch = writeBatch(db);
    batch.update(custRef, {
      fullName,
      phone: input.phone.trim().slice(0, 24),
      note: input.note.trim().slice(0, 300),
      creditLimit,
      status: input.status === 'blocked' ? 'blocked' : 'active',
      updatedAt: serverTimestamp(),
    });

    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_CUSTOMER',
        targetUid: customer.id,
        targetUsername: fullName,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated customer "${fullName}" (limit: ${creditLimit.toFixed(3)} TND, status: ${input.status}).`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customers/${customer.id}`);
  }
}

export async function deleteCustomer(
  adminUser: UserAccount,
  customer: CustomerAccount
): Promise<void> {
  if (adminUser.role !== 'admin') {
    throw new Error('UNAUTHORIZED');
  }
  const cafeId = requireCafeId(adminUser.cafeId);
  if (customer.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  if (customer.currentDebt > 0.001) {
    throw new Error('CUSTOMER_HAS_DEBT');
  }

  const custRef = doc(db, 'customers', customer.id);
  const auditRef = createAuditDocRef();

  try {
    const batch = writeBatch(db);
    batch.delete(custRef);
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'DELETE_CUSTOMER',
        targetUid: customer.id,
        targetUsername: customer.fullName,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Deleted customer "${customer.fullName}".`,
      })
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customers/${customer.id}`);
  }
}

export async function recordCustomerDebtPayment(params: {
  actor: UserAccount;
  customerId: string;
  amount: number;
  note?: string;
}): Promise<{newDebt: number; paidAmount: number}> {
  const {actor, customerId, amount, note = ''} = params;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('OFFLINE_NOT_ALLOWED');
  }
  const cafeId = requireCafeId(actor.cafeId);
  const cleanAmount = roundTND(Math.max(0, Number(amount) || 0));
  if (cleanAmount <= 0) {
    throw new Error('INVALID_PAYMENT_AMOUNT');
  }

  const custRef = doc(db, 'customers', customerId);
  const txRef = doc(collection(db, 'customerTransactions'));
  const auditRef = createAuditDocRef();

  try {
    return await runTransaction(db, async (tx) => {
      const custSnap = await tx.get(custRef);
      if (!custSnap.exists()) {
        throw new Error('CUSTOMER_NOT_FOUND');
      }
      const cData = custSnap.data();
      if (String(cData.cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }

      const prevDebt = roundTND(Number(cData.currentDebt || 0));
      if (prevDebt <= 0) {
        throw new Error('NO_OUTSTANDING_DEBT');
      }

      const appliedPayment = roundTND(Math.min(cleanAmount, prevDebt));
      const nextDebt = roundTND(Math.max(0, prevDebt - appliedPayment));
      const nextTotalPaid = roundTND(Number(cData.totalPaid || 0) + appliedPayment);
      const customerName = String(cData.fullName || '');
      const cleanNote = note.trim().slice(0, 300);
      const now = serverTimestamp();

      tx.set(txRef, {
        id: txRef.id,
        cafeId,
        customerId,
        customerName,
        type: 'payment',
        amount: appliedPayment,
        signedDelta: -appliedPayment,
        balanceAfter: nextDebt,
        orderId: '',
        orderNumber: 0,
        note: cleanNote,
        dateKey: getTodayDateKey(),
        performedByUid: actor.uid,
        performedByUsername: actor.username,
        createdAt: now,
      });

      tx.update(custRef, {
        currentDebt: nextDebt,
        totalPaid: nextTotalPaid,
        lastTxId: txRef.id,
        lastTransactionAt: now,
        updatedAt: now,
      });

      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'CUSTOMER_DEBT_PAYMENT',
          targetUid: customerId,
          targetUsername: customerName,
          performedByUid: actor.uid,
          performedByUsername: actor.username,
          details: `Recorded cash debt payment of ${appliedPayment.toFixed(3)} TND for "${customerName}" (remaining: ${nextDebt.toFixed(3)} TND).`,
        })
      );

      return {newDebt: nextDebt, paidAmount: appliedPayment};
    });
  } catch (error) {
    if (
      error instanceof Error &&
      [
        'OFFLINE_NOT_ALLOWED',
        'INVALID_PAYMENT_AMOUNT',
        'CUSTOMER_NOT_FOUND',
        'CROSS_TENANT_ACCESS_DENIED',
        'NO_OUTSTANDING_DEBT',
      ].includes(error.message)
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `customers/${customerId}`);
  }
}

export async function saveCreditSettings(
  adminUser: UserAccount,
  currentSettings: CafeAttendanceSettings,
  defaultLimit: number,
  maxLimit: number
): Promise<void> {
  if (adminUser.role !== 'admin') {
    throw new Error('UNAUTHORIZED');
  }
  const cafeId = requireCafeId(adminUser.cafeId);
  const cleanDefault = roundTND(Math.max(0, Math.min(1000000, Number(defaultLimit) || 0)));
  const cleanMax = roundTND(Math.max(0, Math.min(1000000, Number(maxLimit) || 0)));

  const settingsRef = doc(db, 'cafeSettings', cafeId);
  const auditRef = createAuditDocRef();

  try {
    const batch = writeBatch(db);
    batch.set(settingsRef, {
      cafeId,
      allowedNetworks: currentSettings.allowedNetworks || [],
      lateToleranceMinutes: currentSettings.lateToleranceMinutes ?? 10,
      earlyLeaveToleranceMinutes: currentSettings.earlyLeaveToleranceMinutes ?? 10,
      mockModeEnabled: Boolean(currentSettings.mockModeEnabled),
      autoAttendanceDeductionEnabled: Boolean(
        currentSettings.autoAttendanceDeductionEnabled
      ),
      latePenaltyPerMinute: Number(currentSettings.latePenaltyPerMinute ?? 0.05),
      absencePenaltyPerDay: Number(currentSettings.absencePenaltyPerDay ?? 25),
      shiftClosingDiffThreshold: Number(
        currentSettings.shiftClosingDiffThreshold ?? 5
      ),
      defaultCustomerCreditLimit: cleanDefault,
      maxCustomerCreditLimit: cleanMax,
      updatedBy: adminUser.uid,
      updatedAt: serverTimestamp(),
    });

    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_CREDIT_SETTINGS',
        targetUid: cafeId,
        targetUsername: cafeId,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated credit settings: defaultLimit=${cleanDefault.toFixed(3)} TND, maxLimit=${cleanMax.toFixed(3)} TND.`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cafeSettings/${cafeId}`);
  }
}
