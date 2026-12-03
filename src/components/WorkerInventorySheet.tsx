import {AlertTriangle, Package, Search} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {InventoryItem} from '../types/models';
import {formatQty} from '../utils/units';
import {BottomSheet} from './BottomSheet';

interface WorkerInventorySheetProps {
  open: boolean;
  items: InventoryItem[];
  error?: Error | null;
  onClose: () => void;
}

export const WorkerInventorySheet: React.FC<WorkerInventorySheetProps> = ({
  open,
  items,
  error,
  onClose,
}) => {
  const {t} = useSettings();
  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);

  const lowCount = useMemo(
    () => items.filter((it) => it.currentQty <= it.minThreshold).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((it) => {
        if (lowOnly && it.currentQty > it.minThreshold) return false;
        if (!q) return true;
        return it.name.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aLow = a.currentQty <= a.minThreshold ? 0 : 1;
        const bLow = b.currentQty <= b.minThreshold ? 0 : 1;
        if (aLow !== bLow) return aLow - bLow;
        return a.name.localeCompare(b.name);
      });
  }, [items, search, lowOnly]);

  return (
    <BottomSheet
      open={open}
      title={t.pos.materialsSheetTitle}
      onClose={onClose}
      maxWidthClass="sm:max-w-xl"
    >
      <div className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 flex items-start gap-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t.pos.dataSyncError}</span>
          </div>
        )}

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.pos.materialsSearchPlaceholder}
              className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 ps-9 pe-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800 shrink-0">
            <button
              type="button"
              onClick={() => setLowOnly(false)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                !lowOnly
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t.common.all} ({items.length})
            </button>
            <button
              type="button"
              onClick={() => setLowOnly(true)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold transition-colors ${
                lowOnly
                  ? 'bg-white dark:bg-stone-900 text-amber-700 dark:text-amber-400 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400'
              }`}
            >
              {t.pos.materialsLowOnlyFilter} ({lowCount})
            </button>
          </div>
        </div>

        {/* Read-only Materials List */}
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 p-8 text-center space-y-2">
            <Package className="w-7 h-7 mx-auto text-stone-400" />
            <p className="text-sm text-stone-500 dark:text-stone-400">
              {t.pos.materialsEmpty}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-stone-800 rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 overflow-hidden">
            {filteredItems.map((item) => {
              const isNegative = item.currentQty < 0;
              const isLow = item.currentQty <= item.minThreshold;
              return (
                <div
                  key={item.id}
                  className="px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                      {item.name}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                      {t.pos.materialsMinThresholdPrefix}{' '}
                      {formatQty(item.minThreshold, item.unit)} {t.inventory.units[item.unit]}
                    </p>
                  </div>

                  <div className="text-end shrink-0 space-y-1">
                    <p
                      className={`text-sm font-bold font-mono-tabular ${
                        isNegative
                          ? 'text-rose-700 dark:text-rose-400'
                          : isLow
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-stone-900 dark:text-stone-100'
                      }`}
                    >
                      {formatQty(item.currentQty, item.unit)} {t.inventory.units[item.unit]}
                    </p>
                    <span
                      className={`inline-block text-[11px] font-semibold ${
                        isNegative
                          ? 'text-rose-700 dark:text-rose-400'
                          : isLow
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {isNegative
                        ? t.inventory.negativeStockBadge
                        : isLow
                          ? t.inventory.lowStockBadge
                          : t.pos.materialsAvailableBadge}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
