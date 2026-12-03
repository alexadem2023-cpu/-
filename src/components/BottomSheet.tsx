import {X} from 'lucide-react';
import React, {useEffect} from 'react';
import {useSettings} from '../contexts/SettingsContext';

export interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  title,
  onClose,
  children,
  footer,
  maxWidthClass = 'sm:max-w-lg',
}) => {
  const {t} = useSettings();

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2B1D16]/45 dark:bg-black/65 backdrop-blur-[2px] p-0 sm:p-4 animate-backdrop-in"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 w-full ${maxWidthClass} rounded-t-[22px] sm:rounded-[22px] bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] shadow-[var(--shadow-sheet)] max-h-[90vh] flex flex-col animate-sheet-up`}
      >
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-[var(--line)]" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--line)] shrink-0">
          <h3 className="text-[15px] font-bold text-[var(--ink)] truncate">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="btn-press min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[14px] text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]"
          >
            <X size={22} strokeWidth={1.8} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 pb-safe">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--line)] bg-[var(--surface)] pb-safe shrink-0 rounded-b-[22px]">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
