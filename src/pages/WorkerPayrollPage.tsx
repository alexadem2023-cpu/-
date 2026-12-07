import {
  AlertTriangle,
  Banknote,
  FileText,
  HandCoins,
  Plus,
  Printer,
} from 'lucide-react';
import React, {useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {PayslipPrintModal} from '../components/PayslipPrintModal';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {submitAdvanceRequest} from '../services/advanceService';
import {AdvanceRequest, CashAdvance, PayrollSlip} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';

interface WorkerPayrollPageProps {
  slips: PayrollSlip[];
  advances: CashAdvance[];
  advanceRequests: AdvanceRequest[];
  loading: boolean;
}

export const WorkerPayrollPage: React.FC<WorkerPayrollPageProps> = ({
  slips,
  advances,
  advanceRequests,
  loading,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: workerUser, cafe} = useAuth();

  const [subTab, setSubTab] = useState<'payslips' | 'advances'>('payslips');
  const [printSlip, setPrintSlip] = useState<PayrollSlip | null>(null);

  // Request Advance Sheet
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqAmount, setReqAmount] = useState('');
  const [reqInstallments, setReqInstallments] = useState('3');
  const [reqReason, setReqReason] = useState('');
  const [reqError, setReqError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workerUser) return;
    setReqError(null);
    const amt = Number(reqAmount);
    const cnt = Number(reqInstallments);
    if (!Number.isFinite(amt) || amt <= 0 || !Number.isFinite(cnt) || cnt < 1) {
      setReqError(t.common.requiredField);
      return;
    }
    if (reqReason.trim().length < 2) {
      setReqError(t.common.requiredField);
      return;
    }

    setSubmitting(true);
    try {
      await submitAdvanceRequest(workerUser, {
        amount: amt,
        installmentsCount: cnt,
        reason: reqReason,
      });
      setRequestOpen(false);
      setReqAmount('');
      setReqReason('');
      showToast(t.advanceRequests.requestSentSuccess);
    } catch (err) {
      setReqError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {t.payroll.workerTabTitle}
        </h1>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
          {t.payroll.paymentMethodCash}
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200"
        >
          {feedback}
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800">
        <button
          type="button"
          onClick={() => setSubTab('payslips')}
          className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors ${
            subTab === 'payslips'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          <FileText className="w-4 h-4 shrink-0" />
          <span>{t.payroll.title}</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('advances')}
          className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-xs font-semibold transition-colors ${
            subTab === 'advances'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          <HandCoins className="w-4 h-4 shrink-0" />
          <span>{t.advances.workerMyAdvancesTitle}</span>
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : subTab === 'payslips' ? (
        slips.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-2">
            <Banknote className="w-8 h-8 text-stone-400 mx-auto" />
            <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
              {t.payroll.workerEmptyTitle}
            </p>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {t.payroll.workerEmptyDesc}
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {slips.map((slip) => (
              <article
                key={slip.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                        {slip.monthKey}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          slip.status === 'paid'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        · {t.payroll.statuses[slip.status]}
                      </span>
                    </div>
                    {slip.paidAt && (
                      <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
                        {t.payroll.paidOnLabel} {formatDateTime(slip.paidAt, language)}
                      </p>
                    )}
                  </div>

                  <div className="text-end">
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {t.payroll.netSalaryLabel}
                    </p>
                    <p className="text-lg font-extrabold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                      {formatCurrency(slip.netSalary)}
                    </p>
                  </div>
                </div>

                {/* Breakdown grid */}
                <div className="rounded-xl bg-stone-50 dark:bg-stone-800/50 p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-stone-600 dark:text-stone-400">
                      {t.payroll.baseSalaryLabel}
                    </span>
                    <span dir="ltr" className="font-mono-tabular font-semibold">
                      {formatCurrency(slip.baseSalary)}
                    </span>
                  </div>
                  {slip.totalBonuses > 0 && (
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                      <span>{t.payroll.bonusesTitle}</span>
                      <span dir="ltr" className="font-mono-tabular font-semibold">
                        +{formatCurrency(slip.totalBonuses)}
                      </span>
                    </div>
                  )}
                  {(slip.totalManualDeductions + slip.attendanceDeductionAmount) > 0 && (
                    <div className="flex justify-between text-rose-700 dark:text-rose-400">
                      <span>{t.payroll.deductionsTitle}</span>
                      <span dir="ltr" className="font-mono-tabular font-semibold">
                        -
                        {formatCurrency(
                          slip.totalManualDeductions + slip.attendanceDeductionAmount
                        )}
                      </span>
                    </div>
                  )}
                  {slip.totalAdvancesDeducted > 0 && (
                    <div className="flex justify-between text-amber-700 dark:text-amber-400">
                      <span>{t.payroll.advanceInstallmentsTitle}</span>
                      <span dir="ltr" className="font-mono-tabular font-semibold">
                        -{formatCurrency(slip.totalAdvancesDeducted)}
                      </span>
                    </div>
                  )}
                </div>

                {slip.carriedOverAdvanceAmount > 0 && (
                  <p className="text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t.payroll.carriedOverBadge}:{' '}
                      {formatCurrency(slip.carriedOverAdvanceAmount)}
                    </span>
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setPrintSlip(slip)}
                  className="w-full min-h-[42px] flex items-center justify-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>{t.payroll.printPayslipButton}</span>
                </button>
              </article>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-5">
          {/* Request Advance Action */}
          <button
            type="button"
            onClick={() => {
              setReqError(null);
              setRequestOpen(true);
            }}
            className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t.advanceRequests.requestButton}</span>
          </button>

          {/* My Active/Closed Advances */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-stone-800 dark:text-stone-200">
              {t.advances.workerMyAdvancesTitle}
            </h2>

            {advances.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 text-center text-xs text-stone-500 dark:text-stone-400">
                {t.advances.workerNoAdvances}
              </div>
            ) : (
              <div className="space-y-3">
                {advances.map((adv) => (
                  <article
                    key={adv.id}
                    className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                          {adv.advanceDate} ·{' '}
                          <span
                            className={
                              adv.status === 'active'
                                ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                : 'text-stone-500'
                            }
                          >
                            {t.advances.statuses[adv.status]}
                          </span>
                        </p>
                        <p className="text-sm font-bold font-mono-tabular text-stone-900 dark:text-stone-100 mt-0.5">
                          {t.advances.totalAmountLabel}: {formatCurrency(adv.totalAmount)}
                        </p>
                      </div>
                      <div className="text-end">
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          {t.advances.remainingBalanceLabel}
                        </p>
                        <p className="text-base font-extrabold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                          {formatCurrency(adv.remainingBalance)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-between gap-2 text-xs text-stone-600 dark:text-stone-400 font-mono-tabular pt-2 border-t border-stone-100 dark:border-stone-800">
                      <span>
                        {t.advances.installmentLabel}:{' '}
                        {formatCurrency(adv.installmentAmount)}
                      </span>
                      <span>
                        {t.advances.paidOfTotalInstallments}{' '}
                        {adv.paidInstallmentsCount}/{adv.installmentsCount}
                      </span>
                    </div>

                    {adv.deferredMonths.length > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 font-mono-tabular">
                        {t.advances.deferredMonthsLabel} {adv.deferredMonths.join(', ')}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* My Advance Requests History */}
          <section className="space-y-3">
            <h2 className="text-sm font-bold text-stone-800 dark:text-stone-200">
              {t.advanceRequests.myRequestsTitle}
            </h2>

            {advanceRequests.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 text-center text-xs text-stone-500 dark:text-stone-400">
                {t.advanceRequests.noMyRequests}
              </div>
            ) : (
              <div className="space-y-2.5">
                {advanceRequests.map((req) => {
                  const statusColor =
                    req.status === 'approved'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : req.status === 'rejected'
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-amber-700 dark:text-amber-400';
                  const statusLabel =
                    req.status === 'approved'
                      ? t.common.approved
                      : req.status === 'rejected'
                        ? t.common.rejected
                        : t.common.pending;

                  return (
                    <article
                      key={req.id}
                      className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                          {formatCurrency(req.amount)} ({req.installmentsCount}{' '}
                          {t.advanceRequests.installmentsSuffix})
                        </span>
                        <span className={`text-xs font-semibold ${statusColor}`}>
                          {statusLabel}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 dark:text-stone-400">
                        {req.reason}
                      </p>
                      {req.reviewNote && (
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          {t.advanceRequests.reviewNoteLabel}: {req.reviewNote}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Submit Advance Request Sheet */}
      <BottomSheet
        open={requestOpen}
        title={t.advanceRequests.requestTitle}
        onClose={() => setRequestOpen(false)}
      >
        <form onSubmit={(e) => void handleSubmitRequest(e)} className="space-y-4">
          {reqError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {reqError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.advanceRequests.amountLabel}
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                dir="ltr"
                value={reqAmount}
                onChange={(e) => setReqAmount(e.target.value)}
                placeholder="100.000"
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.advanceRequests.installmentsCountLabel}
              </label>
              <input
                type="number"
                min="1"
                max="36"
                required
                dir="ltr"
                value={reqInstallments}
                onChange={(e) => setReqInstallments(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advanceRequests.reasonLabel}
            </label>
            <input
              type="text"
              required
              value={reqReason}
              onChange={(e) => setReqReason(e.target.value)}
              placeholder={t.advanceRequests.reasonPlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setRequestOpen(false)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {submitting ? t.common.loading : t.advanceRequests.submitButton}
            </button>
          </div>
        </form>
      </BottomSheet>

      <PayslipPrintModal
        open={!!printSlip}
        slip={printSlip}
        cafeName={cafe?.name || t.appName}
        onClose={() => setPrintSlip(null)}
      />
    </div>
  );
};
