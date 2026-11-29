import {useEffect, useState} from 'react';
import {
  subscribeToAllOrders,
  subscribeToWorkerShiftOrdersToday,
} from '../services/orderService';
import {Order, UserAccount} from '../types/models';

export function useAdminOrders(cafeId: string | undefined, enabled: boolean) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToAllOrders(
      cafeId,
      (list) => {
        setOrders(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [cafeId, enabled]);

  return {orders, loading, error};
}

export function useWorkerShiftOrdersToday(user: UserAccount | null, enabled: boolean) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !user) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToWorkerShiftOrdersToday(
      user,
      (list) => {
        setOrders(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, enabled]);

  return {orders, loading, error};
}
