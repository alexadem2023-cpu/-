import React from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {BottomSheet} from './BottomSheet';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmLabel,
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const {t} = useSettings();

  return (
    <BottomSheet open={open} title={title} onClose={onCancel}>
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
          {description}
        </p>
        <div className="flex flex-col-reverse sm:flex-row gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`w-full min-h-[48px] rounded-xl text-white text-sm font-medium transition-opacity disabled:opacity-60 ${
              danger
                ? 'bg-rose-700 hover:bg-rose-800 dark:bg-rose-600'
                : 'bg-[#3B2314] hover:opacity-95 dark:bg-amber-600'
            }`}
          >
            {loading ? t.common.loading : confirmLabel || t.common.confirm}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
};
