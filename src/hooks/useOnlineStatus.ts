import {useEffect, useState} from 'react';
import {subscribePendingWrites} from '../config/firebase';

export interface ConnectionState {
  isOnline: boolean;
  isSyncing: boolean;
}

export function useConnectionState(): ConnectionState {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [reconnectedPulse, setReconnectedPulse] = useState(false);

  useEffect(() => {
    let pulseTimer: number | undefined;

    const handleOnline = () => {
      setIsOnline(true);
      setReconnectedPulse(true);
      if (pulseTimer) window.clearTimeout(pulseTimer);
      pulseTimer = window.setTimeout(() => {
        setReconnectedPulse(false);
      }, 2800);
    };
    const handleOffline = () => {
      setIsOnline(false);
      setReconnectedPulse(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    const unsubPending = subscribePendingWrites(setHasPendingWrites);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (pulseTimer) window.clearTimeout(pulseTimer);
      unsubPending();
    };
  }, []);

  return {
    isOnline,
    isSyncing: isOnline && (hasPendingWrites || reconnectedPulse),
  };
}

export function useOnlineStatus(): boolean {
  return useConnectionState().isOnline;
}
