import {AlertTriangle, CheckCircle2, Lock, WifiOff} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {
  computeExpectedCashForShift,
  createShiftClosing,
} from '../services/shiftClosingService';
import {
  CafeAttendanceSettings,
  Order,
  Shift,
  ShiftClosing,
} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {getTodayDateKey, roundTND} from '../utils/units';
import {BottomSheet} from './BottomSheet';

interface WorkerShiftClosingModalProps {
  open: boolean;
  onClose: () => void;
  orders: Order[];
  shift: Shift | null;
  cafeSettings: CafeAttendanceSettings;
  todayClosing: ShiftClosing | null;
  onSuccess?: (closing: ShiftClosing) => void;
}

export const WorkerShiftClosingModal: React.FC<WorkerShiftClosingModalProps> = ({
  open,
  onClose,
  orders,
  shift,
  cafeSettings,
  todayClosing,
  onSuccess,
}) => {
  const {t, formatCurrency} = useSettings();
  const {user} = useAuth();
  const isOnline = useOnlineStatus();

  const todayKey = getTodayDateKey();
  const [actualCashInput, setActualCashInput] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {expectedCash, ordersCount} = useMemo(() => {
    if (!user) return {expectedCash: 0, ordersCount: 0};
    return computeExpectedCashForShift(orders, user, todayKey);
  }, [orders, user, todayKey]);

  useEffect(() => {
    if (open) {
      setActualCashInput(expectedCash > 0 ? expectedCash.toFixed(3) : '0.000');
      setNote('');
      setErrorMsg(null);
    }
  }, [open, expectedCash]);

  const parsedActual = useMemo(() => {
    const val = Number(actualCashInput);
    if (!Number.isFinite(val) || val < 0) return 0;
    return roundTND(val);
  }, [actualCashInput]);

  const liveDifference = useMemo(
    () => roundTND(parsedActual - expectedCash),
    [parsedActual, expectedCash]
  );

  const threshold = Math.max(0, Number(cafeSettings.shiftClosingDiffThreshold ?? 5));
  const exceedsThreshold = Math.abs(liveDifference) > threshold;

  const getDiffLabel = (diff: number) => {
    if (Math.abs(diff) < 0.001) return t.shiftClosings.diffExact;
    return diff > 0 ? t.shiftClosings.diffSurplus : t.shiftClosings.diffShortage;
  };

  const getDiffColor = (diff: number) => {
    if (Math.abs(diff) < 0.001) return 'text-emerald-700 dark:text-emerald-400';
    return diff > 0
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-rose-700 dark:text-rose-400';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || todayClosing) return;
    if (!isOnline) {
      setErrorMsg(t.shiftClosings.offlineBlockedError);
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const created = await createShiftClosing({
        worker: user,
        shift,
        orders,
        settings: cafeSettings,
        input: {
          actualCash: parsedActual,
          note,
        },
        dateKey: todayKey,
      });
      if (onSuccess) onSuccess(created);
      onClose();
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'ALREADY_CLOSED') {
        setErrorMsg(t.shiftClosings.alreadyClosedTitle);
      } else if (code === 'OFFLINE_NOT_ALLOWED') {
        setErrorMsg(t.shiftClosings.offlineBlockedError);
      } else {
        setErrorMsg(mapAppError(err, t));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet open={open} title={t.shiftClosings.modalTitle} onClose={onClose}>
      {todayClosing ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-4 flex items-start gap-3">
            <Lock className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                {t.shiftClosings.alreadyClosedTitle}
              </p>
              <p className="text-xs text-emerald-800 dark:text-emerald-300">
                {t.shiftClosings.alreadyClosedDesc}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-500 dark:text-stone-400">
                {t.shiftClosings.dateLabel}
              </span>
              <span dir="ltr" className="font-mono-tabular font-semibold">
                {todayClosing.dateKey}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-500 dark:text-stone-400">
                {t.shiftClosings.expectedCashLabel}
              </span>
              <span className="font-mono-tabular font-semibold">
                {formatCurrency(todayClosing.expectedCash)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-stone-500 dark:text-stone-400">
                {t.shiftClosings.actualCashLabel}
              </span>
              <span className="font-mono-tabular font-bold">
                {formatCurrency(todayClosing.actualCash)}
              </span>
            </div>
            <div className="pt-2 border-t border-stone-200 dark:border-stone-700 flex items-center justify-between">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                {t.shiftClosings.differenceLabel}
              </span>
              <span className={`font-mono-tabular font-bold ${getDiffColor(todayClosing.difference)}`}>
                {todayClosing.difference > 0 ? '+' : ''}
                {formatCurrency(todayClosing.difference)} · {getDiffLabel(todayClosing.difference)}
              </span>
            </div>
            {todayClosing.note && (
              <p className="text-xs text-stone-600 dark:text-stone-400 pt-1">
                {t.common.notes}: {todayClosing.note}
              </p>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            {t.shiftClosings.modalSubtitle}
          </p>

          {!isOnline && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-start gap-2.5 text-xs font-medium text-amber-900 dark:text-amber-200">
              <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{t.shiftClosings.offlineBlockedError}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-stone-500 dark:text-stone-400">
                {t.shiftClosings.dateLabel} · {t.shiftClosings.shiftLabel}
              </span>
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                <span dir="ltr" className="font-mono-tabular">{todayKey}</span> ·{' '}
                {shift?.name || t.common.unassigned}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500 dark:text-stone-400">
                {t.shiftClosings.ordersCountLabel}
              </span>
              <span className="font-mono-tabular font-bold text-stone-900 dark:text-stone-100">
                {ordersCount}
              </span>
            </div>
            <div className="pt-2 border-t border-stone-200 dark:border-stone-700 flex items-center justify-between">
              <span className="font-semibold text-stone-700 dark:text-stone-300">
                {t.shiftClosings.expectedCashLabel}
              </span>
              <span className="text-base font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                {formatCurrency(expectedCash)}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.shiftClosings.actualCashLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              max="10000000"
              required
              dir="ltr"
              value={actualCashInput}
              onChange={(e) => setActualCashInput(e.target.value)}
              placeholder={t.shiftClosings.actualCashPlaceholder}
              className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 px-3.5 text-lg font-bold font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-400">
              {t.shiftClosings.differenceLabel}
            </span>
            <div className="text-end">
              <p className={`text-base font-bold font-mono-tabular ${getDiffColor(liveDifference)}`}>
                {liveDifference > 0 ? '+' : ''}
                {formatCurrency(liveDifference)}
              </p>
              <p className={`text-[11px] font-semibold ${getDiffColor(liveDifference)}`}>
                {getDiffLabel(liveDifference)}
              </p>
            </div>
          </div>

          {exceedsThreshold && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.shiftClosings.alertThresholdExceeded}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.shiftClosings.noteLabel}
            </label>
            <input
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.shiftClosings.notePlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>

          <button
            type="submit"
            disabled={!isOnline || submitting}
            className="w-full min-h-[52px] rounded-2xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-bold flex items-center justify-center gap-2 hover:opacity-95 disabled:opacity-50"
          >
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>
              {submitting ? t.shiftClosings.submitting : t.shiftClosings.submitButton}
            </span>
          </button>
        </form>
      )}
    </BottomSheet>
  );
};
