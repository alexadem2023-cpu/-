import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  FileSpreadsheet,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {PayslipPrintModal} from '../components/PayslipPrintModal';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {fetchAttendanceByMonth} from '../services/attendanceService';
import {
  approvePayrollSlip,
  cancelPayrollPayment,
  fetchPayrollByMonth,
  generateOrRecalculateMonthPayrolls,
  payPayrollSlip,
  unapprovePayrollSlip,
  updatePayrollDraft,
} from '../services/payrollService';
import {seedPayrollDemoData} from '../services/seedService';
import {
  AttendanceDeductionBreakdown,
  AttendanceRecord,
  CafeAttendanceSettings,
  CashAdvance,
  PayrollAdjustmentItem,
  PayrollSlip,
  Shift,
  UserAccount,
} from '../types/models';
import {getCurrentMonthKey} from '../utils/attendance';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';
import {recomputePayrollFields} from '../utils/payroll';
import {getTodayDateKey, roundTND} from '../utils/units';

interface PayrollPageProps {
  slips: PayrollSlip[];
  workers: UserAccount[];
  attendanceRecords: AttendanceRecord[];
  advances: CashAdvance[];
  shifts: Shift[];
  cafeSettings: CafeAttendanceSettings;
  loading: boolean;
}

export const PayrollPage: React.FC<PayrollPageProps> = ({
  slips,
  workers,
  attendanceRecords,
  advances,
  shifts,
  cafeSettings,
  loading,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: adminUser, cafe} = useAuth();

  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());
  const [generating, setGenerating] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [busySlipAction, setBusySlipAction] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected slip for editing/detail
  const [activeSlipId, setActiveSlipId] = useState<string | null>(null);
  const [draftBaseSalary, setDraftBaseSalary] = useState('0.000');
  const [draftBonuses, setDraftBonuses] = useState<PayrollAdjustmentItem[]>([]);
  const [draftDeductions, setDraftDeductions] = useState<PayrollAdjustmentItem[]>([]);
  const [draftBreakdown, setDraftBreakdown] =
    useState<AttendanceDeductionBreakdown | null>(null);

  // Inline item adder state
  const [addType, setAddType] = useState<'bonus' | 'deduction' | null>(null);
  const [itemAmount, setItemAmount] = useState('');
  const [itemReason, setItemReason] = useState('');
  const [itemDate, setItemDate] = useState(getTodayDateKey());

  // Cancel payment modal
  const [cancelTarget, setCancelTarget] = useState<PayrollSlip | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Printable modal
  const [printSlip, setPrintSlip] = useState<PayrollSlip | null>(null);

  const currentMonthKey = getCurrentMonthKey();
  const cafeId = adminUser?.cafeId || '';
  const isCurrentMonth = monthKey === currentMonthKey;

  const [historicalSlips, setHistoricalSlips] = useState<PayrollSlip[]>([]);
  const [historicalAttendance, setHistoricalAttendance] = useState<AttendanceRecord[]>([]);
  const [loadingHistorical, setLoadingHistorical] = useState(false);

  const loadHistoricalMonth = useCallback(async () => {
    if (isCurrentMonth || !cafeId) return;
    setLoadingHistorical(true);
    try {
      const [mSlips, mAtt] = await Promise.all([
        fetchPayrollByMonth(cafeId, monthKey),
        fetchAttendanceByMonth(cafeId, monthKey),
      ]);
      setHistoricalSlips(mSlips);
      setHistoricalAttendance(mAtt);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingHistorical(false);
    }
  }, [isCurrentMonth, cafeId, monthKey, t]);

  useEffect(() => {
    void loadHistoricalMonth();
  }, [loadHistoricalMonth]);

  const effectiveSlips = isCurrentMonth ? slips : historicalSlips;
  const effectiveAttendance = isCurrentMonth ? attendanceRecords : historicalAttendance;
  const effectiveLoading = isCurrentMonth ? loading : loadingHistorical;

  const monthSlips = useMemo(
    () =>
      effectiveSlips
        .filter((s) => s.monthKey === monthKey)
        .sort((a, b) => a.workerFullName.localeCompare(b.workerFullName)),
    [effectiveSlips, monthKey]
  );

  const selectedSlip = useMemo(
    () => effectiveSlips.find((s) => s.id === activeSlipId) || null,
    [effectiveSlips, activeSlipId]
  );

  const totalMonthNet = useMemo(
    () => roundTND(monthSlips.reduce((sum, s) => sum + s.netSalary, 0)),
    [monthSlips]
  );

  const activeWorkersCount = useMemo(
    () => workers.filter((w) => w.role === 'worker' && w.status === 'active').length,
    [workers]
  );

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const openSlipDetail = (slip: PayrollSlip) => {
    setActiveSlipId(slip.id);
    setDraftBaseSalary(slip.baseSalary.toFixed(3));
    setDraftBonuses(slip.bonuses);
    setDraftDeductions(slip.deductions);
    setDraftBreakdown(slip.attendanceBreakdown);
    setAddType(null);
    setItemAmount('');
    setItemReason('');
    setItemDate(getTodayDateKey());
    setErrorMsg(null);
  };

  const workerAdvancesForSelected = useMemo(() => {
    if (!selectedSlip) return [];
    return advances.filter((a) => a.workerUid === selectedSlip.workerUid);
  }, [advances, selectedSlip]);

  const liveDraftComputed = useMemo(() => {
    if (!selectedSlip || !draftBreakdown) return null;
    return recomputePayrollFields({
      baseSalary: Number(draftBaseSalary || '0'),
      bonuses: draftBonuses,
      deductions: draftDeductions,
      attendanceBreakdown: draftBreakdown,
      workerAdvances: workerAdvancesForSelected,
      monthKey: selectedSlip.monthKey,
    });
  }, [
    selectedSlip,
    draftBaseSalary,
    draftBonuses,
    draftDeductions,
    draftBreakdown,
    workerAdvancesForSelected,
  ]);

  const handleGenerateMonth = async () => {
    if (!adminUser) return;
    setGenerating(true);
    setErrorMsg(null);
    try {
      await generateOrRecalculateMonthPayrolls({
        adminUser,
        workers,
        attendanceRecords: effectiveAttendance,
        advances,
        existingSlips: effectiveSlips,
        settings: cafeSettings,
        monthKey,
        shifts,
      });
      await loadHistoricalMonth();
      showToast(t.payroll.draftsGeneratedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setGenerating(false);
    }
  };

  const handleSeedPayrollDemo = async () => {
    if (!adminUser) return;
    setSeeding(true);
    setErrorMsg(null);
    try {
      await seedPayrollDemoData({adminUser, workers, monthKey});
      await loadHistoricalMonth();
      showToast(t.payroll.seedDemoDone);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setSeeding(false);
    }
  };

  const handleAddAdjustmentItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addType) return;
    const amt = roundTND(Number(itemAmount || '0'));
    if (!Number.isFinite(amt) || amt <= 0 || itemReason.trim().length < 1) {
      return;
    }
    const newItem: PayrollAdjustmentItem = {
      id: `adj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: addType,
      amount: amt,
      reason: itemReason.trim().slice(0, 200),
      dateKey: /^\d{4}-\d{2}-\d{2}$/.test(itemDate) ? itemDate : getTodayDateKey(),
    };
    if (addType === 'bonus') {
      setDraftBonuses((prev) => [...prev, newItem]);
    } else {
      setDraftDeductions((prev) => [...prev, newItem]);
    }
    setAddType(null);
    setItemAmount('');
    setItemReason('');
  };

  const handleSaveDraft = async () => {
    if (!adminUser || !selectedSlip || !draftBreakdown) return;
    setBusySlipAction(true);
    setErrorMsg(null);
    try {
      await updatePayrollDraft({
        adminUser,
        slip: selectedSlip,
        baseSalary: Math.max(0, Number(draftBaseSalary || '0')),
        bonuses: draftBonuses,
        deductions: draftDeductions,
        attendanceBreakdown: draftBreakdown,
        workerAdvances: workerAdvancesForSelected,
      });
      await loadHistoricalMonth();
      showToast(t.payroll.draftSavedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setBusySlipAction(false);
    }
  };

  const handleApproveSlip = async () => {
    if (!adminUser || !selectedSlip || !draftBreakdown) return;
    setBusySlipAction(true);
    setErrorMsg(null);
    try {
      await updatePayrollDraft({
        adminUser,
        slip: selectedSlip,
        baseSalary: Math.max(0, Number(draftBaseSalary || '0')),
        bonuses: draftBonuses,
        deductions: draftDeductions,
        attendanceBreakdown: draftBreakdown,
        workerAdvances: workerAdvancesForSelected,
      });
      await approvePayrollSlip(adminUser, selectedSlip);
      await loadHistoricalMonth();
      showToast(t.payroll.approvedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setBusySlipAction(false);
    }
  };

  const handleUnapproveSlip = async () => {
    if (!adminUser || !selectedSlip) return;
    setBusySlipAction(true);
    setErrorMsg(null);
    try {
      await unapprovePayrollSlip(adminUser, selectedSlip);
      await loadHistoricalMonth();
      showToast(t.payroll.unapprovedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setBusySlipAction(false);
    }
  };

  const handlePayCash = async () => {
    if (!adminUser || !selectedSlip) return;
    setBusySlipAction(true);
    setErrorMsg(null);
    try {
      await payPayrollSlip(adminUser, selectedSlip);
      await loadHistoricalMonth();
      showToast(t.payroll.paidSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setBusySlipAction(false);
    }
  };

  const handleConfirmCancelPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !cancelTarget) return;
    if (cancelReason.trim().length < 2) {
      setCancelError(t.payroll.reasonRequiredError);
      return;
    }
    setBusySlipAction(true);
    setCancelError(null);
    try {
      await cancelPayrollPayment(adminUser, cancelTarget, cancelReason);
      setCancelTarget(null);
      setCancelReason('');
      await loadHistoricalMonth();
      showToast(t.payroll.paymentCancelledSuccess);
    } catch (err) {
      setCancelError(mapAppError(err, t));
    } finally {
      setBusySlipAction(false);
    }
  };

  const isDraft = selectedSlip?.status === 'draft';
  const displayedComputed = isDraft ? liveDraftComputed : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.payroll.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.payroll.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            dir="ltr"
            aria-label={t.payroll.monthLabel}
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
          />
          <button
            type="button"
            disabled={generating || activeWorkersCount === 0}
            onClick={() => void handleGenerateMonth()}
            className="min-h-[46px] px-4 flex items-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>
              {generating ? t.payroll.generatingDrafts : t.payroll.generateDraftsButton}
            </span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200"
        >
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-medium text-rose-800 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {/* Summary Bar */}
      <div className="grid grid-cols-2 gap-3.5">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.payroll.totalMonthPayroll}
          </p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
            {formatCurrency(totalMonthNet)}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.payroll.slipsCountLabel}
          </p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
            {monthSlips.length}
          </p>
        </div>
      </div>

      {/* Slips List */}
      {effectiveLoading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : monthSlips.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-4">
          <Banknote className="w-8 h-8 text-stone-400 mx-auto" />
          <div className="space-y-1">
            <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
              {t.payroll.emptyTitle}
            </p>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {t.payroll.emptyDesc}
            </p>
          </div>
          {activeWorkersCount > 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedPayrollDemo()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 px-4 text-xs font-semibold text-amber-900 dark:text-amber-300"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{seeding ? t.payroll.seedDemoLoading : t.payroll.seedDemoButton}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {monthSlips.map((slip) => {
            const statusColor =
              slip.status === 'paid'
                ? 'text-emerald-700 dark:text-emerald-400'
                : slip.status === 'approved'
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-stone-500 dark:text-stone-400';

            return (
              <article
                key={slip.id}
                onClick={() => openSlipDetail(slip)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openSlipDetail(slip);
                  }
                }}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-2.5 cursor-pointer hover:border-amber-600/60 transition-colors text-start"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-stone-900 dark:text-stone-100 truncate">
                        {slip.workerFullName}
                      </h3>
                      <span className={`text-xs font-semibold ${statusColor}`}>
                        · {t.payroll.statuses[slip.status]}
                      </span>
                    </div>
                    <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                      @{slip.workerUsername}
                    </p>
                  </div>

                  <div className="text-end shrink-0">
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {t.payroll.netSalaryLabel}
                    </p>
                    <p className="text-base font-extrabold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                      {formatCurrency(slip.netSalary)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600 dark:text-stone-400 font-mono-tabular pt-1 border-t border-stone-100 dark:border-stone-800">
                  <span>
                    {t.payroll.baseSalaryLabel}: {formatCurrency(slip.baseSalary)}
                  </span>
                  {slip.totalBonuses > 0 && (
                    <span className="text-emerald-700 dark:text-emerald-400">
                      +{formatCurrency(slip.totalBonuses)}
                    </span>
                  )}
                  {(slip.totalManualDeductions + slip.attendanceDeductionAmount) > 0 && (
                    <span className="text-rose-700 dark:text-rose-400">
                      -
                      {formatCurrency(
                        slip.totalManualDeductions + slip.attendanceDeductionAmount
                      )}
                    </span>
                  )}
                  {slip.totalAdvancesDeducted > 0 && (
                    <span className="text-amber-700 dark:text-amber-400">
                      {t.nav.advances}: -{formatCurrency(slip.totalAdvancesDeducted)}
                    </span>
                  )}
                </div>

                {slip.carriedOverAdvanceAmount > 0 && (
                  <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t.payroll.carriedOverBadge}:{' '}
                      {formatCurrency(slip.carriedOverAdvanceAmount)}
                    </span>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Slip Detail & Editor BottomSheet */}
      <BottomSheet
        open={!!selectedSlip}
        title={
          selectedSlip
            ? `${t.payroll.slipDetailTitle} · ${selectedSlip.workerFullName} (${selectedSlip.monthKey})`
            : t.payroll.slipDetailTitle
        }
        onClose={() => setActiveSlipId(null)}
      >
        {selectedSlip && (
          <div className="space-y-4">
            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200"
              >
                {errorMsg}
              </div>
            )}
            {/* Status & Previous Cancel Note */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-stone-700 dark:text-stone-300">
                {t.workers.statusLabel}:{' '}
                <strong className="text-stone-900 dark:text-stone-100">
                  {t.payroll.statuses[selectedSlip.status]}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => setPrintSlip(selectedSlip)}
                className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200"
              >
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>{t.payroll.printPayslipButton}</span>
              </button>
            </div>

            {selectedSlip.cancelPaymentReason && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-900 dark:text-amber-200">
                {t.payroll.lastCancelReasonLabel} {selectedSlip.cancelPaymentReason}
              </div>
            )}

            {/* Base Salary */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.payroll.baseSalaryLabel}
              </label>
              {isDraft ? (
                <>
                  <input
                    type="number"
                    step="0.001"
                    min="0"
                    dir="ltr"
                    value={draftBaseSalary}
                    onChange={(e) => setDraftBaseSalary(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                  />
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    {t.payroll.baseSalaryMonthHint}
                  </p>
                </>
              ) : (
                <p className="text-sm font-bold font-mono-tabular">
                  {formatCurrency(selectedSlip.baseSalary)}
                </p>
              )}
            </div>

            {/* Bonuses */}
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200">
                  {t.payroll.bonusesTitle}
                </h4>
                {isDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddType('bonus');
                      setItemAmount('');
                      setItemReason('');
                    }}
                    className="min-h-[32px] px-2.5 inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.payroll.addBonus}</span>
                  </button>
                )}
              </div>

              {(isDraft ? draftBonuses : selectedSlip.bonuses).length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {t.payroll.noAdjustments}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(isDraft ? draftBonuses : selectedSlip.bonuses).map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-2 text-xs bg-stone-50 dark:bg-stone-800/60 rounded-lg px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-stone-800 dark:text-stone-200 truncate">
                          {b.reason}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-stone-500">
                          {b.dateKey}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          dir="ltr"
                          className="font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400"
                        >
                          +{formatCurrency(b.amount)}
                        </span>
                        {isDraft && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftBonuses((prev) => prev.filter((x) => x.id !== b.id))
                            }
                            aria-label={t.common.delete}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Manual Deductions */}
            <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200">
                  {t.payroll.deductionsTitle}
                </h4>
                {isDraft && (
                  <button
                    type="button"
                    onClick={() => {
                      setAddType('deduction');
                      setItemAmount('');
                      setItemReason('');
                    }}
                    className="min-h-[32px] px-2.5 inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.payroll.addDeduction}</span>
                  </button>
                )}
              </div>

              {(isDraft ? draftDeductions : selectedSlip.deductions).length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {t.payroll.noAdjustments}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {(isDraft ? draftDeductions : selectedSlip.deductions).map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between gap-2 text-xs bg-stone-50 dark:bg-stone-800/60 rounded-lg px-2.5 py-2"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-stone-800 dark:text-stone-200 truncate">
                          {d.reason}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-stone-500">
                          {d.dateKey}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          dir="ltr"
                          className="font-bold font-mono-tabular text-rose-700 dark:text-rose-400"
                        >
                          -{formatCurrency(d.amount)}
                        </span>
                        {isDraft && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftDeductions((prev) =>
                                prev.filter((x) => x.id !== d.id)
                              )
                            }
                            aria-label={t.common.delete}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Inline Bonus/Deduction Adder */}
            {isDraft && addType && (
              <form
                onSubmit={handleAddAdjustmentItem}
                className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-2.5"
              >
                <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                  {addType === 'bonus' ? t.payroll.addBonus : t.payroll.addDeduction}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    required
                    dir="ltr"
                    value={itemAmount}
                    onChange={(e) => setItemAmount(e.target.value)}
                    placeholder={t.payroll.amountLabel}
                    className="min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-xs font-mono-tabular"
                  />
                  <input
                    type="date"
                    required
                    dir="ltr"
                    value={itemDate}
                    onChange={(e) => setItemDate(e.target.value)}
                    className="min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-xs font-mono-tabular"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={itemReason}
                  onChange={(e) => setItemReason(e.target.value)}
                  placeholder={t.payroll.reasonLabel}
                  className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAddType(null)}
                    className="flex-1 min-h-[38px] rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-medium"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    className="flex-1 min-h-[38px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-xs font-semibold"
                  >
                    {t.common.confirm}
                  </button>
                </div>
              </form>
            )}

            {/* Attendance Breakdown & Override */}
            {(() => {
              const bd = isDraft
                ? draftBreakdown
                : selectedSlip.attendanceBreakdown;
              if (!bd) return null;
              return (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-stone-800 dark:text-stone-200">
                      {t.payroll.attendanceBreakdownTitle}
                    </h4>
                    {bd.overridden && (
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        {t.payroll.overriddenBadge}
                      </span>
                    )}
                  </div>

                  {!bd.enabled ? (
                    <p className="text-stone-500 dark:text-stone-400">
                      {t.payroll.attendanceAutoDisabled}
                    </p>
                  ) : (
                    <>
                      <div className="space-y-1 text-stone-600 dark:text-stone-400">
                        <div className="flex justify-between">
                          <span>
                            {t.payroll.lateDeductionLine} ({bd.totalLateMinutes}{' '}
                            {t.attendance.minutesUnit} ×{' '}
                            {bd.latePenaltyPerMinute.toFixed(3)})
                          </span>
                          <span dir="ltr" className="font-mono-tabular">
                            {formatCurrency(bd.lateDeductionAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>
                            {t.payroll.absenceDeductionLine} ({bd.absentDays} ×{' '}
                            {bd.absencePenaltyPerDay.toFixed(3)})
                          </span>
                          <span dir="ltr" className="font-mono-tabular">
                            {formatCurrency(bd.absenceDeductionAmount)}
                          </span>
                        </div>
                        <div className="flex justify-between font-semibold text-stone-800 dark:text-stone-200">
                          <span>{t.payroll.calculatedTotalLabel}</span>
                          <span dir="ltr" className="font-mono-tabular">
                            {formatCurrency(bd.totalCalculated)}
                          </span>
                        </div>
                      </div>

                      {isDraft && (
                        <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center gap-2">
                          <div className="flex-1 min-w-[130px]">
                            <label className="block text-[11px] text-stone-500 mb-1">
                              {t.payroll.appliedAmountLabel}
                            </label>
                            <input
                              type="number"
                              step="0.001"
                              min="0"
                              dir="ltr"
                              value={bd.appliedAmount}
                              onChange={(e) => {
                                const val = roundTND(
                                  Math.max(0, Number(e.target.value || '0'))
                                );
                                setDraftBreakdown({
                                  ...bd,
                                  appliedAmount: val,
                                  overridden: true,
                                });
                              }}
                              className="w-full min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2.5 text-xs font-mono-tabular"
                            />
                          </div>
                          {bd.appliedAmount > 0 ? (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftBreakdown({
                                  ...bd,
                                  appliedAmount: 0,
                                  overridden: true,
                                })
                              }
                              className="min-h-[38px] px-3 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold self-end"
                            >
                              {t.payroll.overrideCancelDeduction}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftBreakdown({
                                  ...bd,
                                  appliedAmount: bd.totalCalculated,
                                  overridden: false,
                                })
                              }
                              className="min-h-[38px] px-3 rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-semibold self-end"
                            >
                              {t.payroll.restoreCalculatedDeduction}
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })()}

            {/* Advance Installments */}
            {(() => {
              const advLines = displayedComputed
                ? displayedComputed.advanceInstallments
                : selectedSlip.advanceInstallments;
              const carriedTotal = displayedComputed
                ? displayedComputed.carriedOverAdvanceAmount
                : selectedSlip.carriedOverAdvanceAmount;

              return (
                <div className="rounded-xl border border-stone-200 dark:border-stone-800 p-3 space-y-2 text-xs">
                  <h4 className="font-bold text-stone-800 dark:text-stone-200">
                    {t.payroll.advanceInstallmentsTitle}
                  </h4>

                  {advLines.length === 0 ? (
                    <p className="text-stone-500 dark:text-stone-400">
                      {t.payroll.noAdvanceInstallments}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {advLines.map((line) => (
                        <div
                          key={line.advanceId}
                          className="flex items-center justify-between gap-2 bg-stone-50 dark:bg-stone-800/60 rounded-lg px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-stone-800 dark:text-stone-200 truncate">
                              {line.note || t.nav.advances}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-stone-500">
                              {t.payroll.plannedInstallment}:{' '}
                              {formatCurrency(line.plannedAmount)}
                              {line.carriedOverAmount > 0
                                ? ` · ${t.payroll.carriedOverBadge}: ${formatCurrency(
                                    line.carriedOverAmount
                                  )}`
                                : ''}
                            </p>
                          </div>
                          <span
                            dir="ltr"
                            className="font-bold font-mono-tabular text-amber-700 dark:text-amber-400 shrink-0"
                          >
                            -{formatCurrency(line.deductedAmount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {carriedTotal > 0 && (
                    <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-amber-900 dark:text-amber-200 space-y-0.5">
                      <p className="font-bold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.payroll.carriedOverAlertTitle}</span>
                      </p>
                      <p>
                        {t.payroll.carriedOverAlertDesc}{' '}
                        <strong className="font-mono-tabular">
                          {formatCurrency(carriedTotal)}
                        </strong>
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Net Payable Box */}
            <div className="rounded-xl bg-[#3B2314] dark:bg-amber-700 text-white px-4 py-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs opacity-90">{t.payroll.netSalaryLabel}</p>
                <p className="text-[11px] opacity-75">{t.payroll.paymentMethodCash}</p>
              </div>
              <p dir="ltr" className="text-lg font-extrabold font-mono-tabular">
                {formatCurrency(
                  displayedComputed
                    ? displayedComputed.netSalary
                    : selectedSlip.netSalary
                )}
              </p>
            </div>

            {/* Metadata for Approved/Paid */}
            {selectedSlip.approvedByUsername && (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {t.payroll.approvedByLabel} @{selectedSlip.approvedByUsername}
              </p>
            )}
            {selectedSlip.paidAt && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                {t.payroll.paidOnLabel} {formatDateTime(selectedSlip.paidAt, language)} ·{' '}
                {t.payroll.paidByLabel} @{selectedSlip.paidByUsername}
              </p>
            )}

            {/* Action Buttons per Status */}
            {selectedSlip.status === 'draft' && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busySlipAction}
                  onClick={() => void handleSaveDraft()}
                  className="min-h-[46px] rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-semibold text-stone-800 dark:text-stone-200 disabled:opacity-60"
                >
                  {t.payroll.saveDraftButton}
                </button>
                <button
                  type="button"
                  disabled={busySlipAction}
                  onClick={() => void handleApproveSlip()}
                  className="min-h-[46px] flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.payroll.approveButton}</span>
                </button>
              </div>
            )}

            {selectedSlip.status === 'approved' && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={busySlipAction}
                  onClick={() => void handleUnapproveSlip()}
                  className="min-h-[46px] flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 dark:border-stone-700 text-sm font-semibold text-stone-800 dark:text-stone-200 disabled:opacity-60"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>{t.payroll.unapproveButton}</span>
                </button>
                <button
                  type="button"
                  disabled={busySlipAction}
                  onClick={() => void handlePayCash()}
                  className="min-h-[46px] flex items-center justify-center gap-1.5 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
                >
                  <Banknote className="w-4 h-4 shrink-0" />
                  <span>{t.payroll.payCashButton}</span>
                </button>
              </div>
            )}

            {selectedSlip.status === 'paid' && (
              <button
                type="button"
                disabled={busySlipAction}
                onClick={() => {
                  setCancelTarget(selectedSlip);
                  setCancelReason('');
                  setCancelError(null);
                }}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-sm font-semibold"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>{t.payroll.cancelPaymentButton}</span>
              </button>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Cancel Payment Reason Sheet */}
      <BottomSheet
        open={!!cancelTarget}
        title={t.payroll.cancelPaymentTitle}
        onClose={() => setCancelTarget(null)}
      >
        <form onSubmit={(e) => void handleConfirmCancelPayment(e)} className="space-y-4">
          <p className="text-xs text-stone-600 dark:text-stone-400">
            {t.payroll.cancelPaymentDesc}
          </p>
          {cancelError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {cancelError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.payroll.cancelPaymentReasonLabel}
            </label>
            <input
              type="text"
              required
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={t.payroll.cancelPaymentReasonPlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={busySlipAction}
              className="w-full min-h-[46px] rounded-xl bg-rose-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              {busySlipAction ? t.common.loading : t.common.confirm}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Printable RTL Payslip Modal */}
      <PayslipPrintModal
        open={!!printSlip}
        slip={printSlip}
        cafeName={cafe?.name || t.appName}
        onClose={() => setPrintSlip(null)}
      />
    </div>
  );
};
