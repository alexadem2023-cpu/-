import {
  CalendarClock,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {compressAndUploadReceipt} from '../services/dailySummaryService';
import {
  createExpenseCategory,
  createManualExpense,
  createRecurringExpense,
  deleteExpense,
  deleteRecurringExpense,
  fetchExpensesPage,
  syncMonthlyRecurringExpenses,
  updateExpense,
  updateExpenseCategory,
  updateRecurringExpense,
} from '../services/expenseService';
import {seedExpensesDemoData} from '../services/seedService';
import {
  Expense,
  ExpenseCategory,
  RecurringExpense,
} from '../types/models';
import {getCurrentMonthKey} from '../utils/attendance';
import {mapAppError} from '../utils/authErrors';
import {getLocalizedName} from '../utils/formatters';
import {getTodayDateKey, roundTND} from '../utils/units';

interface ExpensesPageProps {
  categories: ExpenseCategory[];
  recurringExpenses: RecurringExpense[];
  loadingCategories: boolean;
}

type ExpenseSubTab = 'expenses' | 'recurring' | 'categories';

export const ExpensesPage: React.FC<ExpensesPageProps> = ({
  categories,
  recurringExpenses,
  loadingCategories,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();
  const cafeId = adminUser?.cafeId || '';

  const [subTab, setSubTab] = useState<ExpenseSubTab>('expenses');
  const [monthFilter, setMonthFilter] = useState<string>(getCurrentMonthKey());
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const [expensesList, setExpensesList] = useState<Expense[]>([]);
  const [loadingExpenses, setLoadingExpenses] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<unknown | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [syncingRecurring, setSyncingRecurring] = useState(false);
  const [seedingDemo, setSeedingDemo] = useState(false);

  // Add/Edit Expense Sheet
  const [expenseSheetOpen, setExpenseSheetOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expAmount, setExpAmount] = useState('');
  const [expDate, setExpDate] = useState(getTodayDateKey());
  const [expCategoryId, setExpCategoryId] = useState('');
  const [expDescription, setExpDescription] = useState('');
  const [expSupplier, setExpSupplier] = useState('');
  const [expReceiptUrl, setExpReceiptUrl] = useState('');
  const [expReason, setExpReason] = useState('');
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [receiptStatusNote, setReceiptStatusNote] = useState<string | null>(null);
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenseSheetError, setExpenseSheetError] = useState<string | null>(null);

  // Delete Expense Sheet
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deletingExpense, setDeletingExpense] = useState(false);

  // Recurring Sheet
  const [recSheetOpen, setRecSheetOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<RecurringExpense | null>(null);
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recDay, setRecDay] = useState('1');
  const [recCategoryId, setRecCategoryId] = useState('');
  const [recSupplier, setRecSupplier] = useState('');
  const [recActive, setRecActive] = useState(true);
  const [savingRec, setSavingRec] = useState(false);
  const [recSheetError, setRecSheetError] = useState<string | null>(null);
  const [deleteRecTarget, setDeleteRecTarget] = useState<RecurringExpense | null>(null);
  const [deletingRec, setDeletingRec] = useState(false);

  // Category Sheet
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<ExpenseCategory | null>(null);
  const [catAr, setCatAr] = useState('');
  const [catEn, setCatEn] = useState('');
  const [catFr, setCatFr] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [catSheetError, setCatSheetError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const loadExpensesFirstPage = useCallback(async () => {
    if (!cafeId) {
      setExpensesList([]);
      setHasMore(false);
      setLoadingExpenses(false);
      return;
    }
    setLoadingExpenses(true);
    setErrorMsg(null);
    try {
      const res = await fetchExpensesPage({
        cafeId,
        monthKey: monthFilter || undefined,
        categoryId: categoryFilter,
        pageSize: 25,
        cursor: null,
      });
      setExpensesList(res.items);
      setHasMore(res.hasMore);
      setCursor(res.lastDoc);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingExpenses(false);
    }
  }, [cafeId, monthFilter, categoryFilter, t]);

  useEffect(() => {
    void loadExpensesFirstPage();
  }, [loadExpensesFirstPage]);

  const handleLoadMore = async () => {
    if (!cafeId || !hasMore || loadingMore) return;
    setLoadingMore(true);
    setErrorMsg(null);
    try {
      const res = await fetchExpensesPage({
        cafeId,
        monthKey: monthFilter || undefined,
        categoryId: categoryFilter,
        pageSize: 25,
        cursor,
      });
      setExpensesList((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const added = res.items.filter((i) => !seen.has(i.id));
        return [...prev, ...added];
      });
      setHasMore(res.hasMore);
      setCursor(res.lastDoc);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingMore(false);
    }
  };

  const visibleCategories = useMemo(
    () => categories.filter((c) => !c.isHidden),
    [categories]
  );

  const totalLoadedExpenses = useMemo(
    () => roundTND(expensesList.reduce((sum, e) => sum + e.amount, 0)),
    [expensesList]
  );

  const getCategoryLabel = (exp: {
    categoryNameAr: string;
    categoryNameEn: string;
    categoryNameFr: string;
  }) => {
    return getLocalizedName(
      {
        nameAr: exp.categoryNameAr,
        nameEn: exp.categoryNameEn,
        nameFr: exp.categoryNameFr,
      },
      language
    );
  };

  const openAddExpense = () => {
    setEditingExpense(null);
    setExpAmount('');
    setExpDate(getTodayDateKey());
    setExpCategoryId(visibleCategories[0]?.id || categories[0]?.id || '');
    setExpDescription('');
    setExpSupplier('');
    setExpReceiptUrl('');
    setExpReason('');
    setReceiptStatusNote(null);
    setExpenseSheetError(null);
    setExpenseSheetOpen(true);
  };

  const openEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setExpAmount(exp.amount.toFixed(3));
    setExpDate(exp.expenseDate);
    setExpCategoryId(exp.categoryId);
    setExpDescription(exp.description);
    setExpSupplier(exp.supplier);
    setExpReceiptUrl(exp.receiptUrl);
    setExpReason('');
    setReceiptStatusNote(null);
    setExpenseSheetError(null);
    setExpenseSheetOpen(true);
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!cafeId || !file) return;
    setUploadingReceipt(true);
    setReceiptStatusNote(null);
    try {
      const res = await compressAndUploadReceipt(cafeId, file);
      const kb = Math.round(res.compressedBytes / 1024);
      if (res.url) {
        setExpReceiptUrl(res.url);
        setReceiptStatusNote(`${t.expenses.receiptCompressedHint} (${kb} KB)`);
      } else {
        setReceiptStatusNote(`${t.expenses.receiptStorageFallbackHint} (${kb} KB)`);
      }
    } catch {
      setReceiptStatusNote(t.expenses.receiptStorageFallbackHint);
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser) return;
    const cat = categories.find((c) => c.id === expCategoryId);
    const amt = roundTND(Number(expAmount || '0'));
    if (!cat || !Number.isFinite(amt) || amt <= 0) {
      setExpenseSheetError(t.common.requiredField);
      return;
    }
    if (editingExpense && expReason.trim().length < 2) {
      setExpenseSheetError(t.expenses.reasonRequiredError);
      return;
    }

    setSavingExpense(true);
    setExpenseSheetError(null);
    try {
      const input = {
        amount: amt,
        expenseDate: expDate || getTodayDateKey(),
        categoryId: cat.id,
        description: expDescription,
        supplier: expSupplier,
        receiptUrl: expReceiptUrl,
      };
      if (editingExpense) {
        await updateExpense(adminUser, editingExpense, cat, input, expReason);
        showToast(t.expenses.updatedSuccess);
      } else {
        await createManualExpense(adminUser, cat, input);
        showToast(t.expenses.createdSuccess);
      }
      setExpenseSheetOpen(false);
      await loadExpensesFirstPage();
    } catch (err) {
      setExpenseSheetError(mapAppError(err, t));
    } finally {
      setSavingExpense(false);
    }
  };

  const handleConfirmDeleteExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !deleteTarget) return;
    if (deleteReason.trim().length < 2) {
      setDeleteError(t.expenses.reasonRequiredError);
      return;
    }
    setDeletingExpense(true);
    setDeleteError(null);
    try {
      await deleteExpense(adminUser, deleteTarget, deleteReason);
      setDeleteTarget(null);
      setDeleteReason('');
      showToast(t.expenses.deletedSuccess);
      await loadExpensesFirstPage();
    } catch (err) {
      setDeleteError(mapAppError(err, t));
    } finally {
      setDeletingExpense(false);
    }
  };

  const handleSyncRecurringNow = async () => {
    if (!adminUser) return;
    setSyncingRecurring(true);
    setErrorMsg(null);
    try {
      const targetMonth = monthFilter || getCurrentMonthKey();
      await syncMonthlyRecurringExpenses({
        adminUser,
        recurringList: recurringExpenses,
        monthKey: targetMonth,
        respectDayOfMonth: false,
      });
      showToast(t.expenses.syncRecurringDone);
      await loadExpensesFirstPage();
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setSyncingRecurring(false);
    }
  };

  const handleSeedExpensesDemo = async () => {
    if (!adminUser) return;
    setSeedingDemo(true);
    setErrorMsg(null);
    try {
      await seedExpensesDemoData({
        adminUser,
        monthKey: monthFilter || getCurrentMonthKey(),
      });
      showToast(t.expenses.seedDemoDone);
      await loadExpensesFirstPage();
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setSeedingDemo(false);
    }
  };

  const openAddRecurring = () => {
    setEditingRec(null);
    setRecTitle('');
    setRecAmount('');
    setRecDay('1');
    setRecCategoryId(visibleCategories[0]?.id || categories[0]?.id || '');
    setRecSupplier('');
    setRecActive(true);
    setRecSheetError(null);
    setRecSheetOpen(true);
  };

  const openEditRecurring = (rec: RecurringExpense) => {
    setEditingRec(rec);
    setRecTitle(rec.title);
    setRecAmount(rec.amount.toFixed(3));
    setRecDay(String(rec.dayOfMonth));
    setRecCategoryId(rec.categoryId);
    setRecSupplier(rec.supplier);
    setRecActive(rec.isActive);
    setRecSheetError(null);
    setRecSheetOpen(true);
  };

  const handleSaveRecurring = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser) return;
    const cat = categories.find((c) => c.id === recCategoryId);
    const amt = roundTND(Number(recAmount || '0'));
    if (!cat || !recTitle.trim() || !Number.isFinite(amt) || amt <= 0) {
      setRecSheetError(t.common.requiredField);
      return;
    }

    setSavingRec(true);
    setRecSheetError(null);
    try {
      const input = {
        title: recTitle,
        amount: amt,
        dayOfMonth: Number(recDay || '1'),
        categoryId: cat.id,
        supplier: recSupplier,
        isActive: recActive,
      };
      if (editingRec) {
        await updateRecurringExpense(adminUser, editingRec, cat, input);
      } else {
        await createRecurringExpense(adminUser, cat, input);
      }
      setRecSheetOpen(false);
      showToast(t.expenses.recurringSavedSuccess);
    } catch (err) {
      setRecSheetError(mapAppError(err, t));
    } finally {
      setSavingRec(false);
    }
  };

  const handleToggleRecurringActive = async (rec: RecurringExpense) => {
    if (!adminUser) return;
    const cat =
      categories.find((c) => c.id === rec.categoryId) ||
      categories[0];
    if (!cat) return;
    setErrorMsg(null);
    try {
      await updateRecurringExpense(adminUser, rec, cat, {
        title: rec.title,
        amount: rec.amount,
        dayOfMonth: rec.dayOfMonth,
        categoryId: rec.categoryId,
        supplier: rec.supplier,
        isActive: !rec.isActive,
      });
      showToast(t.expenses.recurringSavedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    }
  };

  const handleConfirmDeleteRecurring = async () => {
    if (!adminUser || !deleteRecTarget) return;
    setDeletingRec(true);
    setErrorMsg(null);
    try {
      await deleteRecurringExpense(adminUser, deleteRecTarget);
      setDeleteRecTarget(null);
      showToast(t.expenses.recurringDeletedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
      setDeleteRecTarget(null);
    } finally {
      setDeletingRec(false);
    }
  };

  const openAddCategory = () => {
    setEditingCat(null);
    setCatAr('');
    setCatEn('');
    setCatFr('');
    setCatSheetError(null);
    setCatSheetOpen(true);
  };

  const openEditCategory = (cat: ExpenseCategory) => {
    setEditingCat(cat);
    setCatAr(cat.nameAr);
    setCatEn(cat.nameEn);
    setCatFr(cat.nameFr);
    setCatSheetError(null);
    setCatSheetOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !catAr.trim()) return;
    setSavingCat(true);
    setCatSheetError(null);
    try {
      const input = {
        nameAr: catAr.trim(),
        nameEn: (catEn || catAr).trim(),
        nameFr: (catFr || catAr).trim(),
      };
      if (editingCat) {
        await updateExpenseCategory(adminUser, editingCat, {
          ...input,
          isHidden: editingCat.isHidden,
        });
      } else {
        await createExpenseCategory(adminUser, {
          ...input,
          sortOrder: categories.length + 1,
        });
      }
      setCatSheetOpen(false);
      showToast(t.expenses.categorySavedSuccess);
    } catch (err) {
      setCatSheetError(mapAppError(err, t));
    } finally {
      setSavingCat(false);
    }
  };

  const handleToggleCategoryHidden = async (cat: ExpenseCategory) => {
    if (!adminUser) return;
    setErrorMsg(null);
    try {
      await updateExpenseCategory(adminUser, cat, {
        nameAr: cat.nameAr,
        nameEn: cat.nameEn,
        nameFr: cat.nameFr,
        sortOrder: cat.sortOrder,
        isHidden: !cat.isHidden,
      });
      showToast(t.expenses.categorySavedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
            {t.expenses.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.expenses.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {subTab === 'expenses' && (
            <button
              type="button"
              onClick={openAddExpense}
              className="min-h-[46px] px-4 inline-flex items-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t.expenses.addExpense}</span>
            </button>
          )}
          {subTab === 'recurring' && (
            <button
              type="button"
              onClick={openAddRecurring}
              className="min-h-[46px] px-4 inline-flex items-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t.expenses.addRecurring}</span>
            </button>
          )}
          {subTab === 'categories' && (
            <button
              type="button"
              onClick={openAddCategory}
              className="min-h-[46px] px-4 inline-flex items-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>{t.expenses.addCategory}</span>
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200"
        >
          {toast}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="inline-flex p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800">
        {(['expenses', 'recurring', 'categories'] as const).map((tabKey) => {
          const label =
            tabKey === 'expenses'
              ? t.expenses.tabExpenses
              : tabKey === 'recurring'
              ? t.expenses.tabRecurring
              : t.expenses.tabCategories;
          return (
            <button
              key={tabKey}
              type="button"
              onClick={() => setSubTab(tabKey)}
              className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                subTab === tabKey
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {subTab === 'expenses' && (
        <>
          {/* Summary + Payroll Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4">
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {t.expenses.totalMonthExpenses}
              </p>
              <p className="mt-1.5 text-2xl font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                {formatCurrency(totalLoadedExpenses)}
              </p>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                {t.expenses.expensesCountLabel}: {expensesList.length}
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/80 dark:bg-stone-900 p-4 flex flex-col justify-between gap-2">
              <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                {t.expenses.payrollExcludedNote}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={syncingRecurring}
                  onClick={() => void handleSyncRecurringNow()}
                  className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingRecurring ? 'animate-spin' : ''}`} />
                  <span>{t.expenses.syncRecurringButton}</span>
                </button>
                {expensesList.length === 0 && (
                  <button
                    type="button"
                    disabled={seedingDemo}
                    onClick={() => void handleSeedExpensesDemo()}
                    className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-xs font-semibold text-amber-800 dark:text-amber-300 disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {seedingDemo ? t.expenses.seedDemoLoading : t.expenses.seedDemoButton}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                {t.expenses.monthFilterLabel}
              </label>
              <div className="flex gap-1.5">
                <input
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  dir="ltr"
                  className="flex-1 min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
                />
                {monthFilter && (
                  <button
                    type="button"
                    onClick={() => setMonthFilter('')}
                    className="px-3 min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-600 dark:text-stone-300"
                  >
                    {t.expenses.allMonthsOption}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                {t.expenses.categoryFilterLabel}
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="all">{t.common.all}</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {getLocalizedName(cat, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Expenses List */}
          {loadingExpenses ? (
            <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
              {t.common.loading}
            </div>
          ) : expensesList.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-2">
              <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
                {t.expenses.emptyTitle}
              </p>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {t.expenses.emptyDesc}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-stone-100 dark:divide-stone-800">
                {expensesList.map((exp) => (
                  <div
                    key={exp.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-bold text-stone-900 dark:text-stone-100">
                          {getCategoryLabel(exp)}
                        </span>
                        {exp.recurringId && (
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            · {t.expenses.recurringBadge}
                          </span>
                        )}
                        <span className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400" dir="ltr">
                          · {exp.expenseDate}
                        </span>
                      </div>

                      {exp.description && (
                        <p className="text-xs text-stone-700 dark:text-stone-300">
                          {exp.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400">
                        {exp.supplier && <span>{exp.supplier}</span>}
                        {exp.editReason && (
                          <span>· {exp.editReason}</span>
                        )}
                        {exp.receiptUrl && (
                          <a
                            href={exp.receiptUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>{t.expenses.viewReceipt}</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <span className="text-base font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
                        {formatCurrency(exp.amount)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditExpense(exp)}
                          aria-label={t.common.edit}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(exp);
                            setDeleteReason('');
                            setDeleteError(null);
                          }}
                          aria-label={t.common.delete}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {hasMore && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() => void handleLoadMore()}
                    className="min-h-[44px] px-5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-60"
                  >
                    {loadingMore ? t.common.loadingMore : t.common.loadMore}
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {subTab === 'recurring' && (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-stone-100 dark:divide-stone-800">
          {recurringExpenses.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              {t.expenses.emptyRecurring}
            </div>
          ) : (
            recurringExpenses.map((rec) => (
              <div
                key={rec.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <CalendarClock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                    <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      {rec.title}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        rec.isActive
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-stone-400'
                      }`}
                    >
                      · {rec.isActive ? t.common.active : t.common.suspended}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {getCategoryLabel(rec)} ·{' '}
                    <span className="font-mono-tabular">
                      {t.expenses.dayOfMonthLabel}: {rec.dayOfMonth}
                    </span>
                    {rec.supplier ? ` · ${rec.supplier}` : ''}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                  <span className="text-base font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                    {formatCurrency(rec.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleToggleRecurringActive(rec)}
                    className="min-h-[38px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    {rec.isActive ? t.common.suspended : t.common.active}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditRecurring(rec)}
                    aria-label={t.common.edit}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteRecTarget(rec)}
                    aria-label={t.common.delete}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {subTab === 'categories' && (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-stone-100 dark:divide-stone-800">
          {loadingCategories ? (
            <div className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              {t.common.loading}
            </div>
          ) : (
            categories.map((cat) => (
              <div
                key={cat.id}
                className="p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Tag className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                    <span className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                      {getLocalizedName(cat, language)}
                    </span>
                    {cat.isHidden && (
                      <span className="text-xs font-semibold text-stone-400">
                        ({t.common.hidden})
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                    {cat.nameAr} · {cat.nameEn} · {cat.nameFr}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleCategoryHidden(cat)}
                    className="min-h-[38px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-700 dark:text-stone-300"
                  >
                    {cat.isHidden ? (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>{t.expenses.showCategory}</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{t.expenses.hideCategory}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditCategory(cat)}
                    aria-label={t.common.edit}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* Add / Edit Expense Sheet */}
      <BottomSheet
        open={expenseSheetOpen}
        title={editingExpense ? t.expenses.editExpense : t.expenses.addExpense}
        onClose={() => setExpenseSheetOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveExpense(e)} className="space-y-3.5">
          {expenseSheetError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {expenseSheetError}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.expenses.amountLabel}
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                dir="ltr"
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="0.000"
                className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.expenses.dateLabel}
              </label>
              <input
                type="date"
                required
                dir="ltr"
                value={expDate}
                onChange={(e) => setExpDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.categoryLabel}
            </label>
            <select
              value={expCategoryId}
              onChange={(e) => setExpCategoryId(e.target.value)}
              required
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            >
              {categories
                .filter((c) => !c.isHidden || c.id === expCategoryId)
                .map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {getLocalizedName(cat, language)}
                  </option>
                ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.descriptionLabel}
            </label>
            <input
              type="text"
              value={expDescription}
              onChange={(e) => setExpDescription(e.target.value)}
              placeholder={t.expenses.descriptionPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.supplierLabel}
            </label>
            <input
              type="text"
              value={expSupplier}
              onChange={(e) => setExpSupplier(e.target.value)}
              placeholder={t.expenses.supplierPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            />
          </div>

          {/* Receipt Upload (compressed <= 800KB) + optional URL */}
          <div className="space-y-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 p-3">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.receiptLabel}
            </label>
            <label className="min-h-[42px] px-3 flex items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-700 dark:text-stone-200 cursor-pointer hover:bg-stone-50 dark:hover:bg-stone-800">
              <ImagePlus className="w-4 h-4 shrink-0" />
              <span>
                {uploadingReceipt
                  ? t.expenses.receiptUploading
                  : t.expenses.receiptUploadButton}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingReceipt}
                onChange={(e) => void handleReceiptFileChange(e)}
              />
            </label>
            {receiptStatusNote && (
              <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                {receiptStatusNote}
              </p>
            )}
            <input
              type="url"
              dir="ltr"
              value={expReceiptUrl}
              onChange={(e) => setExpReceiptUrl(e.target.value)}
              placeholder={t.expenses.receiptUrlPlaceholder}
              className="w-full min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-xs font-mono-tabular"
            />
          </div>

          {editingExpense && (
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-rose-700 dark:text-rose-400">
                {t.expenses.reasonLabel}
              </label>
              <textarea
                rows={2}
                required
                value={expReason}
                onChange={(e) => setExpReason(e.target.value)}
                placeholder={t.expenses.reasonPlaceholder}
                className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              disabled={savingExpense}
              onClick={() => setExpenseSheetOpen(false)}
              className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingExpense || uploadingReceipt}
              className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {savingExpense ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Delete Expense Sheet (Mandatory Reason) */}
      <BottomSheet
        open={Boolean(deleteTarget)}
        title={t.expenses.deleteExpenseTitle}
        onClose={() => setDeleteTarget(null)}
      >
        <form onSubmit={(e) => void handleConfirmDeleteExpense(e)} className="space-y-4">
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300">
            {t.expenses.deleteExpenseDesc}
          </p>
          {deleteError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {deleteError}
            </div>
          )}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.reasonLabel}
            </label>
            <textarea
              rows={2}
              required
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder={t.expenses.reasonPlaceholder}
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={deletingExpense}
              onClick={() => setDeleteTarget(null)}
              className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={deletingExpense}
              className="w-full min-h-[48px] rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-sm font-semibold disabled:opacity-60"
            >
              {deletingExpense ? t.common.loading : t.common.delete}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Add / Edit Recurring Expense Sheet */}
      <BottomSheet
        open={recSheetOpen}
        title={editingRec ? t.expenses.editRecurring : t.expenses.addRecurring}
        onClose={() => setRecSheetOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveRecurring(e)} className="space-y-3.5">
          {recSheetError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {recSheetError}
            </div>
          )}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.recurringTitleLabel}
            </label>
            <input
              type="text"
              required
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
              placeholder={t.expenses.recurringTitlePlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.expenses.amountLabel}
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                required
                dir="ltr"
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                placeholder="0.000"
                className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.expenses.dayOfMonthLabel}
              </label>
              <input
                type="number"
                min="1"
                max="31"
                required
                dir="ltr"
                value={recDay}
                onChange={(e) => setRecDay(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.categoryLabel}
            </label>
            <select
              value={recCategoryId}
              onChange={(e) => setRecCategoryId(e.target.value)}
              required
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {getLocalizedName(cat, language)}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.supplierLabel}
            </label>
            <input
              type="text"
              value={recSupplier}
              onChange={(e) => setRecSupplier(e.target.value)}
              placeholder={t.expenses.supplierPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-stone-800 dark:text-stone-200 pt-1">
            <input
              type="checkbox"
              checked={recActive}
              onChange={(e) => setRecActive(e.target.checked)}
              className="w-4 h-4 rounded accent-[#3B2314]"
            />
            <span>{t.expenses.activeToggleLabel}</span>
          </label>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              disabled={savingRec}
              onClick={() => setRecSheetOpen(false)}
              className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingRec}
              className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {savingRec ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Delete Recurring Sheet */}
      <BottomSheet
        open={Boolean(deleteRecTarget)}
        title={t.expenses.deleteRecurringTitle}
        onClose={() => setDeleteRecTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300">
            {t.expenses.deleteRecurringDesc}
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={deletingRec}
              onClick={() => setDeleteRecTarget(null)}
              className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="button"
              disabled={deletingRec}
              onClick={() => void handleConfirmDeleteRecurring()}
              className="w-full min-h-[48px] rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-sm font-semibold disabled:opacity-60"
            >
              {deletingRec ? t.common.loading : t.common.delete}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Add / Edit Category Sheet */}
      <BottomSheet
        open={catSheetOpen}
        title={editingCat ? t.expenses.editCategory : t.expenses.addCategory}
        onClose={() => setCatSheetOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveCategory(e)} className="space-y-3.5">
          {catSheetError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {catSheetError}
            </div>
          )}
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.categoryNameArLabel}
            </label>
            <input
              type="text"
              required
              value={catAr}
              onChange={(e) => setCatAr(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.categoryNameEnLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              value={catEn}
              onChange={(e) => setCatEn(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.expenses.categoryNameFrLabel}
            </label>
            <input
              type="text"
              dir="ltr"
              value={catFr}
              onChange={(e) => setCatFr(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm"
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              disabled={savingCat}
              onClick={() => setCatSheetOpen(false)}
              className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingCat}
              className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold disabled:opacity-60"
            >
              {savingCat ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
