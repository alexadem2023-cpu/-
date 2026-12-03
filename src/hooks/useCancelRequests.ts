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

export function useWorkerCancelRequests(
  cafeId: string | undefined,
  workerUid: string | undefined,
  enabled: boolean
) {
  const [requests, setRequests] = useState<CancelRequest[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId || !workerUid) {
      setRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToWorkerCancelRequests(
      cafeId,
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
  }, [cafeId, workerUid, enabled]);

  return {requests, loading, error};
}
