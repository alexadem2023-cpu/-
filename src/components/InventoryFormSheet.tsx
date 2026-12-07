import React, {useEffect, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {InventoryItem, InventoryItemInput, InventoryUnit} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {BottomSheet} from './BottomSheet';

interface InventoryFormSheetProps {
  open: boolean;
  editingItem: InventoryItem | null;
  onClose: () => void;
  onCreate: (input: InventoryItemInput) => Promise<void>;
  onUpdate: (item: InventoryItem, input: InventoryItemInput) => Promise<void>;
}

const UNITS: InventoryUnit[] = ['kg', 'g', 'L', 'ml', 'piece'];

export const InventoryFormSheet: React.FC<InventoryFormSheetProps> = ({
  open,
  editingItem,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const {t} = useSettings();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<InventoryUnit>('kg');
  const [currentQty, setCurrentQty] = useState('0');
  const [minThreshold, setMinThreshold] = useState('1');
  const [unitCost, setUnitCost] = useState('0.000');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingItem) {
      setName(editingItem.name);
      setUnit(editingItem.unit);
      setCurrentQty(String(editingItem.currentQty));
      setMinThreshold(String(editingItem.minThreshold));
      setUnitCost(editingItem.unitCost.toFixed(3));
    } else {
      setName('');
      setUnit('kg');
      setCurrentQty('0');
      setMinThreshold('1');
      setUnitCost('0.000');
    }
  }, [open, editingItem]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError(t.common.requiredField);
      return;
    }

    const parsedQty = Number(currentQty || '0');
    const parsedMin = Number(minThreshold || '0');
    const parsedCost = Number(unitCost || '0');

    if (!Number.isFinite(parsedQty) || !Number.isFinite(parsedMin) || !Number.isFinite(parsedCost)) {
      setError(t.common.requiredField);
      return;
    }

    const payload: InventoryItemInput = {
      name: name.trim(),
      unit,
      currentQty: parsedQty,
      minThreshold: Math.max(0, parsedMin),
      unitCost: Math.max(0, parsedCost),
    };

    setSubmitting(true);
    try {
      if (editingItem) {
        await onUpdate(editingItem, payload);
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
      title={editingItem ? t.inventory.editItem : t.inventory.addItem}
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
            {t.inventory.nameLabel}
          </label>
          <input
            type="text"
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.inventory.namePlaceholder}
            className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.inventory.unitLabel}
            </label>
            <select
              value={unit}
              onChange={(e) => setUnit(e.target.value as InventoryUnit)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {t.inventory.units[u]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.inventory.currentQtyLabel}
            </label>
            <input
              type="number"
              step="0.001"
              dir="ltr"
              required
              value={currentQty}
              onChange={(e) => setCurrentQty(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.inventory.minThresholdLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              dir="ltr"
              required
              value={minThreshold}
              onChange={(e) => setMinThreshold(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.inventory.unitCostLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              dir="ltr"
              required
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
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
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-medium hover:opacity-95 transition-opacity disabled:opacity-60"
          >
            {submitting
              ? t.common.loading
              : editingItem
              ? t.common.save
              : t.common.create}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
