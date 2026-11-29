import {
  AttendanceRecord,
  CafeAttendanceSettings,
  MonthlyWorkerSummary,
  Shift,
  UserAccount,
  WorkerLiveStatus,
} from '../types/models';
import {getTodayDateKey} from './units';

export const FORGOT_CHECKOUT_HOURS = 14;
export const FORGOT_CHECKOUT_MS = FORGOT_CHECKOUT_HOURS * 3600 * 1000;

export function getCurrentMonthKey(date: Date = new Date()): string {
  return getTodayDateKey(date).slice(0, 7);
}

export function getMonthKeyFromDateKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function getPrevMonthKey(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  let year = Number(yStr) || new Date().getFullYear();
  let month = Number(mStr) || 1;
  month -= 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

export function getWeekDateRange(refDate: Date = new Date()): {
  startDateKey: string;
  endDateKey: string;
} {
  const endDateKey = getTodayDateKey(refDate);
  const start = new Date(refDate);
  const day = start.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? 6 : day - 1;
  start.setDate(start.getDate() - diffToMonday);
  return {
    startDateKey: getTodayDateKey(start),
    endDateKey,
  };
}

export function getMonthDateRange(monthKey: string): {
  startDateKey: string;
  endDateKey: string;
} {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr) || new Date().getFullYear();
  const month = Number(mStr) || 1;
  const daysInMonth = new Date(year, month, 0).getDate();
  return {
    startDateKey: `${monthKey}-01`,
    endDateKey: `${monthKey}-${String(daysInMonth).padStart(2, '0')}`,
  };
}

