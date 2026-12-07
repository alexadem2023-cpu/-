import {Plus, Trash2} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {CategoryInput, ProductCategory} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {getLocalizedName} from '../utils/formatters';
import {BottomSheet} from './BottomSheet';

interface CategoriesSheetProps {
  open: boolean;
  categories: ProductCategory[];
  onClose: () => void;
  onCreate: (input: CategoryInput) => Promise<void>;
  onDelete: (category: ProductCategory) => Promise<void>;
}

export const CategoriesSheet: React.FC<CategoriesSheetProps> = ({
  open,
  categories,
  onClose,
  onCreate,
  onDelete,
}) => {
  const {t, language} = useSettings();
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameFr, setNameFr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [busyDeleteId, setBusyDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
  }, [open]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!nameAr.trim()) {
      setError(t.common.requiredField);
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({
        nameAr: nameAr.trim(),
        nameEn: (nameEn || nameAr).trim(),
        nameFr: (nameFr || nameAr).trim(),
        sortOrder: categories.length + 1,
      });
      setNameAr('');
      setNameEn('');
      setNameFr('');
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (cat: ProductCategory) => {
    setError('');
    setBusyDeleteId(cat.id);
    try {
      await onDelete(cat);
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setBusyDeleteId(null);
    }
  };

  return (
    <BottomSheet open={open} title={t.products.manageCategories} onClose={onClose}>
      <div className="space-y-5">
        <form onSubmit={(e) => void handleAdd(e)} className="space-y-3">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              required
              maxLength={60}
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder={t.products.categoryNameAr}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
            <input
              type="text"
              maxLength={60}
              dir="ltr"
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder={t.products.categoryNameEn}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
            <input
              type="text"
              maxLength={60}
              dir="ltr"
              value={nameFr}
              onChange={(e) => setNameFr(e.target.value)}
              placeholder={t.products.categoryNameFr}
              className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-medium hover:opacity-95 transition-opacity disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{submitting ? t.common.loading : t.products.addCategory}</span>
          </button>
        </form>

        <div className="divide-y divide-stone-100 dark:divide-stone-800 border border-stone-200 dark:border-stone-800 rounded-2xl overflow-hidden">
          {categories.length === 0 ? (
            <p className="p-4 text-xs text-stone-500 dark:text-stone-400 text-center">
              {t.common.noData}
            </p>
          ) : (
            categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-stone-900"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {getLocalizedName(cat, language)}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                    {cat.nameAr} · {cat.nameEn} · {cat.nameFr}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyDeleteId === cat.id}
                  onClick={() => void handleDelete(cat)}
                  aria-label={t.common.delete}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </BottomSheet>
  );
};
