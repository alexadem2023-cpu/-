import React, {useEffect, useMemo, useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  ProductConsumptionKind,
  recordProductConsumptionWaste,
} from '../services/inventoryService';
import {InventoryItem, InventoryUnit, Product} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {getLocalizedName} from '../utils/formatters';
import {convertUnit, formatQty, roundQty} from '../utils/units';
import {BottomSheet} from './BottomSheet';

interface ProductWasteSheetProps {
  open: boolean;
  products: Product[];
  inventoryItems: InventoryItem[];
  onClose: () => void;
  onRecorded: () => void;
}

export const ProductWasteSheet: React.FC<ProductWasteSheetProps> = ({
  open,
  products,
  inventoryItems,
  onClose,
  onRecorded,
}) => {
  const {t, language} = useSettings();
  const {user: adminUser} = useAuth();

  const [kind, setKind] = useState<ProductConsumptionKind>('waste');
  const [productId, setProductId] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const recipeProducts = useMemo(
    () => products.filter((p) => p.recipe && p.recipe.length > 0),
    [products]
  );

  const inventoryMap = useMemo(
    () => new Map(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems]
  );

  useEffect(() => {
    if (!open) return;
    setError('');
    setKind('waste');
    setQuantity('1');
    setReason('');
    setProductId(recipeProducts[0]?.id || products[0]?.id || '');
  }, [open, recipeProducts, products]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === productId) || null,
    [products, productId]
  );

  const numericQty = Math.max(0, Number(quantity) || 0);

  const deductionPreview = useMemo(() => {
    if (!selectedProduct || numericQty <= 0) return [];
    const list: {name: string; delta: number; unit: InventoryUnit}[] = [];
    for (const r of selectedProduct.recipe) {
      const mat = inventoryMap.get(r.itemId);
      if (!mat) continue;
      const delta = roundQty(convertUnit(r.quantity * numericQty, r.unit, mat.unit));
      if (delta > 0) {
        list.push({name: mat.name, delta, unit: mat.unit});
      }
    }
    return list;
  }, [selectedProduct, numericQty, inventoryMap]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !selectedProduct) return;
    setError('');

    if (numericQty <= 0) {
      setError(t.common.requiredField);
      return;
    }
    if (deductionPreview.length === 0) {
      setError(t.inventory.productNoRecipeError);
      return;
    }

    setSubmitting(true);
    try {
      await recordProductConsumptionWaste({
        adminUser,
        lines: [{product: selectedProduct, quantity: numericQty}],
        kind,
        reason,
      });
      onRecorded();
      onClose();
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet open={open} title={t.inventory.productWasteTitle} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
          {t.inventory.productWasteDesc}
        </p>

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
            {t.inventory.consumptionKindLabel}
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
            {(
              [
                ['waste', t.inventory.consumptionKindWaste],
                ['returned', t.inventory.consumptionKindReturned],
                ['internal', t.inventory.consumptionKindInternal],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setKind(key)}
                className={`min-h-[38px] px-2 rounded-lg text-xs font-semibold transition-colors ${
                  kind === key
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-8">
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.inventory.selectProductLabel}
            </label>
            <select
              required
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {getLocalizedName(p, language)}
                  {p.recipe.length === 0 ? ` (${t.inventory.noRecipeTag})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-4">
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.inventory.productCountLabel}
            </label>
            <input
              type="number"
              step="1"
              min="1"
              required
              dir="ltr"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
            />
          </div>
        </div>

        {deductionPreview.length > 0 && (
          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 p-3 space-y-1.5">
            <p className="text-[11px] font-semibold text-stone-700 dark:text-stone-300">
              {t.inventory.deductionPreviewLabel}
            </p>
            <div className="space-y-1">
              {deductionPreview.map((row) => (
                <div
                  key={row.name}
                  className="flex items-center justify-between text-xs text-stone-700 dark:text-stone-300"
                >
                  <span>{row.name}</span>
                  <strong dir="ltr" className="font-mono-tabular text-rose-700 dark:text-rose-400">
                    -{formatQty(row.delta, row.unit)} {row.unit}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
            {t.inventory.wasteReasonLabel} ({t.common.optional})
          </label>
          <input
            type="text"
            maxLength={200}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t.inventory.productWasteReasonPlaceholder}
            className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100"
          />
        </div>

        <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting || deductionPreview.length === 0}
            className="w-full min-h-[48px] rounded-xl bg-rose-700 dark:bg-rose-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-60"
          >
            {submitting ? t.common.loading : t.inventory.recordProductWasteButton}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
