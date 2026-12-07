import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  DatabaseBackup,
  Globe,
  KeyRound,
  Link2,
  LogOut,
  Mail,
  Moon,
  Plus,
  RefreshCw,
  Router,
  Shield,
  SlidersHorizontal,
  Sun,
  Trash2,
  Unlink,
  UserCheck,
  UserX,
  Wifi,
} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {useCafeSettings} from '../hooks/useCafeSettings';
import {useWifiStatus} from '../hooks/useWifiStatus';
import {
  cancelAdminInvite,
  createAdminInvite,
  subscribeToAdminInvites,
  subscribeToAdmins,
  toggleAdminStatus,
} from '../services/adminInviteService';
import {
  changeOwnPassword,
  linkGoogleAccount,
  unlinkGoogleAccount,
} from '../services/authService';
import {exportCafeBackupJson} from '../services/backupService';
import {saveCafeSettings} from '../services/cafeSettingsService';
import {rebuildDailySummaries} from '../services/dailySummaryService';
import {normalizeBssid, normalizeSsid} from '../services/wifiProvider';
import {getWifiProvider} from '../services/wifiProviderFactory';
import {
  AdminInvite,
  ApprovedWifiNetwork,
  CafeAttendanceSettings,
  LanguageCode,
  UserAccount,
} from '../types/models';
import {mapAppError, mapAuthError} from '../utils/authErrors';
import {formatDateTime, isValidEmail} from '../utils/formatters';
import {PWAInstallButton} from './PWAInstallButton';

const LANGUAGES: {code: LanguageCode; label: string}[] = [
  {code: 'ar', label: 'العربية'},
  {code: 'en', label: 'English'},
  {code: 'fr', label: 'Français'},
];

