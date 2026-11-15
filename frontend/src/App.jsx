import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import Batches from './pages/Batches';
import StudentReports from './pages/StudentReports';
import AllStudents from './pages/AllStudents';
import DailyEntry from './pages/DailyEntry';
import Settings from './pages/Settings';
import { getSettings, saveSettings } from './api';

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

  const [settings, setSettings] = useState(null);
  const [stats, setStats] = useState(null);

  // Apply dark mode class immediately to <html> and <body>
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

  // Apply accent color CSS variables immediately
  const applyAccent = (hex) => {
    if (!hex) return;
    document.documentElement.style.setProperty('--accent-color', hex);
    // Calculate 15% opacity version for soft backgrounds
    const r = parseInt(hex.slice(1, 3), 16) || 71;
    const g = parseInt(hex.slice(3, 5), 16) || 118;
    const b = parseInt(hex.slice(5, 7), 16) || 216;
    document.documentElement.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.15)`);
    localStorage.setItem('noor_accent', hex);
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

  useEffect(() => {
    applyTheme(darkMode);
    applyAccent(accentColor);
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
      }
      if (res.stats) {
        setStats(res.stats);
      }
    } catch (err) {
      console.error('Failed to load initial settings:', err);
    }
  };

  const getPageMeta = () => {
    switch (activeTab) {
      case 'dashboard':
        return {
          title: 'Dashboard & Quick Overview',
          subtitle: 'Welcome to Noor-ul-Hifz. Monitor daily memorization and attendance.'
        };
      case 'batches':
        return {
          title: 'Study Batches & Class Rosters',
          subtitle: 'Manage student classes, assign students, and compare batch progress.'
        };
      case 'reports':
        return {
          title: 'Collect Student Report',
          subtitle: 'Comprehensive performance evaluation, visual score badge, and attendance streak.'
        };
      case 'all_students':
        return {
          title: 'All Students Directory',
          subtitle: 'Filter cumulative category totals, search, and assign students across batches.'
        };
      case 'daily_entry':
        return {
          title: 'Daily Attendance & Recitation Entry',
          subtitle: 'Log individual student marks manually or import full teacher Excel sheets.'
        };
      case 'settings':
        return {
          title: 'App Settings & Customisation',
          subtitle: 'Brand identity, themes, Excel mapping, categories, and database maintenance.'
        };
      default:
        return { title: 'Noor-ul-Hifz', subtitle: '' };
    }
  };

  const meta = getPageMeta();

  return (
    <div className="flex w-screen h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans transition-colors duration-200">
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
  );
}
