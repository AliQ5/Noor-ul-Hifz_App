# نور الحفظ — Noor-ul-Hifz V4.3 Final (Basa'ir Ultra Series / بصائر)

Official final production release of **Noor-ul-Hifz**: Modern Qur'an memorization monitoring, study class management with custom date-range filtration & Excel copy-paste, comparative batch analytics, dynamic Excel reports with native charts, PDF exports with custom branding, bulk student import with column mapping, interactive Guide Book, and full Multi-Language support (**English, Arabic, Urdu, Simplified Chinese**).

Help & Support: [https://noorulhifz.netlify.app/](https://noorulhifz.netlify.app/)

---

## What's New in Final Release V4.3

- **Full Batch Filtration & Direct Excel Copy-Paste**:
  - Added complete timeframe filtration directly inside **Batches & Classes → Class Rosters** AND **Progress & Comparative Analytics**: filter by **All-Time**, **Today**, **Yesterday**, **Specific Date**, **Custom Date Range (From – To)**, **This Week**, **Month**, or **Year**, plus optional **Category Filter** (e.g., show only students flagged for Absent/Takheer within that range).
  - Added one-click **Copy Full Table** and **Copy Values Only** buttons right on the filtered Batch Roster (and **Copy Comparison (Excel)** on Comparative Analytics), preserving custom student ordering and exporting exact filtered data.

- **Interactive User Guide Book inside Settings**:
  - Dedicated **Guide Book** section under **Settings** featuring searchable, step-by-step instructions covering Initial Setup, Bulk Student Import Mapping, Custom Batch Ordering & Filters, Excel Copy-Paste Matrix, Daily Entry, Branded PDFs, and Offline Database Safety.

- **Complete Multi-Language Support (English, Arabic, Urdu, Simplified Chinese)**:
  - Live language switcher available in both the top **Header Bar** and **Settings → Language & Appearance**.
  - Supports **English (`en`)**, **العربية Arabic (`ar`, RTL)**, **اردو Urdu (`ur`, RTL)**, and **简体中文 Chinese Simplified (`zh`)** across navigation, pages, buttons, filters, and the interactive Guide Book, persisted cleanly to SQLite.

## Previous Highlights from V4.2.4

- **Bulk Student Roster Import with Interactive Column Mapping**:
  - Upload any `.xlsx` or `.xlsm` student list directly from the **All Students Directory** or **Batches** page.
  - Pick worksheet and header row, then map columns interactively for **Student ID** (required), **Student Name** (required), **Batch / Class** (optional), and **Age** (optional).
  - Supports a fallback batch option (auto-creates missing batches if referenced in the Excel sheet or fallback field) and displays a live mapped preview before committing.

- **Custom Student Sequence Ordering in Batches**:
  - Arrange students inside any batch into any custom sequence (e.g., `1002, 1004, 1001, 1003`) using **drag-and-drop rows** or **Up/Down order buttons**, instead of being locked to sequential ID order.
  - Custom sequence saves automatically and persists across Batch Rosters, All Students batch views, Excel roster exports, and Excel Copy Matrix grids. Includes a **Reset Order** control anytime.

- **One-Click Batch Excel Copy Matrix**:
  - Dedicated **Excel Copy Matrix** view under **Batches & Classes** to copy an entire batch's **Absent, Takheer, Sabaq, Sabaqi, Manzil** (or custom category) counts formatted as tab-separated Excel cells (`\t` per column, `\n` per row).
  - Filter by **Today**, **Yesterday**, **Specific Date**, **Custom Date Range**, **Week**, **Month**, **Year**, or **All-Time Totals**.
  - Toggle **Student ID**, **Student Name**, **Header Row**, **Blank when 0**, **Rows = Students vs Rows = Categories** orientation, or copy **Category Cells Only** to paste directly beside existing names in Excel.

## Previous Highlights from V4.2.3

- **Dynamic Excel Report Generator with Native Charts & Graphs**:
  - Completely re-engineered spreadsheet generation using OpenPyXL native charting engines (`BarChart`, `PieChart`).
  - Embeds real, interactive column bar charts (`Category Issues Breakdown`, `Batch Comparative Performance`) and pie charts (`Issues Distribution`).
  - Added executive KPI summary cards (Total Sessions, Composite Score %, Islamic Grade, Attendance Rate %).
  - Dynamic `=SUM(...)` cell formulas so any modifications in Excel update totals and charts automatically in real-time.
  - Formatted with professional executive styles: navy headers (`#1E3A8A`), zebra striping (`#F8FAFC`), borders, and auto-fitted column widths.

- **Official PDF Report Downloads with Academy Branding**:
  - High-resolution, printable PDF transcripts and rosters powered by ReportLab.
  - Automatically embeds the custom uploaded logo (from App Settings) or default academy emblem.
  - Incorporates academy name and Arabic subtitle from App Settings into the official transcript header.
  - Features student profile information cards, summary category clearance tables, detailed session logs, two-pass page numbering ("Page X of Y"), and official signature/stamp verification blocks.

- **Multi-Student Category Collection in "Collect Student Report"**:
  - Added full multi-student collection view alongside the individual student report.
  - Filter students across any active category: **Absent (غیر حاضری)**, **Takheer (تاخیر)**, **Sabaq (سبق)**, **Sabaqi (سبقی)**, **Manzil (منزل)**, or custom categories.
  - Flexible timeframe filtering: **Today (آج)**, **Yesterday (کل)**, **Tomorrow**, **Specific Date**, **This Week**, **This Month**, **Custom Duration / Range**, or **All History**.
  - Batch / Class filtering for focused halaqah reviews.

- **One-Click Student ID Copying**:
  - **Copy All IDs (Comma)**: Instant 1-click clipboard copy of all collected student IDs (e.g. `102, 105, 108`) for fast pasting into SMS, WhatsApp, or broadcast systems.
  - **Copy List**: Newline-separated copy for easy pasting into spreadsheets or records.
  - **Individual Copy**: 1-click copy icon next to every student's ID number in the roster table.
  - Quick action to jump straight from any student in the collected roster to their full individual performance transcript.

- **Category Roster Exports**:
  - Export collected category rosters to dynamic `.xlsx` with top-student comparison charts.
  - Export collected category rosters to official `.pdf` with academy logo, metadata, and quick ID reference.

---

## Version Evolution & Comparison (V2.0 to V4.2.4)

| Version | Series Name | Architecture & UI | Core Capabilities Added | Key Differences Compared to V4.2.4 |
| :--- | :--- | :--- | :--- | :--- |
| **V2.0** | *Initial* | Legacy Tkinter | Basic Excel daily attendance parsing, fixed column structure, local database storage. | No custom classes, no React UI, no scoring, no charts, no brand customisation, fixed Excel layout only. |
| **V3.0** | *Muraja'ah* | Tkinter Native | Dynamic condition categories (Absent, Takheer, Sabaq, Sabaqi, Manzil), manual entry dialog, initial search. | No batch management, basic UI layouts, plain text report dump, no comparative analytics. |
| **V4.0** | *Itqan* | Tkinter High-Speed | SQLite WAL mode, multi-faceted filtering (Date, Day, Week, Month, Year, Date Range), bulk Excel export. | Plain text reports, no class grouping, static branding, no performance scoring index. |
| **V4.1** | *Hawiyyah* | Tkinter Custom | Custom institute name, Arabic subtitle, preset logo icons (`ن`, `📖`, `🕌`, `🌙`, `⭐`), custom image upload. | No batch/class grouping, no visual comparison charts, no composite scoring. |
| **V4.2.0** | *Nizam* | Tkinter Polished | Study batches/classes system, student batch assignments, 5-section segmented settings bar. | Canvas-only rendering, no timeframe progression tracking, no leaderboard ranking. |
| **V4.2.1** | *Basa'ir* | Tkinter + Canvas | Batch progress over time (Day, Week, Month, Year, All-Time), Canvas leaderboard, composite scoring (0–100%) with Islamic grade tiers, student streak row. | Tkinter frontend, lacked modern web animations, limited color picker customization. |
| **V4.2.2** | *Basa'ir (Final)* | React 19 + Tailwind v4 + WebView2 | Full React SPA overhaul, class-based dark/light mode toggle, 8-swatch accent palette picker + hex dropper, Help & Support web CTA, production hardening. | Static Excel export with no embedded charts, no PDF export capability, single student report lookup only. |
| **V4.2.3** | *Basa'ir Pro* | React 19 + Tailwind v4 + ReportLab + OpenPyXL Charts | Dynamic Excel reports with native Bar/Pie charts & formulas, Official PDF report generator with custom logo/branding, Multi-student category collection, One-click Student ID copying. | Sequential batch roster sorting only, no bulk student roster mapper, no Excel matrix clipboard copy. |
| **V4.2.4** | *Basa'ir Ultra* | React 19 + Tailwind v4 + ReportLab + OpenPyXL + Custom Sort | Bulk student roster Excel import with field mapping (ID, Name, Batch, Age), Custom drag-and-drop / arrow ordering inside batches, and Batch Excel Copy Matrix. | Lacked timeframe/range filtration on Batch Roster & Analytics views, no built-in Guide Book, English-only interface. |
| **V4.3** | **Basa'ir Final** | **React 19 + Tailwind v4 + Multi-Lang i18n (RTL/LTR) + SQLite** | **Batch & Analytics custom date-range filtration + direct Excel copy-paste**, **Searchable in-app Guide Book in Settings**, and **Full Multi-Language UI (English, Arabic, Urdu, Simplified Chinese)**. | **Final complete edition with full multi-lingual localization, built-in handbook, and end-to-end date filtration.** |

---

## Core Feature Highlights

### 1. Modern React Single-Page Application
- Powered by **React 19**, **Vite**, and **Tailwind CSS v4** packaged into a native Windows executable via Microsoft Edge WebView2 (`pywebview`).
- Instant view transitions, crisp typography, and fluid responsive cards.
- Full offline independence: zero internet connection required for daily operations.
- Legacy Tkinter desktop fallback available anytime via `python main.py --legacy`.

### 2. Study Batches & Classes Management
- Create and organize custom study circles, halaqahs, and academic classes with custom schedule descriptions.
- Side-by-side roster management with student search, bulk assignment, and one-click Excel roster export.

### 3. Timeframe Analytics & Comparative Leaderboards
- Real-time aggregate calculation across 5 configurable timeframes: **Today**, **This Week**, **This Month**, **This Year**, and **All-Time**.
- **Score Leaderboard Bar Chart**: Ranks batches by performance index with medals (🥇, 🥈, 🥉), percentage scores, and Islamic grade tiers:
  - `Mumtaz ممتاز` ($\ge 90\%$) — Emerald Green
  - `Jayyid Jiddan جید جداً` ($\ge 80\%$) — Indigo Blue
  - `Jayyid جید` ($\ge 70\%$) — Amber
  - `Maqbool مقبول` ($\ge 60\%$) — Orange
  - `Needs Attention` ($< 60\%$) — Rose Red
- **Category Breakdown Comparison**: Grouped horizontal bars comparing absence, takheer, sabaq, sabaqi, and manzil issues across all active batches.

### 4. Visual Student Performance Profile & Category Collection
- **Score & Grade Card**: Highlights student's composite score percentage and Islamic achievement badge.
- **5 Category KPI Cards**: Visual clearance rates for Attendance, Punctuality, Sabaq, Sabaqi, and Manzil.
- **20-Day Interactive Activity Streak**: Color-coded session timeline with dates and day labels.
- **Multi-Student Category Collection**: Gather all students with issues in any category for any date or custom duration with 1-click ID copy.

### 5. Automated Dynamic Excel & PDF Processing
- **Dynamic Excel Generation**: Native embedded Bar and Pie charts, KPI summary blocks, and dynamic formulas.
- **Official PDF Generation**: Custom logo, institute title, official transcript styling, and verification signatures.
- **Import Daily Sheet**: Automated extraction of daily teacher attendance workbooks (`.xlsx` or `.xlsm`) with live server parse preview, counts breakdown, and date override.

---

## Important Data Storage Location
When running as a packaged Windows EXE, data is stored locally and securely at:
`%LOCALAPPDATA%\Noor-ul-Hifz\student_logs.db`

All records remain 100% offline, private, and protected on your local computer.

---

## Downloads & Distribution
- **Windows Setup Installer**: [`release/Noor-ul-Hifz-Setup-4.3.exe`](file:///f:/Projects/Python_Projects/Noor-ul-Hifz%20Setup/release/Noor-ul-Hifz-Setup-4.3.exe)
- **Standalone Portable Zip**: [`release/Noor-ul-Hifz-Setup-4.3.zip`](file:///f:/Projects/Python_Projects/Noor-ul-Hifz%20Setup/release/Noor-ul-Hifz-Setup-4.3.zip)
