import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Coffee,
  CreditCard,
  Fingerprint,
  Home,
  Moon,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  Sun,
  Wallet,
  Wifi,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {NotificationsBell} from '../components/NotificationsBell';
import {SettingsPanel} from '../components/SettingsPanel';
import {WorkerInventorySheet} from '../components/WorkerInventorySheet';
import {WorkerShiftClosingModal} from '../components/WorkerShiftClosingModal';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {useAdvances} from '../hooks/useAdvances';
import {useCafeSettings} from '../hooks/useCafeSettings';
import {useWorkerCancelRequests} from '../hooks/useCancelRequests';
import {useCustomers, useCustomerTransactions} from '../hooks/useCustomers';
import {useInventory} from '../hooks/useInventory';
import {useNotifications} from '../hooks/useNotifications';
import {useWorkerShiftOrdersToday} from '../hooks/useOrders';
import {usePayroll} from '../hooks/usePayroll';
import {useCategories, useProducts} from '../hooks/useProducts';
import {useWorkerTodayShiftClosing} from '../hooks/useShiftClosings';
import {useWorkerAssignedShift} from '../hooks/useShifts';
import {useWifiStatus} from '../hooks/useWifiStatus';
import {NotificationTargetTab} from '../types/models';
import {roundTND} from '../utils/units';
import {CustomersDebtPage} from './CustomersDebtPage';
import {WorkerAttendancePage} from './WorkerAttendancePage';
import {WorkerPayrollPage} from './WorkerPayrollPage';
import {WorkerPOSPage} from './WorkerPOSPage';
import {WorkerShiftOrdersPage} from './WorkerShiftOrdersPage';

type WorkerTab =
  | 'pos'
  | 'orders'
  | 'customers'
  | 'attendance'
  | 'payroll'
  | 'home'
  | 'settings';

