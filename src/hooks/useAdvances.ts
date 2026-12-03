import {useEffect, useState} from 'react';
import {
  subscribeToAllAdvanceRequests,
  subscribeToAllAdvances,
  subscribeToWorkerAdvanceRequests,
  subscribeToWorkerAdvances,
} from '../services/advanceService';
import {AdvanceRequest, CashAdvance, UserRole} from '../types/models';

export function useAdvances(
  role: UserRole | undefined,
  uid: string | undefined,
  cafeId: string | undefined
) {
  const [advances, setAdvances] = useState<CashAdvance[]>([]);
  const [advanceRequests, setAdvanceRequests] = useState<AdvanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!role || !uid || !cafeId) {
      setAdvances([]);
      setAdvanceRequests([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    let advLoaded = false;
    let reqLoaded = false;
    const checkDone = () => {
      if (advLoaded && reqLoaded) setLoading(false);
    };

    const unsubAdv =
      role === 'admin'
        ? subscribeToAllAdvances(
            cafeId,
            (list) => {
              setAdvances(list);
              advLoaded = true;
              checkDone();
            },
            () => {
              advLoaded = true;
              checkDone();
            }
          )
        : subscribeToWorkerAdvances(
            cafeId,
            uid,
            (list) => {
              setAdvances(list);
              advLoaded = true;
              checkDone();
            },
            () => {
              advLoaded = true;
              checkDone();
            }
          );

    const unsubReq =
      role === 'admin'
        ? subscribeToAllAdvanceRequests(
            cafeId,
            (list) => {
              setAdvanceRequests(list);
              reqLoaded = true;
              checkDone();
            },
            () => {
              reqLoaded = true;
              checkDone();
            }
          )
        : subscribeToWorkerAdvanceRequests(
            cafeId,
            uid,
            (list) => {
              setAdvanceRequests(list);
              reqLoaded = true;
              checkDone();
            },
            () => {
              reqLoaded = true;
              checkDone();
            }
          );

    return () => {
      unsubAdv();
      unsubReq();
    };
  }, [role, uid, cafeId]);

  return {advances, advanceRequests, loading};
}
