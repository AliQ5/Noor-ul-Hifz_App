import React, { useState, useEffect } from 'react';
import {
  Upload,
  FileSpreadsheet,
  X,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Users,
  Layers,
  Sparkles
} from 'lucide-react';
import { inspectBulkStudentsImport, commitBulkStudentsImport } from '../api';
import { useI18n } from '../i18n';

export default function BulkStudentImportModal({ isOpen, onClose, batches = [], defaultBatchProp = '', onImported }) {
  const { t } = useI18n();
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successInfo, setSuccessInfo] = useState(null);

  const [inspectData, setInspectData] = useState(null);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headerRow, setHeaderRow] = useState(1);
  const [hasHeaders, setHasHeaders] = useState(true);
  const [defaultBatch, setDefaultBatch] = useState(defaultBatchProp || '');
  const [mapping, setMapping] = useState({
    student_id: '',
    student_name: '',
    batch_name: '',
    age: ''
  });

  useEffect(() => {
    if (isOpen) {
      setDefaultBatch(defaultBatchProp || '');
    }
  }, [isOpen, defaultBatchProp]);

  if (!isOpen) return null;

  const resetAll = () => {
    setFile(null);
    setInspectData(null);
    setError('');
    setSuccessInfo(null);
    setMapping({ student_id: '', student_name: '', batch_name: '', age: '' });
  };

  const handleClose = () => {
    resetAll();
    onClose();
  };

  const handleFileSelected = async (selectedFile) => {
    if (!selectedFile) return;
    setFile(selectedFile);
    setLoading(true);
    setError('');
    setSuccessInfo(null);
    try {
      const res = await inspectBulkStudentsImport(selectedFile);
      setInspectData(res);
      setSelectedSheet(res.selected_sheet || '');
      setHeaderRow(res.header_row || 1);
      setMapping(res.suggested_mapping || { student_id: '', student_name: '', batch_name: '', age: '' });
    } catch (err) {
      setError(err.message || 'Failed to inspect Excel file.');
      setInspectData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleReinspect = async (newSheet, newHeaderRow) => {
    if (!inspectData?.temp_file_token) return;
    setLoading(true);
    setError('');
    try {
      const res = await inspectBulkStudentsImport(inspectData.temp_file_token, {
        sheet_name: newSheet,
        header_row: newHeaderRow
      });
      setInspectData(res);
      setSelectedSheet(res.selected_sheet || newSheet);
      setHeaderRow(res.header_row || newHeaderRow);
      setMapping(res.suggested_mapping || { student_id: '', student_name: '', batch_name: '', age: '' });
    } catch (err) {
      setError(err.message || 'Failed to inspect sheet.');
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (!inspectData?.temp_file_token) return;
    if (!mapping.student_id || !mapping.student_name) {
      setError('Please map both Student ID and Student Name columns.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await commitBulkStudentsImport({
        temp_file_token: inspectData.temp_file_token,
        mapping,
        sheet_name: selectedSheet,
        header_row: headerRow,
        has_headers: hasHeaders,
        default_batch: defaultBatch
      });
      setSuccessInfo(res);
      setInspectData(null);
      if (onImported) onImported(res);
    } catch (err) {
      setError(err.message || 'Failed to import students.');
    } finally {
      setLoading(false);
    }
  };

  const columns = inspectData?.columns || [];
  const previewRows = inspectData?.preview_rows || [];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{t('bulk_modal_title')}</span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                  V4.3
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                {t('bulk_modal_sub')}
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Upload Drop Zone */}
          {!inspectData && !successInfo && (
            <div
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                  : 'border-slate-200 dark:border-slate-700 hover:border-indigo-500 bg-slate-50/50 dark:bg-slate-800/40'
              }`}
              onClick={() => document.getElementById('bulk-students-file-input').click()}
              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }}
              onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
                const f = e.dataTransfer?.files?.[0];
                if (f) handleFileSelected(f);
              }}
            >
              <Upload className="w-9 h-9 mx-auto text-indigo-500 mb-2" />
              <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {file ? file.name : 'Click to select or drag and drop Students Excel file'}
              </p>
              <p className="text-xs text-slate-400 mt-1">
                Required: Student ID & Name • Optional: Batch / Class & Age • Any column order supported
              </p>
              <input
                id="bulk-students-file-input"
                type="file"
                accept=".xlsx,.xlsm"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleFileSelected(f);
                }}
              />
            </div>
          )}

          {loading && (
            <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin" />
              <span>Processing Excel workbook...</span>
            </div>
          )}

          {error && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successInfo && (
            <div className="p-6 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>Bulk Student Import Complete!</span>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/40">
                  <p className="text-slate-500">Total Processed</p>
                  <p className="text-lg font-black text-slate-900 dark:text-white">{successInfo.total_processed}</p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/40">
                  <p className="text-slate-500">New Added</p>
                  <p className="text-lg font-black text-emerald-600">{successInfo.inserted_count}</p>
                </div>
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/40">
                  <p className="text-slate-500">Existing Updated</p>
                  <p className="text-lg font-black text-indigo-600">{successInfo.updated_count}</p>
                </div>
              </div>
              {successInfo.created_batches?.length > 0 && (
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Auto-created new batches: <strong>{successInfo.created_batches.join(', ')}</strong>
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  onClick={resetAll}
                  className="px-4 py-2 rounded-xl border border-emerald-300 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 cursor-pointer"
                >
                  Import Another File
                </button>
                <button
                  onClick={handleClose}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* Field Mapper & Live Preview */}
          {inspectData && (
            <>
              {/* Workbook Controls Bar */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Sheet</label>
                    <select
                      value={selectedSheet}
                      onChange={(e) => handleReinspect(e.target.value, headerRow)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                    >
                      {(inspectData.sheets || []).map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">Header Row #</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={headerRow}
                      onChange={(e) => {
                        const val = Math.max(1, parseInt(e.target.value || '1', 10));
                        handleReinspect(selectedSheet, val);
                      }}
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-white"
                    />
                  </div>

                  <label className="flex items-center gap-2 pt-4 cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={hasHeaders}
                      onChange={(e) => setHasHeaders(e.target.checked)}
                      className="rounded cursor-pointer"
                    />
                    <span>Header row contains labels (skip row #{headerRow})</span>
                  </label>
                </div>

                <button
                  onClick={resetAll}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  Choose Different File
                </button>
              </div>

              {/* Column Mapping Grid */}
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Sparkles className="w-4 h-4 text-indigo-500" />
                  <span>Map Excel Columns to Student Fields</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Student ID */}
                  <div className="p-3 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20">
                    <label className="block text-xs font-bold text-slate-800 dark:text-white mb-1">
                      Student ID <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={mapping.student_id}
                      onChange={(e) => setMapping({ ...mapping, student_id: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">-- Select Column --</option>
                      {columns.map(col => (
                        <option key={col.col_letter} value={col.col_letter}>
                          Col {col.col_letter}: {col.header}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Student Name */}
                  <div className="p-3 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20">
                    <label className="block text-xs font-bold text-slate-800 dark:text-white mb-1">
                      Student Name <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={mapping.student_name}
                      onChange={(e) => setMapping({ ...mapping, student_name: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">-- Select Column --</option>
                      {columns.map(col => (
                        <option key={col.col_letter} value={col.col_letter}>
                          Col {col.col_letter}: {col.header}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Batch / Class (Optional) */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40">
                    <label className="block text-xs font-bold text-slate-800 dark:text-white mb-1">
                      Batch / Class <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={mapping.batch_name}
                      onChange={(e) => setMapping({ ...mapping, batch_name: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">-- Not Mapped --</option>
                      {columns.map(col => (
                        <option key={col.col_letter} value={col.col_letter}>
                          Col {col.col_letter}: {col.header}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Age (Optional) */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40">
                    <label className="block text-xs font-bold text-slate-800 dark:text-white mb-1">
                      Age <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <select
                      value={mapping.age}
                      onChange={(e) => setMapping({ ...mapping, age: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">-- Not Mapped --</option>
                      {columns.map(col => (
                        <option key={col.col_letter} value={col.col_letter}>
                          Col {col.col_letter}: {col.header}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Fallback / Default Batch selector */}
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-white">
                      Fallback Batch / Class (when Batch column is unmapped or blank)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Pick an existing batch or type a new batch name to auto-create and assign all imported students.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      list="bulk-import-batches-list"
                      placeholder="Leave empty for Unassigned"
                      value={defaultBatch}
                      onChange={(e) => setDefaultBatch(e.target.value)}
                      className="w-56 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                    <datalist id="bulk-import-batches-list">
                      {batches.map(b => (
                        <option key={b.name} value={b.name} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>

              {/* Live Mapped Data Preview */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Mapped Data Preview (First {previewRows.length} rows of ~{inspectData.estimated_rows})
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Sheet: {selectedSheet}
                  </span>
                </div>
                <div className="overflow-x-auto max-h-56">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider bg-white dark:bg-slate-900">
                        <th className="py-2 px-3">Row</th>
                        <th className="py-2 px-3">Student ID</th>
                        <th className="py-2 px-3">Student Name</th>
                        <th className="py-2 px-3">Batch / Class</th>
                        <th className="py-2 px-3">Age</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {previewRows.map((r) => {
                        const sidVal = mapping.student_id ? (r[mapping.student_id] || '') : '';
                        const nameVal = mapping.student_name ? (r[mapping.student_name] || '') : '';
                        const batchVal = (mapping.batch_name ? (r[mapping.batch_name] || '') : '') || defaultBatch || 'Unassigned';
                        const ageVal = mapping.age ? (r[mapping.age] || '') : '';
                        return (
                          <tr key={r._row} className={!sidVal ? 'opacity-45' : ''}>
                            <td className="py-2 px-3 text-slate-400 font-mono">#{r._row}</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                              {sidVal || <span className="text-red-400 italic">empty</span>}
                            </td>
                            <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                              {nameVal || (sidVal ? `Student ${sidVal}` : <span className="text-slate-400">—</span>)}
                            </td>
                            <td className="py-2 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300">
                                {batchVal}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">{ageVal || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        {inspectData && (
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex items-center justify-end gap-2">
            <button
              onClick={handleClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleCommit}
              disabled={loading || !mapping.student_id || !mapping.student_name}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Confirm & Import Students</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
