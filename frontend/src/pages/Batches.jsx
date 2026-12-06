import React, { useEffect, useState } from 'react';
import { 
  Users2, 
  BarChart3, 
  Plus, 
  Edit3, 
  Trash2, 
  FileSpreadsheet, 
  UserCheck, 
  UserX, 
  Search, 
  Trophy, 
  Award, 
  CheckCircle2, 
  AlertCircle,
  ArrowUp,
  ArrowDown,
  GripVertical,
  RotateCcw,
  Copy,
  Check,
  Table,
  Upload,
  Filter
} from 'lucide-react';
import { 
  getBatches, 
  addBatch, 
  updateBatch, 
  deleteBatch, 
  getBatchStudents, 
  reorderBatchStudents,
  resetBatchOrder,
  getBatchExcelMatrix,
  copyToClipboard,
  assignBatch, 
  unassignBatch, 
  exportBatchRoster,
  getBatchAnalytics,
  exportBatchAnalytics
} from '../api';
import BulkStudentImportModal from '../components/BulkStudentImportModal';
import { useI18n } from '../i18n';

export default function Batches() {
  const { t } = useI18n();
  const [subTab, setSubTab] = useState('roster'); // 'roster' | 'excel_copy' | 'analytics'
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [batchStudents, setBatchStudents] = useState([]);
  const [searchStudent, setSearchStudent] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [dragIndex, setDragIndex] = useState(null);
  const [orderNotice, setOrderNotice] = useState('');
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);

  // Batch Roster Filtration State (V4.3)
  const [rosterFilterMode, setRosterFilterMode] = useState('all');
  const [rosterDate, setRosterDate] = useState(new Date().toISOString().split('T')[0]);
  const [rosterStartDate, setRosterStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [rosterEndDate, setRosterEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [rosterMonth, setRosterMonth] = useState(new Date().toISOString().slice(0, 7));
  const [rosterYear, setRosterYear] = useState(String(new Date().getFullYear()));
  const [rosterCategory, setRosterCategory] = useState('all');
  const [rosterTfLabel, setRosterTfLabel] = useState('');
  const [rosterCategories, setRosterCategories] = useState([]);
  const [rosterCopyFeedback, setRosterCopyFeedback] = useState('');

  // Excel Copy Matrix State (V4.2.4 / V4.3)
  const [copyBatch, setCopyBatch] = useState('');
  const [copyFilterMode, setCopyFilterMode] = useState('today');
  const [copyDate, setCopyDate] = useState(new Date().toISOString().split('T')[0]);
  const [copyStartDate, setCopyStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [copyEndDate, setCopyEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [copyWeek, setCopyWeek] = useState('1');
  const [copyMonth, setCopyMonth] = useState(new Date().toISOString().slice(0, 7));
  const [copyYear, setCopyYear] = useState(String(new Date().getFullYear()));
  const [matrixData, setMatrixData] = useState(null);
  const [matrixLoading, setMatrixLoading] = useState(false);
  const [selectedCats, setSelectedCats] = useState(null);
  const [includeId, setIncludeId] = useState(true);
  const [includeName, setIncludeName] = useState(true);
  const [includeHeaders, setIncludeHeaders] = useState(true);
  const [blankZero, setBlankZero] = useState(false);
  const [matrixLayout, setMatrixLayout] = useState('students_rows'); // 'students_rows' | 'cats_rows'
  const [copyFeedback, setCopyFeedback] = useState('');
  
  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [newBatchName, setNewBatchName] = useState('');
  const [newBatchDesc, setNewBatchDesc] = useState('');
  const [editBatchName, setEditBatchName] = useState('');
  const [editBatchDesc, setEditBatchDesc] = useState('');

  // Analytics State (V4.3 with custom date/range)
  const [timeframe, setTimeframe] = useState('month');
  const [analyticsDate, setAnalyticsDate] = useState(new Date().toISOString().split('T')[0]);
  const [analyticsStartDate, setAnalyticsStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [analyticsEndDate, setAnalyticsEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [analyticsMonth, setAnalyticsMonth] = useState(new Date().toISOString().slice(0, 7));
  const [analyticsYear, setAnalyticsYear] = useState(String(new Date().getFullYear()));
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsCopyMsg, setAnalyticsCopyMsg] = useState('');

  useEffect(() => {
    loadBatches();
  }, []);

  useEffect(() => {
    if (selectedBatch) {
      loadBatchStudents(selectedBatch);
    }
  }, [selectedBatch, searchStudent, rosterFilterMode, rosterDate, rosterStartDate, rosterEndDate, rosterMonth, rosterYear, rosterCategory]);

  useEffect(() => {
    if (subTab === 'analytics') {
      loadAnalytics(timeframe);
    }
  }, [subTab, timeframe, analyticsDate, analyticsStartDate, analyticsEndDate, analyticsMonth, analyticsYear]);

  useEffect(() => {
    if (selectedBatch && !copyBatch) {
      setCopyBatch(selectedBatch);
    }
  }, [selectedBatch]);

  useEffect(() => {
    if (subTab === 'excel_copy' && (copyBatch || selectedBatch)) {
      loadExcelMatrix(copyBatch || selectedBatch);
    }
  }, [subTab, copyBatch, copyFilterMode, copyDate, copyStartDate, copyEndDate, copyWeek, copyMonth, copyYear]);

  const getRosterFilterParams = () => {
    const p = { filter_mode: rosterFilterMode, category: rosterCategory === 'all' ? '' : rosterCategory };
    if (rosterFilterMode === 'date') p.date = rosterDate;
    if (rosterFilterMode === 'range') { p.start_date = rosterStartDate; p.end_date = rosterEndDate; }
    if (rosterFilterMode === 'month') p.month = rosterMonth;
    if (rosterFilterMode === 'year') p.year = rosterYear;
    return p;
  };

  const getAnalyticsFilterParams = () => {
    const p = {};
    if (timeframe === 'date') p.date = analyticsDate;
    if (timeframe === 'range') { p.start_date = analyticsStartDate; p.end_date = analyticsEndDate; }
    if (timeframe === 'month') p.month = analyticsMonth;
    if (timeframe === 'year') p.year = analyticsYear;
    return p;
  };

  const loadBatches = async () => {
    try {
      const res = await getBatches();
      setBatches(res.batches || []);
      if (res.batches?.length > 0 && !selectedBatch) {
        setSelectedBatch(res.batches[0].name);
      }
      if (res.batches?.length > 0 && !copyBatch) {
        setCopyBatch(res.batches[0].name);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadBatchStudents = async (bName) => {
    try {
      const res = await getBatchStudents(bName, searchStudent, getRosterFilterParams());
      setBatchStudents(res.students || []);
      setRosterTfLabel(res.timeframe_label || '');
      if (res.categories) setRosterCategories(res.categories);
      setSelectedStudentIds([]);
    } catch (err) {
      console.error(err);
    }
  };

  const loadAnalytics = async (tf) => {
    try {
      setAnalyticsLoading(true);
      const res = await getBatchAnalytics(tf, getAnalyticsFilterParams());
      setAnalyticsData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const handleCopyFilteredRoster = async (valuesOnly = false) => {
    if (!batchStudents.length) return;
    const cats = rosterCategories.length > 0
      ? rosterCategories
      : [
          { key: 'absent', label: 'Absent' },
          { key: 'takheer', label: 'Takheer' },
          { key: 'sabaq', label: 'Sabaq' },
          { key: 'sabaqi', label: 'Sabaqi' },
          { key: 'manzil', label: 'Manzil' },
        ];
    const rows = [];
    if (!valuesOnly) {
      rows.push(['Student ID', 'Student Name', ...cats.map(c => c.label)].join('\t'));
    }
    batchStudents.forEach(s => {
      const vals = cats.map(c => String(s[c.key] || 0));
      rows.push(valuesOnly ? vals.join('\t') : [s.student_id, s.student_name, ...vals].join('\t'));
    });
    const ok = await copyToClipboard(rows.join('\n'));
    if (ok) {
      setRosterCopyFeedback(`Copied ${batchStudents.length} rows for Excel!`);
      setTimeout(() => setRosterCopyFeedback(''), 3000);
    }
  };

  const handleCopyAnalyticsExcel = async () => {
    const stats = analyticsData?.stats || [];
    if (!stats.length) return;
    const catKeys = analyticsData?.cat_keys || [];
    const catLabels = analyticsData?.cat_labels || {};
    const rows = [
      ['Rank', 'Batch', 'Enrolled', 'Logs', 'Score %', 'Grade', 'Attendance %', ...catKeys.map(k => catLabels[k] || k)].join('\t')
    ];
    stats.forEach(b => {
      rows.push([
        b.rank, b.batch_name, b.enrolled_students, b.total_logs, b.score, b.grade, b.attendance_rate,
        ...catKeys.map(k => String(b[k] || 0))
      ].join('\t'));
    });
    const ok = await copyToClipboard(rows.join('\n'));
    if (ok) {
      setAnalyticsCopyMsg('Copied comparison table for Excel!');
      setTimeout(() => setAnalyticsCopyMsg(''), 3000);
    }
  };

  const handleCreateBatch = async (e) => {
    e.preventDefault();
    if (!newBatchName.trim()) return;
    try {
      await addBatch({ name: newBatchName.trim(), description: newBatchDesc.trim() });
      setNewBatchName('');
      setNewBatchDesc('');
      setShowAddModal(false);
      await loadBatches();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUpdateBatch = async (e) => {
    e.preventDefault();
    if (!editBatchName.trim()) return;
    try {
      await updateBatch(selectedBatch, { name: editBatchName.trim(), description: editBatchDesc.trim() });
      setSelectedBatch(editBatchName.trim());
      setShowEditModal(false);
      await loadBatches();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteBatch = async (bName) => {
    if (!confirm(`Are you sure you want to delete batch "${bName}"? Enrolled students will be unassigned without deleting records.`)) return;
    try {
      await deleteBatch(bName);
      setSelectedBatch(null);
      await loadBatches();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleUnassignSelected = async () => {
    if (selectedStudentIds.length === 0) return;
    try {
      await unassignBatch(selectedStudentIds);
      loadBatchStudents(selectedBatch);
      loadBatches();
    } catch (err) {
      alert(err.message);
    }
  };

  const toggleStudentSelect = (id) => {
    setSelectedStudentIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAllStudents = () => {
    if (selectedStudentIds.length === batchStudents.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(batchStudents.map(s => s.student_id));
    }
  };

  // ── Custom Batch Reordering (V4.2.4) ──
  const persistNewOrder = async (newList) => {
    setBatchStudents(newList);
    try {
      await reorderBatchStudents(selectedBatch, newList.map(s => s.student_id));
      setOrderNotice('Custom order saved');
      setTimeout(() => setOrderNotice(''), 2500);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleMoveStudent = (index, direction) => {
    if (searchStudent.trim()) return;
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= batchStudents.length) return;
    const copy = [...batchStudents];
    const [item] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, item);
    persistNewOrder(copy);
  };

  const handleRowDrop = (targetIdx) => {
    if (searchStudent.trim()) return;
    if (dragIndex === null || dragIndex === targetIdx) {
      setDragIndex(null);
      return;
    }
    const copy = [...batchStudents];
    const [moved] = copy.splice(dragIndex, 1);
    copy.splice(targetIdx, 0, moved);
    setDragIndex(null);
    persistNewOrder(copy);
  };

  const handleResetBatchOrder = async () => {
    if (!selectedBatch) return;
    try {
      const res = await resetBatchOrder(selectedBatch);
      setBatchStudents(res.students || []);
      setOrderNotice('Reset to default order');
      setTimeout(() => setOrderNotice(''), 2500);
    } catch (err) {
      alert(err.message);
    }
  };

  // ── Batch Excel Copy Matrix Actions (V4.2.4) ──
  const loadExcelMatrix = async (targetB) => {
    if (!targetB) return;
    try {
      setMatrixLoading(true);
      const params = {};
      if (copyFilterMode === 'date') params.date = copyDate;
      if (copyFilterMode === 'range') {
        params.start_date = copyStartDate;
        params.end_date = copyEndDate;
      }
      if (copyFilterMode === 'week') {
        params.week = copyWeek;
        params.year = copyYear;
      }
      if (copyFilterMode === 'month') {
        params.month = copyMonth;
        params.year = copyYear;
      }
      if (copyFilterMode === 'year') {
        params.year = copyYear;
      }
      const res = await getBatchExcelMatrix(targetB, copyFilterMode, params);
      setMatrixData(res);
      if (!selectedCats && res.categories) {
        setSelectedCats(res.categories.map(c => c.key));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setMatrixLoading(false);
    }
  };

  const activeMatrixCategories = (matrixData?.categories || []).filter(
    c => !selectedCats || selectedCats.includes(c.key)
  );

  const toggleMatrixCategory = (key) => {
    const allKeys = (matrixData?.categories || []).map(c => c.key);
    const cur = selectedCats || allKeys;
    if (cur.includes(key)) {
      if (cur.length === 1) return; // Keep at least 1 selected
      setSelectedCats(cur.filter(k => k !== key));
    } else {
      setSelectedCats([...cur, key]);
    }
  };

  const handleCopyExcelMatrix = async (valuesOnly = false) => {
    if (!matrixData?.students?.length) return;
    const rows = [];
    const showId = !valuesOnly && includeId;
    const showName = !valuesOnly && includeName;
    const showHeaders = !valuesOnly && includeHeaders;

    if (matrixLayout === 'cats_rows') {
      if (showId) {
        const hdr = [...(showHeaders ? ['Student ID'] : []), ...matrixData.students.map(s => s.student_id)];
        rows.push(hdr.join('\t'));
      }
      if (showName) {
        const hdr = [...(showHeaders ? ['Student Name'] : []), ...matrixData.students.map(s => s.student_name)];
        rows.push(hdr.join('\t'));
      }
      activeMatrixCategories.forEach(c => {
        const cells = [];
        if (showHeaders) cells.push(c.label);
        matrixData.students.forEach(stu => {
          const val = stu.counts?.[c.key] || 0;
          cells.push(blankZero && val === 0 ? '' : String(val));
        });
        rows.push(cells.join('\t'));
      });
      const ok = await copyToClipboard(rows.join('\n'));
      if (ok) {
        setCopyFeedback(`Copied ${rows.length} rows × ${matrixData.students.length} students horizontally! Paste directly into Excel (Ctrl+V).`);
        setTimeout(() => setCopyFeedback(''), 3500);
      } else {
        alert('Failed to access clipboard.');
      }
      return;
    }

    if (showHeaders) {
      const hdr = [];
      if (showId) hdr.push('Student ID');
      if (showName) hdr.push('Student Name');
      activeMatrixCategories.forEach(c => hdr.push(c.label));
      rows.push(hdr.join('\t'));
    }

    matrixData.students.forEach(stu => {
      const cells = [];
      if (showId) cells.push(stu.student_id);
      if (showName) cells.push(stu.student_name);
      activeMatrixCategories.forEach(c => {
        const val = stu.counts?.[c.key] || 0;
        cells.push(blankZero && val === 0 ? '' : String(val));
      });
      rows.push(cells.join('\t'));
    });

    const ok = await copyToClipboard(rows.join('\n'));
    if (ok) {
      const colCount = (showId ? 1 : 0) + (showName ? 1 : 0) + activeMatrixCategories.length;
      setCopyFeedback(`Copied ${matrixData.students.length} students × ${colCount} cells! Paste directly into Excel (Ctrl+V).`);
      setTimeout(() => setCopyFeedback(''), 3500);
    } else {
      alert('Failed to access clipboard.');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6">
      {/* Segmented Top Sub-Nav */}
      <div className="p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 inline-flex flex-wrap items-center gap-1 shadow-sm">
        <button
          onClick={() => setSubTab('roster')}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            subTab === 'roster'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Users2 className="w-4 h-4" />
          <span>{t('tab_roster')}</span>
        </button>

        <button
          onClick={() => {
            if (selectedBatch && !copyBatch) setCopyBatch(selectedBatch);
            setSubTab('excel_copy');
          }}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            subTab === 'excel_copy'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Table className="w-4 h-4" />
          <span>{t('tab_excel_copy')}</span>
        </button>

        <button
          onClick={() => setSubTab('analytics')}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            subTab === 'analytics'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>{t('tab_analytics')}</span>
        </button>
      </div>

      {subTab === 'roster' ? (
        /* ── Roster & Enrolment View ── */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Batches List Card */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Study Batches
                </h3>
                <p className="text-xs text-slate-500">
                  {batches.length} registered classes
                </p>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
                title="Create New Batch"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 overflow-y-auto max-h-[550px] pr-1">
              {batches.map((b) => {
                const isSelected = selectedBatch === b.name;
                return (
                  <div
                    key={b.id || b.name}
                    onClick={() => setSelectedBatch(b.name)}
                    className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-100 shadow-sm'
                        : 'border-slate-100 dark:border-slate-800 hover:border-slate-200 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div>
                      <h4 className="text-sm font-bold leading-tight">
                        {b.name}
                      </h4>
                      {b.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate max-w-[170px]">
                          {b.description}
                        </p>
                      )}
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 text-slate-600 dark:text-slate-400">
                      {b.student_count || 0} students
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Enrolled Students Roster Card */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Roster: {selectedBatch || 'Select Batch'}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {batchStudents.length} enrolled students
                </p>
              </div>

              {selectedBatch && (
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={() => setShowBulkImportModal(true)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    title="Bulk Import Students from Excel into this Batch"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Bulk Import</span>
                  </button>

                  <button
                    onClick={() => {
                      setCopyBatch(selectedBatch);
                      setSubTab('excel_copy');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    title="Copy batch categories in Excel cell format"
                  >
                    <Table className="w-3.5 h-3.5" />
                    <span>Copy Excel</span>
                  </button>

                  <button
                    onClick={() => {
                      const cur = batches.find(x => x.name === selectedBatch);
                      setEditBatchName(selectedBatch);
                      setEditBatchDesc(cur?.description || '');
                      setShowEditModal(true);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Batch</span>
                  </button>

                  <button
                    onClick={() => exportBatchRoster(selectedBatch, getRosterFilterParams())}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>{t('export_roster')}</span>
                  </button>

                  <button
                    onClick={() => handleDeleteBatch(selectedBatch)}
                    className="p-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    title="Delete Batch"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Batch Roster Filtration Bar (V4.3: Date Range + Category + Quick Copy Excel) */}
            {selectedBatch && (
              <div className="p-3.5 mb-4 rounded-xl bg-slate-50/90 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase text-slate-500 flex items-center gap-1">
                      <Filter className="w-3.5 h-3.5 text-indigo-500" />
                      <span>{t('filter_roster_label')}:</span>
                    </span>

                    <select
                      value={rosterFilterMode}
                      onChange={(e) => setRosterFilterMode(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                    >
                      <option value="all">{t('tf_all')}</option>
                      <option value="today">{t('tf_today')}</option>
                      <option value="yesterday">{t('tf_yesterday')}</option>
                      <option value="date">{t('tf_date')}</option>
                      <option value="range">{t('tf_range')}</option>
                      <option value="week">{t('tf_week')}</option>
                      <option value="month">{t('tf_month')}</option>
                      <option value="year">{t('tf_year')}</option>
                    </select>

                    {rosterFilterMode === 'date' && (
                      <input
                        type="date"
                        value={rosterDate}
                        onChange={(e) => setRosterDate(e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                    )}
                    {rosterFilterMode === 'range' && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-400">{t('lbl_from')}:</span>
                        <input
                          type="date"
                          value={rosterStartDate}
                          onChange={(e) => setRosterStartDate(e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                        <span className="text-[11px] text-slate-400">{t('lbl_to')}:</span>
                        <input
                          type="date"
                          value={rosterEndDate}
                          onChange={(e) => setRosterEndDate(e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                    )}
                    {rosterFilterMode === 'month' && (
                      <input
                        type="month"
                        value={rosterMonth}
                        onChange={(e) => setRosterMonth(e.target.value)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                    )}
                    {rosterFilterMode === 'year' && (
                      <input
                        type="number"
                        value={rosterYear}
                        onChange={(e) => setRosterYear(e.target.value)}
                        className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      />
                    )}

                    <select
                      value={rosterCategory}
                      onChange={(e) => setRosterCategory(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                    >
                      <option value="all">{t('all_students_opt')}</option>
                      <option value="any_issue">{t('any_issue_opt')}</option>
                      {rosterCategories.map(c => (
                        <option key={c.key} value={c.key}>{c.label}</option>
                      ))}
                    </select>
                  </div>

                  {/* Quick Copy Filtered Batch for Excel */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => handleCopyFilteredRoster(true)}
                      disabled={batchStudents.length === 0}
                      className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      title="Copy filtered category numbers in custom student order for Excel"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{t('copy_excel_values')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyFilteredRoster(false)}
                      disabled={batchStudents.length === 0}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      title="Copy filtered IDs, names and categories for Excel"
                    >
                      <FileSpreadsheet className="w-3 h-3" />
                      <span>{t('copy_excel_full')}</span>
                    </button>
                  </div>
                </div>

                {(rosterTfLabel || rosterCopyFeedback) && (
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-semibold">
                      {rosterTfLabel && `Showing: ${rosterTfLabel}`}
                    </span>
                    {rosterCopyFeedback && (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{rosterCopyFeedback}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Student Search & Action Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search students in this batch..."
                  value={searchStudent}
                  onChange={(e) => setSearchStudent(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {orderNotice && (
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>{orderNotice}</span>
                  </span>
                )}

                {selectedBatch && batchStudents.length > 1 && !searchStudent.trim() && (
                  <button
                    onClick={handleResetBatchOrder}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                    title="Reset students back to default ID sequence"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Order</span>
                  </button>
                )}

                {selectedStudentIds.length > 0 && (
                  <button
                    onClick={handleUnassignSelected}
                    className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>Unassign ({selectedStudentIds.length})</span>
                  </button>
                )}
              </div>
            </div>

            {!searchStudent.trim() && batchStudents.length > 1 && (
              <p className="text-[11px] text-slate-400 mb-3">
                Tip: Drag rows using the grip handle or use the Up/Down arrows to arrange students in your exact custom order (e.g., 1002, 1004, 1001, 1003). Order saves automatically and carries over to Excel Copy & Exports.
              </p>
            )}

            {/* Students Table */}
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                    <th className="pb-2 pl-2 w-8">
                      <input
                        type="checkbox"
                        checked={batchStudents.length > 0 && selectedStudentIds.length === batchStudents.length}
                        onChange={toggleSelectAllStudents}
                        className="rounded cursor-pointer"
                      />
                    </th>
                    <th className="pb-2 w-24">Order</th>
                    <th className="pb-2">Student ID</th>
                    <th className="pb-2">Name</th>
                    <th className="pb-2 text-center">Absent</th>
                    <th className="pb-2 text-center">Takheer</th>
                    <th className="pb-2 text-center">Sabaq</th>
                    <th className="pb-2 text-center">Sabaqi</th>
                    <th className="pb-2 text-center">Manzil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {batchStudents.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400 text-xs">
                        No students enrolled in this batch yet. Assign students from the All Students Directory, Manual Entry, or Bulk Import.
                      </td>
                    </tr>
                  ) : (
                    batchStudents.map((s, idx) => {
                      const isChecked = selectedStudentIds.includes(s.student_id);
                      const canReorder = !searchStudent.trim() && batchStudents.length > 1;
                      return (
                        <tr
                          key={s.student_id}
                          draggable={canReorder}
                          onDragStart={() => setDragIndex(idx)}
                          onDragOver={(e) => {
                            if (canReorder) e.preventDefault();
                          }}
                          onDrop={() => handleRowDrop(idx)}
                          className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors ${
                            isChecked ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                          } ${dragIndex === idx ? 'opacity-50 bg-indigo-50/60 dark:bg-indigo-950/40' : ''}`}
                        >
                          <td className="py-2.5 pl-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleStudentSelect(s.student_id)}
                              className="rounded cursor-pointer"
                            />
                          </td>
                          <td className="py-2.5">
                            <div className="flex items-center gap-1">
                              {canReorder && (
                                <span
                                  className="text-slate-400 hover:text-indigo-500 cursor-grab active:cursor-grabbing"
                                  title="Drag row to reorder"
                                >
                                  <GripVertical className="w-3.5 h-3.5" />
                                </span>
                              )}
                              <span className="font-mono text-[11px] font-bold text-slate-400 w-5 text-center">
                                {idx + 1}
                              </span>
                              {canReorder && (
                                <div className="flex items-center">
                                  <button
                                    type="button"
                                    onClick={() => handleMoveStudent(idx, -1)}
                                    disabled={idx === 0}
                                    className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 disabled:opacity-25 cursor-pointer"
                                    title="Move Up"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveStudent(idx, 1)}
                                    disabled={idx === batchStudents.length - 1}
                                    className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 disabled:opacity-25 cursor-pointer"
                                    title="Move Down"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 font-mono font-semibold text-slate-700 dark:text-slate-300">
                            {s.student_id}
                          </td>
                          <td className="py-2.5 font-bold text-slate-900 dark:text-white">
                            {s.student_name}
                          </td>
                          <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                            {s.absent || 0}
                          </td>
                          <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                            {s.takheer || 0}
                          </td>
                          <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                            {s.sabaq || 0}
                          </td>
                          <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                            {s.sabaqi || 0}
                          </td>
                          <td className="py-2.5 text-center text-slate-600 dark:text-slate-400">
                            {s.manzil || 0}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : subTab === 'excel_copy' ? (
        /* ── Batch Excel Copy Matrix View (V4.2.4) ── */
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {t('copy_matrix_title')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t('copy_matrix_desc')}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => handleCopyExcelMatrix(true)}
                  disabled={!matrixData?.students?.length}
                  className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
                  title="Copies only the category numbers/columns (without ID or Name) so you can paste next to existing names in Excel"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('copy_cat_cells_only')}</span>
                </button>

                <button
                  onClick={() => handleCopyExcelMatrix(false)}
                  disabled={!matrixData?.students?.length}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{t('copy_full_table_excel')}</span>
                </button>
              </div>
            </div>

            {copyFeedback && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{copyFeedback}</span>
              </div>
            )}

            {/* Controls Row: Batch + Timeframe */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Target Batch / Study Class:
                </label>
                <select
                  value={copyBatch}
                  onChange={(e) => setCopyBatch(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                >
                  {batches.map(b => (
                    <option key={b.name} value={b.name}>{b.name} ({b.student_count} students)</option>
                  ))}
                  <option value="all">All Registered Students</option>
                  <option value="unassigned">Unassigned Students</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Date / Timeframe:
                </label>
                <select
                  value={copyFilterMode}
                  onChange={(e) => setCopyFilterMode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="date">Specific Date</option>
                  <option value="range">Custom Date Range</option>
                  <option value="week">This Week</option>
                  <option value="month">Month</option>
                  <option value="year">Year</option>
                  <option value="all">All-Time Totals</option>
                </select>
              </div>

              {/* Conditional Date Inputs */}
              <div className="flex items-end gap-2">
                {copyFilterMode === 'date' && (
                  <div className="w-full">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Select Date:</label>
                    <input
                      type="date"
                      value={copyDate}
                      onChange={(e) => setCopyDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                )}
                {copyFilterMode === 'range' && (
                  <>
                    <div className="flex-1">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">From:</label>
                      <input
                        type="date"
                        value={copyStartDate}
                        onChange={(e) => setCopyStartDate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="flex-1">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">To:</label>
                      <input
                        type="date"
                        value={copyEndDate}
                        onChange={(e) => setCopyEndDate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </>
                )}
                {copyFilterMode === 'month' && (
                  <div className="w-full">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Month:</label>
                    <input
                      type="month"
                      value={copyMonth}
                      onChange={(e) => setCopyMonth(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                )}
                {copyFilterMode === 'year' && (
                  <div className="w-full">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Year:</label>
                    <input
                      type="number"
                      value={copyYear}
                      onChange={(e) => setCopyYear(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Category Selection & Format Toggles */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase text-slate-500 mr-1">Columns to Include:</span>
                {(matrixData?.categories || []).map(c => {
                  const isOn = !selectedCats || selectedCats.includes(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => toggleMatrixCategory(c.key)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                        isOn
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-700 dark:text-slate-300 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={includeId} onChange={(e) => setIncludeId(e.target.checked)} className="rounded cursor-pointer" />
                  <span>Include Student ID</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={includeName} onChange={(e) => setIncludeName(e.target.checked)} className="rounded cursor-pointer" />
                  <span>Include Student Name</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={includeHeaders} onChange={(e) => setIncludeHeaders(e.target.checked)} className="rounded cursor-pointer" />
                  <span>Include Header Row</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={blankZero} onChange={(e) => setBlankZero(e.target.checked)} className="rounded cursor-pointer" />
                  <span>Leave cell blank when 0</span>
                </label>

                <div className="flex items-center gap-1 ml-auto bg-white dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setMatrixLayout('students_rows')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      matrixLayout === 'students_rows' ? 'bg-indigo-600 text-white' : 'text-slate-500'
                    }`}
                  >
                    Rows = Students
                  </button>
                  <button
                    type="button"
                    onClick={() => setMatrixLayout('cats_rows')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      matrixLayout === 'cats_rows' ? 'bg-indigo-600 text-white' : 'text-slate-500'
                    }`}
                  >
                    Rows = Categories
                  </button>
                </div>
              </div>
            </div>

            {/* Live Excel Cell Preview */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Live Excel Grid Preview — {matrixData?.timeframe_label || ''}
                </span>
                <span className="text-slate-500 font-semibold">
                  {matrixData?.students?.length || 0} students
                </span>
              </div>
              <div className="overflow-x-auto max-h-[460px]">
                {matrixLoading ? (
                  <div className="py-12 text-center text-xs text-slate-400">Loading batch matrix...</div>
                ) : !matrixData?.students?.length ? (
                  <div className="py-12 text-center text-xs text-slate-400">No students found in this batch.</div>
                ) : matrixLayout === 'cats_rows' ? (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      {includeId && (
                        <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-mono font-bold">
                          {includeHeaders && <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-800">Student ID</th>}
                          {matrixData.students.map(stu => (
                            <th key={stu.student_id} className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 text-center">
                              {stu.student_id}
                            </th>
                          ))}
                        </tr>
                      )}
                      {includeName && (
                        <tr className="bg-slate-50/60 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-white font-bold">
                          {includeHeaders && <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-800">Student Name</th>}
                          {matrixData.students.map(stu => (
                            <th key={stu.student_id} className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">
                              {stu.student_name}
                            </th>
                          ))}
                        </tr>
                      )}
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {activeMatrixCategories.map(c => (
                        <tr key={c.key} className="hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20">
                          {includeHeaders && (
                            <td className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {c.label}
                            </td>
                          )}
                          {matrixData.students.map(stu => {
                            const val = stu.counts?.[c.key] || 0;
                            const disp = blankZero && val === 0 ? '' : val;
                            return (
                              <td
                                key={stu.student_id}
                                className={`py-2 px-3 border-r border-slate-200 dark:border-slate-800 text-center font-mono ${
                                  val > 0 ? 'font-bold text-red-600 dark:text-red-400 bg-red-50/30 dark:bg-red-950/20' : 'text-slate-500'
                                }`}
                              >
                                {disp}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-bold">
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 w-10 text-center">#</th>
                        {includeId && <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-800">Student ID</th>}
                        {includeName && <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-800">Student Name</th>}
                        {activeMatrixCategories.map(c => (
                          <th key={c.key} className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 text-center">
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {matrixData.students.map((stu, i) => (
                        <tr key={stu.student_id} className="hover:bg-indigo-50/30 dark:hover:bg-indigo-950/20">
                          <td className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 text-center font-mono text-slate-400">
                            {i + 1}
                          </td>
                          {includeId && (
                            <td className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200">
                              {stu.student_id}
                            </td>
                          )}
                          {includeName && (
                            <td className="py-2 px-3 border-r border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-white">
                              {stu.student_name}
                            </td>
                          )}
                          {activeMatrixCategories.map(c => {
                            const val = stu.counts?.[c.key] || 0;
                            const disp = blankZero && val === 0 ? '' : val;
                            return (
                              <td
                                key={c.key}
                                className={`py-2 px-3 border-r border-slate-200 dark:border-slate-800 text-center font-mono ${
                                  val > 0 ? 'font-bold text-red-600 dark:text-red-400 bg-red-50/30 dark:bg-red-950/20' : 'text-slate-500'
                                }`}
                              >
                                {disp}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ── Progress & Comparative Analytics View (V4.3) ── */
        <div className="space-y-6">
          {/* Timeframe Filter Bar & Excel Export */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-2">
                  Timeframe:
                </span>
                {[
                  { id: 'today', label: t('tf_today') },
                  { id: 'yesterday', label: t('tf_yesterday') },
                  { id: 'date', label: t('tf_date') },
                  { id: 'range', label: t('tf_range') },
                  { id: 'week', label: t('tf_week') },
                  { id: 'month', label: t('tf_month') },
                  { id: 'year', label: t('tf_year') },
                  { id: 'all', label: t('tf_all') },
                ].map((tf) => (
                  <button
                    key={tf.id}
                    onClick={() => setTimeframe(tf.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      timeframe === tf.id
                        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={handleCopyAnalyticsExcel}
                  className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('copy_comparison')}</span>
                </button>

                <button
                  onClick={() => exportBatchAnalytics(timeframe, getAnalyticsFilterParams())}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>{t('export_comparison')}</span>
                </button>
              </div>
            </div>

            {(timeframe === 'date' || timeframe === 'range' || timeframe === 'month' || timeframe === 'year' || analyticsCopyMsg) && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-3">
                  {timeframe === 'date' && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">{t('lbl_date')}:</span>
                      <input
                        type="date"
                        value={analyticsDate}
                        onChange={(e) => setAnalyticsDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                  {timeframe === 'range' && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">{t('lbl_from')}:</span>
                      <input
                        type="date"
                        value={analyticsStartDate}
                        onChange={(e) => setAnalyticsStartDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                      <span className="text-xs font-semibold text-slate-500">{t('lbl_to')}:</span>
                      <input
                        type="date"
                        value={analyticsEndDate}
                        onChange={(e) => setAnalyticsEndDate(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                  {timeframe === 'month' && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">{t('tf_month')}:</span>
                      <input
                        type="month"
                        value={analyticsMonth}
                        onChange={(e) => setAnalyticsMonth(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                  {timeframe === 'year' && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-500">{t('tf_year')}:</span>
                      <input
                        type="number"
                        value={analyticsYear}
                        onChange={(e) => setAnalyticsYear(e.target.value)}
                        className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>

                {analyticsCopyMsg && (
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{analyticsCopyMsg}</span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Total Batches</p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {analyticsData?.summary?.total_batches || 0}
              </h3>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Enrolled Students</p>
              <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                {analyticsData?.summary?.total_enrolled || 0}
              </h3>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Recorded Sessions</p>
              <h3 className="text-2xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
                {analyticsData?.summary?.total_logs || 0}
              </h3>
            </div>
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Average Score</p>
              <h3 className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                {analyticsData?.summary?.avg_score || 0}%
              </h3>
            </div>
          </div>

          {/* Visual Leaderboard Bar Chart */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <span>Batch Performance Leaderboard</span>
              </h3>
              <p className="text-xs text-slate-500">
                Composite score metric factoring attendance (35%), sabaq (25%), sabaqi (20%), manzil (15%), and punctuality (5%).
              </p>
            </div>

            {(!analyticsData?.stats || analyticsData.stats.length === 0) ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                No performance data recorded for this timeframe.
              </div>
            ) : (
              <div className="space-y-4">
                {analyticsData.stats.map((b, idx) => {
                  const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                  return (
                    <div key={b.batch_name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-black w-6 text-center">{medal}</span>
                          <span className="text-slate-900 dark:text-white">{b.batch_name}</span>
                          <span className="text-slate-400 font-normal">({b.enrolled_students || 0} students)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span 
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-xs"
                            style={{ backgroundColor: b.badge_color || '#4776D8' }}
                          >
                            {b.grade}
                          </span>
                          <span className="text-slate-900 dark:text-white font-black text-sm">
                            {b.score}%
                          </span>
                        </div>
                      </div>

                      {/* Progress Track */}
                      <div className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(5, b.score)}%`,
                            backgroundColor: b.badge_color || '#4776D8'
                          }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Comparative Data Table */}
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-x-auto">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">
              Comparative Metrics Summary
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                  <th className="pb-3 pl-2">Rank</th>
                  <th className="pb-3">Batch Name</th>
                  <th className="pb-3 text-center">Students</th>
                  <th className="pb-3 text-center">Logs</th>
                  <th className="pb-3 text-center">Attendance %</th>
                  <th className="pb-3 text-center">Sabaq %</th>
                  <th className="pb-3 text-center">Score %</th>
                  <th className="pb-3 text-center">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {analyticsData?.stats?.map((b) => (
                  <tr key={b.batch_name} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 pl-2 font-black text-slate-500">
                      #{b.rank}
                    </td>
                    <td className="py-3 font-bold text-slate-900 dark:text-white">
                      {b.batch_name}
                    </td>
                    <td className="py-3 text-center text-slate-600 dark:text-slate-400">
                      {b.enrolled_students}
                    </td>
                    <td className="py-3 text-center font-bold text-indigo-600 dark:text-indigo-400">
                      {b.total_logs}
                    </td>
                    <td className="py-3 text-center font-bold text-emerald-600 dark:text-emerald-400">
                      {b.attendance_rate}%
                    </td>
                    <td className="py-3 text-center font-bold text-blue-600 dark:text-blue-400">
                      {b.sabaq_rate}%
                    </td>
                    <td className="py-3 text-center font-black text-slate-900 dark:text-white">
                      {b.score}%
                    </td>
                    <td className="py-3 text-center">
                      <span 
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-xs"
                        style={{ backgroundColor: b.badge_color || '#4776D8' }}
                      >
                        {b.grade}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Batch Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
              Create New Batch / Study Class
            </h3>
            <form onSubmit={handleCreateBatch} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Batch Name:
                </label>
                <input
                  type="text"
                  placeholder="e.g. Morning Hifz, Evening Nazra"
                  value={newBatchName}
                  onChange={(e) => setNewBatchName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Timing:
                </label>
                <input
                  type="text"
                  placeholder="e.g. 7:00 AM - 10:00 AM, Room 3"
                  value={newBatchDesc}
                  onChange={(e) => setNewBatchDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  Save Batch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Batch Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
              Edit Batch / Study Class
            </h3>
            <form onSubmit={handleUpdateBatch} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Batch Name:
                </label>
                <input
                  type="text"
                  value={editBatchName}
                  onChange={(e) => setEditBatchName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Timing:
                </label>
                <input
                  type="text"
                  value={editBatchDesc}
                  onChange={(e) => setEditBatchDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  Update Batch
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Bulk Student Import Modal (V4.2.4) */}
      <BulkStudentImportModal
        isOpen={showBulkImportModal}
        onClose={() => setShowBulkImportModal(false)}
        batches={batches}
        defaultBatchProp={selectedBatch || ''}
        onImported={() => {
          loadBatches();
          if (selectedBatch) loadBatchStudents(selectedBatch);
        }}
      />
    </div>
  );
}
