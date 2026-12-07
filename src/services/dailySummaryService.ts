import {
  collection,
  doc,
  DocumentData,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {getDownloadURL, ref, uploadBytes} from 'firebase/storage';
import {auth, db, handleFirestoreError, OperationType, storage} from '../config/firebase';
import {DailySummary, OrderItem, UserAccount} from '../types/models';
import {getMonthKeyFromDateKey} from '../utils/attendance';
import {requireCafeId} from '../utils/formatters';
import {compressReceiptImage, MAX_RECEIPT_BYTES} from '../utils/imageCompress';
import {roundTND} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function mapDailySummaryDoc(id: string, data: DocumentData): DailySummary {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    dateKey: String(data.dateKey || ''),
    monthKey: String(data.monthKey || ''),
    completedOrdersCount: Number(data.completedOrdersCount || 0),
    cancelledOrdersCount: Number(data.cancelledOrdersCount || 0),
    totalSales: Number(data.totalSales || 0),
    cancelledAmount: Number(data.cancelledAmount || 0),
    totalCost: Number(data.totalCost || 0),
    totalItemsSold: Number(data.totalItemsSold || 0),
    lastOrderId: String(data.lastOrderId || ''),
    updatedAt: toDate(data.updatedAt),
  };
}

function isMissingIndexError(error: unknown): boolean {
  const code = (error as {code?: string})?.code || '';
  const msg = (error as {message?: string})?.message || '';
  return code === 'failed-precondition' || msg.includes('index');
}

