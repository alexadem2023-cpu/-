import React, {useEffect, useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  adminCreateManualAttendance,
  adminUpdateManualAttendance,
} from '../services/attendanceService';
import {
  AttendanceRecord,
  CafeAttendanceSettings,
  Shift,
  UserAccount,
} from '../types/models';
import {formatTimeOnly} from '../utils/attendance';
import {mapAppError} from '../utils/authErrors';
import {getTodayDateKey} from '../utils/units';
import {BottomSheet} from './BottomSheet';

interface AttendanceManualSheetProps {
  open: boolean;
  editingRecord: AttendanceRecord | null;
  workers: UserAccount[];
  shifts: Shift[];
  settings: CafeAttendanceSettings;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export const AttendanceManualSheet: React.FC<AttendanceManualSheetProps> = ({
  open,
  editingRecord,
  workers,
  shifts,
  settings,
  onClose,
  onSaved,
}) => {
  const {t} = useSettings();
  const {user} = useAuth();

  const workerAccounts = workers.filter((w) => w.role === 'worker');

  const [workerUid, setWorkerUid] = useState('');
  const [dateKey, setDateKey] = useState(getTodayDateKey());
  const [checkInTime, setCheckInTime] = useState('08:00');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingRecord) {
      setWorkerUid(editingRecord.workerUid);
      setDateKey(editingRecord.dateKey);
      setCheckInTime(formatTimeOnly(editingRecord.checkInAt) === '—' ? '08:00' : formatTimeOnly(editingRecord.checkInAt));
      if (editingRecord.checkOutAt) {
        setCheckOutTime(formatTimeOnly(editingRecord.checkOutAt));
      } else {
        setCheckOutTime(editingRecord.shiftEndTime || formatTimeOnly(new Date()));
      }
      setReason(editingRecord.manualEditReason || '');
    } else {
      setWorkerUid(workerAccounts[0]?.uid || '');
      setDateKey(getTodayDateKey());
      setCheckInTime('08:00');
      setCheckOutTime('16:00');
      setReason('');
    }
  }, [open, editingRecord]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);

    if (reason.trim().length < 2) {
      setError(t.attendance.reasonRequiredError);
      return;
    }

    const targetWorker = workers.find((w) => w.uid === workerUid);
    if (!targetWorker) {
      setError(t.common.requiredField);
      return;
    }

    const shift = shifts.find((s) => s.id === targetWorker.shiftId) || null;

    setSubmitting(true);
    try {
      if (editingRecord) {
        await adminUpdateManualAttendance({
          adminUser: user,
          existingRecord: editingRecord,
          shift,
          input: {
            workerUid,
            dateKey,
            checkInTime,
            checkOutTime,
            reason,
          },
          settings,
        });
      } else {
        await adminCreateManualAttendance({
          adminUser: user,
          targetWorker,
          shift,
          input: {
            workerUid,
            dateKey,
            checkInTime,
            checkOutTime,
            reason,
          },
          settings,
        });
      }
      onSaved(t.attendance.manualSavedSuccess);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'ALREADY_CHECKED_IN') {
        setError(t.attendance.alreadyCheckedInError);
      } else if (msg === 'REASON_REQUIRED') {
        setError(t.attendance.reasonRequiredError);
      } else {
        setError(mapAppError(err, t));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      title={editingRecord ? t.attendance.editManualTitle : t.attendance.addManualTitle}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
            {t.attendance.filterWorkerLabel}
          </label>
          <select
            value={workerUid}
            disabled={Boolean(editingRecord)}
            onChange={(e) => setWorkerUid(e.target.value)}
            required
            className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 disabled:opacity-60"
          >
            {workerAccounts.map((w) => (
              <option key={w.uid} value={w.uid}>
                {w.fullName} (@{w.username})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
            {t.attendance.filterDateLabel}
          </label>
          <input
            type="date"
            value={dateKey}
            onChange={(e) => setDateKey(e.target.value)}
            required
            dir="ltr"
            className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.attendance.checkInLabel}
            </label>
            <input
              type="time"
              value={checkInTime}
              onChange={(e) => setCheckInTime(e.target.value)}
              required
              dir="ltr"
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
              {t.attendance.checkOutLabel} ({t.common.optional})
            </label>
            <input
              type="time"
              value={checkOutTime}
              onChange={(e) => setCheckOutTime(e.target.value)}
              dir="ltr"
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
            {t.attendance.reasonLabel}
          </label>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t.attendance.reasonPlaceholder}
            required
            className="w-full rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 py-2.5 text-sm text-stone-900 dark:text-stone-100"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? t.common.loading : t.common.save}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
