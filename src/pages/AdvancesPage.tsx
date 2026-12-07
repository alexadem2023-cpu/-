import {
  Banknote,
  CalendarClock,
  Lock,
  Pencil,
  Plus,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  closeAdvance,
  createCashAdvance,
  deferAdvanceMonth,
  updateAdvanceInstallment,
} from '../services/advanceService';
import {CashAdvance, UserAccount} from '../types/models';
import {getCurrentMonthKey} from '../utils/attendance';
import {mapAppError} from '../utils/authErrors';
import {getTodayDateKey, roundTND} from '../utils/units';

interface AdvancesPageProps {
  advances: CashAdvance[];
  workers: UserAccount[];
  loading: boolean;
}

type StatusFilter = 'all' | 'active' | 'closed';

export const AdvancesPage: React.FC<AdvancesPageProps> = ({
  advances,
  workers,
  loading,
}) => {
  const {t, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();

  const activeWorkers = useMemo(
    () => workers.filter((w) => w.role === 'worker' && w.status === 'active'),
    [workers]
  );

  const [filter, setFilter] = useState<StatusFilter>('all');
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [workerUid, setWorkerUid] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [advanceDate, setAdvanceDate] = useState(getTodayDateKey());
  const [mode, setMode] = useState<'by_count' | 'by_amount'>('by_count');
  const [installmentsCount, setInstallmentsCount] = useState('4');
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Action sheets state
  const [editTarget, setEditTarget] = useState<CashAdvance | null>(null);
  const [newInstallmentInput, setNewInstallmentInput] = useState('');
  const [deferTarget, setDeferTarget] = useState<CashAdvance | null>(null);
  const [deferMonthInput, setDeferMonthInput] = useState(getCurrentMonthKey());
  const [closeTarget, setCloseTarget] = useState<CashAdvance | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filteredAdvances = useMemo(() => {
    if (filter === 'all') return advances;
    return advances.filter((a) => a.status === filter);
  }, [advances, filter]);

  const {totalOutstanding, activeCount} = useMemo(() => {
    let sum = 0;
    let count = 0;
    for (const a of advances) {
      if (a.status === 'active') {
        sum = roundTND(sum + a.remainingBalance);
        count++;
      }
    }
    return {totalOutstanding: sum, activeCount: count};
  }, [advances]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const openCreateSheet = () => {
    setWorkerUid(activeWorkers[0]?.uid || '');
    setTotalAmount('');
    setAdvanceDate(getTodayDateKey());
    setMode('by_count');
    setInstallmentsCount('4');
    setInstallmentAmount('');
    setNote('');
    setFormError(null);
    setCreateOpen(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser) return;
    setFormError(null);

    const worker = activeWorkers.find((w) => w.uid === workerUid);
    const parsedTotal = Number(totalAmount);
    if (!worker || !Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      setFormError(t.common.requiredField);
      return;
    }

    if (mode === 'by_count') {
      const cnt = Number(installmentsCount);
      if (!Number.isFinite(cnt) || cnt < 1) {
        setFormError(t.common.requiredField);
        return;
      }
    } else {
      const inst = Number(installmentAmount);
      if (!Number.isFinite(inst) || inst <= 0) {
        setFormError(t.common.requiredField);
        return;
      }
    }

    setSubmitting(true);
    try {
      await createCashAdvance(adminUser, worker, {
        workerUid: worker.uid,
        totalAmount: parsedTotal,
        advanceDate,
        mode,
        installmentsCount: Number(installmentsCount || '1'),
        installmentAmount: Number(installmentAmount || '0'),
        note,
      });
      setCreateOpen(false);
      showToast(t.advances.createdSuccess);
    } catch (err) {
      setFormError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditInstallment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !editTarget) return;
    setActionError(null);
    if (actionReason.trim().length < 2) {
      setActionError(t.advances.reasonRequiredError);
      return;
    }
    const amt = Number(newInstallmentInput);
    if (!Number.isFinite(amt) || amt <= 0) {
      setActionError(t.common.requiredField);
      return;
    }
    setSubmitting(true);
    try {
      await updateAdvanceInstallment(adminUser, editTarget, amt, actionReason);
      setEditTarget(null);
      showToast(t.advances.installmentUpdatedSuccess);
    } catch (err) {
      setActionError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeferMonth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !deferTarget) return;
    setActionError(null);
    if (actionReason.trim().length < 2) {
      setActionError(t.advances.reasonRequiredError);
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(deferMonthInput)) {
      setActionError(t.common.requiredField);
      return;
    }
    setSubmitting(true);
    try {
      await deferAdvanceMonth(adminUser, deferTarget, deferMonthInput, actionReason);
      setDeferTarget(null);
      showToast(t.advances.monthDeferredSuccess);
    } catch (err) {
      setActionError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !closeTarget) return;
    setActionError(null);
    if (actionReason.trim().length < 2) {
      setActionError(t.advances.reasonRequiredError);
      return;
    }
    setSubmitting(true);
    try {
      await closeAdvance(adminUser, closeTarget, actionReason);
      setCloseTarget(null);
      showToast(t.advances.closedSuccess);
    } catch (err) {
      setActionError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const parsedTotalNum = Number(totalAmount || '0');
  const previewAmount =
    mode === 'by_count' && parsedTotalNum > 0 && Number(installmentsCount) > 0
      ? roundTND(parsedTotalNum / Number(installmentsCount))
      : null;
  const previewCount =
    mode === 'by_amount' && parsedTotalNum > 0 && Number(installmentAmount) > 0
      ? Math.ceil(parsedTotalNum / Number(installmentAmount))
      : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.advances.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.advances.subtitle}
          </p>
        </div>
        <button
          type="button"
          disabled={activeWorkers.length === 0}
          onClick={openCreateSheet}
          className="min-h-[48px] px-5 flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{t.advances.createButton}</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200"
        >
          {feedback}
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.advances.totalOutstandingLabel}
          </p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
            {formatCurrency(totalOutstanding)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.advances.activeCountLabel}
          </p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
            {activeCount}
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800 max-w-sm">
        {(['all', 'active', 'closed'] as StatusFilter[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors ${
              filter === key
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            {key === 'all' ? t.common.all : t.advances.statuses[key]}
          </button>
        ))}
      </div>

      {/* Advances List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : filteredAdvances.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-2">
          <Banknote className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
            {t.advances.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t.advances.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredAdvances.map((adv) => {
            const isClosed = adv.status === 'closed';
            const paidPct =
              adv.totalAmount > 0
                ? Math.min(
                    100,
                    Math.max(
                      0,
                      Math.round(
                        ((adv.totalAmount - adv.remainingBalance) / adv.totalAmount) * 100
                      )
                    )
                  )
                : 100;

            return (
              <article
                key={adv.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 truncate">
                        {adv.workerFullName}
                      </h3>
                      <span
                        className={`text-xs font-semibold ${
                          isClosed
                            ? 'text-stone-500 dark:text-stone-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        · {t.advances.statuses[adv.status]}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                      @{adv.workerUsername} · {adv.advanceDate}
                    </p>
                  </div>

                  <div className="text-end shrink-0">
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {t.advances.remainingBalanceLabel}
                    </p>
                    <p className="text-base font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                      {formatCurrency(adv.remainingBalance)}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1">
                  <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                    <div
                      className="h-full bg-[#3B2314] dark:bg-amber-600 transition-all"
                      style={{width: `${paidPct}%`}}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 font-mono-tabular">
                    <span>
                      {t.advances.totalAmountLabel}: {formatCurrency(adv.totalAmount)}
                    </span>
                    <span>
                      {t.advances.installmentLabel}: {formatCurrency(adv.installmentAmount)} (
                      {adv.paidInstallmentsCount}/{adv.installmentsCount})
                    </span>
                  </div>
                </div>

                {adv.note && (
                  <p className="text-xs text-stone-600 dark:text-stone-300 bg-stone-50 dark:bg-stone-800/50 rounded-xl px-3 py-2">
                    {adv.note}
                  </p>
                )}

                {adv.deferredMonths.length > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 font-mono-tabular">
                    {t.advances.deferredMonthsLabel} {adv.deferredMonths.join(', ')}
                  </p>
                )}

                {!isClosed && (
                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800 grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditTarget(adv);
                        setNewInstallmentInput(adv.installmentAmount.toFixed(3));
                        setActionReason('');
                        setActionError(null);
                      }}
                      className="min-h-[42px] flex items-center justify-center gap-1 rounded-xl bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 text-xs font-medium px-2"
                    >
                      <Pencil className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.advances.editInstallmentAction}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeferTarget(adv);
                        setDeferMonthInput(getCurrentMonthKey());
                        setActionReason('');
                        setActionError(null);
                      }}
                      className="min-h-[42px] flex items-center justify-center gap-1 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100 text-xs font-medium px-2"
                    >
                      <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.advances.deferMonthAction}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCloseTarget(adv);
                        setActionReason('');
                        setActionError(null);
                      }}
                      className="min-h-[42px] flex items-center justify-center gap-1 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 text-xs font-medium px-2"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{t.advances.closeAdvanceAction}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Create Cash Advance Sheet */}
      <BottomSheet
        open={createOpen}
        title={t.advances.createTitle}
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-4">
          {formError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advances.selectWorkerLabel}
            </label>
            <select
              value={workerUid}
              onChange={(e) => setWorkerUid(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            >
              {activeWorkers.map((w) => (
                <option key={w.uid} value={w.uid}>
                  {w.fullName} (@{w.username})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.advances.totalAmountLabel}
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                dir="ltr"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="150.000"
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.advances.advanceDateLabel}
              </label>
              <input
                type="date"
                required
                dir="ltr"
                value={advanceDate}
                onChange={(e) => setAdvanceDate(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
              />
            </div>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
            <button
              type="button"
              onClick={() => setMode('by_count')}
              className={`min-h-[40px] rounded-lg text-xs font-medium ${
                mode === 'by_count'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t.advances.modeByCount}
            </button>
            <button
              type="button"
              onClick={() => setMode('by_amount')}
              className={`min-h-[40px] rounded-lg text-xs font-medium ${
                mode === 'by_amount'
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t.advances.modeByAmount}
            </button>
          </div>

          {mode === 'by_count' ? (
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.advances.installmentsCountLabel}
              </label>
              <input
                type="number"
                min="1"
                max="120"
                required
                dir="ltr"
                value={installmentsCount}
                onChange={(e) => setInstallmentsCount(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
              />
              {previewAmount !== null && (
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                  {t.advances.installmentLabel}: {formatCurrency(previewAmount)}
                </p>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.advances.installmentAmountLabel}
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                dir="ltr"
                value={installmentAmount}
                onChange={(e) => setInstallmentAmount(e.target.value)}
                placeholder="50.000"
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
              />
              {previewCount !== null && (
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                  {t.advances.installmentsCountLabel}: {previewCount}
                </p>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advances.noteLabel}
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.advances.notePlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Edit Installment Sheet */}
      <BottomSheet
        open={!!editTarget}
        title={t.advances.editInstallmentTitle}
        onClose={() => setEditTarget(null)}
      >
        <form onSubmit={(e) => void handleEditInstallment(e)} className="space-y-4">
          {actionError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {actionError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advances.newInstallmentAmountLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0.001"
              required
              dir="ltr"
              value={newInstallmentInput}
              onChange={(e) => setNewInstallmentInput(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advances.mandatoryReasonLabel}
            </label>
            <input
              type="text"
              required
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder={t.advances.mandatoryReasonPlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setEditTarget(null)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Defer Month Sheet */}
      <BottomSheet
        open={!!deferTarget}
        title={t.advances.deferMonthTitle}
        onClose={() => setDeferTarget(null)}
      >
        <form onSubmit={(e) => void handleDeferMonth(e)} className="space-y-4">
          {actionError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {actionError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advances.deferMonthLabel}
            </label>
            <input
              type="month"
              required
              dir="ltr"
              value={deferMonthInput}
              onChange={(e) => setDeferMonthInput(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advances.mandatoryReasonLabel}
            </label>
            <input
              type="text"
              required
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder={t.advances.mandatoryReasonPlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setDeferTarget(null)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? t.common.loading : t.common.confirm}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Close Advance Sheet */}
      <BottomSheet
        open={!!closeTarget}
        title={t.advances.closeAdvanceTitle}
        onClose={() => setCloseTarget(null)}
      >
        <form onSubmit={(e) => void handleCloseAdvance(e)} className="space-y-4">
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {t.advances.closeAdvanceDesc}
          </p>
          {actionError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {actionError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advances.mandatoryReasonLabel}
            </label>
            <input
              type="text"
              required
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder={t.advances.mandatoryReasonPlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setCloseTarget(null)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-rose-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? t.common.loading : t.advances.closeAdvanceAction}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
