import * as SQLite from 'expo-sqlite';
import type {
  AppSettings,
  AttendanceStatus,
  BatchSummary,
  BulkReportRow,
  LanguageCode,
  Student,
  StudentDetailReport,
  StudentHistoryEntry,
  StudentInput,
  ThemeMode,
} from '../types';

const DB_NAME = 'noor_ul_hifz_lite.db';

const DEFAULT_SETTINGS: AppSettings = {
  academyName: 'Noor-Ul-Hifz Academy',
  academySubtitle: 'Qur’an Memorization & Attendance',
  language: 'en',
  theme: 'light',
  accentColor: '#2563EB',
};

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      batch TEXT NOT NULL DEFAULT 'General',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attendance (
      student_id TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('present', 'late', 'absent')),
      updated_at TEXT NOT NULL,
      PRIMARY KEY (student_id, date),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_students_batch ON students(batch);
    CREATE INDEX IF NOT EXISTS idx_students_name ON students(name);
    CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
    CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON attendance(student_id, date);
  `);
  return db;
}

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = initDatabase();
  }
  return dbPromise;
}

// ==================== SETTINGS ====================

export async function getSettings(): Promise<AppSettings> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return {
    academyName: map.academyName || DEFAULT_SETTINGS.academyName,
    academySubtitle: map.academySubtitle || DEFAULT_SETTINGS.academySubtitle,
    language: (map.language as LanguageCode) || DEFAULT_SETTINGS.language,
    theme: (map.theme as ThemeMode) || DEFAULT_SETTINGS.theme,
    accentColor: map.accentColor || DEFAULT_SETTINGS.accentColor,
  };
}

export async function updateSetting(key: keyof AppSettings, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value],
  );
}

export async function saveSettings(partial: Partial<AppSettings>): Promise<void> {
  const db = await getDb();
  await db.withExclusiveTransactionAsync(async (txn) => {
    const stmt = await txn.prepareAsync(
      'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    );
    try {
      for (const [key, value] of Object.entries(partial)) {
        if (value !== undefined) {
          await stmt.executeAsync([key, String(value)]);
        }
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });
}

// ==================== STUDENTS ====================

export async function getStudents(
  batchFilter?: string,
  searchQuery?: string,
): Promise<Student[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (batchFilter && batchFilter !== '__ALL__') {
    conditions.push('batch = ?');
    params.push(batchFilter);
  }

  if (searchQuery && searchQuery.trim().length > 0) {
    const q = `%${searchQuery.trim()}%`;
    conditions.push('(id LIKE ? OR name LIKE ? OR batch LIKE ?)');
    params.push(q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT
      id,
      name,
      batch,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM students
    ${whereClause}
    ORDER BY
      CASE WHEN id GLOB '[0-9]*' THEN CAST(id AS INTEGER) ELSE 999999999 END ASC,
      id ASC,
      name ASC
  `;
  return db.getAllAsync<Student>(sql, params);
}

export async function getBatches(): Promise<BatchSummary[]> {
  const db = await getDb();
  return db.getAllAsync<BatchSummary>(
    `SELECT batch, COUNT(*) AS count
     FROM students
     GROUP BY batch
     ORDER BY batch COLLATE NOCASE ASC`,
  );
}

export async function upsertStudent(
  student: StudentInput,
  originalId?: string,
): Promise<void> {
  const db = await getDb();
  const now = new Date().toISOString();
  const cleanId = student.id.trim();
  const cleanName = student.name.trim();
  const cleanBatch = student.batch.trim() || 'General';

  if (originalId && originalId !== cleanId) {
    // Rename student ID while preserving attendance via transaction
    await db.withExclusiveTransactionAsync(async (txn) => {
      const existing = await txn.getFirstAsync<{ id: string }>(
        'SELECT id FROM students WHERE id = ?',
        [cleanId],
      );
      if (existing) {
        throw new Error('DUPLICATE_ID');
      }
      await txn.runAsync(
        'INSERT INTO students (id, name, batch, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
        [cleanId, cleanName, cleanBatch, now, now],
      );
      await txn.runAsync(
        'UPDATE attendance SET student_id = ? WHERE student_id = ?',
        [cleanId, originalId],
      );
      await txn.runAsync('DELETE FROM students WHERE id = ?', [originalId]);
    });
    return;
  }

  await db.runAsync(
    `INSERT INTO students (id, name, batch, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       name = excluded.name,
       batch = excluded.batch,
       updated_at = excluded.updated_at`,
    [cleanId, cleanName, cleanBatch, now, now],
  );
}