export function getMonthKeysInRange(startDateKey: string, endDateKey: string): string[] {
  if (!startDateKey || !endDateKey || startDateKey > endDateKey) return [];
  const startMonth = startDateKey.slice(0, 7);
  const endMonth = endDateKey.slice(0, 7);
  const [sy, sm] = startMonth.split('-').map(Number);
  const [ey, em] = endMonth.split('-').map(Number);
  if (!sy || !sm || !ey || !em) return [startMonth];

  const keys: string[] = [];
  let y = sy;
  let m = sm;
  let guard = 0;
  while ((y < ey || (y === ey && m <= em)) && guard < 120) {
    keys.push(`${y}-${String(m).padStart(2, '0')}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard++;
  }
  return keys;
}

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec((hhmm || '').trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatTimeOnly(date: Date | null): string {
  if (!date) return '—';
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function buildDateFromKeyAndTime(dateKey: string, hhmm: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour, minute] = hhmm.split(':').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, hour || 0, minute || 0, 0, 0);
}

export function computeShiftWindow(
  dateKey: string,
  shiftStartTime: string,
  shiftEndTime: string
): {start: Date; end: Date} | null {
  const startMin = parseTimeToMinutes(shiftStartTime);
  const endMin = parseTimeToMinutes(shiftEndTime);
  if (startMin === null || endMin === null) return null;

  const start = buildDateFromKeyAndTime(dateKey, shiftStartTime);
  const end = buildDateFromKeyAndTime(dateKey, shiftEndTime);
  if (endMin <= startMin) {
    end.setDate(end.getDate() + 1);
  }
  return {start, end};
}

export function computeLateMinutes(
  checkInAt: Date,
  dateKey: string,
  shiftStartTime: string,
  lateToleranceMinutes: number
): number {
  const startMin = parseTimeToMinutes(shiftStartTime);
  if (startMin === null) return 0;

  const shiftStart = buildDateFromKeyAndTime(dateKey, shiftStartTime);
  const diffMin = Math.round((checkInAt.getTime() - shiftStart.getTime()) / 60000);
  if (diffMin <= lateToleranceMinutes) return 0;
  return Math.max(0, Math.min(1440, diffMin));
}

export function computeEarlyLeaveMinutes(
  checkOutAt: Date,
  dateKey: string,
  shiftStartTime: string,
  shiftEndTime: string,
  earlyLeaveToleranceMinutes: number
): number {
  const window = computeShiftWindow(dateKey, shiftStartTime, shiftEndTime);
  if (!window) return 0;

  const diffMin = Math.round((window.end.getTime() - checkOutAt.getTime()) / 60000);
  if (diffMin <= earlyLeaveToleranceMinutes) return 0;
  return Math.max(0, Math.min(1440, diffMin));
}

export function computeWorkedMinutes(
  checkInAt: Date | null,
  checkOutAt: Date | null
): number {
  if (!checkInAt || !checkOutAt) return 0;
  const diffMin = Math.round((checkOutAt.getTime() - checkInAt.getTime()) / 60000);
  return Math.max(0, Math.min(10000, diffMin));
}

export function getEffectiveWorkedMinutes(record: AttendanceRecord): number {
  if (!record.checkInAt || !record.checkOutAt) return 0;
  return computeWorkedMinutes(record.checkInAt, record.checkOutAt);
}

export function getEffectiveLateMinutes(
  record: AttendanceRecord,
  shift: Shift | undefined,
  lateToleranceMinutes: number
): number {
  if (!record.checkInAt) return 0;
  const startTime = shift?.startTime || record.shiftStartTime || '';
  if (!startTime) return 0;
  return computeLateMinutes(
    record.checkInAt,
    record.dateKey,
    startTime,
    lateToleranceMinutes
  );
}

export function getEffectiveEarlyLeaveMinutes(
  record: AttendanceRecord,
  shift: Shift | undefined,
  earlyLeaveToleranceMinutes: number
): number {
  if (!record.checkOutAt) return 0;
  const startTime = shift?.startTime || record.shiftStartTime || '';
  const endTime = shift?.endTime || record.shiftEndTime || '';
  if (!startTime || !endTime) return 0;
  return computeEarlyLeaveMinutes(
    record.checkOutAt,
    record.dateKey,
    startTime,
    endTime,
    earlyLeaveToleranceMinutes
  );
}

export function isForgotCheckout(
  record: AttendanceRecord,
  now: Date = new Date()
): boolean {
  if (record.checkOutAt !== null || !record.checkInAt) return false;
  return now.getTime() - record.checkInAt.getTime() >= FORGOT_CHECKOUT_MS;
}

export function getOpenHoursElapsed(
  record: AttendanceRecord,
  now: Date = new Date()
): number {
  if (!record.checkInAt) return 0;
  return Math.max(0, Math.floor((now.getTime() - record.checkInAt.getTime()) / 3600000));
}

export function formatLiveElapsedDuration(
  checkInAt: Date | null,
  now: Date = new Date()
): string {
  if (!checkInAt) return '00:00:00';
  const totalSec = Math.max(0, Math.floor((now.getTime() - checkInAt.getTime()) / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatWorkedMinutes(
  minutes: number,
  hoursShort: string,
  minutesShort: string
): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) return `${mins}${minutesShort}`;
  if (mins === 0) return `${hrs}${hoursShort}`;
  return `${hrs}${hoursShort} ${mins}${minutesShort}`;
}

export function computeWorkerLiveStatus(
  worker: UserAccount,
  shift: Shift | undefined,
  allRecords: AttendanceRecord[],
  lateToleranceMinutes: number,
  now: Date = new Date()
): WorkerLiveStatus {
  const todayKey = getTodayDateKey(now);
  const workerRecords = allRecords.filter((r) => r.workerUid === worker.uid);

  const hasOpenSession = workerRecords.some((r) => r.checkOutAt === null);
  if (hasOpenSession) {
    return 'working';
  }

  const hasTodaySession = workerRecords.some((r) => r.dateKey === todayKey);
  if (hasTodaySession) {
    return 'checked_out';
  }

  if (!shift || (worker.restDays && worker.restDays.includes(now.getDay()))) {
    return 'not_arrived';
  }

  const window = computeShiftWindow(todayKey, shift.startTime, shift.endTime);
  if (!window) {
    return 'not_arrived';
  }

  const lateCutoffMs = window.start.getTime() + lateToleranceMinutes * 60000;
  const nowMs = now.getTime();

  if (nowMs <= lateCutoffMs) {
    return 'not_arrived';
  }
  if (nowMs < window.end.getTime()) {
    return 'late';
  }
  return 'absent';
}

export function calculateWorkerAbsencesForMonth(
  worker: UserAccount,
  presentDateKeys: Set<string>,
  monthKey: string,
  now: Date = new Date()
): number {
  // Workers without an assigned shift or suspended are not scheduled
  if (worker.status !== 'active' || !worker.shiftId) {
    return 0;
  }

  const todayKey = getTodayDateKey(now);
  const currentMonthKey = getCurrentMonthKey(now);

  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  let maxDayToCheckAbsences = 0;
  if (monthKey < currentMonthKey) {
    maxDayToCheckAbsences = daysInMonth;
  } else if (monthKey === currentMonthKey) {
    maxDayToCheckAbsences = Math.max(0, now.getDate() - 1);
  }

  if (maxDayToCheckAbsences <= 0) return 0;

  const joinedDateKey = worker.createdAt
    ? getTodayDateKey(worker.createdAt)
    : '1970-01-01';
  const restSet = new Set(worker.restDays || []);

  let absences = 0;
  for (let day = 1; day <= maxDayToCheckAbsences; day++) {
    const dKey = `${monthKey}-${String(day).padStart(2, '0')}`;
    if (dKey < joinedDateKey || (dKey >= todayKey && monthKey === currentMonthKey)) {
      continue;
    }
    const dayOfWeek = new Date(year, monthIndex, day).getDay();
    if (restSet.has(dayOfWeek)) {
      continue;
    }
    if (!presentDateKeys.has(dKey)) {
      absences++;
    }
  }
  return absences;
}

export function computeMonthlySummaries(
  workers: UserAccount[],
  allRecords: AttendanceRecord[],
  monthKey: string,
  now: Date = new Date(),
  shifts: Shift[] = [],
  settings?: Pick<CafeAttendanceSettings, 'lateToleranceMinutes' | 'earlyLeaveToleranceMinutes'>
): MonthlyWorkerSummary[] {
  const activeWorkers = workers.filter((w) => w.role === 'worker');
  const shiftMap = new Map(shifts.map((s) => [s.id, s]));
  const lateTol = settings?.lateToleranceMinutes ?? 10;
  const earlyTol = settings?.earlyLeaveToleranceMinutes ?? 10;

  return activeWorkers.map((worker) => {
    const workerMonthRecords = allRecords.filter(
      (r) => r.workerUid === worker.uid && r.monthKey === monthKey
    );

    const presentDateKeys = new Set<string>();
    let totalWorkedMinutes = 0;
    let totalLateMinutes = 0;
    let totalEarlyLeaveMinutes = 0;

    for (const rec of workerMonthRecords) {
      presentDateKeys.add(rec.dateKey);
      const shift = shiftMap.get(rec.shiftId || worker.shiftId);
      totalWorkedMinutes += getEffectiveWorkedMinutes(rec);
      totalLateMinutes += getEffectiveLateMinutes(rec, shift, lateTol);
      totalEarlyLeaveMinutes += getEffectiveEarlyLeaveMinutes(rec, shift, earlyTol);
    }

    const absences = calculateWorkerAbsencesForMonth(
      worker,
      presentDateKeys,
      monthKey,
      now
    );

    return {
      worker,
      daysPresent: presentDateKeys.size,
      totalWorkedMinutes,
      totalLateMinutes,
      totalEarlyLeaveMinutes,
      absences,
    };
  });
}
