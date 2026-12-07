import React, {lazy, Suspense, useEffect, useMemo, useRef, useState} from 'react';
import {AdminLayout, AdminTab} from './components/AdminLayout';
import {ErrorBoundary} from './components/ErrorBoundary';
import {OfflineIndicator} from './components/OfflineIndicator';
import {SettingsPanel} from './components/SettingsPanel';
import {AuthProvider, useAuth} from './contexts/AuthContext';
import {SettingsProvider, useSettings} from './contexts/SettingsContext';
import {useAdminAttendance} from './hooks/useAttendance';
import {useAdvances} from './hooks/useAdvances';
import {useCafeSettings} from './hooks/useCafeSettings';
import {useAdminCancelRequests} from './hooks/useCancelRequests';
import {useCustomers, useCustomerTransactions} from './hooks/useCustomers';
import {useDashboardFinancials} from './hooks/useDailySummaries';
import {
  useAutoSyncRecurring,
  useExpenseCategories,
  useMonthExpenses,
  useRecurringExpenses,
} from './hooks/useExpenses';
import {useInventory, useStockMovements} from './hooks/useInventory';
import {useNotifications} from './hooks/useNotifications';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {useAdminOrders} from './hooks/useOrders';
import {usePayroll} from './hooks/usePayroll';
import {useCategories, useProducts} from './hooks/useProducts';
import {useAdminShiftClosings} from './hooks/useShiftClosings';
import {useShifts} from './hooks/useShifts';
import {useWorkers} from './hooks/useWorkers';
import {AdminDashboardPage} from './pages/AdminDashboardPage';
import {CancelRequestsPage} from './pages/CancelRequestsPage';
import {InventoryPage} from './pages/InventoryPage';
import {LoginPage} from './pages/LoginPage';
import {OrdersPage} from './pages/OrdersPage';
import {ProductsPage} from './pages/ProductsPage';
import {ShiftsPage} from './pages/ShiftsPage';
import {WorkersPage} from './pages/WorkersPage';
import {WorkerHomePage} from './pages/WorkerHomePage';
import {WorkerPOSPage} from './pages/WorkerPOSPage';
import {rebuildDailySummaries} from './services/dailySummaryService';
import {syncOperationalAdminNotifications} from './services/notificationService';
import {getCurrentMonthKey} from './utils/attendance';

// Lazy-load heavier secondary Admin screens to keep initial mobile PWA bundle fast
const AdvanceRequestsPage = lazy(() =>
  import('./pages/AdvanceRequestsPage').then((m) => ({default: m.AdvanceRequestsPage}))
);
const AdvancesPage = lazy(() =>
  import('./pages/AdvancesPage').then((m) => ({default: m.AdvancesPage}))
);
const AttendancePage = lazy(() =>
  import('./pages/AttendancePage').then((m) => ({default: m.AttendancePage}))
);
const AuditLogPage = lazy(() =>
  import('./pages/AuditLogPage').then((m) => ({default: m.AuditLogPage}))
);
const CustomersDebtPage = lazy(() =>
  import('./pages/CustomersDebtPage').then((m) => ({default: m.CustomersDebtPage}))
);
const ExpensesPage = lazy(() =>
  import('./pages/ExpensesPage').then((m) => ({default: m.ExpensesPage}))
);
const PayrollPage = lazy(() =>
  import('./pages/PayrollPage').then((m) => ({default: m.PayrollPage}))
);
const ReportsPage = lazy(() =>
  import('./pages/ReportsPage').then((m) => ({default: m.ReportsPage}))
);
const ShiftClosingPage = lazy(() =>
  import('./pages/ShiftClosingPage').then((m) => ({default: m.ShiftClosingPage}))
);
const OwnerCafesPage = lazy(() =>
  import('./pages/OwnerCafesPage').then((m) => ({default: m.OwnerCafesPage}))
);

const SHOW_OWNER_PORTAL_UI = import.meta.env.VITE_ENABLE_OWNER_UI === 'true';

