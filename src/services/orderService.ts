import {
  collection,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  increment,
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
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  registerPendingWrite,
} from '../config/firebase';
import {
  CancelRequest,
  CancelRequestStatus,
  InventoryUnit,
  Order,
  OrderItem,
  OrderStatus,
  PaginatedResult,
  RecipeItem,
  UserAccount,
} from '../types/models';
import {getMonthKeyFromDateKey} from '../utils/attendance';
import {requireCafeId} from '../utils/formatters';
import {convertUnit, getTodayDateKey, roundQty, roundTND} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';
import {getSummaryDocRef} from './dailySummaryService';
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

export function mapOrderDoc(id: string, data: DocumentData): Order {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items: OrderItem[] = rawItems.map((it) => ({
    productId: String(it.productId || ''),
    nameAr: String(it.nameAr || ''),
    nameEn: String(it.nameEn || ''),
    nameFr: String(it.nameFr || ''),
    unitPrice: Number(it.unitPrice || 0),
    costAtSale: typeof it.costAtSale === 'number' ? Number(it.costAtSale) : undefined,
    quantity: Number(it.quantity || 1),
    lineTotal: Number(it.lineTotal || 0),
  }));

  return {
    id,
    cafeId: String(data.cafeId || ''),
    dateKey: String(data.dateKey || ''),
    orderNumber: Number(data.orderNumber || 0),
    items,
    totalAmount: Number(data.totalAmount || 0),
    totalCost: typeof data.totalCost === 'number' ? Number(data.totalCost) : undefined,
    isOfflineOrder: Boolean(data.isOfflineOrder),
    paymentMethod: 'cash',
    note: String(data.note || ''),
    status: (data.status as OrderStatus) || 'completed',
    workerUid: String(data.workerUid || ''),
    workerUsername: String(data.workerUsername || ''),
    shiftId: String(data.shiftId || ''),
    cancelReason: String(data.cancelReason || ''),
    cancelledByUid: String(data.cancelledByUid || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapCancelRequestDoc(id: string, data: DocumentData): CancelRequest {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    orderId: String(data.orderId || ''),
    orderNumber: Number(data.orderNumber || 0),
    orderTotal: Number(data.orderTotal || 0),
    reason: String(data.reason || ''),
    status: (data.status as CancelRequestStatus) || 'pending',
    requestedByUid: String(data.requestedByUid || ''),
    requestedByUsername: String(data.requestedByUsername || ''),
    reviewedByUid: String(data.reviewedByUid || ''),
    reviewedByUsername: String(data.reviewedByUsername || ''),
    reviewNote: String(data.reviewNote || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

/**
 * Live listener scoped strictly to Today's orders (max 100) to avoid scanning historical orders.
 */
export function subscribeToTodayOrders(
  cafeId: string,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'orders';
  const todayKey = getTodayDateKey();
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('dateKey', '==', todayKey),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    activeUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapOrderDoc(d.id, d.data()))
          .filter((o) => o.dateKey === todayKey)
          .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
          .slice(0, 100);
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
      onData(snapshot.docs.map((d) => mapOrderDoc(d.id, d.data())));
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

export const subscribeToAllOrders = subscribeToTodayOrders;

export function subscribeToWorkerShiftOrdersToday(
  user: UserAccount,
  onData: (orders: Order[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!user.cafeId || !user.uid) {
    onData([]);
    return () => {};
  }
  const path = 'orders';
  const todayKey = getTodayDateKey();
  const filterField = user.shiftId ? 'shiftId' : 'workerUid';
  const filterValue = user.shiftId || user.uid;

  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', user.cafeId),
    where(filterField, '==', filterValue),
    where('dateKey', '==', todayKey),
    orderBy('createdAt', 'desc'),
    limit(100)
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(
      collection(db, path),
      where('cafeId', '==', user.cafeId),
      where(filterField, '==', filterValue)
    );
    activeUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapOrderDoc(d.id, d.data()))
          .filter((o) => o.dateKey === todayKey)
          .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
          .slice(0, 100);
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
      onData(snapshot.docs.map((d) => mapOrderDoc(d.id, d.data())));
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

export async function fetchOrdersPage(params: {
  cafeId: string;
  status?: 'all' | 'completed' | 'cancelled';
  dateKey?: string;
  pageSize?: number;
  cursor?: unknown | null;
}): Promise<PaginatedResult<Order>> {
  const {cafeId, status = 'all', dateKey = '', pageSize = 25, cursor = null} = params;
  if (!cafeId || !auth.currentUser) {
    return {items: [], hasMore: false, lastDoc: null};
  }
  const path = 'orders';

  try {
    const constraints: QueryConstraint[] = [where('cafeId', '==', cafeId)];
    if (dateKey) {
      constraints.push(where('dateKey', '==', dateKey));
    }
    if (status !== 'all') {
      constraints.push(where('status', '==', status));
    }
    constraints.push(orderBy('createdAt', 'desc'));
    if (cursor) {
      constraints.push(startAfter(cursor as QueryDocumentSnapshot));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map((d) => mapOrderDoc(d.id, d.data())),
      hasMore,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      let list = snap.docs
        .map((d) => mapOrderDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      if (dateKey) list = list.filter((o) => o.dateKey === dateKey);
      if (status !== 'all') list = list.filter((o) => o.status === status);
      return {items: list, hasMore: false, lastDoc: null};
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchOrdersForReportRange(params: {
  cafeId: string;
  startDateKey: string;
  endDateKey: string;
  workerUid?: string;
  shiftId?: string;
}): Promise<Order[]> {
  const {cafeId, startDateKey, endDateKey, workerUid, shiftId} = params;
  if (!cafeId || !auth.currentUser) return [];
  const path = 'orders';

  try {
    const constraints: QueryConstraint[] = [where('cafeId', '==', cafeId)];
    if (workerUid && workerUid !== 'all') {
      constraints.push(where('workerUid', '==', workerUid));
    } else if (shiftId && shiftId !== 'all') {
      constraints.push(where('shiftId', '==', shiftId));
    }
    constraints.push(where('dateKey', '>=', startDateKey));
    constraints.push(where('dateKey', '<=', endDateKey));
    constraints.push(orderBy('dateKey', 'desc'));
    constraints.push(limit(500));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    let list = snap.docs.map((d) => mapOrderDoc(d.id, d.data()));
    if (workerUid && workerUid !== 'all' && shiftId && shiftId !== 'all') {
      list = list.filter((o) => o.shiftId === shiftId);
    }
    return list;
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      return snap.docs
        .map((d) => mapOrderDoc(d.id, d.data()))
        .filter((o) => {
          if (o.dateKey < startDateKey || o.dateKey > endDateKey) return false;
          if (workerUid && workerUid !== 'all' && o.workerUid !== workerUid) return false;
          if (shiftId && shiftId !== 'all' && o.shiftId !== shiftId) return false;
          return true;
        })
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeToAllCancelRequests(
  cafeId: string,
  onData: (requests: CancelRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'cancelRequests';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapCancelRequestDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToWorkerCancelRequests(
  cafeId: string,
  workerUid: string,
  onData: (requests: CancelRequest[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId || !workerUid) {
    onData([]);
    return () => {};
  }
  const path = 'cancelRequests';
  const q = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('requestedByUid', '==', workerUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapCancelRequestDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export interface CartEntry {
  productId: string;
  quantity: number;
}

export interface OrderCreationResult {
  orderId: string;
  orderNumber: number;
  totalAmount: number;
  negativeStockItems: string[];
  isOfflineOrder?: boolean;
}

function isOfflineNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const code = (error as {code?: string})?.code || '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('network') ||
    msg.includes('failed to get document')
  );
}

/**
 * Offline POS fallback using `writeBatch` + `increment()` queued to IndexedDB persistence.
 * Transactions cannot run offline; batch writes queue locally and sync automatically when online.
 */
async function createOfflineOrderBatch(
  worker: UserAccount,
  cartEntries: CartEntry[],
  note: string
): Promise<OrderCreationResult> {
  const cafeId = requireCafeId(worker.cafeId);
  const dateKey = getTodayDateKey();
  const summaryRef = getSummaryDocRef(cafeId, dateKey);
  const orderRef = doc(collection(db, 'orders'));

  try {
    const [summarySnap, ...productSnaps] = await Promise.all([
      getDoc(summaryRef),
      ...cartEntries.map((c) => getDoc(doc(db, 'products', c.productId))),
    ]);

    const orderItems: OrderItem[] = [];
    let totalAmount = 0;
    let orderTotalCost = 0;
    let orderTotalItemsSold = 0;
    const demandByItem = new Map<string, {quantity: number; unit: InventoryUnit}[]>();

    for (let i = 0; i < cartEntries.length; i++) {
      const snap = productSnaps[i];
      const entry = cartEntries[i];
      if (!snap.exists()) {
        throw new Error(`PRODUCT_NOT_FOUND:${entry.productId}`);
      }
      const pData = snap.data();
      if (String(pData.cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      if (pData.isActive === false) {
        throw new Error(`PRODUCT_INACTIVE:${entry.productId}`);
      }

      const unitPrice = roundTND(Number(pData.price || 0));
      const unitCost = roundTND(Number(pData.computedCost || 0));
      const qty = Math.max(1, Math.min(200, Math.round(entry.quantity)));
      const lineTotal = roundTND(unitPrice * qty);
      totalAmount = roundTND(totalAmount + lineTotal);
      orderTotalCost = roundTND(orderTotalCost + roundTND(unitCost * qty));
      orderTotalItemsSold += qty;

      orderItems.push({
        productId: snap.id,
        nameAr: String(pData.nameAr || ''),
        nameEn: String(pData.nameEn || ''),
        nameFr: String(pData.nameFr || ''),
        unitPrice,
        costAtSale: unitCost,
        quantity: qty,
        lineTotal,
      });

      const recipe = Array.isArray(pData.recipe) ? (pData.recipe as RecipeItem[]) : [];
      for (const r of recipe) {
        if (!r.itemId || Number(r.quantity) <= 0) continue;
        const existingList = demandByItem.get(r.itemId) || [];
        existingList.push({quantity: Number(r.quantity) * qty, unit: r.unit});
        demandByItem.set(r.itemId, existingList);
      }
    }

    const uniqueItemIds = Array.from(demandByItem.keys());
    const invSnaps = await Promise.all(
      uniqueItemIds.map((itemId) => getDoc(doc(db, 'inventory', itemId)))
    );

    const offlineOrderNumber = 900000 + (Math.floor(Date.now() / 100) % 99000);
    const now = serverTimestamp();
    const batch = writeBatch(db);

    batch.set(orderRef, {
      id: orderRef.id,
      cafeId,
      dateKey,
      orderNumber: offlineOrderNumber,
      items: orderItems,
      totalAmount,
      totalCost: orderTotalCost,
      isOfflineOrder: true,
      paymentMethod: 'cash',
      note: note.trim().slice(0, 300),
      status: 'completed',
      workerUid: worker.uid,
      workerUsername: worker.username,
      shiftId: worker.shiftId || '',
      cancelReason: '',
      cancelledByUid: '',
      createdAt: now,
      updatedAt: now,
    });

    // Update dailySummary via atomic increments ONLY if summary doc is already cached;
    // otherwise Rebuild Daily Summary reconciles missing days cleanly once online.
    if (summarySnap.exists()) {
      batch.update(summaryRef, {
        completedOrdersCount: increment(1),
        totalSales: increment(totalAmount),
        totalCost: increment(orderTotalCost),
        totalItemsSold: increment(orderTotalItemsSold),
        lastOrderId: orderRef.id,
        updatedAt: now,
      });
    }

    const negativeStockItems: string[] = [];
    for (let idx = 0; idx < uniqueItemIds.length; idx++) {
      const itemId = uniqueItemIds[idx];
      const invSnap = invSnaps[idx];
      if (!invSnap.exists()) continue;

      const invData = invSnap.data();
      if (String(invData.cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      const invUnit = (invData.unit as InventoryUnit) || 'piece';
      const invName = String(invData.name || '');
      const currentQty = Number(invData.currentQty || 0);

      const demands = demandByItem.get(itemId) || [];
      let totalDeduct = 0;
      for (const d of demands) {
        totalDeduct += convertUnit(d.quantity, d.unit, invUnit);
      }
      totalDeduct = roundQty(totalDeduct);
      if (totalDeduct <= 0) continue;

      if (roundQty(currentQty - totalDeduct) < 0) {
        negativeStockItems.push(invName);
      }

      const moveRef = doc(collection(db, 'stockMovements'));
      batch.set(moveRef, {
        id: moveRef.id,
        cafeId,
        itemId,
        itemName: invName,
        type: 'sale',
        quantityDelta: -totalDeduct,
        unit: invUnit,
        totalCost: 0,
        supplier: '',
        reason: `Offline Order #${offlineOrderNumber}`,
        orderId: orderRef.id,
        movementDate: dateKey,
        performedByUid: worker.uid,
        performedByUsername: worker.username,
        createdAt: now,
      });

      batch.update(doc(db, 'inventory', itemId), {
        currentQty: increment(-totalDeduct),
        lastMovementId: moveRef.id,
        updatedAt: now,
      });
    }

    const releaseSync = registerPendingWrite();
    const commitPromise = batch.commit().then(
      () => {
        releaseSync();
      },
      (err) => {
        releaseSync();
        console.warn('Offline POS batch sync error:', err);
      }
    );

    // Wait briefly in case connection just recovered; never block UI offline
    await Promise.race([
      commitPromise,
      new Promise<void>((resolve) => window.setTimeout(resolve, 180)),
    ]);

    return {
      orderId: orderRef.id,
      orderNumber: offlineOrderNumber,
      totalAmount,
      negativeStockItems,
      isOfflineOrder: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderRef.id}`);
  }
}

export async function createOrderTransaction(
  worker: UserAccount,
  cartEntries: CartEntry[],
  note: string
): Promise<OrderCreationResult> {
  if (cartEntries.length === 0 || cartEntries.length > 7) {
    throw new Error('INVALID_CART_SIZE');
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return createOfflineOrderBatch(worker, cartEntries, note);
  }

  const cafeId = requireCafeId(worker.cafeId);
  const dateKey = getTodayDateKey();
  const monthKey = getMonthKeyFromDateKey(dateKey);
  const counterId = `${cafeId}_${dateKey.replace(/-/g, '')}`;
  const counterRef = doc(db, 'counters', counterId);
  const summaryRef = getSummaryDocRef(cafeId, dateKey);
  const orderRef = doc(collection(db, 'orders'));

  try {
    return await runTransaction(db, async (tx) => {
      // 1. Read counter, dailySummary, and all products in the cart
      const [counterSnap, summarySnap, ...productSnaps] = await Promise.all([
        tx.get(counterRef),
        tx.get(summaryRef),
        ...cartEntries.map((c) => tx.get(doc(db, 'products', c.productId))),
      ]);

      const orderItems: OrderItem[] = [];
      let totalAmount = 0;
      let orderTotalCost = 0;
      let orderTotalItemsSold = 0;

      // Aggregate ingredient demands by inventory itemId
      const demandByItem = new Map<
        string,
        {quantity: number; unit: InventoryUnit}[]
      >();

      for (let i = 0; i < cartEntries.length; i++) {
        const snap = productSnaps[i];
        const entry = cartEntries[i];
        if (!snap.exists()) {
          throw new Error(`PRODUCT_NOT_FOUND:${entry.productId}`);
        }
        const pData = snap.data();
        if (String(pData.cafeId || '') !== cafeId) {
          throw new Error('CROSS_TENANT_ACCESS_DENIED');
        }
        if (pData.isActive === false) {
          throw new Error(`PRODUCT_INACTIVE:${entry.productId}`);
        }

        const unitPrice = roundTND(Number(pData.price || 0));
        const unitCost = roundTND(Number(pData.computedCost || 0));
        const qty = Math.max(1, Math.min(200, Math.round(entry.quantity)));
        const lineTotal = roundTND(unitPrice * qty);
        totalAmount = roundTND(totalAmount + lineTotal);
        orderTotalCost = roundTND(orderTotalCost + roundTND(unitCost * qty));
        orderTotalItemsSold += qty;

        orderItems.push({
          productId: snap.id,
          nameAr: String(pData.nameAr || ''),
          nameEn: String(pData.nameEn || ''),
          nameFr: String(pData.nameFr || ''),
          unitPrice,
          costAtSale: unitCost,
          quantity: qty,
          lineTotal,
        });

        const recipe = Array.isArray(pData.recipe) ? (pData.recipe as RecipeItem[]) : [];
        for (const r of recipe) {
          if (!r.itemId || Number(r.quantity) <= 0) continue;
          const existingList = demandByItem.get(r.itemId) || [];
          existingList.push({
            quantity: Number(r.quantity) * qty,
            unit: r.unit,
          });
          demandByItem.set(r.itemId, existingList);
        }
      }

      // 2. Read all unique inventory documents BEFORE any writes
      const uniqueItemIds = Array.from(demandByItem.keys());
      const invSnaps = await Promise.all(
        uniqueItemIds.map((itemId) => tx.get(doc(db, 'inventory', itemId)))
      );

      const nextSeq = counterSnap.exists() ? Number(counterSnap.data().seq || 0) + 1 : 1;
      const now = serverTimestamp();

      // 3. Write order
      tx.set(orderRef, {
        id: orderRef.id,
        cafeId,
        dateKey,
        orderNumber: nextSeq,
        items: orderItems,
        totalAmount,
        totalCost: orderTotalCost,
        isOfflineOrder: false,
        paymentMethod: 'cash',
        note: note.trim().slice(0, 300),
        status: 'completed',
        workerUid: worker.uid,
        workerUsername: worker.username,
        shiftId: worker.shiftId || '',
        cancelReason: '',
        cancelledByUid: '',
        createdAt: now,
        updatedAt: now,
      });

      // 4. Write or update daily counter
      if (counterSnap.exists()) {
        tx.update(counterRef, {
          seq: nextSeq,
          lastOrderId: orderRef.id,
          updatedAt: now,
        });
      } else {
        tx.set(counterRef, {
          id: counterId,
          cafeId,
          dateKey,
          seq: nextSeq,
          lastOrderId: orderRef.id,
          updatedAt: now,
        });
      }

      // 5. Write or update pre-aggregated dailySummary atomically
      if (summarySnap.exists()) {
        const sData = summarySnap.data();
        const prevSales = Number(sData.totalSales || 0);
        const prevCost = Number(sData.totalCost || 0);
        tx.update(summaryRef, {
          completedOrdersCount: Number(sData.completedOrdersCount || 0) + 1,
          totalSales: Math.max(prevSales, roundTND(prevSales + totalAmount)),
          totalCost: Math.max(prevCost, roundTND(prevCost + orderTotalCost)),
          totalItemsSold: Number(sData.totalItemsSold || 0) + orderTotalItemsSold,
          lastOrderId: orderRef.id,
          updatedAt: now,
        });
      } else {
        tx.set(summaryRef, {
          id: `${cafeId}_${dateKey}`,
          cafeId,
          dateKey,
          monthKey,
          completedOrdersCount: 1,
          cancelledOrdersCount: 0,
          totalSales: totalAmount,
          cancelledAmount: 0,
          totalCost: orderTotalCost,
          totalItemsSold: orderTotalItemsSold,
          lastOrderId: orderRef.id,
          updatedAt: now,
        });
      }

      // 6. Deduct inventory & write stock movements (allowing negative stock with warning)
      const negativeStockItems: string[] = [];

      for (let idx = 0; idx < uniqueItemIds.length; idx++) {
        const itemId = uniqueItemIds[idx];
        const invSnap = invSnaps[idx];
        if (!invSnap.exists()) continue;

        const invData = invSnap.data();
        if (String(invData.cafeId || '') !== cafeId) {
          throw new Error('CROSS_TENANT_ACCESS_DENIED');
        }
        const invUnit = (invData.unit as InventoryUnit) || 'piece';
        const invName = String(invData.name || '');
        const currentQty = Number(invData.currentQty || 0);

        const demands = demandByItem.get(itemId) || [];
        let totalDeduct = 0;
        for (const d of demands) {
          totalDeduct += convertUnit(d.quantity, d.unit, invUnit);
        }
        totalDeduct = roundQty(totalDeduct);
        if (totalDeduct <= 0) continue;

        const nextQty = roundQty(currentQty - totalDeduct);
        if (nextQty < 0) {
          negativeStockItems.push(invName);
        }

        const moveRef = doc(collection(db, 'stockMovements'));
        tx.set(moveRef, {
          id: moveRef.id,
          cafeId,
          itemId,
          itemName: invName,
          type: 'sale',
          quantityDelta: -totalDeduct,
          unit: invUnit,
          totalCost: 0,
          supplier: '',
          reason: `Order #${nextSeq}`,
          orderId: orderRef.id,
          movementDate: dateKey,
          performedByUid: worker.uid,
          performedByUsername: worker.username,
          createdAt: now,
        });

        tx.update(doc(db, 'inventory', itemId), {
          currentQty: nextQty,
          lastMovementId: moveRef.id,
          updatedAt: now,
        });
      }

      return {
        orderId: orderRef.id,
        orderNumber: nextSeq,
        totalAmount,
        negativeStockItems,
        isOfflineOrder: false,
      };
    });
  } catch (error) {
    if (isOfflineNetworkError(error)) {
      return createOfflineOrderBatch(worker, cartEntries, note);
    }
    handleFirestoreError(error, OperationType.WRITE, `orders/${orderRef.id}`);
  }
}

export async function requestOrderCancel(
  worker: UserAccount,
  order: Order,
  reason: string
): Promise<string> {
  const cafeId = requireCafeId(worker.cafeId);
  if (order.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const reqRef = doc(collection(db, 'cancelRequests'));
  const auditRef = createAuditDocRef();

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(reqRef, {
      id: reqRef.id,
      cafeId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      orderTotal: order.totalAmount,
      reason: reason.trim().slice(0, 300),
      status: 'pending',
      requestedByUid: worker.uid,
      requestedByUsername: worker.username,
      reviewedByUid: '',
      reviewedByUsername: '',
      reviewNote: '',
      createdAt: now,
      updatedAt: now,
    });

    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'REQUEST_CANCEL',
        targetUid: order.id,
        targetUsername: `Order #${order.orderNumber}`,
        performedByUid: worker.uid,
        performedByUsername: worker.username,
        details: `Requested cancellation for Order #${order.orderNumber} (${order.totalAmount.toFixed(3)} TND): ${reason.trim()}.`,
      })
    );

    const notifRef = createNotificationDocRef();
    batch.set(
      notifRef,
      buildNotificationPayload({
        id: notifRef.id,
        cafeId,
        recipientRole: 'admin',
        type: 'cancel_request',
        targetTab: 'cancellations',
        referenceId: reqRef.id,
        actorName: worker.fullName || worker.username,
        orderNumber: order.orderNumber,
        amount: order.totalAmount,
        dateKey: order.dateKey,
        createdByUid: worker.uid,
      })
    );

    await batch.commit();
    return reqRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cancelRequests/${reqRef.id}`);
  }
}

export async function reviewCancelRequest(
  adminUser: UserAccount,
  cancelReq: CancelRequest,
  approve: boolean,
  reviewNote: string,
  restoreStock = false
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (cancelReq.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const reqRef = doc(db, 'cancelRequests', cancelReq.id);
  const orderRef = doc(db, 'orders', cancelReq.orderId);
  const auditRef = createAuditDocRef();

  if (!approve) {
    try {
      const batch = writeBatch(db);
      const now = serverTimestamp();
      batch.update(reqRef, {
        status: 'rejected',
        reviewedByUid: adminUser.uid,
        reviewedByUsername: adminUser.username,
        reviewNote: reviewNote.trim().slice(0, 300),
        updatedAt: now,
      });

      batch.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'REJECT_CANCEL',
          targetUid: cancelReq.orderId,
          targetUsername: `Order #${cancelReq.orderNumber}`,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Rejected cancel request for Order #${cancelReq.orderNumber}: ${reviewNote.trim() || '-'}.`,
        })
      );

      const notifRef = createNotificationDocRef();
      batch.set(
        notifRef,
        buildNotificationPayload({
          id: notifRef.id,
          cafeId,
          recipientRole: 'worker',
          recipientUid: cancelReq.requestedByUid,
          type: 'cancel_reviewed',
          targetTab: 'orders',
          referenceId: cancelReq.id,
          actorName: adminUser.fullName || adminUser.username,
          orderNumber: cancelReq.orderNumber,
          amount: cancelReq.orderTotal,
          decision: 'rejected',
          createdByUid: adminUser.uid,
        })
      );

      await batch.commit();
      return;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `cancelRequests/${cancelReq.id}`);
    }
  }

  try {
    await runTransaction(db, async (tx) => {
      const reqSnap = await tx.get(reqRef);
      const orderSnap = await tx.get(orderRef);

      if (!reqSnap.exists() || !orderSnap.exists()) {
        throw new Error('ORDER_OR_REQUEST_NOT_FOUND');
      }
      if (
        String(reqSnap.data().cafeId || '') !== cafeId ||
        String(orderSnap.data().cafeId || '') !== cafeId
      ) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      if (reqSnap.data().status !== 'pending' || orderSnap.data().status !== 'completed') {
        throw new Error('INVALID_CANCELLATION_STATE');
      }

      const orderDateKey = String(orderSnap.data().dateKey || getTodayDateKey());
      const orderTotalAmount = Number(orderSnap.data().totalAmount || 0);
      const summaryRef = getSummaryDocRef(cafeId, orderDateKey);
      const summarySnap = await tx.get(summaryRef);

      const orderItems = Array.isArray(orderSnap.data().items)
        ? (orderSnap.data().items as OrderItem[])
        : [];
      const productSnaps = await Promise.all(
        orderItems.map((it) => tx.get(doc(db, 'products', it.productId)))
      );

      const restoreByItem = new Map<string, {quantity: number; unit: InventoryUnit}[]>();
      let cancelledCogs = 0;
      let cancelledItemsCount = 0;

      for (let i = 0; i < orderItems.length; i++) {
        const pSnap = productSnaps[i];
        const qty = Number(orderItems[i].quantity || 1);
        cancelledItemsCount += qty;

        const unitCost =
          typeof orderItems[i].costAtSale === 'number'
            ? Number(orderItems[i].costAtSale)
            : pSnap.exists()
              ? roundTND(Number(pSnap.data().computedCost || 0))
              : 0;
        cancelledCogs = roundTND(cancelledCogs + roundTND(unitCost * qty));

        if (!restoreStock || !pSnap.exists()) continue;

        const recipe = Array.isArray(pSnap.data().recipe)
          ? (pSnap.data().recipe as RecipeItem[])
          : [];
        for (const r of recipe) {
          if (!r.itemId || Number(r.quantity) <= 0) continue;
          const list = restoreByItem.get(r.itemId) || [];
          list.push({quantity: Number(r.quantity) * qty, unit: r.unit});
          restoreByItem.set(r.itemId, list);
        }
      }

      const uniqueItemIds = restoreStock ? Array.from(restoreByItem.keys()) : [];
      const invSnaps = restoreStock
        ? await Promise.all(uniqueItemIds.map((id) => tx.get(doc(db, 'inventory', id))))
        : [];

      const now = serverTimestamp();
      const dateKey = getTodayDateKey();

      tx.update(reqRef, {
        status: 'approved',
        reviewedByUid: adminUser.uid,
        reviewedByUsername: adminUser.username,
        reviewNote: reviewNote.trim().slice(0, 300),
        updatedAt: now,
      });

      tx.update(orderRef, {
        status: 'cancelled',
        cancelReason: cancelReq.reason,
        cancelledByUid: adminUser.uid,
        updatedAt: now,
      });

      if (summarySnap.exists()) {
        const sData = summarySnap.data();
        tx.update(summaryRef, {
          completedOrdersCount: Math.max(0, Number(sData.completedOrdersCount || 0) - 1),
          cancelledOrdersCount: Number(sData.cancelledOrdersCount || 0) + 1,
          totalSales: roundTND(Math.max(0, Number(sData.totalSales || 0) - orderTotalAmount)),
          cancelledAmount: roundTND(Number(sData.cancelledAmount || 0) + orderTotalAmount),
          totalCost: roundTND(Math.max(0, Number(sData.totalCost || 0) - cancelledCogs)),
          totalItemsSold: Math.max(0, Number(sData.totalItemsSold || 0) - cancelledItemsCount),
          updatedAt: now,
        });
      }

      if (restoreStock) {
        for (let i = 0; i < uniqueItemIds.length; i++) {
          const itemId = uniqueItemIds[i];
          const invSnap = invSnaps[i];
          if (!invSnap.exists()) continue;

          const invData = invSnap.data();
          const invUnit = (invData.unit as InventoryUnit) || 'piece';
          const invName = String(invData.name || '');
          const currentQty = Number(invData.currentQty || 0);

          const itemsToReturn = restoreByItem.get(itemId) || [];
          let totalRestore = 0;
          for (const r of itemsToReturn) {
            totalRestore += convertUnit(r.quantity, r.unit, invUnit);
          }
          totalRestore = roundQty(totalRestore);
          if (totalRestore <= 0) continue;

          const moveRef = doc(collection(db, 'stockMovements'));
          tx.set(moveRef, {
            id: moveRef.id,
            cafeId,
            itemId,
            itemName: invName,
            type: 'return',
            quantityDelta: totalRestore,
            unit: invUnit,
            totalCost: 0,
            supplier: '',
            reason: `Return Order #${cancelReq.orderNumber}: ${cancelReq.reason}`.slice(0, 300),
            orderId: cancelReq.orderId,
            movementDate: dateKey,
            performedByUid: adminUser.uid,
            performedByUsername: adminUser.username,
            createdAt: now,
          });

          tx.update(doc(db, 'inventory', itemId), {
            currentQty: roundQty(currentQty + totalRestore),
            lastMovementId: moveRef.id,
            updatedAt: now,
          });
        }
      }

      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'APPROVE_CANCEL',
          targetUid: cancelReq.orderId,
          targetUsername: `Order #${cancelReq.orderNumber}`,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: restoreStock
            ? `Approved cancel request for Order #${cancelReq.orderNumber} and restored stock.`
            : `Approved cancel request for Order #${cancelReq.orderNumber} (consumed ingredients kept deducted).`,
        })
      );

      const notifRef = createNotificationDocRef();
      tx.set(
        notifRef,
        buildNotificationPayload({
          id: notifRef.id,
          cafeId,
          recipientRole: 'worker',
          recipientUid: cancelReq.requestedByUid,
          type: 'cancel_reviewed',
          targetTab: 'orders',
          referenceId: cancelReq.id,
          actorName: adminUser.fullName || adminUser.username,
          orderNumber: cancelReq.orderNumber,
          amount: cancelReq.orderTotal,
          decision: 'approved',
          createdByUid: adminUser.uid,
        })
      );
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `cancelRequests/${cancelReq.id}`);
  }
}

export async function directCancelOrder(
  adminUser: UserAccount,
  order: Order,
  reason: string,
  restoreStock = false
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (order.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const orderRef = doc(db, 'orders', order.id);
  const auditRef = createAuditDocRef();

  try {
    await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) throw new Error('ORDER_NOT_FOUND');
      if (String(orderSnap.data().cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      if (orderSnap.data().status !== 'completed') throw new Error('ALREADY_CANCELLED');

      const orderDateKey = String(orderSnap.data().dateKey || getTodayDateKey());
      const orderTotalAmount = Number(orderSnap.data().totalAmount || 0);
      const summaryRef = getSummaryDocRef(cafeId, orderDateKey);
      const summarySnap = await tx.get(summaryRef);

      const orderItems = Array.isArray(orderSnap.data().items)
        ? (orderSnap.data().items as OrderItem[])
        : [];
      const productSnaps = await Promise.all(
        orderItems.map((it) => tx.get(doc(db, 'products', it.productId)))
      );

      const restoreByItem = new Map<string, {quantity: number; unit: InventoryUnit}[]>();
      let cancelledCogs = 0;
      let cancelledItemsCount = 0;

      for (let i = 0; i < orderItems.length; i++) {
        const pSnap = productSnaps[i];
        const qty = Number(orderItems[i].quantity || 1);
        cancelledItemsCount += qty;

        const unitCost =
          typeof orderItems[i].costAtSale === 'number'
            ? Number(orderItems[i].costAtSale)
            : pSnap.exists()
              ? roundTND(Number(pSnap.data().computedCost || 0))
              : 0;
        cancelledCogs = roundTND(cancelledCogs + roundTND(unitCost * qty));

        if (!restoreStock || !pSnap.exists()) continue;

        const recipe = Array.isArray(pSnap.data().recipe)
          ? (pSnap.data().recipe as RecipeItem[])
          : [];
        for (const r of recipe) {
          if (!r.itemId || Number(r.quantity) <= 0) continue;
          const list = restoreByItem.get(r.itemId) || [];
          list.push({quantity: Number(r.quantity) * qty, unit: r.unit});
          restoreByItem.set(r.itemId, list);
        }
      }

      const uniqueItemIds = restoreStock ? Array.from(restoreByItem.keys()) : [];
      const invSnaps = restoreStock
        ? await Promise.all(uniqueItemIds.map((id) => tx.get(doc(db, 'inventory', id))))
        : [];

      const now = serverTimestamp();
      const dateKey = getTodayDateKey();
      const cleanReason = reason.trim().slice(0, 300);

      tx.update(orderRef, {
        status: 'cancelled',
        cancelReason: cleanReason,
        cancelledByUid: adminUser.uid,
        updatedAt: now,
      });

      if (summarySnap.exists()) {
        const sData = summarySnap.data();
        tx.update(summaryRef, {
          completedOrdersCount: Math.max(0, Number(sData.completedOrdersCount || 0) - 1),
          cancelledOrdersCount: Number(sData.cancelledOrdersCount || 0) + 1,
          totalSales: roundTND(Math.max(0, Number(sData.totalSales || 0) - orderTotalAmount)),
          cancelledAmount: roundTND(Number(sData.cancelledAmount || 0) + orderTotalAmount),
          totalCost: roundTND(Math.max(0, Number(sData.totalCost || 0) - cancelledCogs)),
          totalItemsSold: Math.max(0, Number(sData.totalItemsSold || 0) - cancelledItemsCount),
          updatedAt: now,
        });
      }

      if (restoreStock) {
        for (let i = 0; i < uniqueItemIds.length; i++) {
          const itemId = uniqueItemIds[i];
          const invSnap = invSnaps[i];
          if (!invSnap.exists()) continue;

          const invData = invSnap.data();
          const invUnit = (invData.unit as InventoryUnit) || 'piece';
          const invName = String(invData.name || '');
          const currentQty = Number(invData.currentQty || 0);

          const itemsToReturn = restoreByItem.get(itemId) || [];
          let totalRestore = 0;
          for (const r of itemsToReturn) {
            totalRestore += convertUnit(r.quantity, r.unit, invUnit);
          }
          totalRestore = roundQty(totalRestore);
          if (totalRestore <= 0) continue;

          const moveRef = doc(collection(db, 'stockMovements'));
          tx.set(moveRef, {
            id: moveRef.id,
            cafeId,
            itemId,
            itemName: invName,
            type: 'return',
            quantityDelta: totalRestore,
            unit: invUnit,
            totalCost: 0,
            supplier: '',
            reason: `Cancel Order #${order.orderNumber}: ${cleanReason}`.slice(0, 300),
            orderId: order.id,
            movementDate: dateKey,
            performedByUid: adminUser.uid,
            performedByUsername: adminUser.username,
            createdAt: now,
          });

          tx.update(doc(db, 'inventory', itemId), {
            currentQty: roundQty(currentQty + totalRestore),
            lastMovementId: moveRef.id,
            updatedAt: now,
          });
        }
      }

      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'CANCEL_ORDER',
          targetUid: order.id,
          targetUsername: `Order #${order.orderNumber}`,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: restoreStock
            ? `Directly cancelled Order #${order.orderNumber} (${cleanReason}) and restored stock.`
            : `Directly cancelled Order #${order.orderNumber} (${cleanReason}) — consumed ingredients kept deducted.`,
        })
      );
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
  }
}
