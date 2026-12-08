export type LanguageCode = 'en' | 'ur' | 'ar' | 'zh';

export type ThemeMode = 'light' | 'dark';

export type AttendanceStatus = 'present' | 'late' | 'absent';

export interface Student {
  id: string;
  name: string;
  batch: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentInput {
  id: string;
  name: string;
  batch: string;
}

export interface BatchSummary {
  batch: string;
  count: number;
}

export interface AppSettings {
  academyName: string;
  academySubtitle: string;
  language: LanguageCode;
  theme: ThemeMode;
  accentColor: string;
}

export interface BulkReportRow {
  studentId: string;
  name: string;
  batch: string;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  totalDays: number;
  attendanceRate: number;
}

export interface StudentHistoryEntry {
  date: string;
  status: AttendanceStatus;
}

export interface StudentDetailReport {
  student: Student;
  fromDate: string;
  toDate: string;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  totalDays: number;
  attendanceRate: number;
  entries: StudentHistoryEntry[];
}
