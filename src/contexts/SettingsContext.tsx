import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {getDirection, TranslationSchema, translations} from '../i18n';
import {LanguageCode, ThemeMode} from '../types/models';
import {formatTND} from '../utils/formatters';

const LANG_STORAGE_KEY = 'cafe_manager_language';
const THEME_STORAGE_KEY = 'cafe_manager_theme';

interface SettingsContextValue {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  dir: 'rtl' | 'ltr';
  t: TranslationSchema;
  formatCurrency: (amount: number) => string;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function getInitialLanguage(): LanguageCode {
  if (typeof window === 'undefined') return 'ar';
  const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
  if (stored === 'ar' || stored === 'en' || stored === 'fr') return stored;
  return 'ar';
}

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export const SettingsProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [language, setLanguageState] = useState<LanguageCode>(getInitialLanguage);
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);

  const dir = getDirection(language);
  const t = translations[language];

  useEffect(() => {
    window.localStorage.setItem(LANG_STORAGE_KEY, language);
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
    document.title = t.appName;
  }, [language, dir, t.appName]);

  useEffect(() => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const value = useMemo<SettingsContextValue>(
    () => ({
      language,
      setLanguage: setLanguageState,
      theme,
      setTheme: setThemeState,
      toggleTheme: () => setThemeState((prev) => (prev === 'light' ? 'dark' : 'light')),
      dir,
      t,
      formatCurrency: (amount: number) => formatTND(amount, language, t.currencyShort),
    }),
    [language, theme, dir, t]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
};

export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return ctx;
}
