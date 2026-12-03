import {
  collection,
  doc,
  DocumentData,
  DocumentReference,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  AppNotification,
  AttendanceRecord,
  InventoryItem,
  NotificationTargetTab,
  NotificationType,
  UserAccount,
} from '../types/models';
import {requireCafeId} from '../utils/formatters';
import {getTodayDateKey} from '../utils/units';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

function isMissingIndexError(error: unknown): boolean {
  const code = (error as {code?: string})?.code || '';
  const msg = (error as {message?: string})?.message || '';
  return code === 'failed-precondition' || msg.includes('index');
}

export function mapNotificationDoc(id: string, data: DocumentData): AppNotification {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    recipientRole: data.recipientRole === 'worker' ? 'worker' : 'admin',
    recipientUid: String(data.recipientUid || ''),
    type: (data.type as NotificationType) || 'cancel_request',
    targetTab: (data.targetTab as NotificationTargetTab) || 'orders',
    referenceId: String(data.referenceId || ''),
    actorName: String(data.actorName || ''),
    itemName: String(data.itemName || ''),
    amount: Number(data.amount || 0),
    orderNumber: Number(data.orderNumber || 0),
    monthKey: String(data.monthKey || ''),
    dateKey: String(data.dateKey || ''),
    decision: String(data.decision || ''),
    isRead: Boolean(data.isRead),
    createdByUid: String(data.createdByUid || ''),
    createdAt: toDate(data.createdAt),
  };
}

export interface BuildNotificationParams {
  id: string;
  cafeId: string;
  recipientRole: 'admin' | 'worker';
  recipientUid?: string;
  type: NotificationType;
  targetTab: NotificationTargetTab;
  referenceId?: string;
  actorName?: string;
  itemName?: string;
  amount?: number;
  orderNumber?: number;
  monthKey?: string;
  dateKey?: string;
  decision?: string;
  createdByUid: string;
}

export function createNotificationDocRef(deterministicId?: string): DocumentReference {
  if (deterministicId) {
    return doc(db, 'notifications', deterministicId);
  }
  return doc(collection(db, 'notifications'));
}

export function buildNotificationPayload(params: BuildNotificationParams) {
  return {
    id: params.id,
    cafeId: requireCafeId(params.cafeId),
    recipientRole: params.recipientRole,
    recipientUid: (params.recipientUid || '').slice(0, 128),
    type: params.type,
    targetTab: params.targetTab,
    referenceId: (params.referenceId || '').slice(0, 180),
    actorName: (params.actorName || '').slice(0, 100),
    itemName: (params.itemName || '').slice(0, 100),
    amount: Number((params.amount || 0).toFixed(3)),
    orderNumber: Math.max(0, Math.round(params.orderNumber || 0)),
    monthKey: (params.monthKey || '').slice(0, 7),
    dateKey: (params.dateKey || '').slice(0, 10),
    decision: (params.decision || '').slice(0, 32),
    isRead: false,
    createdByUid: params.createdByUid,
    createdAt: serverTimestamp(),
  };
}

