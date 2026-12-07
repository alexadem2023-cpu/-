import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  Bell,
  CheckCheck,
  Clock,
  Package,
  Scale,
  Wallet,
} from 'lucide-react';
import React, {useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import {AppNotification, NotificationTargetTab} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';
import {BottomSheet} from './BottomSheet';

interface NotificationsSheetProps {
  open: boolean;
  notifications: AppNotification[];
  onClose: () => void;
  onNavigateTab?: (tab: NotificationTargetTab) => void;
}

export const NotificationsSheet: React.FC<NotificationsSheetProps> = ({
  open,
  notifications,
  onClose,
  onNavigateTab,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const [markingAll, setMarkingAll] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAll = async () => {
    if (unreadCount === 0 || markingAll) return;
    setErrorMsg(null);
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(notifications);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setMarkingAll(false);
    }
  };

  const handleNotificationClick = async (item: AppNotification) => {
    if (!item.isRead) {
      void markNotificationRead(item.id).catch((err) => {
        setErrorMsg(mapAppError(err, t));
      });
    }
    onClose();
    if (onNavigateTab) {
      onNavigateTab(item.targetTab);
    }
  };

  const getNotificationTitle = (n: AppNotification): string => {
    switch (n.type) {
      case 'cancel_request':
        return t.notifications.types.cancel_request;
      case 'advance_request':
        return t.notifications.types.advance_request;
      case 'low_stock':
        return t.notifications.types.low_stock;
      case 'negative_stock':
        return t.notifications.types.negative_stock;
      case 'forgot_checkout':
        return t.notifications.types.forgot_checkout;
      case 'shift_closing_diff':
        return t.notifications.types.shift_closing_diff;
      case 'cancel_reviewed':
        return n.decision === 'approved'
          ? t.notifications.types.cancel_reviewed_approved
          : t.notifications.types.cancel_reviewed_rejected;
      case 'advance_reviewed':
        return n.decision === 'approved'
          ? t.notifications.types.advance_reviewed_approved
          : t.notifications.types.advance_reviewed_rejected;
      case 'payroll_approved':
        return t.notifications.types.payroll_approved;
      default:
        return t.notifications.title;
    }
  };

  const getNotificationDetail = (n: AppNotification): string => {
    const parts: string[] = [];
    if (n.actorName) parts.push(n.actorName);
    if (n.itemName) parts.push(n.itemName);
    if (n.orderNumber > 0) parts.push(`${t.orders.orderNumberPrefix}${n.orderNumber}`);
    if (n.monthKey) parts.push(n.monthKey);
    if (n.dateKey && !n.monthKey) parts.push(n.dateKey);
    if (n.type === 'low_stock' || n.type === 'negative_stock') {
      parts.push(`${n.amount}`);
    } else if (n.amount !== 0) {
      const prefix = n.type === 'shift_closing_diff' && n.amount > 0 ? '+' : '';
      parts.push(`${prefix}${formatCurrency(n.amount)}`);
    }
    return parts.join(' · ');
  };

  const getIcon = (n: AppNotification) => {
    switch (n.type) {
      case 'cancel_request':
      case 'cancel_reviewed':
        return {
          Icon: AlertCircle,
          tone: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40',
        };
      case 'advance_request':
      case 'advance_reviewed':
        return {
          Icon: Banknote,
          tone: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40',
        };
      case 'low_stock':
      case 'negative_stock':
        return {
          Icon: Package,
          tone: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40',
        };
      case 'forgot_checkout':
        return {
          Icon: Clock,
          tone: 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40',
        };
      case 'shift_closing_diff':
        return {
          Icon: Scale,
          tone: 'text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40',
        };
      case 'payroll_approved':
        return {
          Icon: Wallet,
          tone: 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40',
        };
      default:
        return {
          Icon: AlertTriangle,
          tone: 'text-stone-700 dark:text-stone-300 bg-stone-100 dark:bg-stone-800',
        };
    }
  };

  return (
    <BottomSheet open={open} title={t.notifications.title} onClose={onClose}>
      <div className="space-y-3">
        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {unreadCount > 0 && (
          <div className="flex items-center justify-between gap-2 pb-1">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
              {unreadCount} {t.notifications.unreadLabel}
            </span>
            <button
              type="button"
              disabled={markingAll}
              onClick={() => void handleMarkAll()}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-50"
            >
              <CheckCheck className="w-4 h-4 shrink-0" />
              <span>{t.notifications.markAllRead}</span>
            </button>
          </div>
        )}

        {notifications.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Bell className="w-8 h-8 mx-auto text-stone-300 dark:text-stone-600" />
            <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
              {t.notifications.emptyTitle}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 max-w-xs mx-auto">
              {t.notifications.emptyDesc}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {notifications.map((n) => {
              const {Icon, tone} = getIcon(n);
              const detail = getNotificationDetail(n);
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void handleNotificationClick(n)}
                  className={`w-full text-start rounded-2xl border p-3.5 flex items-start gap-3 transition-colors ${
                    n.isRead
                      ? 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800/60'
                      : 'border-amber-300 dark:border-amber-800/80 bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/35'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tone}`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                        {getNotificationTitle(n)}
                      </p>
                      {!n.isRead && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold shrink-0">
                          {t.notifications.newBadge}
                        </span>
                      )}
                    </div>
                    {detail && (
                      <p className="text-xs text-stone-700 dark:text-stone-300 font-mono-tabular break-words">
                        {detail}
                      </p>
                    )}
                    {n.createdAt && (
                      <p className="text-[11px] text-stone-400 dark:text-stone-500">
                        {formatDateTime(n.createdAt, language)}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
