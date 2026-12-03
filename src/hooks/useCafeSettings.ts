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

  useEffect(() => {
    if (!enabled || !cafeId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = subscribeToCafeSettings(
      cafeId,
      (data) => {
        setCafeSettings(data);
        setLoading(false);
      },
      () => {
        setLoading(false);
      }
    );

    return unsub;
  }, [cafeId, enabled]);

  return {cafeSettings, loading};
}
