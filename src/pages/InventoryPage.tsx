import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Coffee,
  Pencil,
  Plus,
  Scale,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {ConsumptionRulesSheet} from '../components/ConsumptionRulesSheet';
import {InventoryFormSheet} from '../components/InventoryFormSheet';
import {ProductWasteSheet} from '../components/ProductWasteSheet';
import {StockActionMode, StockActionSheet} from '../components/StockActionSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  adjustInventoryQty,
  createInventoryItem,
  deleteInventoryItem,
  fetchStockMovementsPage,
  recordSupply,
  recordWaste,
  updateInventoryItem,
} from '../services/inventoryService';
import {
  AdjustmentInput,
  InventoryItem,
  InventoryItemInput,
  Product,
  ProductCategory,
  StockMovement,
  SupplyInput,
  WasteInput,
} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';
import {formatQty} from '../utils/units';

interface InventoryPageProps {
  items: InventoryItem[];
  movements: StockMovement[];
  products?: Product[];
  categories?: ProductCategory[];
  loading: boolean;
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  items,
  movements,
  products = [],
  categories = [],
  loading,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();

  const [viewMode, setViewMode] = useState<'items' | 'movements'>('items');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    item: InventoryItem;
    mode: StockActionMode;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);
  const [productWasteOpen, setProductWasteOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [busyDelete, setBusyDelete] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cafeId = adminUser?.cafeId || '';
  const [pagedMovements, setPagedMovements] = useState<StockMovement[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [loadingMoreMovements, setLoadingMoreMovements] = useState(false);
  const [hasMoreMovements, setHasMoreMovements] = useState(false);
  const [movementsCursor, setMovementsCursor] = useState<unknown | null>(null);

  const loadMovementsFirstPage = useCallback(async () => {
    if (!cafeId) {
      setPagedMovements([]);
      setHasMoreMovements(false);
      setLoadingMovements(false);
      return;
    }
    setLoadingMovements(true);
    setErrorMsg(null);
    try {
      const res = await fetchStockMovementsPage({
        cafeId,
        pageSize: 40,
        cursor: null,
      });
      setPagedMovements(res.items);
      setHasMoreMovements(res.hasMore);
      setMovementsCursor(res.lastDoc);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingMovements(false);
    }
  }, [cafeId, t]);

  useEffect(() => {
    if (viewMode === 'movements') {
      void loadMovementsFirstPage();
    }
  }, [viewMode, loadMovementsFirstPage, movements.length]);

  const handleLoadMoreMovements = async () => {
    if (!cafeId || !hasMoreMovements || loadingMoreMovements) return;
    setLoadingMoreMovements(true);
    setErrorMsg(null);
    try {
      const res = await fetchStockMovementsPage({
        cafeId,
        pageSize: 40,
        cursor: movementsCursor,
      });
      setPagedMovements((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...res.items.filter((i) => !seen.has(i.id))];
      });
      setHasMoreMovements(res.hasMore);
      setMovementsCursor(res.lastDoc);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingMoreMovements(false);
    }
  };

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const filteredItems = lowStockOnly
    ? items.filter((it) => it.currentQty <= it.minThreshold)
    : items;

  const lowStockCount = items.filter((it) => it.currentQty <= it.minThreshold).length;

  const handleCreate = async (input: InventoryItemInput) => {
    if (!adminUser) return;
    await createInventoryItem(adminUser, input);
    showToast(t.inventory.createdSuccess);
  };

  const handleUpdate = async (item: InventoryItem, input: InventoryItemInput) => {
    if (!adminUser) return;
    await updateInventoryItem(adminUser, item, input);
    showToast(t.inventory.updatedSuccess);
  };

  const handleSupply = async (item: InventoryItem, input: SupplyInput) => {
    if (!adminUser) return;
    await recordSupply(adminUser, item, input);
    showToast(t.inventory.supplySuccess);
  };

  const handleWaste = async (item: InventoryItem, input: WasteInput) => {
    if (!adminUser) return;
    await recordWaste(adminUser, item, input);
    showToast(t.inventory.wasteSuccess);
  };

  const handleAdjust = async (item: InventoryItem, input: AdjustmentInput) => {
    if (!adminUser) return;
    await adjustInventoryQty(adminUser, item, input);
    showToast(t.inventory.adjustSuccess);
  };

  const handleDelete = async () => {
    if (!adminUser || !deleteTarget) return;
    setBusyDelete(true);
    setErrorMsg(null);
    try {
      await deleteInventoryItem(adminUser, deleteTarget);
      setDeleteTarget(null);
      showToast(t.inventory.deletedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
      setDeleteTarget(null);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.inventory.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.inventory.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {products.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="min-h-[48px] px-4 flex items-center justify-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
              >
                <Scale className="w-4 h-4 shrink-0" />
                <span>{t.products.consumptionRulesButton}</span>
              </button>

              <button
                type="button"
                onClick={() => setProductWasteOpen(true)}
                className="min-h-[48px] px-4 flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 text-sm font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors whitespace-nowrap"
              >
                <Coffee className="w-4 h-4 shrink-0" />
                <span>{t.inventory.productWasteButton}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setFormOpen(true);
            }}
            className="min-h-[48px] px-5 flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t.inventory.addItem}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200"
        >
          {feedback}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Segmented View Tabs & Low Stock Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800">
          <button
            type="button"
            onClick={() => setViewMode('items')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'items'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            {t.nav.inventory} ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('movements')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'movements'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            {t.inventory.movementsTitle} ({movements.length})
          </button>
        </div>

        {viewMode === 'items' && lowStockCount > 0 && (
          <button
            type="button"
            onClick={() => setLowStockOnly((prev) => !prev)}
            className={`min-h-[40px] px-3.5 inline-flex items-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
              lowStockOnly
                ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                : 'border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>
              {t.inventory.lowStockBadge} ({lowStockCount})
            </span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : viewMode === 'items' ? (
        filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-3">
            <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
              {t.inventory.emptyTitle}
            </p>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {t.inventory.emptyDesc}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredItems.map((item) => {
              const isNegative = item.currentQty < 0;
              const isLow = item.currentQty <= item.minThreshold;
              return (
                <article
                  key={item.id}
                  className={`rounded-2xl border p-4 space-y-3 bg-white dark:bg-stone-900 ${
                    isNegative
                      ? 'border-rose-300 dark:border-rose-800'
                      : isLow
                      ? 'border-amber-300 dark:border-amber-700'
                      : 'border-stone-200 dark:border-stone-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {item.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                        {t.inventory.unitCostLabel}: {formatCurrency(item.unitCost)} / {item.unit}
                      </p>
                    </div>

                    <div className="text-end shrink-0">
                      <p
                        dir="ltr"
                        className={`text-lg font-bold font-mono-tabular ${
                          isNegative
                            ? 'text-rose-700 dark:text-rose-400'
                            : isLow
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-stone-900 dark:text-stone-100'
                        }`}
                      >
                        {formatQty(item.currentQty, item.unit)} {item.unit}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400 font-mono-tabular">
                        {t.inventory.minThresholdLabel}: {formatQty(item.minThreshold, item.unit)}
                      </p>
                    </div>
                  </div>

                  {(isNegative || isLow) && (
                    <div
                      className={`flex items-center gap-1.5 text-xs font-semibold ${
                        isNegative
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isNegative ? t.inventory.negativeStockBadge : t.inventory.lowStockBadge}
                      </span>
                    </div>
                  )}

                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActionTarget({item, mode: 'supply'})}
                        className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors"
                      >
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span>{t.inventory.recordSupply}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActionTarget({item, mode: 'waste'})}
                        className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors"
                      >
                        <ArrowDownCircle className="w-3.5 h-3.5" />
                        <span>{t.inventory.recordWaste}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setActionTarget({item, mode: 'adjustment'})}
                        aria-label={t.inventory.adjustStock}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-200/70 dark:hover:bg-stone-700 transition-colors"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem(item);
                          setFormOpen(true);
                        }}
                        aria-label={t.common.edit}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={t.common.delete}
                        className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : loadingMovements && pagedMovements.length === 0 ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : (pagedMovements.length > 0 ? pagedMovements : movements).length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.inventory.noMovements}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-stone-100 dark:divide-stone-800">
            {(pagedMovements.length > 0 ? pagedMovements : movements).map((m) => {
              const isPositive = m.quantityDelta > 0;
              return (
                <div key={m.id} className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold text-stone-900 dark:text-stone-100">
                        {m.itemName}
                      </span>
                      <span aria-hidden="true" className="text-stone-400">·</span>
                      <span className="text-xs font-medium text-amber-800 dark:text-amber-400">
                        {t.inventory.movementTypes[m.type]}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      @{m.performedByUsername} · {formatDateTime(m.createdAt, language)}
                      {m.supplier ? ` · ${m.supplier}` : ''}
                      {m.reason ? ` · ${m.reason}` : ''}
                    </p>
                  </div>

                  <div className="text-end shrink-0">
                    <p
                      dir="ltr"
                      className={`text-sm font-bold font-mono-tabular ${
                        isPositive
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {formatQty(m.quantityDelta, m.unit)} {m.unit}
                    </p>
                    {m.totalCost > 0 && (
                      <p className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                        {formatCurrency(m.totalCost)}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {hasMoreMovements && (
            <div className="flex justify-center">
              <button
                type="button"
                disabled={loadingMoreMovements}
                onClick={() => void handleLoadMoreMovements()}
                className="min-h-[44px] px-5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-60"
              >
                {loadingMoreMovements ? t.common.loadingMore : t.common.loadMore}
              </button>
            </div>
          )}
        </div>
      )}

      <InventoryFormSheet
        open={formOpen}
        editingItem={editingItem}
        onClose={() => setFormOpen(false)}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <StockActionSheet
        open={!!actionTarget}
        mode={actionTarget?.mode || 'supply'}
        item={actionTarget?.item || null}
        onClose={() => setActionTarget(null)}
        onSupply={handleSupply}
        onWaste={handleWaste}
        onAdjust={handleAdjust}
      />

      <ProductWasteSheet
        open={productWasteOpen}
        products={products}
        inventoryItems={items}
        onClose={() => setProductWasteOpen(false)}
        onRecorded={() => showToast(t.inventory.productWasteSuccess)}
      />

      <ConsumptionRulesSheet
        open={rulesOpen}
        products={products}
        categories={categories}
        inventoryItems={items}
        onClose={() => setRulesOpen(false)}
        onApplied={(msg) => showToast(msg)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t.inventory.deleteConfirmTitle}
        description={t.inventory.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        danger
        loading={busyDelete}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
