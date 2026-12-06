import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  FileSpreadsheet, 
  UserCheck, 
  Trash2, 
  Filter,
  Upload
} from 'lucide-react';
import { 
  getStudentsDirectory, 
  getBatches, 
  assignBatch, 
  deleteStudent, 
  exportAllStudents 
} from '../api';
import BulkStudentImportModal from '../components/BulkStudentImportModal';
import { useI18n } from '../i18n';

export default function AllStudents({ setActiveTab }) {
  const { t } = useI18n();
  const [students, setStudents] = useState([]);
  const [catLabels, setCatLabels] = useState({});
  const [catKeys, setCatKeys] = useState([]);
  const [batches, setBatches] = useState([]);
  const [batchFilter, setBatchFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);

  // Modals
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [targetBatch, setTargetBatch] = useState('');
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);

  useEffect(() => {
    loadBatches();
    loadStudents();
  }, [batchFilter, searchQuery]);

  const loadBatches = async () => {
    try {
      const res = await getBatches();
      setBatches(res.batches || []);
    } catch (err) {
      console.error(err);
    }
  };

  const loadStudents = async () => {
    try {
      setLoading(true);
      const res = await getStudentsDirectory(batchFilter, searchQuery);
      setStudents(res.students || []);
      setCatLabels(res.cat_labels || {});
      setCatKeys(res.cat_keys || []);
      setSelectedIds([]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === students.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(students.map(s => s.student_id));
    }
  };

  const handleBulkAssign = async (e) => {
    e.preventDefault();
    if (!targetBatch || selectedIds.length === 0) return;
    try {
      await assignBatch(selectedIds, targetBatch);
      setShowAssignModal(false);
      loadStudents();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteStudent = async (sid, name) => {
    if (!confirm(`Are you sure you want to completely delete student ${name} (${sid}) and all their historical logs?`)) return;
    try {
      await deleteStudent(sid);
      loadStudents();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 space-y-6">
      {/* Search, Filter & Action Card */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Left: Search & Filter */}
        <div className="flex items-center gap-3 w-full md:w-auto flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              placeholder={t('search_students_placeholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400" />
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="all">{t('lbl_all_batches')}</option>
              <option value="unassigned">{t('lbl_unassigned')}</option>
              {batches.map(b => (
                <option key={b.name} value={b.name}>{b.name}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Right: Action Buttons */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
          {selectedIds.length > 0 && (
            <button
              onClick={() => {
                if (batches.length > 0) setTargetBatch(batches[0].name);
                setShowAssignModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              <span>{t('assign_to_batch')} ({selectedIds.length})</span>
            </button>
          )}

          <button
            onClick={() => setShowBulkImportModal(true)}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{t('bulk_import_students')}</span>
          </button>

          <button
            onClick={() => exportAllStudents(batchFilter, searchQuery)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>{t('export_directory')}</span>
          </button>
        </div>
      </div>

      {/* Students Directory Table Card */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-x-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {t('registered_students_dir')}
          </h3>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            {students.length} {t('students_found')}
          </span>
        </div>

        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
              <th className="pb-3 pl-2 w-8">
                <input
                  type="checkbox"
                  checked={students.length > 0 && selectedIds.length === students.length}
                  onChange={toggleSelectAll}
                  className="rounded cursor-pointer"
                />
              </th>
              <th className="pb-3">{t('col_id')}</th>
              <th className="pb-3">{t('col_name')}</th>
              <th className="pb-3">{t('lbl_batch')}</th>
              <th className="pb-3 text-center">{t('col_age')}</th>
              {catKeys.map(k => (
                <th key={k} className="pb-3 text-center">{catLabels[k]}</th>
              ))}
              <th className="pb-3 text-right pr-2">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {students.length === 0 ? (
              <tr>
                <td colSpan={6 + catKeys.length} className="py-12 text-center text-slate-400 text-xs">
                  No students found matching your criteria.
                </td>
              </tr>
            ) : (
              students.map((s) => {
                const isSelected = selectedIds.includes(s.student_id);
                return (
                  <tr
                    key={s.student_id}
                    className={`hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors ${
                      isSelected ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                    }`}
                  >
                    <td className="py-3 pl-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(s.student_id)}
                        className="rounded cursor-pointer"
                      />
                    </td>
                    <td className="py-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                      {s.student_id}
                    </td>
                    <td className="py-3 font-bold text-slate-900 dark:text-white">
                      {s.student_name}
                    </td>
                    <td className="py-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        s.batch_name === 'Unassigned'
                          ? 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                          : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60'
                      }`}>
                        {s.batch_name}
                      </span>
                    </td>
                    <td className="py-3 text-center text-slate-500 dark:text-slate-400">
                      {s.age || '—'}
                    </td>
                    {catKeys.map(k => (
                      <td key={k} className="py-3 text-center text-slate-600 dark:text-slate-400 font-medium">
                        {s.categories?.[k] || 0}
                      </td>
                    ))}
                    <td className="py-3 text-right pr-2">
                      <button
                        onClick={() => handleDeleteStudent(s.student_id, s.student_name)}
                        className="p-1 rounded-lg text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                        title="Delete Student"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Bulk Assign Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
              Assign to Batch
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Assign {selectedIds.length} selected student(s) to a study class:
            </p>
            <form onSubmit={handleBulkAssign} className="space-y-4">
              <select
                value={targetBatch}
                onChange={(e) => setTargetBatch(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                required
              >
                {batches.map(b => (
                  <option key={b.name} value={b.name}>{b.name}</option>
                ))}
              </select>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  Confirm Assignment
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
        defaultBatchProp={batchFilter !== 'all' && batchFilter !== 'unassigned' ? batchFilter : ''}
        onImported={() => {
          loadBatches();
          loadStudents();
        }}
      />
    </div>
  );
}
