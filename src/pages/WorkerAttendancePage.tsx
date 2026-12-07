import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  MapPinOff,
  RefreshCw,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import React, {useEffect, useMemo, useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {useWorkerAttendance} from '../hooks/useAttendance';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {useWifiStatus} from '../hooks/useWifiStatus';
import {
  checkInWorkerTransaction,
  checkOutWorkerTransaction,
} from '../services/attendanceService';
import {CafeAttendanceSettings, Shift} from '../types/models';
import {
  formatLiveElapsedDuration,
  formatTimeOnly,
  formatWorkedMinutes,
  getCurrentMonthKey,
  getEffectiveEarlyLeaveMinutes,
  getEffectiveLateMinutes,
  getEffectiveWorkedMinutes,
} from '../utils/attendance';
import {mapAppError} from '../utils/authErrors';

interface WorkerAttendancePageProps {
  shift: Shift | null;
  cafeSettings: CafeAttendanceSettings;
}

export const WorkerAttendancePage: React.FC<WorkerAttendancePageProps> = ({
  shift,
  cafeSettings,
}) => {
  const {t} = useSettings();
  const {user} = useAuth();
  const {records, openRecord, loading, error: attendanceError} = useWorkerAttendance(
    user?.cafeId,
    user?.uid,
    Boolean(user && user.status === 'active')
  );
  const isOnline = useOnlineStatus();
  const {
    network,
    isCafeWifi,
    isMock,
    webMockBlocked,
    mockState,
    refresh,
    setMockState,
  } = useWifiStatus(cafeSettings);

  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthKey());
  const [now, setNow] = useState(() => new Date());
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!openRecord) return;
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(id);
  }, [openRecord]);

  const monthlyRecords = useMemo(
    () => records.filter((r) => r.monthKey === selectedMonth),
    [records, selectedMonth]
  );

  const networkBadge = useMemo(() => {
    if (!network.isWifiEnabled || !network.ssid) {
      return {
        label: t.attendance.networkStatusDisconnected,
        tone: 'text-stone-600 dark:text-stone-400',
        icon: WifiOff,
      };
    }
    if (isCafeWifi) {
      return {
        label: t.attendance.networkStatusCafe,
        tone: 'text-emerald-700 dark:text-emerald-400',
        icon: Wifi,
      };
    }
    return {
      label: t.attendance.networkStatusOther,
      tone: 'text-rose-700 dark:text-rose-400',
      icon: Wifi,
    };
  }, [network, isCafeWifi, t]);

  const handleClockAction = async () => {
    if (!user || !isCafeWifi) return;
    if (!isOnline) {
      setErrorMsg(t.attendance.offlineDisabledHint);
      return;
    }
    setFeedback(null);
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (openRecord) {
        await checkOutWorkerTransaction({
          worker: user,
          openRecord,
          shift,
          settings: cafeSettings,
        });
        setFeedback(t.attendance.checkOutSuccess);
      } else {
        await checkInWorkerTransaction({
          worker: user,
          shift,
          networkInfo: network,
          settings: cafeSettings,
          isMock,
        });
        setFeedback(t.attendance.checkInSuccess);
      }
      await refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const firebaseCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as {code?: unknown}).code || '')
          : '';
      if (msg === 'ALREADY_CHECKED_IN') {
        setErrorMsg(t.attendance.alreadyCheckedInError);
      } else if (msg === 'WIFI_REQUIRED') {
        setErrorMsg(t.attendance.mustConnectWifiHint);
      } else if (msg === 'OFFLINE_NOT_ALLOWED') {
        setErrorMsg(t.attendance.offlineDisabledHint);
      } else if (
        firebaseCode === 'permission-denied' ||
        msg.includes('permission-denied') ||
        msg.includes('Missing or insufficient permissions')
      ) {
        setErrorMsg(t.attendance.syncPermissionError);
      } else {
        setErrorMsg(mapAppError(err, t));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const StatusIcon = networkBadge.icon;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-stone-900 dark:text-stone-100">
            {t.attendance.workerTabTitle}
          </h1>
          {shift && (
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              {shift.name} ·{' '}
              <span dir="ltr" className="font-mono-tabular">
                {shift.startTime} - {shift.endTime}
              </span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          aria-label={t.common.retry}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300 hover:bg-stone-50 dark:hover:bg-stone-800"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {attendanceError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 flex items-start gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm font-medium text-rose-800 dark:text-rose-200 leading-relaxed">
            {t.attendance.syncPermissionError}
          </p>
        </div>
      )}

      {webMockBlocked && !network.errorCode && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3"
        >
          <WifiOff className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
            {t.attendance.webMockDisabledAlert}
          </p>
        </div>
      )}

      {/* Android Permission / GPS Warnings */}
      {network.errorCode === 'permission_denied' && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm font-medium text-rose-800 dark:text-rose-200 leading-relaxed">
            {t.attendance.permissionDeniedAlert}
          </p>
        </div>
      )}

      {network.errorCode === 'gps_disabled' && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3">
          <MapPinOff className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
            {t.attendance.gpsDisabledAlert}
          </p>
        </div>
      )}

      {/* Primary Wi-Fi Status + Check-In / Check-Out Action Card */}
      <section className="rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className={`flex items-center gap-2 text-sm font-bold ${networkBadge.tone}`}>
              <StatusIcon className="w-4 h-4 shrink-0" />
              <span>{networkBadge.label}</span>
            </div>
            <div className="text-xs text-stone-500 dark:text-stone-400 flex flex-wrap items-center gap-2">
              <span className="font-mono-tabular">
                SSID: {network.ssid || '—'}
              </span>
              {network.bssid && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">BSSID: {network.bssid}</span>
                </>
              )}
            </div>
          </div>

          <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 shrink-0">
            {isMock ? t.attendance.mockModeLabel : t.attendance.realModeLabel}
          </span>
        </div>

        {/* Active Shift Timer when Checked In */}
        {openRecord && (
          <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/50 p-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                {t.attendance.workingDurationLabel}
              </p>
              <p className="mt-0.5 text-xs text-emerald-700/80 dark:text-emerald-400/80 font-mono-tabular">
                {t.attendance.checkInLabel}: {formatTimeOnly(openRecord.checkInAt)}
              </p>
            </div>
            <span
              dir="ltr"
              className="text-2xl sm:text-3xl font-bold font-mono-tabular text-emerald-800 dark:text-emerald-300"
            >
              {formatLiveElapsedDuration(openRecord.checkInAt, now)}
            </span>
          </div>
        )}

        {feedback && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="space-y-2">
          <button
            type="button"
            disabled={!isOnline || !isCafeWifi || submitting || loading}
            onClick={() => void handleClockAction()}
            className={`w-full min-h-[60px] rounded-2xl text-white text-base font-bold flex items-center justify-center gap-2.5 transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
              openRecord
                ? 'bg-rose-700 hover:bg-rose-800 dark:bg-rose-600'
                : 'bg-[#3B2314] hover:opacity-95 dark:bg-amber-600'
            }`}
          >
            {openRecord ? (
              <>
                <LogOut className="w-5 h-5 shrink-0" />
                <span>
                  {submitting ? t.attendance.checkingOut : t.attendance.checkOutButton}
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-5 h-5 shrink-0" />
                <span>
                  {submitting ? t.attendance.checkingIn : t.attendance.checkInButton}
                </span>
              </>
            )}
          </button>

          {!isOnline ? (
            <p className="text-center text-xs font-medium text-amber-800 dark:text-amber-300">
              {t.attendance.offlineDisabledHint}
            </p>
          ) : (
            !isCafeWifi && (
              <p className="text-center text-xs text-stone-500 dark:text-stone-400">
                {t.attendance.mustConnectWifiHint}
              </p>
            )
          )}
        </div>

        {/* Quick 3-button MockWiFi Tester when mockModeEnabled */}
        {cafeSettings.mockModeEnabled && (
          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2">
            <p className="text-[11px] font-semibold text-stone-500 dark:text-stone-400">
              {t.settings.wifiSimulationTitle}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void setMockState('cafe')}
                className={`min-h-[42px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                  mockState === 'cafe'
                    ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                    : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                }`}
              >
                {t.attendance.mockConnectCafe}
              </button>
              <button
                type="button"
                onClick={() => void setMockState('other')}
                className={`min-h-[42px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                  mockState === 'other'
                    ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                    : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                }`}
              >
                {t.attendance.mockConnectOther}
              </button>
              <button
                type="button"
                onClick={() => void setMockState('disconnected')}
                className={`min-h-[42px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                  mockState === 'disconnected'
                    ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                    : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                }`}
              >
                {t.attendance.mockDisconnect}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Worker Monthly History */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
            <Calendar className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            <span>{t.attendance.myMonthlyHistoryTitle}</span>
          </div>

          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            dir="ltr"
            className="min-h-[40px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs font-mono-tabular text-stone-900 dark:text-stone-100"
          />
        </div>

        {loading ? (
          <p className="text-xs text-stone-500 dark:text-stone-400">{t.common.loading}</p>
        ) : monthlyRecords.length === 0 ? (
          <p className="text-xs text-stone-500 dark:text-stone-400 py-4 text-center">
            {t.attendance.noMonthlyRecords}
          </p>
        ) : (
          <div className="divide-y divide-stone-100 dark:divide-stone-800">
            {monthlyRecords.map((rec) => {
              const recShift = shift && (!rec.shiftId || rec.shiftId === shift.id) ? shift : undefined;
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
                className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span dir="ltr" className="font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                      {rec.dateKey}
                    </span>
                    {rec.isManualEdit && (
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                        · {t.attendance.manualEditBadge}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-stone-500 dark:text-stone-400 font-mono-tabular">
                    <Clock className="w-3.5 h-3.5" />
                    <span dir="ltr">
                      {formatTimeOnly(rec.checkInAt)} →{' '}
                      {rec.checkOutAt ? formatTimeOnly(rec.checkOutAt) : t.attendance.stillWorkingLabel}
                    </span>
                  </div>
                </div>

                <div className="text-end space-y-1">
                  <p className="font-bold font-mono-tabular text-stone-900 dark:text-stone-100">
                    {rec.checkOutAt
                      ? formatWorkedMinutes(
                          effectiveWorked,
                          t.attendance.hoursShort,
                          t.attendance.minutesShort
                        )
                      : t.attendance.stillWorkingLabel}
                  </p>
                  {effectiveLate > 0 && (
                    <p className="font-mono-tabular text-rose-700 dark:text-rose-400 font-semibold">
                      {t.attendance.lateLabel}: {effectiveLate} {t.attendance.minutesUnit}
                    </p>
                  )}
                  {effectiveEarly > 0 && (
                    <p className="font-mono-tabular text-amber-700 dark:text-amber-400 font-semibold">
                      {t.attendance.earlyLeaveLabel}: {effectiveEarly} {t.attendance.minutesUnit}
                    </p>
                  )}
                </div>
              </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