export async function bulkUpsertStudents(
  items: StudentInput[],
): Promise<{ imported: number; skipped: number }> {
  const db = await getDb();
  const now = new Date().toISOString();
  let imported = 0;
  let skipped = 0;

  await db.withExclusiveTransactionAsync(async (txn) => {
    const stmt = await txn.prepareAsync(
      `INSERT INTO students (id, name, batch, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         batch = excluded.batch,
         updated_at = excluded.updated_at`,
    );
    try {
      for (const item of items) {
        const id = String(item.id ?? '').trim();
        const name = String(item.name ?? '').trim();
        const batch = String(item.batch ?? '').trim() || 'General';
        if (!id || !name) {
          skipped += 1;
          continue;
        }
        await stmt.executeAsync([id, name, batch, now, now]);
        imported += 1;
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });

  return { imported, skipped };
}

export async function deleteStudent(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM students WHERE id = ?', [id]);
}

export async function clearAllStudents(): Promise<void> {
  const db = await getDb();
  await db.execAsync('DELETE FROM attendance; DELETE FROM students;');
}

// ==================== ATTENDANCE ====================

export async function getAttendanceForDate(
  date: string,
): Promise<{ statusMap: Record<string, AttendanceStatus>; hasSavedRecords: boolean }> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ student_id: string; status: AttendanceStatus }>(
    'SELECT student_id, status FROM attendance WHERE date = ?',
    [date],
  );
  const statusMap: Record<string, AttendanceStatus> = {};
  for (const row of rows) {
    statusMap[row.student_id] = row.status;
  }
  return { statusMap, hasSavedRecords: rows.length > 0 };
}

export async function saveAttendanceBatch(
  date: string,
  entries: Array<{ studentId: string; status: AttendanceStatus }>,
): Promise<void> {
  if (entries.length === 0) return;
  const db = await getDb();
  const now = new Date().toISOString();

  await db.withExclusiveTransactionAsync(async (txn) => {
    const stmt = await txn.prepareAsync(
      `INSERT INTO attendance (student_id, date, status, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(student_id, date) DO UPDATE SET
         status = excluded.status,
         updated_at = excluded.updated_at`,
    );
    try {
      for (const entry of entries) {
        await stmt.executeAsync([entry.studentId, date, entry.status, now]);
      }
    } finally {
      await stmt.finalizeAsync();
    }
  });
}

export async function clearAllAttendance(): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM attendance');
}

// ==================== REPORTS ====================

export type ReportStatusFilter = 'all' | 'has_absent' | 'has_late' | 'perfect';

