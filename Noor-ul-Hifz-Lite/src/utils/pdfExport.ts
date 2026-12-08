import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type {
  AppSettings,
  AttendanceStatus,
  BulkReportRow,
  Student,
  StudentDetailReport,
} from '../types';

function escapeHtml(text: string | number): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getBaseCss(accent: string, dir: 'ltr' | 'rtl'): string {
  const align = dir === 'rtl' ? 'right' : 'left';
  return `
    @page { margin: 18mm 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Noto Sans Arabic", "Noto Sans", sans-serif;
      color: #0F172A;
      direction: ${dir};
      text-align: ${align};
      margin: 0;
      padding: 0;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      background: linear-gradient(135deg, #0F172A 0%, ${accent} 100%);
      color: #FFFFFF;
      padding: 18px 20px;
      border-radius: 12px;
      margin-bottom: 16px;
    }
    .header-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .academy-name {
      font-size: 20px;
      font-weight: 800;
      margin: 0;
    }
    .academy-sub {
      font-size: 12px;
      opacity: 0.88;
      margin: 2px 0 0 0;
    }
    .report-title {
      margin: 10px 0 0 0;
      padding-top: 10px;
      border-top: 1px solid rgba(255,255,255,0.22);
      font-size: 14px;
      font-weight: 700;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    .meta-line {
      font-size: 11px;
      color: #475569;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
    }
    .kpi-grid {
      display: flex;
      gap: 10px;
      margin-bottom: 16px;
      flex-wrap: wrap;
    }
    .kpi-card {
      flex: 1;
      min-width: 100px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 10px 12px;
    }
    .kpi-label {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #64748B;
      font-weight: 600;
    }
    .kpi-val {
      font-size: 18px;
      font-weight: 800;
      margin-top: 2px;
      color: #0F172A;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      border-radius: 8px;
      overflow: hidden;
      border: 1px solid #E2E8F0;
    }
    th {
      background: #1E293B;
      color: #FFFFFF;
      font-weight: 700;
      font-size: 11px;
      padding: 9px 10px;
      text-align: ${align};
    }
    td {
      padding: 8px 10px;
      border-bottom: 1px solid #E2E8F0;
      font-size: 11.5px;
    }
    tr:nth-child(even) td {
      background: #F8FAFC;
    }
    .badge {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 10.5px;
      font-weight: 700;
    }
    .badge-present { background: #DCFCE7; color: #166534; }
    .badge-late { background: #FEF3C7; color: #92400E; }
    .badge-absent { background: #FEE2E2; color: #991B1B; }
    .footer {
      margin-top: 28px;
      padding-top: 12px;
      border-top: 1px dashed #CBD5E1;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 11px;
      color: #64748B;
    }
    .sig-box {
      border-top: 1px solid #64748B;
      padding-top: 4px;
      min-width: 180px;
      text-align: center;
      color: #334155;
      font-weight: 600;
    }
  `;
}

async function renderAndSharePdf(html: string, dialogTitle: string): Promise<void> {
  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle,
      UTI: 'com.adobe.pdf',
    });
  } else {
    await Print.printAsync({ uri });
  }
}

export interface DailyPdfLabels {
  title: string;
  generatedOn: string;
  batchFilterLabel: string;
  total: string;
  present: string;
  late: string;
  absent: string;
  rate: string;
  idCol: string;
  nameCol: string;
  batchCol: string;
  statusCol: string;
  signature: string;
}

