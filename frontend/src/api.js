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
  
  // Handle binary downloads (e.g. Excel & PDF exports)
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('spreadsheet') || contentType.includes('octet-stream') || contentType.includes('pdf')) {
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
function buildQuery(obj = {}) {
  const clean = {};
  Object.keys(obj || {}).forEach(k => {
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
      clean[k] = obj[k];
    }
  });
  return new URLSearchParams(clean).toString();
}

export const getBatchStudents = (name, q = '', filterParams = {}) => {
  const qs = buildQuery({ q, ...filterParams });
  return request(`/batches/${encodeURIComponent(name)}/students?${qs}`);
};
export const reorderBatchStudents = (name, student_ids) => request(`/batches/${encodeURIComponent(name)}/reorder`, { method: 'POST', body: { student_ids } });
export const resetBatchOrder = (name) => request(`/batches/${encodeURIComponent(name)}/reset-order`, { method: 'POST' });
export const getBatchExcelMatrix = (name, filter_mode = 'today', params = {}) => {
  const query = buildQuery({ filter_mode, ...params });
  return request(`/batches/${encodeURIComponent(name)}/excel-matrix?${query}`);
};
export const assignBatch = (student_ids, batch_name) => request('/batches/assign', { method: 'POST', body: { student_ids, batch_name } });
export const unassignBatch = (student_ids) => request('/batches/unassign', { method: 'POST', body: { student_ids } });
export const exportBatchRoster = async (name, filterParams = {}) => {
  triggerDirectDownload(`/batches/${encodeURIComponent(name)}/export`, filterParams, `batch_${name.toLowerCase().replace(/\s+/g, '_')}_roster.xlsx`);
};

// ── Batch Comparative Analytics (V4.3) ──
export const getBatchAnalytics = (timeframe = 'month', extraParams = {}) => {
  const extra = typeof extraParams === 'string' ? { custom: extraParams } : (extraParams || {});
  const qs = buildQuery({ timeframe, ...extra });
  return request(`/batches/analytics?${qs}`);
};
export const exportBatchAnalytics = async (timeframe = 'month', extraParams = {}) => {
  const extra = typeof extraParams === 'string' ? { custom: extraParams } : (extraParams || {});
  triggerDirectDownload('/batches/analytics/export', { timeframe, ...extra }, `batch_comparative_analytics_${timeframe}.xlsx`);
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
  triggerDirectDownload(`/students/${encodeURIComponent(sid)}/export`, { filter_mode, ...params }, `student_${sid}_report.xlsx`);
};

export const exportStudentReportPdf = async (sid, filter_mode = 'all', params = {}) => {
  triggerDirectDownload(`/students/${encodeURIComponent(sid)}/export-pdf`, { filter_mode, ...params }, `student_${sid}_report.pdf`);
};

// ── Multi-Student Category Collection (V4.3) ──
export const getCategoryStudents = (category = 'absent', filter_mode = 'today', params = {}) => {
  const query = new URLSearchParams({ category, filter_mode, ...params }).toString();
  return request(`/reports/category-students?${query}`);
};

export const exportCategoryStudentsExcel = async (category = 'absent', filter_mode = 'today', params = {}) => {
  triggerDirectDownload('/reports/category-students/export-excel', { category, filter_mode, ...params }, `${category}_students_report.xlsx`);
};

export const exportCategoryStudentsPdf = async (category = 'absent', filter_mode = 'today', params = {}) => {
  triggerDirectDownload('/reports/category-students/export-pdf', { category, filter_mode, ...params }, `${category}_students_report.pdf`);
};

export const deleteStudent = (sid) => request(`/students/${encodeURIComponent(sid)}`, { method: 'DELETE' });
export const deleteStudentLog = (sid, log_date) => 
  request(`/students/${encodeURIComponent(sid)}/records/${encodeURIComponent(log_date)}`, { method: 'DELETE' });

export const exportAllStudents = async (batch = 'all', q = '') => {
  triggerDirectDownload('/students/export-all', { batch, q }, `all_students_${batch}_totals.xlsx`);
};

// ── Bulk Student Roster Import with Field Mapping (V4.3) ──
export const inspectBulkStudentsImport = (fileOrToken, opts = {}) => {
  if (fileOrToken instanceof File) {
    const fd = new FormData();
    fd.append('file', fileOrToken);
    if (opts.sheet_name) fd.append('sheet_name', opts.sheet_name);
    if (opts.header_row) fd.append('header_row', String(opts.header_row));
    return request('/students/bulk-import/inspect', { method: 'POST', body: fd });
  }
  return request('/students/bulk-import/inspect', {
    method: 'POST',
    body: {
      temp_file_token: fileOrToken,
      sheet_name: opts.sheet_name || '',
      header_row: opts.header_row || null
    }
  });
};

export const commitBulkStudentsImport = (payload) =>
  request('/students/bulk-import/commit', { method: 'POST', body: payload });

export async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.top = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) {
    return false;
  }
}

// ── Daily Entry & Excel Import ──
export const saveManualEntry = (data) => request('/logs/manual', { method: 'POST', body: data });

export const previewExcelImport = (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return request('/import/preview', { method: 'POST', body: fd });
};

export const commitExcelImport = (temp_file_token, override_date = '') => 
  request('/import/commit', { method: 'POST', body: { temp_file_token, override_date } });

// Helper to trigger direct browser / WebView2 download with native SaveFileDialog
export function triggerDirectDownload(endpoint, queryParams = {}, fallbackFilename = '') {
  const cleanParams = {};
  Object.keys(queryParams || {}).forEach(k => {
    if (queryParams[k] !== undefined && queryParams[k] !== null && queryParams[k] !== '') {
      cleanParams[k] = queryParams[k];
    }
  });
  const query = new URLSearchParams(cleanParams).toString();
  const url = `${API_BASE}${endpoint}${query ? '?' + query : ''}`;
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  if (fallbackFilename) {
    a.setAttribute('download', fallbackFilename);
    a.download = fallbackFilename;
  }
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      a.remove();
    } catch (e) {}
  }, 3000);
}

// Helper to trigger browser download of blob with safe delayed revocation
export function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.style.display = 'none';
  a.href = url;
  a.setAttribute('download', filename);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      window.URL.revokeObjectURL(url);
      a.remove();
    } catch (e) {}
  }, 30000);
}
