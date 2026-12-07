import {AlertTriangle, Coffee, Globe, Moon, RefreshCw, ShieldCheck, Sun} from 'lucide-react';
import React, {useEffect, useState} from 'react';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  bootstrapFirstAdmin,
  signInAsOwner,
  signInWithGoogle,
  signInWithUsername,
} from '../services/authService';
import {LanguageCode} from '../types/models';
import {mapAuthError} from '../utils/authErrors';

const SHOW_OWNER_PORTAL_UI = import.meta.env.VITE_ENABLE_OWNER_UI === 'true';
const LOGIN_THROTTLE_KEY = 'cafe_login_throttle_v1';
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000;

interface ThrottleState {
  count: number;
  lockedUntil: number;
}

function readThrottle(): ThrottleState {
  try {
    const raw = window.localStorage.getItem(LOGIN_THROTTLE_KEY);
    if (!raw) return {count: 0, lockedUntil: 0};
    const parsed = JSON.parse(raw) as Partial<ThrottleState>;
    return {
      count: Number.isFinite(parsed.count) ? Math.max(0, Number(parsed.count)) : 0,
      lockedUntil: Number.isFinite(parsed.lockedUntil) ? Math.max(0, Number(parsed.lockedUntil)) : 0,
    };
  } catch {
    return {count: 0, lockedUntil: 0};
  }
}

