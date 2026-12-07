import {Check, Layers, Scale, X} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {applyIngredientRuleBatch, ProductRecipePatch} from '../services/productService';
import {InventoryItem, InventoryUnit, Product, ProductCategory} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {getLocalizedName} from '../utils/formatters';
import {
  calculateYieldPerServing,
  convertUnit,
  formatQty,
  getCompatibleUnits,
  getDefaultRecipeUnit,
  inferYieldFromServing,
  roundQty,
  roundTND,
} from '../utils/units';
import {BottomSheet} from './BottomSheet';

interface ConsumptionRulesSheetProps {
  open: boolean;
  products: Product[];
  categories: ProductCategory[];
  inventoryItems: InventoryItem[];
  onClose: () => void;
  onApplied: (message: string) => void;
}

interface CategoryRuleDraft {
  mode: 'per_batch' | 'per_unit';
  servingsPerUnit: string;
  batchQty: string;
  batchUnit: InventoryUnit;
  perUnitQty: string;
  perUnitUnit: InventoryUnit;
}

export const ConsumptionRulesSheet: React.FC<ConsumptionRulesSheetProps> = ({
  open,
  products,
  categories,
  inventoryItems,
  onClose,
  onApplied,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();

  const [activeTab, setActiveTab] = useState<'category' | 'batch'>('category');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Tab 1: Category Rules (e.g., Sugar boxes per Coffee / Tea / Juice)
  const [catItemId, setCatItemId] = useState('');
  const [catEntryMode, setCatEntryMode] = useState<'per_batch' | 'per_unit'>('per_batch');
  const [catDrafts, setCatDrafts] = useState<Record<string, CategoryRuleDraft>>({});

  // Tab 2: Batch Yield Rule (e.g., 1 kg coffee beans = 80 coffees)
  const [batchItemId, setBatchItemId] = useState('');
  const [batchQty, setBatchQty] = useState('1');
  const [batchUnit, setBatchUnit] = useState<InventoryUnit>('kg');
  const [batchServings, setBatchServings] = useState('80');
  const [batchCategoryFilter, setBatchCategoryFilter] = useState<string>('all');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  const inventoryMap = useMemo(
    () => new Map(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems]
  );

  // Pick smart defaults when opening
  useEffect(() => {
    if (!open || inventoryItems.length === 0) return;
    setError('');

    const sugarCandidate =
      inventoryItems.find((i) => /سكر|sugar|sucre/i.test(i.name)) || inventoryItems[0];
    const coffeeCandidate =
      inventoryItems.find((i) => /بن|قهوة|coffee|caf[eé]/i.test(i.name)) || inventoryItems[0];

    setCatItemId(sugarCandidate.id);
    setBatchItemId(coffeeCandidate.id);
    setBatchQty('1');
    setBatchUnit(coffeeCandidate.unit);
    setBatchServings('80');
    setBatchCategoryFilter('all');
  }, [open, inventoryItems]);

  // Populate category drafts whenever selected material changes
  useEffect(() => {
    if (!open || !catItemId) return;
    const mat = inventoryMap.get(catItemId);
    if (!mat) return;

    const nextDrafts: Record<string, CategoryRuleDraft> = {};
    for (const cat of categories) {
      const catProducts = products.filter((p) => p.categoryId === cat.id);
      const matchingEntries = catProducts
        .map((p) => p.recipe.find((r) => r.itemId === catItemId))
        .filter((r): r is NonNullable<typeof r> => !!r);

      if (matchingEntries.length > 0) {
        const first = matchingEntries[0];
        const inferred = inferYieldFromServing(first.quantity, first.unit, mat.unit);
        nextDrafts[cat.id] = {
          mode: inferred ? 'per_batch' : 'per_unit',
          servingsPerUnit: inferred ? String(inferred.servingsCount) : '',
          batchQty: inferred ? String(inferred.batchQty) : '1',
          batchUnit: inferred ? inferred.batchUnit : mat.unit,
          perUnitQty: String(first.quantity),
          perUnitUnit: first.unit,
        };
      } else {
        nextDrafts[cat.id] = {
          mode: 'per_batch',
          servingsPerUnit: '',
          batchQty: '1',
          batchUnit: mat.unit,
          perUnitQty: '',
          perUnitUnit: getDefaultRecipeUnit(mat.unit),
        };
      }
    }
    setCatDrafts(nextDrafts);
  }, [open, catItemId, categories, products, inventoryMap]);

  // Keep batch unit synced & pre-select matching products for Batch tab
  useEffect(() => {
    if (!open || !batchItemId) return;
    const mat = inventoryMap.get(batchItemId);
    if (!mat) return;
    setBatchUnit(mat.unit);

    const scopedProducts =
      batchCategoryFilter === 'all'
        ? products
        : products.filter((p) => p.categoryId === batchCategoryFilter);

    const alreadyUsing = scopedProducts
      .filter((p) => p.recipe.some((r) => r.itemId === batchItemId))
      .map((p) => p.id);

    setSelectedProductIds(
      alreadyUsing.length > 0 ? alreadyUsing : scopedProducts.map((p) => p.id)
    );
  }, [open, batchItemId, batchCategoryFilter, products, inventoryMap]);

  const selectedCatMaterial = inventoryMap.get(catItemId);
  const selectedBatchMaterial = inventoryMap.get(batchItemId);

  const batchComputed = useMemo(() => {
    if (!selectedBatchMaterial) return {quantity: 0, unit: 'g' as InventoryUnit, costPerUnit: 0};
    const res = calculateYieldPerServing(
      Number(batchQty) || 0,
      batchUnit,
      Number(batchServings) || 0,
      selectedBatchMaterial.unit
    );
    const inStockUnit = convertUnit(res.quantity, res.unit, selectedBatchMaterial.unit);
    return {
      ...res,
      costPerUnit: roundTND(inStockUnit * selectedBatchMaterial.unitCost),
    };
  }, [selectedBatchMaterial, batchQty, batchUnit, batchServings]);

  const batchScopedProducts = useMemo(() => {
    if (batchCategoryFilter === 'all') return products;
    return products.filter((p) => p.categoryId === batchCategoryFilter);
  }, [products, batchCategoryFilter]);

  const updateCatDraft = (catId: string, patch: Partial<CategoryRuleDraft>) => {
    setCatDrafts((prev) => {
      const current = prev[catId];
      if (!current) return prev;
      return {
        ...prev,
        [catId]: {...current, ...patch},
      };
    });
  };

  const resolveCategoryPatch = (
    catId: string,
    mat: InventoryItem
  ): {skip: boolean; quantity: number; unit: InventoryUnit} => {
    const draft = catDrafts[catId];
    if (!draft) return {skip: true, quantity: 0, unit: mat.unit};

    if (catEntryMode === 'per_batch') {
      const rawServings = draft.servingsPerUnit.trim();
      if (rawServings === '') return {skip: true, quantity: 0, unit: mat.unit};
      const servings = Number(rawServings);
      if (!Number.isFinite(servings) || servings <= 0) {
        return {skip: false, quantity: 0, unit: mat.unit};
      }
      const res = calculateYieldPerServing(
        Number(draft.batchQty) || 1,
        draft.batchUnit || mat.unit,
        servings,
        mat.unit
      );
      return {skip: false, quantity: res.quantity, unit: res.unit};
    }

    const rawQty = draft.perUnitQty.trim();
    if (rawQty === '') return {skip: true, quantity: 0, unit: draft.perUnitUnit};
    const qty = Number(rawQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      return {skip: false, quantity: 0, unit: draft.perUnitUnit};
    }
    return {skip: false, quantity: roundQty(qty), unit: draft.perUnitUnit};
  };

  const handleApplyCategoryRules = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !selectedCatMaterial) return;
    setError('');

    const patches: ProductRecipePatch[] = [];
    for (const cat of categories) {
      const resolved = resolveCategoryPatch(cat.id, selectedCatMaterial);
      if (resolved.skip) continue;
      const catProducts = products.filter((p) => p.categoryId === cat.id);
      for (const product of catProducts) {
        patches.push({
          product,
          quantity: resolved.quantity,
          unit: resolved.unit,
        });
      }
    }

    if (patches.length === 0) {
      setError(t.products.rulesNoChangesError);
      return;
    }

    setSubmitting(true);
    try {
      const changed = await applyIngredientRuleBatch({
        adminUser,
        itemId: selectedCatMaterial.id,
        patches,
        inventoryMap,
        summaryNote: `Updated category rules for "${selectedCatMaterial.name}"`,
      });
      onApplied(t.products.rulesAppliedSuccess.replace('{count}', String(changed)));
      onClose();
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApplyBatchRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !selectedBatchMaterial) return;
    setError('');

    if (batchComputed.quantity <= 0 || selectedProductIds.length === 0) {
      setError(t.common.requiredField);
      return;
    }

    const selectedSet = new Set(selectedProductIds);
    const patches: ProductRecipePatch[] = products
      .filter((p) => selectedSet.has(p.id))
      .map((product) => ({
        product,
        quantity: batchComputed.quantity,
        unit: batchComputed.unit,
      }));

    setSubmitting(true);
    try {
      const changed = await applyIngredientRuleBatch({
        adminUser,
        itemId: selectedBatchMaterial.id,
        patches,
        inventoryMap,
        summaryNote: `Batch yield rule for "${selectedBatchMaterial.name}" (${batchQty} ${batchUnit} / ${batchServings} units = ${batchComputed.quantity} ${batchComputed.unit})`,
      });
      onApplied(t.products.rulesAppliedSuccess.replace('{count}', String(changed)));
      onClose();
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const selectAllScoped = () => {
    setSelectedProductIds(batchScopedProducts.map((p) => p.id));
  };

  const clearAllScoped = () => {
    setSelectedProductIds([]);
  };

  return (
    <BottomSheet open={open} title={t.products.consumptionRulesTitle} onClose={onClose}>
      <div className="space-y-4">
        <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
          {t.products.consumptionRulesSubtitle}
        </p>

        {/* Segmented Mode Switch */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
          <button
            type="button"
            onClick={() => {
              setError('');
              setActiveTab('category');
            }}
            className={`min-h-[42px] px-2 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'category'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.products.categoryRulesTab}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setError('');
              setActiveTab('batch');
            }}
            className={`min-h-[42px] px-2 inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'batch'
                ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            <Scale className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t.products.batchYieldTab}</span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {inventoryItems.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500 dark:text-stone-400">
            {t.inventory.emptyTitle}
          </p>
        ) : activeTab === 'category' ? (
          <form onSubmit={(e) => void handleApplyCategoryRules(e)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.products.ingredientMaterial}
                </label>
                <select
                  value={catItemId}
                  onChange={(e) => setCatItemId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
                >
                  {inventoryItems.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.name} ({inv.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.products.entryModeLabel}
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800 min-h-[44px]">
                  <button
                    type="button"
                    onClick={() => setCatEntryMode('per_batch')}
                    className={`rounded-lg text-xs font-semibold transition-colors ${
                      catEntryMode === 'per_batch'
                        ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {t.products.entryModeByBatch}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCatEntryMode('per_unit')}
                    className={`rounded-lg text-xs font-semibold transition-colors ${
                      catEntryMode === 'per_unit'
                        ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                        : 'text-stone-600 dark:text-stone-400'
                    }`}
                  >
                    {t.products.entryModeDirect}
                  </button>
                </div>
              </div>
            </div>

            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              {catEntryMode === 'per_batch'
                ? t.products.categoryBatchHint
                : t.products.categoryDirectHint}
            </p>

            {categories.length === 0 ? (
              <p className="text-xs text-amber-700 dark:text-amber-300">
                {t.products.noCategoriesWarning}
              </p>
            ) : (
              <div className="divide-y divide-stone-200 dark:divide-stone-800 rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/30">
                {categories.map((cat) => {
                  const catProducts = products.filter((p) => p.categoryId === cat.id);
                  const draft = catDrafts[cat.id];
                  if (!draft || !selectedCatMaterial) return null;

                  const resolved = resolveCategoryPatch(cat.id, selectedCatMaterial);
                  const compatibleUnits = getCompatibleUnits(selectedCatMaterial.unit);

                  return (
                    <div key={cat.id} className="p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                            {getLocalizedName(cat, language)}
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-stone-400 font-mono-tabular">
                            {catProducts.length} {t.products.productsInCategoryCount}
                            {!resolved.skip && (
                              <>
                                {' · '}
                                {resolved.quantity > 0
                                  ? `${formatQty(resolved.quantity, resolved.unit)} ${resolved.unit} / ${t.products.perServingShort}`
                                  : t.products.removedFromCategoryHint}
                              </>
                            )}
                          </p>
                        </div>

                        <button
                          type="button"
                          title={t.products.clearFromCategory}
                          onClick={() =>
                            updateCatDraft(cat.id, {
                              servingsPerUnit: '0',
                              perUnitQty: '0',
                            })
                          }
                          className="min-h-[34px] px-2.5 inline-flex items-center gap-1 rounded-lg text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50"
                        >
                          <X className="w-3 h-3" />
                          <span>0</span>
                        </button>
                      </div>

                      {catEntryMode === 'per_batch' ? (
                        <div className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="number"
                            step="any"
                            min="0.001"
                            dir="ltr"
                            aria-label={t.products.batchQtyLabel}
                            value={draft.batchQty}
                            onChange={(e) =>
                              updateCatDraft(cat.id, {batchQty: e.target.value})
                            }
                            className="col-span-3 min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
                          />
                          <select
                            aria-label={t.products.ingredientUnit}
                            value={draft.batchUnit}
                            onChange={(e) =>
                              updateCatDraft(cat.id, {
                                batchUnit: e.target.value as InventoryUnit,
                              })
                            }
                            className="col-span-3 min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 text-xs text-stone-900 dark:text-stone-100"
                          >
                            {compatibleUnits.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                          <span className="col-span-1 text-center text-xs font-bold text-stone-500">
                            ÷
                          </span>
                          <input
                            type="number"
                            step="1"
                            min="0"
                            dir="ltr"
                            placeholder="—"
                            aria-label={t.products.servingsCountLabel}
                            value={draft.servingsPerUnit}
                            onChange={(e) =>
                              updateCatDraft(cat.id, {servingsPerUnit: e.target.value})
                            }
                            className="col-span-5 min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
                          />
                        </div>
                      ) : (
                        <div className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="number"
                            step="any"
                            min="0"
                            dir="ltr"
                            placeholder="—"
                            aria-label={t.products.ingredientQty}
                            value={draft.perUnitQty}
                            onChange={(e) =>
                              updateCatDraft(cat.id, {perUnitQty: e.target.value})
                            }
                            className="col-span-7 min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
                          />
                          <select
                            aria-label={t.products.ingredientUnit}
                            value={draft.perUnitUnit}
                            onChange={(e) =>
                              updateCatDraft(cat.id, {
                                perUnitUnit: e.target.value as InventoryUnit,
                              })
                            }
                            className="col-span-5 min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 text-xs text-stone-900 dark:text-stone-100"
                          >
                            {compatibleUnits.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting || categories.length === 0}
                className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-60"
              >
                {submitting ? t.common.loading : t.products.applyCategoryRulesButton}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleApplyBatchRule(e)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.products.ingredientMaterial}
              </label>
              <select
                value={batchItemId}
                onChange={(e) => setBatchItemId(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
              >
                {inventoryItems.map((inv) => (
                  <option key={inv.id} value={inv.id}>
                    {inv.name} ({inv.unit})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-12 gap-2.5 items-end">
              <div className="col-span-4">
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.products.batchQtyLabel}
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  dir="ltr"
                  value={batchQty}
                  onChange={(e) => setBatchQty(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="col-span-3">
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.products.ingredientUnit}
                </label>
                <select
                  value={batchUnit}
                  onChange={(e) => setBatchUnit(e.target.value as InventoryUnit)}
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-2 text-sm text-stone-900 dark:text-stone-100"
                >
                  {(selectedBatchMaterial
                    ? getCompatibleUnits(selectedBatchMaterial.unit)
                    : [batchUnit]
                  ).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-span-5">
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.products.servingsCountLabel}
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  required
                  dir="ltr"
                  value={batchServings}
                  onChange={(e) => setBatchServings(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-amber-900 dark:text-amber-200">
                {t.products.perServingComputedLabel}:
              </span>
              <strong dir="ltr" className="font-mono-tabular text-amber-950 dark:text-amber-100">
                {formatQty(batchComputed.quantity, batchComputed.unit)} {batchComputed.unit} ·{' '}
                {formatCurrency(batchComputed.costPerUnit)}
              </strong>
            </div>

            {/* Target Products Selection */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={batchCategoryFilter}
                  onChange={(e) => setBatchCategoryFilter(e.target.value)}
                  className="min-h-[36px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2.5 text-xs text-stone-800 dark:text-stone-200"
                >
                  <option value="all">{t.common.all}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {getLocalizedName(c, language)}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={selectAllScoped}
                    className="font-semibold text-[#3B2314] dark:text-amber-400 hover:underline"
                  >
                    {t.products.selectAllProducts}
                  </button>
                  <span className="text-stone-400">·</span>
                  <button
                    type="button"
                    onClick={clearAllScoped}
                    className="font-medium text-stone-500 dark:text-stone-400 hover:underline"
                  >
                    {t.products.clearSelection}
                  </button>
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto divide-y divide-stone-100 dark:divide-stone-800 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900">
                {batchScopedProducts.map((product) => {
                  const checked = selectedProductIds.includes(product.id);
                  const currentEntry = product.recipe.find((r) => r.itemId === batchItemId);
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => toggleProductSelection(product.id)}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-start hover:bg-stone-50 dark:hover:bg-stone-800/60"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            checked
                              ? 'bg-[#3B2314] dark:bg-amber-600 border-[#3B2314] dark:border-amber-600 text-white'
                              : 'border-stone-300 dark:border-stone-600'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate">
                          {getLocalizedName(product, language)}
                        </span>
                      </div>

                      {currentEntry && (
                        <span
                          dir="ltr"
                          className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400 shrink-0"
                        >
                          {formatQty(currentEntry.quantity, currentEntry.unit)} {currentEntry.unit}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={submitting || selectedProductIds.length === 0 || batchComputed.quantity <= 0}
                className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-60"
              >
                {submitting
                  ? t.common.loading
                  : `${t.products.applyBatchRuleButton} (${selectedProductIds.length})`}
              </button>
            </div>
          </form>
        )}
      </div>
    </BottomSheet>
  );
};
