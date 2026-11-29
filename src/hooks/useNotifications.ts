import {useEffect, useMemo, useState} from 'react';
import {
  subscribeToAdminNotifications,
  subscribeToWorkerNotifications,
} from '../services/notificationService';
import {AppNotification, UserRole} from '../types/models';
import {DEFAULT_CAFE_ID} from '../utils/formatters';

export function useNotifications(params: {
  uid: string | undefined;
  cafeId: string | undefined;
  role: UserRole | undefined;
  enabled: boolean;
}) {
  const {uid, cafeId, role, enabled} = params;
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled || !uid || !role) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const activeCafeId = cafeId || DEFAULT_CAFE_ID;
    const unsub =
      role === 'admin'
        ? subscribeToAdminNotifications(
            activeCafeId,
            (list) => {
              setNotifications(list);
              setLoading(false);
            },
            () => setLoading(false)
          )
        : subscribeToWorkerNotifications(
            uid,
            (list) => {
              setNotifications(list);
              setLoading(false);
            },
            () => setLoading(false)
          );

    return () => unsub();
  }, [uid, cafeId, role, enabled]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  return {notifications, unreadCount, loading};
}
