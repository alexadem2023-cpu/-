import {
  AlertCircle,
  AlertTriangle,
  Banknote,
  BarChart3,
  Clock,
  CreditCard,
  HandCoins,
  Package,
  Plus,
  ReceiptText,
  ShoppingBag,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {AdminTab} from '../components/AdminLayout';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {DashboardMonthMetrics} from '../hooks/useDailySummaries';
import {seedDemoData} from '../services/seedService';
import {
  AdvanceRequest,
  AttendanceRecord,
  CafeAttendanceSettings,
  CancelRequest,
  CashAdvance,
  CustomerAccount,
  InventoryItem,
  Order,
  PayrollSlip,
  Product,
  Shift,
  ShiftClosing,
  UserAccount,
  WorkerLiveStatus,
} from '../types/models';
import {
  computeWorkerLiveStatus,
  getCurrentMonthKey,
  getOpenHoursElapsed,
  isForgotCheckout,
} from '../utils/attendance';
import {mapAppError} from '../utils/authErrors';
import {getLocalizedName} from '../utils/formatters';
import {formatQty, getTodayDateKey, roundTND} from '../utils/units';

interface AdminDashboardPageProps {
  workers: UserAccount[];
  shifts: Shift[];
  inventoryItems: InventoryItem[];
  products: Product[];
  orders: Order[];
  cancelRequests: CancelRequest[];
  attendanceRecords?: AttendanceRecord[];
  cafeSettings?: CafeAttendanceSettings;
  payrollSlips?: PayrollSlip[];
  advances?: CashAdvance[];
  advanceRequests?: AdvanceRequest[];
  shiftClosings?: ShiftClosing[];
  customers?: CustomerAccount[];
  dashboardMetrics?: DashboardMonthMetrics;
  onRebuildSummaries?: () => Promise<void>;
  onNavigate: (tab: AdminTab) => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  workers,
  shifts,
  inventoryItems,
  products,
  orders,
  cancelRequests,
  attendanceRecords = [],
  cafeSettings,
  payrollSlips = [],
  advances = [],
  advanceRequests = [],
  shiftClosings = [],
  customers = [],
  dashboardMetrics,
  onRebuildSummaries,
  onNavigate,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user} = useAuth();
  const [seeding, setSeeding] = useState(false);
  const [seedSuccess, setSeedSuccess] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [rebuilding, setRebuilding] = useState(false);

  const todayKey = getTodayDateKey();

  const {todaySales, todayUnitsSold, topProductName} = useMemo(() => {
    const todayCompleted = orders.filter(
      (o) => o.dateKey === todayKey && o.status === 'completed'
    );
    let salesSum = 0;
    let unitsSum = 0;
    const countByProduct = new Map<
      string,
      {qty: number; nameAr: string; nameEn: string; nameFr: string}
    >();

    for (const order of todayCompleted) {
      salesSum = roundTND(salesSum + order.totalAmount);
      for (const item of order.items) {
        unitsSum += item.quantity;
        const existing = countByProduct.get(item.productId);
        if (existing) {
          existing.qty += item.quantity;
        } else {
          countByProduct.set(item.productId, {
            qty: item.quantity,
            nameAr: item.nameAr,
            nameEn: item.nameEn,
            nameFr: item.nameFr,
          });
        }
      }
    }

    let topEntry: {
      qty: number;
      nameAr: string;
      nameEn: string;
      nameFr: string;
    } | null = null;
    countByProduct.forEach((val) => {
      if (!topEntry || val.qty > topEntry.qty) {
        topEntry = val;
      }
    });

    return {
      todaySales: salesSum,
      todayUnitsSold: unitsSum,
      topProductName: topEntry ? getLocalizedName(topEntry, language) : '—',
    };
  }, [orders, todayKey, language]);

  const lowStockItems = useMemo(
    () => inventoryItems.filter((it) => it.currentQty <= it.minThreshold),
    [inventoryItems]
  );

  const pendingCancels = useMemo(
    () => cancelRequests.filter((r) => r.status === 'pending'),
    [cancelRequests]
  );

  const shiftMap = useMemo(() => {
    const map = new Map<string, Shift>();
    shifts.forEach((s) => map.set(s.id, s));
    return map;
  }, [shifts]);

  const liveWorkers = useMemo(() => {
    const now = new Date();
    const tol = cafeSettings?.lateToleranceMinutes ?? 10;
    return workers
      .filter((w) => w.role === 'worker' && w.status === 'active')
      .map((worker) => {
        const shift = shiftMap.get(worker.shiftId);
        const status: WorkerLiveStatus = computeWorkerLiveStatus(
          worker,
          shift,
          attendanceRecords,
          tol,
          now
        );
        return {worker, shift, status};
      });
  }, [workers, shiftMap, attendanceRecords, cafeSettings]);

  const forgotCheckoutRecords = useMemo(
    () => attendanceRecords.filter((r) => isForgotCheckout(r)),
    [attendanceRecords]
  );

  const activeWorkersCount = workers.filter((w) => w.status === 'active').length;

  const currentMonthKey = getCurrentMonthKey();
  const monthlyPayrollTotal = useMemo(
    () =>
      roundTND(
        payrollSlips
          .filter((s) => s.monthKey === currentMonthKey)
          .reduce((sum, s) => sum + s.netSalary, 0)
      ),
    [payrollSlips, currentMonthKey]
  );

  const outstandingAdvancesTotal = useMemo(
    () =>
      roundTND(
        advances
          .filter((a) => a.status === 'active')
          .reduce((sum, a) => sum + a.remainingBalance, 0)
      ),
    [advances]
  );

  const pendingAdvanceRequestsCount = useMemo(
    () => advanceRequests.filter((r) => r.status === 'pending').length,
    [advanceRequests]
  );

  const {totalCustomerDebts, indebtedCustomersCount} = useMemo(() => {
    let sum = 0;
    let count = 0;
    for (const c of customers) {
      if (c.currentDebt > 0.001) {
        sum = roundTND(sum + c.currentDebt);
        count += 1;
      }
    }
    return {totalCustomerDebts: sum, indebtedCustomersCount: count};
  }, [customers]);

  const closingThreshold = Math.max(
    0,
    Number(cafeSettings?.shiftClosingDiffThreshold ?? 5)
  );
  const flaggedShiftClosings = useMemo(
    () =>
      shiftClosings
        .filter((c) => Math.abs(c.difference) > closingThreshold)
        .slice(0, 4),
    [shiftClosings, closingThreshold]
  );

  const hasOfflineOrdersToday = useMemo(
    () => orders.some((o) => o.dateKey === todayKey && o.isOfflineOrder),
    [orders, todayKey]
  );

  const handleSeedDemo = async () => {
    if (!user) return;
    setSeeding(true);
    setSeedError(null);
    setSeedSuccess(false);
    try {
      await seedDemoData(user);
      setSeedSuccess(true);
    } catch (err) {
      setSeedError(mapAppError(err, t));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
            {t.dashboard.welcomePrefix} {user?.fullName}
          </h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {t.dashboard.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('pos')}
          className="min-h-[46px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span>{t.nav.salesPos}</span>
        </button>
      </div>

      {/* Primary KPIs: Today's Sales, Units Sold, Top Product, Active Staff */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.dashboard.todaySales}
          </p>
          <p className="mt-2 text-xl sm:text-2xl font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
            {formatCurrency(todaySales)}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.dashboard.todayCups}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
            {todayUnitsSold}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.dashboard.topProduct}
          </p>
          <p className="mt-2 text-base font-bold text-stone-900 dark:text-stone-100 truncate">
            {topProductName}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.dashboard.activeWorkers} / {t.dashboard.totalShifts}
          </p>
          <p className="mt-2 text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {activeWorkersCount} <span className="text-sm text-stone-400">/ {shifts.length}</span>
          </p>
        </div>
      </div>

      {/* Phase 5 Monthly Financial KPIs: Month Sales, Month Expenses, Approx Net Profit + MoM Comparison */}
      {dashboardMetrics && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 text-start hover:border-amber-600/50 transition-colors"
          >
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.monthSales} ({dashboardMetrics.currentMonthKey})
            </p>
            <p className="mt-1.5 text-xl font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
              {formatCurrency(dashboardMetrics.monthSales)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('expenses')}
            className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 text-start hover:border-amber-600/50 transition-colors"
          >
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.monthExpenses} ({dashboardMetrics.currentMonthKey})
            </p>
            <p className="mt-1.5 text-xl font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
              {formatCurrency(dashboardMetrics.monthExpenses)}
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 text-start hover:border-amber-600/50 transition-colors"
          >
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.approxNetProfit}
            </p>
            <p
              className={`mt-1.5 text-xl font-bold font-mono-tabular ${
                dashboardMetrics.monthNetProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatCurrency(dashboardMetrics.monthNetProfit)}
            </p>
          </button>

          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.vsLastMonth} ({dashboardMetrics.prevMonthKey})
            </p>
            {dashboardMetrics.salesChangePercent === null ? (
              <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
                {t.dashboard.noPrevMonthData}
              </p>
            ) : (
              <div className="mt-1.5 flex items-center gap-1.5">
                {dashboardMetrics.salesChangePercent >= 0 ? (
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                )}
                <span
                  dir="ltr"
                  className={`text-lg font-bold font-mono-tabular ${
                    dashboardMetrics.salesChangePercent >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {dashboardMetrics.salesChangePercent >= 0 ? '+' : ''}
                  {dashboardMetrics.salesChangePercent}%
                </span>
              </div>
            )}
            <p className="mt-0.5 text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
              {formatCurrency(dashboardMetrics.prevMonthSales)}
            </p>
          </div>
        </div>
      )}

      {/* Phase 4 Financial KPIs: Monthly Payroll Due, Outstanding Advances, Pending Advance Requests, Customer Debts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('payroll')}
          className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 text-start hover:border-amber-600/50 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.monthlyPayrollTotal} ({currentMonthKey})
            </p>
            <p className="mt-1.5 text-lg font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
              {formatCurrency(monthlyPayrollTotal)}
            </p>
          </div>
          <Wallet className="w-5 h-5 text-amber-700 dark:text-amber-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('advances')}
          className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 text-start hover:border-amber-600/50 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.outstandingAdvancesTotal}
            </p>
            <p className="mt-1.5 text-lg font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
              {formatCurrency(outstandingAdvancesTotal)}
            </p>
          </div>
          <Banknote className="w-5 h-5 text-amber-700 dark:text-amber-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('advanceRequests')}
          className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 text-start hover:border-amber-600/50 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.pendingAdvanceRequests}
            </p>
            <p
              className={`mt-1.5 text-lg font-bold font-mono-tabular ${
                pendingAdvanceRequestsCount > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-stone-900 dark:text-stone-100'
              }`}
            >
              {pendingAdvanceRequestsCount}
            </p>
          </div>
          <HandCoins className="w-5 h-5 text-amber-700 dark:text-amber-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('customers')}
          className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 text-start hover:border-amber-600/50 transition-colors flex items-center justify-between gap-3"
        >
          <div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.totalCustomerDebts}
            </p>
            <p
              className={`mt-1.5 text-lg font-bold font-mono-tabular ${
                totalCustomerDebts > 0
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-stone-900 dark:text-stone-100'
              }`}
            >
              {formatCurrency(totalCustomerDebts)}
            </p>
            {indebtedCustomersCount > 0 && (
              <p className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
                {indebtedCustomersCount} {t.dashboard.indebtedCustomersCount}
              </p>
            )}
          </div>
          <CreditCard className="w-5 h-5 text-amber-700 dark:text-amber-500 shrink-0" />
        </button>
      </div>

      {/* Forgotten Check-Out (>14h) Alert */}
      {forgotCheckoutRecords.length > 0 && (
        <section className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.attendance.forgotCheckoutAlertTitle}</span>
            </div>
            <p className="text-xs text-rose-700 dark:text-rose-400">
              {forgotCheckoutRecords
                .map((r) => `${r.workerFullName} (${getOpenHoursElapsed(r)}h)`)
                .join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="min-h-[40px] px-4 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 whitespace-nowrap"
          >
            {t.attendance.closeNowAction}
          </button>
        </section>
      )}

      {/* Shift Closing Discrepancy Alert */}
      {flaggedShiftClosings.length > 0 && (
        <section className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-bold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.dashboard.shiftClosingDiffAlertTitle}</span>
            </div>
            <p className="text-xs text-amber-800 dark:text-amber-300 font-mono-tabular">
              {flaggedShiftClosings
                .map(
                  (c) =>
                    `${c.dateKey} (${c.shiftName || c.workerFullName}: ${c.difference > 0 ? '+' : ''}${formatCurrency(c.difference)})`
                )
                .join(' · ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shiftClosings')}
            className="min-h-[40px] px-4 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-xs font-semibold hover:opacity-95 whitespace-nowrap"
          >
            {t.nav.shiftClosings}
          </button>
        </section>
      )}

      {/* Offline Orders DailySummary Rebuild Hint */}
      {hasOfflineOrdersToday && (
        <section className="rounded-2xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-medium text-stone-700 dark:text-stone-300">
            {t.dashboard.offlineOrdersRebuildHint}
          </p>
          <button
            type="button"
            disabled={rebuilding}
            onClick={() => {
              if (onRebuildSummaries) {
                setRebuilding(true);
                setSeedError(null);
                void onRebuildSummaries()
                  .catch((err) => setSeedError(mapAppError(err, t)))
                  .finally(() => setRebuilding(false));
              } else {
                onNavigate('settings');
              }
            }}
            className="min-h-[40px] px-4 rounded-xl border border-[#3B2314] dark:border-amber-600 text-xs font-bold text-[#3B2314] dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30 disabled:opacity-60 whitespace-nowrap"
          >
            {rebuilding ? t.settings.rebuildingSummaries : t.dashboard.rebuildNowAction}
          </button>
        </section>
      )}

      {/* Live Attendance Status Strip */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
            <UserCheck className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            <span>{t.attendance.liveWorkersStatusTitle}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
          >
            {t.nav.attendance}
          </button>
        </div>

        {liveWorkers.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {liveWorkers.map(({worker, status}) => (
              <div
                key={worker.uid}
                className="rounded-xl border border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 px-3 py-2 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                  {worker.fullName}
                </span>
                <span className="font-bold whitespace-nowrap">
                  {t.attendance.statuses[status]}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Operational Alerts Grid: Low Stock + Pending Cancel Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Low Stock Alerts */}
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
              <AlertTriangle
                className={`w-4 h-4 ${
                  lowStockItems.length > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
              <span>{t.dashboard.lowStockAlertsTitle}</span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
            >
              {t.nav.inventory}
            </button>
          </div>

          {lowStockItems.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.noLowStockAlerts}
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {lowStockItems.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                    {item.name}
                  </span>
                  <span
                    dir="ltr"
                    className={`font-bold font-mono-tabular shrink-0 ${
                      item.currentQty < 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {formatQty(item.currentQty, item.unit)} / {formatQty(item.minThreshold, item.unit)} {item.unit}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Pending Cancel Requests */}
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
              <AlertCircle
                className={`w-4 h-4 ${
                  pendingCancels.length > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-stone-400'
                }`}
              />
              <span>{t.dashboard.pendingCancelAlertsTitle}</span>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('cancellations')}
              className="text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
            >
              {t.dashboard.reviewNow}
            </button>
          </div>

          {pendingCancels.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.dashboard.noPendingCancels}
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {pendingCancels.slice(0, 4).map((req) => (
                <div
                  key={req.id}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-800 dark:text-stone-200">
                      {t.orders.orderNumberPrefix}
                      {req.orderNumber} · @{req.requestedByUsername}
                    </p>
                    <p className="text-stone-500 dark:text-stone-400 truncate">
                      {req.reason}
                    </p>
                  </div>
                  <span className="font-mono-tabular font-bold text-stone-900 dark:text-stone-100 shrink-0">
                    {formatCurrency(req.orderTotal)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Optional 1-Click Demo Seed Button (visible when catalog/inventory is empty or for quick setup) */}
      {(products.length === 0 || inventoryItems.length === 0 || seedSuccess) && (
        <section className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/20 p-4 space-y-3">
          {seedSuccess && (
            <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              {t.dashboard.seedDemoDone}
            </p>
          )}
          {seedError && (
            <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">
              {seedError}
            </p>
          )}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-stone-900 dark:text-stone-100">
              <Sparkles className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>{t.dashboard.seedDemoButton}</span>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedDemo()}
              className="min-h-[44px] px-4 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-xs font-semibold hover:opacity-95 transition-opacity disabled:opacity-60 whitespace-nowrap"
            >
              {seeding ? t.dashboard.seedDemoLoading : t.dashboard.seedDemoButton}
            </button>
          </div>
        </section>
      )}

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-stone-700 dark:text-stone-300">
          {t.dashboard.quickActions}
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('products')}
            className="min-h-[56px] flex items-center justify-between rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-start hover:border-amber-700/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Tag className="w-4 h-4 text-[#3B2314] dark:text-amber-500 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">{t.nav.products}</span>
            </div>
            <Plus className="w-4 h-4 text-stone-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('inventory')}
            className="min-h-[56px] flex items-center justify-between rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-start hover:border-amber-700/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Package className="w-4 h-4 text-[#3B2314] dark:text-amber-500 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">{t.nav.inventory}</span>
            </div>
            <Plus className="w-4 h-4 text-stone-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('workers')}
            className="min-h-[56px] flex items-center justify-between rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-start hover:border-amber-700/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Users className="w-4 h-4 text-[#3B2314] dark:text-amber-500 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">{t.dashboard.addWorkerAction}</span>
            </div>
            <Plus className="w-4 h-4 text-stone-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('shifts')}
            className="min-h-[56px] flex items-center justify-between rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-start hover:border-amber-700/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Clock className="w-4 h-4 text-[#3B2314] dark:text-amber-500 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">{t.dashboard.addShiftAction}</span>
            </div>
            <Plus className="w-4 h-4 text-stone-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('expenses')}
            className="min-h-[56px] flex items-center justify-between rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-start hover:border-amber-700/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ReceiptText className="w-4 h-4 text-[#3B2314] dark:text-amber-500 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">{t.dashboard.quickExpensesAction}</span>
            </div>
            <Plus className="w-4 h-4 text-stone-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('customers')}
            className="min-h-[56px] flex items-center justify-between rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-start hover:border-amber-700/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CreditCard className="w-4 h-4 text-[#3B2314] dark:text-amber-500 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">{t.dashboard.quickCustomersAction}</span>
            </div>
            <Plus className="w-4 h-4 text-stone-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="min-h-[56px] flex items-center justify-between rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 px-4 py-3 text-start hover:border-amber-700/50 transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <BarChart3 className="w-4 h-4 text-[#3B2314] dark:text-amber-500 shrink-0" />
              <span className="text-xs sm:text-sm font-semibold truncate">{t.dashboard.quickReportsAction}</span>
            </div>
            <Plus className="w-4 h-4 text-stone-400 shrink-0" />
          </button>
        </div>
      </section>

      {/* Cafe Currency & Payment Policy */}
      <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
          <span className="text-stone-500 dark:text-stone-400">{t.dashboard.currencyLabel}:</span>
          <span className="font-semibold text-stone-900 dark:text-stone-100">{t.currencyFull}</span>
          <span aria-hidden="true" className="text-stone-400">·</span>
          <span className="text-stone-500 dark:text-stone-400">
            {t.dashboard.paymentMethodLabel}:
          </span>
          <span className="font-semibold text-stone-900 dark:text-stone-100">
            {t.pos.payCashOption} / {t.pos.payCreditOption}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('attendance')}
          className="text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
        >
          {t.dashboard.upcomingInventoryTitle}
        </button>
      </div>
    </div>
  );
};
