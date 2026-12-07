import React, {useEffect, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {mapAppError} from '../utils/authErrors';
import {BottomSheet} from './BottomSheet';

interface CancelReasonSheetProps {
  open: boolean;
  title: string;
  description: string;
  label: string;
  placeholder: string;
  confirmLabel: string;
  required?: boolean;
  danger?: boolean;
  stockImpact?: {
    restoreStock: boolean;
    onToggleRestore: (restore: boolean) => void;
    sectionLabel: string;
    keepDeductedLabel: string;
    restoreLabel: string;
  };
  onClose: () => void;
  onConfirm: (text: string) => Promise<void>;
}

export const CancelReasonSheet: React.FC<CancelReasonSheetProps> = ({
  open,
  title,
  description,
  label,
  placeholder,
  confirmLabel,
  required = true,
  danger = true,
  stockImpact,
  onClose,
  onConfirm,
}) => {
  const {t} = useSettings();
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setText('');
    setError('');
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmed = text.trim();
    if (required && trimmed.length < 2) {
      setError(t.common.requiredField);
      return;
    }

    setSubmitting(true);
    try {
      await onConfirm(trimmed);
      onClose();
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet open={open} title={title} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
          {description}
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {stockImpact && (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300">
              {stockImpact.sectionLabel}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => stockImpact.onToggleRestore(false)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold text-start transition-colors ${
                  !stockImpact.restoreStock
                    ? 'border-[#3B2314] dark:border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 text-stone-900 dark:text-stone-100'
                    : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                }`}
              >
                {stockImpact.keepDeductedLabel}
              </button>
              <button
                type="button"
                onClick={() => stockImpact.onToggleRestore(true)}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold text-start transition-colors ${
                  stockImpact.restoreStock
                    ? 'border-[#3B2314] dark:border-amber-500 bg-amber-50/70 dark:bg-amber-950/30 text-stone-900 dark:text-stone-100'
                    : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                }`}
              >
                {stockImpact.restoreLabel}
              </button>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
            {label}
          </label>
          <textarea
            rows={3}
            required={required}
            minLength={required ? 2 : undefined}
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 p-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
        </div>

        <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className={`w-full min-h-[48px] rounded-xl text-white text-sm font-medium hover:opacity-95 transition-opacity disabled:opacity-60 ${
              danger
                ? 'bg-rose-700 dark:bg-rose-600'
                : 'bg-[#3B2314] dark:bg-amber-600'
            }`}
          >
            {submitting ? t.common.loading : confirmLabel}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
