import {
  AlertTriangle,
  Banknote,
  Edit3,
  History,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {EmptyState} from '../components/EmptyState';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {
  createCustomer,
  deleteCustomer,
  recordCustomerDebtPayment,
  saveCreditSettings,
  updateCustomer,
} from '../services/customerService';
import {
  CafeAttendanceSettings,
  CustomerAccount,
  CustomerStatus,
  CustomerTransaction,
} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';
import {roundTND} from '../utils/units';

interface CustomersDebtPageProps {
  customers: CustomerAccount[];
  transactions: CustomerTransaction[];
  cafeSettings: CafeAttendanceSettings;
  loading: boolean;
}

type CustomerFilterTab = 'indebted' | 'all' | 'nearLimit';

export const CustomersDebtPage: React.FC<CustomersDebtPageProps> = ({
  customers,
  transactions,
  cafeSettings,
  loading,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user} = useAuth();
  const isOnline = useOnlineStatus();
  const isAdmin = user?.role === 'admin';

  const [filterTab, setFilterTab] = useState<CustomerFilterTab>('indebted');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(
    null
  );

  // Add / Edit Customer modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerAccount | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [creditLimitInput, setCreditLimitInput] = useState('50');
  const [statusInput, setStatusInput] = useState<CustomerStatus>('active');
  const [noteInput, setNoteInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savingForm, setSavingForm] = useState(false);

  // Record Payment modal
  const [paymentTarget, setPaymentTarget] = useState<CustomerAccount | null>(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [paymentNoteInput, setPaymentNoteInput] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);

  // Ledger history modal
  const [historyTarget, setHistoryTarget] = useState<CustomerAccount | null>(null);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<CustomerAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Global credit ceiling settings modal
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [defaultLimitInput, setDefaultLimitInput] = useState('50');
  const [maxCapInput, setMaxCapInput] = useState('0');
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => {
      setFeedback((prev) => (prev === feedback ? null : prev));
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({type, text});
  };

  const {totalDebt, indebtedList, nearLimitList} = useMemo(() => {
    let debtSum = 0;
    const indebted: CustomerAccount[] = [];
    const nearLimit: CustomerAccount[] = [];

    for (const c of customers) {
      if (c.currentDebt > 0.001) {
        debtSum = roundTND(debtSum + c.currentDebt);
        indebted.push(c);
      }
      if (
        (c.creditLimit > 0 && c.currentDebt >= roundTND(c.creditLimit * 0.8)) ||
        (c.creditLimit <= 0 && c.currentDebt > 0.001)
      ) {
        nearLimit.push(c);
      }
    }

    return {
      totalDebt: debtSum,
      indebtedList: indebted,
      nearLimitList: nearLimit,
    };
  }, [customers]);

  const filteredCustomers = useMemo(() => {
    const base =
      filterTab === 'indebted'
        ? indebtedList
        : filterTab === 'nearLimit'
          ? nearLimitList
          : customers;

    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, indebtedList, nearLimitList, filterTab, search]);

  const customerHistory = useMemo(() => {
    if (!historyTarget) return [];
    return transactions.filter((tx) => tx.customerId === historyTarget.id);
  }, [transactions, historyTarget]);

  const openCreateSheet = () => {
    if (!isAdmin) return;
    const defaultLim = Number(cafeSettings.defaultCustomerCreditLimit ?? 50);
    setEditingCustomer(null);
    setFullName('');
    setPhone('');
    setCreditLimitInput(String(defaultLim));
    setStatusInput('active');
    setNoteInput('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditSheet = (customer: CustomerAccount) => {
    if (!isAdmin) return;
    setEditingCustomer(customer);
    setFullName(customer.fullName);
    setPhone(customer.phone);
    setCreditLimitInput(String(customer.creditLimit));
    setStatusInput(customer.status);
    setNoteInput(customer.note);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setFormError(null);

    const trimmedName = fullName.trim();
    if (trimmedName.length < 2) {
      setFormError(t.common.requiredField);
      return;
    }

    const parsedLimit = roundTND(Math.max(0, Number(creditLimitInput || '0')));
    if (Number.isNaN(parsedLimit) || parsedLimit < 0) {
      setFormError(t.common.requiredField);
      return;
    }

    const globalCap = Number(cafeSettings.maxCustomerCreditLimit || 0);
    if (globalCap > 0 && parsedLimit > roundTND(globalCap + 0.001)) {
      setFormError(
        `${t.customers.exceedsMaxCapError} (${formatCurrency(globalCap)})`
      );
      return;
    }

    setSavingForm(true);
    try {
      const payload = {
        fullName: trimmedName,
        phone: phone.trim(),
        creditLimit: parsedLimit,
        status: statusInput,
        note: noteInput.trim(),
      };
      if (editingCustomer) {
        await updateCustomer(user, editingCustomer, payload, cafeSettings);
        showToast('success', t.customers.updatedSuccess);
      } else {
        await createCustomer(user, payload, cafeSettings);
        showToast('success', t.customers.createdSuccess);
      }
      setFormOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'EXCEEDS_GLOBAL_CREDIT_LIMIT') {
        setFormError(
          `${t.customers.exceedsMaxCapError} (${formatCurrency(globalCap)})`
        );
      } else {
        setFormError(mapAppError(err, t));
      }
    } finally {
      setSavingForm(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!user || !isAdmin || !deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCustomer(user, deleteTarget);
      setDeleteTarget(null);
      showToast('success', t.customers.deletedSuccess);
    } catch (err) {
      setDeleteTarget(null);
      showToast('error', mapAppError(err, t));
    } finally {
      setDeleting(false);
    }
  };

  const openPaymentSheet = (customer: CustomerAccount) => {
    setPaymentTarget(customer);
    setPaymentAmountInput('');
    setPaymentNoteInput('');
    setPaymentError(null);
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !paymentTarget) return;
    setPaymentError(null);

    if (!isOnline) {
      setPaymentError(t.pos.creditRequiresOnlineError);
      return;
    }

    const parsedAmount = roundTND(Math.max(0, Number(paymentAmountInput || '0')));
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      setPaymentError(t.common.requiredField);
      return;
    }

    setSavingPayment(true);
    try {
      await recordCustomerDebtPayment({
        actor: user,
        customerId: paymentTarget.id,
        amount: parsedAmount,
        note: paymentNoteInput,
      });
      setPaymentTarget(null);
      showToast('success', t.customers.paymentSuccess);
    } catch (err) {
      setPaymentError(mapAppError(err, t));
    } finally {
      setSavingPayment(false);
    }
  };

  const openCeilingSettings = () => {
    if (!isAdmin) return;
    setDefaultLimitInput(String(cafeSettings.defaultCustomerCreditLimit ?? 50));
    setMaxCapInput(String(cafeSettings.maxCustomerCreditLimit ?? 0));
    setSettingsError(null);
    setSettingsOpen(true);
  };

  const handleSaveCeilingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setSettingsError(null);

    const defVal = roundTND(Math.max(0, Number(defaultLimitInput || '0')));
    const capVal = roundTND(Math.max(0, Number(maxCapInput || '0')));
    if (capVal > 0 && defVal > roundTND(capVal + 0.001)) {
      setSettingsError(
        `${t.customers.exceedsMaxCapError} (${formatCurrency(capVal)})`
      );
      return;
    }

    setSavingSettings(true);
    try {
      await saveCreditSettings(user, cafeSettings, defVal, capVal);
      setSettingsOpen(false);
      showToast('success', t.customers.ceilingSettingsSaved);
    } catch (err) {
      setSettingsError(mapAppError(err, t));
    } finally {
      setSavingSettings(false);
    }
  };

  const globalMaxCap = Number(cafeSettings.maxCustomerCreditLimit || 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.customers.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {isAdmin ? t.customers.subtitle : t.customers.workerSubtitle}
          </p>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCeilingSettings}
              className="min-h-[44px] px-3.5 inline-flex items-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
              <span>{t.customers.ceilingSettingsTitle}</span>
            </button>
            <button
              type="button"
              onClick={openCreateSheet}
              className="min-h-[44px] px-4 inline-flex items-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-xs font-bold hover:opacity-95 transition-opacity"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t.customers.addCustomer}</span>
            </button>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'error'
              ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
              : 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.customers.totalDebtKpi}
          </p>
          <p
            className={`mt-1.5 text-xl font-bold font-mono-tabular ${
              totalDebt > 0
                ? 'text-[#3B2314] dark:text-amber-400'
                : 'text-stone-900 dark:text-stone-100'
            }`}
          >
            {formatCurrency(totalDebt)}
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.customers.indebtedCountKpi}
          </p>
          <p className="mt-1.5 text-xl font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
            {indebtedList.length}{' '}
            <span className="text-xs font-normal text-stone-500 dark:text-stone-400">
              / {customers.length}
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {t.customers.nearOrOverLimitKpi}
          </p>
          <p
            className={`mt-1.5 text-xl font-bold font-mono-tabular ${
              nearLimitList.length > 0
                ? 'text-rose-700 dark:text-rose-400'
                : 'text-stone-900 dark:text-stone-100'
            }`}
          >
            {nearLimitList.length}
          </p>
        </div>
      </div>

      {/* Filter Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800 overflow-x-auto">
          {(
            [
              {
                id: 'indebted' as const,
                label: t.customers.filterIndebted,
                count: indebtedList.length,
              },
              {
                id: 'all' as const,
                label: t.customers.filterAll,
                count: customers.length,
              },
              {
                id: 'nearLimit' as const,
                label: t.customers.filterNearLimit,
                count: nearLimitList.length,
              },
            ]
          ).map((tabItem) => (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setFilterTab(tabItem.id)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 ${
                filterTab === tabItem.id
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              <span>{tabItem.label}</span>
              <span className="font-mono-tabular text-[11px] opacity-75">
                ({tabItem.count})
              </span>
            </button>
          ))}
        </div>

        <div className="relative sm:w-64">
          <Search className="w-4 h-4 text-stone-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.customers.searchPlaceholder}
            className="w-full min-h-[42px] ps-9 pe-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
        </div>
      </div>

      {/* Customer List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : filteredCustomers.length === 0 ? (
        <EmptyState
          icon={<Users className="w-6 h-6" />}
          title={
            filterTab === 'indebted' && !search.trim()
              ? t.customers.emptyIndebtedTitle
              : t.customers.emptyAllTitle
          }
          description={
            filterTab === 'indebted' && !search.trim()
              ? t.customers.emptyIndebtedDesc
              : t.customers.emptyAllDesc
          }
          actionLabel={isAdmin && customers.length === 0 ? t.customers.addCustomer : undefined}
          onAction={isAdmin && customers.length === 0 ? openCreateSheet : undefined}
        />
      ) : (
        <div className="space-y-3">
          {filteredCustomers.map((customer) => {
            const available = roundTND(
              Math.max(0, customer.creditLimit - customer.currentDebt)
            );
            const ratio =
              customer.creditLimit > 0
                ? Math.min(100, Math.round((customer.currentDebt / customer.creditLimit) * 100))
                : customer.currentDebt > 0
                  ? 100
                  : 0;
            const isAtOrOverLimit =
              customer.currentDebt > 0.001 &&
              customer.currentDebt >= roundTND(customer.creditLimit - 0.001);
            const isNearLimit =
              !isAtOrOverLimit &&
              customer.creditLimit > 0 &&
              customer.currentDebt / customer.creditLimit >= 0.8;

            return (
              <article
                key={customer.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 truncate">
                        {customer.fullName}
                      </h2>
                      {customer.status === 'blocked' && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
                          {t.customers.blockedBadge}
                        </span>
                      )}
                      {isAtOrOverLimit ? (
                        <span className="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
                          {t.customers.atLimitBadge}
                        </span>
                      ) : isNearLimit ? (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                          {t.customers.nearLimitBadge}
                        </span>
                      ) : null}
                    </div>
                    {customer.phone && (
                      <p
                        dir="ltr"
                        className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400 text-start"
                      >
                        {customer.phone}
                      </p>
                    )}
                  </div>

                  <div className="text-end shrink-0">
                    <p
                      className={`text-lg font-bold font-mono-tabular ${
                        customer.currentDebt > 0.001
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {formatCurrency(customer.currentDebt)}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
                      {t.customers.creditLimitLabel}: {formatCurrency(customer.creditLimit)}
                    </p>
                  </div>
                </div>

                {/* Ceiling Utilization Bar + Inline Metadata */}
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isAtOrOverLimit
                          ? 'bg-rose-600 dark:bg-rose-500'
                          : isNearLimit
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : 'bg-emerald-600 dark:bg-emerald-500'
                      }`}
                      style={{width: `${ratio}%`}}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500 dark:text-stone-400">
                    <span>
                      {t.customers.availableCreditLabel}:{' '}
                      <strong className="font-mono-tabular text-stone-800 dark:text-stone-200">
                        {formatCurrency(available)}
                      </strong>
                    </span>
                    <span className="font-mono-tabular">
                      {t.customers.totalPaidLabel}: {formatCurrency(customer.totalPaid)}
                    </span>
                  </div>
                </div>

                {customer.note && (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {t.common.notes}: {customer.note}
                  </p>
                )}

                {/* Actions Footer */}
                <div className="pt-2.5 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {customer.currentDebt > 0.001 && (
                      <button
                        type="button"
                        onClick={() => openPaymentSheet(customer)}
                        className="min-h-[42px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                      >
                        <Banknote className="w-4 h-4 shrink-0" />
                        <span>{t.customers.recordPaymentButton}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setHistoryTarget(customer)}
                      className="min-h-[42px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
                    >
                      <History className="w-4 h-4 shrink-0" />
                      <span>{t.customers.historyButton}</span>
                    </button>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditSheet(customer)}
                        aria-label={t.common.edit}
                        className="min-h-[42px] px-3 inline-flex items-center gap-1 rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 text-xs font-semibold hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5 shrink-0" />
                        <span>{t.common.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (customer.currentDebt > 0.001) {
                            showToast('error', t.customers.hasDebtDeleteError);
                            return;
                          }
                          setDeleteTarget(customer);
                        }}
                        aria-label={t.common.delete}
                        className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Customer BottomSheet */}
      <BottomSheet
        open={formOpen}
        title={editingCustomer ? t.customers.editCustomer : t.customers.addCustomer}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveCustomer(e)} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
              {t.customers.fullNameLabel}
            </label>
            <input
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t.customers.fullNamePlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
              {t.customers.phoneLabel} ({t.common.optional})
            </label>
            <input
              type="tel"
              dir="ltr"
              maxLength={24}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t.customers.phonePlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
              {t.customers.creditLimitLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              max={globalMaxCap > 0 ? globalMaxCap : 1000000}
              required
              dir="ltr"
              value={creditLimitInput}
              onChange={(e) => setCreditLimitInput(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
            <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
              {t.customers.creditLimitHint}
              {globalMaxCap > 0 && (
                <span className="font-mono-tabular font-semibold">
                  {' '}
                  · {t.customers.maxCapLabel}: {formatCurrency(globalMaxCap)}
                </span>
              )}
            </p>
          </div>

          {editingCustomer && (
            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1.5">
                {t.customers.statusLabel}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['active', 'blocked'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusInput(st)}
                    className={`min-h-[44px] rounded-xl border text-xs font-bold transition-colors ${
                      statusInput === st
                        ? st === 'active'
                          ? 'border-[#3B2314] bg-[#3B2314] text-white dark:border-amber-600 dark:bg-amber-600'
                          : 'border-rose-700 bg-rose-700 text-white'
                        : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                    }`}
                  >
                    {st === 'active' ? t.customers.statusActive : t.customers.statusBlocked}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
              {t.customers.noteLabel} ({t.common.optional})
            </label>
            <input
              type="text"
              maxLength={300}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={t.customers.notePlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              disabled={savingForm}
              onClick={() => setFormOpen(false)}
              className="flex-1 min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-semibold text-stone-700 dark:text-stone-300"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingForm}
              className="flex-1 min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-bold hover:opacity-95 disabled:opacity-60"
            >
              {savingForm ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Record Debt Payment BottomSheet */}
      <BottomSheet
        open={!!paymentTarget}
        title={t.customers.paymentTitle}
        onClose={() => setPaymentTarget(null)}
      >
        {paymentTarget && (
          <form onSubmit={(e) => void handleSubmitPayment(e)} className="space-y-4">
            <div className="rounded-xl bg-stone-50 dark:bg-stone-800/70 p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                  {paymentTarget.fullName}
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  {t.customers.currentDebtLabel}
                </p>
              </div>
              <p className="text-lg font-bold font-mono-tabular text-rose-700 dark:text-rose-400 shrink-0">
                {formatCurrency(paymentTarget.currentDebt)}
              </p>
            </div>

            {paymentError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
              >
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{paymentError}</span>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t.customers.paymentAmountLabel}
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setPaymentAmountInput(paymentTarget.currentDebt.toFixed(3))
                  }
                  className="text-xs font-bold text-[#3B2314] dark:text-amber-400 hover:underline"
                >
                  {t.customers.paymentFullButton}
                </button>
              </div>
              <input
                type="number"
                step="0.001"
                min="0.001"
                max={paymentTarget.currentDebt.toFixed(3)}
                required
                dir="ltr"
                value={paymentAmountInput}
                onChange={(e) => setPaymentAmountInput(e.target.value)}
                placeholder={paymentTarget.currentDebt.toFixed(3)}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-base font-bold font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
                {t.customers.paymentNoteLabel} ({t.common.optional})
              </label>
              <input
                type="text"
                maxLength={300}
                value={paymentNoteInput}
                onChange={(e) => setPaymentNoteInput(e.target.value)}
                placeholder={t.customers.paymentNotePlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                disabled={savingPayment}
                onClick={() => setPaymentTarget(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-semibold text-stone-700 dark:text-stone-300"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={savingPayment}
                className="flex-1 min-h-[46px] rounded-xl bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 text-white text-sm font-bold disabled:opacity-60"
              >
                {savingPayment ? t.common.loading : t.customers.paymentConfirmButton}
              </button>
            </div>
          </form>
        )}
      </BottomSheet>

      {/* Customer Debt Ledger History BottomSheet */}
      <BottomSheet
        open={!!historyTarget}
        title={
          historyTarget
            ? `${t.customers.historyTitle} · ${historyTarget.fullName}`
            : t.customers.historyTitle
        }
        onClose={() => setHistoryTarget(null)}
      >
        {historyTarget && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3">
                <p className="text-stone-500 dark:text-stone-400">
                  {t.customers.totalCreditSalesLabel}
                </p>
                <p className="mt-1 text-sm font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                  {formatCurrency(historyTarget.totalCreditSales)}
                </p>
              </div>
              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3">
                <p className="text-stone-500 dark:text-stone-400">
                  {t.customers.totalPaidLabel}
                </p>
                <p className="mt-1 text-sm font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(historyTarget.totalPaid)}
                </p>
              </div>
            </div>

            {customerHistory.length === 0 ? (
              <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
                {t.customers.noHistory}
              </p>
            ) : (
              <div className="divide-y divide-stone-100 dark:divide-stone-800">
                {customerHistory.map((tx) => {
                  const isIncrease = tx.signedDelta > 0;
                  const typeLabel =
                    tx.type === 'credit_sale'
                      ? t.customers.txTypeCreditSale
                      : tx.type === 'credit_cancel'
                        ? t.customers.txTypeCreditCancel
                        : t.customers.txTypePayment;

                  return (
                    <div key={tx.id} className="py-3 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-bold text-stone-900 dark:text-stone-100">
                          {typeLabel}
                          {tx.orderNumber > 0 && (
                            <span className="font-mono-tabular text-stone-500 dark:text-stone-400">
                              {' '}
                              · {t.orders.orderNumberPrefix}
                              {tx.orderNumber}
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">
                          @{tx.performedByUsername} · {formatDateTime(tx.createdAt, language)}
                        </p>
                        {tx.note && (
                          <p className="text-xs text-stone-600 dark:text-stone-400">
                            {tx.note}
                          </p>
                        )}
                      </div>

                      <div className="text-end shrink-0">
                        <p
                          dir="ltr"
                          className={`text-sm font-bold font-mono-tabular ${
                            isIncrease
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isIncrease ? '+' : '-'}
                          {formatCurrency(tx.amount)}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
                          {t.customers.balanceAfterLabel}: {formatCurrency(tx.balanceAfter)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Global Credit Ceiling Settings BottomSheet (Admin) */}
      <BottomSheet
        open={settingsOpen}
        title={t.customers.ceilingSettingsTitle}
        onClose={() => setSettingsOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveCeilingSettings(e)} className="space-y-4">
          <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
            {t.customers.ceilingSettingsDesc}
          </p>

          {settingsError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{settingsError}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
              {t.customers.defaultLimitLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              required
              dir="ltr"
              value={defaultLimitInput}
              onChange={(e) => setDefaultLimitInput(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300 mb-1">
              {t.customers.maxCapLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              required
              dir="ltr"
              value={maxCapInput}
              onChange={(e) => setMaxCapInput(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
            <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
              {t.customers.maxCapHint}
            </p>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              disabled={savingSettings}
              onClick={() => setSettingsOpen(false)}
              className="flex-1 min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-semibold text-stone-700 dark:text-stone-300"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingSettings}
              className="flex-1 min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-bold hover:opacity-95 disabled:opacity-60"
            >
              {savingSettings ? t.common.loading : t.customers.saveCeilingSettings}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Delete Customer ConfirmDialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        title={t.customers.deleteConfirmTitle}
        description={t.customers.deleteConfirmDesc}
        confirmLabel={t.customers.deleteCustomer}
        danger
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
