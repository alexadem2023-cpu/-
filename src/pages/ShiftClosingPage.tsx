import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {fetchOrdersForReportRange} from '../services/orderService';
import {adminUpdateShiftClosing} from '../services/shiftClosingService';
import {CafeAttendanceSettings, Order, ShiftClosing} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';
import {getTodayDateKey, roundTND} from '../utils/units';

interface ShiftClosingPageProps {
  closings: ShiftClosing[];
  orders: Order[];
  cafeSettings: CafeAttendanceSettings;
  loading: boolean;
}

export const ShiftClosingPage: React.FC<ShiftClosingPageProps> = ({
  closings,
  orders,
  cafeSettings,
  loading,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user} = useAuth();

  const [filter, setFilter] = useState<'all' | 'flagged'>('all');
  const [editTarget, setEditTarget] = useState<ShiftClosing | null>(null);
  const [editActualInput, setEditActualInput] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [historicalOrders, setHistoricalOrders] = useState<Order[]>([]);
  const [loadedHistoricalRange, setLoadedHistoricalRange] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const cafeId = user?.cafeId || '';
  const todayKey = getTodayDateKey();

  const historicalRange = useMemo(() => {
    const pastDates = closings
      .map((c) => c.dateKey)
      .filter((d) => d && d !== todayKey)
      .sort();
    if (pastDates.length === 0) return null;
    return {
      minDate: pastDates[0],
      maxDate: pastDates[pastDates.length - 1],
    };
  }, [closings, todayKey]);

  const historicalRangeKey = historicalRange
    ? `${historicalRange.minDate}_${historicalRange.maxDate}`
    : null;

  useEffect(() => {
    if (!cafeId || !historicalRange || !historicalRangeKey) {
      setHistoricalOrders([]);
      setLoadedHistoricalRange(null);
      return;
    }
    let cancelled = false;
    setFetchError(null);
    void fetchOrdersForReportRange({
      cafeId,
      startDateKey: historicalRange.minDate,
      endDateKey: historicalRange.maxDate,
    })
      .then((list) => {
        if (!cancelled) {
          setHistoricalOrders(list);
          setLoadedHistoricalRange(historicalRangeKey);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadedHistoricalRange(null);
          setFetchError(mapAppError(err, t));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cafeId, historicalRange, historicalRangeKey, t]);

  const mergedOrders = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of historicalOrders) {
      map.set(o.id, o);
    }
    for (const o of orders) {
      map.set(o.id, o);
    }
    return Array.from(map.values());
  }, [historicalOrders, orders]);

  const independentVerificationMap = useMemo(() => {
    const map = new Map<
      string,
      {computedExpectedCash: number; computedOrdersCount: number; verified: boolean}
    >();
    const historicalReady =
      historicalRangeKey !== null && loadedHistoricalRange === historicalRangeKey;

    for (const c of closings) {
      const canVerify = c.dateKey === todayKey || historicalReady;
      if (!canVerify) {
        map.set(c.id, {
          computedExpectedCash: c.expectedCash,
          computedOrdersCount: c.ordersCount,
          verified: false,
        });
        continue;
      }

      const matching = mergedOrders.filter(
        (o) =>
          o.status === 'completed' &&
          o.paymentMethod !== 'credit' &&
          o.dateKey === c.dateKey &&
          (c.shiftId ? o.shiftId === c.shiftId : o.workerUid === c.workerUid)
      );
      const computedExpectedCash = roundTND(
        matching.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0)
      );
      map.set(c.id, {
        computedExpectedCash,
        computedOrdersCount: matching.length,
        verified: true,
      });
    }
    return map;
  }, [closings, mergedOrders, todayKey, historicalRangeKey, loadedHistoricalRange]);

  const threshold = Math.max(0, Number(cafeSettings.shiftClosingDiffThreshold ?? 5));

  const flaggedCount = useMemo(
    () => closings.filter((c) => Math.abs(c.difference) > threshold).length,
    [closings, threshold]
  );

  const filteredClosings = useMemo(() => {
    if (filter === 'flagged') {
      return closings.filter((c) => Math.abs(c.difference) > threshold);
    }
    return closings;
  }, [closings, filter, threshold]);

  const openEditModal = (closing: ShiftClosing) => {
    setEditTarget(closing);
    setEditActualInput(closing.actualCash.toFixed(3));
    setEditNote(closing.note || '');
    setEditReason('');
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editTarget) return;
    if (editReason.trim().length < 2) {
      setEditError(t.shiftClosings.reasonRequiredError);
      return;
    }

    setEditError(null);
    setSavingEdit(true);
    try {
      const safeActual = roundTND(Math.max(0, Number(editActualInput) || 0));
      await adminUpdateShiftClosing({
        adminUser: user,
        closing: editTarget,
        actualCash: safeActual,
        note: editNote,
        editReason,
      });
      setEditTarget(null);
      setFeedback(t.shiftClosings.updatedSuccess);
      window.setTimeout(() => setFeedback(null), 3500);
    } catch (err) {
      setEditError(mapAppError(err, t));
    } finally {
      setSavingEdit(false);
    }
  };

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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
          {t.shiftClosings.title}
        </h1>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          {t.shiftClosings.subtitle}
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 flex items-center gap-2 text-sm font-medium text-emerald-800 dark:text-emerald-200"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {fetchError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300"
        >
          {fetchError}
        </div>
      )}

      {/* Filter Bar + Threshold Info */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors ${
              filter === 'all'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            {t.shiftClosings.filterAll} ({closings.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('flagged')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors ${
              filter === 'flagged'
                ? 'bg-white dark:bg-stone-900 text-rose-700 dark:text-rose-400 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            {t.shiftClosings.filterFlagged} ({flaggedCount})
          </button>
        </div>

        <span className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
          {t.settings.shiftClosingDiffThresholdLabel}: {formatCurrency(threshold)}
        </span>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : filteredClosings.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-2">
          <ClipboardCheck className="w-8 h-8 mx-auto text-stone-300 dark:text-stone-600" />
          <p className="text-sm font-semibold text-stone-800 dark:text-stone-200">
            {t.shiftClosings.emptyTitle}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400 max-w-sm mx-auto">
            {t.shiftClosings.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredClosings.map((c) => {
            const isFlagged = Math.abs(c.difference) > threshold;
            const verification = independentVerificationMap.get(c.id);
            const hasExpectedMismatch = Boolean(
              verification?.verified &&
                Math.abs(verification.computedExpectedCash - c.expectedCash) >= 0.001
            );
            return (
              <article
                key={c.id}
                className={`rounded-2xl border bg-white dark:bg-stone-900 p-4 space-y-3 ${
                  hasExpectedMismatch || isFlagged
                    ? 'border-rose-300 dark:border-rose-800'
                    : 'border-stone-200 dark:border-stone-800'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="ltr" className="text-sm font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                        {c.dateKey}
                      </span>
                      <span aria-hidden="true" className="text-stone-400">·</span>
                      <span className="text-sm font-bold text-[#3B2314] dark:text-amber-400">
                        {c.shiftName || t.common.unassigned}
                      </span>
                      {hasExpectedMismatch && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{t.shiftClosings.expectedCashMismatchBadge}</span>
                        </span>
                      )}
                      {isFlagged && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{t.shiftClosings.alertThresholdExceeded}</span>
                        </span>
                      )}
                      {c.isAdminEdited && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                          {t.shiftClosings.editedBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {c.workerFullName} (@{c.workerUsername}) · {c.ordersCount}{' '}
                      {t.reports.ordersCountSuffix}
                      {c.createdAt ? ` · ${formatDateTime(c.createdAt, language)}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(c)}
                    className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t.shiftClosings.adminEditButton}</span>
                  </button>
                </div>

                {hasExpectedMismatch && verification && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 flex items-start gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    <span>
                      {t.shiftClosings.expectedCashMismatchDesc} (
                      <span className="font-mono-tabular">
                        {formatCurrency(c.expectedCash)} ≠ {formatCurrency(verification.computedExpectedCash)}
                      </span>
                      )
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-stone-50 dark:bg-stone-800/50 p-3 text-xs">
                  <div>
                    <p className="text-stone-500 dark:text-stone-400">
                      {t.shiftClosings.expectedCashLabel}
                    </p>
                    <p className="mt-1 font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                      {formatCurrency(c.expectedCash)}
                    </p>
                  </div>
                  <div>
                    <p className="text-stone-500 dark:text-stone-400">
                      {t.shiftClosings.computedExpectedCashLabel}
                    </p>
                    <p
                      className={`mt-1 font-bold font-mono-tabular ${
                        hasExpectedMismatch
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {verification?.verified
                        ? formatCurrency(verification.computedExpectedCash)
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-stone-500 dark:text-stone-400">
                      {t.shiftClosings.actualCashLabel}
                    </p>
                    <p className="mt-1 font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                      {formatCurrency(c.actualCash)}
                    </p>
                  </div>
                  <div>
                    <p className="text-stone-500 dark:text-stone-400">
                      {t.shiftClosings.differenceLabel}
                    </p>
                    <p className={`mt-1 font-bold font-mono-tabular ${getDiffColor(c.difference)}`}>
                      {c.difference > 0 ? '+' : ''}
                      {formatCurrency(c.difference)}
                    </p>
                    <p className={`text-[10px] font-semibold ${getDiffColor(c.difference)}`}>
                      {getDiffLabel(c.difference)}
                    </p>
                  </div>
                </div>

                {(c.note || c.editReason) && (
                  <div className="text-xs text-stone-600 dark:text-stone-400 space-y-1">
                    {c.note && (
                      <p>
                        {t.common.notes}: {c.note}
                      </p>
                    )}
                    {c.editReason && (
                      <p className="text-amber-800 dark:text-amber-300">
                        {t.shiftClosings.editReasonLabel}: {c.editReason} (@{c.editedByUsername})
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Admin Edit Shift Closing BottomSheet */}
      <BottomSheet
        open={!!editTarget}
        title={t.shiftClosings.adminEditTitle}
        onClose={() => setEditTarget(null)}
      >
        {editTarget && (
          <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
            <p className="text-xs text-stone-600 dark:text-stone-400">
              {t.shiftClosings.adminEditDesc}
            </p>

            {editError && (
              <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {editError}
              </div>
            )}

            <div className="rounded-xl bg-stone-50 dark:bg-stone-800/50 p-3 flex items-center justify-between text-xs">
              <span className="text-stone-500 dark:text-stone-400">
                {t.shiftClosings.expectedCashLabel}
              </span>
              <span className="font-mono-tabular font-bold">
                {formatCurrency(editTarget.expectedCash)}
              </span>
            </div>

            <div className="space-y-1">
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
                value={editActualInput}
                onChange={(e) => setEditActualInput(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-base font-bold font-mono-tabular"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.shiftClosings.noteLabel}
              </label>
              <input
                type="text"
                maxLength={300}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-rose-700 dark:text-rose-400">
                {t.shiftClosings.editReasonLabel}
              </label>
              <input
                type="text"
                required
                maxLength={300}
                value={editReason}
                onChange={(e) => setEditReason(e.target.value)}
                placeholder={t.shiftClosings.editReasonPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-semibold text-stone-700 dark:text-stone-300"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="flex-1 min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-bold disabled:opacity-60"
              >
                {savingEdit ? t.shiftClosings.submitting : t.common.save}
              </button>
            </div>
          </form>
        )}
      </BottomSheet>
    </div>
  );
};
