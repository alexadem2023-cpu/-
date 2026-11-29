import {useEffect, useState} from 'react';
import {
  subscribeToAllShiftClosings,
  subscribeToWorkerTodayShiftClosing,
} from '../services/shiftClosingService';
import {ShiftClosing, UserAccount} from '../types/models';
import {DEFAULT_CAFE_ID} from '../utils/formatters';

export function useAdminShiftClosings(cafeId: string | undefined, enabled: boolean) {
  const [closings, setClosings] = useState<ShiftClosing[]>([]);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled) {
      setClosings([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeToAllShiftClosings(
      cafeId || DEFAULT_CAFE_ID,
      (list) => {
        setClosings(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [cafeId, enabled]);

  return {closings, loading};
}

export function useWorkerTodayShiftClosing(
  worker: UserAccount | null,
  enabled: boolean
) {
  const [todayClosing, setTodayClosing] = useState<ShiftClosing | null>(null);
  const [loading, setLoading] = useState(enabled);

  useEffect(() => {
    if (!enabled || !worker) {
      setTodayClosing(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeToWorkerTodayShiftClosing(
      worker,
      (docItem) => {
        setTodayClosing(docItem);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [worker, enabled]);

  return {todayClosing, loading};
}
