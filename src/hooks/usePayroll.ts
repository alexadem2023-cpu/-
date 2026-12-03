import {useEffect, useState} from 'react';
import {
  subscribeToAllPayroll,
  subscribeToWorkerPayroll,
} from '../services/payrollService';
import {PayrollSlip, UserRole} from '../types/models';
import {getCurrentMonthKey} from '../utils/attendance';

export function usePayroll(
  role: UserRole | undefined,
  uid: string | undefined,
  cafeId: string | undefined,
  monthKey: string = getCurrentMonthKey()
) {
  const [payrollSlips, setPayrollSlips] = useState<PayrollSlip[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!role || !uid || !cafeId) {
      setPayrollSlips([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub =
      role === 'admin'
        ? subscribeToAllPayroll(
            cafeId,
            (list) => {
              setPayrollSlips(list);
              setLoading(false);
            },
            () => setLoading(false),
            monthKey
          )
        : subscribeToWorkerPayroll(
            cafeId,
            uid,
            (list) => {
              setPayrollSlips(list);
              setLoading(false);
            },
            () => setLoading(false)
          );

    return () => unsub();
  }, [role, uid, cafeId, monthKey]);

  return {payrollSlips, loading};
}
