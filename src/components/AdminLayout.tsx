import {
  AlertCircle,
  Banknote,
  BarChart3,
  Building2,
  ClipboardCheck,
  Clock,
  Coffee,
  CreditCard,
  HandCoins,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Receipt,
  ReceiptText,
  Settings,
  ShoppingBag,
  Sun,
  Tag,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import React, {useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {AppNotification, NotificationTargetTab} from '../types/models';
import {BottomSheet} from './BottomSheet';
import {NotificationsBell} from './NotificationsBell';
import {PWAInstallButton} from './PWAInstallButton';

export type AdminTab =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'shiftClosings'
  | 'cancellations'
  | 'attendance'
  | 'payroll'
  | 'advances'
  | 'advanceRequests'
  | 'expenses'
  | 'reports'
  | 'workers'
  | 'shifts'
  | 'audit'
  | 'settings'
  | 'ownerCafes';

interface AdminLayoutProps {
  activeTab: AdminTab;
  onSelectTab: (tab: AdminTab) => void;
  lowStockCount?: number;
  pendingCancelsCount?: number;
  forgotCheckoutCount?: number;
  pendingAdvanceRequestsCount?: number;
  flaggedShiftClosingsCount?: number;
  indebtedCustomersCount?: number;
  notifications?: AppNotification[];
  unreadNotificationsCount?: number;
  children: React.ReactNode;
}

const SHOW_OWNER_PORTAL_UI = import.meta.env.VITE_ENABLE_OWNER_UI === 'true';

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  activeTab,
  onSelectTab,
  lowStockCount = 0,
  pendingCancelsCount = 0,
  forgotCheckoutCount = 0,
  pendingAdvanceRequestsCount = 0,
  flaggedShiftClosingsCount = 0,
  indebtedCustomersCount = 0,
  notifications = [],
  unreadNotificationsCount = 0,
  children,
}) => {
  const {t, theme, toggleTheme} = useSettings();
  const {user, cafe, isOwner, logout} = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);

  const allNavItems: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{className?: string}>;
    badge?: number;
    badgeDanger?: boolean;
  }[] = [
    {id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard},
    {id: 'pos', label: t.nav.salesPos, icon: ShoppingBag},
    {id: 'orders', label: t.nav.orders, icon: Receipt},
    {
      id: 'customers',
      label: t.nav.customers,
      icon: CreditCard,
      badge: indebtedCustomersCount,
    },
    {
      id: 'shiftClosings',
      label: t.nav.shiftClosings,
      icon: ClipboardCheck,
      badge: flaggedShiftClosingsCount,
      badgeDanger: true,
    },
    {
      id: 'cancellations',
      label: t.nav.cancellations,
      icon: AlertCircle,
      badge: pendingCancelsCount,
      badgeDanger: true,
    },
    {
      id: 'attendance',
      label: t.nav.attendance,
      icon: UserCheck,
      badge: forgotCheckoutCount,
      badgeDanger: true,
    },
    {id: 'payroll', label: t.nav.payroll, icon: Wallet},
    {id: 'advances', label: t.nav.advances, icon: Banknote},
    {
      id: 'advanceRequests',
      label: t.nav.advanceRequests,
      icon: HandCoins,
      badge: pendingAdvanceRequestsCount,
      badgeDanger: true,
    },
    {id: 'products', label: t.nav.products, icon: Tag},
    {
      id: 'inventory',
      label: t.nav.inventory,
      icon: Package,
      badge: lowStockCount,
      badgeDanger: true,
    },
    {id: 'expenses', label: t.nav.expenses, icon: ReceiptText},
    {id: 'reports', label: t.nav.reports, icon: BarChart3},
    {id: 'workers', label: t.nav.workers, icon: Users},
    {id: 'shifts', label: t.nav.shifts, icon: Clock},
    {id: 'audit', label: t.nav.auditLog, icon: History},
    {id: 'settings', label: t.nav.settings, icon: Settings},
    ...(SHOW_OWNER_PORTAL_UI && isOwner
      ? [{id: 'ownerCafes' as AdminTab, label: t.nav.ownerCafes, icon: Building2}]
      : []),
  ];

  const primaryMobileTabs: {
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{className?: string}>;
    badge?: number;
  }[] = [
    {id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard},
    {id: 'orders', label: t.nav.orders, icon: Receipt},
    {id: 'attendance', label: t.nav.attendance, icon: UserCheck, badge: forgotCheckoutCount},
    {id: 'inventory', label: t.nav.inventory, icon: Package, badge: lowStockCount},
  ];

  const secondaryMobileTabs = allNavItems.filter(
    (item) => !primaryMobileTabs.some((p) => p.id === item.id)
  );
  const isSecondaryActive = secondaryMobileTabs.some((s) => s.id === activeTab);

  const handleMobileSelect = (tab: AdminTab) => {
    setMoreOpen(false);
    onSelectTab(tab);
  };

  const handleNotificationNavigate = (target: NotificationTargetTab) => {
    onSelectTab(target as AdminTab);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] dark:bg-[#12100E] text-stone-900 dark:text-stone-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 lg:start-0 border-e border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900">
        <div className="h-16 px-4 flex items-center justify-between gap-2 border-b border-stone-200 dark:border-stone-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white flex items-center justify-center shrink-0">
              <Coffee className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{cafe?.name || t.appName}</p>
              <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                {user?.fullName}
              </p>
            </div>
          </div>
          <NotificationsBell
            notifications={notifications}
            unreadCount={unreadNotificationsCount}
            onNavigateTab={handleNotificationNavigate}
          />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {allNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#3B2314] text-white dark:bg-amber-600 dark:text-white'
                    : 'text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-bold font-mono-tabular ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-stone-200 dark:border-stone-800 space-y-2">
          <PWAInstallButton />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t.settings.themeLabel}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800 text-sm font-medium transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{t.auth.signOutButton}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Compact Top Bar (52px) */}
      <header className="lg:hidden sticky top-0 z-30 h-[52px] px-4 flex items-center justify-between border-b border-stone-200 dark:border-stone-800 bg-[#FAF9F6]/90 dark:bg-[#12100E]/90 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#3B2314] dark:bg-amber-600 text-white flex items-center justify-center shrink-0">
            <Coffee className="w-4 h-4" />
          </div>
          <span className="text-base font-bold truncate whitespace-nowrap">
            {cafe?.name || t.appName}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onSelectTab('pos')}
            aria-label={t.nav.salesPos}
            className={`min-h-[40px] px-3 flex items-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'pos'
                ? 'bg-[#3B2314] text-white dark:bg-amber-600'
                : 'bg-stone-200/70 dark:bg-stone-800 text-stone-800 dark:text-stone-200'
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span className="whitespace-nowrap">{t.nav.salesPos}</span>
          </button>

          <NotificationsBell
            notifications={notifications}
            unreadCount={unreadNotificationsCount}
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
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 lg:ps-64 pb-24 lg:pb-10">
        <div className="max-w-6xl mx-auto px-4 py-5 lg:px-8 lg:py-8">{children}</div>
      </main>

      {/* Mobile Thumb-Zone Bottom Tab Bar (64px) */}
      <nav
        aria-label={t.appName}
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-stone-200 dark:border-stone-800 bg-white/95 dark:bg-stone-900/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {primaryMobileTabs.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  isActive
                    ? 'text-[#3B2314] dark:text-amber-500 font-semibold'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5 shrink-0" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -top-1.5 -end-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="text-[11px] leading-none truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`relative min-h-[44px] flex flex-col items-center justify-center gap-1 px-1 transition-colors ${
              isSecondaryActive
                ? 'text-[#3B2314] dark:text-amber-500 font-semibold'
                : 'text-stone-500 dark:text-stone-400'
            }`}
          >
            <div className="relative">
              <Menu className="w-5 h-5 shrink-0" />
              {pendingCancelsCount + pendingAdvanceRequestsCount + flaggedShiftClosingsCount > 0 && (
                <span className="absolute -top-1.5 -end-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono-tabular flex items-center justify-center">
                  {pendingCancelsCount + pendingAdvanceRequestsCount + flaggedShiftClosingsCount}
                </span>
              )}
            </div>
            <span className="text-[11px] leading-none truncate max-w-full">
              {t.nav.more}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile More Navigation Sheet */}
      <BottomSheet open={moreOpen} title={t.nav.more} onClose={() => setMoreOpen(false)}>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {secondaryMobileTabs.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleMobileSelect(item.id)}
                  className={`min-h-[56px] flex items-center justify-between gap-2 px-3.5 rounded-2xl border text-sm font-medium transition-colors ${
                    isActive
                      ? 'border-[#3B2314] bg-[#3B2314] text-white dark:border-amber-600 dark:bg-amber-600'
                      : 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/60 text-stone-800 dark:text-stone-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-xs font-bold font-mono-tabular">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-stone-200 dark:border-stone-800 space-y-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => void logout()}
              className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 text-rose-700 dark:text-rose-400 text-sm font-medium"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{t.auth.signOutButton}</span>
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
};
