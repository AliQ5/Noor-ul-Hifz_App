import React from 'react';
import { Moon, Sun, HelpCircle, ExternalLink, Globe } from 'lucide-react';
import { useI18n, LANGUAGES } from '../i18n';

export default function Header({ title, subtitle, darkMode, setDarkMode, settings, accentColor = '#4776D8' }) {
  const { lang, setLanguage, t } = useI18n();

  return (
    <header className="h-16 px-8 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md flex items-center justify-between flex-shrink-0 z-10 transition-colors duration-200">
      <div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        {/* Multi-Language Selector Pill */}
        <div
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs"
          title={t('language_label')}
        >
          <Globe className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
          <select
            value={lang}
            onChange={(e) => setLanguage(e.target.value)}
            aria-label={t('language_label')}
            className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-white">
                {l.native}
              </option>
            ))}
          </select>
        </div>

        {/* Help & Support CTA */}
        <a
          href="https://noorulhifz.netlify.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all cursor-pointer shadow-xs group"
          title="Open Noor-ul-Hifz Help & Support Website"
        >
          <HelpCircle className="w-4 h-4 text-indigo-500 transition-transform group-hover:scale-110" />
          <span>{t('help_support')}</span>
          <ExternalLink className="w-3 h-3 text-slate-400 opacity-70 group-hover:opacity-100" />
        </a>

        {/* Theme Toggle Button */}
        <button
          type="button"
          onClick={() => setDarkMode(!darkMode)}
          aria-label={darkMode ? t('light_mode') : t('dark_mode')}
          title={darkMode ? t('light_mode') : t('dark_mode')}
          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer shadow-xs"
        >
          {darkMode ? (
            <Sun className="w-4 h-4 text-amber-400 transition-transform hover:rotate-45" />
          ) : (
            <Moon className="w-4 h-4 text-slate-700 transition-transform hover:-rotate-12" />
          )}
        </button>
      </div>
    </header>
  );
}
