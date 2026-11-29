import {Download, Printer, X} from 'lucide-react';
import React from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {PayrollSlip} from '../types/models';
import {formatDateTime} from '../utils/formatters';
import {buildStandalonePayslipHtml} from '../utils/payroll';

interface PayslipPrintModalProps {
  open: boolean;
  slip: PayrollSlip | null;
  cafeName: string;
  onClose: () => void;
}

export const PayslipPrintModal: React.FC<PayslipPrintModalProps> = ({
  open,
  slip,
  cafeName,
  onClose,
}) => {
  const {t, language, formatCurrency} = useSettings();

  if (!open || !slip) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadHtml = () => {
    const html = buildStandalonePayslipHtml({
      slip,
      cafeName,
      language,
      currencyShort: t.currencyShort,
      labels: {
        printTitle: t.payroll.printTitle,
        periodLabel: t.payroll.periodLabel,
        workerInfoLabel: t.payroll.workerInfoLabel,
        statusLabel: t.workers.statusLabel,
        baseSalaryLabel: t.payroll.baseSalaryLabel,
        bonusesTitle: t.payroll.bonusesTitle,
        deductionsTitle: t.payroll.deductionsTitle,
        attendanceBreakdownTitle: t.payroll.attendanceBreakdownTitle,
        advanceInstallmentsTitle: t.payroll.advanceInstallmentsTitle,
        netSalaryLabel: t.payroll.netSalaryLabel,
        paymentMethodCash: t.payroll.paymentMethodCash,
        signatureWorker: t.payroll.signatureWorker,
        signatureAdmin: t.payroll.signatureAdmin,
      },
    });
    const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payslip-${slip.workerUsername}-${slip.monthKey}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-2xl rounded-2xl bg-white text-stone-900 shadow-2xl border border-stone-200 overflow-hidden my-auto">
        {/* Non-printing Toolbar */}
        <div className="no-print px-4 py-3 border-b border-stone-200 bg-stone-50 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handlePrint}
              className="min-h-[40px] px-4 inline-flex items-center gap-2 rounded-xl bg-[#3B2314] text-white text-xs font-semibold hover:opacity-95"
            >
              <Printer className="w-4 h-4 shrink-0" />
              <span>{t.payroll.printPayslipButton}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="min-h-[40px] px-3.5 inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white text-stone-800 text-xs font-semibold hover:bg-stone-100"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>{t.payroll.downloadHtmlButton}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-stone-600 hover:bg-stone-200/70"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable A4 Sheet */}
        <div
          id="printable-payslip"
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          className="p-6 sm:p-8 bg-white text-stone-900 space-y-5"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b-2 border-[#3B2314] pb-4">
            <div>
              <p className="text-lg font-extrabold text-[#3B2314]">{cafeName}</p>
              <h2 className="text-base font-bold text-stone-900 mt-0.5">
                {t.payroll.printTitle}
              </h2>
            </div>
            <div className="text-end text-xs text-stone-600 space-y-1">
              <p>
                <span className="font-semibold">{t.payroll.periodLabel}:</span>{' '}
                <span className="font-mono-tabular font-bold text-stone-900">
                  {slip.monthKey}
                </span>
              </p>
              <p>
                <span className="font-semibold">{t.workers.statusLabel}:</span>{' '}
                <span className="font-bold text-stone-900">
                  {t.payroll.statuses[slip.status]}
                </span>
              </p>
              <p className="text-[11px]">{t.payroll.paymentMethodCash}</p>
            </div>
          </div>

          {/* Worker Box */}
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-stone-500">{t.payroll.workerInfoLabel}:</span>{' '}
              <strong className="text-stone-900">{slip.workerFullName}</strong>{' '}
              <span className="font-mono-tabular text-stone-600">
                (@{slip.workerUsername})
              </span>
            </div>
            {slip.paidAt && (
              <div className="sm:text-end">
                <span className="text-stone-500">{t.payroll.paidOnLabel}</span>{' '}
                <span className="font-mono-tabular text-stone-900">
                  {formatDateTime(slip.paidAt, language)}
                </span>
              </div>
            )}
          </div>

          {/* Breakdown Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-stone-300 bg-stone-100 text-stone-700">
                  <th className="py-2 px-3 text-start font-bold">
                    {t.payroll.summarySectionTitle}
                  </th>
                  <th className="py-2 px-3 text-end font-bold">
                    {t.payroll.amountLabel}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                <tr>
                  <td className="py-2.5 px-3 font-semibold">
                    {t.payroll.baseSalaryLabel}
                  </td>
                  <td
                    dir="ltr"
                    className="py-2.5 px-3 text-end font-mono-tabular font-semibold"
                  >
                    {formatCurrency(slip.baseSalary)}
                  </td>
                </tr>

                {slip.bonuses.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 px-3 text-emerald-800">
                      {t.payroll.bonusesTitle}: {b.reason}{' '}
                      <span className="text-stone-500 font-mono-tabular">
                        ({b.dateKey})
                      </span>
                    </td>
                    <td
                      dir="ltr"
                      className="py-2 px-3 text-end font-mono-tabular font-semibold text-emerald-700"
                    >
                      +{formatCurrency(b.amount)}
                    </td>
                  </tr>
                ))}

                {slip.deductions.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2 px-3 text-rose-800">
                      {t.payroll.deductionsTitle}: {d.reason}{' '}
                      <span className="text-stone-500 font-mono-tabular">
                        ({d.dateKey})
                      </span>
                    </td>
                    <td
                      dir="ltr"
                      className="py-2 px-3 text-end font-mono-tabular font-semibold text-rose-700"
                    >
                      -{formatCurrency(d.amount)}
                    </td>
                  </tr>
                ))}

                {slip.attendanceDeductionAmount > 0 && (
                  <tr>
                    <td className="py-2 px-3 text-rose-800">
                      {t.payroll.attendanceBreakdownTitle} (
                      {slip.attendanceBreakdown.totalLateMinutes}{' '}
                      {t.attendance.minutesUnit} / {slip.attendanceBreakdown.absentDays}{' '}
                      {t.attendance.absencesLabel})
                    </td>
                    <td
                      dir="ltr"
                      className="py-2 px-3 text-end font-mono-tabular font-semibold text-rose-700"
                    >
                      -{formatCurrency(slip.attendanceDeductionAmount)}
                    </td>
                  </tr>
                )}

                {slip.advanceInstallments.map((adv) => (
                  <tr key={adv.advanceId}>
                    <td className="py-2 px-3 text-amber-900">
                      {t.payroll.advanceInstallmentsTitle}
                      {adv.note ? `: ${adv.note}` : ''}
                      {adv.carriedOverAmount > 0 && (
                        <span className="text-[11px] text-amber-700">
                          {' '}
                          ({t.payroll.carriedOverBadge}:{' '}
                          {formatCurrency(adv.carriedOverAmount)})
                        </span>
                      )}
                    </td>
                    <td
                      dir="ltr"
                      className="py-2 px-3 text-end font-mono-tabular font-semibold text-amber-800"
                    >
                      -{formatCurrency(adv.deductedAmount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Net Box */}
          <div className="rounded-xl bg-[#3B2314] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <span className="text-sm font-bold">{t.payroll.netSalaryLabel}</span>
            <span dir="ltr" className="text-lg font-extrabold font-mono-tabular">
              {formatCurrency(slip.netSalary)}
            </span>
          </div>

          {/* Signatures */}
          <div className="grid grid-cols-2 gap-8 pt-10 text-xs text-stone-600 text-center">
            <div className="border-t border-dashed border-stone-400 pt-2">
              {t.payroll.signatureWorker}
            </div>
            <div className="border-t border-dashed border-stone-400 pt-2">
              {t.payroll.signatureAdmin}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
