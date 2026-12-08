import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';
import type { StudentInput } from '../types';

export interface ParsedWorkbook {
  fileName: string;
  sheetNames: string[];
  sheets: Record<string, string[][]>;
}

export interface ColumnMapping {
  idCol: number | null;
  nameCol: number | null;
  batchCol: number | null;
}

export async function pickAndParseExcelFile(): Promise<ParsedWorkbook | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'application/vnd.ms-excel.sheet.macroEnabled.12',
      'text/csv',
      '*/*',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  const file = new File(asset.uri);
  const bytes = await file.bytes();
  const workbook = XLSX.read(bytes, { type: 'array' });

  const sheets: Record<string, string[][]> = {};
  for (const name of workbook.SheetNames) {
    const ws = workbook.Sheets[name];
    if (!ws) continue;
    const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: '',
      blankrows: false,
    });
    sheets[name] = rawRows.map((row) =>
      Array.isArray(row) ? row.map((cell) => String(cell ?? '').trim()) : [],
    );
  }

  return {
    fileName: asset.name || 'students.xlsx',
    sheetNames: workbook.SheetNames,
    sheets,
  };
}

const ID_KEYWORDS = [
  'id',
  'student id',
  'student_id',
  'roll',
  'roll no',
  'roll_no',
  'reg',
  'reg no',
  'code',
  'آئی ڈی',
  'شناختی',
  'رقم',
  'الرقم',
  '学号',
];

const NAME_KEYWORDS = [
  'name',
  'student name',
  'student_name',
  'full name',
  'fullname',
  'نام',
  'الاسم',
  'اسم الطالب',
  '姓名',
];

const BATCH_KEYWORDS = [
  'batch',
  'class',
  'timing',
  'timings',
  'batch/class/timings',
  'batch / class / timings',
  'schedule',
  'time',
  'section',
  'halaqah',
  'circle',
  'بیچ',
  'کلاس',
  'اوقات',
  'الحلقة',
  'الفصل',
  'الأوقات',
  '班级',
  '班次',
  '时间',
];

function matchesAny(header: string, keywords: string[]): boolean {
  const norm = header.toLowerCase().trim();
  if (!norm) return false;
  return keywords.some((kw) => norm === kw || norm.includes(kw));
}

export function detectColumnMapping(
  rows: string[][],
  hasHeaders: boolean,
): ColumnMapping {
  if (!rows || rows.length === 0) {
    return { idCol: null, nameCol: null, batchCol: null };
  }

  const firstRow = rows[0] || [];
  if (!hasHeaders) {
    return {
      idCol: firstRow.length >= 1 ? 0 : null,
      nameCol: firstRow.length >= 2 ? 1 : null,
      batchCol: firstRow.length >= 3 ? 2 : null,
    };
  }

  let idCol: number | null = null;
  let nameCol: number | null = null;
  let batchCol: number | null = null;

  firstRow.forEach((cell, idx) => {
    if (idCol === null && matchesAny(cell, ID_KEYWORDS)) {
      idCol = idx;
      return;
    }
    if (nameCol === null && matchesAny(cell, NAME_KEYWORDS)) {
      nameCol = idx;
      return;
    }
    if (batchCol === null && matchesAny(cell, BATCH_KEYWORDS)) {
      batchCol = idx;
    }
  });

  // Fallback heuristics if headers were ambiguous
  if (idCol === null && firstRow.length >= 1) idCol = 0;
  if (nameCol === null && firstRow.length >= 2) nameCol = idCol === 1 ? 0 : 1;
  if (batchCol === null && firstRow.length >= 3) {
    const remaining = [0, 1, 2].find((i) => i !== idCol && i !== nameCol);
    batchCol = remaining ?? null;
  }

  return { idCol, nameCol, batchCol };
}

export function extractMappedStudents(
  rows: string[][],
  hasHeaders: boolean,
  mapping: ColumnMapping,
  fallbackBatch: string,
): { students: StudentInput[]; skippedCount: number } {
  if (!rows || rows.length === 0 || mapping.idCol === null || mapping.nameCol === null) {
    return { students: [], skippedCount: 0 };
  }

  const startIndex = hasHeaders ? 1 : 0;
  const students: StudentInput[] = [];
  let skippedCount = 0;
  const defaultBatch = fallbackBatch.trim() || 'General';

  for (let i = startIndex; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row || row.every((c) => !c)) continue;

    const id = String(row[mapping.idCol] ?? '').trim();
    const name = String(row[mapping.nameCol] ?? '').trim();
    const rawBatch =
      mapping.batchCol !== null ? String(row[mapping.batchCol] ?? '').trim() : '';
    const batch = rawBatch || defaultBatch;

    if (!id || !name) {
      skippedCount += 1;
      continue;
    }

    students.push({ id, name, batch });
  }

  return { students, skippedCount };
}

export async function exportSampleExcelTemplate(): Promise<void> {
  const sampleData = [
    ['ID', 'Name', 'Batch / Class / Timings'],
    ['101', 'Muhammad Abdullah', 'Fajr Hifz (6:00 AM)'],
    ['102', 'Ahmed Raza', 'Fajr Hifz (6:00 AM)'],
    ['201', 'Yusuf Ibrahim', 'Asr Nazirah (4:30 PM)'],
    ['301', 'Hassan Ali', 'Maghrib Revision (6:15 PM)'],
  ];

  const ws = XLSX.utils.aoa_to_sheet(sampleData);
  ws['!cols'] = [{ wch: 12 }, { wch: 26 }, { wch: 28 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Students');

  const outArray = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer | number[];
  const bytes = outArray instanceof Uint8Array ? outArray : new Uint8Array(outArray);

  const file = new File(Paths.cache, 'Noor_Ul_Hifz_Students_Template.xlsx');
  file.create({ overwrite: true });
  await file.write(bytes);

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(file.uri, {
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Sample Students Excel Template',
      UTI: 'org.openxmlformats.spreadsheetml.sheet',
    });
  }
}
