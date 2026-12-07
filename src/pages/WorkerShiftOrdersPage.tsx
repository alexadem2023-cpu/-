import {CheckCircle2, ClipboardCheck, XCircle} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {CancelReasonSheet} from '../components/CancelReasonSheet';
import {WorkerShiftClosingModal} from '../components/WorkerShiftClosingModal';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {createDefaultCafeSettings} from '../services/cafeSettingsService';
import {requestOrderCancel} from '../services/orderService';
import {
  CafeAttendanceSettings,
  CancelRequest,
  Order,
  Shift,
  ShiftClosing,
} from '../types/models';
import {formatDateTime, getLocalizedName} from '../utils/formatters';

interface WorkerShiftOrdersPageProps {
  orders: Order[];
  cancelRequests: CancelRequest[];
  loading: boolean;
  shift?: Shift | null;
  cafeSettings?: CafeAttendanceSettings;
  todayClosing?: ShiftClosing | null;
}

export const WorkerShiftOrdersPage: React.FC<WorkerShiftOrdersPageProps> = ({
  orders,
  cancelRequests,
  loading,
  shift = null,
  cafeSettings = createDefaultCafeSettings(),
  todayClosing = null,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user} = useAuth();

  const [requestTarget, setRequestTarget] = useState<Order | null>(null);
  const [closingOpen, setClosingOpen] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const requestStatusByOrderId = useMemo(() => {
    const map = new Map<string, CancelRequest>();
    for (const r of cancelRequests) {
      if (!map.has(r.orderId)) {
        map.set(r.orderId, r);
      }
    }
    return map;
  }, [cancelRequests]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleRequestCancel = async (reason: string) => {
    if (!user || !requestTarget) return;
    await requestOrderCancel(user, requestTarget, reason);
    showToast(t.pos.cancelRequestSent);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.pos.todayShiftOrdersTitle}
          </h1>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
            {t.pos.payCashOption} / {t.pos.payCreditOption}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setClosingOpen(true)}
          className={`min-h-[44px] px-3.5 inline-flex items-center gap-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
            todayClosing
              ? 'border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-[#3B2314] dark:bg-amber-600 text-white hover:opacity-95'
          }`}
        >
          {todayClosing ? (
            <>
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.shiftClosings.workerShiftClosedBadge}</span>
            </>
          ) : (
            <>
              <ClipboardCheck className="w-4 h-4 shrink-0" />
              <span>{t.shiftClosings.workerCloseShiftButton}</span>
            </>
          )}
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-200"
        >
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.pos.noShiftOrdersToday}
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const isCancelled = order.status === 'cancelled';
            const cancelReq = requestStatusByOrderId.get(order.id);
            const hasPendingReq = cancelReq?.status === 'pending';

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
                      @{order.workerUsername} · {formatDateTime(order.createdAt, language)}
                    </p>
                  </div>

                  <p className="text-base font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400 shrink-0">
                    {formatCurrency(order.totalAmount)}
                  </p>
                </div>

                <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3 space-y-1 text-xs">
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
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {t.common.notes}: {order.note}
                  </p>
                )}

                {!isCancelled && (
                  <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex items-center justify-between gap-2">
                    {hasPendingReq ? (
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                        {t.pos.cancelRequestedBadge}
                      </span>
                    ) : cancelReq?.status === 'rejected' ? (
                      <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                        {t.common.rejected}
                      </span>
                    ) : (
                      <span />
                    )}

                    {!hasPendingReq && (
                      <button
                        type="button"
                        onClick={() => setRequestTarget(order)}
                        className="min-h-[40px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>{t.pos.requestCancel}</span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <CancelReasonSheet
        open={!!requestTarget}
        title={t.pos.requestCancel}
        description={`${t.orders.orderNumberPrefix}${requestTarget?.orderNumber || ''} · ${formatCurrency(requestTarget?.totalAmount || 0)}`}
        label={t.pos.cancelReasonLabel}
        placeholder={t.pos.cancelReasonPlaceholder}
        confirmLabel={t.pos.submitCancelRequest}
        required
        danger
        onClose={() => setRequestTarget(null)}
        onConfirm={handleRequestCancel}
      />

      <WorkerShiftClosingModal
        open={closingOpen}
        onClose={() => setClosingOpen(false)}
        orders={orders}
        shift={shift}
        cafeSettings={cafeSettings}
        todayClosing={todayClosing}
        onSuccess={() => showToast(t.shiftClosings.createdSuccess)}
      />
    </div>
  );
};
