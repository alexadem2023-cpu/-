import React, {useEffect, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {Shift, ShiftInput} from '../types/models';
import {mapAppError} from '../utils/authErrors';
import {BottomSheet} from './BottomSheet';

interface ShiftFormSheetProps {
  open: boolean;
  editingShift: Shift | null;
  onClose: () => void;
  onCreate: (input: ShiftInput) => Promise<void>;
  onUpdate: (shift: Shift, input: ShiftInput) => Promise<void>;
}

export const ShiftFormSheet: React.FC<ShiftFormSheetProps> = ({
  open,
  editingShift,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const {t} = useSettings();
  const [name, setName] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('15:00');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingShift) {
      setName(editingShift.name);
      setStartTime(editingShift.startTime);
      setEndTime(editingShift.endTime);
    } else {
      setName('');
      setStartTime('07:00');
      setEndTime('15:00');
    }
  }, [open, editingShift]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError(t.common.requiredField);
      return;
    }

    setSubmitting(true);
    try {
      if (editingShift) {
        await onUpdate(editingShift, {name: name.trim(), startTime, endTime});
      } else {
        await onCreate({name: name.trim(), startTime, endTime});
      }
      onClose();
    } catch (err) {
      setError(mapAppError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      title={editingShift ? t.shifts.editShift : t.shifts.addShift}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
          >
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
            {t.shifts.nameLabel}
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.shifts.namePlaceholder}
            className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
        </div>

        <div className="grid grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.shifts.startTimeLabel}
            </label>
            <input
              type="time"
              required
              dir="ltr"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.shifts.endTimeLabel}
            </label>
            <input
              type="time"
              required
              dir="ltr"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-col-reverse sm:flex-row gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-medium"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-medium hover:opacity-95 transition-opacity disabled:opacity-60"
          >
            {submitting
              ? t.common.loading
              : editingShift
              ? t.common.save
              : t.common.create}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