export async function exportDailyAttendancePdf(params: {
  settings: AppSettings;
  dir: 'ltr' | 'rtl';
  date: string;
  batchLabel: string;
  students: Student[];
  statusMap: Record<string, AttendanceStatus>;
  labels: DailyPdfLabels;
}): Promise<void> {
  const { settings, dir, date, batchLabel, students, statusMap, labels } = params;

  let present = 0;
  let late = 0;
  let absent = 0;

  const rowsHtml = students
    .map((s) => {
      const status: AttendanceStatus = statusMap[s.id] ?? 'present';
      if (status === 'present') present += 1;
      else if (status === 'late') late += 1;
      else absent += 1;

      const statusText =
        status === 'present'
          ? labels.present
          : status === 'late'
            ? labels.late
            : labels.absent;
      const badgeClass =
        status === 'present'
          ? 'badge-present'
          : status === 'late'
            ? 'badge-late'
            : 'badge-absent';

      return `
        <tr>
          <td><strong>${escapeHtml(s.id)}</strong></td>
          <td>${escapeHtml(s.name)}</td>
          <td>${escapeHtml(s.batch)}</td>
          <td><span class="badge ${badgeClass}">${escapeHtml(statusText)}</span></td>
        </tr>
      `;
    })
    .join('');

  const total = students.length;
  const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
  const nowStr = new Date().toLocaleString();

  const html = `
    <!DOCTYPE html>
    <html dir="${dir}">
      <head>
        <meta charset="utf-8" />
        <style>${getBaseCss(settings.accentColor, dir)}</style>
      </head>
      <body>
        <div class="header">
          <div class="header-top">
            <div>
              <h1 class="academy-name">${escapeHtml(settings.academyName)}</h1>
              <p class="academy-sub">${escapeHtml(settings.academySubtitle)}</p>
            </div>
          </div>
          <div class="report-title">
            <span>${escapeHtml(labels.title)}</span>
            <span>${escapeHtml(date)}</span>
          </div>
        </div>

        <div class="meta-line">
          <span><strong>${escapeHtml(labels.batchFilterLabel)}:</strong> ${escapeHtml(batchLabel)}</span>
          <span>${escapeHtml(labels.generatedOn)}: ${escapeHtml(nowStr)}</span>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.total)}</div>
            <div class="kpi-val">${total}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.present)}</div>
            <div class="kpi-val" style="color:#059669">${present}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.late)}</div>
            <div class="kpi-val" style="color:#D97706">${late}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.absent)}</div>
            <div class="kpi-val" style="color:#DC2626">${absent}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.rate)}</div>
            <div class="kpi-val">${rate}%</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>${escapeHtml(labels.idCol)}</th>
              <th>${escapeHtml(labels.nameCol)}</th>
              <th>${escapeHtml(labels.batchCol)}</th>
              <th>${escapeHtml(labels.statusCol)}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div class="footer">
          <span>Noor-Ul-Hifz Lite</span>
          <div class="sig-box">${escapeHtml(labels.signature)}</div>
        </div>
      </body>
    </html>
  `;

  await renderAndSharePdf(html, `${labels.title} (${date})`);
}

export interface BulkPdfLabels {
  title: string;
  generatedOn: string;
  dateRangeLabel: string;
  batchFilterLabel: string;
  totalStudents: string;
  avgRate: string;
  present: string;
  late: string;
  absent: string;
  days: string;
  rate: string;
  idCol: string;
  nameCol: string;
  batchCol: string;
  signature: string;
}

export async function exportBulkReportPdf(params: {
  settings: AppSettings;
  dir: 'ltr' | 'rtl';
  fromDate: string;
  toDate: string;
  batchLabel: string;
  rows: BulkReportRow[];
  labels: BulkPdfLabels;
}): Promise<void> {
  const { settings, dir, fromDate, toDate, batchLabel, rows, labels } = params;

  let sumPresent = 0;
  let sumLate = 0;
  let sumAbsent = 0;
  let sumRates = 0;
  let rateCount = 0;

  const rowsHtml = rows
    .map((r) => {
      sumPresent += r.presentCount;
      sumLate += r.lateCount;
      sumAbsent += r.absentCount;
      if (r.totalDays > 0) {
        sumRates += r.attendanceRate;
        rateCount += 1;
      }

      return `
        <tr>
          <td><strong>${escapeHtml(r.studentId)}</strong></td>
          <td>${escapeHtml(r.name)}</td>
          <td>${escapeHtml(r.batch)}</td>
          <td style="color:#059669;font-weight:700">${r.presentCount}</td>
          <td style="color:#D97706;font-weight:700">${r.lateCount}</td>
          <td style="color:#DC2626;font-weight:700">${r.absentCount}</td>
          <td>${r.totalDays}</td>
          <td><strong>${r.totalDays > 0 ? `${r.attendanceRate}%` : '—'}</strong></td>
        </tr>
      `;
    })
    .join('');

  const avgRate = rateCount > 0 ? Math.round(sumRates / rateCount) : 0;
  const nowStr = new Date().toLocaleString();

  const html = `
    <!DOCTYPE html>
    <html dir="${dir}">
      <head>
        <meta charset="utf-8" />
        <style>${getBaseCss(settings.accentColor, dir)}</style>
      </head>
      <body>
        <div class="header">
          <h1 class="academy-name">${escapeHtml(settings.academyName)}</h1>
          <p class="academy-sub">${escapeHtml(settings.academySubtitle)}</p>
          <div class="report-title">
            <span>${escapeHtml(labels.title)}</span>
            <span>${escapeHtml(fromDate)} → ${escapeHtml(toDate)}</span>
          </div>
        </div>

        <div class="meta-line">
          <span><strong>${escapeHtml(labels.batchFilterLabel)}:</strong> ${escapeHtml(batchLabel)}</span>
          <span>${escapeHtml(labels.generatedOn)}: ${escapeHtml(nowStr)}</span>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.totalStudents)}</div>
            <div class="kpi-val">${rows.length}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.avgRate)}</div>
            <div class="kpi-val">${avgRate}%</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.present)}</div>
            <div class="kpi-val" style="color:#059669">${sumPresent}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.late)}</div>
            <div class="kpi-val" style="color:#D97706">${sumLate}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.absent)}</div>
            <div class="kpi-val" style="color:#DC2626">${sumAbsent}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>${escapeHtml(labels.idCol)}</th>
              <th>${escapeHtml(labels.nameCol)}</th>
              <th>${escapeHtml(labels.batchCol)}</th>
              <th>${escapeHtml(labels.present)}</th>
              <th>${escapeHtml(labels.late)}</th>
              <th>${escapeHtml(labels.absent)}</th>
              <th>${escapeHtml(labels.days)}</th>
              <th>${escapeHtml(labels.rate)}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div class="footer">
          <span>Noor-Ul-Hifz Lite</span>
          <div class="sig-box">${escapeHtml(labels.signature)}</div>
        </div>
      </body>
    </html>
  `;

  await renderAndSharePdf(html, `${labels.title} (${fromDate} - ${toDate})`);
}

