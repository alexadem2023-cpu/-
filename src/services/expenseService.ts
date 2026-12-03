import {
  collection,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  serverTimestamp,
  startAfter,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {auth, db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  Expense,
  ExpenseCategory,
  ExpenseCategoryInput,
  ExpenseInput,
  PaginatedResult,
  RecurringExpense,
  RecurringExpenseInput,
  UserAccount,
} from '../types/models';
import {getMonthKeyFromDateKey} from '../utils/attendance';
import {DEFAULT_CAFE_ID, requireCafeId} from '../utils/formatters';
import {roundTND} from '../utils/units';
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

export const DEFAULT_EXPENSE_CATEGORIES: {
  id: string;
  nameAr: string;
  nameEn: string;
  nameFr: string;
  sortOrder: number;
}[] = [
  {id: 'exp_cat_electricity', nameAr: 'كهرباء', nameEn: 'Electricity', nameFr: 'Électricité', sortOrder: 1},
  {id: 'exp_cat_water', nameAr: 'ماء', nameEn: 'Water', nameFr: 'Eau', sortOrder: 2},
  {id: 'exp_cat_internet', nameAr: 'إنترنت', nameEn: 'Internet', nameFr: 'Internet', sortOrder: 3},
  {id: 'exp_cat_pinsport', nameAr: 'اشتراك Pinsport', nameEn: 'Pinsport Subscription', nameFr: 'Abonnement Pinsport', sortOrder: 4},
  {id: 'exp_cat_rent', nameAr: 'إيجار', nameEn: 'Rent', nameFr: 'Loyer', sortOrder: 5},
  {id: 'exp_cat_maintenance', nameAr: 'صيانة', nameEn: 'Maintenance', nameFr: 'Maintenance', sortOrder: 6},
  {id: 'exp_cat_cleaning', nameAr: 'نظافة', nameEn: 'Cleaning', nameFr: 'Nettoyage', sortOrder: 7},
  {id: 'exp_cat_other', nameAr: 'أخرى', nameEn: 'Other', nameFr: 'Autres', sortOrder: 8},
];

export function getDefaultExpenseCategoriesForCafe(cafeId: string) {
  return DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
    ...c,
    id: cafeId === DEFAULT_CAFE_ID ? c.id : `${cafeId}_${c.id}`,
  }));
}

