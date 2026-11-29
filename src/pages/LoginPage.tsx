import {Coffee, Globe, Moon, ShieldCheck, Sun} from 'lucide-react';
import React, {useState} from 'react';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {bootstrapFirstAdmin, signInWithUsername} from '../services/authService';
import {LanguageCode} from '../types/models';
import {mapAuthError} from '../utils/authErrors';

export const LoginPage: React.FC = () => {
  const {t, language, setLanguage, theme, toggleTheme} = useSettings();
  const {bootstrapped, forcedReason, clearForcedReason, refreshBootstrapStatus} = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [cafeName, setCafeName] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const cycleLanguage = () => {
    const order: LanguageCode[] = ['ar', 'en', 'fr'];
    const idx = order.indexOf(language);
    setLanguage(order[(idx + 1) % order.length]);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    clearForcedReason();
    setSubmitting(true);
    try {
      await signInWithUsername(username, password);
    } catch (err) {
      setError(mapAuthError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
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
    } catch (err) {
      setError(mapAuthError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  const forcedErrorMessage =
    forcedReason === 'suspended'
      ? t.auth.errors.accountSuspended
      : forcedReason === 'deleted'
      ? t.auth.errors.accountNotFound
      : '';

  const activeError = error || forcedErrorMessage;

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
                {bootstrapped ? t.auth.loginTitle : t.auth.setupTitle}
              </h1>
              <p className="text-sm text-stone-600 dark:text-stone-400">
                {bootstrapped ? t.auth.loginSubtitle : t.auth.setupSubtitle}
              </p>
            </div>

            {activeError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-medium leading-relaxed text-rose-800 dark:text-rose-200"
              >
                {activeError}
              </div>
            )}

            {bootstrapped ? (
              <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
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
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {submitting ? t.auth.signingIn : t.auth.signInButton}
                </button>
              </form>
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
                    minLength={6}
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

            <div className="pt-3 border-t border-stone-200 dark:border-stone-800 flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
              <ShieldCheck className="w-4 h-4 shrink-0 text-amber-700 dark:text-amber-500" />
              <span>{t.auth.noSelfSignupNote}</span>
            </div>
          </div>

          <PWAInstallButton />
        </div>
      </main>
    </div>
  );
};
