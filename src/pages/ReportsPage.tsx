import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Printer,
  RefreshCw,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {fetchAttendanceByMonth} from '../services/attendanceService';
import {
  fetchDailySummariesByRange,
  rebuildDailySummaries,
} from '../services/dailySummaryService';
import {fetchExpensesByRange} from '../services/expenseService';
import {fetchStockMovementsByRange} from '../services/inventoryService';
import {fetchOrdersForReportRange} from '../services/orderService';
import {fetchPaidPayrollForMonths} from '../services/payrollService';
import {
  AttendanceRecord,
  CafeAttendanceSettings,
  DailySummary,
  Expense,
  InventoryItem,
  Order,
  PayrollSlip,
  Product,
  ProductCategory,
  Shift,
  StockMovement,
  UserAccount,
} from '../types/models';
import {
  computeMonthlySummaries,
  formatWorkedMinutes,
  getCurrentMonthKey,
  getMonthDateRange,
  getMonthKeyFromDateKey,
  getMonthKeysInRange,
  getWeekDateRange,
} from '../utils/attendance';
import {
  buildCsvContent,
  buildReportData,
  downloadCsvFile,
  downloadHtmlReportFile,
} from '../utils/reports';
import {mapAppError} from '../utils/authErrors';
import {formatQty, getTodayDateKey} from '../utils/units';

interface ReportsPageProps {
  products: Product[];
  categories: ProductCategory[];
  inventoryItems: InventoryItem[];
  workers: UserAccount[];
  shifts: Shift[];
  cafeSettings: CafeAttendanceSettings;
}

type RangePreset = 'today' | 'week' | 'month' | 'custom';

