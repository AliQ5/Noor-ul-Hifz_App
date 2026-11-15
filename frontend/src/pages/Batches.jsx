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
  AlertCircle 
} from 'lucide-react';
import { 
  getBatches, 
  addBatch, 
  updateBatch, 
  deleteBatch, 
  getBatchStudents, 
  assignBatch, 
  unassignBatch, 
  exportBatchRoster,
  getBatchAnalytics,
  exportBatchAnalytics
} from '../api';

export default function Batches() {
  const [subTab, setSubTab] = useState('roster'); // 'roster' | 'analytics'
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [batchStudents, setBatchStudents] = useState([]);
  const [searchStudent, setSearchStudent] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  
  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [newBatchName, setNewBatchName] = useState('');
  const [newBatchDesc, setNewBatchDesc] = useState('');
  const [editBatchName, setEditBatchName] = useState('');
  const [editBatchDesc, setEditBatchDesc] = useState('');

  // Analytics State
  const [timeframe, setTimeframe] = useState('month');
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  useEffect(() => {
    loadBatches();
  }, []);

  useEffect(() => {
    if (selectedBatch) {
      loadBatchStudents(selectedBatch);
    }
  }, [selectedBatch, searchStudent]);

  useEffect(() => {
    if (subTab === 'analytics') {
      loadAnalytics(timeframe);
    }
  }, [subTab, timeframe]);

  const loadBatches = async () => {
    try {
      const res = await getBatches();
      setBatches(res.batches || []);
      if (res.batches?.length > 0 && !selectedBatch) {
        setSelectedBatch(res.batches[0].name);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadBatchStudents = async (bName) => {
    try {
      const res = await getBatchStudents(bName, searchStudent);
      setBatchStudents(res.students || []);
      setSelectedStudentIds([]);
    } catch (err) {
      console.error(err);
    }
  };

  const loadAnalytics = async (tf) => {
    try {
      setAnalyticsLoading(true);
      const res = await getBatchAnalytics(tf);
      setAnalyticsData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setAnalyticsLoading(false);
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

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6">
      {/* Segmented Top Sub-Nav */}
      <div className="p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 inline-flex items-center gap-1 shadow-sm">
        <button
          onClick={() => setSubTab('roster')}
          className={`px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            subTab === 'roster'
              ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Users2 className="w-4 h-4" />
          <span>Class Rosters & Enrolment</span>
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
          <span>Progress & Comparative Analytics (V4.2.2)</span>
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
                    onClick={() => exportBatchRoster(selectedBatch)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Export Roster</span>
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

            {/* Student Search & Action Toolbar */}
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search students in this batch..."
                  value={searchStudent}
                  onChange={(e) => setSearchStudent(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-indigo-600"
                />
              </div>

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
                      <td colSpan={8} className="py-12 text-center text-slate-400 text-xs">
                        No students enrolled in this batch yet. Assign students from the All Students Directory or Manual Entry.
                      </td>
                    </tr>
                  ) : (
                    batchStudents.map((s) => {
                      const isChecked = selectedStudentIds.includes(s.student_id);
                      return (
                        <tr
                          key={s.student_id}
                          className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors ${
                            isChecked ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                          }`}
                        >
                          <td className="py-2.5 pl-2">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleStudentSelect(s.student_id)}
                              className="rounded cursor-pointer"
                            />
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
      ) : (
        /* ── Progress & Comparative Analytics View (V4.2.2) ── */
        <div className="space-y-6">
          {/* Timeframe Filter Bar & Excel Export */}
          <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-2">
                Timeframe:
              </span>
              {[
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'year', label: 'This Year' },
                { id: 'all', label: 'All-Time' },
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

            <button
              onClick={() => exportBatchAnalytics(timeframe)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export Comparison Report (.xlsx)</span>
            </button>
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
    </div>
  );
}
