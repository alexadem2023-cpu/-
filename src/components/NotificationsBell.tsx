import {Bell} from 'lucide-react';
import React, {useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {AppNotification, NotificationTargetTab} from '../types/models';
import {NotificationsSheet} from './NotificationsSheet';

interface NotificationsBellProps {
  notifications: AppNotification[];
  unreadCount: number;
  onNavigateTab?: (tab: NotificationTargetTab) => void;
}

export const NotificationsBell: React.FC<NotificationsBellProps> = ({
  notifications,
  unreadCount,
  onNavigateTab,
}) => {
  const {t} = useSettings();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t.notifications.title}
        className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-700 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors shrink-0"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center leading-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <NotificationsSheet
        open={open}
        notifications={notifications}
        onClose={() => setOpen(false)}
        onNavigateTab={onNavigateTab}
      />
    </>
  );
};
