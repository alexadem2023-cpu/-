import React, {useCallback, useEffect, useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {fetchAuditLogsPage} from '../services/auditService';
import {AuditLogEntry} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';

export const AuditLogPage: React.FC = () => {
  const {t, language} = useSettings();
  const {user} = useAuth();
  const cafeId = user?.cafeId || '';

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<unknown | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadFirstPage = useCallback(async () => {
    if (!cafeId) {
      setLogs([]);
      setHasMore(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAuditLogsPage({
        cafeId,
        pageSize: 40,
        cursor: null,
      });
      setLogs(res.items);
      setHasMore(res.hasMore);
      setCursor(res.lastDoc);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoading(false);
    }
  }, [cafeId, t]);

  useEffect(() => {
    void loadFirstPage();
  }, [loadFirstPage]);

  const handleLoadMore = async () => {
    if (!cafeId || !hasMore || loadingMore) return;
    setLoadingMore(true);
    setErrorMsg(null);
    try {
      const res = await fetchAuditLogsPage({
        cafeId,
        pageSize: 40,
        cursor,
      });
      setLogs((prev) => {
        const seen = new Set(prev.map((e) => e.id));
        return [...prev, ...res.items.filter((i) => !seen.has(i.id))];
      });
      setHasMore(res.hasMore);
      setCursor(res.lastDoc);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {t.audit.title}
        </h1>
        <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
          {t.audit.subtitle}
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-2">
          <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
            {t.audit.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t.audit.emptyDesc}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 divide-y divide-stone-100 dark:divide-stone-800">
            {logs.map((entry) => (
              <div key={entry.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                    {t.audit.actions[entry.action] || entry.action}
                  </span>
                  <span className="text-xs font-mono-tabular text-stone-500 dark:text-stone-400">
                    {formatDateTime(entry.createdAt, language)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
                  <span>
                    {t.audit.byLabel}{' '}
                    <strong className="font-mono-tabular text-stone-800 dark:text-stone-200">
                      @{entry.performedByUsername}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {t.audit.targetLabel}{' '}
                    <strong className="font-mono-tabular text-stone-800 dark:text-stone-200">
                      {entry.targetUsername}
                    </strong>
                  </span>
                </div>

                {entry.details && (
                  <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                    {entry.details}
                  </p>
                )}
              </div>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center">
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
    </div>
  );
};
