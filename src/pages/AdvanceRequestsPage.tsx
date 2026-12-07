import {CheckCircle2, HandCoins, XCircle} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {reviewAdvanceRequest} from '../services/advanceService';
import {AdvanceRequest} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';

interface AdvanceRequestsPageProps {
  requests: AdvanceRequest[];
  loading: boolean;
}

export const AdvanceRequestsPage: React.FC<AdvanceRequestsPageProps> = ({
  requests,
  loading,
}) => {
  const {t, language, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();

  const [reviewTarget, setReviewTarget] = useState<{
    request: AdvanceRequest;
    decision: 'approved' | 'rejected';
  } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sortedRequests = useMemo(() => {
    const rank = {pending: 0, approved: 1, rejected: 2};
    return [...requests].sort((a, b) => {
      const rDiff = rank[a.status] - rank[b.status];
      if (rDiff !== 0) return rDiff;
      return (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0);
    });
  }, [requests]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleConfirmReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminUser || !reviewTarget) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await reviewAdvanceRequest(
        adminUser,
        reviewTarget.request,
        reviewTarget.decision,
        reviewNote
      );
      showToast(
        reviewTarget.decision === 'approved'
          ? t.advanceRequests.approvedSuccess
          : t.advanceRequests.rejectedSuccess
      );
      setReviewTarget(null);
      setReviewNote('');
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {t.advanceRequests.title}
        </h1>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
          {t.advanceRequests.subtitle}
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
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-medium text-rose-800 dark:text-rose-200"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : sortedRequests.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-2">
          <HandCoins className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
            {t.advanceRequests.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t.advanceRequests.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedRequests.map((req) => {
            const statusColor =
              req.status === 'approved'
                ? 'text-emerald-700 dark:text-emerald-400'
                : req.status === 'rejected'
                  ? 'text-rose-700 dark:text-rose-400'
                  : 'text-amber-700 dark:text-amber-400';

            const statusLabel =
              req.status === 'approved'
                ? t.common.approved
                : req.status === 'rejected'
                  ? t.common.rejected
                  : t.common.pending;

            return (
              <article
                key={req.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                        {req.workerFullName}
                      </h3>
                      <span className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                        @{req.workerUsername}
                      </span>
                      <span className={`text-xs font-semibold ${statusColor}`}>
                        · {statusLabel}
                      </span>
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {formatDateTime(req.createdAt, language)} · {req.installmentsCount}{' '}
                      {t.advanceRequests.installmentsSuffix}
                    </p>
                  </div>

                  <p className="text-base font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400 shrink-0">
                    {formatCurrency(req.amount)}
                  </p>
                </div>

                <p className="text-xs text-stone-700 dark:text-stone-300 rounded-xl bg-stone-50 dark:bg-stone-800/60 px-3 py-2">
                  {req.reason}
                </p>

                {req.reviewNote && (
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {t.advanceRequests.reviewNoteLabel}: {req.reviewNote}
                  </p>
                )}

                {req.status === 'pending' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setReviewNote('');
                        setErrorMsg(null);
                        setReviewTarget({request: req, decision: 'approved'});
                      }}
                      className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{t.common.approve}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewNote('');
                        setErrorMsg(null);
                        setReviewTarget({request: req, decision: 'rejected'});
                      }}
                      className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-xs font-semibold hover:bg-rose-100 transition-colors"
                    >
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>{t.common.reject}</span>
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <BottomSheet
        open={!!reviewTarget}
        title={
          reviewTarget?.decision === 'approved'
            ? t.advanceRequests.approveTitle
            : t.advanceRequests.rejectTitle
        }
        onClose={() => setReviewTarget(null)}
      >
        <form onSubmit={(e) => void handleConfirmReview(e)} className="space-y-4">
          <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
            {reviewTarget?.decision === 'approved'
              ? t.advanceRequests.approveDesc
              : t.advanceRequests.rejectDesc}
          </p>

          {errorMsg && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {reviewTarget && (
            <div className="rounded-xl bg-stone-50 dark:bg-stone-800 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-800 dark:text-stone-200">
                {reviewTarget.request.workerFullName}
              </span>
              <span className="font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                {formatCurrency(reviewTarget.request.amount)} ({reviewTarget.request.installmentsCount}{' '}
                {t.advanceRequests.installmentsSuffix})
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.advanceRequests.reviewNoteLabel}
            </label>
            <input
              type="text"
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder={t.advanceRequests.reviewNotePlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>

          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`w-full min-h-[46px] rounded-xl text-white text-sm font-semibold disabled:opacity-60 ${
                reviewTarget?.decision === 'approved' ? 'bg-emerald-700' : 'bg-rose-700'
              }`}
            >
              {submitting ? t.common.loading : t.common.confirm}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
