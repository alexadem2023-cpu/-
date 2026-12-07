import {Coffee, FolderKanban, Pencil, Plus, Scale, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {CategoriesSheet} from '../components/CategoriesSheet';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {ConsumptionRulesSheet} from '../components/ConsumptionRulesSheet';
import {ProductFormSheet} from '../components/ProductFormSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  updateProduct,
} from '../services/productService';
import {
  CategoryInput,
  InventoryItem,
  Product,
  ProductCategory,
  ProductInput,
} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {getLocalizedName} from '../utils/formatters';
import {
  calculateRecipeCost,
  formatQty,
  inferYieldFromServing,
  roundTND,
} from '../utils/units';

interface ProductsPageProps {
  products: Product[];
  categories: ProductCategory[];
  inventoryItems: InventoryItem[];
  loading: boolean;
}

export const ProductsPage: React.FC<ProductsPageProps> = ({
  products,
  categories,
  inventoryItems,
  loading,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const inventoryMap = useMemo(
    () => new Map(inventoryItems.map((i) => [i.id, i])),
    [inventoryItems]
  );

  const filteredProducts = useMemo(() => {
    if (selectedCategoryId === 'all') return products;
    return products.filter((p) => p.categoryId === selectedCategoryId);
  }, [products, selectedCategoryId]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleCreateProduct = async (input: ProductInput) => {
    if (!adminUser) return;
    await createProduct(adminUser, input, inventoryMap);
    showToast(t.products.createdSuccess);
  };

  const handleUpdateProduct = async (product: Product, input: ProductInput) => {
    if (!adminUser) return;
    await updateProduct(adminUser, product, input, inventoryMap);
    showToast(t.products.updatedSuccess);
  };

  const handleDeleteProduct = async () => {
    if (!adminUser || !deleteTarget) return;
    setBusyDelete(true);
    setErrorMsg(null);
    try {
      await deleteProduct(adminUser, deleteTarget);
      setDeleteTarget(null);
      showToast(t.products.deletedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
      setDeleteTarget(null);
    } finally {
      setBusyDelete(false);
    }
  };

  const handleCreateCategory = async (input: CategoryInput) => {
    if (!adminUser) return;
    await createCategory(adminUser, input);
    showToast(t.products.categoryCreatedSuccess);
  };

  const handleDeleteCategory = async (cat: ProductCategory) => {
    if (!adminUser) return;
    await deleteCategory(adminUser, cat);
    if (selectedCategoryId === cat.id) setSelectedCategoryId('all');
    showToast(t.products.categoryDeletedSuccess);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.products.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.products.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
            onClick={() => setCategoriesOpen(true)}
            className="min-h-[48px] px-4 flex items-center justify-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-stone-800 dark:text-stone-200 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
          >
            <FolderKanban className="w-4 h-4 shrink-0" />
            <span>{t.products.manageCategories}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
            className="min-h-[48px] px-5 flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t.products.addProduct}</span>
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

      {/* Category Filter Strip */}
      {categories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategoryId('all')}
            className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCategoryId === 'all'
                ? 'bg-[#3B2314] text-white dark:bg-amber-600'
                : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 text-stone-700 dark:text-stone-300'
            }`}
          >
            {t.common.all} ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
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
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-3">
          <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
            {t.products.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t.products.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredProducts.map((product) => {
            const cat = categoryMap.get(product.categoryId);
            const liveCost =
              inventoryMap.size > 0
                ? calculateRecipeCost(product.recipe, inventoryMap)
                : product.computedCost;
            const margin = roundTND(product.price - liveCost);

            return (
              <article
                key={product.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-stone-100 dark:bg-stone-800 text-[#3B2314] dark:text-amber-500 flex items-center justify-center overflow-hidden shrink-0">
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

                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {getLocalizedName(product, language)}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                        {cat ? getLocalizedName(cat, language) : '—'} ·{' '}
                        <span
                          className={
                            product.isActive
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : 'text-stone-500 dark:text-stone-400 font-medium'
                          }
                        >
                          {product.isActive ? t.common.visible : t.common.hidden}
                        </span>
                      </p>
                    </div>
                  </div>

                  <p className="text-lg font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400 shrink-0">
                    {formatCurrency(product.price)}
                  </p>
                </div>

                {/* Recipe summary */}
                <div className="text-xs text-stone-600 dark:text-stone-400">
                  {product.recipe.length === 0 ? (
                    <span>{t.products.noRecipeHint}</span>
                  ) : (
                    <p className="line-clamp-2">
                      {product.recipe
                        .map((r) => {
                          const mat = inventoryMap.get(r.itemId);
                          const qtyLabel = `${formatQty(r.quantity, r.unit)} ${r.unit}`;
                          const inferred = mat
                            ? inferYieldFromServing(r.quantity, r.unit, mat.unit)
                            : null;
                          const yieldHint = inferred
                            ? ` (${inferred.servingsCount}/${inferred.batchQty}${inferred.batchUnit})`
                            : '';
                          return `${mat?.name || r.itemId}: ${qtyLabel}${yieldHint}`;
                        })
                        .join(' · ')}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
                    <span className="text-stone-500 dark:text-stone-400">
                      {t.products.computedCostLabel}:{' '}
                      <strong className="text-stone-800 dark:text-stone-200">
                        {formatCurrency(liveCost)}
                      </strong>
                    </span>
                    <span className="text-stone-500 dark:text-stone-400">
                      {t.products.profitMarginLabel}:{' '}
                      <strong
                        className={
                          margin >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }
                      >
                        {formatCurrency(margin)}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingProduct(product);
                        setFormOpen(true);
                      }}
                      aria-label={t.common.edit}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      aria-label={t.common.delete}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ProductFormSheet
        open={formOpen}
        editingProduct={editingProduct}
        categories={categories}
        inventoryItems={inventoryItems}
        onClose={() => setFormOpen(false)}
        onCreate={handleCreateProduct}
        onUpdate={handleUpdateProduct}
      />

      <CategoriesSheet
        open={categoriesOpen}
        categories={categories}
        onClose={() => setCategoriesOpen(false)}
        onCreate={handleCreateCategory}
        onDelete={handleDeleteCategory}
      />

      <ConsumptionRulesSheet
        open={rulesOpen}
        products={products}
        categories={categories}
        inventoryItems={inventoryItems}
        onClose={() => setRulesOpen(false)}
        onApplied={(msg) => showToast(msg)}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t.products.deleteConfirmTitle}
        description={t.products.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        danger
        loading={busyDelete}
        onConfirm={() => void handleDeleteProduct()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