interface SettingsPanelProps {
  cafeSettings?: CafeAttendanceSettings;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  cafeSettings: externalCafeSettings,
}) => {
  const {language, setLanguage, theme, setTheme, t} = useSettings();
  const {user, cafe, authProviders, refreshAuthProviders, logout} = useAuth();
  const {cafeSettings: fetchedSettings} = useCafeSettings(
    user?.cafeId,
    !externalCafeSettings && Boolean(user)
  );
  const activeSettings = externalCafeSettings || fetchedSettings;

  const {
    network,
    isCafeWifi,
    mockState,
    setMockState,
    refresh: refreshWifi,
  } = useWifiStatus(activeSettings);

  const isAdmin = user?.role === 'admin';
  const isPrimaryAdmin = Boolean(
    isAdmin && user?.uid && cafe?.ownerUid && user.uid === cafe.ownerUid
  );

  // Admin Wi-Fi configuration form state
  const [allowedNetworks, setAllowedNetworks] = useState<ApprovedWifiNetwork[]>(
    activeSettings.allowedNetworks
  );
  const [newSsid, setNewSsid] = useState('');
  const [newBssid, setNewBssid] = useState('');
  const [lateTolerance, setLateTolerance] = useState<number>(
    activeSettings.lateToleranceMinutes
  );
  const [earlyTolerance, setEarlyTolerance] = useState<number>(
    activeSettings.earlyLeaveToleranceMinutes
  );
  const [mockModeEnabled, setMockModeEnabled] = useState<boolean>(
    activeSettings.mockModeEnabled
  );
  const [autoDeductionEnabled, setAutoDeductionEnabled] = useState<boolean>(
    activeSettings.autoAttendanceDeductionEnabled
  );
  const [latePenaltyPerMinute, setLatePenaltyPerMinute] = useState<string>(
    activeSettings.latePenaltyPerMinute.toFixed(3)
  );
  const [absencePenaltyPerDay, setAbsencePenaltyPerDay] = useState<string>(
    activeSettings.absencePenaltyPerDay.toFixed(3)
  );
  const [shiftClosingThreshold, setShiftClosingThreshold] = useState<string>(
    (activeSettings.shiftClosingDiffThreshold ?? 5).toFixed(3)
  );
  const [savingWifi, setSavingWifi] = useState(false);
  const [savingPayrollCfg, setSavingPayrollCfg] = useState(false);
  const [savingClosingCfg, setSavingClosingCfg] = useState(false);
  const [rebuildingSummaries, setRebuildingSummaries] = useState(false);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [wifiFormError, setWifiFormError] = useState<string | null>(null);
  const [payrollCfgError, setPayrollCfgError] = useState<string | null>(null);
  const [closingCfgError, setClosingCfgError] = useState<string | null>(null);
  const [wifiSavedToast, setWifiSavedToast] = useState(false);
  const [payrollSavedToast, setPayrollSavedToast] = useState(false);
  const [closingSavedToast, setClosingSavedToast] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState<string | null>(null);

  // Self-service password change state (Admin & Worker with password provider)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Admin Google account linking state
  const [googleLinkLoading, setGoogleLinkLoading] = useState(false);
  const [googleLinkError, setGoogleLinkError] = useState<string | null>(null);
  const [googleLinkSuccess, setGoogleLinkSuccess] = useState<string | null>(null);

  // Primary admin multi-admin & invites state
  const [cafeAdmins, setCafeAdmins] = useState<UserAccount[]>([]);
  const [pendingInvites, setPendingInvites] = useState<AdminInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  const [inviteActionKey, setInviteActionKey] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [inviteSuccess, setInviteSuccess] = useState<string | null>(null);

  useEffect(() => {
    setAllowedNetworks(activeSettings.allowedNetworks);
    setLateTolerance(activeSettings.lateToleranceMinutes);
    setEarlyTolerance(activeSettings.earlyLeaveToleranceMinutes);
    setMockModeEnabled(activeSettings.mockModeEnabled);
    setAutoDeductionEnabled(activeSettings.autoAttendanceDeductionEnabled);
    setLatePenaltyPerMinute(activeSettings.latePenaltyPerMinute.toFixed(3));
    setAbsencePenaltyPerDay(activeSettings.absencePenaltyPerDay.toFixed(3));
    setShiftClosingThreshold((activeSettings.shiftClosingDiffThreshold ?? 5).toFixed(3));
  }, [activeSettings]);

  useEffect(() => {
    if (!isPrimaryAdmin || !user?.cafeId) {
      setCafeAdmins([]);
      setPendingInvites([]);
      return;
    }

    const unsubAdmins = subscribeToAdmins(
      user.cafeId,
      (list) => setCafeAdmins(list),
      () => setInviteError(t.settings.invitePermissionError)
    );
    const unsubInvites = subscribeToAdminInvites(
      (list) => setPendingInvites(list),
      () => setInviteError(t.settings.invitePermissionError)
    );

    return () => {
      unsubAdmins();
      unsubInvites();
    };
  }, [isPrimaryAdmin, user?.cafeId, t.settings.invitePermissionError]);

  const handleUseCurrentNetwork = async () => {
    setWifiFormError(null);
    const {provider} = getWifiProvider(mockModeEnabled);
    const info = await provider.getCurrentNetwork();
    if (info.errorCode === 'permission_denied') {
      setWifiFormError(t.attendance.permissionDeniedAlert);
      return;
    }
    if (info.errorCode === 'gps_disabled') {
      setWifiFormError(t.attendance.gpsDisabledAlert);
      return;
    }
    if (!info.ssid || !info.bssid) {
      setWifiFormError(t.attendance.networkStatusDisconnected);
      return;
    }
    setNewSsid(info.ssid);
    setNewBssid(normalizeBssid(info.bssid));
  };

  const handleAddNetwork = () => {
    setWifiFormError(null);
    const ssid = normalizeSsid(newSsid);
    const bssid = normalizeBssid(newBssid);
    if (!ssid || !bssid) {
      setWifiFormError(t.settings.duplicateOrInvalidNetwork);
      return;
    }
    const exists = allowedNetworks.some(
      (n) =>
        normalizeSsid(n.ssid) === ssid &&
        normalizeBssid(n.bssid) === bssid
    );
    if (exists) {
      setWifiFormError(t.settings.duplicateOrInvalidNetwork);
      return;
    }
    setAllowedNetworks((prev) => [...prev, {ssid, bssid}].slice(0, 10));
    setNewSsid('');
    setNewBssid('');
  };

  const handleRemoveNetwork = (index: number) => {
    setAllowedNetworks((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveWifiSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setWifiFormError(null);
    setWifiSavedToast(false);
    setSavingWifi(true);
    try {
      await saveCafeSettings(user, {
        allowedNetworks,
        lateToleranceMinutes: lateTolerance,
        earlyLeaveToleranceMinutes: earlyTolerance,
        mockModeEnabled,
        autoAttendanceDeductionEnabled: autoDeductionEnabled,
        latePenaltyPerMinute: Number(latePenaltyPerMinute || '0'),
        absencePenaltyPerDay: Number(absencePenaltyPerDay || '0'),
        shiftClosingDiffThreshold: Math.max(0, Number(shiftClosingThreshold || '5')),
        defaultCustomerCreditLimit: activeSettings.defaultCustomerCreditLimit ?? 50,
        maxCustomerCreditLimit: activeSettings.maxCustomerCreditLimit ?? 0,
      });
      setWifiSavedToast(true);
      await refreshWifi();
    } catch (err) {
      setWifiFormError(mapAppError(err, t));
    } finally {
      setSavingWifi(false);
    }
  };

  const handleSavePayrollSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setPayrollCfgError(null);
    setPayrollSavedToast(false);
    setSavingPayrollCfg(true);
    try {
      await saveCafeSettings(user, {
        allowedNetworks: activeSettings.allowedNetworks,
        lateToleranceMinutes: activeSettings.lateToleranceMinutes,
        earlyLeaveToleranceMinutes: activeSettings.earlyLeaveToleranceMinutes,
        mockModeEnabled: activeSettings.mockModeEnabled,
        autoAttendanceDeductionEnabled: autoDeductionEnabled,
        latePenaltyPerMinute: Math.max(0, Number(latePenaltyPerMinute || '0')),
        absencePenaltyPerDay: Math.max(0, Number(absencePenaltyPerDay || '0')),
        shiftClosingDiffThreshold: Math.max(0, Number(shiftClosingThreshold || '5')),
        defaultCustomerCreditLimit: activeSettings.defaultCustomerCreditLimit ?? 50,
        maxCustomerCreditLimit: activeSettings.maxCustomerCreditLimit ?? 0,
      });
      setPayrollSavedToast(true);
    } catch (err) {
      setPayrollCfgError(mapAppError(err, t));
    } finally {
      setSavingPayrollCfg(false);
    }
  };

  const handleSaveClosingSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;
    setClosingCfgError(null);
    setClosingSavedToast(false);
    setSavingClosingCfg(true);
    try {
      await saveCafeSettings(user, {
        allowedNetworks: activeSettings.allowedNetworks,
        lateToleranceMinutes: activeSettings.lateToleranceMinutes,
        earlyLeaveToleranceMinutes: activeSettings.earlyLeaveToleranceMinutes,
        mockModeEnabled: activeSettings.mockModeEnabled,
        autoAttendanceDeductionEnabled: activeSettings.autoAttendanceDeductionEnabled,
        latePenaltyPerMinute: activeSettings.latePenaltyPerMinute,
        absencePenaltyPerDay: activeSettings.absencePenaltyPerDay,
        shiftClosingDiffThreshold: Math.max(0, Number(shiftClosingThreshold || '0')),
        defaultCustomerCreditLimit: activeSettings.defaultCustomerCreditLimit ?? 50,
        maxCustomerCreditLimit: activeSettings.maxCustomerCreditLimit ?? 0,
      });
      setClosingSavedToast(true);
    } catch (err) {
      setClosingCfgError(mapAppError(err, t));
    } finally {
      setSavingClosingCfg(false);
    }
  };

  const handleRebuildSummaries = async () => {
    if (!user || !isAdmin || rebuildingSummaries) return;
    setMaintenanceMessage(null);
    setClosingCfgError(null);
    setRebuildingSummaries(true);
    try {
      const res = await rebuildDailySummaries(user);
      setMaintenanceMessage(`${t.settings.rebuildSummariesDone} (${res.daysRebuilt})`);
    } catch (err) {
      setClosingCfgError(mapAppError(err, t));
    } finally {
      setRebuildingSummaries(false);
    }
  };

  const handleExportBackup = async () => {
    if (!user || !isAdmin || exportingBackup) return;
    setMaintenanceMessage(null);
    setClosingCfgError(null);
    setExportingBackup(true);
    try {
      const res = await exportCafeBackupJson(user);
      setMaintenanceMessage(`${t.settings.exportBackupDone} (${res.documentsCount})`);
    } catch (err) {
      setClosingCfgError(mapAppError(err, t));
    } finally {
      setExportingBackup(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError(t.settings.wrongCurrentPassword);
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError(t.settings.passwordMinLengthError);
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError(t.settings.passwordMismatchError);
      return;
    }

    setChangingPassword(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess(t.settings.passwordChangedSuccess);
    } catch (err) {
      const code = (err as {code?: string})?.code || '';
      if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential' ||
        code === 'auth/invalid-login-credentials'
      ) {
        setPasswordError(t.settings.wrongCurrentPassword);
      } else if (code === 'auth/weak-password') {
        setPasswordError(t.settings.weakNewPassword);
      } else if (
        code === 'auth/requires-recent-login' ||
        code === 'auth/user-token-expired'
      ) {
        setPasswordError(t.settings.requiresRecentLoginError);
      } else if (code === 'auth/too-many-requests') {
        setPasswordError(t.auth.errors.tooManyRequests);
      } else if (code === 'auth/network-request-failed') {
        setPasswordError(t.auth.errors.networkError);
      } else {
        setPasswordError(mapAppError(err, t));
      }
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLinkGoogle = async () => {
    if (!isAdmin || googleLinkLoading) return;
    setGoogleLinkError(null);
    setGoogleLinkSuccess(null);
    setGoogleLinkLoading(true);
    try {
      await linkGoogleAccount();
      refreshAuthProviders();
      setGoogleLinkSuccess(t.settings.googleLinkedSuccess);
    } catch (err) {
      const code = (err as {code?: string})?.code || '';
      if (
        code === 'auth/credential-already-in-use' ||
        code === 'auth/email-already-in-use' ||
        code === 'auth/provider-already-linked'
      ) {
        setGoogleLinkError(t.settings.googleAlreadyInUseError);
      } else if (
        code === 'auth/requires-recent-login' ||
        code === 'auth/user-token-expired'
      ) {
        setGoogleLinkError(t.settings.googleRequiresRecentLoginError);
      } else {
        setGoogleLinkError(mapAuthError(err, t));
      }
    } finally {
      setGoogleLinkLoading(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    if (!isAdmin || googleLinkLoading) return;
    if (authProviders.providersCount <= 1) {
      setGoogleLinkError(t.settings.cannotUnlinkSoleProviderError);
      return;
    }
    setGoogleLinkError(null);
    setGoogleLinkSuccess(null);
    setGoogleLinkLoading(true);
    try {
      await unlinkGoogleAccount();
      refreshAuthProviders();
      setGoogleLinkSuccess(t.settings.googleUnlinkedSuccess);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      const code = (err as {code?: string})?.code || '';
      if (msg === 'CANNOT_UNLINK_SOLE_PROVIDER') {
        setGoogleLinkError(t.settings.cannotUnlinkSoleProviderError);
      } else if (
        code === 'auth/requires-recent-login' ||
        code === 'auth/user-token-expired'
      ) {
        setGoogleLinkError(t.settings.googleRequiresRecentLoginError);
      } else {
        setGoogleLinkError(mapAuthError(err, t));
      }
    } finally {
      setGoogleLinkLoading(false);
    }
  };

  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isPrimaryAdmin || inviteSubmitting) return;
    setInviteError(null);
    setInviteSuccess(null);

    const normalizedEmail = inviteEmail.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setInviteError(t.settings.invalidInviteEmail);
      return;
    }

    setInviteSubmitting(true);
    try {
      await createAdminInvite(user, normalizedEmail);
      setInviteEmail('');
      setInviteSuccess(t.settings.inviteSentSuccess);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'INVALID_INVITE_EMAIL') {
        setInviteError(t.settings.invalidInviteEmail);
      } else {
        setInviteError(t.settings.invitePermissionError);
      }
    } finally {
      setInviteSubmitting(false);
    }
  };

  const handleCancelInvite = async (email: string) => {
    if (!user || !isPrimaryAdmin || inviteActionKey) return;
    setInviteError(null);
    setInviteSuccess(null);
    setInviteActionKey(`cancel:${email}`);
    try {
      await cancelAdminInvite(user, email);
      setInviteSuccess(t.settings.inviteCancelledSuccess);
    } catch {
      setInviteError(t.settings.invitePermissionError);
    } finally {
      setInviteActionKey(null);
    }
  };

  const handleToggleAdminStatus = async (targetAdmin: UserAccount) => {
    if (!user || !isPrimaryAdmin || inviteActionKey) return;
    if (targetAdmin.uid === user.uid || targetAdmin.uid === cafe?.ownerUid) return;
    setInviteError(null);
    setInviteSuccess(null);
    setInviteActionKey(`admin:${targetAdmin.uid}`);
    const nextStatus = targetAdmin.status === 'active' ? 'suspended' : 'active';
    try {
      await toggleAdminStatus(user, targetAdmin, nextStatus);
      setInviteSuccess(t.settings.adminStatusUpdated);
    } catch {
      setInviteError(t.settings.invitePermissionError);
    } finally {
      setInviteActionKey(null);
    }
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">
          {t.settings.title}
        </h2>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
          {t.settings.subtitle}
        </p>
      </div>

      {/* Language Selector */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
          <Globe className="w-4 h-4 text-amber-700 dark:text-amber-500" />
          <span>{t.settings.languageLabel}</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
          {LANGUAGES.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setLanguage(item.code)}
              className={`min-h-[44px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                language === item.code
                  ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-sm'
                  : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {/* Theme Selector */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
          {theme === 'dark' ? (
            <Moon className="w-4 h-4 text-amber-500" />
          ) : (
            <Sun className="w-4 h-4 text-amber-700" />
          )}
          <span>{t.settings.themeLabel}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              theme === 'light'
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            <Sun className="w-4 h-4" />
            <span>{t.settings.themeLight}</span>
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`min-h-[44px] flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              theme === 'dark'
                ? 'bg-stone-900 text-stone-100 shadow-sm'
                : 'text-stone-600 dark:text-stone-400'
            }`}
          >
            <Moon className="w-4 h-4" />
            <span>{t.settings.themeDark}</span>
          </button>
        </div>
      </section>

      {/* Admin Wi-Fi & Attendance Settings */}
      {isAdmin && (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
              <Router className="w-4 h-4 text-amber-700 dark:text-amber-500" />
              <span>{t.settings.wifiAdminTitle}</span>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t.settings.wifiAdminDesc}
            </p>
          </div>

          {wifiFormError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {wifiFormError}
            </div>
          )}

          {wifiSavedToast && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.settings.wifiSettingsSaved}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSaveWifiSettings(e)} className="space-y-4">
            {/* Approved Networks List */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.settings.allowedNetworksLabel}
              </p>

              {allowedNetworks.length === 0 ? (
                <p className="text-xs text-stone-500 dark:text-stone-400 rounded-xl border border-dashed border-stone-200 dark:border-stone-800 px-3 py-2.5">
                  {t.settings.noNetworksAdded}
                </p>
              ) : (
                <div className="space-y-2">
                  {allowedNetworks.map((net, idx) => (
                    <div
                      key={`${net.ssid}-${net.bssid}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-stone-900 dark:text-stone-100 truncate">
                          {net.ssid}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400">
                          {net.bssid}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveNetwork(idx)}
                        aria-label={t.common.delete}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Network Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <input
                  type="text"
                  value={newSsid}
                  onChange={(e) => setNewSsid(e.target.value)}
                  placeholder={t.settings.ssidPlaceholder}
                  aria-label={t.settings.ssidLabel}
                  className="min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs text-stone-900 dark:text-stone-100"
                />
                <input
                  type="text"
                  value={newBssid}
                  onChange={(e) => setNewBssid(e.target.value.toUpperCase())}
                  placeholder={t.settings.bssidPlaceholder}
                  aria-label={t.settings.bssidLabel}
                  dir="ltr"
                  className="min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-xs font-mono-tabular uppercase text-stone-900 dark:text-stone-100"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleUseCurrentNetwork()}
                  className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700"
                >
                  <Wifi className="w-3.5 h-3.5 text-amber-700 dark:text-amber-500" />
                  <span>{t.settings.useCurrentNetworkButton}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddNetwork}
                  className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl border border-[#3B2314] dark:border-amber-600 text-xs font-semibold text-[#3B2314] dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.settings.addNetworkButton}</span>
                </button>
              </div>
            </div>

            {/* Tolerance Minutes */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t.settings.lateToleranceLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={lateTolerance}
                  onChange={(e) => setLateTolerance(Number(e.target.value) || 0)}
                  dir="ltr"
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t.settings.earlyLeaveToleranceLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={earlyTolerance}
                  onChange={(e) => setEarlyTolerance(Number(e.target.value) || 0)}
                  dir="ltr"
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>

            {/* Mock Mode Toggle */}
            <label className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 px-3.5 py-2.5 cursor-pointer">
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                {t.settings.mockModeToggleLabel}
              </span>
              <input
                type="checkbox"
                checked={mockModeEnabled}
                onChange={(e) => setMockModeEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#3B2314] dark:accent-amber-600"
              />
            </label>

            <button
              type="submit"
              disabled={savingWifi}
              className="w-full min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {savingWifi ? t.common.loading : t.settings.saveWifiSettingsButton}
            </button>
          </form>
        </section>
      )}

      {/* Admin Auto Payroll Deduction Settings */}
      {isAdmin && (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
              <SlidersHorizontal className="w-4 h-4 text-amber-700 dark:text-amber-500" />
              <span>{t.settings.payrollAdminTitle}</span>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t.settings.payrollAdminDesc}
            </p>
          </div>

          {payrollCfgError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {payrollCfgError}
            </div>
          )}

          {payrollSavedToast && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.settings.payrollSettingsSaved}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSavePayrollSettings(e)} className="space-y-3.5">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50/70 dark:bg-stone-800/40 px-3.5 py-2.5 cursor-pointer">
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-200">
                {t.settings.autoAttendanceDeductionLabel}
              </span>
              <input
                type="checkbox"
                checked={autoDeductionEnabled}
                onChange={(e) => setAutoDeductionEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#3B2314] dark:accent-amber-600"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t.settings.latePenaltyPerMinuteLabel}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  max="1000"
                  dir="ltr"
                  value={latePenaltyPerMinute}
                  onChange={(e) => setLatePenaltyPerMinute(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t.settings.absencePenaltyPerDayLabel}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  max="5000"
                  dir="ltr"
                  value={absencePenaltyPerDay}
                  onChange={(e) => setAbsencePenaltyPerDay(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPayrollCfg}
              className="w-full min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {savingPayrollCfg ? t.common.loading : t.settings.savePayrollSettingsButton}
            </button>
          </form>
        </section>
      )}

      {/* Admin Shift Closing Threshold & Data Maintenance */}
      {isAdmin && (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
            <ClipboardCheck className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            <span>{t.settings.shiftClosingAdminTitle}</span>
          </div>

          {closingCfgError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {closingCfgError}
            </div>
          )}

          {closingSavedToast && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.settings.shiftClosingSettingsSaved}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSaveClosingSettings(e)} className="space-y-3">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.settings.shiftClosingDiffThresholdLabel}
              </label>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {t.settings.shiftClosingDiffThresholdHint}
              </p>
              <input
                type="number"
                step="0.001"
                min="0"
                max="10000"
                dir="ltr"
                value={shiftClosingThreshold}
                onChange={(e) => setShiftClosingThreshold(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm font-mono-tabular text-stone-900 dark:text-stone-100"
              />
            </div>

            <button
              type="submit"
              disabled={savingClosingCfg}
              className="w-full min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {savingClosingCfg ? t.common.loading : t.settings.saveShiftClosingSettingsButton}
            </button>
          </form>

          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2.5">
            {maintenanceMessage && (
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                {maintenanceMessage}
              </div>
            )}

            <button
              type="button"
              disabled={rebuildingSummaries}
              onClick={() => void handleRebuildSummaries()}
              className="w-full min-h-[46px] px-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${rebuildingSummaries ? 'animate-spin' : ''}`} />
              <span>
                {rebuildingSummaries ? t.settings.rebuildingSummaries : t.settings.rebuildSummariesButton}
              </span>
            </button>

            <button
              type="button"
              disabled={exportingBackup}
              onClick={() => void handleExportBackup()}
              className="w-full min-h-[46px] px-4 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-700 flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <DatabaseBackup className="w-4 h-4 shrink-0" />
              <span>
                {exportingBackup ? t.settings.exportingBackup : t.settings.exportBackupButton}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Cafe Info & Policy */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-2.5">
        <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
          {t.settings.cafeInfoTitle}
        </h3>
        <div className="text-sm text-stone-700 dark:text-stone-300 flex flex-wrap items-center gap-2">
          <span className="font-medium">{cafe?.name || t.appName}</span>
          <span aria-hidden="true" className="text-stone-400">·</span>
          <span>{t.currencyFull}</span>
          <span aria-hidden="true" className="text-stone-400">·</span>
          <span>{t.paymentCashOnly}</span>
        </div>
      </section>

      {/* MockWifiProvider 3-State Test Section */}
      {activeSettings.mockModeEnabled && (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-stone-900 dark:text-stone-100">
              <Wifi className="w-4 h-4 text-amber-700 dark:text-amber-500" />
              <span>{t.settings.wifiSimulationTitle}</span>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t.settings.wifiSimulationDesc}
            </p>
          </div>
          <div className="text-xs text-stone-700 dark:text-stone-300 flex flex-wrap items-center gap-2">
            <span
              className={
                isCafeWifi
                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                  : 'text-rose-700 dark:text-rose-400 font-semibold'
              }
            >
              {!network.isWifiEnabled
                ? t.attendance.networkStatusDisconnected
                : isCafeWifi
                  ? t.attendance.networkStatusCafe
                  : t.attendance.networkStatusOther}
            </span>
            <span aria-hidden="true" className="text-stone-400">·</span>
            <span className="font-mono-tabular">
              {network.ssid || '—'} {network.bssid ? `(${network.bssid})` : ''}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => void setMockState('cafe')}
              className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                mockState === 'cafe'
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                  : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200'
              }`}
            >
              {t.attendance.mockConnectCafe}
            </button>
            <button
              type="button"
              onClick={() => void setMockState('other')}
              className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                mockState === 'other'
                  ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                  : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200'
              }`}
            >
              {t.attendance.mockConnectOther}
            </button>
            <button
              type="button"
              onClick={() => void setMockState('disconnected')}
              className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold transition-colors ${
                mockState === 'disconnected'
                  ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300'
                  : 'border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200'
              }`}
            >
              {t.attendance.mockDisconnect}
            </button>
          </div>
        </section>
      )}

      {/* PWA Install Section */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
            {t.settings.installAppTitle}
          </h3>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
            {t.settings.installAppDesc}
          </p>
        </div>
        <PWAInstallButton />
      </section>

      {/* Google Account Linking (Admin) */}
      {isAdmin && (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3.5">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
              <Link2 className="w-4 h-4 text-amber-700 dark:text-amber-500" />
              <span>{t.settings.googleLinkTitle}</span>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t.settings.googleLinkDesc}
            </p>
          </div>

          {googleLinkError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {googleLinkError}
            </div>
          )}

          {googleLinkSuccess && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{googleLinkSuccess}</span>
            </div>
          )}

          <div className="rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 px-3.5 py-2.5 text-xs">
            {authProviders.hasGoogle ? (
              <div className="space-y-0.5">
                <p className="font-semibold text-stone-700 dark:text-stone-300">
                  {t.settings.googleLinkedLabel}
                </p>
                <p dir="ltr" className="font-mono-tabular text-stone-900 dark:text-stone-100">
                  {authProviders.googleEmail || user?.email || 'Google'}
                </p>
              </div>
            ) : (
              <p className="text-stone-600 dark:text-stone-400">
                {t.settings.googleNotLinkedLabel}
              </p>
            )}
          </div>

          {!authProviders.hasGoogle ? (
            <button
              type="button"
              disabled={googleLinkLoading}
              onClick={() => void handleLinkGoogle()}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
            >
              <Link2 className="w-4 h-4" />
              <span>
                {googleLinkLoading ? t.settings.linkingGoogle : t.settings.linkGoogleButton}
              </span>
            </button>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                disabled={googleLinkLoading || authProviders.providersCount <= 1}
                onClick={() => void handleUnlinkGoogle()}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 text-stone-800 dark:text-stone-200 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-700 disabled:opacity-50"
              >
                <Unlink className="w-4 h-4" />
                <span>
                  {googleLinkLoading
                    ? t.settings.unlinkingGoogle
                    : t.settings.unlinkGoogleButton}
                </span>
              </button>
              {authProviders.providersCount <= 1 && (
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {t.settings.cannotUnlinkSoleProviderError}
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Primary Admin Multi-Admin Management & Invitations */}
      {isPrimaryAdmin && (
        <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
              <Shield className="w-4 h-4 text-amber-700 dark:text-amber-500" />
              <span>{t.settings.adminInvitesTitle}</span>
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {t.settings.adminInvitesDesc}
            </p>
          </div>

          {inviteError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
            >
              {inviteError}
            </div>
          )}

          {inviteSuccess && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{inviteSuccess}</span>
            </div>
          )}

          {/* Invite New Admin Form */}
          <form onSubmit={(e) => void handleCreateInvite(e)} className="space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                {t.settings.inviteEmailLabel}
              </label>
              <input
                type="email"
                required
                dir="ltr"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder={t.settings.inviteEmailPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
              <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 flex items-start gap-2 text-xs font-medium text-amber-900 dark:text-amber-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                <span>{t.settings.inviteEmailExactHint}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={inviteSubmitting}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
            >
              <Mail className="w-4 h-4" />
              <span>
                {inviteSubmitting ? t.settings.sendingInvite : t.settings.sendInviteButton}
              </span>
            </button>
          </form>

          {/* Pending Invites List */}
          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2.5">
            <h4 className="text-xs font-bold text-stone-700 dark:text-stone-300">
              {t.settings.pendingInvitesTitle}
            </h4>
            {pendingInvites.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400 rounded-xl border border-dashed border-stone-200 dark:border-stone-800 px-3 py-2.5">
                {t.settings.noPendingInvites}
              </p>
            ) : (
              <div className="space-y-2">
                {pendingInvites.map((inv) => (
                  <div
                    key={inv.email}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p
                        dir="ltr"
                        className="text-xs font-bold font-mono-tabular text-stone-900 dark:text-stone-100 truncate"
                      >
                        {inv.email}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {t.settings.expiresAtLabel} {formatDateTime(inv.expiresAt, language)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={inviteActionKey !== null}
                      onClick={() => void handleCancelInvite(inv.email)}
                      className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/50 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.settings.cancelInviteButton}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Current Admins List */}
          <div className="pt-3 border-t border-stone-100 dark:border-stone-800 space-y-2.5">
            <h4 className="text-xs font-bold text-stone-700 dark:text-stone-300">
              {t.settings.currentAdminsTitle}
            </h4>
            <div className="space-y-2">
              {cafeAdmins.map((adminItem) => {
                const isItemPrimary = adminItem.uid === cafe?.ownerUid;
                const isSelf = adminItem.uid === user?.uid;
                const isSuspended = adminItem.status !== 'active';
                return (
                  <div
                    key={adminItem.uid}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 dark:border-stone-800 bg-stone-50 dark:bg-stone-800/50 px-3 py-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-stone-900 dark:text-stone-100">
                          {adminItem.fullName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            isItemPrimary
                              ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                              : 'bg-stone-200 dark:bg-stone-700 text-stone-700 dark:text-stone-200'
                          }`}
                        >
                          {isItemPrimary
                            ? t.settings.primaryAdminBadge
                            : t.settings.secondaryAdminBadge}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            isSuspended
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                              : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {isSuspended ? t.common.suspended : t.common.active}
                        </span>
                      </div>
                      <p
                        dir="ltr"
                        className="text-[11px] font-mono-tabular text-stone-500 dark:text-stone-400 truncate"
                      >
                        {adminItem.email || t.settings.noEmailRecorded}
                      </p>
                    </div>

                    {!isItemPrimary && !isSelf && (
                      <button
                        type="button"
                        disabled={inviteActionKey !== null}
                        onClick={() => void handleToggleAdminStatus(adminItem)}
                        className={`min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border text-xs font-semibold disabled:opacity-50 ${
                          isSuspended
                            ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                            : 'border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {isSuspended ? (
                          <UserCheck className="w-3.5 h-3.5" />
                        ) : (
                          <UserX className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isSuspended
                            ? t.settings.activateAdminAction
                            : t.settings.suspendAdminAction}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Change Password Section (only when password provider is present) */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3.5">
        <div>
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900 dark:text-stone-100">
            <KeyRound className="w-4 h-4 text-amber-700 dark:text-amber-500" />
            <span>{t.settings.changePasswordTitle}</span>
          </div>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            {authProviders.hasPassword
              ? t.settings.changePasswordDesc
              : t.settings.googleOnlyNoPasswordNote}
          </p>
        </div>

        {authProviders.hasPassword && (
          <>
            {passwordError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 px-3 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2.5 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            <form noValidate onSubmit={(e) => void handleChangePassword(e)} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t.settings.currentPasswordLabel}
                </label>
                <input
                  type="password"
                  autoComplete="current-password"
                  dir="ltr"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t.settings.newPasswordLabel}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  dir="ltr"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t.settings.newPasswordPlaceholder}
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  {t.settings.confirmNewPasswordLabel}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  dir="ltr"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder={t.settings.confirmNewPasswordPlaceholder}
                  className="w-full min-h-[42px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>

              <button
                type="submit"
                disabled={changingPassword}
                className="w-full min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
              >
                {changingPassword ? t.settings.changingPassword : t.settings.changePasswordButton}
              </button>
            </form>
          </>
        )}
      </section>

      {/* Account & Sign Out */}
      <section className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
              {user?.fullName}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400 font-mono-tabular">
              @{user?.username} · {user?.role === 'admin' ? t.common.admin : t.common.worker}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 text-sm font-medium hover:bg-rose-100 dark:hover:bg-rose-950/50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>{t.auth.signOutButton}</span>
        </button>
      </section>
    </div>
  );
};
