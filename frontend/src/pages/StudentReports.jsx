import React, { useState, useEffect } from 'react';
import { 
  Search, 
  FileSpreadsheet, 
  Trash2, 
  Calendar, 
  Award, 
  CheckCircle, 
  AlertTriangle, 
  XCircle, 
  Layers,
  ChevronDown
} from 'lucide-react';
import { 
  getBatches, 
  getBatchStudents, 
  getStudentReport, 
  exportStudentReport, 
  deleteStudentLog 
} from '../api';

export default function StudentReports() {
  const [sidInput, setSidInput] = useState('');
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState('All Batches');
  const [batchStudents, setBatchStudents] = useState([]);

  // Filter mode
  const [filterMode, setFilterMode] = useState('all'); // 'all'|'date'|'day_of_week'|'week'|'month'|'year'|'range'
  const [filterDate, setFilterDate] = useState('');
  const [filterDayOfWeek, setFilterDayOfWeek] = useState('5'); // Friday default
  const [filterWeek, setFilterWeek] = useState('1');
  const [filterMonth, setFilterMonth] = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [filterYear, setFilterYear] = useState(String(new Date().getFullYear()));
  const [filterStart, setFilterStart] = useState('');
  const [filterEnd, setFilterEnd] = useState('');

  // Report state
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadBatches();
  }, []);

  useEffect(() => {
    if (selectedBatch) {
      loadBatchStudents(selectedBatch);
    }
  }, [selectedBatch]);

  const loadBatches = async () => {
    try {
      const res = await getBatches();
      setBatches(res.batches || []);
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

  const handleDeleteRecord = async (logDate) => {
    if (!confirm(`Delete record for date ${logDate}?`)) return;
    try {
      await deleteStudentLog(reportData.student.student_id, logDate);
      handleSearch(reportData.student.student_id);
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6">
      {/* Search & Filter Toolbar */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
        {/* Row 1: Direct ID or Picker */}
        <div className="flex flex-col md:flex-row items-center gap-3">
          <div className="flex items-center gap-2 flex-1 w-full">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="Enter Student ID (e.g. 101, ST-2)..."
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

            <div className="flex items-center gap-4">
              {/* Score Box */}
              <div className="text-right">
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

              <button
                onClick={handleExport}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export Report (.xlsx)</span>
              </button>
            </div>
          </div>

          {/* 5 Category KPI Mini-Cards */}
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
  );
}
