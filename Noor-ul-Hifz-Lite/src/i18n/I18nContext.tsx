import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { I18nManager } from 'react-native';
import type { LanguageCode } from '../types';
import { LANGUAGES, TRANSLATIONS, type TranslationKey } from './translations';

interface I18nContextValue {
  language: LanguageCode;
  isRTL: boolean;
  dir: 'ltr' | 'rtl';
  setLanguage: (lang: LanguageCode) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  children: React.ReactNode;
}

export function I18nProvider({
  language,
  onChangeLanguage,
  children,
}: I18nProviderProps) {
  const isRTL = language === 'ur' || language === 'ar';
  const dir: 'ltr' | 'rtl' = isRTL ? 'rtl' : 'ltr';

  const setLanguage = useCallback(
    (lang: LanguageCode) => {
      const nextRTL = lang === 'ur' || lang === 'ar';
      if (I18nManager.isRTL !== nextRTL) {
        try {
          I18nManager.allowRTL(nextRTL);
          I18nManager.forceRTL(nextRTL);
        } catch {
          // Ignore on web or unsupported targets; reactive isRTL styles handle instant flipping
        }
      }
      onChangeLanguage(lang);
    },
    [onChangeLanguage],
  );

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string | number>): string => {
      const dict = TRANSLATIONS[language] ?? TRANSLATIONS.en;
      let text: string = dict[key] ?? TRANSLATIONS.en[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          text = text.replace(`{${k}}`, String(v));
        }
      }
      return text;
    },
    [language],
  );

  const value = useMemo(
    () => ({ language, isRTL, dir, setLanguage, t }),
    [language, isRTL, dir, setLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}

export { LANGUAGES };
