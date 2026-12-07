import {useEffect, useState} from 'react';
import {
  subscribeToCustomers,
  subscribeToCustomerTransactions,
} from '../services/customerService';
import {CustomerAccount, CustomerTransaction} from '../types/models';

export function useCustomers(cafeId: string | undefined, enabled: boolean) {
  const [customers, setCustomers] = useState<CustomerAccount[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(enabled && cafeId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setCustomers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToCustomers(
      cafeId,
      (list) => {
        setCustomers(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [cafeId, enabled]);

  return {customers, loading, error};
}

export function useCustomerTransactions(cafeId: string | undefined, enabled: boolean) {
  const [transactions, setTransactions] = useState<CustomerTransaction[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(enabled && cafeId));

  useEffect(() => {
    if (!enabled || !cafeId) {
      setTransactions([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToCustomerTransactions(
      cafeId,
      (list) => {
        setTransactions(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return () => unsub();
  }, [cafeId, enabled]);

  return {transactions, loading};
}
