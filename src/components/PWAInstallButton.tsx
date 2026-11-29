import {Download} from 'lucide-react';
import React, {useState} from 'react';
import {useSettings} from '../contexts/SettingsContext';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {BottomSheet} from './BottomSheet';

export const PWAInstallButton: React.FC = () => {
  const {t} = useSettings();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 px-4 py-2.5 text-sm font-medium text-white hover:opacity-95 transition-opacity whitespace-nowrap"
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>{t.settings.installButton}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl border border-stone-300 dark:border-stone-700 px-4 py-2.5 text-sm font-medium text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{t.settings.installIosButton}</span>
        </button>

        <BottomSheet
          open={showIOSGuide}
          title={t.settings.installIosTitle}
          onClose={() => setShowIOSGuide(false)}
        >
          <div className="space-y-4">
            <p className="text-sm leading-relaxed whitespace-pre-line text-stone-700 dark:text-stone-300">
              {t.settings.installIosSteps}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-medium"
            >
              {t.common.close}
            </button>
          </div>
        </BottomSheet>
      </>
    );
  }

  return null;
};