export function subscribeToAdminNotifications(
  cafeId: string,
  onData: (notifications: AppNotification[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'notifications';
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('recipientRole', '==', 'admin'),
    orderBy('createdAt', 'desc'),
    limit(60)
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('recipientRole', '==', 'admin')
    );
    activeUnsub = onSnapshot(
      qFallback,
      (snap) => {
        const list = snap.docs
          .map((d) => mapNotificationDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
          .slice(0, 60);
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
      onData(snap.docs.map((d) => mapNotificationDoc(d.id, d.data())));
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

export function subscribeToWorkerNotifications(
  cafeId: string,
  workerUid: string,
  onData: (notifications: AppNotification[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId || !workerUid) {
    onData([]);
    return () => {};
  }
  const path = 'notifications';
  const qIndexed = query(
    collection(db, path),
    where('cafeId', '==', cafeId),
    where('recipientRole', '==', 'worker'),
    where('recipientUid', '==', workerUid),
    orderBy('createdAt', 'desc'),
    limit(40)
  );

  let activeUnsub: Unsubscribe = () => {};
  let fallbackUsed = false;

  const attachFallback = () => {
    const qFallback = query(
      collection(db, path),
      where('cafeId', '==', cafeId),
      where('recipientRole', '==', 'worker'),
      where('recipientUid', '==', workerUid)
    );
    activeUnsub = onSnapshot(
      qFallback,
      (snap) => {
        const list = snap.docs
          .map((d) => mapNotificationDoc(d.id, d.data()))
          .sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0))
          .slice(0, 40);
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
      onData(snap.docs.map((d) => mapNotificationDoc(d.id, d.data())));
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

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(notifications: AppNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.isRead);
  if (unread.length === 0) return;

  try {
    const chunkSize = 400;
    for (let i = 0; i < unread.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = unread.slice(i, i + chunkSize);
      for (const n of chunk) {
        batch.update(doc(db, 'notifications', n.id), {isRead: true});
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

const FOURTEEN_HOURS_MS = 14 * 60 * 60 * 1000;

/**
 * Generates deterministic operational notifications for Admin (low/negative stock today
 * and forgotten attendance check-out >14h) without creating duplicates.
 */
export async function syncOperationalAdminNotifications(params: {
  adminUser: UserAccount;
  inventoryItems: InventoryItem[];
  attendanceRecords: AttendanceRecord[];
  existingNotifications: AppNotification[];
}): Promise<void> {
  const {adminUser, inventoryItems, attendanceRecords, existingNotifications} = params;
  if (adminUser.role !== 'admin' || !adminUser.cafeId) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const cafeId = adminUser.cafeId;
  const todayKey = getTodayDateKey();
  const existingIds = new Set(existingNotifications.map((n) => n.id));
  const nowMs = Date.now();

  const pendingPayloads: ReturnType<typeof buildNotificationPayload>[] = [];

  for (const item of inventoryItems) {
    if (item.cafeId && item.cafeId !== cafeId) continue;
    if (item.currentQty < 0) {
      const notifId = `notif_${cafeId}_negstock_${item.id}_${todayKey}`;
      const legacyId = `notif_negstock_${item.id}_${todayKey}`;
      if (!existingIds.has(notifId) && !existingIds.has(legacyId)) {
        pendingPayloads.push(
          buildNotificationPayload({
            id: notifId,
            cafeId,
            recipientRole: 'admin',
            type: 'negative_stock',
            targetTab: 'inventory',
            referenceId: item.id,
            itemName: item.name,
            amount: item.currentQty,
            dateKey: todayKey,
            createdByUid: adminUser.uid,
          })
        );
      }
    } else if (item.currentQty <= item.minThreshold) {
      const notifId = `notif_${cafeId}_lowstock_${item.id}_${todayKey}`;
      const legacyId = `notif_lowstock_${item.id}_${todayKey}`;
      if (!existingIds.has(notifId) && !existingIds.has(legacyId)) {
        pendingPayloads.push(
          buildNotificationPayload({
            id: notifId,
            cafeId,
            recipientRole: 'admin',
            type: 'low_stock',
            targetTab: 'inventory',
            referenceId: item.id,
            itemName: item.name,
            amount: item.currentQty,
            dateKey: todayKey,
            createdByUid: adminUser.uid,
          })
        );
      }
    }
  }

  for (const att of attendanceRecords) {
    if (att.cafeId && att.cafeId !== cafeId) continue;
    if (att.checkOutAt !== null || !att.checkInAt) continue;
    const elapsedMs = nowMs - att.checkInAt.getTime();
    if (elapsedMs < FOURTEEN_HOURS_MS) continue;

    const notifId = `notif_${cafeId}_forgot_${att.id}`;
    const legacyId = `notif_forgot_${att.id}`;
    if (!existingIds.has(notifId) && !existingIds.has(legacyId)) {
      pendingPayloads.push(
        buildNotificationPayload({
          id: notifId,
          cafeId,
          recipientRole: 'admin',
          type: 'forgot_checkout',
          targetTab: 'attendance',
          referenceId: att.id,
          actorName: att.workerFullName || att.workerUsername,
          dateKey: att.dateKey,
          createdByUid: adminUser.uid,
        })
      );
    }
  }

  if (pendingPayloads.length === 0) return;

  try {
    const batch = writeBatch(db);
    for (const payload of pendingPayloads.slice(0, 30)) {
      batch.set(doc(db, 'notifications', payload.id), payload);
    }
    await batch.commit();
  } catch {
    // Non-fatal background sync (e.g. concurrent admin already created deterministic id)
  }
}