export const ReportsPage: React.FC<ReportsPageProps> = ({
  products,
  categories,
  inventoryItems,
  workers,
  shifts,
  cafeSettings,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user, cafe} = useAuth();
  const cafeId = user?.cafeId || '';

  const todayKey = getTodayDateKey();
  const [preset, setPreset] = useState<RangePreset>('month');
  const [fromDate, setFromDate] = useState(() => getMonthDateRange(getCurrentMonthKey()).startDateKey);
  const [toDate, setToDate] = useState(() => getMonthDateRange(getCurrentMonthKey()).endDateKey);
  const [workerFilter, setWorkerFilter] = useState<string>('all');
  const [shiftFilter, setShiftFilter] = useState<string>('all');
  const [attendanceMonth, setAttendanceMonth] = useState<string>(getCurrentMonthKey());

  const [orders, setOrders] = useState<Order[]>([]);
  const [dailySummaries, setDailySummaries] = useState<DailySummary[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [paidPayroll, setPaidPayroll] = useState<PayrollSlip[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [rebuilding, setRebuilding] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const workerAccounts = useMemo(
    () => workers.filter((w) => w.role === 'worker'),
    [workers]
  );

  const applyPreset = (next: RangePreset) => {
    setPreset(next);
    if (next === 'today') {
      setFromDate(todayKey);
      setToDate(todayKey);
      setAttendanceMonth(getMonthKeyFromDateKey(todayKey));
    } else if (next === 'week') {
      const w = getWeekDateRange();
      setFromDate(w.startDateKey);
      setToDate(w.endDateKey);
      setAttendanceMonth(getMonthKeyFromDateKey(w.endDateKey));
    } else if (next === 'month') {
      const m = getMonthDateRange(getCurrentMonthKey());
      setFromDate(m.startDateKey);
      setToDate(m.endDateKey);
      setAttendanceMonth(getCurrentMonthKey());
    }
  };

  const loadReportBundle = useCallback(async () => {
    if (!cafeId) {
      setLoading(false);
      return;
    }
    const start = fromDate <= toDate ? fromDate : toDate;
    const end = fromDate <= toDate ? toDate : fromDate;
    const monthKeys = getMonthKeysInRange(start, end);

    setLoading(true);
    setErrorMsg(null);
    try {
      const [ords, sums, exps, mvs, paidSlips, attRecs] = await Promise.all([
        fetchOrdersForReportRange({
          cafeId,
          startDateKey: start,
          endDateKey: end,
          workerUid: workerFilter,
          shiftId: shiftFilter,
        }),
        fetchDailySummariesByRange(cafeId, start, end),
        fetchExpensesByRange(cafeId, start, end),
        fetchStockMovementsByRange(cafeId, start, end),
        fetchPaidPayrollForMonths(cafeId, monthKeys),
        fetchAttendanceByMonth(cafeId, attendanceMonth),
      ]);

      setOrders(ords);
      setDailySummaries(sums);
      setExpenses(exps);
      setMovements(mvs);
      setPaidPayroll(paidSlips);
      setAttendanceRecords(attRecs);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoading(false);
    }
  }, [cafeId, fromDate, toDate, workerFilter, shiftFilter, attendanceMonth, t]);

  useEffect(() => {
    void loadReportBundle();
  }, [loadReportBundle]);

  const handleRebuildSummaries = async () => {
    if (!user || user.role !== 'admin' || rebuilding) return;
    setRebuilding(true);
    setErrorMsg(null);
    try {
      await rebuildDailySummaries(user);
      await loadReportBundle();
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setRebuilding(false);
    }
  };

  const report = useMemo(
    () =>
      buildReportData({
        orders,
        dailySummaries,
        useDailySummariesForTotals: workerFilter === 'all' && shiftFilter === 'all',
        products,
        categories,
        inventoryItems,
        stockMovements: movements,
        expenses,
        paidPayrollSlips: paidPayroll,
        language,
        uncategorizedLabel: t.reports.uncategorizedLabel,
      }),
    [
      orders,
      dailySummaries,
      workerFilter,
      shiftFilter,
      products,
      categories,
      inventoryItems,
      movements,
      expenses,
      paidPayroll,
      language,
      t.reports.uncategorizedLabel,
    ]
  );

  const attendanceSummaries = useMemo(
    () =>
      computeMonthlySummaries(
        workerAccounts,
        attendanceRecords,
        attendanceMonth,
        new Date(),
        shifts,
        cafeSettings
      ),
    [workerAccounts, attendanceRecords, attendanceMonth, shifts, cafeSettings]
  );

  const maxProductRev = Math.max(1, ...report.byProduct.map((r) => r.revenue));
  const maxCategoryRev = Math.max(1, ...report.byCategory.map((r) => r.revenue));
  const maxWorkerRev = Math.max(1, ...report.byWorker.map((r) => r.revenue));
  const maxHourRev = Math.max(1, ...report.byHour.map((r) => r.revenue));
  const maxExpCatAmt = Math.max(1, ...report.expensesByCategory.map((r) => r.amount));

  const handleExportCsv = () => {
    const headers = ['Section', 'Item', 'Metric A', 'Amount (TND)'];
    const rows: (string | number)[][] = [
      ['KPI', t.reports.salesRevenueLabel, report.completedOrdersCount, report.totalSales.toFixed(3)],
      ['KPI', t.reports.cogsLabel, report.totalItemsSold, report.totalCogs.toFixed(3)],
      ['KPI', t.reports.expensesTotalLabel, expenses.length, report.totalExpenses.toFixed(3)],
      ['KPI', t.reports.paidPayrollLabel, paidPayroll.length, report.paidPayrollTotal.toFixed(3)],
      ['KPI', t.reports.netProfitLabel, '', report.netProfit.toFixed(3)],
      ['KPI', t.reports.cancelledOrdersLabel, report.cancelledOrdersCount, report.cancelledAmount.toFixed(3)],
      ['KPI', t.reports.inventoryValuationLabel, inventoryItems.length, report.inventoryValuation.toFixed(3)],
      ...report.byProduct.map((p) => ['Product', p.name, p.quantity, p.revenue.toFixed(3)]),
      ...report.byCategory.map((c) => ['Category', c.name, c.quantity, c.revenue.toFixed(3)]),
      ...report.byWorker.map((w) => ['Worker', `@${w.workerUsername}`, w.ordersCount, w.revenue.toFixed(3)]),
      ...report.expensesByCategory.map((e) => ['Expense', e.name, e.count, e.amount.toFixed(3)]),
      ...report.consumptionRows.map((m) => ['Consumption', `${m.itemName} (${m.unit})`, m.quantity, m.estimatedCost.toFixed(3)]),
      ...report.wasteRows.map((m) => ['Waste', `${m.itemName} (${m.unit})`, m.quantity, m.estimatedCost.toFixed(3)]),
    ];
    const csv = buildCsvContent(headers, rows);
    downloadCsvFile(`cafe-report_${fromDate}_${toDate}.csv`, csv);
  };

  const handleDownloadHtml = () => {
    const el = document.getElementById('printable-report');
    if (!el) return;
    const dir = language === 'ar' ? 'rtl' : 'ltr';
    const html = `<!doctype html><html lang="${language}" dir="${dir}"><head><meta charset="utf-8"><title>${t.reports.printTitle}</title><style>body{font-family:system-ui,sans-serif;padding:24px;color:#1c1917}h1,h2,h3{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #d6d3d1;padding:6px 8px;text-align:start;font-size:13px}.no-print{display:none}</style></head><body>${el.innerHTML}</body></html>`;
    downloadHtmlReportFile(`cafe-report_${fromDate}_${toDate}.html`, html);
  };

  return (
    <div className="space-y-5">
      {/* Page Header & Actions */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
            {t.reports.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.reports.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading}
            className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 shrink-0" />
            <span>{t.common.exportCsv}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={loading}
            className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-xs font-semibold hover:opacity-95 disabled:opacity-50"
          >
            <Printer className="w-4 h-4 shrink-0" />
            <span>{t.common.printPdf}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            disabled={loading}
            className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-50"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{t.common.downloadHtml}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="no-print rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Filters Card */}
      <section className="no-print rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800">
            {(['today', 'week', 'month', 'custom'] as const).map((key) => {
              const label =
                key === 'today'
                  ? t.reports.presetToday
                  : key === 'week'
                  ? t.reports.presetWeek
                  : key === 'month'
                  ? t.reports.presetMonth
                  : t.reports.presetCustom;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyPreset(key)}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold transition-colors ${
                    preset === key
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                      : 'text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={rebuilding || loading}
              onClick={() => void handleRebuildSummaries()}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${rebuilding ? 'animate-spin' : ''}`} />
              <span>
                {rebuilding ? t.settings.rebuildingSummaries : t.dashboard.rebuildNowAction}
              </span>
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => void loadReportBundle()}
              className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{t.reports.refreshButton}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
              {t.reports.fromDateLabel}
            </label>
            <input
              type="date"
              dir="ltr"
              value={fromDate}
              onChange={(e) => {
                setPreset('custom');
                setFromDate(e.target.value);
              }}
              className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs font-mono-tabular"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
              {t.reports.toDateLabel}
            </label>
            <input
              type="date"
              dir="ltr"
              value={toDate}
              onChange={(e) => {
                setPreset('custom');
                setToDate(e.target.value);
              }}
              className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs font-mono-tabular"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
              {t.reports.workerFilterLabel}
            </label>
            <select
              value={workerFilter}
              onChange={(e) => setWorkerFilter(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs"
            >
              <option value="all">{t.common.all}</option>
              {workerAccounts.map((w) => (
                <option key={w.uid} value={w.uid}>
                  {w.fullName}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
              {t.reports.shiftFilterLabel}
            </label>
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs"
            >
              <option value="all">{t.common.all}</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <div className="py-14 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : (
        <div id="printable-report" className="space-y-5">
          {/* Print Header */}
          <div className="hidden print:block border-b border-stone-300 pb-3 mb-4">
            <h1 className="text-xl font-bold">{cafe?.name || t.appName} — {t.reports.printTitle}</h1>
            <p className="text-xs text-stone-600 font-mono-tabular">
              {t.reports.periodLabel} {fromDate} → {toDate}
            </p>
          </div>

          {/* 1. Net Profit Breakdown */}
          <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                {t.reports.netProfitSectionTitle}
              </h2>
              <span className="text-xs text-stone-500 dark:text-stone-400">
                {t.reports.formulaHint}
              </span>
            </div>

            <div className="divide-y divide-stone-100 dark:divide-stone-800 text-sm">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-stone-700 dark:text-stone-300">{t.reports.salesRevenueLabel}</span>
                <span className="font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
                  +{formatCurrency(report.totalSales)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-stone-700 dark:text-stone-300">{t.reports.cogsLabel}</span>
                <span className="font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
                  −{formatCurrency(report.totalCogs)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2 bg-stone-50/70 dark:bg-stone-800/30 px-2 rounded-lg">
                <span className="font-semibold text-stone-800 dark:text-stone-200">{t.reports.grossProfitLabel}</span>
                <span className="font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                  {formatCurrency(report.grossProfit)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-stone-700 dark:text-stone-300">{t.reports.expensesTotalLabel}</span>
                <span className="font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
                  −{formatCurrency(report.totalExpenses)}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <span className="text-stone-700 dark:text-stone-300">{t.reports.paidPayrollLabel}</span>
                <span className="font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
                  −{formatCurrency(report.paidPayrollTotal)}
                </span>
              </div>
              <div className="pt-3 flex items-center justify-between gap-2">
                <span className="text-base font-bold text-stone-900 dark:text-stone-100">
                  {t.reports.netProfitLabel}
                </span>
                <span
                  className={`text-xl font-bold font-mono-tabular ${
                    report.netProfit >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {formatCurrency(report.netProfit)}
                </span>
              </div>
            </div>
          </section>

          {/* 2. Sales & Cancelled KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">{t.reports.completedOrdersLabel}</p>
              <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                {report.completedOrdersCount}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">{t.reports.unitsSoldLabel}</p>
              <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                {report.totalItemsSold}
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">{t.reports.avgOrderValueLabel}</p>
              <p className="mt-1.5 text-xl font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                {formatCurrency(report.averageOrderValue)}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-stone-900 p-4">
              <p className="text-xs text-rose-700 dark:text-rose-400">{t.reports.cancelledOrdersLabel}</p>
              <p className="mt-1.5 text-lg font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
                {report.cancelledOrdersCount} · {formatCurrency(report.cancelledAmount)}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                {t.reports.cancelledExcludedNote}
              </p>
            </div>
          </div>

          {/* 3. Sales Breakdowns: Products & Categories */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {t.reports.salesByProductTitle}
              </h3>
              {report.byProduct.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
              ) : (
                <div className="space-y-2.5">
                  {report.byProduct.slice(0, 12).map((row) => (
                    <div key={row.productId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                          {row.name} <span className="text-stone-400 font-mono-tabular">({row.quantity})</span>
                        </span>
                        <span className="font-mono-tabular font-bold text-[#3B2314] dark:text-amber-400 shrink-0">
                          {formatCurrency(row.revenue)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#3B2314] dark:bg-amber-600"
                          style={{width: `${Math.max(4, (row.revenue / maxProductRev) * 100)}%`}}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {t.reports.salesByCategoryTitle}
              </h3>
              {report.byCategory.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
              ) : (
                <div className="space-y-2.5">
                  {report.byCategory.map((row) => (
                    <div key={row.categoryId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                          {row.name} <span className="text-stone-400 font-mono-tabular">({row.quantity})</span>
                        </span>
                        <span className="font-mono-tabular font-bold text-[#3B2314] dark:text-amber-400 shrink-0">
                          {formatCurrency(row.revenue)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-600 dark:bg-amber-500"
                          style={{width: `${Math.max(4, (row.revenue / maxCategoryRev) * 100)}%`}}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 4. Workers, Peak Hours & Expenses by Category */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {t.reports.salesByWorkerTitle}
              </h3>
              {report.byWorker.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
              ) : (
                <div className="space-y-2.5">
                  {report.byWorker.map((row) => (
                    <div key={row.workerUid} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold font-mono-tabular text-stone-800 dark:text-stone-200 truncate">
                          @{row.workerUsername} ({row.ordersCount})
                        </span>
                        <span className="font-mono-tabular font-bold text-stone-900 dark:text-stone-100">
                          {formatCurrency(row.revenue)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                          style={{width: `${Math.max(4, (row.revenue / maxWorkerRev) * 100)}%`}}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {t.reports.peakHoursTitle}
              </h3>
              {report.byHour.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
              ) : (
                <div className="space-y-2.5">
                  {report.byHour.slice(0, 8).map((row) => (
                    <div key={row.hour} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2 font-mono-tabular">
                        <span className="font-semibold text-stone-800 dark:text-stone-200">
                          {row.label} ({row.ordersCount} {t.reports.ordersCountSuffix})
                        </span>
                        <span className="font-bold text-stone-900 dark:text-stone-100">
                          {formatCurrency(row.revenue)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-700 dark:bg-amber-500"
                          style={{width: `${Math.max(4, (row.revenue / maxHourRev) * 100)}%`}}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                {t.reports.expensesByCategoryTitle}
              </h3>
              {report.expensesByCategory.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
              ) : (
                <div className="space-y-2.5">
                  {report.expensesByCategory.map((row) => (
                    <div key={row.categoryId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                          {row.name} <span className="text-stone-400 font-mono-tabular">({row.count})</span>
                        </span>
                        <span className="font-mono-tabular font-bold text-rose-700 dark:text-rose-400 shrink-0">
                          {formatCurrency(row.amount)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-rose-600 dark:bg-rose-500"
                          style={{width: `${Math.max(4, (row.amount / maxExpCatAmt) * 100)}%`}}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* 5. Inventory Report */}
          <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                {t.reports.inventoryReportTitle}
              </h2>
              <div className="text-xs">
                <span className="text-stone-500 dark:text-stone-400">{t.reports.inventoryValuationLabel}: </span>
                <strong className="font-mono-tabular text-[#3B2314] dark:text-amber-400">
                  {formatCurrency(report.inventoryValuation)}
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Consumption */}
              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/50 p-3 space-y-2">
                <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200">
                  {t.reports.consumptionTitle}
                </h4>
                {report.consumptionRows.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
                ) : (
                  <div className="divide-y divide-stone-200/60 dark:divide-stone-700/60 text-xs">
                    {report.consumptionRows.slice(0, 10).map((row) => (
                      <div key={row.itemId} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="truncate text-stone-700 dark:text-stone-300">{row.itemName}</span>
                        <span dir="ltr" className="font-mono-tabular font-semibold shrink-0">
                          {formatQty(row.quantity, row.unit as InventoryItem['unit'])} {row.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Waste */}
              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/50 p-3 space-y-2">
                <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200">
                  {t.reports.wasteTitle}
                </h4>
                {report.wasteRows.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
                ) : (
                  <div className="divide-y divide-stone-200/60 dark:divide-stone-700/60 text-xs">
                    {report.wasteRows.map((row) => (
                      <div key={row.itemId} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="truncate text-stone-700 dark:text-stone-300">{row.itemName}</span>
                        <span dir="ltr" className="font-mono-tabular font-semibold text-rose-700 dark:text-rose-400 shrink-0">
                          {formatQty(row.quantity, row.unit as InventoryItem['unit'])} {row.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Low & Negative */}
              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/50 p-3 space-y-2">
                <h4 className="text-xs font-bold text-stone-800 dark:text-stone-200 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>{t.reports.lowAndNegativeTitle}</span>
                </h4>
                {report.negativeStockItems.length === 0 && report.lowStockItems.length === 0 ? (
                  <p className="text-xs text-stone-500 dark:text-stone-400">{t.dashboard.noLowStockAlerts}</p>
                ) : (
                  <div className="divide-y divide-stone-200/60 dark:divide-stone-700/60 text-xs">
                    {[...report.negativeStockItems, ...report.lowStockItems].map((it) => (
                      <div key={it.id} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="truncate text-stone-700 dark:text-stone-300">{it.name}</span>
                        <span
                          dir="ltr"
                          className={`font-mono-tabular font-bold shrink-0 ${
                            it.currentQty < 0
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {formatQty(it.currentQty, it.unit)} / {formatQty(it.minThreshold, it.unit)} {it.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 6. Monthly Attendance Summary */}
          <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                {t.reports.attendanceReportTitle}
              </h2>
              <div className="no-print flex items-center gap-2">
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {t.reports.attendanceMonthLabel}
                </span>
                <input
                  type="month"
                  dir="ltr"
                  value={attendanceMonth}
                  onChange={(e) => setAttendanceMonth(e.target.value)}
                  className="min-h-[38px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs font-mono-tabular"
                />
              </div>
            </div>

            {attendanceSummaries.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 dark:border-stone-800 text-stone-500 dark:text-stone-400">
                      <th className="py-2 text-start font-semibold">{t.workers.fullNameLabel}</th>
                      <th className="py-2 text-center font-semibold">{t.attendance.daysPresentLabel}</th>
                      <th className="py-2 text-center font-semibold">{t.attendance.totalHoursLabel}</th>
                      <th className="py-2 text-center font-semibold">{t.attendance.totalLateLabel}</th>
                      <th className="py-2 text-center font-semibold">{t.attendance.absencesLabel}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                    {attendanceSummaries.map((row) => (
                      <tr key={row.worker.uid}>
                        <td className="py-2.5 font-semibold text-stone-900 dark:text-stone-100">
                          {row.worker.fullName}
                        </td>
                        <td className="py-2.5 text-center font-mono-tabular">{row.daysPresent}</td>
                        <td className="py-2.5 text-center font-mono-tabular">
                          {formatWorkedMinutes(
                            row.totalWorkedMinutes,
                            t.attendance.hoursShort,
                            t.attendance.minutesShort
                          )}
                        </td>
                        <td className="py-2.5 text-center font-mono-tabular text-rose-700 dark:text-rose-400">
                          {row.totalLateMinutes} {t.attendance.minutesUnit}
                        </td>
                        <td className="py-2.5 text-center font-mono-tabular text-amber-700 dark:text-amber-400">
                          {row.absences}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};
