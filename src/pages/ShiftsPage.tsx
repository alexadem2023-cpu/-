import {Clock, Pencil, Plus, Trash2} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {ShiftFormSheet} from '../components/ShiftFormSheet';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {createShift, deleteShift, updateShift} from '../services/shiftService';
import {Shift, ShiftInput, UserAccount} from '../types/models';
import {mapAppError} from '../utils/authErrors';

interface ShiftsPageProps {
  shifts: Shift[];
  workers: UserAccount[];
  loading: boolean;
}

export const ShiftsPage: React.FC<ShiftsPageProps> = ({shifts, workers, loading}) => {
  const {t} = useSettings();
  const {user: adminUser} = useAuth();

  const [formOpen, setFormOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Shift | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const workerCountByShift = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of workers) {
      if (!w.shiftId) continue;
      map.set(w.shiftId, (map.get(w.shiftId) || 0) + 1);
    }
    return map;
  }, [workers]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleCreate = async (input: ShiftInput) => {
    if (!adminUser) return;
    await createShift(adminUser, input);
    showToast(t.shifts.createdSuccess);
  };

  const handleUpdate = async (shift: Shift, input: ShiftInput) => {
    if (!adminUser) return;
    await updateShift(adminUser, shift, input);
    showToast(t.shifts.updatedSuccess);
  };

  const handleDelete = async () => {
    if (!adminUser || !deleteTarget) return;
    setBusyDelete(true);
    setErrorMsg(null);
    try {
      await deleteShift(adminUser, deleteTarget);
      setDeleteTarget(null);
      showToast(t.shifts.deletedSuccess);
    } catch (err) {
      setErrorMsg(mapAppError(err, t));
      setDeleteTarget(null);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.shifts.title}
          </h1>
          <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">
            {t.shifts.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingShift(null);
            setFormOpen(true);
          }}
          className="min-h-[48px] px-5 flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>{t.shifts.addShift}</span>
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

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : shifts.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-8 text-center space-y-3">
          <p className="text-base font-semibold text-stone-900 dark:text-stone-100">
            {t.shifts.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {t.shifts.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingShift(null);
              setFormOpen(true);
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 px-4 text-sm font-medium text-white"
          >
            <Plus className="w-4 h-4" />
            <span>{t.shifts.addShift}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {shifts.map((shift) => {
            const count = workerCountByShift.get(shift.id) || 0;
            return (
              <article
                key={shift.id}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-stone-100 dark:bg-stone-800 text-[#3B2314] dark:text-amber-500 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {shift.name}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <span className="font-mono-tabular font-medium text-stone-700 dark:text-stone-300" dir="ltr">
                        {shift.startTime} - {shift.endTime}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {count} {t.shifts.assignedWorkersCount}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingShift(shift);
                      setFormOpen(true);
                    }}
                    aria-label={t.common.edit}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(shift)}
                    aria-label={t.common.delete}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ShiftFormSheet
        open={formOpen}
        editingShift={editingShift}
        onClose={() => setFormOpen(false)}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      <ConfirmDialog
        open={!!deleteTarget}
        title={t.shifts.deleteConfirmTitle}
        description={t.shifts.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        danger
        loading={busyDelete}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
