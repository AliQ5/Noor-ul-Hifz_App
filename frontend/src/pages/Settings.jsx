import React, { useState, useEffect } from 'react';
import { 
  Palette, 
  Sun, 
  Moon, 
  FileSpreadsheet, 
  Tag, 
  HardDrive, 
  FolderOpen, 
  Download, 
  Zap, 
  Check, 
  Upload, 
  Sparkles,
  Eye,
  BookOpen,
  Globe
} from 'lucide-react';
import { 
  getSettings, 
  saveSettings, 
  uploadLogo, 
  openDataFolder, 
  backupDatabase, 
  optimizeDatabase,
  getCategories,
  addCategory,
  updateCategory,
  deleteCategory
} from '../api';
import { useI18n, LANGUAGES } from '../i18n';
import GuideBook from '../components/GuideBook';

const PRESET_ICONS = [
  { char: 'ن', label: 'Classic Noon' },
  { char: '📖', label: 'Holy Qur\'an' },
  { char: '🕌', label: 'Masjid' },
  { char: '🌙', label: 'Crescent Moon' },
  { char: '⭐', label: 'Noor Star' },
];

const ACCENT_PRESETS = [
  { hex: '#4776D8', label: 'Royal Blue' },
  { hex: '#2563EB', label: 'Cobalt' },
  { hex: '#0D9488', label: 'Teal' },
  { hex: '#059669', label: 'Emerald' },
  { hex: '#7C3AED', label: 'Purple' },
  { hex: '#DB2777', label: 'Rose' },
  { hex: '#EA580C', label: 'Amber' },
  { hex: '#4B5563', label: 'Slate' },
];