export const WorkerHomePage: React.FC = () => {
  const {t, formatCurrency, theme, toggleTheme} = useSettings();
  const {user, cafe} = useAuth();
  const enabled = !!user && user.status === 'active';

  const {shift, loading: shiftLoading} = useWorkerAssignedShift(user?.shiftId);
  const {cafeSettings} = useCafeSettings(user?.cafeId, enabled);
  const {network, isCafeWifi} = useWifiStatus(cafeSettings);

  const {categories, error: categoriesError} = useCategories(user?.cafeId, enabled);
  const {products, loading: productsLoading, error: productsError} = useProducts(
    user?.cafeId,
    enabled
  );
  const {items: inventoryItems, error: inventoryError} = useInventory(
    user?.cafeId,
    enabled
  );
  const {orders: shiftOrdersToday, loading: ordersLoading} =
    useWorkerShiftOrdersToday(user, enabled);
  const {requests: workerCancelRequests} = useWorkerCancelRequests(
    user?.cafeId,
    user?.uid,
    enabled
  );
  const {payrollSlips, loading: payrollLoading} = usePayroll(
    enabled ? 'worker' : undefined,
    user?.uid,
    user?.cafeId
  );
  const {
    advances: workerAdvances,
    advanceRequests: workerAdvanceRequests,
    loading: advancesLoading,
  } = useAdvances(enabled ? 'worker' : undefined, user?.uid, user?.cafeId);
  const {notifications, unreadCount} = useNotifications({
    uid: user?.uid,
    cafeId: user?.cafeId,
    role: user?.role,
    enabled,
  });
  const {todayClosing} = useWorkerTodayShiftClosing(user, enabled);
  const {customers, loading: customersLoading} = useCustomers(user?.cafeId, enabled);
  const {transactions: customerTransactions} = useCustomerTransactions(
    user?.cafeId,
    enabled
  );

  const [tab, setTab] = useState<WorkerTab>('pos');
  const [closingModalOpen, setClosingModalOpen] = useState(false);
  const [materialsSheetOpen, setMaterialsSheetOpen] = useState(false);

  const posSyncError = productsError || categoriesError || inventoryError;
  const lowMaterialsCount = useMemo(
    () => inventoryItems.filter((it) => it.currentQty <= it.minThreshold).length,
    [inventoryItems]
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

  const handleNotificationNavigate = (target: NotificationTargetTab) => {
    if (target === 'orders' || target === 'cancellations') {
      setTab('orders');
    } else if (target === 'payroll' || target === 'advanceRequests') {
      setTab('payroll');
    } else if (target === 'attendance') {
      setTab('attendance');
    } else {
      setTab('home');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#12100E] text-stone-900 dark:text-stone-100 flex flex-col">
      {/* Compact Top App Bar */}
      <header className="sticky top-0 z-30 h-[52px] px-4 border-b border-stone-200 dark:border-stone-800 bg-[#FAF9F6]/90 dark:bg-[#12100E]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#3B2314] dark:bg-amber-600 text-white flex items-center justify-center shrink-0">
              <Coffee className="w-4 h-4" />
            </div>
            <span className="text-base font-bold truncate whitespace-nowrap">
              {cafe?.name || t.appName}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <NotificationsBell
              notifications={notifications}
              unreadCount={unreadCount}
              onNavigateTab={handleNotificationNavigate}
            />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t.settings.themeLabel}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-stone-700 dark:text-stone-300 hover:bg-stone-200/60 dark:hover:bg-stone-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5 pb-28">
        {tab === 'pos' && (
          <WorkerPOSPage
            products={products}
            categories={categories}
            inventoryItems={inventoryItems}
            customers={customers}
            cafeSettings={cafeSettings}
            onOpenCustomers={() => setTab('customers')}
            loading={productsLoading}
            error={posSyncError}
          />
        )}

        {tab === 'orders' && (
          <WorkerShiftOrdersPage
            orders={shiftOrdersToday}
            cancelRequests={workerCancelRequests}
            loading={ordersLoading}
            shift={shift}
            cafeSettings={cafeSettings}
            todayClosing={todayClosing}
          />
        )}

        {tab === 'customers' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setTab('pos')}
              className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-700 dark:text-stone-300"
            >
              <ArrowRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180 shrink-0" />
              <span>{t.common.back}</span>
            </button>
            <CustomersDebtPage
              customers={customers}
              transactions={customerTransactions}
              cafeSettings={cafeSettings}
              loading={customersLoading}
            />
          </div>
        )}

        {tab === 'attendance' && (
          <WorkerAttendancePage shift={shift} cafeSettings={cafeSettings} />
        )}

        {tab === 'payroll' && (
          <WorkerPayrollPage
            slips={payrollSlips}
            advances={workerAdvances}
            advanceRequests={workerAdvanceRequests}
            loading={payrollLoading || advancesLoading}
          />
        )}

        {tab === 'settings' && <SettingsPanel cafeSettings={cafeSettings} />}

        {tab === 'home' && (
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Greeting Card */}
            <section className="rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-1.5">
              <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {t.workerHome.roleLabel} · @{user?.username}
              </p>
              <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
                {t.workerHome.greeting} {user?.fullName}
              </h1>
            </section>

            {/* Assigned Shift & Cash Closing Card */}
            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                <Clock className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                <span>{t.workerHome.shiftSectionTitle}</span>
              </div>

              {shiftLoading ? (
                <p className="text-sm text-stone-500 dark:text-stone-400">{t.common.loading}</p>
              ) : shift ? (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-bold text-stone-900 dark:text-stone-100">
                      {shift.name}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {t.workerHome.shiftHoursLabel}
                    </p>
                  </div>
                  <span
                    dir="ltr"
                    className="text-lg font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400"
                  >
                    {shift.startTime} - {shift.endTime}
                  </span>
                </div>
              ) : (
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  {t.workerHome.noShiftAssigned}
                </p>
              )}

              <div className="pt-2 border-t border-stone-100 dark:border-stone-800">
                <button
                  type="button"
                  onClick={() => setClosingModalOpen(true)}
                  className={`w-full min-h-[46px] rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    todayClosing
                      ? 'border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                      : 'bg-[#3B2314] dark:bg-amber-600 text-white hover:opacity-95'
                  }`}
                >
                  {todayClosing ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{t.shiftClosings.workerShiftClosedBadge}</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCheck className="w-4 h-4 shrink-0" />
                      <span>{t.shiftClosings.workerCloseShiftButton}</span>
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Compensation & Payment Policy */}
            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                <Banknote className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                <span>{t.workerHome.salarySectionTitle}</span>
              </div>

              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {t.workerHome.monthlySalaryLabel}
                </span>
                <span className="text-xl font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                  {formatCurrency(user?.monthlySalary || 0)}
                </span>
              </div>

              <div className="pt-2.5 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span>{t.workerHome.cafePolicyTitle}</span>
                <div className="flex items-center gap-3">
                  <span className="font-medium text-stone-800 dark:text-stone-200">
                    {t.pos.payCashOption} / {t.pos.payCreditOption}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('payroll')}
                    className="font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
                  >
                    {t.payroll.workerTabTitle}
                  </button>
                </div>
              </div>
            </section>

            {/* Live Wi-Fi Verification Status */}
            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  <Wifi className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                  <span>{t.workerHome.wifiSectionTitle}</span>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    isCafeWifi
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {isCafeWifi ? t.attendance.networkStatusCafe : t.workerHome.wifiDisconnected}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                <span>
                  {t.workerHome.wifiNetworkLabel}{' '}
                  <strong className="font-mono-tabular text-stone-700 dark:text-stone-300">
                    {network.ssid || '—'}
                  </strong>
                </span>
                <button
                  type="button"
                  onClick={() => setTab('attendance')}
                  className="text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
                >
                  {t.nav.attendance}
                </button>
              </div>
            </section>
            {/* Raw Materials & Stock Card */}
            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  <Package className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                  <span>{t.workerHome.materialsCardTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMaterialsSheetOpen(true)}
                  className="text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
                >
                  {t.workerHome.viewMaterialsAction}
                </button>
              </div>

              {inventoryError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 flex items-center gap-2 text-xs text-rose-800 dark:text-rose-200"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{t.pos.dataSyncError}</span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                    {inventoryItems.length}{' '}
                    <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
                      {t.workerHome.materialsCountLabel}
                    </span>
                  </p>
                  {lowMaterialsCount > 0 && (
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 font-mono-tabular">
                      {lowMaterialsCount} {t.workerHome.materialsLowCountLabel}
                    </span>
                  )}
                </div>
              )}
            </section>

            {/* Customer Debts & Credit Card */}
            <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
                  <CreditCard className="w-4 h-4 text-amber-700 dark:text-amber-500" />
                  <span>{t.nav.customers}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('customers')}
                  className="text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
                >
                  {t.customers.workerManageAction}
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                  {formatCurrency(totalCustomerDebts)}
                </p>
                <span className="text-xs font-semibold text-stone-500 dark:text-stone-400 font-mono-tabular">
                  {indebtedCustomersCount} {t.dashboard.indebtedCustomersCount}
                </span>
              </div>
            </section>
          </div>
        )}
      </main>

      <WorkerShiftClosingModal
        open={closingModalOpen}
        onClose={() => setClosingModalOpen(false)}
        orders={shiftOrdersToday}
        shift={shift}
        cafeSettings={cafeSettings}
        todayClosing={todayClosing}
      />

      <WorkerInventorySheet
        open={materialsSheetOpen}
        items={inventoryItems}
        error={inventoryError}
        onClose={() => setMaterialsSheetOpen(false)}
      />

      {/* Fixed Thumb-Zone Bottom Navigation (6 Tabs) */}
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md pb-safe">
        <div className="max-w-3xl mx-auto grid grid-cols-6 h-16 items-center">
          <button
            type="button"
            onClick={() => setTab('pos')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              tab === 'pos'
                ? 'text-[#3B2314] dark:text-amber-500 font-semibold'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <ShoppingBag className="w-5 h-5" />
            <span className="text-[10px] leading-none truncate max-w-full px-0.5">
              {t.nav.salesPos}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('orders')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              tab === 'orders'
                ? 'text-[#3B2314] dark:text-amber-500 font-semibold'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Receipt className="w-5 h-5" />
            <span className="text-[10px] leading-none truncate max-w-full px-0.5">
              {t.nav.orders}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('attendance')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              tab === 'attendance'
                ? 'text-[#3B2314] dark:text-amber-500 font-semibold'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Fingerprint className="w-5 h-5" />
            <span className="text-[10px] leading-none truncate max-w-full px-0.5">
              {t.nav.attendance}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('payroll')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              tab === 'payroll'
                ? 'text-[#3B2314] dark:text-amber-500 font-semibold'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Wallet className="w-5 h-5" />
            <span className="text-[10px] leading-none truncate max-w-full px-0.5">
              {t.nav.payroll}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('home')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              tab === 'home'
                ? 'text-[#3B2314] dark:text-amber-500 font-semibold'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[10px] leading-none truncate max-w-full px-0.5">
              {t.nav.home}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
              tab === 'settings'
                ? 'text-[#3B2314] dark:text-amber-500 font-semibold'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span className="text-[10px] leading-none truncate max-w-full px-0.5">
              {t.nav.settings}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
};
