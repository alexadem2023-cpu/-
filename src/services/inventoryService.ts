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
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  AdjustmentInput,
  InventoryItem,
  InventoryItemInput,
  InventoryUnit,
  PaginatedResult,
  Product,
  StockMovement,
  StockMovementType,
  SupplyInput,
  UserAccount,
  WasteInput,
} from '../types/models';
import {requireCafeId} from '../utils/formatters';
import {convertUnit, getTodayDateKey, roundQty, roundTND} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function mapInventoryDoc(id: string, data: DocumentData): InventoryItem {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    name: String(data.name || ''),
    unit: (data.unit as InventoryUnit) || 'piece',
    currentQty: Number(data.currentQty || 0),
    minThreshold: Number(data.minThreshold || 0),
    unitCost: Number(data.unitCost || 0),
    lastMovementId: String(data.lastMovementId || ''),
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapStockMovementDoc(id: string, data: DocumentData): StockMovement {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    itemId: String(data.itemId || ''),
    itemName: String(data.itemName || ''),
    type: (data.type as StockMovementType) || 'adjustment',
    quantityDelta: Number(data.quantityDelta || 0),
    unit: (data.unit as InventoryUnit) || 'piece',
    totalCost: Number(data.totalCost || 0),
    supplier: String(data.supplier || ''),
    reason: String(data.reason || ''),
    orderId: String(data.orderId || ''),
    movementDate: String(data.movementDate || ''),
    performedByUid: String(data.performedByUid || ''),
    performedByUsername: String(data.performedByUsername || ''),
    createdAt: toDate(data.createdAt),
  };
}

