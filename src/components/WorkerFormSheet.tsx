import React, {useEffect, useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {
  AccountStatus,
  CreateWorkerInput,
  Shift,
  UpdateWorkerInput,
  UserAccount,
} from '../types/models';
import {mapAuthError} from '../utils/authErrors';
import {isValidUsername} from '../utils/formatters';
import {BottomSheet} from './BottomSheet';

interface WorkerFormSheetProps {
  open: boolean;
  editingWorker: UserAccount | null;
  shifts: Shift[];
  onClose: () => void;
  onCreate: (input: CreateWorkerInput) => Promise<void>;
  onUpdate: (worker: UserAccount, input: UpdateWorkerInput) => Promise<void>;
}

export const WorkerFormSheet: React.FC<WorkerFormSheetProps> = ({
  open,
  editingWorker,
  shifts,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const {t} = useSettings();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [monthlySalary, setMonthlySalary] = useState('');
  const [shiftId, setShiftId] = useState('');
  const [restDays, setRestDays] = useState<number[]>([]);
  const [status, setStatus] = useState<AccountStatus>('active');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingWorker) {
      setFullName(editingWorker.fullName);
      setUsername(editingWorker.username);
      setPassword('');
      setPhone(editingWorker.phone);
      setMonthlySalary(editingWorker.monthlySalary.toFixed(3));
      setShiftId(editingWorker.shiftId);
      setRestDays(editingWorker.restDays || []);
      setStatus(editingWorker.status);
    } else {
      setFullName('');
      setUsername('');
      setPassword('');
      setPhone('');
      setMonthlySalary('0.000');
      setShiftId('');
      setRestDays([]);
      setStatus('active');
    }
  }, [open, editingWorker]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (fullName.trim().length < 2) {
      setError(t.common.requiredField);
      return;
    }

    const parsedSalary = Number(monthlySalary || '0');
    const safeSalary = Number.isFinite(parsedSalary) && parsedSalary >= 0 ? parsedSalary : 0;

    if (!editingWorker) {
      if (!isValidUsername(username)) {
        setError(t.auth.errors.invalidUsernameFormat);
        return;
      }
      if (password.length < 8) {
        setError(t.auth.errors.weakPassword);
        return;
      }
    }

    setSubmitting(true);
    try {
      if (editingWorker) {
        await onUpdate(editingWorker, {
          fullName: fullName.trim(),
          phone: phone.trim(),
          monthlySalary: safeSalary,
          shiftId,
          restDays,
          status,
        });
      } else {
        await onCreate({
          fullName: fullName.trim(),
          username: username.trim().toLowerCase(),
          password,
          phone: phone.trim(),
          monthlySalary: safeSalary,
          shiftId,
          restDays,
          status,
        });
      }
      onClose();
    } catch (err) {
      setError(mapAuthError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      open={open}
      title={editingWorker ? t.workers.editWorker : t.workers.addWorker}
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
            {t.workers.fullNameLabel}
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={t.workers.fullNamePlaceholder}
            className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
            {t.workers.usernameLabel}
          </label>
          <input
            type="text"
            required={!editingWorker}
            disabled={!!editingWorker}
            dir="ltr"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={t.workers.usernamePlaceholder}
            className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
          />
          {editingWorker && (
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t.workers.usernameImmutableHint}
            </p>
          )}
        </div>

        {!editingWorker && (
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.workers.passwordLabel}
            </label>
            <input
              type="password"
              required
              minLength={8}
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t.workers.passwordPlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.workers.phoneLabel}
            </label>
            <input
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t.workers.phonePlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.workers.salaryLabel}
            </label>
            <input
              type="number"
              step="0.001"
              min="0"
              dir="ltr"
              value={monthlySalary}
              onChange={(e) => setMonthlySalary(e.target.value)}
              placeholder={t.workers.salaryPlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.workers.shiftLabel}
            </label>
            <select
              value={shiftId}
              onChange={(e) => setShiftId(e.target.value)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            >
              <option value="">{t.common.unassigned}</option>
              {shifts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.startTime} - {s.endTime})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.workers.statusLabel}
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-stone-800 min-h-[46px]">
              <button
                type="button"
                onClick={() => setStatus('active')}
                className={`rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  status === 'active'
                    ? 'bg-white dark:bg-stone-900 text-emerald-700 dark:text-emerald-400 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {t.common.active}
              </button>
              <button
                type="button"
                onClick={() => setStatus('suspended')}
                className={`rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  status === 'suspended'
                    ? 'bg-white dark:bg-stone-900 text-rose-700 dark:text-rose-400 shadow-sm'
                    : 'text-stone-600 dark:text-stone-400'
                }`}
              >
                {t.common.suspended}
              </button>
            </div>
          </div>
        </div>

        {/* Weekly Rest Days Selector */}
        <div>
          <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
            {t.workers.restDaysLabel}
          </label>
          <div className="grid grid-cols-7 gap-1.5">
            {(
              [
                {idx: 0, label: t.workers.weekdays.sun},
                {idx: 1, label: t.workers.weekdays.mon},
                {idx: 2, label: t.workers.weekdays.tue},
                {idx: 3, label: t.workers.weekdays.wed},
                {idx: 4, label: t.workers.weekdays.thu},
                {idx: 5, label: t.workers.weekdays.fri},
                {idx: 6, label: t.workers.weekdays.sat},
              ] as const
            ).map((day) => {
              const selected = restDays.includes(day.idx);
              return (
                <button
                  key={day.idx}
                  type="button"
                  onClick={() =>
                    setRestDays((prev) =>
                      prev.includes(day.idx)
                        ? prev.filter((d) => d !== day.idx)
                        : [...prev, day.idx].sort((a, b) => a - b)
                    )
                  }
                  className={`min-h-[42px] rounded-xl border text-[11px] font-semibold transition-colors px-1 ${
                    selected
                      ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                      : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-600 dark:text-stone-400'
                  }`}
                >
                  {day.label}
                </button>
              );
            })}
          </div>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            {t.workers.restDaysHint}
          </p>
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
              : editingWorker
              ? t.common.save
              : t.common.create}
          </button>
        </div>
      </form>
    </BottomSheet>
  );
};
