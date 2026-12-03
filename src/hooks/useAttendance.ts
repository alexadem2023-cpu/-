import {useEffect, useMemo, useState} from 'react';
import {
  subscribeToAllAttendance,
  subscribeToWorkerAttendance,
} from '../services/attendanceService';
import {AttendanceRecord} from '../types/models';
import {isForgotCheckout} from '../utils/attendance';

export function useAdminAttendance(cafeId?: string, enabled: boolean = true) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setRecords([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    const unsub = subscribeToAllAttendance(
      cafeId,
      (data) => {
        setRecords(data);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return unsub;
  }, [cafeId, enabled]);

  const forgotCheckoutRecords = useMemo(
    () => records.filter((r) => isForgotCheckout(r)),
    [records]
  );

  return {records, forgotCheckoutRecords, loading, error};
}

export function useWorkerAttendance(
  cafeId?: string,
  workerUid?: string,
  enabled: boolean = true
) {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId || !workerUid) {
      setRecords([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    const unsub = subscribeToWorkerAttendance(
      cafeId,
      workerUid,
      (data) => {
        setRecords(data);
        setLoading(false);
        setError(null);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return unsub;
  }, [cafeId, workerUid, enabled]);

  const openRecord = useMemo(
    () => records.find((r) => r.checkOutAt === null) || null,
    [records]
  );

  return {records, openRecord, loading, error};
}