export function mapExpenseCategoryDoc(id: string, data: DocumentData): ExpenseCategory {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    nameAr: String(data.nameAr || ''),
    nameEn: String(data.nameEn || ''),
    nameFr: String(data.nameFr || ''),
    isHidden: Boolean(data.isHidden),
    sortOrder: Number(data.sortOrder || 0),
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapExpenseDoc(id: string, data: DocumentData): Expense {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    amount: Number(data.amount || 0),
    expenseDate: String(data.expenseDate || ''),
    monthKey: String(data.monthKey || ''),
    categoryId: String(data.categoryId || ''),
    categoryNameAr: String(data.categoryNameAr || ''),
    categoryNameEn: String(data.categoryNameEn || ''),
    categoryNameFr: String(data.categoryNameFr || ''),
    description: String(data.description || ''),
    supplier: String(data.supplier || ''),
    receiptUrl: String(data.receiptUrl || ''),
    recurringId: String(data.recurringId || ''),
    editReason: String(data.editReason || ''),
    createdBy: String(data.createdBy || ''),
    createdByUsername: String(data.createdByUsername || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapRecurringExpenseDoc(id: string, data: DocumentData): RecurringExpense {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    title: String(data.title || ''),
    amount: Number(data.amount || 0),
    dayOfMonth: Number(data.dayOfMonth || 1),
    categoryId: String(data.categoryId || ''),
    categoryNameAr: String(data.categoryNameAr || ''),
    categoryNameEn: String(data.categoryNameEn || ''),
    categoryNameFr: String(data.categoryNameFr || ''),
    supplier: String(data.supplier || ''),
    isActive: data.isActive !== false,
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function subscribeToExpenseCategories(
  cafeId: string,
  onData: (categories: ExpenseCategory[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'expenseCategories';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapExpenseCategoryDoc(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function ensureDefaultExpenseCategories(
  adminUser: UserAccount
): Promise<boolean> {
  if (!auth.currentUser || auth.currentUser.uid !== adminUser.uid) return false;
  const cafeId = requireCafeId(adminUser.cafeId);
  const path = 'expenseCategories';
  try {
    const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
    const existingIds = new Set(snap.docs.map((d) => d.id));
    const defaultsForCafe = getDefaultExpenseCategoriesForCafe(cafeId);
    const missing = defaultsForCafe.filter((c) => !existingIds.has(c.id));
    if (missing.length === 0) return false;

    const batch = writeBatch(db);
    const now = serverTimestamp();
    for (const cat of missing) {
      batch.set(doc(db, path, cat.id), {
        id: cat.id,
        cafeId,
        nameAr: cat.nameAr,
        nameEn: cat.nameEn,
        nameFr: cat.nameFr,
        isHidden: false,
        sortOrder: cat.sortOrder,
        createdBy: adminUser.uid,
        createdAt: now,
        updatedAt: now,
      });
    }
    await batch.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function createExpenseCategory(
  adminUser: UserAccount,
  input: ExpenseCategoryInput
): Promise<string> {
  const cafeId = requireCafeId(adminUser.cafeId);
  const catRef = doc(collection(db, 'expenseCategories'));
  const now = serverTimestamp();

  try {
    const batch = writeBatch(db);
    batch.set(catRef, {
      id: catRef.id,
      cafeId,
      nameAr: input.nameAr.trim().slice(0, 60),
      nameEn: input.nameEn.trim().slice(0, 60),
      nameFr: input.nameFr.trim().slice(0, 60),
      isHidden: false,
      sortOrder: Math.max(0, Math.round(input.sortOrder ?? 99)),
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
        action: 'CREATE_EXPENSE_CATEGORY',
        targetUid: catRef.id,
        targetUsername: input.nameAr.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Created expense category "${input.nameAr.trim()}" (${input.nameEn.trim()} / ${input.nameFr.trim()}).`,
      })
    );

    await batch.commit();
    return catRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `expenseCategories/${catRef.id}`);
  }
}

export async function updateExpenseCategory(
  adminUser: UserAccount,
  category: ExpenseCategory,
  input: ExpenseCategoryInput & {isHidden: boolean}
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (category.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const catRef = doc(db, 'expenseCategories', category.id);
  try {
    const batch = writeBatch(db);
    batch.update(catRef, {
      nameAr: input.nameAr.trim().slice(0, 60),
      nameEn: input.nameEn.trim().slice(0, 60),
      nameFr: input.nameFr.trim().slice(0, 60),
      isHidden: Boolean(input.isHidden),
      sortOrder: Math.max(0, Math.round(input.sortOrder ?? category.sortOrder)),
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_EXPENSE_CATEGORY',
        targetUid: category.id,
        targetUsername: input.nameAr.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated expense category "${input.nameAr.trim()}" (hidden=${Boolean(input.isHidden)}).`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `expenseCategories/${category.id}`);
  }
}

export function subscribeToMonthExpenses(
  cafeId: string,
  monthKey: string,
  onData: (expenses: Expense[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'expenses';
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('monthKey', '==', monthKey),
    orderBy('expenseDate', 'desc'),
    orderBy('createdAt', 'desc')
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    activeUnsub = onSnapshot(
      qFallback,
      (snap) => {
        const list = snap.docs
          .map((d) => mapExpenseDoc(d.id, d.data()))
          .filter((e) => e.monthKey === monthKey)
          .sort((a, b) => {
            const dCmp = b.expenseDate.localeCompare(a.expenseDate);
            return dCmp !== 0 ? dCmp : (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
          });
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
      onData(snap.docs.map((d) => mapExpenseDoc(d.id, d.data())));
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

export async function fetchExpensesPage(params: {
  cafeId: string;
  monthKey?: string;
  categoryId?: string;
  pageSize?: number;
  cursor?: unknown | null;
}): Promise<PaginatedResult<Expense>> {
  const {cafeId, monthKey, categoryId, pageSize = 25, cursor = null} = params;
  if (!cafeId || !auth.currentUser) {
    return {items: [], hasMore: false, lastDoc: null};
  }
  const path = 'expenses';

  try {
    const constraints: QueryConstraint[] = [where('cafeId', '==', cafeId)];
    if (monthKey) {
      constraints.push(where('monthKey', '==', monthKey));
    }
    if (categoryId && categoryId !== 'all') {
      constraints.push(where('categoryId', '==', categoryId));
    }
    constraints.push(orderBy('expenseDate', 'desc'));
    if (!categoryId || categoryId === 'all') {
      constraints.push(orderBy('createdAt', 'desc'));
    }
    if (cursor) {
      constraints.push(startAfter(cursor as QueryDocumentSnapshot));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map((d) => mapExpenseDoc(d.id, d.data())),
      hasMore,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      let list = snap.docs
        .map((d) => mapExpenseDoc(d.id, d.data()))
        .sort((a, b) => {
          const dCmp = b.expenseDate.localeCompare(a.expenseDate);
          return dCmp !== 0 ? dCmp : (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
        });
      if (monthKey) list = list.filter((e) => e.monthKey === monthKey);
      if (categoryId && categoryId !== 'all') list = list.filter((e) => e.categoryId === categoryId);
      return {items: list, hasMore: false, lastDoc: null};
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchExpensesByRange(
  cafeId: string,
  startDateKey: string,
  endDateKey: string
): Promise<Expense[]> {
  if (!cafeId || !auth.currentUser) return [];
  const path = 'expenses';
  try {
    const qIndexed = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('expenseDate', '>=', startDateKey),
      where('expenseDate', '<=', endDateKey),
      orderBy('expenseDate', 'asc')
    );
    const snap = await getDocs(qIndexed);
    return snap.docs.map((d) => mapExpenseDoc(d.id, d.data()));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      return snap.docs
        .map((d) => mapExpenseDoc(d.id, d.data()))
        .filter((e) => e.expenseDate >= startDateKey && e.expenseDate <= endDateKey)
        .sort((a, b) => a.expenseDate.localeCompare(b.expenseDate));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchExpensesByMonth(
  cafeId: string,
  monthKey: string
): Promise<Expense[]> {
  if (!cafeId || !auth.currentUser) return [];
  const path = 'expenses';
  try {
    const qIndexed = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('monthKey', '==', monthKey)
    );
    const snap = await getDocs(qIndexed);
    return snap.docs.map((d) => mapExpenseDoc(d.id, d.data()));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      return snap.docs
        .map((d) => mapExpenseDoc(d.id, d.data()))
        .filter((e) => e.monthKey === monthKey);
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createManualExpense(
  adminUser: UserAccount,
  category: ExpenseCategory,
  input: ExpenseInput
): Promise<string> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (category.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const expRef = doc(collection(db, 'expenses'));
  const amount = roundTND(Math.max(0.001, input.amount));
  const expenseDate = input.expenseDate;
  const monthKey = getMonthKeyFromDateKey(expenseDate);
  const now = serverTimestamp();

  try {
    const batch = writeBatch(db);
    batch.set(expRef, {
      id: expRef.id,
      cafeId,
      amount,
      expenseDate,
      monthKey,
      categoryId: category.id,
      categoryNameAr: category.nameAr,
      categoryNameEn: category.nameEn,
      categoryNameFr: category.nameFr,
      description: input.description.trim().slice(0, 300),
      supplier: input.supplier.trim().slice(0, 120),
      receiptUrl: input.receiptUrl.trim().slice(0, 1500),
      recurringId: '',
      editReason: '',
      createdBy: adminUser.uid,
      createdByUsername: adminUser.username,
      createdAt: now,
      updatedAt: now,
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CREATE_EXPENSE',
        targetUid: expRef.id,
        targetUsername: category.nameAr,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `${expenseDate} | ${amount.toFixed(3)} TND | ${category.nameAr} | ${input.description.trim()}`,
      })
    );

    await batch.commit();
    return expRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `expenses/${expRef.id}`);
  }
}

export async function updateExpense(
  adminUser: UserAccount,
  existing: Expense,
  category: ExpenseCategory,
  input: ExpenseInput,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, 300);
  if (cleanReason.length < 2) {
    throw new Error('REASON_REQUIRED');
  }

  const cafeId = requireCafeId(adminUser.cafeId);
  if (existing.cafeId !== cafeId || category.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const amount = roundTND(Math.max(0.001, input.amount));
  const expenseDate = input.expenseDate;
  const monthKey = getMonthKeyFromDateKey(expenseDate);
  const expRef = doc(db, 'expenses', existing.id);

  try {
    const batch = writeBatch(db);
    batch.update(expRef, {
      amount,
      expenseDate,
      monthKey,
      categoryId: category.id,
      categoryNameAr: category.nameAr,
      categoryNameEn: category.nameEn,
      categoryNameFr: category.nameFr,
      description: input.description.trim().slice(0, 300),
      supplier: input.supplier.trim().slice(0, 120),
      receiptUrl: input.receiptUrl.trim().slice(0, 1500),
      editReason: cleanReason,
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_EXPENSE',
        targetUid: existing.id,
        targetUsername: category.nameAr,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Edited ${existing.id}: ${existing.amount.toFixed(3)} -> ${amount.toFixed(3)} TND (${expenseDate}). Reason: ${cleanReason}`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `expenses/${existing.id}`);
  }
}

export async function deleteExpense(
  adminUser: UserAccount,
  existing: Expense,
  reason: string
): Promise<void> {
  const cleanReason = reason.trim().slice(0, 300);
  if (cleanReason.length < 2) {
    throw new Error('REASON_REQUIRED');
  }

  const cafeId = requireCafeId(adminUser.cafeId);
  if (existing.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const expRef = doc(db, 'expenses', existing.id);

  try {
    const batch = writeBatch(db);
    batch.delete(expRef);

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'DELETE_EXPENSE',
        targetUid: existing.id,
        targetUsername: existing.categoryNameAr,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Deleted expense ${existing.expenseDate} (${existing.amount.toFixed(3)} TND - ${existing.description}). Reason: ${cleanReason}`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `expenses/${existing.id}`);
  }
}

// --- Recurring Monthly Expenses ---

export function subscribeToRecurringExpenses(
  cafeId: string,
  onData: (items: RecurringExpense[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'recurringExpenses';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapRecurringExpenseDoc(d.id, d.data()))
        .sort((a, b) => a.dayOfMonth - b.dayOfMonth);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createRecurringExpense(
  adminUser: UserAccount,
  category: ExpenseCategory,
  input: RecurringExpenseInput
): Promise<string> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (category.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const recRef = doc(collection(db, 'recurringExpenses'));
  const amount = roundTND(Math.max(0.001, input.amount));
  const dayOfMonth = Math.max(1, Math.min(31, Math.round(input.dayOfMonth)));
  const now = serverTimestamp();

  try {
    const batch = writeBatch(db);
    batch.set(recRef, {
      id: recRef.id,
      cafeId,
      title: input.title.trim().slice(0, 200),
      amount,
      dayOfMonth,
      categoryId: category.id,
      categoryNameAr: category.nameAr,
      categoryNameEn: category.nameEn,
      categoryNameFr: category.nameFr,
      supplier: input.supplier.trim().slice(0, 120),
      isActive: Boolean(input.isActive),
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
        action: 'CREATE_RECURRING_EXPENSE',
        targetUid: recRef.id,
        targetUsername: input.title.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Created recurring expense "${input.title.trim()}" (${amount.toFixed(3)} TND on day ${dayOfMonth}).`,
      })
    );

    await batch.commit();
    return recRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `recurringExpenses/${recRef.id}`);
  }
}

export async function updateRecurringExpense(
  adminUser: UserAccount,
  existing: RecurringExpense,
  category: ExpenseCategory,
  input: RecurringExpenseInput
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (existing.cafeId !== cafeId || category.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const recRef = doc(db, 'recurringExpenses', existing.id);
  const amount = roundTND(Math.max(0.001, input.amount));
  const dayOfMonth = Math.max(1, Math.min(31, Math.round(input.dayOfMonth)));

  try {
    const batch = writeBatch(db);
    batch.update(recRef, {
      title: input.title.trim().slice(0, 200),
      amount,
      dayOfMonth,
      categoryId: category.id,
      categoryNameAr: category.nameAr,
      categoryNameEn: category.nameEn,
      categoryNameFr: category.nameFr,
      supplier: input.supplier.trim().slice(0, 120),
      isActive: Boolean(input.isActive),
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_RECURRING_EXPENSE',
        targetUid: existing.id,
        targetUsername: input.title.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated recurring "${input.title.trim()}" (${amount.toFixed(3)} TND, day ${dayOfMonth}, active=${Boolean(input.isActive)}).`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `recurringExpenses/${existing.id}`);
  }
}

export async function deleteRecurringExpense(
  adminUser: UserAccount,
  existing: RecurringExpense
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (existing.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const recRef = doc(db, 'recurringExpenses', existing.id);

  try {
    const batch = writeBatch(db);
    batch.delete(recRef);

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'DELETE_RECURRING_EXPENSE',
        targetUid: existing.id,
        targetUsername: existing.title,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Deleted recurring expense "${existing.title}" (${existing.amount.toFixed(3)} TND).`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `recurringExpenses/${existing.id}`);
  }
}

/**
 * Idempotently generates missing monthly expenses for all active recurring templates
 * using deterministic ID `${recurringId}_${monthKey}` so duplicates are impossible.
 */
export async function syncMonthlyRecurringExpenses(params: {
  adminUser: UserAccount;
  recurringList: RecurringExpense[];
  monthKey: string;
  respectDayOfMonth?: boolean;
}): Promise<number> {
  const {adminUser, recurringList, monthKey, respectDayOfMonth = true} = params;
  const cafeId = requireCafeId(adminUser.cafeId);
  const active = recurringList.filter((r) => r.isActive && r.cafeId === cafeId);
  if (active.length === 0) return 0;
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = Number(mStr) || 1;
  const daysInMonth = new Date(year, month, 0).getDate();

  const nowDate = new Date();
  const currentMonth = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;
  const todayDay = nowDate.getDate();

  const candidates = active.filter((rec) => {
    if (!respectDayOfMonth) return true;
    if (monthKey > currentMonth) return false;
    if (monthKey === currentMonth) return rec.dayOfMonth <= todayDay;
    return true;
  });

  if (candidates.length === 0) return 0;

  try {
    const checks = await Promise.all(
      candidates.map((rec) => getDoc(doc(db, 'expenses', `${rec.id}_${monthKey}`)))
    );

    const batch = writeBatch(db);
    const now = serverTimestamp();
    let createdCount = 0;

    for (let i = 0; i < candidates.length; i++) {
      if (checks[i].exists()) continue;
      const rec = candidates[i];
      const deterministicId = `${rec.id}_${monthKey}`;
      const clampedDay = Math.min(rec.dayOfMonth, daysInMonth);
      const expenseDate = `${monthKey}-${String(clampedDay).padStart(2, '0')}`;

      batch.set(doc(db, 'expenses', deterministicId), {
        id: deterministicId,
        cafeId,
        amount: roundTND(rec.amount),
        expenseDate,
        monthKey,
        categoryId: rec.categoryId,
        categoryNameAr: rec.categoryNameAr,
        categoryNameEn: rec.categoryNameEn,
        categoryNameFr: rec.categoryNameFr,
        description: rec.title.slice(0, 300),
        supplier: rec.supplier.slice(0, 120),
        receiptUrl: '',
        recurringId: rec.id,
        editReason: '',
        createdBy: adminUser.uid,
        createdByUsername: adminUser.username,
        createdAt: now,
        updatedAt: now,
      });

      const auditRef = createAuditDocRef();
      batch.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'AUTO_GENERATE_RECURRING_EXPENSE',
          targetUid: deterministicId,
          targetUsername: rec.title,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Auto-generated monthly expense "${rec.title}" (${rec.amount.toFixed(3)} TND) for ${monthKey}.`,
        })
      );

      createdCount++;
    }

    if (createdCount > 0) {
      await batch.commit();
    }
    return createdCount;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'expenses');
  }
}
