import {useEffect, useState} from 'react';
import {
  createDefaultCafeSettings,
  subscribeToCafeSettings,
} from '../services/cafeSettingsService';
import {CafeAttendanceSettings} from '../types/models';

export function useCafeSettings(cafeId?: string, enabled: boolean = true) {
  const [cafeSettings, setCafeSettings] = useState<CafeAttendanceSettings>(() =>
    createDefaultCafeSettings(cafeId || '')
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!enabled || !cafeId) {
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    const unsub = subscribeToCafeSettings(
      cafeId,
      (data) => {
        setCafeSettings(data);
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

  return {cafeSettings, loading, error};
}