export default function Settings({ 
  settings, 
  onSettingsUpdated, 
  darkMode, 
  setDarkMode, 
  accentColor = '#4776D8', 
  setAccentColor 
}) {
  const { lang, setLanguage, t } = useI18n();
  const [activeSec, setActiveSec] = useState('appearance'); // 'appearance' | 'guide' | 'brand' | 'excel' | 'categories' | 'data'

  // Brand Form
  const [appName, setAppName] = useState(settings?.app_name || 'Noor-ul-Hifz');
  const [appSub, setAppSub] = useState(settings?.app_subtitle || 'نور الحفظ');
  const [iconType, setIconType] = useState(settings?.app_icon_type || 'preset');
  const [iconPreset, setIconPreset] = useState(settings?.app_icon_preset || 'ن');
  const [iconText, setIconText] = useState(settings?.app_icon_text || 'ن');
  const [iconImg, setIconImg] = useState(settings?.app_icon_image_path || '');

  // Custom Hex state
  const [customHex, setCustomHex] = useState(accentColor);

  // Excel Mappings
  const [sheetName, setSheetName] = useState(settings?.sheet_name || 'حفظ رپورٹ');
  const [dateCell, setDateCell] = useState(settings?.date_cell || 'G1');
  const [idCols, setIdCols] = useState(settings?.id_columns || 'B,F');
  const [nameCols, setNameCols] = useState(settings?.name_columns || 'C,G');

  // Categories
  const [categories, setCategories] = useState([]);
  const [newCatKey, setNewCatKey] = useState('');
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatStart, setNewCatStart] = useState('0');
  const [newCatEnd, setNewCatEnd] = useState('0');

  // Maintenance Stats
  const [dbStats, setDbStats] = useState(null);
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    loadSettingsData();
  }, []);

  useEffect(() => {
    setCustomHex(accentColor);
  }, [accentColor]);

  const loadSettingsData = async () => {
    try {
      const [sRes, cRes] = await Promise.all([getSettings(), getCategories()]);
      if (sRes.settings) {
        setAppName(sRes.settings.app_name || 'Noor-ul-Hifz');
        setAppSub(sRes.settings.app_subtitle || 'نور الحفظ');
        setIconType(sRes.settings.app_icon_type || 'preset');
        setIconPreset(sRes.settings.app_icon_preset || 'ن');
        setIconText(sRes.settings.app_icon_text || 'ن');
        setIconImg(sRes.settings.app_icon_image_path || '');
        setSheetName(sRes.settings.sheet_name || 'حفظ رپورٹ');
        setDateCell(sRes.settings.date_cell || 'G1');
        setIdCols(sRes.settings.id_columns || 'B,F');
        setNameCols(sRes.settings.name_columns || 'C,G');
      }
      setDbStats(sRes.stats);
      setCategories(cRes.categories || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveBrand = async () => {
    try {
      const res = await saveSettings({
        app_name: appName.trim(),
        app_subtitle: appSub.trim(),
        app_icon_type: iconType,
        app_icon_preset: iconPreset,
        app_icon_text: iconText.trim(),
        app_icon_image_path: iconImg
      });
      setStatusMsg({ type: 'success', text: 'Brand & Identity updated!' });
      if (onSettingsUpdated) onSettingsUpdated(res.settings);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleLogoUpload = async (file) => {
    if (!file) return;
    try {
      const res = await uploadLogo(file);
      setIconType('custom_image');
      setIconImg(res.path);
      setStatusMsg({ type: 'success', text: 'Custom logo uploaded successfully!' });
      if (onSettingsUpdated) {
        const s = await getSettings();
        onSettingsUpdated(s.settings);
      }
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleSelectAccent = (hex) => {
    setCustomHex(hex);
    if (setAccentColor) {
      setAccentColor(hex);
    }
    setStatusMsg({ type: 'success', text: `Accent color updated to ${hex}` });
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleApplyCustomHex = (e) => {
    e.preventDefault();
    let hex = customHex.trim();
    if (!hex.startsWith('#')) hex = '#' + hex;
    if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
      setStatusMsg({ type: 'error', text: 'Please enter a valid 6-character hex code (e.g. #2563EB)' });
      return;
    }
    handleSelectAccent(hex);
  };

  const handleSaveExcel = async () => {
    try {
      const res = await saveSettings({
        sheet_name: sheetName.trim(),
        date_cell: dateCell.trim(),
        id_columns: idCols.trim(),
        name_columns: nameCols.trim()
      });
      setStatusMsg({ type: 'success', text: 'Excel import mappings updated!' });
      if (onSettingsUpdated) onSettingsUpdated(res.settings);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatKey.trim() || !newCatLabel.trim()) return;
    try {
      const res = await addCategory({
        key: newCatKey.trim().toLowerCase(),
        label: newCatLabel.trim(),
        start_row: parseInt(newCatStart, 10) || 0,
        end_row: parseInt(newCatEnd, 10) || 0
      });
      setCategories(res.categories);
      setNewCatKey('');
      setNewCatLabel('');
      setNewCatStart('0');
      setNewCatEnd('0');
      setStatusMsg({ type: 'success', text: 'Category added!' });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    }
  };

  const handleToggleCategoryActive = async (cat) => {
    try {
      const res = await updateCategory(cat.key, { active: cat.active ? 0 : 1 });
      setCategories(res.categories);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6">
      {/* Segmented Top Section Bar */}
      <div className="p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 inline-flex items-center gap-1 shadow-sm flex-wrap">
        {[
          { id: 'appearance', label: t('sec_appearance'), icon: Sun },
          { id: 'guide', label: t('sec_guide'), icon: BookOpen },
          { id: 'brand', label: t('sec_brand'), icon: Palette },
          { id: 'excel', label: t('sec_excel'), icon: FileSpreadsheet },
          { id: 'categories', label: t('sec_categories'), icon: Tag },
          { id: 'data', label: t('sec_data'), icon: HardDrive },
        ].map((sec) => {
          const Icon = sec.icon;
          const isCurrent = activeSec === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => setActiveSec(sec.id)}
              style={isCurrent ? { backgroundColor: accentColor, color: '#ffffff' } : {}}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                isCurrent
                  ? 'shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{sec.label}</span>
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div className={`p-4 rounded-xl border text-xs font-semibold ${
          statusMsg.type === 'success'
            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60'
            : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60'
        }`}>
          {statusMsg.text}
        </div>
      )}

      {/* ── 0. Guide Book Section (V4.3) ── */}
      {activeSec === 'guide' && <GuideBook accentColor={accentColor} />}

      {/* ── 1. Language & Appearance Section ── */}
      {activeSec === 'appearance' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Multi-Language Picker (V4.3) */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-indigo-500" />
                    <span>{t('lang_card_title')}</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{t('lang_card_desc')}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {LANGUAGES.map((l) => {
                  const isSel = lang === l.code;
                  return (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        setLanguage(l.code);
                        setStatusMsg({ type: 'success', text: `${l.native} (${l.name})` });
                        setTimeout(() => setStatusMsg(null), 2500);
                      }}
                      style={isSel ? { borderColor: accentColor, backgroundColor: `${accentColor}12` } : {}}
                      className={`p-3.5 rounded-2xl border-2 text-start transition-all cursor-pointer flex flex-col justify-between ${
                        isSel
                          ? 'shadow-sm'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-sm font-black text-slate-900 dark:text-white">{l.native}</span>
                        {isSel && (
                          <span
                            className="w-5 h-5 rounded-full text-white flex items-center justify-center"
                            style={{ backgroundColor: accentColor }}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 mt-1">
                        {l.name} • {l.dir.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Scheme Picker */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {t('color_scheme_title')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select your preferred workspace aesthetic. Changes apply instantly across the entire application.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Light Mode Tile */}
                <div
                  onClick={() => setDarkMode(false)}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                    !darkMode
                      ? 'border-indigo-600 dark:border-indigo-500 bg-slate-50/80 shadow-md ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900 opacity-70 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Sun className="w-5 h-5 text-amber-500" />
                      <span className="text-sm font-bold text-slate-900 dark:text-white">Light Mode</span>
                    </div>
                    {!darkMode && (
                      <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  {/* Mockup Preview */}
                  <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded bg-indigo-600"></div>
                      <div className="h-2 w-16 bg-slate-300 rounded"></div>
                    </div>
                    <div className="h-2 w-full bg-slate-200 rounded"></div>
                    <div className="h-2 w-3/4 bg-slate-200 rounded"></div>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-2">Crisp slate canvas with pure white cards</p>
                </div>

                {/* Dark Mode Tile */}
                <div
                  onClick={() => setDarkMode(true)}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between ${
                    darkMode
                      ? 'border-indigo-600 dark:border-indigo-500 bg-slate-900 shadow-md ring-2 ring-indigo-500/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900 opacity-70 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Moon className="w-5 h-5 text-indigo-400" />
                      <span className="text-sm font-bold text-slate-900 dark:text-white">Dark Mode</span>
                    </div>
                    {darkMode && (
                      <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  {/* Mockup Preview */}
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded bg-indigo-500"></div>
                      <div className="h-2 w-16 bg-slate-700 rounded"></div>
                    </div>
                    <div className="h-2 w-full bg-slate-800 rounded"></div>
                    <div className="h-2 w-3/4 bg-slate-800 rounded"></div>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2">Deep obsidian surfaces with high contrast text</p>
                </div>
              </div>
            </div>

            {/* Accent Color Picker Card */}
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Brand Accent Palette
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a curated accent color or specify a custom hex code. It styles all active buttons, badges, and highlights.
                </p>
              </div>

              {/* 8 Curated Swatches */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                  Curated Presets:
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
                  {ACCENT_PRESETS.map((p) => {
                    const isSelected = accentColor.toUpperCase() === p.hex.toUpperCase();
                    return (
                      <button
                        key={p.hex}
                        type="button"
                        onClick={() => handleSelectAccent(p.hex)}
                        title={p.label}
                        className={`group relative flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all cursor-pointer ${
                          isSelected ? 'bg-slate-100 dark:bg-slate-800/80 ring-2 ring-slate-400' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div
                          className="w-9 h-9 rounded-full shadow-md flex items-center justify-center transition-transform group-hover:scale-110"
                          style={{ backgroundColor: p.hex }}
                        >
                          {isSelected && <Check className="w-4 h-4 text-white stroke-[3]" />}
                        </div>
                        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-400 text-center">
                          {p.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Hex Code & Native Color Picker */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Custom Accent Hex Code:
                </label>
                <form onSubmit={handleApplyCustomHex} className="flex items-center gap-3">
                  {/* HTML5 Color Input */}
                  <div className="relative">
                    <input
                      type="color"
                      value={customHex.startsWith('#') ? customHex : `#${customHex}`}
                      onChange={(e) => {
                        setCustomHex(e.target.value);
                        handleSelectAccent(e.target.value);
                      }}
                      className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer overflow-hidden p-0"
                    />
                  </div>

                  {/* Hex Text Input */}
                  <input
                    type="text"
                    placeholder="#4776D8"
                    value={customHex}
                    onChange={(e) => setCustomHex(e.target.value)}
                    className="w-32 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs font-mono font-bold text-slate-900 dark:text-white uppercase focus:outline-none focus:border-indigo-600"
                  />

                  <button
                    type="submit"
                    style={{ backgroundColor: accentColor }}
                    className="px-4 py-2 rounded-xl text-white text-xs font-bold shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Apply Hex
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Right Column: Live UI Theme Preview */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4 h-fit">
            <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-sm">
              <Eye className="w-4 h-4" />
              <span>Live Palette Preview</span>
            </div>
            <p className="text-xs text-slate-500">
              Real-time demonstration of how interface elements render with your selected theme and accent.
            </p>

            <div className="p-4 rounded-xl border border-slate-200/60 dark:border-slate-800 space-y-3.5 bg-slate-50/50 dark:bg-slate-950/40">
              {/* Active Button */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Primary Action Button</p>
                <button
                  type="button"
                  style={{ backgroundColor: accentColor }}
                  className="w-full py-2 px-4 rounded-xl text-white text-xs font-bold shadow-sm"
                >
                  Record Attendance
                </button>
              </div>

              {/* Status Pill Badge */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Status Badge / Chip</p>
                <span
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border"
                  style={{
                    backgroundColor: `${accentColor}18`,
                    color: accentColor,
                    borderColor: `${accentColor}40`
                  }}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Grade: Mumtaz ممتاز (95%)</span>
                </span>
              </div>

              {/* Progress Indicator */}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Progress Bar</p>
                <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: '85%', backgroundColor: accentColor }}
                  ></div>
                </div>
              </div>

              <div className="pt-2 text-[11px] text-slate-500 font-mono">
                Active Accent: <strong style={{ color: accentColor }}>{accentColor}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 2. Brand & Identity Section ── */}
      {activeSec === 'brand' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Brand Identity & Logo Customisation
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Personalize your institute name, Arabic subtitle, and customize the app logo.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  App / Institute Name:
                </label>
                <input
                  type="text"
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Arabic Title / Subtitle:
                </label>
                <input
                  type="text"
                  value={appSub}
                  onChange={(e) => setAppSub(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
                />
              </div>
            </div>

            {/* Logo Options */}
            <div className="space-y-3 pt-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Logo Icon Options:
              </label>

              {/* 1. Preset Icons */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-slate-400 mr-2">Default Presets:</span>
                {PRESET_ICONS.map((p) => {
                  const isSel = iconType === 'preset' && iconPreset === p.char;
                  return (
                    <button
                      key={p.char}
                      type="button"
                      onClick={() => { setIconType('preset'); setIconPreset(p.char); }}
                      style={isSel ? { borderColor: accentColor, color: accentColor, backgroundColor: `${accentColor}15` } : {}}
                      className={`px-3 py-1.5 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                        isSel ? 'shadow-xs' : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      {p.char} {p.label}
                    </button>
                  );
                })}
              </div>

              {/* 2. Custom Symbol / Emoji */}
              <div className="flex items-center gap-3 pt-2">
                <span className="text-xs text-slate-400">Custom Symbol / Emoji:</span>
                <input
                  type="text"
                  value={iconText}
                  onChange={(e) => {
                    setIconText(e.target.value);
                    setIconType('custom_text');
                  }}
                  className="w-24 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white text-center"
                />
              </div>

              {/* 3. Custom Image Upload */}
              <div className="flex items-center gap-3 pt-2">
                <span className="text-xs text-slate-400">Custom Image File:</span>
                <button
                  type="button"
                  onClick={() => document.getElementById('logo-file-input').click()}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose Image...</span>
                </button>
                <input
                  id="logo-file-input"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleLogoUpload(e.target.files[0])}
                />
                {iconType === 'custom_image' && (
                  <span className="text-xs text-emerald-600 font-medium">Custom Image Active</span>
                )}
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="button"
                onClick={handleSaveBrand}
                style={{ backgroundColor: accentColor }}
                className="px-6 py-2.5 rounded-xl text-white font-bold text-xs shadow-sm cursor-pointer hover:opacity-90 transition-opacity"
              >
                Save Brand Settings
              </button>
            </div>
          </div>

          {/* Right: Live Preview Box */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Sidebar Header Preview
            </h4>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center gap-3">
              <div 
                className="w-12 h-12 rounded-xl text-white font-bold text-2xl flex items-center justify-center flex-shrink-0 overflow-hidden shadow-md"
                style={{ backgroundColor: accentColor, boxShadow: `0 4px 14px ${accentColor}40` }}
              >
                {iconType === 'custom_image' && iconImg ? (
                  <img src={iconImg} alt="preview" className="w-full h-full object-cover" />
                ) : iconType === 'custom_text' ? (
                  <span>{iconText}</span>
                ) : (
                  <span>{iconPreset}</span>
                )}
              </div>
              <div className="overflow-hidden">
                <h2 className="font-bold text-base text-slate-900 dark:text-white truncate">
                  {appName || 'Noor-ul-Hifz'}
                </h2>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate font-arabic">
                    {appSub || 'نور الحفظ'}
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
          </div>
        </div>
      )}

      {/* ── 3. Excel Import Section ── */}
      {activeSec === 'excel' && (
        <div className="max-w-2xl p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Excel Import Column Configuration
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Specify the exact sheet name, report date cell, and student columns in your daily attendance workbook.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Worksheet Name:
              </label>
              <input
                type="text"
                value={sheetName}
                onChange={(e) => setSheetName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Date Cell:
              </label>
              <input
                type="text"
                value={dateCell}
                onChange={(e) => setDateCell(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Student ID Columns (comma-separated):
              </label>
              <input
                type="text"
                value={idCols}
                onChange={(e) => setIdCols(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Student Name Columns (comma-separated):
              </label>
              <input
                type="text"
                value={nameCols}
                onChange={(e) => setNameCols(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleSaveExcel}
              style={{ backgroundColor: accentColor }}
              className="px-6 py-2.5 rounded-xl text-white font-bold text-xs shadow-sm cursor-pointer hover:opacity-90"
            >
              Save Excel Mappings
            </button>
          </div>
        </div>
      )}

      {/* ── 4. Categories Manager Section ── */}
      {activeSec === 'categories' && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Add New Monitored Category
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Define dynamic grading or attendance conditions to monitor in daily sheets.
              </p>
            </div>

            <form onSubmit={handleAddCategory} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Key (identifier):
                </label>
                <input
                  type="text"
                  placeholder="e.g. nazra"
                  value={newCatKey}
                  onChange={(e) => setNewCatKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Display Label:
                </label>
                <input
                  type="text"
                  placeholder="e.g. Nazra Qur'an"
                  value={newCatLabel}
                  onChange={(e) => setNewCatLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Excel Start-End Rows:
                </label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={newCatStart}
                    onChange={(e) => setNewCatStart(e.target.value)}
                    className="w-16 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                  <span className="text-xs text-slate-400">-</span>
                  <input
                    type="number"
                    value={newCatEnd}
                    onChange={(e) => setNewCatEnd(e.target.value)}
                    className="w-16 px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                style={{ backgroundColor: accentColor }}
                className="px-4 py-2 rounded-xl text-white font-bold text-xs h-9 cursor-pointer hover:opacity-90"
              >
                Add Category
              </button>
            </form>
          </div>

          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-x-auto">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
              Registered Categories ({categories.length})
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="pb-3 pl-2">Key</th>
                  <th className="pb-3">Display Label</th>
                  <th className="pb-3 text-center">Excel Row Range</th>
                  <th className="pb-3 text-center">Status</th>
                  <th className="pb-3 text-right pr-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {categories.map((c) => (
                  <tr key={c.key} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 pl-2 font-mono font-bold text-slate-800 dark:text-slate-200">{c.key}</td>
                    <td className="py-2.5 font-bold text-slate-900 dark:text-white">{c.label}</td>
                    <td className="py-2.5 text-center text-slate-500 font-mono">
                      {c.start_row > 0 ? `${c.start_row} - ${c.end_row}` : 'Manual Only'}
                    </td>
                    <td className="py-2.5 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        c.active ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400' : 'bg-slate-100 text-slate-400'
                      }`}>
                        {c.active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right pr-2">
                      <button
                        onClick={() => handleToggleCategoryActive(c)}
                        className={`text-xs font-semibold px-2 py-1 rounded-lg cursor-pointer ${
                          c.active ? 'text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40' : 'text-emerald-600 hover:bg-emerald-50'
                        }`}
                      >
                        {c.active ? 'Deactivate' : 'Restore'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 5. Data & Maintenance Section ── */}
      {activeSec === 'data' && (
        <div className="max-w-3xl space-y-6">
          {/* Live DB Stats */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Local Database Diagnostics
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-bold uppercase text-slate-400">Total Students</p>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{dbStats?.students || 0}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-bold uppercase text-slate-400">Total Logs</p>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{dbStats?.logs || 0}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-bold uppercase text-slate-400">Distinct Dates</p>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{dbStats?.days || 0}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800">
                <p className="text-[10px] font-bold uppercase text-slate-400">File Size</p>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-1">{dbStats?.size_kb || 0} KB</p>
              </div>
            </div>

            <p className="text-xs text-slate-400 font-mono break-all">
              Path: {dbStats?.path}
            </p>
          </div>

          {/* Maintenance Actions */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Maintenance & Backups
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                onClick={openDataFolder}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-all text-left cursor-pointer group"
              >
                <FolderOpen className="w-5 h-5 mb-2 group-hover:scale-110 transition-transform" style={{ color: accentColor }} />
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Open Data Folder</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Explore local .db in Windows Explorer</p>
              </button>

              <button
                onClick={async () => {
                  try {
                    const res = await backupDatabase();
                    setStatusMsg({ type: 'success', text: `Backup created at ${res.backup_path}` });
                  } catch (err) {
                    setStatusMsg({ type: 'error', text: err.message });
                  }
                }}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-all text-left cursor-pointer group"
              >
                <Download className="w-5 h-5 text-emerald-600 mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Instant Backup</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Generate snapshot .db copy</p>
              </button>

              <button
                onClick={async () => {
                  try {
                    const res = await optimizeDatabase();
                    setDbStats(res.stats);
                    setStatusMsg({ type: 'success', text: 'Database optimized (VACUUM & ANALYZE complete)!' });
                  } catch (err) {
                    setStatusMsg({ type: 'error', text: err.message });
                  }
                }}
                className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-all text-left cursor-pointer group"
              >
                <Zap className="w-5 h-5 text-amber-500 mb-2 group-hover:scale-110 transition-transform" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Optimize Database</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Defragment and re-index tables</p>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
