import {AlertCircle, AlertTriangle, CheckCircle2, Info, X} from 'lucide-react';
import React, {useEffect} from 'react';
import {useSettings} from '../contexts/SettingsContext';

export type ToastVariant = 'success' | 'danger' | 'warning' | 'info';

export interface ToastProps {
  open?: boolean;
  message: string;
  variant?: ToastVariant;
  onClose?: () => void;
  duration?: number;
  floating?: boolean;
  className?: string;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  {container: string; iconColor: string; Icon: React.ComponentType<{size?: number; strokeWidth?: number; className?: string}>}
> = {
  success: {
    container: 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success)]/25',
    iconColor: 'text-[var(--success)]',
    Icon: CheckCircle2,
  },
  danger: {
    container: 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger)]/25',
    iconColor: 'text-[var(--danger)]',
    Icon: AlertCircle,
  },
  warning: {
    container: 'bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning)]/25',
    iconColor: 'text-[var(--warning)]',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-[var(--surface)] text-[var(--ink)] border-[var(--line)]',
    iconColor: 'text-[var(--primary)]',
    Icon: Info,
  },
};

export const Toast: React.FC<ToastProps> = ({
  open = true,
  message,
  variant = 'info',
  onClose,
  duration = 0,
  floating = false,
  className = '',
}) => {
  const {t} = useSettings();

  useEffect(() => {
    if (!open || !duration || !onClose) return;
    const timer = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timer);
  }, [open, duration, onClose]);

  if (!open || !message) return null;

  const {container, iconColor, Icon} = VARIANT_STYLES[variant];
  const role = variant === 'danger' ? 'alert' : 'status';

  return (
    <div
      role={role}
      aria-live={variant === 'danger' ? 'assertive' : 'polite'}
      className={`animate-toast-in flex items-center justify-between gap-3 rounded-[16px] border px-4 py-3 text-sm font-medium shadow-[var(--shadow-card)] ${
        floating ? 'fixed top-16 inset-x-4 sm:inset-x-auto sm:end-4 sm:max-w-sm z-50' : ''
      } ${container} ${className}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon size={22} strokeWidth={1.8} className={`shrink-0 ${iconColor}`} />
        <span className="leading-snug">{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label={t.common.close}
          className="btn-press min-h-[44px] min-w-[44px] -my-2 -me-2 flex items-center justify-center rounded-[12px] hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
        >
          <X size={22} strokeWidth={1.8} />
        </button>
      )}
    </div>
  );
};
