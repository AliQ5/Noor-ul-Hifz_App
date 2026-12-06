import React from 'react';
import { 
  LayoutDashboard, 
  Users2, 
  GraduationCap, 
  TableProperties, 
  CalendarPlus, 
  Settings as SettingsIcon
} from 'lucide-react';
import { useI18n } from '../i18n';

export default function Sidebar({ activeTab, setActiveTab, settings, stats, accentColor = '#4776D8' }) {
  const { t } = useI18n();
  const brandName = settings?.app_name || 'Noor-ul-Hifz';
  const brandSub = settings?.app_subtitle || 'نور الحفظ';
  const iconType = settings?.app_icon_type || 'preset';
  const iconPreset = settings?.app_icon_preset || 'ن';
  const iconText = settings?.app_icon_text || 'ن';
  const iconImg = settings?.app_icon_image_path || '';

  const navItems = [
    { id: 'dashboard', label: t('nav_dashboard'), icon: LayoutDashboard },
    { id: 'batches', label: t('nav_batches'), icon: Users2, badge: stats?.batches || null },
    { id: 'reports', label: t('nav_reports'), icon: GraduationCap },
    { id: 'all_students', label: t('nav_all_students'), icon: TableProperties, badge: stats?.students || null },
    { id: 'daily_entry', label: t('nav_daily_entry'), icon: CalendarPlus },
    { id: 'settings', label: t('nav_settings'), icon: SettingsIcon },
  ];

  return (
    <aside className="w-64 bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 flex flex-col justify-between h-full select-none flex-shrink-0 transition-colors duration-200">
      <div>
        {/* Brand Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800/60 flex items-center gap-3">
          <div 
            className="w-11 h-11 rounded-xl shadow-md flex items-center justify-center text-white font-bold text-xl flex-shrink-0 overflow-hidden transition-all duration-300"
            style={{ backgroundColor: accentColor, boxShadow: `0 4px 14px ${accentColor}40` }}
          >
            {iconType === 'custom_image' && iconImg ? (
              <img src={iconImg} alt="logo" className="w-full h-full object-cover" />
            ) : iconType === 'custom_text' ? (
              <span>{iconText}</span>
            ) : (
              <span>{iconPreset}</span>
            )}
          </div>
          <div className="overflow-hidden">
            <h1 className="font-bold text-base leading-tight text-slate-900 dark:text-white truncate">
              {brandName}
            </h1>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-arabic font-medium truncate">
                {brandSub}
              </span>
              <span 
                className="text-[10px] font-bold px-1.5 py-0.2 rounded border"
                style={{ 
                  color: accentColor, 
                  backgroundColor: `${accentColor}18`, 
                  borderColor: `${accentColor}40` 
                }}
              >
                V4.3
              </span>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={isActive ? { backgroundColor: accentColor, boxShadow: `0 4px 14px ${accentColor}35` } : {}}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 group cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon className={`w-4 h-4 transition-transform ${isActive ? 'scale-110' : 'group-hover:scale-105'}`} />
                  <span className="truncate">{item.label}</span>
                </div>
                {item.badge !== null && item.badge !== undefined && (
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    isActive 
                      ? 'bg-white/20 text-white' 
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Status Card */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800/60">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t('offline_storage')}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-slate-400">
            {stats?.size_kb ? `${stats.size_kb} KB` : t('ready')}
          </span>
        </div>
      </div>
    </aside>
  );
}
