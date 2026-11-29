import {useEffect, useState} from 'react';
import {
  subscribeToAllAdvanceRequests,
  subscribeToAllAdvances,
  subscribeToWorkerAdvanceRequests,
  subscribeToWorkerAdvances,
} from '../services/advanceService';
import {AdvanceRequest, CashAdvance, UserRole} from '../types/models';
import {DEFAULT_CAFE_ID} from '../utils/formatters';

export function useAdvances(
  role: UserRole | undefined,
  uid: string | undefined,
  cafeId: string = DEFAULT_CAFE_ID
) {
  const [advances, setAdvances] = useState<CashAdvance[]>([]);
  const [advanceRequests, setAdvanceRequests] = useState<AdvanceRequest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!role || !uid) {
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
