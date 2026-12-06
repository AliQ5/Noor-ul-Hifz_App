import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import Batches from './pages/Batches';
import StudentReports from './pages/StudentReports';
import AllStudents from './pages/AllStudents';
import DailyEntry from './pages/DailyEntry';
import Settings from './pages/Settings';
import { getSettings, saveSettings } from './api';
import { I18nProvider, LANGUAGES, TRANSLATIONS } from './i18n';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  // Theme mode: dark / light
  const [darkMode, setDarkModeState] = useState(() => {
    const saved = localStorage.getItem('noor_theme');
    if (saved) return saved === 'dark';
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  // Accent color
  const [accentColor, setAccentColorState] = useState(() => {
    return localStorage.getItem('noor_accent') || '#4776D8';
  });

  // UI Language: 'en' | 'ar' | 'ur' | 'zh'
  const [language, setLanguageState] = useState(() => {
    const saved = localStorage.getItem('noor_lang');
    return TRANSLATIONS[saved] ? saved : 'en';
  });

  const [settings, setSettings] = useState(null);
  const [stats, setStats] = useState(null);

  const applyTheme = (isDark) => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
      localStorage.setItem('noor_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
      localStorage.setItem('noor_theme', 'light');
    }
  };

  const applyAccent = (hex) => {
    if (!hex) return;
    document.documentElement.style.setProperty('--accent-color', hex);
    const r = parseInt(hex.slice(1, 3), 16) || 71;
    const g = parseInt(hex.slice(3, 5), 16) || 118;
    const b = parseInt(hex.slice(5, 7), 16) || 216;
    document.documentElement.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.15)`);
    localStorage.setItem('noor_accent', hex);
  };

  const applyLanguage = (code) => {
    const valid = TRANSLATIONS[code] ? code : 'en';
    const meta = LANGUAGES.find((l) => l.code === valid) || LANGUAGES[0];
    document.documentElement.setAttribute('lang', valid);
    document.documentElement.setAttribute('dir', meta.dir);
    document.body.setAttribute('dir', meta.dir);
    localStorage.setItem('noor_lang', valid);
  };

  const setDarkMode = (val) => {
    const isDark = typeof val === 'function' ? val(darkMode) : val;
    setDarkModeState(isDark);
    applyTheme(isDark);
    saveSettings({ theme_mode: isDark ? 'dark' : 'light' }).catch(() => {});
  };

  const setAccentColor = (hex) => {
    setAccentColorState(hex);
    applyAccent(hex);
    saveSettings({ accent_color: hex }).catch(() => {});
  };

  const setLanguage = useCallback((code) => {
    const valid = TRANSLATIONS[code] ? code : 'en';
    setLanguageState(valid);
    applyLanguage(valid);
    saveSettings({ language: valid }).catch(() => {});
  }, []);

  useEffect(() => {
    applyTheme(darkMode);
    applyAccent(accentColor);
    applyLanguage(language);
  }, []);

  useEffect(() => {
    loadInitialSettings();
  }, []);

  const loadInitialSettings = async () => {
    try {
      const res = await getSettings();
      if (res.settings) {
        setSettings(res.settings);
        if (res.settings.theme_mode) {
          const isDark = res.settings.theme_mode === 'dark';
          setDarkModeState(isDark);
          applyTheme(isDark);
        }
        if (res.settings.accent_color) {
          setAccentColorState(res.settings.accent_color);
          applyAccent(res.settings.accent_color);
        }
        if (res.settings.language && TRANSLATIONS[res.settings.language]) {
          setLanguageState(res.settings.language);
          applyLanguage(res.settings.language);
        }
      }
      if (res.stats) {
        setStats(res.stats);
      }
    } catch (err) {
      console.error('Failed to load initial settings:', err);
    }
  };

  const dict = TRANSLATIONS[language] || TRANSLATIONS.en;
  const getPageMeta = () => {
    switch (activeTab) {
      case 'dashboard':
        return { title: dict.page_dashboard_title, subtitle: dict.page_dashboard_sub };
      case 'batches':
        return { title: dict.page_batches_title, subtitle: dict.page_batches_sub };
      case 'reports':
        return { title: dict.page_reports_title, subtitle: dict.page_reports_sub };
      case 'all_students':
        return { title: dict.page_all_students_title, subtitle: dict.page_all_students_sub };
      case 'daily_entry':
        return { title: dict.page_daily_entry_title, subtitle: dict.page_daily_entry_sub };
      case 'settings':
        return { title: dict.page_settings_title, subtitle: dict.page_settings_sub };
      default:
        return { title: 'Noor-ul-Hifz', subtitle: '' };
    }
  };

  const meta = getPageMeta();
  const dir = (LANGUAGES.find((l) => l.code === language) || LANGUAGES[0]).dir;

  return (
    <I18nProvider lang={language} setLanguage={setLanguage}>
      <div
        dir={dir}
        className="flex w-screen h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans transition-colors duration-200"
      >
        <Sidebar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          settings={settings}
          stats={stats}
          accentColor={accentColor}
        />

        <main className="flex-1 flex flex-col h-full overflow-hidden">
          <Header
            title={meta.title}
            subtitle={meta.subtitle}
            darkMode={darkMode}
            setDarkMode={setDarkMode}
            settings={settings}
            accentColor={accentColor}
          />

          <div className="flex-1 flex overflow-hidden">
            {activeTab === 'dashboard' && <Dashboard setActiveTab={setActiveTab} accentColor={accentColor} />}
            {activeTab === 'batches' && <Batches accentColor={accentColor} />}
            {activeTab === 'reports' && <StudentReports accentColor={accentColor} />}
            {activeTab === 'all_students' && <AllStudents setActiveTab={setActiveTab} accentColor={accentColor} />}
            {activeTab === 'daily_entry' && <DailyEntry onEntrySaved={loadInitialSettings} accentColor={accentColor} />}
            {activeTab === 'settings' && (
              <Settings
                settings={settings}
                onSettingsUpdated={(newSt) => {
                  setSettings(newSt);
                  loadInitialSettings();
                }}
                darkMode={darkMode}
                setDarkMode={setDarkMode}
                accentColor={accentColor}
                setAccentColor={setAccentColor}
              />
            )}
          </div>
        </main>
      </div>
    </I18nProvider>
  );
}