const AdminShell: React.FC = () => {
  const {user, isOwner} = useAuth();
  const {t} = useSettings();
  const isOnline = useOnlineStatus();
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  const isAdmin = user?.role === 'admin';
  const {workers, loading: workersLoading} = useWorkers(user?.cafeId, isAdmin);
  const {shifts, loading: shiftsLoading} = useShifts(user?.cafeId, isAdmin);
  const {items: inventoryItems, loading: inventoryLoading, error: inventoryError} = useInventory(
    user?.cafeId,
    isAdmin
  );
  const {movements} = useStockMovements(user?.cafeId, isAdmin);
  const {categories, error: categoriesError} = useCategories(user?.cafeId, isAdmin);
  const {products, loading: productsLoading, error: productsError} = useProducts(
    user?.cafeId,
    isAdmin
  );
  const {orders, loading: ordersLoading} = useAdminOrders(user?.cafeId, isAdmin);
  const {requests: cancelRequests, loading: cancelsLoading} =
    useAdminCancelRequests(user?.cafeId, isAdmin);
  const {cafeSettings} = useCafeSettings(user?.cafeId, isAdmin);
  const {
    records: attendanceRecords,
    forgotCheckoutRecords,
    loading: attendanceLoading,
    error: attendanceError,
  } = useAdminAttendance(user?.cafeId, isAdmin);
  const {payrollSlips, loading: payrollLoading} = usePayroll(
    isAdmin ? 'admin' : undefined,
    user?.uid,
    user?.cafeId
  );
  const {
    advances,
    advanceRequests,
    loading: advancesLoading,
  } = useAdvances(isAdmin ? 'admin' : undefined, user?.uid, user?.cafeId);

  const {closings: shiftClosings, loading: closingsLoading} = useAdminShiftClosings(
    user?.cafeId,
    isAdmin
  );
  const {customers, loading: customersLoading} = useCustomers(user?.cafeId, isAdmin);
  const {transactions: customerTransactions} = useCustomerTransactions(
    user?.cafeId,
    isAdmin
  );
  const {
    notifications,
    unreadCount: unreadNotificationsCount,
    loading: notificationsLoading,
  } = useNotifications({
    uid: user?.uid,
    cafeId: user?.cafeId,
    role: user?.role,
    enabled: isAdmin,
  });

  const currentMonthKey = getCurrentMonthKey();
  const {categories: expenseCategories, loading: expenseCategoriesLoading} =
    useExpenseCategories(isAdmin ? user : null, isAdmin);
  const {expenses: currentMonthExpenses} = useMonthExpenses(
    user?.cafeId,
    currentMonthKey,
    isAdmin
  );
  const {recurringExpenses} = useRecurringExpenses(user?.cafeId, isAdmin);

  useAutoSyncRecurring({
    adminUser: isAdmin ? user : null,
    recurringExpenses,
    monthKey: currentMonthKey,
    enabled: isAdmin,
  });

  const lastOperationalSyncRef = useRef<string>('');
  useEffect(() => {
    if (!isAdmin || !user || !isOnline || notificationsLoading) return;
    const lowStockSig = inventoryItems
      .filter((i) => i.currentQty <= i.minThreshold)
      .map((i) => `${i.id}:${i.currentQty < 0 ? 'neg' : 'low'}`)
      .join(',');
    const forgotSig = forgotCheckoutRecords.map((r) => r.id).join(',');
    const sig = `${lowStockSig}|${forgotSig}|${notifications.length}`;
    if (!lowStockSig && !forgotSig) return;
    if (lastOperationalSyncRef.current === sig) return;
    lastOperationalSyncRef.current = sig;

    void syncOperationalAdminNotifications({
      adminUser: user,
      inventoryItems,
      attendanceRecords,
      existingNotifications: notifications,
    });
  }, [
    isAdmin,
    user,
    isOnline,
    notificationsLoading,
    inventoryItems,
    attendanceRecords,
    forgotCheckoutRecords,
    notifications,
  ]);

  const dashboardMetrics = useDashboardFinancials({
    cafeId: user?.cafeId,
    currentMonthExpenses,
    currentMonthPayroll: payrollSlips,
    products,
    enabled: isAdmin,
  });

  const lowStockCount = useMemo(
    () => inventoryItems.filter((it) => it.currentQty <= it.minThreshold).length,
    [inventoryItems]
  );

  const pendingCancelsCount = useMemo(
    () => cancelRequests.filter((r) => r.status === 'pending').length,
    [cancelRequests]
  );

  const pendingAdvanceRequestsCount = useMemo(
    () => advanceRequests.filter((r) => r.status === 'pending').length,
    [advanceRequests]
  );

  const flaggedShiftClosingsCount = useMemo(() => {
    const threshold = Math.max(0, Number(cafeSettings.shiftClosingDiffThreshold ?? 5));
    return shiftClosings.filter((c) => Math.abs(c.difference) > threshold).length;
  }, [shiftClosings, cafeSettings.shiftClosingDiffThreshold]);

  const indebtedCustomersCount = useMemo(
    () => customers.filter((c) => c.currentDebt > 0.001).length,
    [customers]
  );

  const handleRebuildSummaries = async () => {
    if (!user || !isAdmin) return;
    await rebuildDailySummaries(user);
  };

  const lazyFallback = (
    <div className="py-16 text-center text-sm text-stone-500 dark:text-stone-400">
      {t.common.loading}
    </div>
  );

  return (
    <AdminLayout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      lowStockCount={lowStockCount}
      pendingCancelsCount={pendingCancelsCount}
      forgotCheckoutCount={forgotCheckoutRecords.length}
      pendingAdvanceRequestsCount={pendingAdvanceRequestsCount}
      flaggedShiftClosingsCount={flaggedShiftClosingsCount}
      indebtedCustomersCount={indebtedCustomersCount}
      notifications={notifications}
      unreadNotificationsCount={unreadNotificationsCount}
    >
      {activeTab === 'dashboard' && (
        <AdminDashboardPage
          workers={workers}
          shifts={shifts}
          inventoryItems={inventoryItems}
          products={products}
          orders={orders}
          cancelRequests={cancelRequests}
          attendanceRecords={attendanceRecords}
          cafeSettings={cafeSettings}
          payrollSlips={payrollSlips}
          advances={advances}
          advanceRequests={advanceRequests}
          shiftClosings={shiftClosings}
          customers={customers}
          dashboardMetrics={dashboardMetrics}
          onRebuildSummaries={handleRebuildSummaries}
          onNavigate={setActiveTab}
        />
      )}
      {activeTab === 'pos' && (
        <WorkerPOSPage
          products={products}
          categories={categories}
          inventoryItems={inventoryItems}
          customers={customers}
          cafeSettings={cafeSettings}
          onOpenCustomers={() => setActiveTab('customers')}
          loading={productsLoading}
          error={productsError || categoriesError || inventoryError}
        />
      )}
      {activeTab === 'products' && (
        <ProductsPage
          products={products}
          categories={categories}
          inventoryItems={inventoryItems}
          loading={productsLoading}
        />
      )}
      {activeTab === 'inventory' && (
        <InventoryPage
          items={inventoryItems}
          movements={movements}
          products={products}
          categories={categories}
          loading={inventoryLoading}
        />
      )}
      {activeTab === 'orders' && (
        <OrdersPage orders={orders} loading={ordersLoading} />
      )}
      {activeTab === 'cancellations' && (
        <CancelRequestsPage requests={cancelRequests} loading={cancelsLoading} />
      )}
      {activeTab === 'workers' && (
        <WorkersPage workers={workers} shifts={shifts} loading={workersLoading} />
      )}
      {activeTab === 'shifts' && (
        <ShiftsPage shifts={shifts} workers={workers} loading={shiftsLoading} />
      )}
      {activeTab === 'settings' && <SettingsPanel cafeSettings={cafeSettings} />}

      <Suspense fallback={lazyFallback}>
        {activeTab === 'customers' && (
          <CustomersDebtPage
            customers={customers}
            transactions={customerTransactions}
            cafeSettings={cafeSettings}
            loading={customersLoading}
          />
        )}
        {activeTab === 'shiftClosings' && (
          <ShiftClosingPage
            closings={shiftClosings}
            orders={orders}
            cafeSettings={cafeSettings}
            loading={closingsLoading}
          />
        )}
        {activeTab === 'attendance' && (
          <AttendancePage
            records={attendanceRecords}
            workers={workers}
            shifts={shifts}
            cafeSettings={cafeSettings}
            loading={attendanceLoading}
            error={attendanceError}
          />
        )}
        {activeTab === 'payroll' && (
          <PayrollPage
            slips={payrollSlips}
            workers={workers}
            attendanceRecords={attendanceRecords}
            advances={advances}
            shifts={shifts}
            cafeSettings={cafeSettings}
            loading={payrollLoading}
          />
        )}
        {activeTab === 'advances' && (
          <AdvancesPage
            advances={advances}
            workers={workers}
            loading={advancesLoading}
          />
        )}
        {activeTab === 'advanceRequests' && (
          <AdvanceRequestsPage
            requests={advanceRequests}
            loading={advancesLoading}
          />
        )}
        {activeTab === 'expenses' && (
          <ExpensesPage
            categories={expenseCategories}
            recurringExpenses={recurringExpenses}
            loadingCategories={expenseCategoriesLoading}
          />
        )}
        {activeTab === 'reports' && (
          <ReportsPage
            products={products}
            categories={categories}
            inventoryItems={inventoryItems}
            workers={workers}
            shifts={shifts}
            cafeSettings={cafeSettings}
          />
        )}
        {activeTab === 'audit' && <AuditLogPage />}
        {SHOW_OWNER_PORTAL_UI && activeTab === 'ownerCafes' && isOwner && <OwnerCafesPage />}
      </Suspense>
    </AdminLayout>
  );
};

const AppRouter: React.FC = () => {
  const {user, isOwner, loading} = useAuth();
  const {t} = useSettings();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#12100E] text-stone-600 dark:text-stone-400 text-sm">
        {t.common.loading}
      </div>
    );
  }

  if (SHOW_OWNER_PORTAL_UI && !user && isOwner) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#FAF9F6] dark:bg-[#12100E] text-stone-600 dark:text-stone-400 text-sm">
            {t.common.loading}
          </div>
        }
      >
        <OwnerCafesPage standalone />
      </Suspense>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (user.role === 'admin') {
    return <AdminShell />;
  }

  return <WorkerHomePage />;
};

export default function App() {
  return (
    <SettingsProvider>
      <ErrorBoundary>
        <AuthProvider>
          <OfflineIndicator />
          <AppRouter />
        </AuthProvider>
      </ErrorBoundary>
    </SettingsProvider>
  );
}