export interface IndividualPdfLabels {
  title: string;
  generatedOn: string;
  dateRangeLabel: string;
  idLabel: string;
  nameLabel: string;
  batchLabel: string;
  days: string;
  present: string;
  late: string;
  absent: string;
  rate: string;
  dateCol: string;
  statusCol: string;
  signature: string;
}

export async function exportIndividualStudentPdf(params: {
  settings: AppSettings;
  dir: 'ltr' | 'rtl';
  report: StudentDetailReport;
  labels: IndividualPdfLabels;
}): Promise<void> {
  const { settings, dir, report, labels } = params;
  const nowStr = new Date().toLocaleString();

  const rowsHtml = report.entries
    .map((e) => {
      const statusText =
        e.status === 'present'
          ? labels.present
          : e.status === 'late'
            ? labels.late
            : labels.absent;
      const badgeClass =
        e.status === 'present'
          ? 'badge-present'
          : e.status === 'late'
            ? 'badge-late'
            : 'badge-absent';

      return `
        <tr>
          <td><strong>${escapeHtml(e.date)}</strong></td>
          <td><span class="badge ${badgeClass}">${escapeHtml(statusText)}</span></td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <!DOCTYPE html>
    <html dir="${dir}">
      <head>
        <meta charset="utf-8" />
        <style>${getBaseCss(settings.accentColor, dir)}</style>
      </head>
      <body>
        <div class="header">
          <h1 class="academy-name">${escapeHtml(settings.academyName)}</h1>
          <p class="academy-sub">${escapeHtml(settings.academySubtitle)}</p>
          <div class="report-title">
            <span>${escapeHtml(labels.title)}</span>
            <span>${escapeHtml(report.fromDate)} → ${escapeHtml(report.toDate)}</span>
          </div>
        </div>

        <div class="meta-line">
          <span>
            <strong>${escapeHtml(labels.idLabel)}:</strong> ${escapeHtml(report.student.id)} &nbsp;|&nbsp;
            <strong>${escapeHtml(labels.nameLabel)}:</strong> ${escapeHtml(report.student.name)} &nbsp;|&nbsp;
            <strong>${escapeHtml(labels.batchLabel)}:</strong> ${escapeHtml(report.student.batch)}
          </span>
          <span>${escapeHtml(labels.generatedOn)}: ${escapeHtml(nowStr)}</span>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.days)}</div>
            <div class="kpi-val">${report.totalDays}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.present)}</div>
            <div class="kpi-val" style="color:#059669">${report.presentCount}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.late)}</div>
            <div class="kpi-val" style="color:#D97706">${report.lateCount}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.absent)}</div>
            <div class="kpi-val" style="color:#DC2626">${report.absentCount}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${escapeHtml(labels.rate)}</div>
            <div class="kpi-val">${report.totalDays > 0 ? `${report.attendanceRate}%` : '—'}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>${escapeHtml(labels.dateCol)}</th>
              <th>${escapeHtml(labels.statusCol)}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div class="footer">
          <span>Noor-Ul-Hifz Lite</span>
          <div class="sig-box">${escapeHtml(labels.signature)}</div>
        </div>
      </body>
    </html>
  `;

  await renderAndSharePdf(
    html,
    `${report.student.name} (${report.fromDate} - ${report.toDate})`,
  );
}
