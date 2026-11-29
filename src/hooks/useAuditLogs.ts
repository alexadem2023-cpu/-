import {useEffect, useState} from 'react';
import {subscribeToAuditLogs} from '../services/auditService';
import {AuditLogEntry} from '../types/models';

export function useAuditLogs(cafeId: string | undefined, enabled: boolean) {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setLogs([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = subscribeToAuditLogs(
      cafeId,
      (entries) => {
        setLogs(entries);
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

  return {logs, loading, error};
}
