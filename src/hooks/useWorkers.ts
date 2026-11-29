import {useEffect, useState} from 'react';
import {subscribeToWorkers} from '../services/workerService';
import {UserAccount} from '../types/models';

export function useWorkers(cafeId: string | undefined, enabled: boolean) {
  const [workers, setWorkers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setWorkers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToWorkers(
      cafeId,
      (list) => {
        setWorkers(list);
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

  return {workers, loading, error};
}
