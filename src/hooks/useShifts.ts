import {useEffect, useState} from 'react';
import {subscribeToShiftById, subscribeToShifts} from '../services/shiftService';
import {Shift} from '../types/models';

export function useShifts(cafeId: string | undefined, enabled: boolean) {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setShifts([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToShifts(
      cafeId,
      (list) => {
        setShifts(list);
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

  return {shifts, loading, error};
}

export function useWorkerAssignedShift(shiftId: string | undefined) {
  const [shift, setShift] = useState<Shift | null>(null);
  const [loading, setLoading] = useState(Boolean(shiftId));

  useEffect(() => {
    if (!shiftId) {
      setShift(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToShiftById(
      shiftId,
      (res) => {
        setShift(res);
        setLoading(false);
      },
      () => {
        setShift(null);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [shiftId]);

  return {shift, loading};
}
