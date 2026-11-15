// Central API Client for Noor-ul-Hifz Backend

const API_BASE = '/api';

export async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const config = {
    ...options,
    headers: {
      ...(options.headers || {}),
    },
  };

  if (options.body && !(options.body instanceof FormData)) {
    config.headers['Content-Type'] = 'application/json';
    config.body = JSON.stringify(options.body);
  }

  const res = await fetch(url, config);
  
  // Handle binary downloads (e.g. Excel exports)
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('spreadsheet') || contentType.includes('octet-stream')) {
    if (!res.ok) throw new Error('Download failed');
    return res.blob();
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || `HTTP error ${res.status}`);
  }
  return json;
}

// ── Settings & Brand ──
export const getSettings = () => request('/settings');
export const saveSettings = (data) => request('/settings', { method: 'POST', body: data });
export const uploadLogo = (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return request('/settings/logo', { method: 'POST', body: fd });
};
export const openDataFolder = () => request('/settings/open-data-folder', { method: 'POST' });
export const backupDatabase = () => request('/settings/backup', { method: 'POST' });
export const optimizeDatabase = () => request('/settings/optimize', { method: 'POST' });

// ── Categories ──
export const getCategories = () => request('/categories');
export const addCategory = (data) => request('/categories', { method: 'POST', body: data });
export const updateCategory = (key, data) => request(`/categories/${key}`, { method: 'PUT', body: data });
export const deleteCategory = (key) => request(`/categories/${key}`, { method: 'DELETE' });

// ── Batches ──
export const getBatches = () => request('/batches');
export const addBatch = (data) => request('/batches', { method: 'POST', body: data });
export const updateBatch = (name, data) => request(`/batches/${name}`, { method: 'PUT', body: data });
export const deleteBatch = (name) => request(`/batches/${name}`, { method: 'DELETE' });
export const getBatchStudents = (name, q = '') => request(`/batches/${name}/students?q=${encodeURIComponent(q)}`);
export const assignBatch = (student_ids, batch_name) => request('/batches/assign', { method: 'POST', body: { student_ids, batch_name } });
export const unassignBatch = (student_ids) => request('/batches/unassign', { method: 'POST', body: { student_ids } });
export const exportBatchRoster = async (name) => {
  const blob = await request(`/batches/${encodeURIComponent(name)}/export`, { method: 'POST' });
  downloadBlob(blob, `batch_${name.toLowerCase().replace(/\s+/g, '_')}_roster.xlsx`);
};

// ── Batch Comparative Analytics (V4.2.1) ──
export const getBatchAnalytics = (timeframe = 'month', custom = null) => {
  let url = `/batches/analytics?timeframe=${timeframe}`;
  if (custom) url += `&custom=${encodeURIComponent(custom)}`;
  return request(url);
};
export const exportBatchAnalytics = async (timeframe = 'month', custom = null) => {
  const blob = await request('/batches/analytics/export', { method: 'POST', body: { timeframe, custom } });
  downloadBlob(blob, `batch_comparative_analytics_${timeframe}.xlsx`);
};

// ── Dashboard ──
export const getDashboard = () => request('/dashboard');

// ── Students & Reports ──
export const getStudentsDirectory = (batch = 'all', q = '') => 
  request(`/students?batch=${encodeURIComponent(batch)}&q=${encodeURIComponent(q)}`);

export const getStudentReport = (sid, filter_mode = 'all', params = {}) => {
  const query = new URLSearchParams({ filter_mode, ...params }).toString();
  return request(`/students/${encodeURIComponent(sid)}/report?${query}`);
};

export const exportStudentReport = async (sid, filter_mode = 'all', params = {}) => {
  const blob = await request(`/students/${encodeURIComponent(sid)}/export`, {
    method: 'POST',
    body: { filter_mode, params },
  });
  downloadBlob(blob, `student_${sid}_report.xlsx`);
};

export const deleteStudent = (sid) => request(`/students/${encodeURIComponent(sid)}`, { method: 'DELETE' });
export const deleteStudentLog = (sid, log_date) => 
  request(`/students/${encodeURIComponent(sid)}/records/${encodeURIComponent(log_date)}`, { method: 'DELETE' });

export const exportAllStudents = async (batch = 'all', q = '') => {
  const blob = await request(`/students/export-all?batch=${encodeURIComponent(batch)}&q=${encodeURIComponent(q)}`);
  downloadBlob(blob, `all_students_${batch}_totals.xlsx`);
};

// ── Daily Entry & Excel Import ──
export const saveManualEntry = (data) => request('/logs/manual', { method: 'POST', body: data });

export const previewExcelImport = (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return request('/import/preview', { method: 'POST', body: fd });
};

export const commitExcelImport = (temp_file_token, override_date = '') => 
  request('/import/commit', { method: 'POST', body: { temp_file_token, override_date } });

// Helper to trigger browser download of blob
export function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  a.remove();
}
