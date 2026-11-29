import {useEffect, useState} from 'react';
import {
  subscribeToAllCancelRequests,
  subscribeToWorkerCancelRequests,
} from '../services/orderService';
import {CancelRequest} from '../types/models';

export function useAdminCancelRequests(cafeId: string | undefined, enabled: boolean) {
  const [requests, setRequests] = useState<CancelRequest[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToAllCancelRequests(
      cafeId,
      (list) => {
        setRequests(list);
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

  return {requests, loading, error};
}

export function useWorkerCancelRequests(workerUid: string | undefined, enabled: boolean) {
  const [requests, setRequests] = useState<CancelRequest[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !workerUid) {
      setRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToWorkerCancelRequests(
      workerUid,
      (list) => {
        setRequests(list);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [workerUid, enabled]);

  return {requests, loading, error};
}