export function subscribeToMonthDailySummaries(
  cafeId: string,
  monthKey: string,
  onData: (summaries: DailySummary[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'dailySummaries';
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('monthKey', '==', monthKey),
    orderBy('dateKey', 'asc')
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
    activeUnsub = onSnapshot(
      qFallback,
      (snap) => {
        const list = snap.docs
          .map((d) => mapDailySummaryDoc(d.id, d.data()))
          .filter((s) => s.monthKey === monthKey)
          .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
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
      const list = snap.docs.map((d) => mapDailySummaryDoc(d.id, d.data()));
      onData(list);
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

export async function fetchDailySummariesByRange(
  cafeId: string,
  startDateKey: string,
  endDateKey: string
): Promise<DailySummary[]> {
  if (!cafeId || !auth.currentUser) return [];
  const path = 'dailySummaries';
  try {
    const qIndexed = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('dateKey', '>=', startDateKey),
      where('dateKey', '<=', endDateKey),
      orderBy('dateKey', 'asc')
    );
    const snap = await getDocs(qIndexed);
    return snap.docs.map((d) => mapDailySummaryDoc(d.id, d.data()));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => mapDailySummaryDoc(d.id, d.data()))
        .filter((s) => s.dateKey >= startDateKey && s.dateKey <= endDateKey)
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchDailySummariesByMonth(
  cafeId: string,
  monthKey: string
): Promise<DailySummary[]> {
  if (!cafeId || !auth.currentUser) return [];
  const path = 'dailySummaries';
  try {
    const qIndexed = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('monthKey', '==', monthKey)
    );
    const snap = await getDocs(qIndexed);
    return snap.docs
      .map((d) => mapDailySummaryDoc(d.id, d.data()))
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  } catch (error) {
    if (isMissingIndexError(error)) {
      const qFallback = query(collection(db, path), where('cafeId', '==', cafeId));
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => mapDailySummaryDoc(d.id, d.data()))
        .filter((s) => s.monthKey === monthKey)
        .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface ReceiptUploadResult {
  url: string | null;
  compressedBytes: number;
  storageUnavailable: boolean;
}

/**
 * Compresses receipt image <= 800KB and attempts Firebase Storage upload.
 * If Storage is unavailable/unconfigured in the Firebase tier, returns storageUnavailable=true
 * cleanly without blocking the expense form.
 */
export async function compressAndUploadReceipt(
  cafeId: string,
  file: File
): Promise<ReceiptUploadResult> {
  const compressed = await compressReceiptImage(file, MAX_RECEIPT_BYTES);

  if (!storage) {
    return {
      url: null,
      compressedBytes: compressed.sizeBytes,
      storageUnavailable: true,
    };
  }

  const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
  const storageRef = ref(storage, `receipts/${cafeId}/${fileName}`);

  try {
    const uploadPromise = (async () => {
      await uploadBytes(storageRef, compressed.blob, {
        contentType: compressed.mimeType,
      });
      return getDownloadURL(storageRef);
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error('STORAGE_TIMEOUT')), 9000);
    });

    const url = await Promise.race([uploadPromise, timeoutPromise]);
    return {
      url,
      compressedBytes: compressed.sizeBytes,
      storageUnavailable: false,
    };
  } catch {
    return {
      url: null,
      compressedBytes: compressed.sizeBytes,
      storageUnavailable: true,
    };
  }
}

export function getSummaryDocRef(cafeId: string, dateKey: string) {
  return doc(db, 'dailySummaries', `${cafeId}_${dateKey}`);
}

export async function rebuildDailySummaries(
  adminUser: UserAccount
): Promise<{daysRebuilt: number; ordersScanned: number}> {
  if (adminUser.role !== 'admin') {
    throw new Error('UNAUTHORIZED');
  }
  const cafeId = requireCafeId(adminUser.cafeId);

  try {
    const [ordersSnap, productsSnap] = await Promise.all([
      getDocs(query(collection(db, 'orders'), where('cafeId', '==', cafeId))),
      getDocs(query(collection(db, 'products'), where('cafeId', '==', cafeId))),
    ]);

    const productCostMap = new Map<string, number>();
    for (const pDoc of productsSnap.docs) {
      productCostMap.set(pDoc.id, Number(pDoc.data().computedCost || 0));
    }

    const byDate = new Map<
      string,
      {
        completedOrdersCount: number;
        cancelledOrdersCount: number;
        totalSales: number;
        cancelledAmount: number;
        totalCost: number;
        totalItemsSold: number;
        lastOrderId: string;
        lastOrderTime: number;
      }
    >();

    for (const oDoc of ordersSnap.docs) {
      const data = oDoc.data();
      const dateKey = String(data.dateKey || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) continue;

      const entry = byDate.get(dateKey) || {
        completedOrdersCount: 0,
        cancelledOrdersCount: 0,
        totalSales: 0,
        cancelledAmount: 0,
        totalCost: 0,
        totalItemsSold: 0,
        lastOrderId: '',
        lastOrderTime: -1,
      };

      const status = String(data.status || 'completed');
      const totalAmount = Number(data.totalAmount || 0);
      const createdMs =
        data.createdAt instanceof Timestamp ? data.createdAt.toMillis() : 0;

      if (status === 'cancelled') {
        entry.cancelledOrdersCount += 1;
        entry.cancelledAmount = roundTND(entry.cancelledAmount + totalAmount);
      } else {
        entry.completedOrdersCount += 1;
        entry.totalSales = roundTND(entry.totalSales + totalAmount);

        const items = Array.isArray(data.items) ? (data.items as OrderItem[]) : [];
        let orderCost = 0;
        let hasAllItemCosts = items.length > 0;
        for (const it of items) {
          const qty = Number(it.quantity || 0);
          entry.totalItemsSold += qty;
          if (typeof it.costAtSale === 'number') {
            orderCost = roundTND(orderCost + roundTND(it.costAtSale * qty));
          } else {
            hasAllItemCosts = false;
            const liveCost = productCostMap.get(String(it.productId || '')) || 0;
            orderCost = roundTND(orderCost + roundTND(liveCost * qty));
          }
        }
        const persistedOrderCost =
          hasAllItemCosts || typeof data.totalCost !== 'number'
            ? orderCost
            : Number(data.totalCost || 0);
        entry.totalCost = roundTND(entry.totalCost + persistedOrderCost);

        if (createdMs >= entry.lastOrderTime) {
          entry.lastOrderTime = createdMs;
          entry.lastOrderId = oDoc.id;
        }
      }

      byDate.set(dateKey, entry);
    }

    const entries = Array.from(byDate.entries());
    const chunkSize = 350;
    const now = serverTimestamp();

    if (entries.length === 0) {
      const batch = writeBatch(db);
      const auditRef = createAuditDocRef();
      batch.set(
        auditRef,
        buildAuditPayload({
          id: auditRef.id,
          cafeId,
          action: 'REBUILD_DAILY_SUMMARIES',
          targetUid: cafeId,
          targetUsername: cafeId,
          performedByUid: adminUser.uid,
          performedByUsername: adminUser.username,
          details: `Rebuilt dailySummaries: 0 days, ${ordersSnap.size} orders scanned.`,
        })
      );
      await batch.commit();
      return {daysRebuilt: 0, ordersScanned: ordersSnap.size};
    }

    for (let i = 0; i < entries.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = entries.slice(i, i + chunkSize);
      for (const [dateKey, agg] of chunk) {
        const sumId = `${cafeId}_${dateKey}`;
        batch.set(doc(db, 'dailySummaries', sumId), {
          id: sumId,
          cafeId,
          dateKey,
          monthKey: getMonthKeyFromDateKey(dateKey),
          completedOrdersCount: Math.max(0, Math.round(agg.completedOrdersCount)),
          cancelledOrdersCount: Math.max(0, Math.round(agg.cancelledOrdersCount)),
          totalSales: roundTND(agg.totalSales),
          cancelledAmount: roundTND(agg.cancelledAmount),
          totalCost: roundTND(agg.totalCost),
          totalItemsSold: Math.max(0, Math.round(agg.totalItemsSold)),
          lastOrderId: agg.lastOrderId,
          updatedAt: now,
        });
      }
      if (i + chunkSize >= entries.length) {
        const auditRef = createAuditDocRef();
        batch.set(
          auditRef,
          buildAuditPayload({
            id: auditRef.id,
            cafeId,
            action: 'REBUILD_DAILY_SUMMARIES',
            targetUid: cafeId,
            targetUsername: cafeId,
            performedByUid: adminUser.uid,
            performedByUsername: adminUser.username,
            details: `Rebuilt dailySummaries for ${entries.length} day(s) from ${ordersSnap.size} order(s).`,
          })
        );
      }
      await batch.commit();
    }

    return {daysRebuilt: entries.length, ordersScanned: ordersSnap.size};
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'dailySummaries');
  }
}
