import {Plus, Trash2} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {
  InventoryItem,
  InventoryUnit,
  Product,
  ProductCategory,
  ProductInput,
  RecipeItem,
} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {getLocalizedName} from '../utils/formatters';
import {
  calculateRecipeCost,
  calculateYieldPerServing,
  formatQty,
  getCompatibleUnits,
  getDefaultRecipeUnit,
  inferYieldFromServing,
  roundTND,
} from '../utils/units';
import {BottomSheet} from './BottomSheet';

interface ProductFormSheetProps {
  open: boolean;
  editingProduct: Product | null;
  categories: ProductCategory[];
  inventoryItems: InventoryItem[];
  onClose: () => void;
  onCreate: (input: ProductInput) => Promise<void>;
  onUpdate: (product: Product, input: ProductInput) => Promise<void>;
}

export const ProductFormSheet: React.FC<ProductFormSheetProps> = ({
  open,
  editingProduct,
  categories,
  inventoryItems,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameFr, setNameFr] = useState('');
  const [price, setPrice] = useState('0.000');
  const [categoryId, setCategoryId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [recipe, setRecipe] = useState<RecipeItem[]>([]);
  const [batchRows, setBatchRows] = useState<
    Record<
      number,
      {active: boolean; batchQty: string; batchUnit: InventoryUnit; servings: string}
    >
  >({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const inventoryMap = useMemo(
    () => new Map(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems]
  );

  useEffect(() => {
    if (!open) return;
    setError('');
    setBatchRows({});
    if (editingProduct) {
      setNameAr(editingProduct.nameAr);
      setNameEn(editingProduct.nameEn);
      setNameFr(editingProduct.nameFr);
      setPrice(editingProduct.price.toFixed(3));
      setCategoryId(editingProduct.categoryId || categories[0]?.id || '');
      setImageUrl(editingProduct.imageUrl);
      setIsActive(editingProduct.isActive);
      setRecipe(editingProduct.recipe.map((r) => ({...r})));
    } else {
      setNameAr('');
      setNameEn('');
      setNameFr('');
      setPrice('0.000');
      setCategoryId(categories[0]?.id || '');
      setImageUrl('');
      setIsActive(true);
      setRecipe([]);
    }
  }, [open, editingProduct, categories]);

  const computedCost = useMemo(
    () => calculateRecipeCost(recipe, inventoryMap),
    [recipe, inventoryMap]
  );
  const numericPrice = roundTND(Math.max(0, Number(price || '0') || 0));
  const profitMargin = roundTND(numericPrice - computedCost);

  const handleAddIngredient = () => {
    if (inventoryItems.length === 0) return;
    const usedIds = new Set(recipe.map((r) => r.itemId));
    const candidate = inventoryItems.find((i) => !usedIds.has(i.id)) || inventoryItems[0];
    setRecipe((prev) => [
      ...prev,
      {
        itemId: candidate.id,
        quantity: 1,
        unit: getDefaultRecipeUnit(candidate.unit),
      },
    ]);
  };

  const handleUpdateIngredient = (
    idx: number,
    patch: Partial<RecipeItem>
  ) => {
    setRecipe((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = {...row, ...patch};
        if (patch.itemId) {
          const mat = inventoryMap.get(patch.itemId);
          if (mat) {
            next.unit = getDefaultRecipeUnit(mat.unit);
          }
        }
        return next;
      })
    );
    if (patch.itemId) {
      setBatchRows((prev) => {
        const copy = {...prev};
        delete copy[idx];
        return copy;
      });
    }
  };

  const handleRemoveIngredient = (idx: number) => {
    setRecipe((prev) => prev.filter((_, i) => i !== idx));
    setBatchRows({});
  };

  const toggleRowBatchMode = (idx: number, row: RecipeItem, mat?: InventoryItem) => {
    const current = batchRows[idx];
    if (current?.active) {
      setBatchRows((prev) => ({
        ...prev,
        [idx]: {...current, active: false},
      }));
      return;
    }

    const stockUnit = mat?.unit || row.unit;
    const inferred = inferYieldFromServing(row.quantity, row.unit, stockUnit);
    const nextState = {
      active: true,
      batchQty: inferred ? String(inferred.batchQty) : '1',
      batchUnit: inferred ? inferred.batchUnit : stockUnit,
      servings: inferred ? String(inferred.servingsCount) : '80',
    };
    setBatchRows((prev) => ({...prev, [idx]: nextState}));

    const computed = calculateYieldPerServing(
      Number(nextState.batchQty) || 1,
      nextState.batchUnit,
      Number(nextState.servings) || 1,
      stockUnit
    );
    if (computed.quantity > 0) {
      handleUpdateIngredient(idx, {quantity: computed.quantity, unit: computed.unit});
    }
  };

  const updateRowBatchDraft = (
    idx: number,
    patch: Partial<{batchQty: string; batchUnit: InventoryUnit; servings: string}>,
    stockUnit: InventoryUnit
  ) => {
    const existing = batchRows[idx] || {
      active: true,
      batchQty: '1',
      batchUnit: stockUnit,
      servings: '80',
    };
    const next = {...existing, ...patch, active: true};
    setBatchRows((prev) => ({...prev, [idx]: next}));

    const computed = calculateYieldPerServing(
      Number(next.batchQty) || 0,
      next.batchUnit,
      Number(next.servings) || 0,
      stockUnit
    );
    if (computed.quantity > 0) {
      handleUpdateIngredient(idx, {quantity: computed.quantity, unit: computed.unit});
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!nameAr.trim() || !categoryId) {
      setError(t.common.requiredField);
      return;
    }

    const cleanRecipe = recipe.filter((r) => r.itemId && Number(r.quantity) > 0);
    const payload: ProductInput = {
      nameAr: nameAr.trim(),
      nameEn: (nameEn || nameAr).trim(),
      nameFr: (nameFr || nameAr).trim(),
      categoryId,
      price: numericPrice,
      imageUrl: imageUrl.trim(),
      isActive,
      recipe: cleanRecipe,
    };

    setSubmitting(true);
    try {
      if (editingProduct) {
        await onUpdate(editingProduct, payload);
      } else {
        await onCreate(payload);
      }
      onClose();
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      title={editingProduct ? t.products.editProduct : t.products.addProduct}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
            {t.products.nameArLabel}
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={nameAr}
            onChange={(e) => setNameAr(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.products.nameEnLabel}
            </label>
            <input
              type="text"
              maxLength={100}
              dir="ltr"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.products.nameFrLabel}
            </label>
            <input
              type="text"
              maxLength={100}
              dir="ltr"
              value={nameFr}
              onChange={(e) => setNameFr(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.products.priceLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              dir="ltr"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.products.categoryLabel}
            </label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {getLocalizedName(cat, language)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {categories.length === 0 && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-200"
          >
            {t.products.noCategoriesWarning}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.products.imageUrlLabel}
            </label>
            <input
              type="url"
              dir="ltr"
              maxLength={1000}
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder={t.products.imageUrlPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800 min-h-[44px]">
              <button
                type="button"
                onClick={() => setIsActive(true)}
                className={`rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-white dark:bg-stone-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {t.common.visible}
              </button>
              <button
                type="button"
                onClick={() => setIsActive(false)}
                className={`rounded-lg text-xs font-medium transition-colors ${
                  !isActive
                    ? 'bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {t.common.hidden}
              </button>
            </div>
          </div>
        </div>

        {/* Recipe Builder */}
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
              {t.products.recipeTitle}
            </span>
            <button
              type="button"
              disabled={inventoryItems.length === 0 || recipe.length >= 30}
              onClick={handleAddIngredient}
              className="min-h-[36px] inline-flex items-center gap-1 rounded-lg bg-white dark:bg-stone-800 border border-stone-200 dark:border-stone-700 px-2.5 text-xs font-medium text-[#3B2314] dark:text-amber-400 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.products.addIngredient}</span>
            </button>
          </div>

          {recipe.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {t.products.noRecipeHint}
            </p>
          ) : (
            <div className="space-y-2.5">
              {recipe.map((row, idx) => {
                const mat = inventoryMap.get(row.itemId);
                const stockUnit = mat?.unit || row.unit;
                const compatibleUnits = mat ? getCompatibleUnits(mat.unit) : [row.unit];
                const batchDraft = batchRows[idx];
                const isBatchActive = !!batchDraft?.active;
                const inferred = !isBatchActive
                  ? inferYieldFromServing(row.quantity, row.unit, stockUnit)
                  : null;

                return (
                  <div
                    key={`${idx}_${row.itemId}`}
                    className="rounded-xl border border-stone-200/80 dark:border-stone-700/80 bg-white/70 dark:bg-stone-900/60 p-2.5 space-y-2"
                  >
                    <div className="grid grid-cols-12 gap-2 items-center">
                      <select
                        aria-label={t.products.ingredientMaterial}
                        value={row.itemId}
                        onChange={(e) => handleUpdateIngredient(idx, {itemId: e.target.value})}
                        className="col-span-6 min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 text-xs text-stone-900 dark:text-stone-100"
                      >
                        {inventoryItems.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            {inv.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => toggleRowBatchMode(idx, row, mat)}
                        className={`col-span-5 min-h-[38px] rounded-lg border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          isBatchActive
                            ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                            : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {isBatchActive
                          ? t.products.entryModeByBatch
                          : t.products.switchToBatchHint}
                      </button>

                      <button
                        type="button"
                        aria-label={t.common.delete}
                        onClick={() => handleRemoveIngredient(idx)}
                        className="col-span-1 min-h-[38px] flex items-center justify-center rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {isBatchActive ? (
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-12 gap-1.5 items-center">
                          <input
                            type="number"
                            step="any"
                            min="0.001"
                            dir="ltr"
                            aria-label={t.products.batchQtyLabel}
                            value={batchDraft.batchQty}
                            onChange={(e) =>
                              updateRowBatchDraft(idx, {batchQty: e.target.value}, stockUnit)
                            }
                            className="col-span-3 min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
                          />
                          <select
                            aria-label={t.products.ingredientUnit}
                            value={batchDraft.batchUnit}
                            onChange={(e) =>
                              updateRowBatchDraft(
                                idx,
                                {batchUnit: e.target.value as InventoryUnit},
                                stockUnit
                              )
                            }
                            className="col-span-3 min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-1.5 text-xs text-stone-900 dark:text-stone-100"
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
                            min="1"
                            dir="ltr"
                            aria-label={t.products.servingsCountLabel}
                            value={batchDraft.servings}
                            onChange={(e) =>
                              updateRowBatchDraft(idx, {servings: e.target.value}, stockUnit)
                            }
                            className="col-span-5 min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
                          />
                        </div>
                        <p className="text-[11px] font-mono-tabular text-amber-800 dark:text-amber-300">
                          = {formatQty(row.quantity, row.unit)} {row.unit} / {t.products.perServingShort}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="grid grid-cols-12 gap-2 items-center">
                          <input
                            type="number"
                            aria-label={t.products.ingredientQty}
                            step="any"
                            min="0.0001"
                            dir="ltr"
                            value={row.quantity}
                            onChange={(e) =>
                              handleUpdateIngredient(idx, {
                                quantity: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="col-span-7 min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-2 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
                          />

                          <select
                            aria-label={t.products.ingredientUnit}
                            value={row.unit}
                            onChange={(e) =>
                              handleUpdateIngredient(idx, {unit: e.target.value as InventoryUnit})
                            }
                            className="col-span-5 min-h-[38px] rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-1.5 text-xs text-stone-900 dark:text-stone-100"
                          >
                            {compatibleUnits.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </div>

                        {inferred && (
                          <p className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
                            ≈ {inferred.servingsCount} / {inferred.batchQty} {inferred.batchUnit}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Auto Cost & Margin Summary */}
          <div className="pt-2.5 border-t border-stone-200 dark:border-stone-700 flex items-center justify-between text-xs">
            <div>
              <span className="text-stone-500 dark:text-stone-400">
                {t.products.computedCostLabel}:{' '}
              </span>
              <strong className="font-mono-tabular text-stone-900 dark:text-stone-100">
                {formatCurrency(computedCost)}
              </strong>
            </div>
            <div>
              <span className="text-stone-500 dark:text-stone-400">
                {t.products.profitMarginLabel}:{' '}
              </span>
              <strong
                className={`font-mono-tabular ${
                  profitMargin >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {formatCurrency(profitMargin)}
              </strong>
            </div>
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
            disabled={submitting || categories.length === 0}
            className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-medium hover:opacity-95 transition-opacity disabled:opacity-60"
          >
            {submitting
              ? t.common.loading
              : editingProduct
              ? t.common.save
              : t.common.create}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
