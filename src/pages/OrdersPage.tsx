import {XCircle} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {CancelReasonSheet} from '../components/CancelReasonSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {directCancelOrder, fetchOrdersPage} from '../services/orderService';
import {Order} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime, getLocalizedName} from '../utils/formatters';
import {getTodayDateKey} from '../utils/units';

interface OrdersPageProps {
  orders: Order[];
  loading: boolean;
}

export const OrdersPage: React.FC<OrdersPageProps> = ({orders: liveTodayOrders}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();
  const cafeId = adminUser?.cafeId || '';

  const [filter, setFilter] = useState<'all' | 'completed' | 'cancelled'>('all');
  const [dateFilter, setDateFilter] = useState<string>(() => getTodayDateKey());
  const [pagedOrders, setPagedOrders] = useState<Order[]>([]);
  const [loadingPage, setLoadingPage] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<unknown | null>(null);

  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [restoreStockOnCancel, setRestoreStockOnCancel] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadFirstPage = useCallback(async () => {
    if (!cafeId) {
      setPagedOrders([]);
      setHasMore(false);
      setLoadingPage(false);
      return;
    }
    setLoadingPage(true);
    setErrorMsg(null);
    try {
      const res = await fetchOrdersPage({
        cafeId,
        status: filter,
        dateKey: dateFilter,
        pageSize: 25,
        cursor: null,
      });
      setPagedOrders(res.items);
      setHasMore(res.hasMore);
      setCursor(res.lastDoc);
    } catch (err) {
      setPagedOrders([]);
      setHasMore(false);
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingPage(false);
    }
  }, [cafeId, filter, dateFilter, t]);

  useEffect(() => {
    void loadFirstPage();
  }, [loadFirstPage, liveTodayOrders.length]);

  const handleLoadMore = async () => {
    if (!cafeId || !hasMore || loadingMore) return;
    setLoadingMore(true);
    setErrorMsg(null);
    try {
      const res = await fetchOrdersPage({
        cafeId,
        status: filter,
        dateKey: dateFilter,
        pageSize: 25,
        cursor,
      });
      setPagedOrders((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...res.items.filter((i) => !seen.has(i.id))];
      });
      setHasMore(res.hasMore);
      setCursor(res.lastDoc);
    } catch (err) {
      setHasMore(false);
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingMore(false);
    }
  };

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleDirectCancel = async (reason: string) => {
    if (!adminUser || !cancelTarget) return;
    await directCancelOrder(adminUser, cancelTarget, reason, restoreStockOnCancel);
    const baseMsg = restoreStockOnCancel
      ? t.orders.cancelSuccess
      : t.orders.cancelSuccessKeepDeducted;
    showToast(
      cancelTarget.paymentMethod === 'credit'
        ? `${baseMsg} ${t.orders.creditCancelledRestored}`
        : baseMsg
    );
    await loadFirstPage();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {t.orders.title}
        </h1>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
          {t.orders.subtitle}
        </p>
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

      {/* Filter strip: Status + Date */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800">
          {(['all', 'completed', 'cancelled'] as const).map((key) => {
            const label =
              key === 'all'
                ? t.orders.filterAll
                : key === 'completed'
                ? t.orders.filterCompleted
                : t.orders.filterCancelled;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors ${
                  filter === key
                    ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            type="date"
            dir="ltr"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 px-3 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="min-h-[40px] px-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-700 dark:text-stone-300"
            >
              {t.common.all}
            </button>
          )}
        </div>
      </div>

      {loadingPage ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : pagedOrders.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-2">
          <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
            {t.orders.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t.orders.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pagedOrders.map((order) => {
            const isCancelled = order.status === 'cancelled';
            return (
              <article
                key={order.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                        {t.orders.orderNumberPrefix}
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true" className="text-stone-400">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          isCancelled
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isCancelled ? t.common.cancelled : t.common.completed}
                      </span>
                      {order.paymentMethod === 'credit' && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                          {t.orders.creditBadge}
                          {order.customerName ? ` · ${order.customerName}` : ''}
                        </span>
                      )}
                      {order.isOfflineOrder && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-semibold">
                          {t.pos.offlineOrderBadge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {t.orders.byWorkerLabel} @{order.workerUsername} ·{' '}
                      {formatDateTime(order.createdAt, language)}
                    </p>
                  </div>

                  <p className="text-lg font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400 shrink-0">
                    {formatCurrency(order.totalAmount)}
                  </p>
                </div>

                {/* Items breakdown */}
                <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3 space-y-1.5 text-xs">
                  {order.items.map((item, idx) => (
                    <div
                      key={`${order.id}_${idx}`}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="text-stone-800 dark:text-stone-200">
                        <strong className="font-mono-tabular">{item.quantity}×</strong>{' '}
                        {getLocalizedName(item, language)}
                      </span>
                      <span className="font-mono-tabular text-stone-600 dark:text-stone-300">
                        {formatCurrency(item.lineTotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {order.note && (
                  <p className="text-xs text-stone-600 dark:text-stone-400">
                    {t.common.notes}: {order.note}
                  </p>
                )}

                {isCancelled && order.cancelReason && (
                  <p className="text-xs font-medium text-rose-700 dark:text-rose-400">
                    {t.orders.cancelReasonPrefix} {order.cancelReason}
                  </p>
                )}

                {!isCancelled && (
                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setRestoreStockOnCancel(false);
                        setCancelTarget(order);
                      }}
                      className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>{t.orders.directCancelButton}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}

          {hasMore && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="min-h-[44px] px-5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 disabled:opacity-60"
              >
                {loadingMore ? t.common.loadingMore : t.common.loadMore}
              </button>
            </div>
          )}
        </div>
      )}

      <CancelReasonSheet
        open={!!cancelTarget}
        title={t.orders.directCancelTitle}
        description={`${
          restoreStockOnCancel
            ? t.orders.directCancelDesc
            : t.orders.directCancelKeepDeductedDesc
        }${cancelTarget?.paymentMethod === 'credit' ? ` (${t.orders.creditCancelledRestored})` : ''}`}
        label={t.pos.cancelReasonLabel}
        placeholder={t.pos.cancelReasonPlaceholder}
        confirmLabel={t.orders.directCancelButton}
        required
        danger
        stockImpact={{
          restoreStock: restoreStockOnCancel,
          onToggleRestore: setRestoreStockOnCancel,
          sectionLabel: t.orders.stockImpactLabel,
          keepDeductedLabel: t.orders.stockKeepDeductedOption,
          restoreLabel: t.orders.stockRestoreOption,
        }}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleDirectCancel}
      />
    </div>
  );
};