export function subscribeToInventory(
  cafeId: string,
  onData: (items: InventoryItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'inventory';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapInventoryDoc(d.id, d.data()))
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

function isMissingIndexError(error: unknown): boolean {
  const code = (error as {code?: string})?.code || '';
  const msg = (error as {message?: string})?.message || '';
  return code === 'failed-precondition' || msg.includes('index');
}

export function subscribeToStockMovements(
  cafeId: string,
  onData: (movements: StockMovement[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'stockMovements';
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    orderBy('createdAt', 'desc'),
    limit(40)
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    activeUnsub = onSnapshot(
      qFallback,
      (snapshot) => {
        const list = snapshot.docs
          .map((d) => mapStockMovementDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
          .slice(0, 40);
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
      onData(snapshot.docs.map((d) => mapStockMovementDoc(d.id, d.data())));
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

export async function fetchStockMovementsPage(params: {
  cafeId: string;
  pageSize?: number;
  cursor?: unknown | null;
}): Promise<PaginatedResult<StockMovement>> {
  const {cafeId, pageSize = 40, cursor = null} = params;
  if (!cafeId) {
    return {items: [], hasMore: false, lastDoc: null};
  }
  const path = 'stockMovements';

  try {
    const constraints: QueryConstraint[] = [
      where('cafeId', '==', cafeId),
      orderBy('createdAt', 'desc'),
    ];
    if (cursor) {
      constraints.push(startAfter(cursor as QueryDocumentSnapshot));
    }
    constraints.push(limit(pageSize + 1));

    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    return {
      items: docs.map((d) => mapStockMovementDoc(d.id, d.data())),
      hasMore,
      lastDoc: docs.length > 0 ? docs[docs.length - 1] : null,
    };
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      const list = snap.docs
        .map((d) => mapStockMovementDoc(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
      return {items: list, hasMore: false, lastDoc: null};
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStockMovementsByRange(
  cafeId: string,
  startDateKey: string,
  endDateKey: string
): Promise<StockMovement[]> {
  if (!cafeId) return [];
  const path = 'stockMovements';
  try {
    const qIndexed = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('movementDate', '>=', startDateKey),
      where('movementDate', '<=', endDateKey),
      orderBy('movementDate', 'asc')
    );
    const snap = await getDocs(qIndexed);
    return snap.docs.map((d) => mapStockMovementDoc(d.id, d.data()));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const snap = await getDocs(query(collection(db, path), where('cafeId', '==', cafeId)));
      return snap.docs
        .map((d) => mapStockMovementDoc(d.id, d.data()))
        .filter((m) => m.movementDate >= startDateKey && m.movementDate <= endDateKey)
        .sort((a, b) => a.movementDate.localeCompare(b.movementDate));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createInventoryItem(
  adminUser: UserAccount,
  input: InventoryItemInput
): Promise<string> {
  const itemRef = doc(collection(db, 'inventory'));
  const cafeId = requireCafeId(adminUser.cafeId);
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(itemRef, {
      id: itemRef.id,
      cafeId,
      name: input.name.trim().slice(0, 100),
      unit: input.unit,
      currentQty: roundQty(input.currentQty),
      minThreshold: roundQty(Math.max(0, input.minThreshold)),
      unitCost: roundTND(Math.max(0, input.unitCost)),
      lastMovementId: '',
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
        action: 'CREATE_INVENTORY_ITEM',
        targetUid: itemRef.id,
        targetUsername: input.name.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Created inventory item "${input.name.trim()}" (${input.currentQty} ${input.unit}).`,
      })
    );

    await batch.commit();
    return itemRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `inventory/${itemRef.id}`);
  }
}

export async function updateInventoryItem(
  adminUser: UserAccount,
  item: InventoryItem,
  input: InventoryItemInput
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (item.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const path = `inventory/${item.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'inventory', item.id), {
      name: input.name.trim().slice(0, 100),
      unit: input.unit,
      currentQty: roundQty(input.currentQty),
      minThreshold: roundQty(Math.max(0, input.minThreshold)),
      unitCost: roundTND(Math.max(0, input.unitCost)),
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_INVENTORY_ITEM',
        targetUid: item.id,
        targetUsername: input.name.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated inventory item "${input.name.trim()}".`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInventoryItem(
  adminUser: UserAccount,
  item: InventoryItem
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (item.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const path = `inventory/${item.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'inventory', item.id));

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'DELETE_INVENTORY_ITEM',
        targetUid: item.id,
        targetUsername: item.name,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Deleted inventory item "${item.name}".`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function recordSupply(
  adminUser: UserAccount,
  item: InventoryItem,
  input: SupplyInput
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (item.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const itemRef = doc(db, 'inventory', item.id);
  const moveRef = doc(collection(db, 'stockMovements'));
  const auditRef = createAuditDocRef();

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(itemRef);
      if (!snap.exists()) throw new Error('ITEM_NOT_FOUND');
      if (String(snap.data().cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      const current = Number(snap.data().currentQty || 0);
      const added = roundQty(Math.max(0.0001, input.quantity));
      const nextQty = roundQty(current + added);
      const nextUnitCost =
        input.totalCost > 0 && added > 0
          ? roundTND(input.totalCost / added)
          : Number(snap.data().unitCost || 0);

      tx.update(itemRef, {
        currentQty: nextQty,
        unitCost: nextUnitCost,
        lastMovementId: moveRef.id,
        updatedAt: serverTimestamp(),
      });

      tx.set(moveRef, {
        id: moveRef.id,
        cafeId,
        itemId: item.id,
        itemName: item.name,
        type: 'supply',
        quantityDelta: added,
        unit: item.unit,
        totalCost: roundTND(Math.max(0, input.totalCost)),
        supplier: input.supplier.trim().slice(0, 120),
        reason: '',
        orderId: '',
        movementDate: input.movementDate || getTodayDateKey(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        createdAt: serverTimestamp(),
      });

      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'STOCK_SUPPLY',
          targetUid: item.id,
          targetUsername: item.name,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Supplied +${added} ${item.unit} of "${item.name}" (${roundTND(input.totalCost)} TND, supplier: ${input.supplier.trim() || '-'}).`,
        })
      );
    });
  } catch (error) {
    if (
      error instanceof Error &&
      ['ITEM_NOT_FOUND', 'CROSS_TENANT_ACCESS_DENIED', 'MISSING_CAFE_ID'].includes(error.message)
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `inventory/${item.id}`);
  }
}

export async function recordWaste(
  adminUser: UserAccount,
  item: InventoryItem,
  input: WasteInput
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (item.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const itemRef = doc(db, 'inventory', item.id);
  const moveRef = doc(collection(db, 'stockMovements'));
  const auditRef = createAuditDocRef();

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(itemRef);
      if (!snap.exists()) throw new Error('ITEM_NOT_FOUND');
      if (String(snap.data().cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      const current = Number(snap.data().currentQty || 0);
      const wasted = roundQty(Math.max(0.0001, input.quantity));
      const nextQty = roundQty(current - wasted);

      tx.update(itemRef, {
        currentQty: nextQty,
        lastMovementId: moveRef.id,
        updatedAt: serverTimestamp(),
      });

      tx.set(moveRef, {
        id: moveRef.id,
        cafeId,
        itemId: item.id,
        itemName: item.name,
        type: 'waste',
        quantityDelta: -wasted,
        unit: item.unit,
        totalCost: 0,
        supplier: '',
        reason: input.reason.trim().slice(0, 300),
        orderId: '',
        movementDate: getTodayDateKey(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        createdAt: serverTimestamp(),
      });

      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'STOCK_WASTE',
          targetUid: item.id,
          targetUsername: item.name,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Waste -${wasted} ${item.unit} of "${item.name}": ${input.reason.trim()}.`,
        })
      );
    });
  } catch (error) {
    if (
      error instanceof Error &&
      ['ITEM_NOT_FOUND', 'CROSS_TENANT_ACCESS_DENIED', 'MISSING_CAFE_ID'].includes(error.message)
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `inventory/${item.id}`);
  }
}

export async function adjustInventoryQty(
  adminUser: UserAccount,
  item: InventoryItem,
  input: AdjustmentInput
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (item.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const itemRef = doc(db, 'inventory', item.id);
  const moveRef = doc(collection(db, 'stockMovements'));
  const auditRef = createAuditDocRef();

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(itemRef);
      if (!snap.exists()) throw new Error('ITEM_NOT_FOUND');
      if (String(snap.data().cafeId || '') !== cafeId) {
        throw new Error('CROSS_TENANT_ACCESS_DENIED');
      }
      const current = Number(snap.data().currentQty || 0);
      const targetQty = roundQty(input.newQty);
      const delta = roundQty(targetQty - current);
      if (delta === 0) return;

      tx.update(itemRef, {
        currentQty: targetQty,
        lastMovementId: moveRef.id,
        updatedAt: serverTimestamp(),
      });

      tx.set(moveRef, {
        id: moveRef.id,
        cafeId,
        itemId: item.id,
        itemName: item.name,
        type: 'adjustment',
        quantityDelta: delta,
        unit: item.unit,
        totalCost: 0,
        supplier: '',
        reason: input.reason.trim().slice(0, 300),
        orderId: '',
        movementDate: getTodayDateKey(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        createdAt: serverTimestamp(),
      });

      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'STOCK_ADJUSTMENT',
          targetUid: item.id,
          targetUsername: item.name,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Manual adjustment of "${item.name}" to ${targetQty} ${item.unit} (delta ${delta}): ${input.reason.trim()}.`,
        })
      );
    });
  } catch (error) {
    if (
      error instanceof Error &&
      ['ITEM_NOT_FOUND', 'CROSS_TENANT_ACCESS_DENIED', 'MISSING_CAFE_ID'].includes(error.message)
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `inventory/${item.id}`);
  }
}

export type ProductConsumptionKind = 'waste' | 'returned' | 'internal';

export interface ProductConsumptionLine {
  product: Product;
  quantity: number;
}

/**
 * Deducts all recipe raw materials for wasted, returned-after-prep, or internally consumed drinks/products.
 */
export async function recordProductConsumptionWaste(params: {
  adminUser: UserAccount;
  lines: ProductConsumptionLine[];
  kind: ProductConsumptionKind;
  reason: string;
}): Promise<void> {
  const {adminUser, lines, kind, reason} = params;
  const cafeId = requireCafeId(adminUser.cafeId);
  const activeLines = lines.filter((l) => Number(l.quantity) > 0);
  if (activeLines.length === 0) {
    throw new Error('NO_PRODUCTS_SELECTED');
  }

  for (const l of activeLines) {
    if (l.product.cafeId !== cafeId) {
      throw new Error('CROSS_TENANT_ACCESS_DENIED');
    }
  }

  const requiredByItem = new Map<string, {quantity: number; unit: InventoryUnit}[]>();
  const productSummaryParts: string[] = [];

  for (const line of activeLines) {
    const qty = Math.max(0, Number(line.quantity) || 0);
    if (qty <= 0) continue;
    productSummaryParts.push(`${qty}× ${line.product.nameAr}`);
    for (const r of line.product.recipe || []) {
      if (!r.itemId || Number(r.quantity) <= 0) continue;
      const existing = requiredByItem.get(r.itemId) || [];
      existing.push({quantity: Number(r.quantity) * qty, unit: r.unit});
      requiredByItem.set(r.itemId, existing);
    }
  }

  const uniqueItemIds = Array.from(requiredByItem.keys());
  if (uniqueItemIds.length === 0) {
    throw new Error('NO_RECIPE_INGREDIENTS');
  }
  if (uniqueItemIds.length > 8) {
    throw new Error('TOO_MANY_INGREDIENTS');
  }

  const kindPrefix =
    kind === 'returned'
      ? 'Returned/Remade'
      : kind === 'internal'
        ? 'Internal Use'
        : 'Damaged/Waste';
  const cleanReason = reason.trim();
  const fullReason = `${kindPrefix} (${productSummaryParts.join(', ')})${
    cleanReason ? `: ${cleanReason}` : ''
  }`.slice(0, 300);

  const auditRef = createAuditDocRef();

  try {
    await runTransaction(db, async (tx) => {
      const invSnaps = await Promise.all(
        uniqueItemIds.map((id) => tx.get(doc(db, 'inventory', id)))
      );

      const now = serverTimestamp();
      const dateKey = getTodayDateKey();
      const deductedLabels: string[] = [];

      for (let i = 0; i < uniqueItemIds.length; i++) {
        const itemId = uniqueItemIds[i];
        const snap = invSnaps[i];
        if (!snap.exists()) continue;
        const data = snap.data();
        if (String(data.cafeId || '') !== cafeId) {
          throw new Error('CROSS_TENANT_ACCESS_DENIED');
        }

        const invUnit = (data.unit as InventoryUnit) || 'piece';
        const invName = String(data.name || '');
        const current = Number(data.currentQty || 0);

        const entries = requiredByItem.get(itemId) || [];
        let totalDeduct = 0;
        for (const e of entries) {
          totalDeduct += convertUnit(e.quantity, e.unit, invUnit);
        }
        totalDeduct = roundQty(totalDeduct);
        if (totalDeduct <= 0) continue;

        const moveRef = doc(collection(db, 'stockMovements'));
        tx.set(moveRef, {
          id: moveRef.id,
          cafeId,
          itemId,
          itemName: invName,
          type: 'waste',
          quantityDelta: -totalDeduct,
          unit: invUnit,
          totalCost: 0,
          supplier: '',
          reason: fullReason,
          orderId: '',
          movementDate: dateKey,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          createdAt: now,
        });

        tx.update(doc(db, 'inventory', itemId), {
          currentQty: roundQty(current - totalDeduct),
          lastMovementId: moveRef.id,
          updatedAt: now,
        });

        deductedLabels.push(`${invName} -${totalDeduct} ${invUnit}`);
      }

      if (deductedLabels.length === 0) {
        throw new Error('NO_RECIPE_INGREDIENTS');
      }

      tx.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'STOCK_WASTE',
          targetUid: activeLines[0].product.id,
          targetUsername: productSummaryParts.join(', ').slice(0, 80),
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `${fullReason} -> [${deductedLabels.join(', ')}]`,
        })
      );
    });
  } catch (error) {
    if (
      error instanceof Error &&
      [
        'NO_PRODUCTS_SELECTED',
        'NO_RECIPE_INGREDIENTS',
        'TOO_MANY_INGREDIENTS',
        'CROSS_TENANT_ACCESS_DENIED',
        'MISSING_CAFE_ID',
      ].includes(error.message)
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, 'inventory/product_consumption');
  }
}

