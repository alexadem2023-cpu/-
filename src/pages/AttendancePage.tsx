import {
  AlertTriangle,
  CalendarDays,
  Clock,
  Edit3,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {AttendanceManualSheet} from '../components/AttendanceManualSheet';
import {BottomSheet} from '../components/BottomSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  adminDeleteManualAttendance,
  fetchAttendanceByMonth,
  fetchAttendancePage,
} from '../services/attendanceService';
import {
  AttendanceRecord,
  CafeAttendanceSettings,
  Shift,
  UserAccount,
  WorkerLiveStatus,
} from '../types/models';
import {
  computeMonthlySummaries,
  computeWorkerLiveStatus,
  formatTimeOnly,
  formatWorkedMinutes,
  getCurrentMonthKey,
  getEffectiveEarlyLeaveMinutes,
  getEffectiveLateMinutes,
  getEffectiveWorkedMinutes,
  getOpenHoursElapsed,
  isForgotCheckout,
} from '../utils/attendance';
import {mapAppError} from '../utils/authErrors';
import {getTodayDateKey} from '../utils/units';

interface AttendancePageProps {
  records: AttendanceRecord[];
  workers: UserAccount[];
  shifts: Shift[];
  cafeSettings: CafeAttendanceSettings;
  loading: boolean;
  error?: Error | null;
}

type SubTab = 'daily' | 'monthly';

