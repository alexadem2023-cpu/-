import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Coffee,
  CreditCard,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {WorkerInventorySheet} from '../components/WorkerInventorySheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {createCustomer} from '../services/customerService';
import {createOrderTransaction, OrderCreationResult} from '../services/orderService';
import {
  CafeAttendanceSettings,
  CustomerAccount,
  InventoryItem,
  OrderPaymentMethod,
  Product,
  ProductCategory,
} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {getLocalizedName} from '../utils/formatters';
import {convertUnit, roundQty, roundTND} from '../utils/units';

interface WorkerPOSPageProps {
  products: Product[];
  categories: ProductCategory[];
  inventoryItems: InventoryItem[];
  customers?: CustomerAccount[];
  cafeSettings?: CafeAttendanceSettings;
  onOpenCustomers?: () => void;
  loading: boolean;
  error?: Error | null;
}

export const WorkerPOSPage: React.FC<WorkerPOSPageProps> = ({
  products,
  categories,
  inventoryItems,
  customers = [],
  cafeSettings,
  onOpenCustomers,
  loading,
  error,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user} = useAuth();
  const isOnline = useOnlineStatus();
  const isAdmin = user?.role === 'admin';

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [cart, setCart] = useState<Map<string, number>>(new Map());
  const [note, setNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<OrderPaymentMethod>('cash');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [quickName, setQuickName] = useState('');
  const [quickPhone, setQuickPhone] = useState('');
  const [quickLimit, setQuickLimit] = useState('50');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [savingQuickCustomer, setSavingQuickCustomer] = useState(false);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const [materialsSheetOpen, setMaterialsSheetOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastOrderResult, setLastOrderResult] = useState<OrderCreationResult | null>(
    null
  );

  useEffect(() => {
    if (
      selectedCategoryId !== 'all' &&
      !categories.some((c) => c.id === selectedCategoryId)
    ) {
      setSelectedCategoryId('all');
    }
  }, [categories, selectedCategoryId]);

  const lowMaterialsCount = useMemo(
    () => inventoryItems.filter((i) => i.currentQty <= i.minThreshold).length,
    [inventoryItems]
  );

  const indebtedCustomersCount = useMemo(
    () => customers.filter((c) => c.currentDebt > 0.001).length,
    [customers]
  );

  const activeCustomers = useMemo(
    () => customers.filter((c) => c.status === 'active'),
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return activeCustomers;
    return activeCustomers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [activeCustomers, customerSearch]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  useEffect(() => {
    if (!selectedCustomerId) return;
    const match = customers.find((c) => c.id === selectedCustomerId);
    if (!match || match.status !== 'active') {
      setSelectedCustomerId('');
    }
  }, [customers, selectedCustomerId]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

  const filteredProducts = useMemo(() => {
    if (selectedCategoryId === 'all') return activeProducts;
    return activeProducts.filter((p) => p.categoryId === selectedCategoryId);
  }, [activeProducts, selectedCategoryId]);

  const productMap = useMemo(
    () => new Map(activeProducts.map((p) => [p.id, p])),
    [activeProducts]
  );

  const inventoryMap = useMemo(
    () => new Map(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems]
  );

  const cartLines = useMemo(() => {
    const lines: {product: Product; quantity: number; lineTotal: number}[] = [];
    cart.forEach((quantity, productId) => {
      const product = productMap.get(productId);
      if (product && quantity > 0) {
        lines.push({
          product,
          quantity,
          lineTotal: roundTND(product.price * quantity),
        });
      }
    });
    return lines;
  }, [cart, productMap]);

  const totalItemsCount = useMemo(
    () => cartLines.reduce((sum, l) => sum + l.quantity, 0),
    [cartLines]
  );

  const cartTotalAmount = useMemo(
    () => roundTND(cartLines.reduce((sum, l) => sum + l.lineTotal, 0)),
    [cartLines]
  );

  const creditProjectedDebt = useMemo(() => {
    if (!selectedCustomer) return 0;
    return roundTND(selectedCustomer.currentDebt + cartTotalAmount);
  }, [selectedCustomer, cartTotalAmount]);

  const isCreditOverLimit = useMemo(() => {
    if (paymentMethod !== 'credit' || !selectedCustomer) return false;
    return creditProjectedDebt > roundTND(selectedCustomer.creditLimit + 0.001);
  }, [paymentMethod, selectedCustomer, creditProjectedDebt]);

  // Check if current cart causes any ingredient shortage (warn only, never block sale)
  const lowStockWarnings = useMemo(() => {
    const demand = new Map<string, number>();
    for (const line of cartLines) {
      for (const r of line.product.recipe) {
        const mat = inventoryMap.get(r.itemId);
        if (!mat) continue;
        const neededInBase = convertUnit(r.quantity * line.quantity, r.unit, mat.unit);
        demand.set(mat.id, roundQty((demand.get(mat.id) || 0) + neededInBase));
      }
    }
    const shortages: string[] = [];
    demand.forEach((needed, itemId) => {
      const mat = inventoryMap.get(itemId);
      if (mat && mat.currentQty - needed < 0) {
        shortages.push(mat.name);
      }
    });
    return shortages;
  }, [cartLines, inventoryMap]);

  const hasLowRecipeStock = (product: Product): boolean => {
    for (const r of product.recipe) {
      const mat = inventoryMap.get(r.itemId);
      if (!mat) continue;
      const needed = convertUnit(r.quantity, r.unit, mat.unit);
      if (mat.currentQty < needed) return true;
    }
    return false;
  };

  useEffect(() => {
    if (!errorMsg) return;
    const timer = window.setTimeout(() => {
      setErrorMsg((prev) => (prev === errorMsg ? null : prev));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [errorMsg]);

  const addToCart = (productId: string) => {
    setLastOrderResult(null);
    if (!cart.has(productId) && cart.size >= 7) {
      setErrorMsg(t.pos.maxCartItemsWarning);
      return;
    }
    setErrorMsg(null);
    setCart((prev) => {
      const next = new Map(prev);
      next.set(productId, (next.get(productId) || 0) + 1);
      return next;
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setErrorMsg(null);
    setCart((prev) => {
      const next = new Map(prev);
      const current = next.get(productId) || 0;
      const updated = current + delta;
      if (updated <= 0) {
        next.delete(productId);
      } else {
        next.set(productId, Math.min(200, updated));
      }
      return next;
    });
  };

  const clearCart = () => {
    setCart(new Map());
    setNote('');
    setPaymentMethod('cash');
    setSelectedCustomerId('');
    setCustomerSearch('');
    setErrorMsg(null);
  };

  const openQuickAddCustomer = () => {
    if (!isAdmin) return;
    setQuickName('');
    setQuickPhone('');
    setQuickLimit(String(cafeSettings?.defaultCustomerCreditLimit ?? 50));
    setQuickError(null);
    setQuickAddOpen(true);
  };

  const handleQuickAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setQuickError(null);

    const trimmedName = quickName.trim();
    if (trimmedName.length < 2) {
      setQuickError(t.common.requiredField);
      return;
    }
    const parsedLimit = roundTND(Math.max(0, Number(quickLimit || '0')));
    const maxCap = Number(cafeSettings?.maxCustomerCreditLimit || 0);
    if (maxCap > 0 && parsedLimit > roundTND(maxCap + 0.001)) {
      setQuickError(`${t.customers.exceedsMaxCapError} (${formatCurrency(maxCap)})`);
      return;
    }

    setSavingQuickCustomer(true);
    try {
      const newId = await createCustomer(
        user,
        {
          fullName: trimmedName,
          phone: quickPhone.trim(),
          creditLimit: parsedLimit,
          status: 'active',
          note: '',
        },
        cafeSettings
      );
      setSelectedCustomerId(newId);
      setQuickAddOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'EXCEEDS_GLOBAL_CREDIT_LIMIT') {
        setQuickError(`${t.customers.exceedsMaxCapError} (${formatCurrency(maxCap)})`);
      } else {
        setQuickError(mapAppError(err, t));
      }
    } finally {
      setSavingQuickCustomer(false);
    }
  };

  const handleConfirmOrder = async () => {
    if (!user || cartLines.length === 0) return;

    const uniqueIngredientIds = new Set<string>();
    for (const line of cartLines) {
      for (const r of line.product.recipe) {
        if (r.itemId && Number(r.quantity) > 0) {
          uniqueIngredientIds.add(r.itemId);
        }
      }
    }
    const lookupOverhead = paymentMethod === 'credit' ? 9 : 4;
    if (
      cartLines.length + uniqueIngredientIds.size * 2 + lookupOverhead > 20 ||
      (paymentMethod === 'credit' && cartLines.length > 5)
    ) {
      setErrorMsg(
        paymentMethod === 'credit'
          ? t.pos.orderSplitCreditError
          : t.pos.orderSplitRequiredError
      );
      return;
    }

    if (paymentMethod === 'credit') {
      if (!isOnline) {
        setErrorMsg(t.pos.creditRequiresOnlineError);
        return;
      }
      if (cartTotalAmount <= 0) {
        setErrorMsg(t.pos.creditZeroAmountError);
        return;
      }
      if (!selectedCustomer) {
        setErrorMsg(t.pos.creditCustomerRequiredError);
        return;
      }
      if (selectedCustomer.status !== 'active') {
        setErrorMsg(t.pos.customerBlockedError);
        return;
      }
      if (isCreditOverLimit) {
        setErrorMsg(t.pos.creditLimitExceededError);
        return;
      }
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await createOrderTransaction(
        user,
        cartLines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
        })),
        note,
        paymentMethod === 'credit'
          ? {paymentMethod: 'credit', customerId: selectedCustomer?.id}
          : {paymentMethod: 'cash'}
      );
      setCart(new Map());
      setNote('');
      setPaymentMethod('cash');
      setSelectedCustomerId('');
      setCustomerSearch('');
      setCartSheetOpen(false);
      setLastOrderResult(result);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const isCartAtDistinctLimit = cart.size >= 7;
  const isCreditDistinctExceeded = paymentMethod === 'credit' && cartLines.length > 5;

  const renderCartBody = () => (
    <div className="space-y-4">
      {(isCartAtDistinctLimit || isCreditDistinctExceeded) && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {isCreditDistinctExceeded
              ? t.pos.orderSplitCreditError
              : t.pos.maxCartItemsWarning}
          </span>
        </div>
      )}
      {cartLines.length === 0 ? (
        <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.pos.emptyCart}
        </p>
      ) : (
        <>
          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {cartLines.map(({product, quantity, lineTotal}) => (
              <div
                key={product.id}
                className="py-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {getLocalizedName(product, language)}
                  </p>
                  <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                    {formatCurrency(product.price)} × {quantity} ={' '}
                    <strong className="text-stone-800 dark:text-stone-200">
                      {formatCurrency(lineTotal)}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCartQty(product.id, -1)}
                    aria-label="-"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-7 text-center text-sm font-bold font-mono-tabular">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(product.id, 1)}
                    aria-label="+"
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {lowStockWarnings.length > 0 && (
            <div className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t.pos.lowStockWarningTitle}</span>
              </div>
              <p className="text-xs text-amber-800 dark:text-amber-300">
                {lowStockWarnings.join(' · ')} — {t.pos.lowStockWarningDesc}
              </p>
            </div>
          )}

          {/* Payment Method Segmented Selector */}
          <div className="space-y-2.5 pt-1">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.pos.paymentMethodLabel}
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('cash');
                  setErrorMsg(null);
                }}
                className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  paymentMethod === 'cash'
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <Banknote className="w-4 h-4 shrink-0" />
                <span>{t.pos.payCashOption}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod('credit');
                  setErrorMsg(null);
                }}
                className={`min-h-[42px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  paymentMethod === 'credit'
                    ? 'bg-[#3B2314] dark:bg-amber-600 text-white shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span>{t.pos.payCreditOption}</span>
              </button>
            </div>

            {paymentMethod === 'credit' && (
              <div className="space-y-2.5 pt-1">
                {!isOnline && (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-2">
                    <WifiOff className="w-4 h-4 shrink-0" />
                    <span>{t.pos.creditRequiresOnlineError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                    {t.pos.selectCustomerLabel}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={openQuickAddCustomer}
                      className="text-xs font-bold text-[#3B2314] dark:text-amber-400 inline-flex items-center gap-1 hover:underline"
                    >
                      <UserPlus className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.pos.quickAddCustomerButton}</span>
                    </button>
                  )}
                </div>

                {activeCustomers.length === 0 ? (
                  <p className="rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 p-3 text-xs text-stone-600 dark:text-stone-400">
                    {t.pos.noActiveCustomersHint}
                  </p>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                      <input
                        type="text"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        placeholder={t.pos.searchCustomerPlaceholder}
                        className="w-full min-h-[38px] ps-8 pe-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                      />
                    </div>

                    <div className="max-h-40 overflow-y-auto space-y-1.5 pe-0.5">
                      {filteredCustomers.map((cust) => {
                        const available = roundTND(
                          Math.max(0, cust.creditLimit - cust.currentDebt)
                        );
                        const isSelected = cust.id === selectedCustomerId;
                        const wouldExceed =
                          roundTND(cust.currentDebt + cartTotalAmount) >
                          roundTND(cust.creditLimit + 0.001);
                        return (
                          <button
                            key={cust.id}
                            type="button"
                            onClick={() => {
                              setSelectedCustomerId(cust.id);
                              setErrorMsg(null);
                            }}
                            className={`w-full text-start rounded-xl border px-3 py-2 text-xs transition-colors flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'border-[#3B2314] dark:border-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
                                : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 hover:bg-stone-50 dark:hover:bg-stone-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-stone-900 dark:text-stone-100 truncate">
                                {cust.fullName}
                              </p>
                              <p className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
                                {t.pos.currentDebtShort}: {formatCurrency(cust.currentDebt)} /{' '}
                                {formatCurrency(cust.creditLimit)}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-bold font-mono-tabular shrink-0 ${
                                wouldExceed
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {t.pos.availableCreditShort}: {formatCurrency(available)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}

                {selectedCustomer && isCreditOverLimit && (
                  <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {t.pos.creditLimitExceededError} ({formatCurrency(creditProjectedDebt)} /{' '}
                      {formatCurrency(selectedCustomer.creditLimit)})
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1">
              {t.pos.noteLabel} ({t.common.optional})
            </label>
            <input
              type="text"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.pos.notePlaceholder}
              className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 flex items-start gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-3">
            <div className="flex items-center justify-between text-base font-bold">
              <span>{t.pos.totalLabel}</span>
              <span className="font-mono-tabular text-xl text-[#3B2314] dark:text-amber-400">
                {formatCurrency(cartTotalAmount)}
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={clearCart}
                aria-label={t.common.delete}
                className="min-h-[50px] min-w-[50px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="w-5 h-5" />
              </button>
              <button
                type="button"
                disabled={
                  submitting ||
                  (paymentMethod === 'credit' &&
                    (!isOnline || !selectedCustomer || isCreditOverLimit || cartTotalAmount <= 0))
                }
                onClick={() => void handleConfirmOrder()}
                className={`flex-1 min-h-[50px] rounded-xl text-white text-sm font-bold hover:opacity-95 transition-opacity disabled:opacity-50 ${
                  paymentMethod === 'credit'
                    ? 'bg-amber-700 dark:bg-amber-600'
                    : 'bg-[#3B2314] dark:bg-amber-600'
                }`}
              >
                {submitting
                  ? t.pos.confirmingOrder
                  : paymentMethod === 'credit'
                    ? t.pos.confirmCreditOrder
                    : t.pos.confirmOrder}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {t.pos.title}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenCustomers && (
            <button
              type="button"
              onClick={onOpenCustomers}
              className="min-h-[38px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 inline-flex items-center gap-1.5"
            >
              <Users className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />
              <span>{t.nav.customers}</span>
              {indebtedCustomersCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-mono-tabular">
                  {indebtedCustomersCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMaterialsSheetOpen(true)}
            className="min-h-[38px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 inline-flex items-center gap-1.5"
          >
            <Package className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />
            <span>{t.pos.viewMaterialsButton}</span>
            <span className="px-1.5 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 text-[11px] font-mono-tabular">
              {inventoryItems.length}
            </span>
            {lowMaterialsCount > 0 && (
              <span
                className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                aria-hidden="true"
              />
            )}
          </button>
          <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
            {t.pos.payCashOption} / {t.pos.payCreditOption}
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-start gap-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.pos.dataSyncError}</span>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex items-start gap-2.5 text-xs font-medium text-amber-900 dark:text-amber-200"
        >
          <WifiOff className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.pos.offlineModePosNotice}</span>
        </div>
      )}

      {lastOrderResult && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 space-y-1"
        >
          <div className="flex flex-wrap items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {t.pos.orderSuccessPrefix} #{lastOrderResult.orderNumber} ·{' '}
              <span className="font-mono-tabular">
                {formatCurrency(lastOrderResult.totalAmount)}
              </span>
            </span>
            {lastOrderResult.paymentMethod === 'credit' && (
              <span className="px-2 py-0.5 rounded-md bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-[11px] font-semibold">
                {t.pos.creditSaleBadge}
                {lastOrderResult.customerName ? ` · ${lastOrderResult.customerName}` : ''}
              </span>
            )}
            {lastOrderResult.isOfflineOrder && (
              <span className="px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-[11px] font-semibold">
                {t.pos.offlineOrderBadge}
              </span>
            )}
          </div>
          {lastOrderResult.negativeStockItems.length > 0 && (
            <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
              {t.pos.lowStockWarningTitle}: {lastOrderResult.negativeStockItems.join(' · ')}
            </p>
          )}
        </div>
      )}

      {errorMsg && (
        <>
          <div
            role="alert"
            aria-live="assertive"
            className="fixed top-4 inset-x-4 z-50 max-w-md mx-auto rounded-2xl border-2 border-rose-500 bg-rose-600 text-white shadow-2xl px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              aria-label={t.common.close}
              className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg bg-white/15 hover:bg-white/25 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        </>
      )}

      <div className="lg:grid lg:grid-cols-12 lg:gap-6 items-start">
        {/* Left/Main: Category tabs + Big 1-handed Product Tap Grid */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4">
          {categories.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategoryId('all')}
                className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCategoryId === 'all'
                    ? 'bg-[#3B2314] text-white dark:bg-amber-600'
                    : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300'
                }`}
              >
                {t.common.all}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    selectedCategoryId === cat.id
                      ? 'bg-[#3B2314] text-white dark:bg-amber-600'
                      : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300'
                  }`}
                >
                  {getLocalizedName(cat, language)}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
              {t.common.loading}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              {t.pos.emptyProducts}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pb-20 lg:pb-0">
              {filteredProducts.map((product) => {
                const inCartQty = cart.get(product.id) || 0;
                const lowStock = hasLowRecipeStock(product);
                const blockedByLimit = isCartAtDistinctLimit && inCartQty === 0;
                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addToCart(product.id)}
                    className={`relative text-start rounded-2xl border p-3.5 min-h-[116px] flex flex-col justify-between transition-all active:scale-[0.98] ${
                      inCartQty > 0
                        ? 'border-[#3B2314] dark:border-amber-500 bg-amber-50/40 dark:bg-amber-950/20'
                        : blockedByLimit
                          ? 'border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-900/60 opacity-60'
                          : 'border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 hover:border-amber-700/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-[#3B2314] dark:text-amber-500 flex items-center justify-center overflow-hidden shrink-0">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt={getLocalizedName(product, language)}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Coffee className="w-5 h-5" />
                        )}
                      </div>

                      {inCartQty > 0 ? (
                        <span className="min-w-[26px] h-[26px] px-1.5 rounded-full bg-[#3B2314] dark:bg-amber-600 text-white text-xs font-bold font-mono-tabular flex items-center justify-center">
                          {inCartQty}
                        </span>
                      ) : lowStock ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      ) : null}
                    </div>

                    <div className="mt-2.5 space-y-0.5 w-full">
                      <p className="text-sm font-bold text-stone-900 dark:text-stone-100 line-clamp-2 leading-snug">
                        {getLocalizedName(product, language)}
                      </p>
                      <p className="text-sm font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                        {formatCurrency(product.price)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Sticky Cart Panel */}
        <aside className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-6 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-stone-100 dark:border-stone-800">
            <h2 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              {t.pos.cartTitle}
            </h2>
            <span className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
              {totalItemsCount} {t.pos.itemsCountLabel} · {cartLines.length}/7
            </span>
          </div>
          {renderCartBody()}
        </aside>
      </div>

      {/* Mobile Floating Thumb-Zone Cart Bar */}
      {totalItemsCount > 0 && (
        <div className="lg:hidden fixed bottom-[72px] inset-x-4 z-30">
          <button
            type="button"
            onClick={() => setCartSheetOpen(true)}
            className="w-full min-h-[54px] px-4 rounded-2xl bg-[#3B2314] dark:bg-amber-600 text-white shadow-xl flex items-center justify-between gap-3"
          >
            <span className="flex items-center gap-2.5 text-sm font-bold">
              <ShoppingBag className="w-5 h-5" />
              <span>{t.pos.cartTitle}</span>
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-xs font-mono-tabular">
                {totalItemsCount}
              </span>
            </span>

            <span className="text-base font-bold font-mono-tabular">
              {formatCurrency(cartTotalAmount)}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Cart Sheet */}
      <BottomSheet
        open={cartSheetOpen}
        title={t.pos.cartTitle}
        onClose={() => setCartSheetOpen(false)}
      >
        {renderCartBody()}
      </BottomSheet>

      {/* Read-only Raw Materials & Stock Sheet */}
      <WorkerInventorySheet
        open={materialsSheetOpen}
        items={inventoryItems}
        error={error}
        onClose={() => setMaterialsSheetOpen(false)}
      />

      {/* Quick Add Customer Sheet (Admin POS shortcut) */}
      <BottomSheet
        open={quickAddOpen}
        title={t.customers.addCustomer}
        onClose={() => setQuickAddOpen(false)}
      >
        <form onSubmit={(e) => void handleQuickAddCustomer(e)} className="space-y-4">
          {quickError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{quickError}</span>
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
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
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
              value={quickPhone}
              onChange={(e) => setQuickPhone(e.target.value)}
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
              required
              dir="ltr"
              value={quickLimit}
              onChange={(e) => setQuickLimit(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              disabled={savingQuickCustomer}
              onClick={() => setQuickAddOpen(false)}
              className="flex-1 min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-semibold text-stone-700 dark:text-stone-300"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={savingQuickCustomer}
              className="flex-1 min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-bold hover:opacity-95 disabled:opacity-60"
            >
              {savingQuickCustomer ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
