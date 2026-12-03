import {useEffect, useMemo, useState} from 'react';
import {
  subscribeToAdminNotifications,
  subscribeToWorkerNotifications,
} from '../services/notificationService';
import {AppNotification, UserRole} from '../types/models';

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
    if (!enabled || !uid || !cafeId || !role) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub =
      role === 'admin'
        ? subscribeToAdminNotifications(
            cafeId,
            (list) => {
              setNotifications(list);
              setLoading(false);
            },
            () => setLoading(false)
          )
        : subscribeToWorkerNotifications(
            cafeId,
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
