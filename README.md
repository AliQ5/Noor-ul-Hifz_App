# نور الحفظ — Noor-ul-Hifz V4.2.2 (Basa'ir Series / بصائر)

Official production-ready release of **Noor-ul-Hifz**: Modern Qur'an memorization monitoring, study class management, batch comparative analytics, and daily reporting system powered by an embedded React single-page interface and an offline SQLite backend.

Help & Support: [https://noorulhifz.netlify.app/](https://noorulhifz.netlify.app/)

---

## What's New in Production Release V4.2.2

- **Production UI Polish & Clean Navigation**:
  - Removed author attribution from the front of the application for a neutral, institute-first experience (metadata preserved in underlying files).
  - Added clean **Help & Support** button in the top navigation header linking directly to [https://noorulhifz.netlify.app/](https://noorulhifz.netlify.app/).
- **Class-Based Dark/Light Mode Fix**:
  - Configured custom class variant `@custom-variant dark (&:where(.dark, .dark *));` for Tailwind CSS v4 to guarantee instant, seamless switching between crisp Light Mode (Slate canvas) and deep Dark Mode (Obsidian) regardless of system OS settings.
- **Brand Accent Color Picker & Live Palette Preview**:
  - 8 curated Islamic preset swatches (Royal Blue, Cobalt, Teal, Emerald, Purple, Rose, Amber, Slate).
  - Custom Hex input with HTML5 color dropper tool.
  - Live preview widget showing dynamic button, pill, progress bar, and active navigation styles.
- **Production Test Suite**:
  - Rigorously validated with an automated 57-point test suite covering database transactions, backup generation, category CRUD, batch rosters, duplicate prevention, Excel import/export pipelines, composite scoring calculations, and GUI fallbacks.

---

## Version Evolution & Comparison (V2.0 to V4.2.2)

| Version | Series Name | Architecture & UI | Core Capabilities Added | Key Differences Compared to V4.2.2 |
| :--- | :--- | :--- | :--- | :--- |
| **V2.0** | *Initial* | Legacy Tkinter | Basic Excel daily attendance parsing, fixed column structure, local database storage. | No custom classes, no React UI, no scoring, no charts, no brand customisation, fixed Excel layout only. |
| **V3.0** | *Muraja'ah* | Tkinter Native | Dynamic condition categories (Absent, Takheer, Sabaq, Sabaqi, Manzil), manual entry dialog, initial search. | No batch management, basic UI layouts, plain text report dump, no comparative analytics. |
| **V4.0** | *Itqan* | Tkinter High-Speed | SQLite WAL mode, multi-faceted filtering (Date, Day, Week, Month, Year, Date Range), bulk Excel export. | Plain text reports, no class grouping, static branding, no performance scoring index. |
| **V4.1** | *Hawiyyah* | Tkinter Custom | Custom institute name, Arabic subtitle, preset logo icons (`ن`, `📖`, `🕌`, `🌙`, `⭐`), custom image upload. | No batch/class grouping, no visual comparison charts, no composite scoring. |
| **V4.2.0** | *Nizam* | Tkinter Polished | Study batches/classes system, student batch assignments, 5-section segmented settings bar. | Canvas-only rendering, no timeframe progression tracking, no leaderboard ranking. |
| **V4.2.1** | *Basa'ir* | Tkinter + Canvas | Batch progress over time (Day, Week, Month, Year, All-Time), Canvas leaderboard, composite scoring (0–100%) with Islamic grade tiers, student streak row. | Tkinter frontend, lacked modern web animations, limited color picker customization. |
| **V4.2.2** | **Basa'ir (Final)** | **React 19 + Tailwind v4 + WebView2** | **Full React SPA overhaul**, class-based dark/light mode toggle, 8-swatch accent palette picker + hex dropper, Help & Support web CTA, production hardening. | **Fastest, cleanest, and most customizable release to date. Complete modern desktop webview app with offline SQLite backend.** |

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

### 4. Visual Student Performance Profile
- **Score & Grade Card**: Highlights student's composite score percentage and Islamic achievement badge.
- **5 Category KPI Cards**: Visual clearance rates for Attendance, Punctuality, Sabaq, Sabaqi, and Manzil.
- **20-Day Interactive Activity Streak**: Color-coded session timeline (Green for clean day, Amber for takheer, Red for absence/miss) with dates and day labels.

### 5. Automated Excel Processing & Exports
- **Import Daily Sheet**: Automated extraction of daily teacher attendance workbooks (`.xlsx` or `.xlsm`) with live server parse preview, counts breakdown, and date override.
- **Export Capabilities**:
  - Filtered batch roster reports (`.xlsx`)
  - Batch comparative analytics spreadsheets (`.xlsx`)
  - Individual student performance reports (`.xlsx`)
  - Complete multi-category student directory totals (`.xlsx`)

---

## Important Data Storage Location
When running as a packaged Windows EXE, data is stored locally and securely at:
`%LOCALAPPDATA%\Noor-ul-Hifz\student_logs.db`

All records remain 100% offline, private, and protected on your local computer.

---

## Downloads & Distribution
- **Windows Setup Installer**: [`release/Noor-ul-Hifz-Setup-4.2.2.exe`](file:///f:/Projects/Python_Projects/Noor-ul-Hifz%20Setup/release/Noor-ul-Hifz-Setup-4.2.2.exe)
- **Standalone Portable Zip**: [`release/Noor-ul-Hifz-Setup-4.2.2.zip`](file:///f:/Projects/Python_Projects/Noor-ul-Hifz%20Setup/release/Noor-ul-Hifz-Setup-4.2.2.zip)
