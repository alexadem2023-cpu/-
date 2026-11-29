import {RefreshCw, WifiOff} from 'lucide-react';
import React from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {useConnectionState} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const {t} = useSettings();
  const {isOnline, isSyncing} = useConnectionState();

  if (isOnline && !isSyncing) return null;

  if (!isOnline) {
    return (
      <div
        role="status"
        className="fixed top-14 inset-x-4 sm:inset-x-auto sm:end-4 z-40 flex items-center gap-2 rounded-xl bg-amber-700 dark:bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
      >
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>{t.settings.offlineBanner}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="fixed top-14 inset-x-4 sm:inset-x-auto sm:end-4 z-40 flex items-center gap-2 rounded-xl bg-emerald-700 dark:bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
    >
      <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
      <span>{t.settings.syncingBanner}</span>
    </div>
  );
};
