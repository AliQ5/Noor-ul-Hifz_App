# Noor-ul-Hifz V4.2.2 — Production Release (Basa'ir Series / بصائر)

Official production-ready release of **Noor-ul-Hifz**: Modern Qur'an memorization monitoring, study class management, batch comparative analytics, and daily reporting system powered by an embedded React single-page interface and an offline SQLite backend.

Help & Support Website: [https://noorulhifz.netlify.app/](https://noorulhifz.netlify.app/)

## What's New in V4.2.2
- **Clean Neutral Top Header**:
  - Removed author attribution from the user-facing UI for a clean institute-ready presentation.
  - Added dedicated **Help & Support** button linking to [https://noorulhifz.netlify.app/](https://noorulhifz.netlify.app/).
- **Class-Based Dark/Light Mode Fix**:
  - Added `@custom-variant dark (&:where(.dark, .dark *));` to Tailwind CSS v4, guaranteeing instant visual switching between Light Mode (Slate canvas) and Dark Mode (Obsidian) regardless of operating system preferences.
- **Brand Accent Color Picker & Live Palette Preview**:
  - 8 curated Islamic preset swatches (Royal Blue, Cobalt, Teal, Emerald, Purple, Rose, Amber, Slate).
  - Custom Hex input with HTML5 color dropper tool.
  - Live preview widget showing dynamic button, pill, progress bar, and active navigation styles.
- **Production Hardening & Automated Testing**:
  - Validated with an automated 57-point brutal test suite covering database schema, WAL mode, settings persistence, category CRUD, batch rosters, duplicate prevention, Excel import/export pipelines, composite scoring calculations, and GUI fallbacks.

## Downloads
- `Noor-ul-Hifz-Setup-4.2.2.exe` — Windows Inno Setup installer
- `Noor-ul-Hifz-Setup-4.2.2.zip` — Standalone portable Windows executable
