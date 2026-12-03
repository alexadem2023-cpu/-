import {CheckCircle2, XCircle} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {CancelReasonSheet} from '../components/CancelReasonSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {reviewCancelRequest} from '../services/orderService';
import {CancelRequest} from '../types/models';
import {formatDateTime} from '../utils/formatters';

interface CancelRequestsPageProps {
  requests: CancelRequest[];
  loading: boolean;
}

export const CancelRequestsPage: React.FC<CancelRequestsPageProps> = ({
  requests,
  loading,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();

  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [reviewAction, setReviewAction] = useState<{
    req: CancelRequest;
    approve: boolean;
  } | null>(null);
  const [restoreStockOnApprove, setRestoreStockOnApprove] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return requests;
    return requests.filter((r) => r.status === 'pending');
  }, [requests, filter]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleReviewConfirm = async (reviewNote: string) => {
    if (!adminUser || !reviewAction) return;
    await reviewCancelRequest(
      adminUser,
      reviewAction.req,
      reviewAction.approve,
      reviewNote,
      reviewAction.approve ? restoreStockOnApprove : false
    );
    showToast(
      reviewAction.approve
        ? restoreStockOnApprove
          ? t.cancellations.approvedSuccess
          : t.cancellations.approvedKeepDeductedSuccess
        : t.cancellations.rejectedSuccess
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {t.cancellations.title}
        </h1>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
          {t.cancellations.subtitle}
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

      <div className="inline-flex p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800">
        <button
          type="button"
          onClick={() => setFilter('pending')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors ${
            filter === 'pending'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          {t.common.pending} ({requests.filter((r) => r.status === 'pending').length})
        </button>
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold transition-colors ${
            filter === 'all'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          {t.common.all} ({requests.length})
        </button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-2">
          <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
            {t.cancellations.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t.cancellations.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => (
            <article
              key={req.id}
              className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                      {t.orders.orderNumberPrefix}
                      {req.orderNumber}
                    </span>
                    <span aria-hidden="true" className="text-stone-400">·</span>
                    <span
                      className={`text-xs font-semibold ${
                        req.status === 'pending'
                          ? 'text-amber-700 dark:text-amber-400'
                          : req.status === 'approved'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {req.status === 'pending'
                        ? t.common.pending
                        : req.status === 'approved'
                        ? t.common.approved
                        : t.common.rejected}
                    </span>
                  </div>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {t.cancellations.requestedByLabel} @{req.requestedByUsername} ·{' '}
                    {formatDateTime(req.createdAt, language)}
                  </p>
                </div>

                <p className="text-base font-bold font-mono-tabular text-stone-900 dark:text-stone-100 shrink-0">
                  {formatCurrency(req.orderTotal)}
                </p>
              </div>

              <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3 text-xs text-stone-700 dark:text-stone-300">
                {req.reason}
              </div>

              {req.status !== 'pending' && req.reviewNote && (
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  @{req.reviewedByUsername}: {req.reviewNote}
                </p>
              )}

              {req.status === 'pending' && (
                <div className="pt-2 border-t border-stone-100 dark:border-stone-800 flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreStockOnApprove(false);
                      setReviewAction({req, approve: true});
                    }}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 dark:bg-emerald-600 text-white text-xs font-semibold hover:opacity-95 transition-opacity"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t.common.approve}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewAction({req, approve: false})}
                    className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-950/60 transition-colors"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>{t.common.reject}</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      <CancelReasonSheet
        open={!!reviewAction}
        title={
          reviewAction?.approve
            ? t.cancellations.approveTitle
            : t.cancellations.rejectTitle
        }
        description={
          reviewAction?.approve
            ? restoreStockOnApprove
              ? t.cancellations.approveDesc
              : t.cancellations.approveKeepDeductedDesc
            : t.cancellations.rejectDesc
        }
        label={t.cancellations.reviewNoteLabel}
        placeholder={t.cancellations.reviewNotePlaceholder}
        confirmLabel={
          reviewAction?.approve ? t.common.approve : t.common.reject
        }
        required={false}
        danger={!reviewAction?.approve}
        stockImpact={
          reviewAction?.approve
            ? {
                restoreStock: restoreStockOnApprove,
                onToggleRestore: setRestoreStockOnApprove,
                sectionLabel: t.orders.stockImpactLabel,
                keepDeductedLabel: t.orders.stockKeepDeductedOption,
                restoreLabel: t.orders.stockRestoreOption,
              }
            : undefined
        }
        onClose={() => setReviewAction(null)}
        onConfirm={handleReviewConfirm}
      />
    </div>
  );
};
