import {
  Ban,
  CheckCircle2,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {ResetPasswordSheet} from '../components/ResetPasswordSheet';
import {WorkerFormSheet} from '../components/WorkerFormSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  createWorkerAccount,
  deleteWorkerAccount,
  resetWorkerPassword,
  toggleWorkerStatus,
  updateWorkerAccount,
} from '../services/workerService';
import {
  CreateWorkerInput,
  Shift,
  UpdateWorkerInput,
  UserAccount,
} from '../types/models';
import {mapAppError} from '../utils/authErrors';

interface WorkersPageProps {
  workers: UserAccount[];
  shifts: Shift[];
  loading: boolean;
}

type StatusFilter = 'all' | 'active' | 'suspended';

export const WorkersPage: React.FC<WorkersPageProps> = ({workers, shifts, loading}) => {
  const {t, formatCurrency} = useSettings();
  const {user: adminUser} = useAuth();

  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<UserAccount | null>(null);
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const shiftMap = useMemo(() => {
    const map = new Map<string, Shift>();
    for (const s of shifts) map.set(s.id, s);
    return map;
  }, [shifts]);

  const filteredWorkers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return workers.filter((w) => {
      if (filter !== 'all' && w.status !== filter) return false;
      if (!term) return true;
      return (
        w.fullName.toLowerCase().includes(term) ||
        w.username.toLowerCase().includes(term) ||
        w.phone.toLowerCase().includes(term)
      );
    });
  }, [workers, filter, searchTerm]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleCreate = async (input: CreateWorkerInput) => {
    if (!adminUser) return;
    await createWorkerAccount(adminUser, input);
    showToast(t.workers.createdSuccess);
  };

  const handleUpdate = async (worker: UserAccount, input: UpdateWorkerInput) => {
    if (!adminUser) return;
    await updateWorkerAccount(adminUser, worker, input);
    showToast(t.workers.updatedSuccess);
  };

  const handleToggleStatus = async (worker: UserAccount) => {
    if (!adminUser) return;
    setErrorMsg(null);
    const nextStatus = worker.status === 'active' ? 'suspended' : 'active';
    try {
      await toggleWorkerStatus(adminUser, worker, nextStatus);
      showToast(t.workers.statusChangedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
    }
  };

  const handleResetPassword = async (worker: UserAccount, newPassword: string) => {
    if (!adminUser) return;
    await resetWorkerPassword(adminUser, worker, newPassword);
    showToast(t.workers.passwordResetSuccess);
  };

  const handleDelete = async () => {
    if (!adminUser || !deleteTarget) return;
    setBusyAction(true);
    setErrorMsg(null);
    try {
      await deleteWorkerAccount(adminUser, deleteTarget);
      setDeleteTarget(null);
      showToast(t.workers.deletedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
      setDeleteTarget(null);
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.workers.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.workers.subtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingWorker(null);
            setFormOpen(true);
          }}
          className="min-h-[48px] px-5 flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
        >
          <UserPlus className="w-4 h-4 shrink-0" />
          <span>{t.workers.addWorker}</span>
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

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-sm font-medium text-rose-700 dark:text-rose-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.workers.searchPlaceholder}
            className="w-full min-h-[44px] ps-10 pe-3.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-stone-200/70 dark:bg-stone-800 min-h-[44px] sm:w-auto">
          {(['all', 'active', 'suspended'] as StatusFilter[]).map((key) => {
            const label =
              key === 'all'
                ? t.workers.filterAll
                : key === 'active'
                ? t.workers.filterActive
                : t.workers.filterSuspended;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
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
      </div>

      {/* Workers List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : filteredWorkers.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-3">
          <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
            {t.workers.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t.workers.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingWorker(null);
              setFormOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 px-4 text-sm font-medium text-white"
          >
            <Plus className="w-4 h-4" />
            <span>{t.workers.addWorker}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredWorkers.map((worker) => {
            const assignedShift = worker.shiftId ? shiftMap.get(worker.shiftId) : undefined;
            const isSuspended = worker.status === 'suspended';

            return (
              <article
                key={worker.uid}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 truncate">
                        {worker.fullName}
                      </h3>
                      <span
                        className={`text-xs font-semibold ${
                          isSuspended
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        · {isSuspended ? t.common.suspended : t.common.active}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-mono-tabular">@{worker.username}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {assignedShift
                          ? `${assignedShift.name} (${assignedShift.startTime}-${assignedShift.endTime})`
                          : t.common.unassigned}
                      </span>
                      {worker.phone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-tabular" dir="ltr">
                            {worker.phone}
                          </span>
                        </>
                      )}
                    </div>
                    {worker.restDays && worker.restDays.length > 0 && (
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {t.workers.restDaysLabel}:{' '}
                        {worker.restDays
                          .map((d) => {
                            const map = [
                              t.workers.weekdays.sun,
                              t.workers.weekdays.mon,
                              t.workers.weekdays.tue,
                              t.workers.weekdays.wed,
                              t.workers.weekdays.thu,
                              t.workers.weekdays.fri,
                              t.workers.weekdays.sat,
                            ];
                            return map[d] || '';
                          })
                          .filter(Boolean)
                          .join('، ')}
                      </p>
                    )}
                  </div>

                  <div className="text-end shrink-0">
                    <p className="text-sm font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                      {formatCurrency(worker.monthlySalary)}
                    </p>
                  </div>
                </div>

                {/* One-Handed Action Row */}
                <div className="pt-2.5 border-t border-stone-100 dark:border-stone-800 grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingWorker(worker);
                      setFormOpen(true);
                    }}
                    className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 text-xs font-medium transition-colors px-2"
                    title={t.common.edit}
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t.common.edit}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleStatus(worker)}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-colors px-2 ${
                      isSuspended
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                        : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                    }`}
                    title={isSuspended ? t.workers.activateAccount : t.workers.suspendAccount}
                  >
                    {isSuspended ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Ban className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {isSuspended ? t.common.active : t.common.suspended}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setResetTarget(worker)}
                    aria-label={t.workers.resetPassword}
                    title={t.workers.resetPassword}
                    className="min-h-[44px] flex items-center justify-center rounded-xl bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                  >
                    <KeyRound className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(worker)}
                    aria-label={t.workers.deleteAccount}
                    title={t.workers.deleteAccount}
                    className="min-h-[44px] flex items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <WorkerFormSheet
        open={formOpen}
        editingWorker={editingWorker}
        shifts={shifts}
        onClose={() => setFormOpen(false)}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <ResetPasswordSheet
        open={!!resetTarget}
        worker={resetTarget}
        onClose={() => setResetTarget(null)}
        onSubmit={handleResetPassword}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t.workers.deleteConfirmTitle}
        description={t.workers.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        danger
        loading={busyAction}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