export const AttendancePage: React.FC<AttendancePageProps> = ({
  records,
  workers,
  shifts,
  cafeSettings,
  loading,
  error,
}) => {
  const {t} = useSettings();
  const {user} = useAuth();

  const [subTab, setSubTab] = useState<SubTab>('daily');
  const [filterDate, setFilterDate] = useState(() => getTodayDateKey());
  const [filterWorkerUid, setFilterWorkerUid] = useState('all');
  const [filterShiftId, setFilterShiftId] = useState('all');
  const [filterMonth, setFilterMonth] = useState(() => getCurrentMonthKey());

  const [manualOpen, setManualOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AttendanceRecord | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const cafeId = user?.cafeId || '';
  const currentMonthKey = getCurrentMonthKey();
  const isLiveMonthFilter = Boolean(
    filterDate && filterDate.startsWith(currentMonthKey)
  );

  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const [pagedDaily, setPagedDaily] = useState<AttendanceRecord[]>([]);
  const [loadingDaily, setLoadingDaily] = useState(false);
  const [loadingMoreDaily, setLoadingMoreDaily] = useState(false);
  const [hasMoreDaily, setHasMoreDaily] = useState(false);
  const [dailyCursor, setDailyCursor] = useState<unknown | null>(null);
  const [fetchErrorMsg, setFetchErrorMsg] = useState<string | null>(null);

  const loadDailyFirstPage = useCallback(async () => {
    if (!cafeId) {
      setPagedDaily([]);
      setHasMoreDaily(false);
      setLoadingDaily(false);
      return;
    }
    setLoadingDaily(true);
    setFetchErrorMsg(null);
    try {
      const res = await fetchAttendancePage({
        cafeId,
        dateKey: filterDate,
        workerUid: filterWorkerUid,
        shiftId: filterShiftId,
        pageSize: 30,
        cursor: null,
      });
      setPagedDaily(res.items);
      setHasMoreDaily(res.hasMore);
      setDailyCursor(res.lastDoc);
    } catch (err) {
      setPagedDaily([]);
      setHasMoreDaily(false);
      setFetchErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingDaily(false);
    }
  }, [cafeId, filterDate, filterWorkerUid, filterShiftId, t]);

  useEffect(() => {
    if (subTab === 'daily' && !isLiveMonthFilter) {
      void loadDailyFirstPage();
    }
  }, [subTab, isLiveMonthFilter, loadDailyFirstPage]);

  const handleLoadMoreDaily = async () => {
    if (!cafeId || !hasMoreDaily || loadingMoreDaily) return;
    setLoadingMoreDaily(true);
    setFetchErrorMsg(null);
    try {
      const res = await fetchAttendancePage({
        cafeId,
        dateKey: filterDate,
        workerUid: filterWorkerUid,
        shiftId: filterShiftId,
        pageSize: 30,
        cursor: dailyCursor,
      });
      setPagedDaily((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...res.items.filter((i) => !seen.has(i.id))];
      });
      setHasMoreDaily(res.hasMore);
      setDailyCursor(res.lastDoc);
    } catch (err) {
      setHasMoreDaily(false);
      setFetchErrorMsg(mapAppError(err, t));
    } finally {
      setLoadingMoreDaily(false);
    }
  };

  const [historicalMonthRecords, setHistoricalMonthRecords] = useState<AttendanceRecord[]>([]);
  const [loadingMonthSummary, setLoadingMonthSummary] = useState(false);

  useEffect(() => {
    if (!cafeId || subTab !== 'monthly' || filterMonth === currentMonthKey) return;
    let cancelled = false;
    setLoadingMonthSummary(true);
    setFetchErrorMsg(null);
    void fetchAttendanceByMonth(cafeId, filterMonth)
      .then((list) => {
        if (!cancelled) setHistoricalMonthRecords(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setHistoricalMonthRecords([]);
          setFetchErrorMsg(mapAppError(err, t));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMonthSummary(false);
      });
    return () => {
      cancelled = true;
    };
  }, [subTab, filterMonth, currentMonthKey, cafeId, t]);

  const workerAccounts = useMemo(
    () => workers.filter((w) => w.role === 'worker'),
    [workers]
  );

  const shiftMap = useMemo(() => {
    const map = new Map<string, Shift>();
    shifts.forEach((s) => map.set(s.id, s));
    return map;
  }, [shifts]);

  const liveStatuses = useMemo(() => {
    const now = new Date(nowTick);
    return workerAccounts
      .filter((w) => w.status === 'active')
      .map((worker) => {
        const shift = shiftMap.get(worker.shiftId);
        const status: WorkerLiveStatus = computeWorkerLiveStatus(
          worker,
          shift,
          records,
          cafeSettings.lateToleranceMinutes,
          now
        );
        return {worker, shift, status};
      });
  }, [workerAccounts, shiftMap, records, cafeSettings.lateToleranceMinutes, nowTick]);

  const forgotCheckoutList = useMemo(
    () => {
      const now = new Date(nowTick);
      return records.filter((r) => isForgotCheckout(r, now));
    },
    [records, nowTick]
  );

  const dailyFiltered = useMemo(() => {
    const matchesFilters = (r: AttendanceRecord) => {
      if (filterDate && r.dateKey !== filterDate) return false;
      if (filterWorkerUid !== 'all' && r.workerUid !== filterWorkerUid) return false;
      if (filterShiftId !== 'all' && r.shiftId !== filterShiftId) return false;
      return true;
    };
    const sortByCheckInDesc = (a: AttendanceRecord, b: AttendanceRecord) => {
      const aMs = a.checkInAt instanceof Date ? a.checkInAt.getTime() : 0;
      const bMs = b.checkInAt instanceof Date ? b.checkInAt.getTime() : 0;
      return bMs - aMs;
    };

    if (isLiveMonthFilter) {
      return records.filter(matchesFilters).sort(sortByCheckInDesc);
    }

    // Merge live onSnapshot records onto paged historical results so check-outs and edits update live
    const liveMap = new Map(records.map((r) => [r.id, r]));
    const mergedMap = new Map<string, AttendanceRecord>();
    for (const item of pagedDaily) {
      mergedMap.set(item.id, liveMap.get(item.id) ?? item);
    }
    for (const liveRec of records) {
      if (matchesFilters(liveRec)) {
        mergedMap.set(liveRec.id, liveRec);
      }
    }
    return Array.from(mergedMap.values()).filter(matchesFilters).sort(sortByCheckInDesc);
  }, [isLiveMonthFilter, records, pagedDaily, filterDate, filterWorkerUid, filterShiftId]);

  const isDailyLoading = isLiveMonthFilter ? loading : loadingDaily;
  const showLoadMoreDaily = !isLiveMonthFilter && hasMoreDaily;

  const monthlyRecordsForSelectedMonth =
    filterMonth === currentMonthKey ? records : historicalMonthRecords;

  const monthlySummaries = useMemo(
    () =>
      computeMonthlySummaries(
        workerAccounts,
        monthlyRecordsForSelectedMonth,
        filterMonth,
        new Date(),
        shifts,
        cafeSettings
      ),
    [workerAccounts, monthlyRecordsForSelectedMonth, filterMonth, shifts, cafeSettings]
  );

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setManualOpen(true);
  };

  const handleOpenEdit = (record: AttendanceRecord) => {
    setEditingRecord(record);
    setManualOpen(true);
  };

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !deleteTarget) return;
    if (deleteReason.trim().length < 2) {
      setDeleteError(t.attendance.reasonRequiredError);
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await adminDeleteManualAttendance({
        adminUser: user,
        record: deleteTarget,
        reason: deleteReason,
      });
      setToast(t.attendance.manualDeletedSuccess);
      setDeleteTarget(null);
      setDeleteReason('');
      if (!isLiveMonthFilter) {
        await loadDailyFirstPage();
      }
    } catch (err) {
      setDeleteError(mapAppError(err, t));
    } finally {
      setDeleting(false);
    }
  };

  const getStatusClass = (status: WorkerLiveStatus) => {
    switch (status) {
      case 'working':
        return 'text-emerald-700 dark:text-emerald-400';
      case 'late':
        return 'text-rose-700 dark:text-rose-400';
      case 'checked_out':
        return 'text-stone-700 dark:text-stone-300';
      case 'absent':
        return 'text-amber-700 dark:text-amber-400';
      default:
        return 'text-stone-500 dark:text-stone-400';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">
            {t.attendance.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.attendance.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          disabled={workerAccounts.length === 0}
          className="min-h-[46px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{t.attendance.addManualButton}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-start gap-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t.attendance.syncPermissionError}</span>
        </div>
      )}

      {fetchErrorMsg && !error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
        >
          {fetchErrorMsg}
        </div>
      )}

      {toast && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
          {toast}
        </div>
      )}

      {/* Forgotten Check-Out (>14h) Alert */}
      {forgotCheckoutList.length > 0 && (
        <section className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/30 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{t.attendance.forgotCheckoutAlertTitle}</span>
          </div>
          <div className="divide-y divide-rose-200/70 dark:divide-rose-900/50">
            {forgotCheckoutList.map((rec) => (
              <div
                key={rec.id}
                className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-bold text-stone-900 dark:text-stone-100">
                    {rec.workerFullName}
                  </span>
                  <span className="mx-2 text-stone-500 font-mono-tabular">
                    {rec.dateKey} ({formatTimeOnly(rec.checkInAt)})
                  </span>
                  <span className="font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
                    {getOpenHoursElapsed(rec)}h · {t.attendance.forgotCheckoutHoursSuffix}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenEdit(rec)}
                  className="min-h-[36px] px-3 rounded-lg bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800"
                >
                  {t.attendance.closeNowAction}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Live Worker Status Cards */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
          <Users className="w-4 h-4 text-amber-700 dark:text-amber-500" />
          <span>{t.attendance.liveWorkersStatusTitle}</span>
        </div>

        {liveStatuses.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.noData}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {liveStatuses.map(({worker, shift, status}) => (
              <div
                key={worker.uid}
                className="rounded-xl border border-stone-100 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                    {worker.fullName}
                  </p>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                    {shift ? `${shift.name} (${shift.startTime})` : t.common.unassigned}
                  </p>
                </div>
                <span className={`text-xs font-bold whitespace-nowrap ${getStatusClass(status)}`}>
                  {t.attendance.statuses[status]}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sub-Tabs: Daily Log vs Monthly Summary */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800 max-w-sm">
        <button
          type="button"
          onClick={() => setSubTab('daily')}
          className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
            subTab === 'daily'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          {t.attendance.dailyLogTab}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('monthly')}
          className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${
            subTab === 'monthly'
              ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
              : 'text-stone-600 dark:text-stone-400'
          }`}
        >
          {t.attendance.monthlySummaryTab}
        </button>
      </div>

      {subTab === 'daily' ? (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                {t.attendance.filterDateLabel}
              </label>
              <div className="flex gap-1.5">
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  dir="ltr"
                  className="flex-1 min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
                />
                {filterDate && (
                  <button
                    type="button"
                    onClick={() => setFilterDate('')}
                    className="px-2.5 min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 text-xs text-stone-600 dark:text-stone-300"
                  >
                    {t.common.all}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                {t.attendance.filterWorkerLabel}
              </label>
              <select
                value={filterWorkerUid}
                onChange={(e) => setFilterWorkerUid(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="all">{t.common.all}</option>
                {workerAccounts.map((w) => (
                  <option key={w.uid} value={w.uid}>
                    {w.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-stone-500 dark:text-stone-400">
                {t.attendance.filterShiftLabel}
              </label>
              <select
                value={filterShiftId}
                onChange={(e) => setFilterShiftId(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs text-stone-900 dark:text-stone-100"
              >
                <option value="all">{t.common.all}</option>
                {shifts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Records List */}
          {isDailyLoading ? (
            <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.loading}</p>
          ) : dailyFiltered.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400 py-6 text-center">
              {t.attendance.noRecordsForFilter}
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {dailyFiltered.map((rec) => {
                const recWorker = workerAccounts.find((w) => w.uid === rec.workerUid);
                const recShift = shiftMap.get(rec.shiftId || recWorker?.shiftId || '');
                const effectiveWorked = getEffectiveWorkedMinutes(rec);
                const effectiveLate = getEffectiveLateMinutes(
                  rec,
                  recShift,
                  cafeSettings.lateToleranceMinutes
                );
                const effectiveEarly = getEffectiveEarlyLeaveMinutes(
                  rec,
                  recShift,
                  cafeSettings.earlyLeaveToleranceMinutes
                );

                return (
                <div
                  key={rec.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-stone-900 dark:text-stone-100">
                        {rec.workerFullName}
                      </span>
                      {rec.shiftName && (
                        <span className="text-xs text-stone-500 dark:text-stone-400">
                          · {rec.shiftName}
                        </span>
                      )}
                      {rec.isManualEdit && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                          · {t.attendance.manualEditBadge}
                        </span>
                      )}
                      {rec.isMock && (
                        <span className="text-[11px] font-mono-tabular text-stone-400">
                          [Mock]
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600 dark:text-stone-400 font-mono-tabular">
                      <span dir="ltr">{rec.dateKey}</span>
                      <span className="flex items-center gap-1" dir="ltr">
                        <Clock className="w-3.5 h-3.5" />
                        {formatTimeOnly(rec.checkInAt)} →{' '}
                        {rec.checkOutAt
                          ? formatTimeOnly(rec.checkOutAt)
                          : t.attendance.stillWorkingLabel}
                      </span>
                      {rec.checkOutAt && (
                        <span className="font-semibold text-stone-800 dark:text-stone-200">
                          {formatWorkedMinutes(
                            effectiveWorked,
                            t.attendance.hoursShort,
                            t.attendance.minutesShort
                          )}
                        </span>
                      )}
                    </div>

                    {(effectiveLate > 0 || effectiveEarly > 0 || rec.manualEditReason) && (
                      <div className="flex flex-wrap items-center gap-3 text-[11px]">
                        {effectiveLate > 0 && (
                          <span className="text-rose-700 dark:text-rose-400 font-semibold font-mono-tabular">
                            {t.attendance.lateLabel}: {effectiveLate} {t.attendance.minutesUnit}
                          </span>
                        )}
                        {effectiveEarly > 0 && (
                          <span className="text-amber-700 dark:text-amber-400 font-semibold font-mono-tabular">
                            {t.attendance.earlyLeaveLabel}: {effectiveEarly} {t.attendance.minutesUnit}
                          </span>
                        )}
                        {rec.manualEditReason && (
                          <span className="text-stone-500 dark:text-stone-400">
                            {rec.manualEditReason}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(rec)}
                      aria-label={t.common.edit}
                      className="min-h-[40px] min-w-[40px] px-2.5 flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteTarget(rec);
                        setDeleteReason('');
                        setDeleteError(null);
                      }}
                      aria-label={t.common.delete}
                      className="min-h-[40px] min-w-[40px] px-2.5 flex items-center justify-center rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          )}

          {showLoadMoreDaily && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMoreDaily}
                onClick={() => void handleLoadMoreDaily()}
                className="min-h-[42px] px-5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 disabled:opacity-60"
              >
                {loadingMoreDaily ? t.common.loadingMore : t.common.loadMore}
              </button>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
              <CalendarDays className="w-4 h-4 text-amber-700 dark:text-amber-500" />
              <span>{t.attendance.monthlySummaryTab}</span>
            </div>

            <input
              type="month"
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              dir="ltr"
              className="min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
            />
          </div>

          {loadingMonthSummary ? (
            <p className="text-xs text-stone-500 dark:text-stone-400 py-6 text-center">
              {t.common.loading}
            </p>
          ) : monthlySummaries.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400 py-6 text-center">
              {t.common.noData}
            </p>
          ) : (
            <div className="divide-y divide-stone-100 dark:divide-stone-800">
              {monthlySummaries.map((row) => (
                <div
                  key={row.worker.uid}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                      {row.worker.fullName}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
                      @{row.worker.username}
                    </p>
                  </div>

                  <div className="grid grid-cols-4 gap-3 text-center">
                    <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 px-2.5 py-2">
                      <p className="text-[10px] text-stone-500 dark:text-stone-400">
                        {t.attendance.daysPresentLabel}
                      </p>
                      <p className="text-sm font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                        {row.daysPresent}
                      </p>
                    </div>
                    <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 px-2.5 py-2">
                      <p className="text-[10px] text-stone-500 dark:text-stone-400">
                        {t.attendance.totalHoursLabel}
                      </p>
                      <p className="text-sm font-bold font-mono-tabular text-[#3B2314] dark:text-amber-400">
                        {formatWorkedMinutes(
                          row.totalWorkedMinutes,
                          t.attendance.hoursShort,
                          t.attendance.minutesShort
                        )}
                      </p>
                    </div>
                    <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 px-2.5 py-2">
                      <p className="text-[10px] text-stone-500 dark:text-stone-400">
                        {t.attendance.totalLateLabel}
                      </p>
                      <p className="text-sm font-bold font-mono-tabular text-rose-700 dark:text-rose-400">
                        {row.totalLateMinutes} {t.attendance.minutesUnit}
                      </p>
                    </div>
                    <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 px-2.5 py-2">
                      <p className="text-[10px] text-stone-500 dark:text-stone-400">
                        {t.attendance.absencesLabel}
                      </p>
                      <p className="text-sm font-bold font-mono-tabular text-amber-700 dark:text-amber-400">
                        {row.absences}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <AttendanceManualSheet
        open={manualOpen}
        editingRecord={editingRecord}
        workers={workers}
        shifts={shifts}
        settings={cafeSettings}
        onClose={() => setManualOpen(false)}
        onSaved={(msg) => {
          setToast(msg);
          if (!isLiveMonthFilter) {
            void loadDailyFirstPage();
          }
        }}
      />

      {/* Delete Attendance Sheet requiring mandatory reason */}
      <BottomSheet
        open={Boolean(deleteTarget)}
        title={t.attendance.deleteManualTitle}
        onClose={() => setDeleteTarget(null)}
      >
        <form onSubmit={(e) => void handleConfirmDelete(e)} className="space-y-4">
          <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300">
            {t.attendance.deleteManualDesc}
          </p>
          {deleteError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {deleteError}
            </div>
          )}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.attendance.reasonLabel}
            </label>
            <textarea
              rows={2}
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
              placeholder={t.attendance.reasonPlaceholder}
              required
              className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2 text-sm text-stone-900 dark:text-stone-100"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-sm font-medium"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={deleting}
              className="w-full min-h-[48px] rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-sm font-semibold disabled:opacity-60"
            >
              {deleting ? t.common.loading : t.common.delete}
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
};
