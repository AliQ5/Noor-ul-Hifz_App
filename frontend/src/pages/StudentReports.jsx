import React, { useState, useEffect } from 'react';
import { 
  Search, 
  FileSpreadsheet, 
  FileText,
  Copy,
  Check,
  Users,
  User,
  Trash2, 
  Calendar, 
  Award, 
  CheckCircle, 
  AlertTriangle, 
  XCircle, 
  Layers,
  ChevronDown,
  Download,
  Filter
} from 'lucide-react';
import { 
  getBatches, 
  getBatchStudents, 
  getStudentReport, 
  exportStudentReport, 
  exportStudentReportPdf,
  deleteStudentLog,
  getCategories,
  getCategoryStudents,
  exportCategoryStudentsExcel,
  exportCategoryStudentsPdf,
  copyToClipboard
} from '../api';
import { useI18n } from '../i18n';

export default function StudentReports() {
  const { t } = useI18n();
  // Main Tab: 'individual' | 'category'
  const [reportTab, setReportTab] = useState('individual');

  // Common Batch state
  const [batches, setBatches] = useState([]);
  const [categories, setCategories] = useState([]);

  // ── Individual Student Report State ──
  const [sidInput, setSidInput] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('All Batches');
  const [batchStudents, setBatchStudents] = useState([]);

  const [filterMode, setFilterMode] = useState('all'); // 'all'|'date'|'day_of_week'|'week'|'month'|'year'|'range'
  const [filterDate, setFilterDate] = useState('');
  const [filterDayOfWeek, setFilterDayOfWeek] = useState('5'); // Friday default
  const [filterWeek, setFilterWeek] = useState('1');
  const [filterMonth, setFilterMonth] = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [filterStart, setFilterStart] = useState('');
  const [filterEnd, setFilterEnd] = useState('');

  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // ── Category Multi-Student Collection State (V4.2.4) ──
  const [selectedCat, setSelectedCat] = useState('absent');
  const [catFilterMode, setCatFilterMode] = useState('today'); // 'today'|'yesterday'|'tomorrow'|'date'|'week'|'month'|'range'|'all'
  const [catDate, setCatDate] = useState(new Date().toISOString().split('T')[0]);
  const [catStartDate, setCatStartDate] = useState('');
  const [catEndDate, setCatEndDate] = useState('');
  const [catWeek, setCatWeek] = useState('');
  const [catMonth, setCatMonth] = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [catYear, setCatYear] = useState(String(new Date().getFullYear()));
  const [catBatch, setCatBatch] = useState('all');

  const [catResults, setCatResults] = useState(null);
  const [catLoading, setCatLoading] = useState(false);
  const [catError, setCatError] = useState('');
  const [copiedNotification, setCopiedNotification] = useState('');
  const [copiedSid, setCopiedSid] = useState('');

  useEffect(() => {
    loadBatches();
    loadCategories();
  }, []);

  useEffect(() => {
    if (selectedBatch) {
      loadBatchStudents(selectedBatch);
    }
  }, [selectedBatch]);

  // Auto-run category search when category or mode changes in category tab
  useEffect(() => {
    if (reportTab === 'category') {
      handleCollectCategory();
    }
  }, [reportTab, selectedCat, catFilterMode, catBatch]);

  const loadBatches = async () => {
    try {
      const res = await getBatches();
      setBatches(res.batches || []);
    } catch (err) {
      console.error(err);
    }
  };

  const loadCategories = async () => {
    try {
      const res = await getCategories();
      const list = (res.categories || []).filter(c => c.active !== 0);
      setCategories(list);
      if (list.length > 0 && !list.some(c => c.key === selectedCat)) {
        setSelectedCat(list[0].key);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadBatchStudents = async (b) => {
    try {
      const bKey = b === 'All Batches' ? 'all' : b;
      const res = await getBatchStudents(bKey);
      setBatchStudents(res.students || []);
    } catch (err) {
      console.error(err);
    }
  };

  // ── Individual Student Actions ──
  const handleSearch = async (targetSid) => {
    const sid = targetSid || sidInput.trim();
    if (!sid) return;
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (filterMode === 'date') params.date = filterDate;
      if (filterMode === 'day_of_week') params.day_of_week = filterDayOfWeek;
      if (filterMode === 'week') { params.week = filterWeek; params.year = filterYear; }
      if (filterMode === 'month') { params.month = filterMonth; params.year = filterYear; }
      if (filterMode === 'year') params.year = filterYear;
      if (filterMode === 'range') { params.start_date = filterStart; params.end_date = filterEnd; }

      const res = await getStudentReport(sid, filterMode, params);
      setReportData(res);
      setSidInput(sid);
    } catch (err) {
      setError(err.message || 'Student not found or no records available');
      setReportData(null);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = async () => {
    if (!reportData?.student?.student_id) return;
    const sid = reportData.student.student_id;
    const params = {};
    if (filterMode === 'date') params.date = filterDate;
    if (filterMode === 'day_of_week') params.day_of_week = filterDayOfWeek;
    if (filterMode === 'week') { params.week = filterWeek; params.year = filterYear; }
    if (filterMode === 'month') { params.month = filterMonth; params.year = filterYear; }
    if (filterMode === 'year') params.year = filterYear;
    if (filterMode === 'range') { params.start_date = filterStart; params.end_date = filterEnd; }

    try {
      await exportStudentReport(sid, filterMode, params);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleExportPdf = async () => {
    if (!reportData?.student?.student_id) return;
    const sid = reportData.student.student_id;
    const params = {};
    if (filterMode === 'date') params.date = filterDate;
    if (filterMode === 'day_of_week') params.day_of_week = filterDayOfWeek;
    if (filterMode === 'week') { params.week = filterWeek; params.year = filterYear; }
    if (filterMode === 'month') { params.month = filterMonth; params.year = filterYear; }
    if (filterMode === 'year') params.year = filterYear;
    if (filterMode === 'range') { params.start_date = filterStart; params.end_date = filterEnd; }

    try {
      await exportStudentReportPdf(sid, filterMode, params);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteRecord = async (logDate) => {
    if (!confirm(`Delete record for date ${logDate}?`)) return;
    try {
      await deleteStudentLog(reportData.student.student_id, logDate);
      handleSearch(reportData.student.student_id);
    } catch (err) {
      alert(err.message);
    }
  };

  // ── Category Multi-Student Collection Actions (V4.2.4) ──
  const handleCollectCategory = async () => {
    setCatLoading(true);
    setCatError('');
    try {
      const params = {
        batch: catBatch
      };
      if (catFilterMode === 'date') params.date = catDate;
      if (catFilterMode === 'range') {
        params.start_date = catStartDate;
        params.end_date = catEndDate;
      }
      if (catFilterMode === 'week') {
        params.week = catWeek;
        params.year = catYear;
      }
      if (catFilterMode === 'month') {
        params.month = catMonth;
        params.year = catYear;
      }
      if (catFilterMode === 'year') {
        params.year = catYear;
      }

      const res = await getCategoryStudents(selectedCat, catFilterMode, params);
      setCatResults(res);
    } catch (err) {
      setCatError(err.message || 'Failed to collect category students');
      setCatResults(null);
    } finally {
      setCatLoading(false);
    }
  };

  const handleCopyIds = async (type = 'comma') => {
    if (!catResults || !catResults.ids_list || catResults.ids_list.length === 0) return;
    const text = type === 'comma' ? catResults.ids_comma : catResults.ids_newline;
    await copyToClipboard(text);
    setCopiedNotification(`Copied ${catResults.ids_list.length} Student IDs to clipboard!`);
    setTimeout(() => setCopiedNotification(''), 3000);
  };

  const handleCopySingleId = async (sid) => {
    await copyToClipboard(sid);
    setCopiedSid(sid);
    setTimeout(() => setCopiedSid(''), 2000);
  };

  const handleCategoryExportExcel = async () => {
    if (!catResults) return;
    const params = {
      batch: catBatch
    };
    if (catFilterMode === 'date') params.date = catDate;
    if (catFilterMode === 'range') {
      params.start_date = catStartDate;
      params.end_date = catEndDate;
    }
    if (catFilterMode === 'week') {
      params.week = catWeek;
      params.year = catYear;
    }
    if (catFilterMode === 'month') {
      params.month = catMonth;
      params.year = catYear;
    }
    if (catFilterMode === 'year') {
      params.year = catYear;
    }

    try {
      await exportCategoryStudentsExcel(selectedCat, catFilterMode, params);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleCategoryExportPdf = async () => {
    if (!catResults) return;
    const params = {
      batch: catBatch
    };
    if (catFilterMode === 'date') params.date = catDate;
    if (catFilterMode === 'range') {
      params.start_date = catStartDate;
      params.end_date = catEndDate;
    }
    if (catFilterMode === 'week') {
      params.week = catWeek;
      params.year = catYear;
    }
    if (catFilterMode === 'month') {
      params.month = catMonth;
      params.year = catYear;
    }
    if (catFilterMode === 'year') {
      params.year = catYear;
    }

    try {
      await exportCategoryStudentsPdf(selectedCat, catFilterMode, params);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSwitchToStudent = (sid) => {
    setReportTab('individual');
    setSidInput(sid);
    setTimeout(() => handleSearch(sid), 50);
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6">
      {/* ── Master Tab Switcher ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 p-2 rounded-2xl bg-slate-200/60 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-slate-950 shadow-xs border border-slate-200/60 dark:border-slate-800">
          <button
            onClick={() => setReportTab('individual')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              reportTab === 'individual'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <User className="w-4 h-4" />
            <span>{t('tab_single_report')}</span>
          </button>

          <button
            onClick={() => setReportTab('category')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              reportTab === 'category'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>{t('tab_category_collect')}</span>
            <span className="px-1.5 py-0.5 rounded text-[10px] bg-rose-500 text-white font-extrabold uppercase">
              V4.3
            </span>
          </button>
        </div>

        <div className="text-right px-3 hidden sm:block">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            {reportTab === 'individual' ? 'Comprehensive Student Transcript' : 'Category Issue Collector & ID Copier'}
          </p>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════
          VIEW 1: SINGLE STUDENT REPORT
      ═══════════════════════════════════════════════════════════════════ */}
      {reportTab === 'individual' && (
        <div className="space-y-6">
          {/* Search & Filter Toolbar */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            {/* Row 1: Direct ID or Picker */}
            <div className="flex flex-col md:flex-row items-center gap-3">
              <div className="flex items-center gap-2 flex-1 w-full">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Enter Student ID (e.g. 101, 102, ST-1)..."
                    value={sidInput}
                    onChange={(e) => setSidInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <button
                  onClick={() => handleSearch()}
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-sm cursor-pointer flex-shrink-0"
                >
                  Find Student
                </button>
              </div>

              <div className="flex items-center gap-2 w-full md:w-auto">
                <span className="text-xs font-semibold text-slate-400 whitespace-nowrap">
                  Or Select by Batch:
                </span>
                <select
                  value={selectedBatch}
                  onChange={(e) => setSelectedBatch(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="All Batches">All Batches</option>
                  {batches.map(b => (
                    <option key={b.name} value={b.name}>{b.name}</option>
                  ))}
                </select>

                <select
                  onChange={(e) => {
                    if (e.target.value) handleSearch(e.target.value);
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer max-w-[180px]"
                >
                  <option value="">Choose Student...</option>
                  {batchStudents.map(s => (
                    <option key={s.student_id} value={s.student_id}>
                      {s.student_name} ({s.student_id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Filter Tabs */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-2">
                Filter Range:
              </span>
              {[
                { id: 'all', label: 'All Records' },
                { id: 'date', label: 'Specific Date' },
                { id: 'day_of_week', label: 'Day of Week' },
                { id: 'week', label: 'Week #' },
                { id: 'month', label: 'Month' },
                { id: 'year', label: 'Year' },
                { id: 'range', label: 'Date Range' },
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => {
                    setFilterMode(f.id);
                    if (reportData?.student?.student_id) {
                      setTimeout(() => handleSearch(reportData.student.student_id), 50);
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    filterMode === f.id
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Dynamic Filter Controls Input Row */}
            {filterMode !== 'all' && (
              <div className="flex items-center gap-3 pt-2">
                {filterMode === 'date' && (
                  <input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                )}
                {filterMode === 'day_of_week' && (
                  <select
                    value={filterDayOfWeek}
                    onChange={(e) => setFilterDayOfWeek(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="0">Monday</option>
                    <option value="1">Tuesday</option>
                    <option value="2">Wednesday</option>
                    <option value="3">Thursday</option>
                    <option value="4">Friday</option>
                    <option value="5">Saturday</option>
                    <option value="6">Sunday</option>
                  </select>
                )}
                {filterMode === 'month' && (
                  <select
                    value={filterMonth}
                    onChange={(e) => setFilterMonth(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(m => (
                      <option key={m} value={m}>Month {m}</option>
                    ))}
                  </select>
                )}
                {(filterMode === 'week' || filterMode === 'month' || filterMode === 'year') && (
                  <input
                    type="number"
                    placeholder="Year"
                    value={filterYear}
                    onChange={(e) => setFilterYear(e.target.value)}
                    className="w-24 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                )}
                {filterMode === 'range' && (
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={filterStart}
                      onChange={(e) => setFilterStart(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="date"
                      value={filterEnd}
                      onChange={(e) => setFilterEnd(e.target.value)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                )}
                <button
                  onClick={() => handleSearch()}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                >
                  Apply Filter
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-semibold">
              {error}
            </div>
          )}

          {reportData && (
            <div className="space-y-6">
              {/* Visual Profile & Performance Score Card */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                      {reportData.student.student_name}
                    </h3>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-xs font-bold text-slate-600 dark:text-slate-400">
                      ID: {reportData.student.student_id}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-bold border border-indigo-200/60 dark:border-indigo-800/60">
                      {reportData.student.batch_name}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Performance Evaluation across {reportData.total_logs} logged sessions.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {/* Score Box */}
                  <div className="text-right pr-2">
                    <p className="text-[10px] uppercase font-bold text-slate-400">
                      Composite Score
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span 
                        className="px-2.5 py-0.5 rounded-full text-xs font-bold text-white shadow-xs"
                        style={{ backgroundColor: reportData.score.badge_color || '#10B981' }}
                      >
                        {reportData.score.grade}
                      </span>
                      <span className="text-3xl font-black text-slate-900 dark:text-white">
                        {reportData.score.score}%
                      </span>
                    </div>
                  </div>

                  {/* Dynamic Excel Export Button */}
                  <button
                    onClick={handleExport}
                    title="Generate dynamic Excel report with embedded charts and formulas"
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer transition-all"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>{t('dynamic_excel')}</span>
                  </button>

                  {/* PDF Download Button */}
                  <button
                    onClick={handleExportPdf}
                    title="Download official PDF report with logo, transcript styling, and settings branding"
                    className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer transition-all"
                  >
                    <FileText className="w-4 h-4" />
                    <span>{t('download_pdf')}</span>
                  </button>
                </div>
              </div>

              {/* Category KPI Mini-Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {Object.entries(reportData.category_rates || {}).map(([key, data]) => (
                  <div 
                    key={key} 
                    className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
                      {data.label}
                    </p>
                    <div className="flex items-baseline justify-between mt-1.5">
                      <span className="text-xl font-black text-slate-900 dark:text-white">
                        {data.rate}%
                      </span>
                      <span className="text-xs text-slate-500">
                        {data.count} issues
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-2 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600"
                        style={{ width: `${Math.max(5, data.rate)}%` }}
                      ></div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Recent Daily Activity Streak Row */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Recent Daily Activity Streak (Last 20 Sessions)
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Green = Clean day (Full recitation), Amber = Takheer, Red = Absence/Sabaq issue.
                  </p>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto py-2">
                  {reportData.streak?.map((r, i) => {
                    const isAbs = (r.absent || 0) > 0;
                    const isSbq = (r.sabaq || 0) > 0;
                    const isTkh = (r.takheer || 0) > 0;

                    let chipColor = 'bg-emerald-500 text-white';
                    let chipStatus = '✓';
                    if (isAbs) { chipColor = 'bg-rose-500 text-white'; chipStatus = 'ABS'; }
                    else if (isSbq) { chipColor = 'bg-rose-400 text-white'; chipStatus = 'SBQ'; }
                    else if (isTkh) { chipColor = 'bg-amber-400 text-slate-900'; chipStatus = 'TKH'; }

                    const d = new Date(r.log_date);
                    const dayLabel = `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`;

                    return (
                      <div
                        key={i}
                        className={`flex-shrink-0 w-12 h-14 rounded-xl flex flex-col items-center justify-center font-bold text-xs shadow-xs ${chipColor}`}
                        title={`${r.log_date}: Absent: ${r.absent}, Sabaq: ${r.sabaq}, Takheer: ${r.takheer}`}
                      >
                        <span className="text-[11px] leading-tight">{chipStatus}</span>
                        <span className="text-[9px] opacity-85 mt-0.5 font-normal">{dayLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Records Table */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-x-auto">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  Detailed Daily Records ({reportData.records?.length || 0})
                </h4>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                      <th className="pb-3 pl-2">Date</th>
                      <th className="pb-3 text-center">Absent</th>
                      <th className="pb-3 text-center">Takheer</th>
                      <th className="pb-3 text-center">Sabaq</th>
                      <th className="pb-3 text-center">Sabaqi</th>
                      <th className="pb-3 text-center">Manzil</th>
                      <th className="pb-3 text-right pr-2">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {reportData.records?.map((r) => (
                      <tr key={r.log_date} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 pl-2 font-mono font-bold text-slate-800 dark:text-slate-200">
                          {r.log_date}
                        </td>
                        <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                          {r.absent || 0}
                        </td>
                        <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                          {r.takheer || 0}
                        </td>
                        <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                          {r.sabaq || 0}
                        </td>
                        <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                          {r.sabaqi || 0}
                        </td>
                        <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                          {r.manzil || 0}
                        </td>
                        <td className="py-2.5 text-right pr-2">
                          <button
                            onClick={() => handleDeleteRecord(r.log_date)}
                            className="text-red-500 hover:text-red-700 p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                            title="Delete this record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════
          VIEW 2: CATEGORY MULTI-STUDENT COLLECTION (V4.2.4 NEW FEATURE)
      ═══════════════════════════════════════════════════════════════════ */}
      {reportTab === 'category' && (
        <div className="space-y-6">
          {/* Category Collection Controls */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            {/* Category Selector Pills */}
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                1. Select Target Category / Issue to Collect:
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {categories.map((c) => (
                  <button
                    key={c.key}
                    onClick={() => setSelectedCat(c.key)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      selectedCat === c.key
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{c.label}</span>
                    <span className="font-mono opacity-70 text-[10px]">({c.key})</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Timeframe & Duration Quick Selector */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                2. Select Date / Duration:
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { id: 'today', label: 'Today (آج)' },
                  { id: 'yesterday', label: 'Yesterday (کل)' },
                  { id: 'tomorrow', label: 'Tomorrow' },
                  { id: 'date', label: 'Specific Date' },
                  { id: 'week', label: 'This Week' },
                  { id: 'month', label: 'This Month' },
                  { id: 'range', label: 'Custom Duration / Range' },
                  { id: 'all', label: 'All History' },
                ].map((tm) => (
                  <button
                    key={tm.id}
                    onClick={() => setCatFilterMode(tm.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      catFilterMode === tm.id
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tm.label}
                  </button>
                ))}
              </div>

              {/* Dynamic Inputs for Duration */}
              {catFilterMode === 'date' && (
                <div className="flex items-center gap-3 pt-3">
                  <span className="text-xs text-slate-400 font-semibold">Select Date:</span>
                  <input
                    type="date"
                    value={catDate}
                    onChange={(e) => setCatDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    onClick={handleCollectCategory}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              )}

              {catFilterMode === 'range' && (
                <div className="flex flex-wrap items-center gap-2 pt-3">
                  <span className="text-xs text-slate-400 font-semibold">From:</span>
                  <input
                    type="date"
                    value={catStartDate}
                    onChange={(e) => setCatStartDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                  <span className="text-xs text-slate-400 font-semibold">To:</span>
                  <input
                    type="date"
                    value={catEndDate}
                    onChange={(e) => setCatEndDate(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    onClick={handleCollectCategory}
                    className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Apply Duration
                  </button>
                </div>
              )}

              {catFilterMode === 'month' && (
                <div className="flex items-center gap-3 pt-3">
                  <select
                    value={catMonth}
                    onChange={(e) => setCatMonth(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  >
                    {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map(m => (
                      <option key={m} value={m}>Month {m}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={catYear}
                    onChange={(e) => setCatYear(e.target.value)}
                    className="w-24 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    onClick={handleCollectCategory}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Apply Month
                  </button>
                </div>
              )}
            </div>

            {/* Batch Filter & Fetch Action */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  3. Batch Filter:
                </span>
                <select
                  value={catBatch}
                  onChange={(e) => setCatBatch(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                >
                  <option value="all">All Batches</option>
                  <option value="unassigned">Unassigned Only</option>
                  {batches.map(b => (
                    <option key={b.name} value={b.name}>{b.name}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleCollectCategory}
                disabled={catLoading}
                className="w-full sm:w-auto px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all disabled:opacity-50"
              >
                <Filter className="w-4 h-4" />
                <span>{catLoading ? 'Collecting...' : 'Refresh Collected Students'}</span>
              </button>
            </div>
          </div>

          {catError && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-semibold">
              {catError}
            </div>
          )}

          {copiedNotification && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-fade-in shadow-xs">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>{copiedNotification}</span>
            </div>
          )}

          {/* Results Area */}
          {catResults && (
            <div className="space-y-6">
              {/* Summary & Quick ID Copy Bar */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 font-bold text-xs border border-rose-200/60 dark:border-rose-900/60">
                        {catResults.category_label}
                      </span>
                      <h3 className="text-xl font-black text-slate-900 dark:text-white">
                        {catResults.total_students} Students Collected
                      </h3>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Timeframe: <span className="font-semibold text-slate-700 dark:text-slate-300">{catResults.timeframe_label}</span> • Total Issues Recorded: <span className="font-semibold text-slate-700 dark:text-slate-300">{catResults.total_occurrences}</span>
                    </p>
                  </div>

                  {/* Export Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={handleCategoryExportExcel}
                      disabled={catResults.total_students === 0}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer transition-all"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>Export Excel (.xlsx)</span>
                    </button>

                    <button
                      onClick={handleCategoryExportPdf}
                      disabled={catResults.total_students === 0}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer transition-all"
                    >
                      <FileText className="w-4 h-4" />
                      <span>{t('download_pdf')}</span>
                    </button>
                  </div>
                </div>

                {/* Quick Copy IDs Widget */}
                {catResults.total_students > 0 && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Copy className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Student ID Numbers ({catResults.ids_list?.length}):
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCopyIds('comma')}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-all"
                          title="Copy all IDs separated by commas"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy All IDs (Comma)</span>
                        </button>

                        <button
                          onClick={() => handleCopyIds('newline')}
                          className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
                          title="Copy all IDs line by line"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy List</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono text-xs text-indigo-600 dark:text-indigo-400 break-all select-all">
                      {catResults.ids_comma}
                    </div>
                  </div>
                )}
              </div>

              {/* Roster Table */}
              <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-x-auto">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  Flagged Students Roster ({catResults.students?.length || 0})
                </h4>

                {catResults.students?.length === 0 ? (
                  <div className="p-8 text-center space-y-2">
                    <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      No Students Flagged for "{catResults.category_label}"
                    </p>
                    <p className="text-xs text-slate-400">
                      All students are clean and accounted for in the selected timeframe ({catResults.timeframe_label}).
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                        <th className="pb-3 pl-2 w-12 text-center">#</th>
                        <th className="pb-3">Student ID</th>
                        <th className="pb-3">Student Name</th>
                        <th className="pb-3">Batch / Class</th>
                        <th className="pb-3 text-center">Issue Count</th>
                        <th className="pb-3">Dates Recorded</th>
                        <th className="pb-3 text-right pr-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {catResults.students?.map((s, idx) => (
                        <tr key={s.student_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-2.5 pl-2 text-center font-bold text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {s.student_id}
                              </span>
                              <button
                                onClick={() => handleCopySingleId(s.student_id)}
                                title={`Copy ID ${s.student_id}`}
                                className="p-1 rounded text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 cursor-pointer transition-colors"
                              >
                                {copiedSid === s.student_id ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 font-bold text-slate-800 dark:text-slate-200">
                            {s.student_name}
                          </td>
                          <td className="py-2.5">
                            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                              {s.batch_name || 'Unassigned'}
                            </span>
                          </td>
                          <td className="py-2.5 text-center font-extrabold text-rose-600 dark:text-rose-400">
                            {s.category_count}
                          </td>
                          <td className="py-2.5 text-slate-500 font-mono text-[11px]">
                            {s.dates_list && s.dates_list.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {s.dates_list.map((d) => (
                                  <span key={d} className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                                    {d}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              s.flagged_dates || '—'
                            )}
                          </td>
                          <td className="py-2.5 text-right pr-2">
                            <button
                              onClick={() => handleSwitchToStudent(s.student_id)}
                              className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 text-[11px] font-bold cursor-pointer transition-colors"
                            >
                              View Report
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}