import React, { useState, useEffect } from 'react';
import { 
  CalendarPlus, 
  FileSpreadsheet, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';
import { 
  getCategories, 
  getBatches, 
  saveManualEntry, 
  previewExcelImport, 
  commitExcelImport 
} from '../api';
import { useI18n } from '../i18n';

export default function DailyEntry({ onEntrySaved }) {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState('manual'); // 'manual' | 'excel'

  // Manual Form
  const [sid, setSid] = useState('');
  const [name, setName] = useState('');
  const [logDate, setLogDate] = useState(new Date().toISOString().split('T')[0]);
  const [batchName, setBatchName] = useState('');
  const [categories, setCategories] = useState([]);
  const [catValues, setCatValues] = useState({});
  const [batches, setBatches] = useState([]);
  const [manualMsg, setManualMsg] = useState(null);

  // Excel Import Form
  const [excelFile, setExcelFile] = useState(null);
  const [previewData, setPreviewData] = useState(null);
  const [overrideDate, setOverrideDate] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    loadCategoriesAndBatches();
  }, []);

  const loadCategoriesAndBatches = async () => {
    try {
      const [cRes, bRes] = await Promise.all([getCategories(), getBatches()]);
      const activeCats = (cRes.categories || []).filter(c => c.active);
      setCategories(activeCats);
      const initVals = {};
      activeCats.forEach(c => { initVals[c.key] = 0; });
      setCatValues(initVals);
      setBatches(bRes.batches || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!sid.trim() || !name.trim()) return;
    try {
      await saveManualEntry({
        student_id: sid.trim(),
        student_name: name.trim(),
        log_date: logDate,
        batch_name: batchName,
        categories: catValues
      });
      setManualMsg({ type: 'success', text: `Successfully saved record for ${name} (${sid}) on ${logDate}` });
      // Reset category checkboxes
      const resetVals = {};
      categories.forEach(c => { resetVals[c.key] = 0; });
      setCatValues(resetVals);
      if (onEntrySaved) onEntrySaved();
      setTimeout(() => setManualMsg(null), 4000);
    } catch (err) {
      setManualMsg({ type: 'error', text: err.message });
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    setExcelFile(file);
    setImportLoading(true);
    setImportError('');
    setImportSuccess('');
    setPreviewData(null);
    try {
      const res = await previewExcelImport(file);
      setPreviewData(res);
      setOverrideDate(res.log_date || '');
    } catch (err) {
      setImportError(err.message || 'Failed to parse Excel file');
    } finally {
      setImportLoading(false);
    }
  };

  const handleCommitImport = async () => {
    if (!previewData?.temp_file_token) return;
    setImportLoading(true);
    setImportError('');
    try {
      const res = await commitExcelImport(previewData.temp_file_token, overrideDate);
      setImportSuccess(`Successfully imported ${res.saved_count} student records for ${res.date}!`);
      setPreviewData(null);
      setExcelFile(null);
      if (onEntrySaved) onEntrySaved();
    } catch (err) {
      setImportError(err.message || 'Failed to save imported records');
    } finally {
      setImportLoading(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6">
      {/* Segmented Sub-Nav */}
      <div className="p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 inline-flex items-center gap-1 shadow-sm">
        <button
          onClick={() => setSubTab('manual')}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            subTab === 'manual'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <CalendarPlus className="w-4 h-4" />
          <span>{t('tab_manual_entry')}</span>
        </button>

        <button
          onClick={() => setSubTab('excel')}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            subTab === 'excel'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{t('tab_excel_import')}</span>
        </button>
      </div>

      {subTab === 'manual' ? (
        /* ── Manual Entry Form Card ── */
        <div className="max-w-2xl p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-6">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Record Student Daily Log
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter daily attendance, takheer, sabaq, sabaqi, and manzil status for individual students.
            </p>
          </div>

          {manualMsg && (
            <div className={`p-4 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
              manualMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900/60'
                : 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900/60'
            }`}>
              {manualMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
              <span>{manualMsg.text}</span>
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Student ID:
                </label>
                <input
                  type="text"
                  placeholder="e.g. 101, ST-5"
                  value={sid}
                  onChange={(e) => setSid(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Student Name:
                </label>
                <input
                  type="text"
                  placeholder="e.g. Muhammad Hamza"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Date:
                </label>
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => setLogDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Batch / Study Class:
                </label>
                <select
                  value={batchName}
                  onChange={(e) => setBatchName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600 cursor-pointer"
                >
                  <option value="">Keep Existing / Unassigned</option>
                  {batches.map(b => (
                    <option key={b.name} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Dynamic Monitored Conditions */}
            <div className="pt-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                Monitored Issues / Status (Check if condition applies):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {categories.map((c) => {
                  const isChecked = catValues[c.key] === 1;
                  return (
                    <label
                      key={c.key}
                      className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                        isChecked
                          ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="text-xs font-semibold">{c.label}</span>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) => setCatValues({ ...catValues, [c.key]: e.target.checked ? 1 : 0 })}
                        className="rounded cursor-pointer"
                      />
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 flex justify-end">
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-sm cursor-pointer"
              >
                Save Record
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* ── Excel File Import View ── */
        <div className="max-w-3xl space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Import Daily Attendance Excel Sheet
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload your institute's daily attendance workbook (.xlsx or .xlsm) for automated extraction and logging.
              </p>
            </div>

            {/* Drop Zone */}
            <div 
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-700 hover:border-indigo-500 bg-slate-50/50 dark:bg-slate-800/40'
              }`}
              onClick={() => document.getElementById('excel-file-input').click()}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
                const f = e.dataTransfer?.files?.[0];
                if (f) handleFileUpload(f);
              }}
            >
              <Upload className="w-8 h-8 mx-auto text-indigo-500 mb-2" />
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {excelFile ? excelFile.name : 'Click to select or drag and drop Excel workbook'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Supports .xlsx and .xlsm files with configured ID and Name columns
              </p>
              <input
                id="excel-file-input"
                type="file"
                accept=".xlsx,.xlsm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleFileUpload(f);
                }}
              />
            </div>

            {importLoading && (
              <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                <span>Parsing Excel workbook...</span>
              </div>
            )}

            {importError && (
              <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-semibold">
                {importError}
              </div>
            )}

            {importSuccess && (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{importSuccess}</span>
              </div>
            )}
          </div>

          {/* Import Preview Card */}
          {previewData && (
            <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Parsed Import Preview ({previewData.records_count} Students)
                  </h4>
                  <p className="text-xs text-slate-500">
                    Detected Report Date: <strong className="text-slate-800 dark:text-slate-200">{previewData.log_date}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Target Date:</span>
                  <input
                    type="date"
                    value={overrideDate}
                    onChange={(e) => setOverrideDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    onClick={handleCommitImport}
                    disabled={importLoading}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Confirm & Save Records
                  </button>
                </div>
              </div>

              {/* Counts Breakdown Chips */}
              <div className="flex flex-wrap gap-2">
                {Object.entries(previewData.counts || {}).map(([k, count]) => (
                  <span
                    key={k}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {previewData.cat_labels?.[k] || k}: <strong>{count}</strong>
                  </span>
                ))}
              </div>

              {/* Sample Records Table */}
              <div className="overflow-x-auto max-h-64">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                      <th className="pb-2">ID</th>
                      <th className="pb-2">Name</th>
                      {Object.keys(previewData.counts || {}).map(k => (
                        <th key={k} className="pb-2 text-center">{previewData.cat_labels?.[k] || k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {previewData.preview_records?.map((r, i) => (
                      <tr key={i}>
                        <td className="py-2 font-mono font-semibold text-slate-700 dark:text-slate-300">{r.student_id}</td>
                        <td className="py-2 font-bold text-slate-900 dark:text-white">{r.student_name}</td>
                        {Object.keys(previewData.counts || {}).map(k => (
                          <td key={k} className="py-2 text-center font-medium">
                            {r[k] ? <span className="text-red-500 font-bold">1</span> : <span className="text-slate-400">0</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