export async function getBulkAttendanceReport(
  fromDate: string,
  toDate: string,
  batchFilter?: string,
  statusFilter: ReportStatusFilter = 'all',
  searchQuery?: string,
): Promise<BulkReportRow[]> {
  const db = await getDb();
  const conditions: string[] = [];
  const params: (string | number)[] = [fromDate, toDate];

  if (batchFilter && batchFilter !== '__ALL__') {
    conditions.push('s.batch = ?');
    params.push(batchFilter);
  }

  if (searchQuery && searchQuery.trim().length > 0) {
    const q = `%${searchQuery.trim()}%`;
    conditions.push('(s.id LIKE ? OR s.name LIKE ? OR s.batch LIKE ?)');
    params.push(q, q, q);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let havingClause = '';
  if (statusFilter === 'has_absent') {
    havingClause = 'HAVING absentCount > 0';
  } else if (statusFilter === 'has_late') {
    havingClause = 'HAVING lateCount > 0';
  } else if (statusFilter === 'perfect') {
    havingClause = 'HAVING totalDays > 0 AND absentCount = 0 AND lateCount = 0';
  }

  const sql = `
    SELECT
      s.id AS studentId,
      s.name AS name,
      s.batch AS batch,
      COALESCE(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END), 0) AS presentCount,
      COALESCE(SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END), 0) AS lateCount,
      COALESCE(SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END), 0) AS absentCount,
      COUNT(a.date) AS totalDays
    FROM students s
    LEFT JOIN attendance a
      ON a.student_id = s.id
      AND a.date >= ?
      AND a.date <= ?
    ${whereClause}
    GROUP BY s.id, s.name, s.batch
    ${havingClause}
    ORDER BY
      CASE WHEN s.id GLOB '[0-9]*' THEN CAST(s.id AS INTEGER) ELSE 999999999 END ASC,
      s.id ASC,
      s.name ASC
  `;

  const rows = await db.getAllAsync<{
    studentId: string;
    name: string;
    batch: string;
    presentCount: number;
    lateCount: number;
    absentCount: number;
    totalDays: number;
  }>(sql, params);

  return rows.map((r) => {
    const total = r.totalDays || 0;
    // Present counts full (1), Late counts 0.5 or present? Usually attendance % = (present + late) / total or present / total.
    // Standard school attendance: Present + Late attended school; let's keep present / total or (present + late * 0.5)?
    // Actually in Noor-ul-Hifz: Present + Late are present at institute, Absent is absent; however showing exact Present% = (present / total) * 100 OR ((present + late) / total) * 100.
    // Using present / total clearly distinguishes Late from Present, or let's compute ((present + late) / total) if only absent deducts attendance. Let's use Math.round(((r.presentCount + r.lateCount) / total) * 100) so attendance % reflects presence vs absence cleanly while Late count is shown right alongside!
    const attendanceRate =
      total > 0 ? Math.round(((r.presentCount + r.lateCount) / total) * 100) : 0;
    return {
      ...r,
      attendanceRate,
    };
  });
}

export async function getStudentAttendanceDetail(
  studentId: string,
  fromDate: string,
  toDate: string,
): Promise<StudentDetailReport | null> {
  const db = await getDb();
  const student = await db.getFirstAsync<Student>(
    `SELECT id, name, batch, created_at AS createdAt, updated_at AS updatedAt
     FROM students WHERE id = ?`,
    [studentId],
  );
  if (!student) return null;

  const entries = await db.getAllAsync<StudentHistoryEntry>(
    `SELECT date, status
     FROM attendance
     WHERE student_id = ? AND date >= ? AND date <= ?
     ORDER BY date DESC`,
    [studentId, fromDate, toDate],
  );

  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;
  for (const e of entries) {
    if (e.status === 'present') presentCount += 1;
    else if (e.status === 'late') lateCount += 1;
    else if (e.status === 'absent') absentCount += 1;
  }
  const totalDays = entries.length;
  const attendanceRate =
    totalDays > 0 ? Math.round(((presentCount + lateCount) / totalDays) * 100) : 0;

  return {
    student,
    fromDate,
    toDate,
    presentCount,
    lateCount,
    absentCount,
    totalDays,
    attendanceRate,
    entries,
  };
}

// ==================== DEMO SEED ====================

export async function seedDemoStudents(): Promise<number> {
  const demo: StudentInput[] = [
    { id: '101', name: 'Muhammad Abdullah', batch: 'Fajr Hifz (6:00 AM)' },
    { id: '102', name: 'Ahmed Raza', batch: 'Fajr Hifz (6:00 AM)' },
    { id: '103', name: 'Umar Farooq', batch: 'Fajr Hifz (6:00 AM)' },
    { id: '104', name: 'Bilal Hassan', batch: 'Fajr Hifz (6:00 AM)' },
    { id: '105', name: 'Zaid Bin Harith', batch: 'Fajr Hifz (6:00 AM)' },
    { id: '106', name: 'Hamza Tariq', batch: 'Fajr Hifz (6:00 AM)' },
    { id: '201', name: 'Yusuf Ibrahim', batch: 'Asr Nazirah (4:30 PM)' },
    { id: '202', name: 'Talha Zubair', batch: 'Asr Nazirah (4:30 PM)' },
    { id: '203', name: 'Saad Bin Abi Waqas', batch: 'Asr Nazirah (4:30 PM)' },
    { id: '204', name: 'Anas Malik', batch: 'Asr Nazirah (4:30 PM)' },
    { id: '205', name: 'Huzaifa Siddiq', batch: 'Asr Nazirah (4:30 PM)' },
    { id: '206', name: 'Usman Ghani', batch: 'Asr Nazirah (4:30 PM)' },
    { id: '301', name: 'Hassan Ali', batch: 'Maghrib Revision (6:15 PM)' },
    { id: '302', name: 'Hussain Ali', batch: 'Maghrib Revision (6:15 PM)' },
    { id: '303', name: 'Sufyan Ahmad', batch: 'Maghrib Revision (6:15 PM)' },
    { id: '304', name: 'Salman Khan', batch: 'Maghrib Revision (6:15 PM)' },
    { id: '305', name: 'Ammar Yasir', batch: 'Maghrib Revision (6:15 PM)' },
    { id: '306', name: 'Muaz Jabal', batch: 'Maghrib Revision (6:15 PM)' },
  ];
  const res = await bulkUpsertStudents(demo);
  return res.imported;
}
