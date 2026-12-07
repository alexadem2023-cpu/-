import React, {useEffect, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {UserAccount} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {BottomSheet} from './BottomSheet';

interface ResetPasswordSheetProps {
  open: boolean;
  worker: UserAccount | null;
  onClose: () => void;
  onSubmit: (worker: UserAccount, newPassword: string) => Promise<void>;
}

export const ResetPasswordSheet: React.FC<ResetPasswordSheetProps> = ({
  open,
  worker,
  onClose,
  onSubmit,
}) => {
  const {t} = useSettings();
  const [newPassword, setNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setNewPassword('');
      setError('');
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!worker) return;
    setError('');
    if (newPassword.length < 8) {
      setError(t.auth.errors.weakPassword);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(worker, newPassword);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'CLOUD_FUNCTION_REQUIRED') {
        setError(t.workers.passwordResetRequiresFunction);
      } else {
        setError(mapAppError(err, t));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet open={open} title={t.workers.resetPassword} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {worker && (
          <div className="text-sm text-stone-600 dark:text-stone-300">
            <span className="font-medium text-stone-900 dark:text-stone-100">
              {worker.fullName}
            </span>{' '}
            <span className="font-mono-tabular text-xs text-stone-500">@{worker.username}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-200"
          >
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
            {t.workers.newPasswordLabel}
          </label>
          <input
            type="password"
            required
            minLength={8}
            dir="ltr"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t.workers.newPasswordPlaceholder}
            className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
        </div>

        <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-medium hover:opacity-95 transition-opacity disabled:opacity-60"
          >
            {submitting ? t.common.loading : t.common.save}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
