import {
  AlertTriangle,
  CheckCircle2,
  Coffee,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {WorkerInventorySheet} from '../components/WorkerInventorySheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {createOrderTransaction, OrderCreationResult} from '../services/orderService';
import {InventoryItem, Product, ProductCategory} from '../types/models';
import {getLocalizedName} from '../utils/formatters';
import {convertUnit, roundQty, roundTND} from '../utils/units';

interface WorkerPOSPageProps {
  products: Product[];
  categories: ProductCategory[];
  inventoryItems: InventoryItem[];
  loading: boolean;
  error?: Error | null;
}

export const WorkerPOSPage: React.FC<WorkerPOSPageProps> = ({
  products,
  categories,
  inventoryItems,
  loading,
  error,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user} = useAuth();
  const isOnline = useOnlineStatus();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [cart, setCart] = useState<Map<string, number>>(new Map());
  const [note, setNote] = useState('');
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
    setErrorMsg(null);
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
    if (cartLines.length + uniqueIngredientIds.size + 6 > 20) {
      setErrorMsg(t.pos.orderSplitRequiredError);
      return;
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
        note
      );
      setCart(new Map());
      setNote('');
      setCartSheetOpen(false);
      setLastOrderResult(result);
    } catch {
      setErrorMsg(t.auth.errors.unknown);
    } finally {
      setSubmitting(false);
    }
  };

  const isCartAtDistinctLimit = cart.size >= 7;

  const renderCartBody = () => (
    <div className="space-y-4">
      {isCartAtDistinctLimit && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t.pos.maxCartItemsWarning}</span>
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
                disabled={submitting}
                onClick={() => void handleConfirmOrder()}
                className="flex-1 min-h-[50px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-bold hover:opacity-95 transition-opacity disabled:opacity-60"
              >
                {submitting ? t.pos.confirmingOrder : t.pos.confirmOrder}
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
        <div className="flex items-center gap-2">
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
            {t.paymentCashOnly}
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
    </div>
  );
};
