import React, {useEffect, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {
  AdjustmentInput,
  InventoryItem,
  SupplyInput,
  WasteInput,
} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatQty, getTodayDateKey} from '../utils/units';
import {BottomSheet} from './BottomSheet';

export type StockActionMode = 'supply' | 'waste' | 'adjustment';

interface StockActionSheetProps {
  open: boolean;
  mode: StockActionMode;
  item: InventoryItem | null;
  onClose: () => void;
  onSupply: (item: InventoryItem, input: SupplyInput) => Promise<void>;
  onWaste: (item: InventoryItem, input: WasteInput) => Promise<void>;
  onAdjust: (item: InventoryItem, input: AdjustmentInput) => Promise<void>;
}

export const StockActionSheet: React.FC<StockActionSheetProps> = ({
  open,
  mode,
  item,
  onClose,
  onSupply,
  onWaste,
  onAdjust,
}) => {
  const {t} = useSettings();
  const [quantity, setQuantity] = useState('');
  const [totalCost, setTotalCost] = useState('0.000');
  const [supplier, setSupplier] = useState('');
  const [movementDate, setMovementDate] = useState(getTodayDateKey());
  const [reason, setReason] = useState('');
  const [newQty, setNewQty] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !item) return;
    setError('');
    setQuantity('');
    setTotalCost('0.000');
    setSupplier('');
    setMovementDate(getTodayDateKey());
    setReason('');
    setNewQty(String(item.currentQty));
  }, [open, item, mode]);

  if (!item) return null;

  const title =
    mode === 'supply'
      ? `${t.inventory.recordSupply}: ${item.name}`
      : mode === 'waste'
      ? `${t.inventory.recordWaste}: ${item.name}`
      : `${t.inventory.adjustStock}: ${item.name}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    setSubmitting(true);
    try {
      if (mode === 'supply') {
        const qtyNum = Number(quantity);
        const costNum = Number(totalCost || '0');
        if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
          setError(t.common.requiredField);
          setSubmitting(false);
          return;
        }
        await onSupply(item, {
          quantity: qtyNum,
          totalCost: Number.isFinite(costNum) && costNum >= 0 ? costNum : 0,
          supplier: supplier.trim(),
          movementDate: movementDate || getTodayDateKey(),
        });
      } else if (mode === 'waste') {
        const qtyNum = Number(quantity);
        if (!Number.isFinite(qtyNum) || qtyNum <= 0 || !reason.trim()) {
          setError(t.common.requiredField);
          setSubmitting(false);
          return;
        }
        await onWaste(item, {
          quantity: qtyNum,
          reason: reason.trim(),
        });
      } else {
        const targetNum = Number(newQty);
        if (!Number.isFinite(targetNum) || !reason.trim() || targetNum === item.currentQty) {
          setError(t.common.requiredField);
          setSubmitting(false);
          return;
        }
        await onAdjust(item, {
          newQty: targetNum,
          reason: reason.trim(),
        });
      }
      onClose();
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet open={open} title={title} onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div className="rounded-xl bg-stone-100 dark:bg-stone-800 px-3.5 py-2.5 flex items-center justify-between text-xs">
          <span className="text-stone-600 dark:text-stone-400">{t.inventory.currentQtyLabel}</span>
          <span className="font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
            {formatQty(item.currentQty, item.unit)} {t.inventory.units[item.unit]}
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        {mode === 'supply' && (
          <>
            <div className="grid grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.inventory.supplyQuantityLabel} ({item.unit})
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0.001"
                  dir="ltr"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.inventory.supplyPriceLabel}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  dir="ltr"
                  value={totalCost}
                  onChange={(e) => setTotalCost(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.inventory.supplierLabel}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  placeholder={t.inventory.supplierPlaceholder}
                  className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.inventory.supplyDateLabel}
                </label>
                <input
                  type="date"
                  dir="ltr"
                  required
                  value={movementDate}
                  onChange={(e) => setMovementDate(e.target.value)}
                  className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>
            </div>
          </>
        )}

        {mode === 'waste' && (
          <>
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.inventory.wasteQuantityLabel} ({item.unit})
              </label>
              <input
                type="number"
                step="0.001"
                min="0.001"
                dir="ltr"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.inventory.wasteReasonLabel}
              </label>
              <input
                type="text"
                required
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t.inventory.wasteReasonPlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
            </div>
          </>
        )}

        {mode === 'adjustment' && (
          <>
            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.inventory.newQtyLabel} ({item.unit})
              </label>
              <input
                type="number"
                step="0.001"
                dir="ltr"
                required
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.inventory.adjustReasonLabel}
              </label>
              <input
                type="text"
                required
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
            </div>
          </>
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
            disabled={submitting}
            className={`w-full min-h-[48px] rounded-xl text-white text-sm font-medium hover:opacity-95 transition-opacity disabled:opacity-60 ${
              mode === 'waste'
                ? 'bg-rose-700 dark:bg-rose-600'
                : 'bg-[#3B2314] dark:bg-amber-600'
            }`}
          >
            {submitting ? t.common.loading : t.common.confirm}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