function writeThrottle(state: ThrottleState): void {
  try {
    window.localStorage.setItem(LOGIN_THROTTLE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

function clearThrottle(): void {
  try {
    window.localStorage.removeItem(LOGIN_THROTTLE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const LoginPage: React.FC = () => {
  const {t, language, setLanguage, theme, toggleTheme} = useSettings();
  const {
    bootstrapped,
    bootstrapError,
    bootstrapRetrying,
    forcedReason,
    googleRedirectError,
    sessionError,
    clearForcedReason,
    clearGoogleRedirectError,
    clearSessionError,
    refreshBootstrapStatus,
    refreshSession,
  } = useAuth();

  const [loginMode, setLoginMode] = useState<'cafe' | 'owner'>('cafe');
  const [cafeCode, setCafeCode] = useState('');
  const [username, setUsername] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cafeName, setCafeName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const [lockSecondsLeft, setLockSecondsLeft] = useState<number>(() => {
    const {lockedUntil} = readThrottle();
    const diff = lockedUntil - Date.now();
    return diff > 0 ? Math.ceil(diff / 1000) : 0;
  });

  useEffect(() => {
    if (lockSecondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      const {lockedUntil} = readThrottle();
      const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setLockSecondsLeft(0);
        writeThrottle({count: MAX_FAILED_ATTEMPTS - 1, lockedUntil: 0});
        window.clearInterval(timer);
      } else {
        setLockSecondsLeft(remaining);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSecondsLeft]);

  const checkThrottleLock = (): boolean => {
    const {lockedUntil} = readThrottle();
    const remainingMs = lockedUntil - Date.now();
    if (remainingMs > 0) {
      setLockSecondsLeft(Math.ceil(remainingMs / 1000));
      return true;
    }
    return false;
  };

  const recordFailedAttempt = () => {
    const current = readThrottle();
    const nextCount = current.count + 1;
    if (nextCount >= MAX_FAILED_ATTEMPTS) {
      const lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
      writeThrottle({count: nextCount, lockedUntil});
      setLockSecondsLeft(Math.ceil(LOCKOUT_DURATION_MS / 1000));
    } else {
      writeThrottle({count: nextCount, lockedUntil: 0});
    }
  };

  const cycleLanguage = () => {
    const order: LanguageCode[] = ['ar', 'en', 'fr'];
    const idx = order.indexOf(language);
    setLanguage(order[(idx + 1) % order.length]);
  };

  const isCredentialFailure = (err: unknown): boolean => {
    const msg = err instanceof Error ? err.message : '';
    const code = (err as {code?: string})?.code || '';
    return (
      msg === 'INVALID_CREDENTIALS' ||
      msg === 'NOT_OWNER' ||
      msg === 'INVALID_OWNER_EMAIL' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    );
  };

  useEffect(() => {
    if (!googleRedirectError) return;
    if (isCredentialFailure(googleRedirectError)) {
      recordFailedAttempt();
    }
    setError(mapAuthError(googleRedirectError, t));
    clearGoogleRedirectError();
  }, [googleRedirectError, clearGoogleRedirectError, t]);

  useEffect(() => {
    if (!sessionError) return;
    setError(mapAuthError(sessionError, t));
    clearSessionError();
  }, [sessionError, clearSessionError, t]);

  const handleCafeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    clearForcedReason();
    clearSessionError();
    if (checkThrottleLock()) return;
    setSubmitting(true);
    try {
      await signInWithUsername(username, password, cafeCode);
      clearThrottle();
      setLockSecondsLeft(0);
      await refreshSession();
    } catch (err) {
      if (isCredentialFailure(err)) {
        recordFailedAttempt();
      }
      setError(mapAuthError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    clearForcedReason();
    clearGoogleRedirectError();
    clearSessionError();
    if (checkThrottleLock()) return;
    setGoogleLoading(true);
    try {
      const account = await signInWithGoogle();
      if (account) {
        clearThrottle();
        setLockSecondsLeft(0);
        await refreshSession();
      }
    } catch (err) {
      if (isCredentialFailure(err)) {
        recordFailedAttempt();
      }
      setError(mapAuthError(err, t));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleOwnerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    clearForcedReason();
    clearSessionError();
    if (checkThrottleLock()) return;
    setSubmitting(true);
    try {
      await signInAsOwner(ownerEmail, password);
      clearThrottle();
      setLockSecondsLeft(0);
      await refreshSession();
    } catch (err) {
      if (isCredentialFailure(err)) {
        recordFailedAttempt();
      }
      setError(mapAuthError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    clearForcedReason();
    clearSessionError();
    if (cafeName.trim().length < 1) {
      setError(t.auth.errors.invalidCafeName);
      return;
    }
    if (fullName.trim().length < 2) {
      setError(t.auth.errors.invalidFullName);
      return;
    }
    if (password.length < 8) {
      setError(t.auth.errors.weakPassword);
      return;
    }
    setSubmitting(true);
    try {
      await bootstrapFirstAdmin({
        cafeName,
        fullName,
        username,
        password,
        phone,
      });
      await refreshBootstrapStatus();
      await refreshSession();
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_BOOTSTRAPPED') {
        await refreshBootstrapStatus();
      } else {
        setError(mapAuthError(err, t));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const forcedErrorMessage =
    forcedReason === 'account_or_cafe_suspended'
      ? t.auth.errors.accountOrCafeSuspended
      : forcedReason === 'deleted'
      ? t.auth.errors.accountNotFound
      : '';

  const rateLimitMessage =
    lockSecondsLeft > 0
      ? t.auth.errors.loginRateLimited.replace('{seconds}', String(lockSecondsLeft))
      : '';

  const activeError = rateLimitMessage || error || forcedErrorMessage;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#12100E] text-stone-900 dark:text-stone-100">
      {/* Compact Top Utility Row */}
      <header className="px-4 py-3 flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white flex items-center justify-center shrink-0">
            <Coffee className="w-5 h-5" />
          </div>
          <span className="text-base font-bold whitespace-nowrap">{t.appName}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={cycleLanguage}
            className="min-h-[44px] px-3 flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
          >
            <Globe className="w-4 h-4" />
            <span className="uppercase font-mono-tabular">{language}</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.settings.themeLabel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Centered Form */}
      <main className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-md space-y-5">
          <div className="rounded-3xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 sm:p-7 shadow-sm space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
                {bootstrapError
                  ? t.common.errorTitle
                  : bootstrapped
                  ? t.auth.loginTitle
                  : t.auth.setupTitle}
              </h1>
              {!bootstrapError && (
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  {bootstrapped
                    ? SHOW_OWNER_PORTAL_UI && loginMode === 'owner'
                      ? t.auth.ownerSignInHint
                      : t.auth.loginSubtitle
                    : t.auth.setupSubtitle}
                </p>
              )}
            </div>

            {SHOW_OWNER_PORTAL_UI && !bootstrapError && bootstrapped && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 dark:bg-stone-800">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('cafe');
                    setError('');
                  }}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all ${
                    loginMode === 'cafe'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  {t.auth.cafeLoginTab}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('owner');
                    setError('');
                  }}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold transition-all ${
                    loginMode === 'owner'
                      ? 'bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-100 shadow-xs'
                      : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-200'
                  }`}
                >
                  {t.auth.ownerLoginTab}
                </button>
              </div>
            )}

            {!bootstrapError && activeError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium leading-relaxed text-rose-800 dark:text-rose-200"
              >
                {activeError}
              </div>
            )}

            {bootstrapError ? (
              <div className="space-y-4">
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3.5 flex items-start gap-2.5 text-xs sm:text-sm font-medium leading-relaxed text-rose-800 dark:text-rose-200"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{t.auth.errors.bootstrapCheckFailed}</span>
                </div>
                <button
                  type="button"
                  disabled={bootstrapRetrying}
                  onClick={() => void refreshBootstrapStatus()}
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${bootstrapRetrying ? 'animate-spin' : ''}`} />
                  <span>{bootstrapRetrying ? t.common.loading : t.common.retry}</span>
                </button>
              </div>
            ) : bootstrapped ? (
              !SHOW_OWNER_PORTAL_UI || loginMode === 'cafe' ? (
                <div className="space-y-4">
                  <form onSubmit={(e) => void handleCafeLogin(e)} className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        {t.auth.cafeCodeLabel}{' '}
                        <span className="text-stone-400 font-normal">({t.common.optional})</span>
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={cafeCode}
                        onChange={(e) =>
                          setCafeCode(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''))
                        }
                        placeholder={t.auth.cafeCodePlaceholder}
                        className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                      />
                      <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                        {t.auth.cafeCodeHint}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        {t.auth.usernameLabel}
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        dir="ltr"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={t.auth.usernamePlaceholder}
                        className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                        {t.auth.passwordLabel}
                      </label>
                      <input
                        type="password"
                        required
                        autoComplete="current-password"
                        dir="ltr"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={t.auth.passwordPlaceholder}
                        className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || googleLoading || lockSecondsLeft > 0}
                      className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
                    >
                      {submitting ? t.auth.signingIn : t.auth.signInButton}
                    </button>
                  </form>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-stone-200 dark:border-stone-800" />
                    <span className="mx-3 shrink-0 text-xs font-medium text-stone-400 dark:text-stone-500">
                      {t.auth.orDivider}
                    </span>
                    <div className="flex-grow border-t border-stone-200 dark:border-stone-800" />
                  </div>

                  <button
                    type="button"
                    disabled={submitting || googleLoading || lockSecondsLeft > 0}
                    onClick={() => void handleGoogleSignIn()}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-800 dark:text-stone-100 text-sm font-semibold hover:bg-stone-50 dark:hover:bg-stone-700/80 active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.91 6.72-4.91Z"
                      />
                    </svg>
                    <span>
                      {googleLoading ? t.auth.googleSigningIn : t.auth.googleSignInButton}
                    </span>
                  </button>
                  <p className="text-[11px] leading-relaxed text-stone-500 dark:text-stone-400 text-center">
                    {t.auth.googleAdminHint}
                  </p>
                </div>
              ) : (
                <form onSubmit={(e) => void handleOwnerLogin(e)} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                      {t.auth.ownerEmailLabel}
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      dir="ltr"
                      value={ownerEmail}
                      onChange={(e) => setOwnerEmail(e.target.value)}
                      placeholder={t.auth.ownerEmailPlaceholder}
                      className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                      {t.auth.passwordLabel}
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.auth.passwordPlaceholder}
                      className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || lockSecondsLeft > 0}
                    className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
                  >
                    {submitting ? t.auth.signingIn : t.auth.ownerLoginTab}
                  </button>
                </form>
              )
            ) : (
              <form onSubmit={(e) => void handleBootstrap(e)} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                    {t.auth.cafeNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={cafeName}
                    onChange={(e) => setCafeName(e.target.value)}
                    placeholder={t.auth.cafeNamePlaceholder}
                    className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                    {t.auth.adminFullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={t.auth.adminFullNamePlaceholder}
                    className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                      {t.auth.usernameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t.auth.usernamePlaceholder}
                      className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                      {t.auth.adminPhoneLabel}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={t.auth.adminPhonePlaceholder}
                      className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                    {t.auth.passwordLabel}
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t.auth.passwordPlaceholder}
                    className="w-full min-h-[48px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {submitting ? t.auth.creatingAdmin : t.auth.createAdminButton}
                </button>
              </form>
            )}

            {!bootstrapError && bootstrapped && (
              <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                <ShieldCheck className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-500" />
                <span>{t.auth.noSelfSignupNote}</span>
              </div>
            )}
          </div>

          <PWAInstallButton />
        </div>
      </main>
    </div>
  );
};
