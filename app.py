import sqlite3, re, os, sys, shutil, logging, tempfile
from pathlib import Path
from datetime import datetime, date, timedelta
import tkinter as tk
from tkinter import ttk, filedialog, messagebox
from openpyxl import load_workbook, Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.chart import BarChart, PieChart, LineChart, Reference
from openpyxl.utils import get_column_letter

try:
    from PIL import Image, ImageTk
    PIL_AVAILABLE = True
except ImportError:
    PIL_AVAILABLE = False

try:
    from reportlab.lib.pagesizes import A4, letter
    from reportlab.lib import colors
    from reportlab.pdfgen import canvas
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image as RLImage, KeepTogether, HRFlowable
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    REPORTLAB_AVAILABLE = True
except ImportError:
    REPORTLAB_AVAILABLE = False

APP_DIR = Path(__file__).resolve().parent

def app_data_dir():
    # PyInstaller --onefile extracts to temporary folder; persist in AppData
    if getattr(sys, 'frozen', False):
        root = Path(os.environ.get('LOCALAPPDATA') or Path.home() / 'AppData' / 'Local')
        return root / 'Noor-ul-Hifz'
    return APP_DIR / 'data'

DATA_DIR = app_data_dir()
DB_PATH  = DATA_DIR / 'student_logs.db'
LOG_DIR  = DATA_DIR / 'logs'
LOG_PATH = LOG_DIR  / 'app.log'
BRANDING_DIR = DATA_DIR / 'branding'
try:
    BRANDING_DIR.mkdir(parents=True, exist_ok=True)
except Exception:
    pass

DEFAULT_ICON_PRESETS = [
    ('ن', 'Classic Noon (ن)'),
    ('📖', 'Holy Quran / Book (📖)'),
    ('🕌', 'Masjid / Mosque (🕌)'),
    ('🌙', 'Crescent Moon (🌙)'),
    ('⭐', 'Noor Star (⭐)'),
]

DEFAULT_CATEGORIES = [
    ('absent',  'غیر حاضری',    0, 4, 7),
    ('takheer', 'تاخیر',        1, 11, 22),
    ('sabaq',   'سبق کا ناغہ',  2, 26, 39),
    ('sabaqi',  'سبقی کا ناغہ', 3, 43, 54),
    ('manzil',  'منزل کا ناغہ', 4, 58, 69),
]

DEFAULT_IMPORT_SETTINGS = {
    'sheet_name':          'یومیہ رپورٹ',
    'date_cell':           'G1',
    'id_columns':          'B,F',
    'name_columns':        'C,G',
    'theme_mode':          'light',
    'accent_color':        '#4776D8',
    'font_scale':          'normal',
    'language':            'en',
    'app_name':            'Noor-ul-Hifz',
    'app_subtitle':        'نور الحفظ',
    'app_icon_type':       'preset',        # 'preset', 'custom_text', 'custom_image'
    'app_icon_preset':     'ن',
    'app_icon_text':       'ن',
    'app_icon_image_path': '',
}

ACCENT_PRESETS = [
    ('Classic Blue', '#4776D8'),
    ('Ocean Teal',   '#0D9488'),
    ('Emerald',      '#10B981'),
    ('Royal Violet', '#7C3AED'),
    ('Crimson Rose', '#E11D48'),
    ('Warm Amber',   '#D97706'),
    ('Slate Indigo', '#4F46E5'),
    ('Obsidian',     '#334155'),
]

# ── Color Utilities ──────────────────────────────────────────────

def hex_to_rgb(hex_str):
    hex_str = hex_str.lstrip('#')
    if len(hex_str) == 3:
        hex_str = ''.join(c * 2 for c in hex_str)
    return tuple(int(hex_str[i:i+2], 16) for i in (0, 2, 4))

def rgb_to_hex(rgb):
    return '#{:02X}{:02X}{:02X}'.format(*(max(0, min(255, int(v))) for v in rgb))

def blend_colors(c1_hex, c2_hex, weight=0.5):
    """Blend c1 into c2 with weight in [0, 1]."""
    try:
        r1, g1, b1 = hex_to_rgb(c1_hex)
        r2, g2, b2 = hex_to_rgb(c2_hex)
        return rgb_to_hex((
            r1 * weight + r2 * (1 - weight),
            g1 * weight + g2 * (1 - weight),
            b1 * weight + b2 * (1 - weight)
        ))
    except Exception:
        return c1_hex

def darken(hex_str, factor=0.2):
    try:
        r, g, b = hex_to_rgb(hex_str)
        return rgb_to_hex((r * (1 - factor), g * (1 - factor), b * (1 - factor)))
    except Exception:
        return hex_str

def lighten(hex_str, factor=0.2):
    try:
        r, g, b = hex_to_rgb(hex_str)
        return rgb_to_hex((r + (255 - r) * factor, g + (255 - g) * factor, b + (255 - b) * factor))
    except Exception:
        return hex_str

def get_theme_palette(mode='light', accent='#4776D8'):
    if not re.match(r'^#[0-9A-Fa-f]{6}$', accent):
        accent = '#4776D8'

    if mode == 'dark':
        acc = lighten(accent, 0.15)
        return {
            'bg': '#0B0F17',
            'surface': '#131B26',
            'surface2': '#1C2636',
            'border': '#223043',
            'border_subtle': '#1B2433',
            'text': '#F8FAFC',
            'muted': '#94A3B8',
            'accent': acc,
            'accent_dark': darken(acc, 0.2),
            'accent_soft': blend_colors(acc, '#131B26', 0.18),
            'accent_text': '#FFFFFF',
            'success': '#10B981',
            'danger': '#F43F5E',
            'warning': '#F59E0B',
            'sidebar': '#090D14',
            'sidebar_hover': '#161F2E',
            'sidebar_active': blend_colors(acc, '#131B26', 0.24),
            'table_head': '#0F1622',
            'row_even': '#131B26',
            'row_odd': '#101721',
            'chip': '#1E293B',
            'chip_text': '#F8FAFC',
            'ink_soft': '#2A3646',
            'is_dark': True
        }
    else:
        return {
            'bg': '#F8FAFC',
            'surface': '#FFFFFF',
            'surface2': '#F1F5F9',
            'border': '#E2E8F0',
            'border_subtle': '#EDF2F7',
            'text': '#0F172A',
            'muted': '#64748B',
            'accent': accent,
            'accent_dark': darken(accent, 0.2),
            'accent_soft': blend_colors(accent, '#FFFFFF', 0.12),
            'accent_text': '#FFFFFF',
            'success': '#059669',
            'danger': '#E11D48',
            'warning': '#D97706',
            'sidebar': '#FFFFFF',
            'sidebar_hover': '#F1F5F9',
            'sidebar_active': blend_colors(accent, '#FFFFFF', 0.12),
            'table_head': '#F8FAFC',
            'row_even': '#FFFFFF',
            'row_odd': '#F8FAFC',
            'chip': '#F1F5F9',
            'chip_text': '#334155',
            'ink_soft': '#E2E8F0',
            'is_dark': False
        }

FONT_SCALES = {
    'small':  {'base': 9,  'title': 14, 'heading': 11, 'stat': 18, 'nav': 9},
    'normal': {'base': 10, 'title': 16, 'heading': 12, 'stat': 20, 'nav': 10},
    'large':  {'base': 11, 'title': 18, 'heading': 13, 'stat': 22, 'nav': 11},
}

# ── Logging ──────────────────────────────────────────────────────

def setup_logging():
    try:
        LOG_DIR.mkdir(parents=True, exist_ok=True)
        logging.basicConfig(
            filename=str(LOG_PATH), level=logging.ERROR,
            format='%(asctime)s %(levelname)s: %(message)s',
            datefmt='%Y-%m-%d %H:%M:%S')
    except Exception:
        pass

def log_error(context, exc):
    try:
        logging.exception('[%s] %s: %s', context, type(exc).__name__, exc)
    except Exception:
        pass
    return f'{context}: {type(exc).__name__}: {exc}'

# ── Helpers ──────────────────────────────────────────────────────

def norm(v):
    if v is None:
        return ''
    s = str(v).strip()
    return s[:-2] if re.fullmatch(r'-?\d+\.0', s) else s

def conn():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(DB_PATH, timeout=10.0)
    c.row_factory = sqlite3.Row
    c.execute('PRAGMA foreign_keys = ON')
    c.execute('PRAGMA journal_mode = WAL')
    return c

# ── Database initialisation ──────────────────────────────────────

DB_VERSION = 4

def init_db():
    with conn() as c:
        c.execute('CREATE TABLE IF NOT EXISTS db_version(version INTEGER NOT NULL)')
        row = c.execute('SELECT version FROM db_version').fetchone()
        if not row:
            c.execute('INSERT INTO db_version(version) VALUES(?)', (DB_VERSION,))

        c.execute('''CREATE TABLE IF NOT EXISTS daily_logs(
            log_date TEXT, student_id TEXT, student_name TEXT DEFAULT '',
            absent INTEGER DEFAULT 0, takheer INTEGER DEFAULT 0,
            sabaq INTEGER DEFAULT 0, sabaqi INTEGER DEFAULT 0,
            manzil INTEGER DEFAULT 0, created_at TEXT,
            PRIMARY KEY(log_date, student_id))''')

        c.execute('''CREATE TABLE IF NOT EXISTS students(
            student_id TEXT PRIMARY KEY, student_name TEXT DEFAULT '',
            batch_name TEXT DEFAULT '', age TEXT DEFAULT '',
            sort_order INTEGER DEFAULT 0, updated_at TEXT)''')

        c.execute('''CREATE TABLE IF NOT EXISTS batches(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT UNIQUE NOT NULL,
            description TEXT DEFAULT '',
            created_at TEXT)''')

        # Ensure students table has batch_name, age, and sort_order columns if created earlier
        student_cols = {info[1] for info in c.execute('PRAGMA table_info(students)').fetchall()}
        if 'batch_name' not in student_cols:
            c.execute('ALTER TABLE students ADD COLUMN batch_name TEXT DEFAULT ""')
        if 'age' not in student_cols:
            c.execute('ALTER TABLE students ADD COLUMN age TEXT DEFAULT ""')
        if 'sort_order' not in student_cols:
            c.execute('ALTER TABLE students ADD COLUMN sort_order INTEGER DEFAULT 0')
        c.execute('CREATE INDEX IF NOT EXISTS idx_students_batch ON students(batch_name)')
        c.execute('CREATE INDEX IF NOT EXISTS idx_students_sort ON students(batch_name, sort_order)')

        c.execute('''CREATE TABLE IF NOT EXISTS categories(
            key TEXT PRIMARY KEY, label TEXT NOT NULL,
            sort_order INTEGER DEFAULT 0,
            start_row INTEGER DEFAULT 0, end_row INTEGER DEFAULT 0,
            active INTEGER DEFAULT 1, created_at TEXT)''')

        c.execute('''CREATE TABLE IF NOT EXISTS app_settings(
            key TEXT PRIMARY KEY, value TEXT)''')

        # V4 Performance Optimization Indexes
        c.execute('CREATE INDEX IF NOT EXISTS idx_daily_logs_date ON daily_logs(log_date)')
        c.execute('CREATE INDEX IF NOT EXISTS idx_daily_logs_sid ON daily_logs(student_id)')
        c.execute('CREATE INDEX IF NOT EXISTS idx_daily_logs_sid_date ON daily_logs(student_id, log_date)')

        # Seed categories if table is empty
        if not c.execute('SELECT COUNT(*) n FROM categories').fetchone()['n']:
            now = datetime.now().isoformat(timespec='seconds')
            for key, label, order, sr, er in DEFAULT_CATEGORIES:
                c.execute('''INSERT INTO categories
                    (key,label,sort_order,start_row,end_row,active,created_at)
                    VALUES(?,?,?,?,?,1,?)''', (key, label, order, sr, er, now))

        # Seed default settings
        for k, v in DEFAULT_IMPORT_SETTINGS.items():
            c.execute('INSERT OR IGNORE INTO app_settings(key,value) VALUES(?,?)', (k, v))

        # Ensure daily_logs has columns for all categories
        existing = {info[1] for info in c.execute('PRAGMA table_info(daily_logs)').fetchall()}
        for cat in c.execute('SELECT key FROM categories').fetchall():
            if cat['key'] not in existing:
                c.execute(f'ALTER TABLE daily_logs ADD COLUMN "{cat["key"]}" INTEGER DEFAULT 0')

        if row and row['version'] < DB_VERSION:
            c.execute('UPDATE db_version SET version=?', (DB_VERSION,))
    seed_sample_records_if_empty()

def migrate_legacy_db():
    if not getattr(sys, 'frozen', False):
        return None
    legacy = APP_DIR / 'data' / 'student_logs.db'
    if legacy.exists() and not DB_PATH.exists():
        try:
            DB_PATH.parent.mkdir(parents=True, exist_ok=True)
            DB_PATH.write_bytes(legacy.read_bytes())
        except Exception as exc:
            return log_error('migrate_legacy_db', exc)
    return None

# ── Category & Settings Helpers ──────────────────────────────────

def get_categories(active_only=True):
    q = 'SELECT * FROM categories'
    if active_only:
        q += ' WHERE active=1'
    q += ' ORDER BY sort_order'
    with conn() as c:
        return [dict(r) for r in c.execute(q).fetchall()]

def get_category_keys(active_only=True):
    return [cat['key'] for cat in get_categories(active_only)]

def get_category_labels(active_only=True):
    return {cat['key']: cat['label'] for cat in get_categories(active_only)}

def add_category(key, label, start_row=0, end_row=0):
    key = re.sub(r'[^a-z0-9_]', '_', key.lower().strip())
    if not key:
        raise ValueError('Category key cannot be empty.')
    reserved = {'log_date','student_id','student_name','created_at',
                'key','label','value','version','active','sort_order',
                'start_row','end_row','updated_at'}
    if key in reserved:
        raise ValueError(f'"{key}" is a reserved name.')
    with conn() as c:
        existing = c.execute('SELECT * FROM categories WHERE key=?', (key,)).fetchone()
        if existing:
            c.execute('UPDATE categories SET active=1,label=?,start_row=?,end_row=? WHERE key=?',
                      (label, start_row, end_row, key))
        else:
            mx = c.execute('SELECT COALESCE(MAX(sort_order),0) m FROM categories').fetchone()['m']
            now = datetime.now().isoformat(timespec='seconds')
            c.execute('''INSERT INTO categories(key,label,sort_order,start_row,end_row,active,created_at)
                VALUES(?,?,?,?,?,1,?)''', (key, label, mx + 1, start_row, end_row, now))
        cols = {info[1] for info in c.execute('PRAGMA table_info(daily_logs)').fetchall()}
        if key not in cols:
            c.execute(f'ALTER TABLE daily_logs ADD COLUMN "{key}" INTEGER DEFAULT 0')
    return key

def deactivate_category(key):
    with conn() as c:
        n = c.execute('SELECT COUNT(*) n FROM categories WHERE active=1').fetchone()['n']
        if n <= 1:
            raise ValueError('Cannot remove the last active category.')
        c.execute('UPDATE categories SET active=0 WHERE key=?', (key,))

def update_category(key, **kw):
    with conn() as c:
        for col in ('label', 'start_row', 'end_row', 'active', 'sort_order'):
            if col in kw and kw[col] is not None:
                c.execute(f'UPDATE categories SET {col}=? WHERE key=?', (kw[col], key))

def get_app_settings():
    with conn() as c:
        st = {r['key']: r['value'] for r in c.execute('SELECT * FROM app_settings').fetchall()}
    # Fill defaults
    for k, v in DEFAULT_IMPORT_SETTINGS.items():
        if k not in st:
            st[k] = v
    return st

def save_app_setting(key, value):
    with conn() as c:
        c.execute('INSERT OR REPLACE INTO app_settings(key,value) VALUES(?,?)', (key, str(value)))

def get_branding_logo_path():
    """Returns local path to custom or default branding logo, converted to PNG if needed for ReportLab/PDF."""
    settings = get_app_settings()
    custom_path = settings.get('app_icon_image_path', '').strip()
    if custom_path and Path(custom_path).exists():
        p = Path(custom_path)
        if p.suffix.lower() in ('.png', '.jpg', '.jpeg'):
            return str(p)
        try:
            if PIL_AVAILABLE:
                im = Image.open(p)
                tmp = tempfile.NamedTemporaryFile(suffix='.png', delete=False)
                im.convert('RGBA').save(tmp.name, format='PNG')
                return tmp.name
        except Exception:
            pass

    ico_path = APP_DIR / 'icon.ico'
    if ico_path.exists():
        try:
            if PIL_AVAILABLE:
                im = Image.open(ico_path)
                tmp = tempfile.NamedTemporaryFile(suffix='.png', delete=False)
                im.convert('RGBA').save(tmp.name, format='PNG')
                return tmp.name
        except Exception:
            pass

    hero_path = APP_DIR / 'frontend' / 'src' / 'assets' / 'hero.png'
    if hero_path.exists():
        return str(hero_path)

    return None

if REPORTLAB_AVAILABLE:
    class NumberedCanvas(canvas.Canvas):
        """Two-pass ReportLab Canvas that prints 'Page X of Y' and official footer."""
        def __init__(self, *args, **kwargs):
            super().__init__(*args, **kwargs)
            self._saved_page_states = []

        def showPage(self):
            self._saved_page_states.append(dict(self.__dict__))
            self._startPage()

        def save(self):
            num_pages = len(self._saved_page_states)
            for state in self._saved_page_states:
                self.__dict__.update(state)
                self.draw_page_decorations(num_pages)
                super().showPage()
            super().save()

        def draw_page_decorations(self, page_count):
            self.saveState()
            self.setFont('Helvetica', 8)
            self.setFillColor(colors.HexColor('#64748B'))
            self.setStrokeColor(colors.HexColor('#CBD5E1'))
            self.setLineWidth(0.5)
            self.line(36, 32, A4[0] - 36, 32)
            self.drawString(36, 20, 'Noor-ul-Hifz V4.3 • Official Academic Performance Record')
            page_text = f'Page {self._pageNumber} of {page_count}'
            self.drawRightString(A4[0] - 36, 20, page_text)
            self.restoreState()

def seed_sample_records_if_empty():
    """Ensures fresh installations have realistic demo data ready for instant report generation."""
    with conn() as c:
        today_str = date.today().isoformat()
        cnt = c.execute('SELECT COUNT(*) n FROM daily_logs WHERE log_date=?', (today_str,)).fetchone()['n']
        if cnt == 0:
            yesterday_str = (date.today() - timedelta(days=1)).isoformat()
            prev2_str = (date.today() - timedelta(days=2)).isoformat()
            now = datetime.now().isoformat(timespec='seconds')

            # Ensure sample batches exist
            c.execute('INSERT OR IGNORE INTO batches(name, description, created_at) VALUES (?, ?, ?)',
                      ('Hifz Morning (حفظ صبح)', 'Morning Qur\'an Memorization Class', now))
            c.execute('INSERT OR IGNORE INTO batches(name, description, created_at) VALUES (?, ?, ?)',
                      ('Nazira Evening (ناظرہ شام)', 'Evening Foundation & Recitation Class', now))

            sample_students = [
                ('101', 'Muhammad Ahmad (محمد احمد)', 'Hifz Morning (حفظ صبح)'),
                ('102', 'Abdullah Khan (عبداللہ خان)', 'Hifz Morning (حفظ صبح)'),
                ('103', 'Zaid Ali (زید علی)', 'Hifz Morning (حفظ صبح)'),
                ('104', 'Hamza Tariq (حمزہ طارق)', 'Hifz Morning (حفظ صبح)'),
                ('105', 'Usman Ghani (عثمان غنی)', 'Hifz Morning (حفظ صبح)'),
                ('106', 'Bilal Hassan (بلال حسن)', 'Nazira Evening (ناظرہ شام)'),
                ('107', 'Abdur Rahman (عبدالرحمن)', 'Nazira Evening (ناظرہ شام)'),
                ('108', 'Ibrahim Qasim (ابراہیم قاسم)', 'Nazira Evening (ناظرہ شام)'),
                ('109', 'Talha Zubair (طلحہ زبیر)', 'Nazira Evening (ناظرہ شام)'),
                ('110', 'Omar Farooq (عمر فاروق)', 'Nazira Evening (ناظرہ شام)'),
            ]
            for sid, sname, bname in sample_students:
                c.execute('INSERT OR IGNORE INTO students(student_id, student_name, batch_name, updated_at) VALUES (?, ?, ?, ?)',
                          (sid, sname, bname, now))

            sample_logs = [
                # Today (Absent: 102, 105, 108 | Takheer: 103, 107 | Sabaq: 104)
                (today_str, '101', 'Muhammad Ahmad (محمد احمد)', 0, 0, 0, 0, 0),
                (today_str, '102', 'Abdullah Khan (عبداللہ خان)', 1, 0, 0, 0, 0),
                (today_str, '103', 'Zaid Ali (زید علی)', 0, 1, 0, 0, 0),
                (today_str, '104', 'Hamza Tariq (حمزہ طارق)', 0, 0, 1, 0, 0),
                (today_str, '105', 'Usman Ghani (عثمان غنی)', 1, 0, 0, 0, 0),
                (today_str, '106', 'Bilal Hassan (بلال حسن)', 0, 0, 0, 0, 0),
                (today_str, '107', 'Abdur Rahman (عبدالرحمن)', 0, 1, 0, 0, 0),
                (today_str, '108', 'Ibrahim Qasim (ابراہیم قاسم)', 1, 0, 0, 0, 0),
                (today_str, '109', 'Talha Zubair (طلحہ زبیر)', 0, 0, 0, 0, 0),
                (today_str, '110', 'Omar Farooq (عمر فاروق)', 0, 0, 0, 0, 0),

                # Yesterday
                (yesterday_str, '101', 'Muhammad Ahmad (محمد احمد)', 0, 0, 0, 0, 0),
                (yesterday_str, '102', 'Abdullah Khan (عبداللہ خان)', 0, 1, 0, 0, 0),
                (yesterday_str, '103', 'Zaid Ali (زید علی)', 0, 0, 0, 0, 0),
                (yesterday_str, '104', 'Hamza Tariq (حمزہ طارق)', 0, 0, 0, 0, 0),
                (yesterday_str, '105', 'Usman Ghani (عثمان غنی)', 1, 0, 0, 0, 0),
                (yesterday_str, '106', 'Bilal Hassan (بلال حسن)', 0, 0, 1, 0, 0),
                (yesterday_str, '107', 'Abdur Rahman (عبدالرحمن)', 0, 0, 0, 0, 0),
                (yesterday_str, '108', 'Ibrahim Qasim (ابراہیم قاسم)', 0, 0, 0, 0, 0),
                (yesterday_str, '109', 'Talha Zubair (طلحہ زبیر)', 1, 0, 0, 0, 0),
                (yesterday_str, '110', 'Omar Farooq (عمر فاروق)', 0, 0, 0, 0, 0),

                # 2 Days Ago
                (prev2_str, '101', 'Muhammad Ahmad (محمد احمد)', 0, 0, 0, 0, 0),
                (prev2_str, '102', 'Abdullah Khan (عبداللہ خان)', 0, 0, 0, 0, 0),
                (prev2_str, '103', 'Zaid Ali (زید علی)', 1, 0, 0, 0, 0),
                (prev2_str, '104', 'Hamza Tariq (حمزہ طارق)', 0, 0, 0, 0, 0),
                (prev2_str, '105', 'Usman Ghani (عثمان غنی)', 0, 1, 0, 0, 0),
                (prev2_str, '106', 'Bilal Hassan (بلال حسن)', 0, 0, 0, 0, 0),
                (prev2_str, '107', 'Abdur Rahman (عبدالرحمن)', 0, 0, 0, 0, 0),
                (prev2_str, '108', 'Ibrahim Qasim (ابراہیم قاسم)', 1, 0, 0, 0, 0),
                (prev2_str, '109', 'Talha Zubair (طلحہ زبیر)', 0, 0, 0, 0, 0),
                (prev2_str, '110', 'Omar Farooq (عمر فاروق)', 0, 0, 0, 0, 0),
            ]
            for lg in sample_logs:
                c.execute('''INSERT OR IGNORE INTO daily_logs
                    (log_date, student_id, student_name, absent, takheer, sabaq, sabaqi, manzil, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)''', (*lg, now))

# ── Filtering & Data Access ──────────────────────────────────────

def get_records_for_date(log_date):
    with conn() as c:
        return c.execute(
            'SELECT COUNT(*) n FROM daily_logs WHERE log_date=?', (log_date,)
        ).fetchone()['n']

def backup_database(dest_path=None):
    if not DB_PATH.exists():
        raise FileNotFoundError('No database file to back up.')
    if dest_path is None:
        ts = datetime.now().strftime('%Y%m%d_%H%M%S')
        dest_path = DB_PATH.parent / f'student_logs_backup_{ts}.db'
    shutil.copy2(DB_PATH, dest_path)
    return Path(dest_path)

def optimize_database():
    """Runs VACUUM and ANALYZE to reclaim disk space and rebuild SQLite indices."""
    with conn() as c:
        c.execute('PRAGMA optimize')
        c.execute('VACUUM')
        c.execute('ANALYZE')

def checkpoint_wal():
    """Truncates SQLite WAL file, merging pending transactions into the main database file."""
    with conn() as c:
        c.execute('PRAGMA wal_checkpoint(TRUNCATE)')

def get_database_stats():
    """Returns database size, record counts, and storage metrics."""
    with conn() as c:
        s_count = c.execute('SELECT COUNT(*) as n FROM students').fetchone()['n']
        l_count = c.execute('SELECT COUNT(*) as n FROM daily_logs').fetchone()['n']
        d_count = c.execute('SELECT COUNT(DISTINCT log_date) as n FROM daily_logs').fetchone()['n']
        b_count = c.execute('SELECT COUNT(*) as n FROM batches').fetchone()['n']
    file_size_kb = (DB_PATH.stat().st_size / 1024) if DB_PATH.exists() else 0.0
    return {
        'students': s_count,
        'logs': l_count,
        'days': d_count,
        'batches': b_count,
        'size_kb': file_size_kb,
        'path': str(DB_PATH.resolve())
    }

def delete_student_full(sid):
    with conn() as c:
        c.execute('DELETE FROM daily_logs WHERE student_id=?', (sid,))
        c.execute('DELETE FROM students WHERE student_id=?', (sid,))

def delete_student_logs(sid):
    with conn() as c:
        c.execute('DELETE FROM daily_logs WHERE student_id=?', (sid,))

def delete_single_log(sid, log_date):
    with conn() as c:
        c.execute('DELETE FROM daily_logs WHERE student_id=? AND log_date=?', (sid, log_date))

# ── Batches / Groups / Classes Data Access ───────────────────────

def get_batches():
    with conn() as c:
        return c.execute('''
            SELECT b.id, b.name, b.description, b.created_at,
                   COUNT(s.student_id) as student_count
            FROM batches b
            LEFT JOIN students s ON LOWER(s.batch_name) = LOWER(b.name)
            GROUP BY b.id, b.name, b.description, b.created_at
            ORDER BY b.name COLLATE NOCASE ASC
        ''').fetchall()

def get_batch_names():
    with conn() as c:
        rows = c.execute('SELECT name FROM batches ORDER BY name COLLATE NOCASE ASC').fetchall()
        return [r['name'] for r in rows]

def add_batch(name, description=''):
    name = name.strip()
    if not name:
        raise ValueError('Batch / Group name cannot be empty.')
    now = datetime.now().isoformat(timespec='seconds')
    with conn() as c:
        existing = c.execute('SELECT id FROM batches WHERE LOWER(name)=LOWER(?)', (name,)).fetchone()
        if existing:
            raise ValueError(f'Batch "{name}" already exists.')
        c.execute('INSERT INTO batches(name, description, created_at) VALUES(?,?,?)',
                  (name, description.strip(), now))

def update_batch(old_name, new_name, description=None):
    new_name = new_name.strip()
    if not new_name:
        raise ValueError('Batch / Group name cannot be empty.')
    with conn() as c:
        if old_name.lower() != new_name.lower():
            conflict = c.execute('SELECT id FROM batches WHERE LOWER(name)=LOWER(?)', (new_name,)).fetchone()
            if conflict:
                raise ValueError(f'Batch "{new_name}" already exists.')
        if description is not None:
            c.execute('UPDATE batches SET name=?, description=? WHERE LOWER(name)=LOWER(?)', (new_name, description.strip(), old_name))
        else:
            c.execute('UPDATE batches SET name=? WHERE LOWER(name)=LOWER(?)', (new_name, old_name))
        # Cascade update to students
        c.execute('UPDATE students SET batch_name=? WHERE LOWER(batch_name)=LOWER(?)', (new_name, old_name))

def delete_batch(name):
    with conn() as c:
        c.execute('DELETE FROM batches WHERE LOWER(name)=LOWER(?)', (name,))
        c.execute('UPDATE students SET batch_name="" WHERE LOWER(batch_name)=LOWER(?)', (name,))

def get_students_for_batch(batch_filter='all', search_query='', filter_mode='all', date_val=None, start_date=None, end_date=None, week=None, month=None, year=None, category_filter=''):
    cat_keys = get_category_keys()
    sums = ','.join(f'COALESCE(SUM(dl."{k}"),0) "{k}"' for k in cat_keys)
    q = search_query.strip().lower()
    where_clauses = []
    where_params = []

    if batch_filter == 'unassigned':
        where_clauses.append('(s.batch_name IS NULL OR TRIM(s.batch_name) = "")')
    elif batch_filter != 'all':
        where_clauses.append('LOWER(COALESCE(s.batch_name, "")) = LOWER(?)')
        where_params.append(batch_filter)

    if q:
        where_clauses.append('(LOWER(s.student_id) LIKE ? OR LOWER(s.student_name) LIKE ?)')
        where_params.extend([f'%{q}%', f'%{q}%'])

    date_clauses, date_params, _ = _resolve_timeframe_sql(
        filter_mode=filter_mode or 'all',
        date_val=date_val,
        start_date=start_date,
        end_date=end_date,
        week=week,
        month=month,
        year=year
    )
    join_date_sql = (' AND ' + ' AND '.join(date_clauses)) if date_clauses else ''

    having_sql = ''
    cat_f = (category_filter or '').strip()
    if cat_f and cat_f != 'all':
        if cat_f == 'any_issue' and cat_keys:
            sum_expr = ' + '.join(f'COALESCE(SUM(dl."{k}"),0)' for k in cat_keys)
            having_sql = f'HAVING ({sum_expr}) > 0'
        elif cat_f in cat_keys:
            having_sql = f'HAVING COALESCE(SUM(dl."{cat_f}"),0) > 0'

    where_sql = ('WHERE ' + ' AND '.join(where_clauses)) if where_clauses else ''
    order_sql = '''
        ORDER BY
            CASE WHEN COALESCE(s.sort_order, 0) > 0 THEN 0 ELSE 1 END ASC,
            COALESCE(s.sort_order, 0) ASC,
            CASE WHEN s.student_id GLOB '[0-9]*' THEN CAST(s.student_id AS INTEGER) ELSE 999999999 END ASC,
            s.student_id ASC
    '''

    sql = f'''
        SELECT s.student_id, s.student_name, COALESCE(s.batch_name, "") as batch_name,
               COALESCE(s.age, "") as age, COALESCE(s.sort_order, 0) as sort_order,
               COUNT(dl.log_date) as total_logs, {sums}
        FROM students s
        LEFT JOIN daily_logs dl ON dl.student_id = s.student_id {join_date_sql}
        {where_sql}
        GROUP BY s.student_id, s.student_name, s.batch_name, s.age, s.sort_order
        {having_sql}
        {order_sql}
    '''
    with conn() as c:
        return c.execute(sql, date_params + where_params).fetchall()

def reorder_batch_students(batch_name, ordered_student_ids):
    """Persist custom user-defined display sequence for students inside a batch."""
    if not ordered_student_ids:
        return
    now = datetime.now().isoformat(timespec='seconds')
    with conn() as c:
        idx = 1
        seen = set()
        for sid in ordered_student_ids:
            sid_s = str(sid).strip()
            if not sid_s or sid_s in seen:
                continue
            seen.add(sid_s)
            if batch_name and batch_name not in ('all', 'unassigned'):
                c.execute(
                    'UPDATE students SET sort_order=?, updated_at=? WHERE student_id=? AND LOWER(COALESCE(batch_name, ""))=LOWER(?)',
                    (idx, now, sid_s, batch_name)
                )
            else:
                c.execute(
                    'UPDATE students SET sort_order=?, updated_at=? WHERE student_id=?',
                    (idx, now, sid_s)
                )
            idx += 1

        # Ensure any remaining students in the batch (e.g. if filtered) sit cleanly after ordered list
        if batch_name and batch_name not in ('all', 'unassigned'):
            remaining = c.execute(
                'SELECT student_id FROM students WHERE LOWER(COALESCE(batch_name, ""))=LOWER(?) ORDER BY CASE WHEN COALESCE(sort_order,0)>0 THEN 0 ELSE 1 END, sort_order ASC, student_id ASC',
                (batch_name,)
            ).fetchall()
            for r in remaining:
                if r['student_id'] not in seen:
                    c.execute('UPDATE students SET sort_order=?, updated_at=? WHERE student_id=?', (idx, now, r['student_id']))
                    idx += 1

def reset_batch_order(batch_name):
    """Reset custom sort_order for students in a batch back to default sequence."""
    now = datetime.now().isoformat(timespec='seconds')
    with conn() as c:
        if batch_name and batch_name not in ('all', 'unassigned'):
            c.execute('UPDATE students SET sort_order=0, updated_at=? WHERE LOWER(COALESCE(batch_name, ""))=LOWER(?)', (now, batch_name))
        else:
            c.execute('UPDATE students SET sort_order=0, updated_at=?', (now,))

def inspect_student_excel(path, sheet_name=None, header_row=None):
    """Inspect an Excel file for bulk student roster import and auto-suggest column mappings."""
    wb = load_workbook(path, data_only=True)
    try:
        sheets = list(wb.sheetnames)
        if not sheets:
            raise ValueError('The Excel file contains no worksheets.')
        selected_sheet = sheet_name if (sheet_name and sheet_name in sheets) else sheets[0]
        ws = wb[selected_sheet]

        max_col = min(ws.max_column or 1, 30)
        max_row = ws.max_row or 0

        # Auto-detect header row in rows 1..5 if not explicitly supplied
        id_aliases = {'id', 'student id', 'student_id', 'studentid', 'roll', 'roll no', 'roll_no', 'reg no', 'شناختی نمبر', 'طالب علم نمبر', 'نمبر شمار'}
        name_aliases = {'name', 'student name', 'student_name', 'studentname', 'full name', 'fullname', 'نام', 'طالب علم کا نام', 'طالب علم'}
        batch_aliases = {'batch', 'batch name', 'batch_name', 'class', 'class name', 'group', 'grade', 'section', 'کلاس', 'درجہ', 'شعبہ', 'بیچ'}
        age_aliases = {'age', 'student age', 'years', 'عمر'}

        detected_header_row = 1
        if header_row is not None and int(header_row) >= 1:
            detected_header_row = int(header_row)
        else:
            for r in range(1, min(max_row, 6) + 1):
                hits = 0
                for c in range(1, max_col + 1):
                    val = norm(ws.cell(row=r, column=c).value).lower()
                    if not val:
                        continue
                    if (val in id_aliases or val in name_aliases or val in batch_aliases or val in age_aliases
                            or any(k in val for k in ['student id', 'student name', 'roll', 'batch', 'class', 'age', 'شناختی', 'نام', 'عمر'])):
                        hits += 1
                if hits >= 2:
                    detected_header_row = r
                    break

        columns = []
        suggested = {'student_id': '', 'student_name': '', 'batch_name': '', 'age': ''}
        for c in range(1, max_col + 1):
            col_letter = get_column_letter(c)
            hdr_val = norm(ws.cell(row=detected_header_row, column=c).value) if max_row >= detected_header_row else ''
            samples = []
            for r in range(detected_header_row + 1, min(max_row, detected_header_row + 5) + 1):
                sv = norm(ws.cell(row=r, column=c).value)
                if sv:
                    samples.append(sv)
            if not hdr_val and not samples:
                continue
            columns.append({
                'col_letter': col_letter,
                'col_index': c,
                'header': hdr_val or f'Column {col_letter}',
                'samples': samples[:3]
            })

            hl = hdr_val.lower()
            if not suggested['student_id'] and (hl in id_aliases or any(a in hl for a in ['student id', 'student_id', 'roll', 'شناختی'])):
                suggested['student_id'] = col_letter
            elif not suggested['student_name'] and (hl in name_aliases or any(a in hl for a in ['student name', 'student_name', 'full name', 'نام'])):
                suggested['student_name'] = col_letter
            elif not suggested['batch_name'] and (hl in batch_aliases or any(a in hl for a in ['batch', 'class', 'grade', 'section', 'کلاس', 'بیچ', 'شعبہ'])):
                suggested['batch_name'] = col_letter
            elif not suggested['age'] and (hl in age_aliases or any(a in hl for a in ['age', 'عمر'])):
                suggested['age'] = col_letter

        # Fallback suggestions if headers weren't explicit
        if not suggested['student_id'] and len(columns) >= 1:
            suggested['student_id'] = columns[0]['col_letter']
        if not suggested['student_name'] and len(columns) >= 2:
            suggested['student_name'] = columns[1]['col_letter']

        preview_rows = []
        start_data = detected_header_row + 1 if max_row > detected_header_row else 1
        for r in range(start_data, min(max_row, start_data + 14) + 1):
            row_obj = {'_row': r}
            has_any = False
            for col in columns:
                v = norm(ws.cell(row=r, column=col['col_index']).value)
                row_obj[col['col_letter']] = v
                if v:
                    has_any = True
            if has_any:
                preview_rows.append(row_obj)

        non_empty_rows = max(0, max_row - detected_header_row)
        return {
            'sheets': sheets,
            'selected_sheet': selected_sheet,
            'header_row': detected_header_row,
            'columns': columns,
            'suggested_mapping': suggested,
            'preview_rows': preview_rows,
            'estimated_rows': non_empty_rows,
        }
    finally:
        wb.close()

def bulk_import_students(path, mapping, sheet_name=None, header_row=1, has_headers=True, default_batch=''):
    """Import students in bulk using user-specified column mapping (ID, Name, optional Batch, optional Age)."""
    id_col = (mapping.get('student_id') or '').strip().upper()
    name_col = (mapping.get('student_name') or '').strip().upper()
    batch_col = (mapping.get('batch_name') or '').strip().upper()
    age_col = (mapping.get('age') or '').strip().upper()
    def_batch = (default_batch or '').strip()

    if not id_col or not name_col:
        raise ValueError('Please map both Student ID and Student Name columns.')

    wb = load_workbook(path, data_only=True)
    try:
        sheets = list(wb.sheetnames)
        if not sheets:
            raise ValueError('The workbook has no sheets.')
        target_sheet = sheet_name if (sheet_name and sheet_name in sheets) else sheets[0]
        ws = wb[target_sheet]

        start_row = (int(header_row) + 1) if has_headers else 1
        records = []
        for r in range(start_row, (ws.max_row or 0) + 1):
            try:
                sid = norm(ws[f'{id_col}{r}'].value)
                sname = norm(ws[f'{name_col}{r}'].value)
            except Exception:
                continue
            if not sid:
                continue
            if not sname:
                sname = f'Student {sid}'

            b_val = ''
            if batch_col:
                try:
                    b_val = norm(ws[f'{batch_col}{r}'].value)
                except Exception:
                    b_val = ''
            if not b_val:
                b_val = def_batch

            a_val = ''
            if age_col:
                try:
                    a_val = norm(ws[f'{age_col}{r}'].value)
                except Exception:
                    a_val = ''

            records.append({
                'student_id': sid,
                'student_name': sname,
                'batch_name': b_val,
                'age': a_val,
            })

        if not records:
            raise ValueError('No valid student rows found using the selected column mapping.')

        now = datetime.now().isoformat(timespec='seconds')
        created_batches = []
        inserted_count = 0
        updated_count = 0

        with conn() as c:
            # Ensure all referenced batches exist in batches table
            existing_batches = {
                r['name'].lower(): r['name']
                for r in c.execute('SELECT name FROM batches').fetchall()
            }
            for rec in records:
                b = rec['batch_name'].strip()
                if b and b.lower() not in existing_batches:
                    c.execute('INSERT INTO batches(name, description, created_at) VALUES(?,?,?)',
                              (b, 'Imported via Bulk Student Import', now))
                    existing_batches[b.lower()] = b
                    created_batches.append(b)
                elif b:
                    rec['batch_name'] = existing_batches[b.lower()]

                existing_stu = c.execute(
                    'SELECT student_id FROM students WHERE student_id=?', (rec['student_id'],)
                ).fetchone()
                if existing_stu:
                    updated_count += 1
                else:
                    inserted_count += 1

                c.execute('''
                    INSERT INTO students(student_id, student_name, batch_name, age, sort_order, updated_at)
                    VALUES(?,?,?,?,0,?)
                    ON CONFLICT(student_id) DO UPDATE SET
                        student_name=CASE WHEN excluded.student_name<>'' THEN excluded.student_name ELSE students.student_name END,
                        batch_name=CASE WHEN excluded.batch_name<>'' THEN excluded.batch_name ELSE students.batch_name END,
                        age=CASE WHEN excluded.age<>'' THEN excluded.age ELSE students.age END,
                        updated_at=excluded.updated_at
                ''', (rec['student_id'], rec['student_name'], rec['batch_name'], rec['age'], now))

        return {
            'total_processed': len(records),
            'inserted_count': inserted_count,
            'updated_count': updated_count,
            'created_batches': created_batches,
        }
    finally:
        wb.close()

def assign_student_batch(student_id, batch_name):
    with conn() as c:
        c.execute('UPDATE students SET batch_name=?, updated_at=? WHERE student_id=?',
                  (batch_name.strip(), datetime.now().isoformat(timespec='seconds'), student_id))

def bulk_assign_students_batch(student_ids, batch_name):
    now = datetime.now().isoformat(timespec='seconds')
    b = batch_name.strip()
    with conn() as c:
        for sid in student_ids:
            c.execute('UPDATE students SET batch_name=?, updated_at=? WHERE student_id=?',
                      (b, now, sid))

def get_student_batch_info(student_id):
    with conn() as c:
        return c.execute('SELECT student_id, student_name, COALESCE(batch_name, "") as batch_name FROM students WHERE student_id=?', (student_id,)).fetchone()

def export_batch_report(batch_name, path, filter_mode='all', date_val=None, start_date=None, end_date=None, week=None, month=None, year=None, category_filter=''):
    rows = get_students_for_batch(
        batch_name,
        filter_mode=filter_mode,
        date_val=date_val,
        start_date=start_date,
        end_date=end_date,
        week=week,
        month=month,
        year=year,
        category_filter=category_filter
    )
    _, _, tf_label = _resolve_timeframe_sql(
        filter_mode=filter_mode or 'all',
        date_val=date_val, start_date=start_date, end_date=end_date,
        week=week, month=month, year=year
    )
    cat_keys = get_category_keys()
    cat_labels = get_category_labels()

    wb = Workbook()
    ws = wb.active
    ws.title = 'Batch Roster'

    app_st = get_app_settings()
    app_title = app_st.get('app_name', 'Noor-ul-Hifz') or 'Noor-ul-Hifz'

    header_font = Font(name='Segoe UI', size=11, bold=True, color='FFFFFF')
    header_fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')

    display_batch = batch_name if batch_name != 'all' else 'All Batches'
    if batch_name == 'unassigned':
        display_batch = 'Unassigned Students'

    ws.append([f'{app_title} V4.3 — Batch / Class Roster Report'])
    ws.append(['Batch / Class:', display_batch,
               'Timeframe:', tf_label,
               'Total Students:', len(rows),
               'Exported On:', datetime.now().strftime('%Y-%m-%d %H:%M')])
    ws.append([])

    headers = ['Student ID', 'Student Name', 'Batch / Class', 'Age', 'Total Logs'] + [cat_labels[k] for k in cat_keys]
    ws.append(headers)
    for cell in ws[4]:
        cell.font = header_font
        cell.fill = header_fill

    for r in rows:
        ws.append([r['student_id'], r['student_name'], r['batch_name'] or 'Unassigned', r['age'] or '', r['total_logs']] + [r[k] for k in cat_keys])

    ws.freeze_panes = 'A5'
    wb.save(path)


def compute_performance_score(total_logs, cat_totals, cat_keys):
    """
    Computes a weighted, normalized performance score (0.0 to 100.0)
    and returns (score, grade_label, badge_color).
    """
    if total_logs <= 0:
        return 0.0, 'No Records', '#64748B'

    weights = {
        'absent':  0.35,
        'sabaq':   0.25,
        'sabaqi':  0.20,
        'manzil':  0.15,
        'takheer': 0.05
    }

    active_weights = {}
    sum_w = 0.0
    for k in cat_keys:
        w = weights.get(k, 0.10)
        active_weights[k] = w
        sum_w += w

    for k in active_weights:
        active_weights[k] /= max(sum_w, 0.0001)

    score = 0.0
    for k in cat_keys:
        misses = cat_totals.get(k, 0)
        rate = max(0.0, (1.0 - (misses / total_logs))) * 100.0
        score += active_weights[k] * rate

    score = round(max(0.0, min(100.0, score)), 1)
    if score >= 90:
        return score, 'Mumtaz (ممتاز)', '#10B981'
    elif score >= 80:
        return score, 'Jayyid Jiddan (جید جداً)', '#3B82F6'
    elif score >= 70:
        return score, 'Jayyid (جید)', '#F59E0B'
    elif score >= 60:
        return score, 'Maqbool (مقبول)', '#F97316'
    else:
        return score, 'Needs Attention (يحتاج تحسين)', '#EF4444'


def get_batch_comparison_data(timeframe='month', custom_val=None, date_val=None, start_date=None, end_date=None, week=None, month=None, year=None):
    """
    Fetches comparative performance stats for all batches across:
    - timeframe: 'today'/'day', 'yesterday', 'date', 'range', 'week', 'month', 'year', 'all'
    """
    f_mode = 'today' if timeframe == 'day' else (timeframe or 'month')
    d_val = date_val or (custom_val if f_mode in ('today', 'date') else None)
    m_val = month or (custom_val if f_mode == 'month' else None)
    y_val = year or (custom_val if f_mode == 'year' else None)

    date_clauses, params, _ = _resolve_timeframe_sql(
        filter_mode=f_mode,
        date_val=d_val,
        start_date=start_date,
        end_date=end_date,
        week=week,
        month=m_val,
        year=y_val
    )
    join_date_sql = (' AND ' + ' AND '.join(date_clauses)) if date_clauses else ''

    cat_keys = get_category_keys()
    cat_cols_sql = ', '.join([f'COALESCE(SUM(dl.{k}), 0) as {k}' for k in cat_keys])

    sql = f'''
        SELECT 
            b.name as batch_name,
            COALESCE(b.description, '') as description,
            COUNT(DISTINCT s.student_id) as enrolled_students,
            COUNT(dl.log_date) as total_logs,
            {cat_cols_sql}
        FROM batches b
        LEFT JOIN students s ON LOWER(s.batch_name) = LOWER(b.name)
        LEFT JOIN daily_logs dl ON dl.student_id = s.student_id {join_date_sql}
        GROUP BY b.id, b.name
        ORDER BY b.name ASC
    '''

    with conn() as c:
        rows = [dict(r) for r in c.execute(sql, params).fetchall()]

    for r in rows:
        t_logs = r['total_logs']
        score, grade, badge_color = compute_performance_score(t_logs, r, cat_keys)
        r['score'] = score
        r['grade'] = grade
        r['badge_color'] = badge_color
        if t_logs > 0:
            r['attendance_rate'] = round(max(0.0, (1.0 - r.get('absent', 0) / t_logs) * 100), 1)
            r['sabaq_rate'] = round(max(0.0, (1.0 - r.get('sabaq', 0) / t_logs) * 100), 1)
        else:
            r['attendance_rate'] = 0.0
            r['sabaq_rate'] = 0.0

    # Rank by score descending, then by enrolled_students descending
    rows.sort(key=lambda x: (x['score'], x['enrolled_students']), reverse=True)
    for idx, r in enumerate(rows):
        r['rank'] = idx + 1

    return rows


def export_batch_comparison_report(filepath, timeframe_label, stats, cat_keys, cat_labels):
    """
    Exports styled comparative analytics spreadsheet to Excel.
    """
    wb = Workbook()
    ws = wb.active
    ws.title = "Batch Comparison"

    app_st = get_app_settings()
    app_title = app_st.get('app_name', 'Noor-ul-Hifz') or 'Noor-ul-Hifz'

    title_font = Font(name='Segoe UI', size=14, bold=True, color='1E3A8A')
    header_font = Font(name='Segoe UI', size=10, bold=True, color='FFFFFF')
    header_fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')
    zebra_fill = PatternFill(start_color='F8FAFC', end_color='F8FAFC', fill_type='solid')
    gold_fill = PatternFill(start_color='FEF3C7', end_color='FEF3C7', fill_type='solid')

    ws.append([f"{app_title} V4.3 — Batch Comparative Analytics & Progress Report"])
    ws.cell(1, 1).font = title_font
    ws.append([f"Timeframe: {timeframe_label}", f"Exported: {datetime.now().strftime('%Y-%m-%d %H:%M')}", f"Total Batches: {len(stats)}"])
    ws.append([])

    cols = ['Rank', 'Batch / Class', 'Description / Timing', 'Students', 'Total Logs', 'Score (%)', 'Grade', 'Attendance (%)'] + [cat_labels[k] for k in cat_keys]
    ws.append(cols)
    header_row = 4

    for col_idx in range(1, len(cols) + 1):
        cell = ws.cell(row=header_row, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center', vertical='center')

    for idx, r in enumerate(stats):
        row_vals = [
            f"#{r['rank']}",
            r['batch_name'],
            r['description'],
            r['enrolled_students'],
            r['total_logs'],
            r['score'],
            r['grade'],
            r['attendance_rate']
        ] + [r.get(k, 0) for k in cat_keys]
        ws.append(row_vals)
        r_idx = header_row + 1 + idx
        for c_idx in range(1, len(cols) + 1):
            c = ws.cell(row=r_idx, column=c_idx)
            if idx == 0 and r['total_logs'] > 0:
                c.fill = gold_fill
            elif idx % 2 == 1:
                c.fill = zebra_fill
            c.alignment = Alignment(horizontal='center' if c_idx not in (2, 3) else 'left', vertical='center')

    if stats:
        try:
            bc = BarChart()
            bc.type = 'col'
            bc.style = 10
            bc.title = f"Batch Performance Comparison ({timeframe_label})"
            bc.y_axis.title = "Score (%)"
            bc.x_axis.title = "Batch / Class"
            bc.legend = None
            bc.width = 16
            bc.height = 8
            data_ref = Reference(ws, min_col=6, min_row=header_row, max_row=header_row + len(stats))
            cat_ref = Reference(ws, min_col=2, min_row=header_row + 1, max_row=header_row + len(stats))
            bc.add_data(data_ref, titles_from_data=True)
            bc.set_categories(cat_ref)
            ws.add_chart(bc, f'B{header_row + len(stats) + 3}')
        except Exception as e:
            log_error('export_batch_comparison_chart', e)

    for col_idx in range(1, ws.max_column + 1):
        col_letter = get_column_letter(col_idx)
        max_len = 0
        for row_idx in range(1, ws.max_row + 1):
            cell_val = ws.cell(row_idx, col_idx).value
            v_str = str(cell_val or '')
            if not v_str.startswith('='):
                max_len = max(max_len, len(v_str))
        ws.column_dimensions[col_letter].width = max(max_len + 4, 12)

    wb.save(filepath)
    return filepath


def query_student_records(sid, filter_mode='all', **params):
    """
    Fetch records for a student with flexible V4 filtering:
    - filter_mode = 'all': All records
    - filter_mode = 'date': specific date YYYY-MM-DD
    - filter_mode = 'day_of_week': 0=Sun, 1=Mon, ..., 6=Sat
    - filter_mode = 'week': iso_week (1-53) and year
    - filter_mode = 'month': month (1-12) and year
    - filter_mode = 'year': year (e.g. 2026)
    - filter_mode = 'range': start_date and end_date
    """
    where_clauses = ['student_id = ?']
    sql_params = [sid]

    if filter_mode == 'date':
        spec_date = params.get('date', '').strip()
        if spec_date:
            where_clauses.append('log_date = ?')
            sql_params.append(spec_date)

    elif filter_mode == 'day_of_week':
        dow = params.get('day_of_week')
        if dow is not None and dow != '':
            where_clauses.append("strftime('%w', log_date) = ?")
            sql_params.append(str(dow))

    elif filter_mode == 'week':
        yr = str(params.get('year', date.today().year)).strip()
        wk = params.get('week')
        if wk is not None:
            wk_str = f"{int(wk):02d}"
            where_clauses.append("strftime('%Y', log_date) = ? AND strftime('%W', log_date) = ?")
            sql_params.extend([yr, wk_str])

    elif filter_mode == 'month':
        yr = str(params.get('year', date.today().year)).strip()
        mo = params.get('month')
        if mo is not None:
            mo_str = f"{int(mo):02d}"
            where_clauses.append("strftime('%Y', log_date) = ? AND strftime('%m', log_date) = ?")
            sql_params.extend([yr, mo_str])

    elif filter_mode == 'year':
        yr = str(params.get('year', '')).strip()
        if yr:
            where_clauses.append("strftime('%Y', log_date) = ?")
            sql_params.append(yr)

    elif filter_mode == 'range':
        s = params.get('start_date', '').strip()
        e = params.get('end_date', '').strip()
        if s and e:
            where_clauses.append('log_date BETWEEN ? AND ?')
            sql_params.extend([s, e])
        elif s:
            where_clauses.append('log_date >= ?')
            sql_params.append(s)
        elif e:
            where_clauses.append('log_date <= ?')
            sql_params.append(e)

    sql = f"SELECT * FROM daily_logs WHERE {' AND '.join(where_clauses)} ORDER BY log_date DESC"
    with conn() as c:
        return c.execute(sql, sql_params).fetchall()

def parse_date_string(s):
    if not s:
        return None
    s = str(s).strip()
    m = re.search(r'(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})', s)
    if m:
        try:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3))).isoformat()
        except ValueError:
            pass
    m = re.search(r'(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})', s)
    if m:
        try:
            return date(int(m.group(3)), int(m.group(2)), int(m.group(1))).isoformat()
        except ValueError:
            pass
    return None

def read_report(path):
    settings   = get_app_settings()
    categories = get_categories()
    cat_keys   = [c['key'] for c in categories]
    cat_lookup = {}
    for c in categories:
        cat_lookup[c['key'].lower()] = c['key']
        cat_lookup[c['label'].lower()] = c['key']
    # Common English/Urdu/Arabic aliases for category headers
    cat_aliases = {
        'absent': 'absent', 'absents': 'absent', 'absence': 'absent', 'غیر حاضر': 'absent', 'غائب': 'absent',
        'takheer': 'takheer', 'takhir': 'takheer', 'late': 'takheer', 'تاخیر': 'takheer',
        'sabaq': 'sabaq', 'sabq': 'sabaq', 'سبق': 'sabaq', 'سبق ناغہ': 'sabaq',
        'sabaqi': 'sabaqi', 'sabqi': 'sabaqi', 'سبقی': 'sabaqi', 'سبقی ناغہ': 'sabaqi',
        'manzil': 'manzil', 'منزل': 'manzil', 'منزل ناغہ': 'manzil',
    }
    for ak, av in cat_aliases.items():
        if av in cat_keys and ak not in cat_lookup:
            cat_lookup[ak] = av

    configured_sheet = settings.get('sheet_name', 'یومیہ رپورٹ').strip()
    date_cell  = settings.get('date_cell', 'G1').strip().upper()
    id_cols    = [x.strip().upper() for x in settings.get('id_columns', 'B,F').split(',') if x.strip()]
    name_cols  = [x.strip().upper() for x in settings.get('name_columns', 'C,G').split(',') if x.strip()]
    col_pairs  = list(zip(id_cols, name_cols))

    wb = load_workbook(path, data_only=True)
    try:
        # 1. Resolve Sheet Name (Exact -> Case/Partial -> Fallback to first sheet)
        target_sheet_name = None
        if configured_sheet in wb.sheetnames:
            target_sheet_name = configured_sheet
        else:
            for s in wb.sheetnames:
                if s.strip().lower() == configured_sheet.lower():
                    target_sheet_name = s
                    break
            if not target_sheet_name:
                for s in wb.sheetnames:
                    s_lower = s.lower()
                    if any(k in s_lower for k in ['report', 'یومیہ', 'حاضری', 'sheet', 'daily', 'attendance']):
                        target_sheet_name = s
                        break
            if not target_sheet_name and wb.sheetnames:
                target_sheet_name = wb.sheetnames[0]

        if not target_sheet_name:
            raise ValueError("The uploaded Excel workbook contains no readable sheets.")

        ws = wb[target_sheet_name]

        # 2. Extract Date (Configured cell -> First 6 rows scan -> Fallback to today)
        source_date = None
        try:
            raw = ws[date_cell].value
            if isinstance(raw, (datetime, date)):
                source_date = raw.date().isoformat() if isinstance(raw, datetime) else raw.isoformat()
            elif raw:
                source_date = parse_date_string(raw)
        except Exception:
            pass

        if not source_date:
            for r in range(1, min(ws.max_row or 10, 7)):
                for c in range(1, min(ws.max_column or 15, 12)):
                    col_letter = get_column_letter(c)
                    val = ws[f'{col_letter}{r}'].value
                    if isinstance(val, (datetime, date)):
                        source_date = val.date().isoformat() if isinstance(val, datetime) else val.isoformat()
                        break
                    elif val:
                        parsed = parse_date_string(val)
                        if parsed:
                            source_date = parsed
                            break
                if source_date:
                    break

        if not source_date:
            source_date = date.today().isoformat()

        found  = {}
        counts = {k: 0 for k in cat_keys}

        # 3. Strategy 1: Tabular Detection (Check if row 1-10 has ID and Name headers)
        id_aliases = {'id', 'student id', 'student_id', 'studentid', 'roll no', 'roll_no', 'roll', 'شناختی نمبر', 'طالب علم کا نمبر', 'نمبر شمار'}
        name_aliases = {'name', 'student name', 'student_name', 'studentname', 'نام', 'طالب علم کا نام', 'طالب علم'}
        cat_col_aliases = {'category', 'issue', 'status', 'شعبہ', 'کیفیت', 'حالت'}

        header_row_idx = None
        col_mapping = {}

        max_scan_r = min(ws.max_row or 100, 10)
        max_scan_c = min(ws.max_column or 25, 30)

        for r in range(1, max_scan_r + 1):
            row_vals = {}
            has_id = False
            has_name = False
            for c in range(1, max_scan_c + 1):
                val = norm(ws.cell(row=r, column=c).value)
                if not val:
                    continue
                vl = val.lower()
                if vl in id_aliases or any(a in vl for a in ['student id', 'student_id', 'شناختی']):
                    row_vals[c] = 'id'
                    has_id = True
                elif vl in name_aliases or any(a in vl for a in ['student name', 'student_name', 'طالب علم']):
                    row_vals[c] = 'name'
                    has_name = True
                elif vl in cat_col_aliases:
                    row_vals[c] = 'status_col'
                elif cat_lookup.get(vl):
                    row_vals[c] = f'cat:{cat_lookup.get(vl)}'

            if has_id and (has_name or len(row_vals) >= 2):
                header_row_idx = r
                col_mapping = row_vals
                break

        if header_row_idx and 'id' in col_mapping.values():
            id_col = [k for k, v in col_mapping.items() if v == 'id'][0]
            name_col = [k for k, v in col_mapping.items() if v == 'name']
            name_col = name_col[0] if name_col else None
            status_col = [k for k, v in col_mapping.items() if v == 'status_col']
            status_col = status_col[0] if status_col else None
            cat_cols = {k: v.split(':')[1] for k, v in col_mapping.items() if v.startswith('cat:')}

            if cat_cols or status_col:
                for r in range(header_row_idx + 1, (ws.max_row or 500) + 1):
                    sid = norm(ws.cell(row=r, column=id_col).value)
                    if not sid:
                        continue
                    name = norm(ws.cell(row=r, column=name_col).value) if name_col else f'Student {sid}'
                    if not name:
                        name = f'Student {sid}'

                    if sid not in found:
                        found[sid] = {'student_id': sid, 'student_name': name, **{k: 0 for k in cat_keys}}

                    for c_idx, c_key in cat_cols.items():
                        cell_v = ws.cell(row=r, column=c_idx).value
                        if cell_v is not None and str(cell_v).strip() not in ('', '0', 'false', 'False', 'no', 'No', '-', 'N/A'):
                            found[sid][c_key] = 1
                            counts[c_key] += 1

                    if status_col:
                        stat_v = norm(ws.cell(row=r, column=status_col).value)
                        if stat_v:
                            matched_key = cat_lookup.get(stat_v.lower())
                            if matched_key:
                                found[sid][matched_key] = 1
                                counts[matched_key] += 1

        # 4. Strategy 2: Traditional Configured Section/Row Range Blocks
        if not found:
            for cat in categories:
                cond = cat['key']
                sr, er = cat['start_row'], cat['end_row']
                if sr <= 0 or er <= 0:
                    continue
                for r in range(sr, er + 1):
                    for id_col, name_col in col_pairs:
                        try:
                            sid  = norm(ws[f'{id_col}{r}'].value)
                            name = norm(ws[f'{name_col}{r}'].value)
                        except Exception:
                            continue
                        if not sid:
                            continue
                        if sid not in found:
                            found[sid] = {'student_id': sid, 'student_name': name,
                                          **{k: 0 for k in cat_keys}}
                        elif name and not found[sid]['student_name']:
                            found[sid]['student_name'] = name
                        if not found[sid][cond]:
                            found[sid][cond] = 1
                            counts[cond] += 1

        # 5. Strategy 3: Simple 2-column fallback (Column A = ID, Column B = Name)
        if not found:
            for r in range(1, min(ws.max_row or 200, 300) + 1):
                try:
                    c1 = norm(ws.cell(row=r, column=1).value)
                    c2 = norm(ws.cell(row=r, column=2).value)
                except Exception:
                    continue
                if c1 and c2 and not any(a in c1.lower() for a in ['id', 'student', 'roll', 'نام', 'شمار']):
                    sid = c1
                    name = c2
                    if sid not in found:
                        found[sid] = {'student_id': sid, 'student_name': name, **{k: 0 for k in cat_keys}}
                        if 'absent' in cat_keys:
                            found[sid]['absent'] = 1
                            counts['absent'] += 1

        if not found:
            raise ValueError(
                f"No student records found in sheet '{target_sheet_name}'. "
                f"Please ensure your Excel sheet has either student table headers ('Student ID', 'Student Name') "
                f"or matches the configured row blocks in Settings."
            )

        return source_date, list(found.values()), counts
    finally:
        wb.close()

def save_records(log_date, recs):
    cat_keys = get_category_keys()
    now = datetime.now().isoformat(timespec='seconds')
    cat_cols = ','.join(f'"{k}"' for k in cat_keys)
    cat_ph   = ','.join(['?'] * len(cat_keys))
    cat_upd  = ','.join(f'"{k}"=excluded."{k}"' for k in cat_keys)
    with conn() as c:
        for r in recs:
            vals = [r.get(k, 0) for k in cat_keys]
            c.execute(f'''INSERT INTO daily_logs(
                    log_date,student_id,student_name,{cat_cols},created_at)
                VALUES(?,?,?,{cat_ph},?)
                ON CONFLICT(log_date,student_id) DO UPDATE SET
                student_name=CASE WHEN excluded.student_name<>''
                    THEN excluded.student_name ELSE daily_logs.student_name END,
                {cat_upd}, created_at=excluded.created_at''',
                (log_date, r['student_id'], r['student_name'], *vals, now))
            c.execute('''INSERT INTO students(student_id,student_name,updated_at) VALUES(?,?,?)
                ON CONFLICT(student_id) DO UPDATE SET
                student_name=CASE WHEN excluded.student_name<>''
                    THEN excluded.student_name ELSE students.student_name END,
                updated_at=excluded.updated_at''',
                (r['student_id'], r['student_name'], now))

def export_student_report(sid, name, path, rows, filter_desc='All Records', batch_name=''):
    rows = [dict(r) for r in rows]
    cat_keys = get_category_keys()
    cat_labels = get_category_labels()
    wb = Workbook()
    ws = wb.active
    ws.title = 'Student Report'

    thin_border = Border(
        left=Side(style='thin', color='CBD5E1'),
        right=Side(style='thin', color='CBD5E1'),
        top=Side(style='thin', color='CBD5E1'),
        bottom=Side(style='thin', color='CBD5E1')
    )
    header_fill = PatternFill(start_color='1E3A8A', end_color='1E3A8A', fill_type='solid')
    header_font = Font(name='Segoe UI', size=10, bold=True, color='FFFFFF')
    zebra_fill = PatternFill(start_color='F8FAFC', end_color='F8FAFC', fill_type='solid')

    app_st = get_app_settings()
    rep_title = app_st.get('app_name', 'Noor-ul-Hifz') or 'Noor-ul-Hifz'

    # 1. Main Title Banner
    ws.merge_cells('A1:K1')
    ws['A1'] = f'{rep_title} V4.3 — Student Performance & Attendance Report'
    ws['A1'].font = Font(name='Segoe UI', size=15, bold=True, color='1E3A8A')
    ws['A1'].alignment = Alignment(vertical='center')
    ws.row_dimensions[1].height = 28

    # 2. Meta Info Bar
    ws['A2'] = f'Student ID: {sid}   |   Name: {name}   |   Batch: {batch_name or "Unassigned"}   |   Filter: {filter_desc}   |   Exported: {datetime.now().strftime("%Y-%m-%d %H:%M")}'
    ws['A2'].font = Font(name='Segoe UI', size=9, italic=True, color='475569')
    ws.row_dimensions[2].height = 18

    # 3. Compute Scores & Metrics
    total_logs = len(rows)
    cat_totals = {k: sum(r.get(k, 0) for r in rows) for k in cat_keys}
    score_val, grade_lbl, badge_col = compute_performance_score(total_logs, cat_totals, cat_keys)
    att_misses = cat_totals.get('absent', 0)
    att_rate = round(max(0.0, (1.0 - (att_misses / max(1, total_logs)))) * 100.0, 1) if total_logs > 0 else 0.0

    # 4. KPI Summary Cards (Row 4-5)
    kpi_cards = [
        ('TOTAL SESSIONS', f'{total_logs} Days'),
        ('COMPOSITE SCORE', f'{score_val}%'),
        ('PERFORMANCE GRADE', grade_lbl),
        ('ATTENDANCE RATE', f'{att_rate}%'),
    ]
    for idx, (lbl, val) in enumerate(kpi_cards, start=1):
        c_lbl = ws.cell(4, idx, lbl)
        c_lbl.font = Font(name='Segoe UI', size=8, bold=True, color='64748B')
        c_lbl.alignment = Alignment(horizontal='center', vertical='center')

        c_val = ws.cell(5, idx, val)
        c_val.font = Font(name='Segoe UI', size=11, bold=True, color='1E293B')
        c_val.fill = PatternFill(start_color='F1F5F9', end_color='F1F5F9', fill_type='solid')
        c_val.alignment = Alignment(horizontal='center', vertical='center')
        c_val.border = thin_border
    ws.row_dimensions[4].height = 14
    ws.row_dimensions[5].height = 24

    # 5. Category Summary Table (Row 7 to 7+num_cats)
    ws.cell(7, 1, 'Category / Indicator').font = Font(name='Segoe UI', size=9, bold=True, color='FFFFFF')
    ws.cell(7, 1).fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')
    ws.cell(7, 1).alignment = Alignment(horizontal='left', vertical='center')

    ws.cell(7, 2, 'Issues Recorded').font = Font(name='Segoe UI', size=9, bold=True, color='FFFFFF')
    ws.cell(7, 2).fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')
    ws.cell(7, 2).alignment = Alignment(horizontal='center', vertical='center')

    ws.cell(7, 3, 'Adherence Rate').font = Font(name='Segoe UI', size=9, bold=True, color='FFFFFF')
    ws.cell(7, 3).fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')
    ws.cell(7, 3).alignment = Alignment(horizontal='center', vertical='center')
    ws.row_dimensions[7].height = 20

    sum_start_row = 8
    for idx, k in enumerate(cat_keys, start=sum_start_row):
        lbl = cat_labels.get(k, k.title())
        misses = cat_totals.get(k, 0)
        adherence = round(max(0.0, (1.0 - (misses / max(1, total_logs)))) * 100.0, 1) if total_logs > 0 else 100.0

        c1 = ws.cell(idx, 1, lbl)
        c1.font = Font(name='Segoe UI', size=9)
        c1.border = thin_border

        c2 = ws.cell(idx, 2, misses)
        c2.font = Font(name='Segoe UI', size=9, bold=True)
        c2.alignment = Alignment(horizontal='center', vertical='center')
        c2.border = thin_border

        c3 = ws.cell(idx, 3, f'{adherence}%')
        c3.font = Font(name='Segoe UI', size=9)
        c3.alignment = Alignment(horizontal='center', vertical='center')
        c3.border = thin_border
        ws.row_dimensions[idx].height = 18

    sum_end_row = sum_start_row + len(cat_keys) - 1

    # 6. Add Dynamic OpenPyXL BarChart
    try:
        bc = BarChart()
        bc.type = 'col'
        bc.style = 10
        bc.title = 'Category Issues Breakdown'
        bc.y_axis.title = 'Issues Count'
        bc.x_axis.title = 'Category'
        bc.legend = None
        bc.width = 13.5
        bc.height = 7.5
        data_ref = Reference(ws, min_col=2, min_row=7, max_row=sum_end_row)
        cat_ref = Reference(ws, min_col=1, min_row=sum_start_row, max_row=sum_end_row)
        bc.add_data(data_ref, titles_from_data=True)
        bc.set_categories(cat_ref)
        ws.add_chart(bc, 'E4')

        # 7. Add Dynamic OpenPyXL PieChart
        pie = PieChart()
        pie.title = 'Issues Distribution'
        pie.width = 10.5
        pie.height = 7.5
        pie.add_data(data_ref, titles_from_data=True)
        pie.set_categories(cat_ref)
        ws.add_chart(pie, 'L4')
    except Exception as e:
        log_error('export_student_report_charts', e)

    # 8. Detailed Daily Records Table (Starting around Row 18)
    table_header_row = 18
    headers = ['Date', 'Day of Week', 'Student ID', 'Student Name'] + [cat_labels[k] for k in cat_keys]
    ws.row_dimensions[table_header_row].height = 24

    for col_idx, h in enumerate(headers, start=1):
        cell = ws.cell(table_header_row, col_idx, h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center', vertical='center')
        cell.border = thin_border

    data_start_row = table_header_row + 1
    curr_row = data_start_row
    for r in rows:
        try:
            d_obj = datetime.strptime(r['log_date'], '%Y-%m-%d')
            day_name = d_obj.strftime('%A')
        except Exception:
            day_name = '—'

        ws.row_dimensions[curr_row].height = 19
        row_vals = [
            r['log_date'],
            day_name,
            r['student_id'],
            r.get('student_name') or name
        ] + [r.get(k, 0) for k in cat_keys]

        for col_idx, v in enumerate(row_vals, start=1):
            cell = ws.cell(curr_row, col_idx, v)
            cell.font = Font(name='Segoe UI', size=9)
            cell.border = thin_border
            if curr_row % 2 == 0:
                cell.fill = zebra_fill
            if col_idx in (1, 2, 3) or col_idx >= 5:
                cell.alignment = Alignment(horizontal='center', vertical='center')
            else:
                cell.alignment = Alignment(horizontal='left', vertical='center')
        curr_row += 1

    # 9. Dynamic Totals Row with Formulas
    data_end_row = max(data_start_row, curr_row - 1)
    ws.row_dimensions[curr_row].height = 22
    t_c1 = ws.cell(curr_row, 1, 'TOTALS')
    t_c1.font = Font(name='Segoe UI', size=10, bold=True, color='1E293B')
    t_c1.fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
    t_c1.alignment = Alignment(horizontal='center', vertical='center')
    t_c1.border = thin_border

    t_c2 = ws.cell(curr_row, 2, f'{total_logs} Days')
    t_c2.font = Font(name='Segoe UI', size=10, bold=True)
    t_c2.fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
    t_c2.alignment = Alignment(horizontal='center', vertical='center')
    t_c2.border = thin_border

    for col_idx in (3, 4):
        c = ws.cell(curr_row, col_idx, '')
        c.fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
        c.border = thin_border

    for idx, k in enumerate(cat_keys, start=5):
        col_letter = get_column_letter(idx)
        if total_logs > 0:
            formula = f'=SUM({col_letter}{data_start_row}:{col_letter}{data_end_row})'
        else:
            formula = 0
        cell = ws.cell(curr_row, idx, formula)
        cell.font = Font(name='Segoe UI', size=10, bold=True, color='1E293B')
        cell.fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
        cell.alignment = Alignment(horizontal='center', vertical='center')
        cell.border = thin_border

    # 10. Auto Column Dimensions
    for col_idx in range(1, ws.max_column + 1):
        col_letter = get_column_letter(col_idx)
        max_len = 0
        for row_idx in range(1, ws.max_row + 1):
            cell_val = ws.cell(row_idx, col_idx).value
            v_str = str(cell_val or '')
            if not v_str.startswith('='):
                max_len = max(max_len, len(v_str))
        ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

    ws.freeze_panes = f'A{table_header_row + 1}'
    wb.save(path)


def export_student_report_pdf(sid, name, path, rows, filter_desc='All Records', batch_name=''):
    """Generates official academic transcript in PDF format with academy branding and logo."""
    if not REPORTLAB_AVAILABLE:
        raise ImportError('ReportLab library is required for PDF export.')

    rows = [dict(r) for r in rows]

    doc = SimpleDocTemplate(
        str(path),
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=44
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=16,
        leading=20,
        textColor=colors.HexColor('#1E3A8A')
    )
    subtitle_style = ParagraphStyle(
        'DocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=colors.HexColor('#64748B')
    )
    meta_style = ParagraphStyle(
        'MetaStyle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor('#475569')
    )

    app_st = get_app_settings()
    app_name = app_st.get('app_name', 'Noor-ul-Hifz') or 'Noor-ul-Hifz'
    app_sub = app_st.get('app_subtitle', 'نور الحفظ') or 'نور الحفظ'

    story = []

    # 1. Header with Logo & Institute Name
    logo_path = get_branding_logo_path()
    logo_el = None
    if logo_path and Path(logo_path).exists():
        try:
            logo_el = RLImage(logo_path, width=44, height=44)
        except Exception:
            logo_el = None

    header_text = [
        Paragraph(f'<b>{app_name}</b> — {app_sub}', title_style),
        Paragraph('STUDENT PERFORMANCE & ATTENDANCE TRANSCRIPT', subtitle_style),
        Paragraph(f'Report Filter: {filter_desc}   •   Generated: {datetime.now().strftime("%Y-%m-%d %H:%M")}', meta_style)
    ]

    if logo_el:
        hdr_table = Table([[logo_el, header_text]], colWidths=[52, 470])
        hdr_table.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('LEFTPADDING', (1,0), (1,0), 8),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ]))
    else:
        hdr_table = Table([[header_text]], colWidths=[522])
        hdr_table.setStyle(TableStyle([('BOTTOMPADDING', (0,0), (-1,-1), 4)]))
    story.append(hdr_table)
    story.append(Spacer(1, 8))

    story.append(HRFlowable(width='100%', thickness=2, color=colors.HexColor('#2563EB'), spaceAfter=10))

    # 2. Student Profile & Composite Score Card
    total_logs = len(rows)
    cat_keys = get_category_keys()
    cat_labels = get_category_labels()
    cat_totals = {k: sum(r.get(k, 0) for r in rows) for k in cat_keys}
    score_val, grade_lbl, badge_col = compute_performance_score(total_logs, cat_totals, cat_keys)
    att_misses = cat_totals.get('absent', 0)
    att_rate = round(max(0.0, (1.0 - (att_misses / max(1, total_logs)))) * 100.0, 1) if total_logs > 0 else 0.0

    profile_data = [
        [
            Paragraph(f'<b>Student Name:</b> {name}', styles['Normal']),
            Paragraph(f'<b>Student ID:</b> {sid}', styles['Normal']),
            Paragraph(f'<b>Composite Score:</b> {score_val}%', styles['Normal'])
        ],
        [
            Paragraph(f'<b>Batch / Class:</b> {batch_name or "Unassigned"}', styles['Normal']),
            Paragraph(f'<b>Logged Sessions:</b> {total_logs} Days', styles['Normal']),
            Paragraph(f'<b>Attendance Rate:</b> {att_rate}%', styles['Normal'])
        ],
        [
            Paragraph(f'<b>Evaluation:</b> {grade_lbl}', styles['Normal']),
            '', ''
        ]
    ]
    p_table = Table(profile_data, colWidths=[180, 170, 172])
    p_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F8FAFC')),
        ('BOX', (0,0), (-1,-1), 0.75, colors.HexColor('#CBD5E1')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(p_table)
    story.append(Spacer(1, 10))

    # 3. Category Breakdown Table
    story.append(Paragraph('<b>Summary Category Evaluation</b>', styles['Heading3']))
    story.append(Spacer(1, 4))
    cat_table_data = [['Category / Indicator', 'Issues Logged', 'Adherence Rate', 'Status Evaluation']]
    for k in cat_keys:
        lbl = cat_labels.get(k, k.title())
        misses = cat_totals.get(k, 0)
        adherence = round(max(0.0, (1.0 - (misses / max(1, total_logs)))) * 100.0, 1) if total_logs > 0 else 100.0
        status_txt = 'Excellent' if misses == 0 else ('Good' if misses <= 2 else 'Needs Improvement')
        cat_table_data.append([lbl, str(misses), f'{adherence}%', status_txt])

    c_table = Table(cat_table_data, colWidths=[180, 100, 110, 132])
    c_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#2563EB')),
        ('TEXTCOLOR', (0,0), (-1,0), colors.whitesmoke),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,0), 8.5),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('ALIGN', (0,1), (0,-1), 'LEFT'),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F8FAFC')]),
    ]))
    story.append(c_table)
    story.append(Spacer(1, 12))

    # 4. Detailed Daily Records Table
    story.append(Paragraph(f'<b>Detailed Daily Attendance & Recitation Records ({total_logs} Sessions)</b>', styles['Heading3']))
    story.append(Spacer(1, 4))

    records_header = ['Date', 'Day', 'Absent', 'Takheer', 'Sabaq', 'Sabaqi', 'Manzil']
    records_data = [records_header]
    for r in rows:
        try:
            d_obj = datetime.strptime(r['log_date'], '%Y-%m-%d')
            day_name = d_obj.strftime('%a')
        except Exception:
            day_name = '—'
        records_data.append([
            r['log_date'],
            day_name,
            str(r.get('absent', 0)),
            str(r.get('takheer', 0)),
            str(r.get('sabaq', 0)),
            str(r.get('sabaqi', 0)),
            str(r.get('manzil', 0)),
        ])

    r_table = Table(records_data, colWidths=[90, 70, 72, 72, 72, 72, 74])
    r_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1E3A8A')),
        ('TEXTCOLOR', (0,0), (-1,0), colors.whitesmoke),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,0), 8),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('TOPPADDING', (0,0), (-1,-1), 3),
        ('BOTTOMPADDING', (0,0), (-1,-1), 3),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F8FAFC')]),
    ]))
    story.append(r_table)
    story.append(Spacer(1, 14))

    # 5. Signatures Block
    sig_data = [
        ['', ''],
        ['____________________________', '____________________________'],
        ['Teacher / Ustad Signature', 'Principal / Nazim Signature']
    ]
    sig_table = Table(sig_data, colWidths=[260, 262])
    sig_table.setStyle(TableStyle([
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('FONTNAME', (0,1), (-1,-1), 'Helvetica'),
        ('FONTSIZE', (0,2), (-1,2), 8),
        ('TEXTCOLOR', (0,2), (-1,2), colors.HexColor('#64748B')),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2),
    ]))
    story.append(KeepTogether(sig_table))

    doc.build(story, canvasmaker=NumberedCanvas)


def _resolve_timeframe_sql(filter_mode='today', date_val=None, start_date=None, end_date=None, week=None, month=None, year=None):
    """Shared helper to build SQL clauses, parameters, and human-readable label for date timeframes."""
    today = date.today()
    clauses = []
    params = []
    timeframe_label = 'Today'

    if filter_mode == 'today':
        target_date = today.isoformat()
        clauses.append('dl.log_date = ?')
        params.append(target_date)
        timeframe_label = f'Today ({target_date})'

    elif filter_mode == 'yesterday':
        target_date = (today - timedelta(days=1)).isoformat()
        clauses.append('dl.log_date = ?')
        params.append(target_date)
        timeframe_label = f'Yesterday ({target_date})'

    elif filter_mode == 'tomorrow':
        target_date = (today + timedelta(days=1)).isoformat()
        clauses.append('dl.log_date = ?')
        params.append(target_date)
        timeframe_label = f'Tomorrow ({target_date})'

    elif filter_mode == 'date':
        target_date = date_val or today.isoformat()
        clauses.append('dl.log_date = ?')
        params.append(target_date)
        timeframe_label = f'Date: {target_date}'

    elif filter_mode == 'range':
        s_date = start_date or today.isoformat()
        e_date = end_date or today.isoformat()
        clauses.append('dl.log_date BETWEEN ? AND ?')
        params.extend([s_date, e_date])
        timeframe_label = f'Duration: {s_date} to {e_date}'

    elif filter_mode == 'week':
        curr_yr = int(year or today.year)
        if week:
            wk = int(week)
            clauses.append("strftime('%W', dl.log_date) = ? AND strftime('%Y', dl.log_date) = ?")
            params.extend([f'{wk:02d}', str(curr_yr)])
            timeframe_label = f'Week {wk}, {curr_yr}'
        else:
            s_date = today - timedelta(days=today.weekday())
            e_date = s_date + timedelta(days=6)
            clauses.append('dl.log_date BETWEEN ? AND ?')
            params.extend([s_date.isoformat(), e_date.isoformat()])
            timeframe_label = f'This Week ({s_date.isoformat()} to {e_date.isoformat()})'

    elif filter_mode == 'month':
        m_str = month or today.strftime('%Y-%m')
        if len(m_str) == 2:
            curr_yr = str(year or today.year)
            m_str = f'{curr_yr}-{m_str}'
        clauses.append("strftime('%Y-%m', dl.log_date) = ?")
        params.append(m_str)
        timeframe_label = f'Month: {m_str}'

    elif filter_mode == 'year':
        y_str = str(year or today.year)
        clauses.append("strftime('%Y', dl.log_date) = ?")
        params.append(y_str)
        timeframe_label = f'Year: {y_str}'

    elif filter_mode == 'all':
        timeframe_label = 'All Recorded History'

    return clauses, params, timeframe_label


def get_batch_excel_matrix(batch_name='all', filter_mode='today', date_val=None, start_date=None, end_date=None, week=None, month=None, year=None):
    """
    Returns an Excel-ready matrix for an entire batch in its exact custom student arrangement order:
    each student row includes student_id, student_name, age, sort_order, and category counts
    for the requested timeframe (today, date, range, week, month, year, all).
    """
    cats = get_categories(active_only=True)
    cat_keys = [c['key'] for c in cats]
    cat_info = [{'key': c['key'], 'label': c['label']} for c in cats]

    date_clauses, date_params, timeframe_label = _resolve_timeframe_sql(
        filter_mode=filter_mode, date_val=date_val, start_date=start_date,
        end_date=end_date, week=week, month=month, year=year
    )

    sums = ', '.join(f'COALESCE(SUM(dl."{k}"), 0) AS "{k}"' for k in cat_keys)
    join_date_sql = (' AND ' + ' AND '.join(date_clauses)) if date_clauses else ''

    where_batch = '1=1'
    batch_params = []
    if batch_name == 'unassigned':
        where_batch = '(s.batch_name IS NULL OR TRIM(s.batch_name) = "")'
    elif batch_name and batch_name != 'all':
        where_batch = 'LOWER(COALESCE(s.batch_name, "")) = LOWER(?)'
        batch_params.append(batch_name)

    sql = f'''
        SELECT
            s.student_id,
            s.student_name,
            COALESCE(s.batch_name, "") as batch_name,
            COALESCE(s.age, "") as age,
            COALESCE(s.sort_order, 0) as sort_order,
            COUNT(dl.log_date) as session_count,
            {sums}
        FROM students s
        LEFT JOIN daily_logs dl ON dl.student_id = s.student_id {join_date_sql}
        WHERE {where_batch}
        GROUP BY s.student_id, s.student_name, s.batch_name, s.age, s.sort_order
        ORDER BY
            CASE WHEN COALESCE(s.sort_order, 0) > 0 THEN 0 ELSE 1 END ASC,
            COALESCE(s.sort_order, 0) ASC,
            CASE WHEN s.student_id GLOB '[0-9]*' THEN CAST(s.student_id AS INTEGER) ELSE 999999999 END ASC,
            s.student_id ASC
    '''

    with conn() as c:
        raw_rows = c.execute(sql, date_params + batch_params).fetchall()

    students = []
    for r in raw_rows:
        rd = dict(r)
        counts = {k: int(rd.get(k, 0) or 0) for k in cat_keys}
        students.append({
            'student_id': rd['student_id'],
            'student_name': rd['student_name'],
            'batch_name': rd['batch_name'] or 'Unassigned',
            'age': rd['age'] or '',
            'sort_order': rd['sort_order'],
            'session_count': rd['session_count'],
            'counts': counts,
            'total_issues': sum(counts.values())
        })

    return {
        'batch': batch_name,
        'timeframe_label': timeframe_label,
        'filter_mode': filter_mode,
        'categories': cat_info,
        'students': students,
        'total_students': len(students)
    }


def get_category_students(category_key='absent', filter_mode='today', date_val=None, start_date=None, end_date=None, week=None, month=None, year=None, batch_filter='all', min_val=1):
    """
    Collects multiple students flagged for a specific category across:
    - today, yesterday, tomorrow, specific date, date range / custom duration, week, month, year, all.
    Also returns easy-to-copy comma-separated and newline-separated IDs.
    """
    cat_keys = get_category_keys()
    if category_key not in cat_keys:
        category_key = 'absent' if 'absent' in cat_keys else (cat_keys[0] if cat_keys else 'absent')

    cat_labels = get_category_labels()
    category_label = cat_labels.get(category_key, category_key.title())

    date_clauses, date_params, timeframe_label = _resolve_timeframe_sql(
        filter_mode=filter_mode, date_val=date_val, start_date=start_date,
        end_date=end_date, week=week, month=month, year=year
    )

    where_clauses = [f'dl."{category_key}" >= ?'] + date_clauses
    params = [min_val] + date_params

    if batch_filter and batch_filter != 'all':
        if batch_filter.lower() == 'unassigned':
            where_clauses.append('(s.batch_name IS NULL OR s.batch_name = "" OR s.batch_name = "Unassigned")')
        else:
            where_clauses.append('LOWER(COALESCE(s.batch_name, "")) = LOWER(?)')
            params.append(batch_filter)

    where_sql = ' AND '.join(where_clauses)
    if where_sql:
        where_sql = 'WHERE ' + where_sql

    sql = f'''
        SELECT 
            dl.student_id,
            COALESCE(NULLIF(s.student_name, ''), NULLIF(dl.student_name, ''), 'Unknown') as student_name,
            COALESCE(NULLIF(s.batch_name, ''), 'Unassigned') as batch_name,
            SUM(dl."{category_key}") as category_count,
            COUNT(dl.log_date) as session_count,
            GROUP_CONCAT(DISTINCT dl.log_date) as flagged_dates,
            MAX(dl.log_date) as latest_date
        FROM daily_logs dl
        LEFT JOIN students s ON s.student_id = dl.student_id
        {where_sql}
        GROUP BY dl.student_id
        ORDER BY category_count DESC, dl.student_id ASC
    '''

    with conn() as c:
        raw_rows = c.execute(sql, params).fetchall()

    rows = []
    for r in raw_rows:
        rd = dict(r)
        fd = rd.get('flagged_dates') or ''
        dates_list = [d.strip() for d in fd.split(',') if d.strip()]
        rd['dates_list'] = sorted(dates_list, reverse=True)
        rows.append(rd)

    ids_list = [r['student_id'] for r in rows]
    ids_comma = ', '.join(ids_list)
    ids_newline = '\n'.join(ids_list)

    return {
        'category_key': category_key,
        'category_label': category_label,
        'timeframe_label': timeframe_label,
        'filter_mode': filter_mode,
        'batch_filter': batch_filter,
        'students': rows,
        'total_students': len(rows),
        'total_occurrences': sum(r['category_count'] for r in rows),
        'ids_list': ids_list,
        'ids_comma': ids_comma,
        'ids_newline': ids_newline
    }


def export_category_students_report(filepath, category_key, category_label, timeframe_label, records, batch_filter='all'):
    """Generates dynamic Excel spreadsheet with native OpenPyXL BarChart for category collection."""
    wb = Workbook()
    ws = wb.active
    ws.title = f'{category_key.title()} Roster'

    thin_border = Border(
        left=Side(style='thin', color='CBD5E1'),
        right=Side(style='thin', color='CBD5E1'),
        top=Side(style='thin', color='CBD5E1'),
        bottom=Side(style='thin', color='CBD5E1')
    )
    header_fill = PatternFill(start_color='1E3A8A', end_color='1E3A8A', fill_type='solid')
    header_font = Font(name='Segoe UI', size=10, bold=True, color='FFFFFF')
    zebra_fill = PatternFill(start_color='F8FAFC', end_color='F8FAFC', fill_type='solid')

    app_st = get_app_settings()
    app_title = app_st.get('app_name', 'Noor-ul-Hifz') or 'Noor-ul-Hifz'

    # Title Banner
    ws.merge_cells('A1:G1')
    ws['A1'] = f'{app_title} V4.3 — Category Roster: {category_label}'
    ws['A1'].font = Font(name='Segoe UI', size=15, bold=True, color='1E3A8A')
    ws['A1'].alignment = Alignment(vertical='center')
    ws.row_dimensions[1].height = 28

    ws['A2'] = f'Duration / Timeframe: {timeframe_label}   |   Batch Filter: {batch_filter}   |   Exported: {datetime.now().strftime("%Y-%m-%d %H:%M")}'
    ws['A2'].font = Font(name='Segoe UI', size=9, italic=True, color='475569')
    ws.row_dimensions[2].height = 18

    # KPI summary cards in A4:D5
    total_students = len(records)
    total_occurrences = sum(r.get('category_count', 0) for r in records)
    kpi_cards = [
        ('TOTAL FLAGGED STUDENTS', f'{total_students} Students'),
        ('TOTAL OCCURRENCES', f'{total_occurrences} Flags'),
        ('TARGET CATEGORY', category_label),
        ('BATCH FILTER', batch_filter if batch_filter != "all" else "All Batches"),
    ]
    for idx, (lbl, val) in enumerate(kpi_cards, start=1):
        c_lbl = ws.cell(4, idx, lbl)
        c_lbl.font = Font(name='Segoe UI', size=8, bold=True, color='64748B')
        c_lbl.alignment = Alignment(horizontal='center', vertical='center')

        c_val = ws.cell(5, idx, val)
        c_val.font = Font(name='Segoe UI', size=11, bold=True, color='1E293B')
        c_val.fill = PatternFill(start_color='F1F5F9', end_color='F1F5F9', fill_type='solid')
        c_val.alignment = Alignment(horizontal='center', vertical='center')
        c_val.border = thin_border
    ws.row_dimensions[4].height = 14
    ws.row_dimensions[5].height = 24

    # Summary table for top students to feed BarChart
    ws.cell(7, 1, 'Student ID & Name').font = Font(name='Segoe UI', size=9, bold=True, color='FFFFFF')
    ws.cell(7, 1).fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')
    ws.cell(7, 2, 'Flags').font = Font(name='Segoe UI', size=9, bold=True, color='FFFFFF')
    ws.cell(7, 2).fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')
    ws.cell(7, 2).alignment = Alignment(horizontal='center')
    ws.row_dimensions[7].height = 18

    chart_limit = min(8, len(records))
    for idx in range(chart_limit):
        r_rec = records[idx]
        r_row = 8 + idx
        ws.cell(r_row, 1, f"{r_rec['student_id']} - {r_rec['student_name']}").font = Font(name='Segoe UI', size=8)
        ws.cell(r_row, 1).border = thin_border
        c_f = ws.cell(r_row, 2, r_rec.get('category_count', 0))
        c_f.font = Font(name='Segoe UI', size=9, bold=True)
        c_f.alignment = Alignment(horizontal='center')
        c_f.border = thin_border
        ws.row_dimensions[r_row].height = 16

    chart_end_row = 7 + max(1, chart_limit)

    # Dynamic Bar Chart
    if records:
        try:
            bc = BarChart()
            bc.type = 'col'
            bc.style = 10
            bc.title = f'Top Students by {category_label}'
            bc.y_axis.title = 'Occurrences'
            bc.x_axis.title = 'Student'
            bc.legend = None
            bc.width = 15
            bc.height = 7.5
            data_ref = Reference(ws, min_col=2, min_row=7, max_row=chart_end_row)
            cat_ref = Reference(ws, min_col=1, min_row=8, max_row=chart_end_row)
            bc.add_data(data_ref, titles_from_data=True)
            bc.set_categories(cat_ref)
            ws.add_chart(bc, 'D7')
        except Exception as e:
            log_error('export_category_report_chart', e)

    # Table of full records starting at row 18
    table_header_row = 18
    headers = ['#', 'Student ID', 'Student Name', 'Batch / Class', 'Flag Count', 'Dates Flagged']
    ws.row_dimensions[table_header_row].height = 24

    for col_idx, h in enumerate(headers, start=1):
        cell = ws.cell(table_header_row, col_idx, h)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal='center', vertical='center')
        cell.border = thin_border

    data_start = table_header_row + 1
    curr_row = data_start
    for idx, r in enumerate(records, start=1):
        ws.row_dimensions[curr_row].height = 19
        ws.cell(curr_row, 1, idx).alignment = Alignment(horizontal='center', vertical='center')
        ws.cell(curr_row, 2, r['student_id']).alignment = Alignment(horizontal='center', vertical='center')
        ws.cell(curr_row, 3, r['student_name'])
        ws.cell(curr_row, 4, r.get('batch_name') or 'Unassigned').alignment = Alignment(horizontal='center', vertical='center')
        c_cnt = ws.cell(curr_row, 5, r.get('category_count', 0))
        c_cnt.alignment = Alignment(horizontal='center', vertical='center')
        c_cnt.font = Font(name='Segoe UI', size=9, bold=True)
        dates_str = ', '.join(r.get('dates_list', [])) if r.get('dates_list') else r.get('flagged_dates', '')
        ws.cell(curr_row, 6, dates_str)

        for c_idx in range(1, 7):
            cell = ws.cell(curr_row, c_idx)
            cell.font = Font(name='Segoe UI', size=9)
            cell.border = thin_border
            if curr_row % 2 == 0:
                cell.fill = zebra_fill
        curr_row += 1

    # Totals Row
    data_end = max(data_start, curr_row - 1)
    ws.row_dimensions[curr_row].height = 22
    ws.cell(curr_row, 1, 'TOTALS').font = Font(name='Segoe UI', size=10, bold=True)
    ws.cell(curr_row, 1).fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
    ws.cell(curr_row, 1).border = thin_border
    ws.cell(curr_row, 1).alignment = Alignment(horizontal='center', vertical='center')

    ws.cell(curr_row, 2, f'{total_students} Students').font = Font(name='Segoe UI', size=10, bold=True)
    ws.cell(curr_row, 2).fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
    ws.cell(curr_row, 2).border = thin_border
    ws.cell(curr_row, 2).alignment = Alignment(horizontal='center', vertical='center')

    for c_idx in (3, 4, 6):
        c = ws.cell(curr_row, c_idx, '')
        c.fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
        c.border = thin_border

    tot_formula = f'=SUM(E{data_start}:E{data_end})' if total_students > 0 else 0
    c_tot = ws.cell(curr_row, 5, tot_formula)
    c_tot.font = Font(name='Segoe UI', size=10, bold=True)
    c_tot.fill = PatternFill(start_color='E2E8F0', end_color='E2E8F0', fill_type='solid')
    c_tot.border = thin_border
    c_tot.alignment = Alignment(horizontal='center', vertical='center')

    for col_idx in range(1, ws.max_column + 1):
        col_letter = get_column_letter(col_idx)
        max_len = 0
        for row_idx in range(1, ws.max_row + 1):
            cell_val = ws.cell(row_idx, col_idx).value
            v_str = str(cell_val or '')
            if not v_str.startswith('='):
                max_len = max(max_len, len(v_str))
        ws.column_dimensions[col_letter].width = max(max_len + 3, 12)

    ws.freeze_panes = f'A{table_header_row + 1}'
    wb.save(filepath)


def export_category_students_pdf(filepath, category_key, category_label, timeframe_label, records, batch_filter='all'):
    """Generates official category roster in PDF format with logo, branding, and copyable student IDs."""
    if not REPORTLAB_AVAILABLE:
        raise ImportError('ReportLab library is required for PDF export.')

    doc = SimpleDocTemplate(
        str(filepath),
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=44
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'CatDocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=15,
        leading=19,
        textColor=colors.HexColor('#1E3A8A')
    )
    subtitle_style = ParagraphStyle(
        'CatDocSubtitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=10,
        leading=14,
        textColor=colors.HexColor('#DC2626') if 'absent' in category_key.lower() else colors.HexColor('#2563EB')
    )
    meta_style = ParagraphStyle(
        'CatMetaStyle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=11,
        textColor=colors.HexColor('#475569')
    )

    app_st = get_app_settings()
    app_name = app_st.get('app_name', 'Noor-ul-Hifz') or 'Noor-ul-Hifz'
    app_sub = app_st.get('app_subtitle', 'نور الحفظ') or 'نور الحفظ'

    story = []

    # 1. Header with Logo & Institute Name
    logo_path = get_branding_logo_path()
    logo_el = None
    if logo_path and Path(logo_path).exists():
        try:
            logo_el = RLImage(logo_path, width=44, height=44)
        except Exception:
            logo_el = None

    header_text = [
        Paragraph(f'<b>{app_name}</b> — {app_sub}', title_style),
        Paragraph(f'OFFICIAL CATEGORY ROSTER: {category_label.upper()}', subtitle_style),
        Paragraph(f'Duration: {timeframe_label}   •   Batch: {batch_filter}   •   Exported: {datetime.now().strftime("%Y-%m-%d %H:%M")}', meta_style)
    ]

    if logo_el:
        hdr_table = Table([[logo_el, header_text]], colWidths=[52, 470])
        hdr_table.setStyle(TableStyle([
            ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
            ('LEFTPADDING', (1,0), (1,0), 8),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ]))
    else:
        hdr_table = Table([[header_text]], colWidths=[522])
        hdr_table.setStyle(TableStyle([('BOTTOMPADDING', (0,0), (-1,-1), 4)]))
    story.append(hdr_table)
    story.append(Spacer(1, 8))

    story.append(HRFlowable(width='100%', thickness=2, color=colors.HexColor('#2563EB'), spaceAfter=10))

    # 2. KPI Summary Box
    total_students = len(records)
    total_occurrences = sum(r.get('category_count', 0) for r in records)
    ids_list = [r['student_id'] for r in records]
    ids_comma = ', '.join(ids_list)

    kpi_data = [
        [
            Paragraph(f'<b>Target Category:</b> {category_label}', styles['Normal']),
            Paragraph(f'<b>Total Flagged Students:</b> {total_students}', styles['Normal']),
            Paragraph(f'<b>Total Recorded Issues:</b> {total_occurrences}', styles['Normal'])
        ],
        [
            Paragraph(f'<b>Timeframe / Duration:</b> {timeframe_label}', styles['Normal']),
            Paragraph(f'<b>Class / Batch:</b> {batch_filter}', styles['Normal']),
            ''
        ],
        [
            Paragraph(f'<b>Student ID Quick Reference:</b> <font color="#2563EB"><b>{ids_comma or "None"}</b></font>', styles['Normal']),
            '', ''
        ]
    ]
    k_table = Table(kpi_data, colWidths=[180, 170, 172])
    k_table.setStyle(TableStyle([
        ('SPAN', (0,2), (2,2)),
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F8FAFC')),
        ('BOX', (0,0), (-1,-1), 0.75, colors.HexColor('#CBD5E1')),
        ('INNERGRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ('TOPPADDING', (0,0), (-1,-1), 5),
        ('BOTTOMPADDING', (0,0), (-1,-1), 5),
        ('LEFTPADDING', (0,0), (-1,-1), 8),
        ('RIGHTPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(k_table)
    story.append(Spacer(1, 12))

    # 3. Roster Table
    story.append(Paragraph(f'<b>Collected Students Roster ({total_students} Found)</b>', styles['Heading3']))
    story.append(Spacer(1, 4))

    roster_header = ['#', 'Student ID', 'Student Name', 'Batch / Class', 'Flags', 'Dates Flagged']
    roster_data = [roster_header]
    for idx, r in enumerate(records, start=1):
        dates_str = ', '.join(r.get('dates_list', [])) if r.get('dates_list') else r.get('flagged_dates', '')
        roster_data.append([
            str(idx),
            r['student_id'],
            r['student_name'],
            r.get('batch_name') or 'Unassigned',
            str(r.get('category_count', 0)),
            dates_str
        ])

    rost_table = Table(roster_data, colWidths=[30, 75, 150, 110, 50, 107])
    rost_table.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1E3A8A')),
        ('TEXTCOLOR', (0,0), (-1,0), colors.whitesmoke),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('FONTSIZE', (0,0), (-1,0), 8),
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('ALIGN', (2,1), (2,-1), 'LEFT'),
        ('ALIGN', (5,1), (5,-1), 'LEFT'),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
        ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F8FAFC')]),
    ]))
    story.append(rost_table)
    story.append(Spacer(1, 16))

    # 4. Signatures
    sig_data = [
        ['', ''],
        ['____________________________', '____________________________'],
        ['Teacher / Ustad Signature', 'Principal / Nazim Signature']
    ]
    sig_table = Table(sig_data, colWidths=[260, 262])
    sig_table.setStyle(TableStyle([
        ('ALIGN', (0,0), (-1,-1), 'CENTER'),
        ('FONTNAME', (0,1), (-1,-1), 'Helvetica'),
        ('FONTSIZE', (0,2), (-1,2), 8),
        ('TEXTCOLOR', (0,2), (-1,2), colors.HexColor('#64748B')),
        ('BOTTOMPADDING', (0,0), (-1,-1), 2),
    ]))
    story.append(KeepTogether(sig_table))

    doc.build(story, canvasmaker=NumberedCanvas)

def totals():
    cat_keys = get_category_keys()
    sums = ','.join(f'COALESCE(SUM("{k}"),0) "{k}"' for k in cat_keys)
    with conn() as c:
        students = c.execute('SELECT COUNT(*) n FROM students').fetchone()['n']
        logs     = c.execute('SELECT COUNT(*) n FROM daily_logs').fetchone()['n']
        days     = c.execute('SELECT COUNT(DISTINCT log_date) n FROM daily_logs').fetchone()['n']
        batches  = c.execute('SELECT COUNT(*) n FROM batches').fetchone()['n']
        today    = c.execute(f'SELECT {sums} FROM daily_logs WHERE log_date=?',
                             (date.today().isoformat(),)).fetchone()
        return students, logs, days, today, cat_keys, batches

def recent_days(limit=7):
    cat_keys = get_category_keys()
    sums = ','.join(f'COALESCE(SUM("{k}"),0) "{k}"' for k in cat_keys)
    with conn() as c:
        rows = c.execute(f'''SELECT log_date, COUNT(*) students, {sums}
            FROM daily_logs GROUP BY log_date ORDER BY log_date DESC LIMIT ?''',
            (limit,)).fetchall()
        return rows, cat_keys

# ═════════════════════════════════════════════════════════════════
#  GUI APP
# ═════════════════════════════════════════════════════════════════

class App(tk.Tk):
    def __init__(self):
        super().__init__()

        setup_logging()
        migration_err = migrate_legacy_db()
        init_db()

        # Load User Customisation Settings
        settings = get_app_settings()
        self.theme_mode = settings.get('theme_mode', 'light')
        self.accent_color = settings.get('accent_color', '#4776D8')
        self.font_scale_key = settings.get('font_scale', 'normal')
        if self.font_scale_key not in FONT_SCALES:
            self.font_scale_key = 'normal'

        self.app_name = settings.get('app_name', 'Noor-ul-Hifz') or 'Noor-ul-Hifz'
        self.app_subtitle = settings.get('app_subtitle', 'نور الحفظ') or 'نور الحفظ'
        self.app_icon_type = settings.get('app_icon_type', 'preset')
        self.app_icon_preset = settings.get('app_icon_preset', 'ن')
        self.app_icon_text = settings.get('app_icon_text', 'ن')
        self.app_icon_image_path = settings.get('app_icon_image_path', '')

        self.font_scale = FONT_SCALES[self.font_scale_key]
        self.theme = get_theme_palette(self.theme_mode, self.accent_color)
        self.title(f'{self.app_name} V4.3 — {self.app_subtitle}')
        self.geometry('1340x820')
        self.minsize(1140, 720)
        self.update_window_icon()

        self.current = None
        self.active_page = 'dashboard'
        self.settings_section = 'brand'
        self.batch_view_mode = 'roster'
        self.batch_analytics_timeframe = 'month'

        # Student Report filter state
        self.filter_mode = 'all'
        self.filter_records = []
        self.all_student_records = []

        self.setup_style()
        self.build_shell()
        self.show_page('dashboard')

        if migration_err:
            self.after(200, lambda: messagebox.showwarning(
                'Database migration warning',
                f'Could not migrate the legacy database:\n\n{migration_err}\n\n'
                f'Check the log file at:\n{LOG_PATH}', parent=self))

    def update_window_icon(self):
        try:
            if self.app_icon_type == 'custom_image' and self.app_icon_image_path and os.path.exists(self.app_icon_image_path):
                if PIL_AVAILABLE:
                    pil_img = Image.open(self.app_icon_image_path)
                    self._window_icon_photo = ImageTk.PhotoImage(pil_img)
                    self.iconphoto(True, self._window_icon_photo)
                    return
            ico_path = APP_DIR / 'icon.ico'
            if ico_path.exists():
                self.iconbitmap(str(ico_path))
        except Exception as e:
            logging.debug(f'Window icon update: {e}')

    def create_logo_badge(self, parent, size=44, bg_color=None, fg_color=None,
                          icon_type=None, icon_preset=None, icon_text=None, icon_image_path=None):
        bg = bg_color or self.theme['accent']
        fg = fg_color or self.theme['accent_text']
        itype = icon_type if icon_type is not None else self.app_icon_type
        ipreset = icon_preset if icon_preset is not None else (self.app_icon_preset or 'ن')
        itext = icon_text if icon_text is not None else self.app_icon_text
        ipath = icon_image_path if icon_image_path is not None else self.app_icon_image_path

        box = tk.Frame(parent, bg=bg, width=size, height=size)
        box.pack_propagate(False)

        # 1. Custom image if set
        if itype == 'custom_image' and ipath and os.path.exists(ipath) and PIL_AVAILABLE:
            try:
                img = Image.open(ipath)
                target_w = max(10, size - 8)
                target_h = max(10, size - 8)
                img.thumbnail((target_w, target_h), Image.Resampling.LANCZOS)
                tk_img = ImageTk.PhotoImage(img)
                lbl = tk.Label(box, image=tk_img, bg=bg)
                lbl.image = tk_img  # Keep reference so Tk does not GC it
                lbl.pack(expand=True)
                return box
            except Exception as e:
                logging.warning(f"Could not load logo image {ipath}: {e}")

        # 2. Custom text / letter / emoji
        if itype == 'custom_text' and itext and itext.strip():
            txt = itext.strip()
            if len(txt) <= 2:
                font_size = max(11, int(size * 0.43))
            elif len(txt) <= 4:
                font_size = max(9, int(size * 0.30))
            else:
                font_size = max(8, int(size * 0.22))
            font_family = 'Segoe UI Emoji' if any(ord(c) > 0x2000 for c in txt) else 'Segoe UI'
            lbl = tk.Label(box, text=txt, bg=bg, fg=fg, font=(font_family, font_size, 'bold'))
            lbl.pack(expand=True)
            return box

        # 3. Preset icon
        preset_char = ipreset or 'ن'
        font_family = 'Segoe UI' if preset_char == 'ن' else 'Segoe UI Emoji'
        font_size = max(11, int(size * 0.43))
        lbl = tk.Label(box, text=preset_char, bg=bg, fg=fg, font=(font_family, font_size, 'bold'))
        lbl.pack(expand=True)
        return box

    # ── Styles ───────────────────────────────────────────────────

    def setup_style(self):
        st = ttk.Style(self)
        try:
            st.theme_use('clam')
        except tk.TclError:
            pass

        fb = self.font_scale['base']
        st.configure('TButton', font=('Segoe UI', fb), padding=(13, 8), relief='flat', borderwidth=0)
        st.configure('Accent.TButton', font=('Segoe UI', fb, 'bold'), padding=(15, 9), relief='flat', borderwidth=0)
        st.configure('Danger.TButton', font=('Segoe UI', fb), padding=(13, 8), relief='flat', borderwidth=0)
        st.configure('Filter.TButton', font=('Segoe UI', fb, 'bold'), padding=(10, 6), relief='flat')
        st.configure('TEntry', font=('Segoe UI', fb), padding=6, relief='flat')
        st.configure('TCombobox', font=('Segoe UI', fb), padding=5)
        st.configure('Treeview', font=('Segoe UI', fb), rowheight=38, borderwidth=0)
        st.configure('Treeview.Heading', font=('Segoe UI', fb, 'bold'), padding=8, relief='flat')

    def apply_tree_style(self):
        st = ttk.Style(self)
        th = self.theme
        fb = self.font_scale['base']

        st.configure('Treeview',
                     background=th['surface'],
                     fieldbackground=th['surface'],
                     foreground=th['text'],
                     rowheight=38,
                     font=('Segoe UI', fb),
                     borderwidth=0)
        st.map('Treeview',
               background=[('selected', th['accent'])],
               foreground=[('selected', th['accent_text'])])

        st.configure('Treeview.Heading',
                     background=th['table_head'],
                     foreground=th['muted'],
                     font=('Segoe UI', fb, 'bold'),
                     padding=8)

        st.configure('TButton', background=th['surface'], foreground=th['text'])
        st.map('TButton', background=[('active', th['sidebar_hover'])], foreground=[('active', th['text'])])

        st.configure('Accent.TButton', background=th['accent'], foreground=th['accent_text'])
        st.map('Accent.TButton', background=[('active', th['accent_dark'])])

        st.configure('Danger.TButton', background=th['danger'], foreground='#FFFFFF')
        st.map('Danger.TButton', background=[('active', darken(th['danger'], 0.2))])

        st.configure('Filter.TButton', background=th['accent_soft'], foreground=th['accent'])
        st.map('Filter.TButton', background=[('active', th['accent'])], foreground=[('active', th['accent_text'])])

        st.configure('TEntry', fieldbackground=th['surface'], foreground=th['text'], bordercolor=th['border'])

    # ── Shell Layout ─────────────────────────────────────────────

    def build_shell(self):
        th = self.theme
        self.configure(bg=th['bg'])

        self.sidebar = tk.Frame(self, bg=th['sidebar'], width=244, highlightthickness=1, highlightbackground=th['border'])
        self.sidebar.pack(side='left', fill='y')
        self.sidebar.pack_propagate(False)

        self.content = tk.Frame(self, bg=th['bg'])
        self.content.pack(side='left', fill='both', expand=True)

        # Brand header
        brand = tk.Frame(self.sidebar, bg=th['sidebar'])
        brand.pack(fill='x', padx=18, pady=(22, 26))

        logo = self.create_logo_badge(brand, size=44)
        logo.pack(side='left')

        bt = tk.Frame(brand, bg=th['sidebar'])
        bt.pack(side='left', padx=11)
        self.sidebar_brand_label = tk.Label(bt, text=self.app_name, bg=th['sidebar'], fg=th['text'], font=('Segoe UI', 12, 'bold'))
        self.sidebar_brand_label.pack(anchor='w')

        badge_box = tk.Frame(bt, bg=th['sidebar'])
        badge_box.pack(anchor='w', pady=(1, 0))
        self.sidebar_sub_label = tk.Label(badge_box, text=self.app_subtitle, bg=th['sidebar'], fg=th['muted'], font=('Segoe UI', 9))
        self.sidebar_sub_label.pack(side='left')
        v_pill = tk.Label(badge_box, text='V4.3', bg=th['accent_soft'], fg=th['accent'], font=('Segoe UI', 7, 'bold'), padx=5, pady=0)
        v_pill.pack(side='left', padx=(6, 0))

        tk.Label(self.sidebar, text='WORKSPACE', bg=th['sidebar'], fg=th['muted'], font=('Segoe UI', 8, 'bold')).pack(anchor='w', padx=22, pady=(0, 8))

        self.nav_buttons = {}
        nav = [
            ('dashboard', 'Dashboard',          '▦'),
            ('batches',   'Batches & Classes',  '👥'),
            ('import',    'Import Daily Report', '↥'),
            ('manual',    'Manual Entry',        '＋'),
            ('report',    'Collect Report',      '◎'),
            ('all',       'All Students',        '▤'),
            ('settings',  'App Settings',        '⚙'),
        ]
        for key, title, icon in nav:
            b = tk.Button(self.sidebar, text=f'  {icon}   {title}',
                          command=lambda k=key: self.show_page(k), anchor='w',
                          relief='flat', bd=0, cursor='hand2',
                          font=('Segoe UI', self.font_scale['nav']), padx=14, pady=11)
            b.pack(fill='x', padx=10, pady=2)
            self.nav_buttons[key] = b

        sep = tk.Frame(self.sidebar, bg=th['border'], height=1)
        sep.pack(fill='x', padx=22, pady=(18, 12))

        # Quick Info
        tk.Label(self.sidebar, text='SYSTEM STATUS', bg=th['sidebar'], fg=th['muted'], font=('Segoe UI', 8, 'bold')).pack(anchor='w', padx=22)
        tk.Label(self.sidebar, text='V4.3 Ultra-Fast Engine', bg=th['sidebar'], fg=th['text'], font=('Segoe UI', 9, 'bold')).pack(anchor='w', padx=22, pady=(6, 2))
        tk.Label(self.sidebar, text='SQLite WAL · Local & Private', bg=th['sidebar'], fg=th['muted'], font=('Segoe UI', 8)).pack(anchor='w', padx=22)

        # Bottom actions
        bottom = tk.Frame(self.sidebar, bg=th['sidebar'])
        bottom.pack(side='bottom', fill='x', padx=10, pady=14)

        theme_icon = '☀  Light Mode' if th['is_dark'] else '☾  Dark Mode'
        self.theme_btn = tk.Button(bottom, text=theme_icon, command=self.quick_toggle_theme,
                                   relief='flat', bd=0, anchor='w', cursor='hand2',
                                   font=('Segoe UI', 9), padx=12, pady=8)
        self.theme_btn.pack(fill='x', pady=1)

        tk.Button(bottom, text='💾  Backup database', command=self.do_backup,
                  relief='flat', bd=0, anchor='w', cursor='hand2',
                  font=('Segoe UI', 9), padx=12, pady=6).pack(fill='x', pady=1)

        tk.Button(bottom, text='📁  Open data folder', command=self.open_data_folder,
                  relief='flat', bd=0, anchor='w', cursor='hand2',
                  font=('Segoe UI', 9), padx=12, pady=6).pack(fill='x', pady=1)

        # App Header
        self.header = tk.Frame(self.content, bg=th['surface'], height=68, highlightthickness=1, highlightbackground=th['border'])
        self.header.pack(fill='x')
        self.header.pack_propagate(False)

        hleft = tk.Frame(self.header, bg=th['surface'])
        hleft.pack(side='left', padx=28, pady=12)

        self.header_title = tk.Label(hleft, text='', bg=th['surface'], fg=th['text'], font=('Segoe UI', self.font_scale['title'], 'bold'))
        self.header_title.pack(anchor='w')
        self.header_hint = tk.Label(hleft, text='', bg=th['surface'], fg=th['muted'], font=('Segoe UI', 8))
        self.header_hint.pack(anchor='w', pady=(1, 0))

        hright = tk.Frame(self.header, bg=th['surface'])
        hright.pack(side='right', padx=26)
        tk.Label(hright, text=f'{self.app_subtitle} V4.3', bg=th['surface'], fg=th['muted'], font=('Segoe UI', 8, 'bold')).pack(side='right')

        # Main Page Container
        self.page = tk.Frame(self.content, bg=th['bg'])
        self.page.pack(fill='both', expand=True)
        self.apply_tree_style()

    # ── Theme, Accent, Customisation Management ──────────────────

    def set_customisation(self, mode=None, accent=None, scale=None):
        changed = False
        if mode and mode != self.theme_mode:
            self.theme_mode = mode
            save_app_setting('theme_mode', mode)
            changed = True
        if accent and accent != self.accent_color:
            self.accent_color = accent
            save_app_setting('accent_color', accent)
            changed = True
        if scale and scale != self.font_scale_key:
            self.font_scale_key = scale
            self.font_scale = FONT_SCALES[scale]
            save_app_setting('font_scale', scale)
            changed = True

        if changed:
            self.theme = get_theme_palette(self.theme_mode, self.accent_color)
            for w in self.winfo_children():
                w.destroy()
            self.setup_style()
            self.build_shell()
            self.show_page(self.active_page)

    def quick_toggle_theme(self):
        new_mode = 'light' if self.theme_mode == 'dark' else 'dark'
        self.set_customisation(mode=new_mode)

    def set_branding(self, name=None, subtitle=None, icon_type=None, icon_preset=None, icon_text=None, icon_image_path=None):
        if name is not None:
            self.app_name = name.strip() or 'Noor-ul-Hifz'
            save_app_setting('app_name', self.app_name)
        if subtitle is not None:
            self.app_subtitle = subtitle.strip() or 'نور الحفظ'
            save_app_setting('app_subtitle', self.app_subtitle)
        if icon_type is not None:
            self.app_icon_type = icon_type
            save_app_setting('app_icon_type', self.app_icon_type)
        if icon_preset is not None:
            self.app_icon_preset = icon_preset
            save_app_setting('app_icon_preset', self.app_icon_preset)
        if icon_text is not None:
            self.app_icon_text = icon_text
            save_app_setting('app_icon_text', self.app_icon_text)
        if icon_image_path is not None:
            self.app_icon_image_path = icon_image_path
            save_app_setting('app_icon_image_path', self.app_icon_image_path)

        self.title(f'{self.app_name} V4.3 — {self.app_subtitle}')
        self.update_window_icon()
        for w in self.winfo_children():
            w.destroy()
        self.setup_style()
        self.build_shell()
        self.show_page(self.active_page)

    def style_nav(self, active):
        th = self.theme
        for key, b in self.nav_buttons.items():
            if key == active:
                b.configure(bg=th['sidebar_active'], fg=th['accent'], font=('Segoe UI', self.font_scale['nav'], 'bold'))
            else:
                b.configure(bg=th['sidebar'], fg=th['text'], font=('Segoe UI', self.font_scale['nav']))
        self.theme_btn.configure(bg=th['sidebar'], fg=th['text'])

    def clear_page(self):
        for w in self.page.winfo_children():
            w.destroy()

    def show_page(self, key):
        self.active_page = key
        self.clear_page()
        self.style_nav(key)

        titles = {
            'dashboard': ('Student Monitoring', 'Daily overview, record health, and quick actions.'),
            'batches':   ('Batches & Study Classes', 'Class rosters, student enrolment, and multi-period comparative analytics.'),
            'import':    ('Import Daily Report', 'Select, review and import the formatted Excel report.'),
            'manual':    ('Manual Daily Entry', 'Record a student directly without Excel into the local database.'),
            'report':    ('Collect Student Report', 'Find a student with V4.3 multi-faceted date/week/month/year filters and visual progress metrics.'),
            'all':       ('All Students Directory', 'Cumulative totals and roster for every student stored locally.'),
            'settings':  ('App Settings & Customisation', 'Configure branding, logo icon, themes, accent palettes, font scale, categories, and import cells.'),
        }
        self.header_title.config(text=titles[key][0])
        self.header_hint.config(text=titles[key][1])

        page_builders = {
            'dashboard': self.build_dashboard,
            'batches':   self.build_batches,
            'import':    self.build_import,
            'manual':    self.build_manual,
            'report':    self.build_report,
            'all':       self.build_all,
            'settings':  self.build_settings
        }
        page_builders[key]()

    # ── Reusable UI Components ───────────────────────────────────

    def card(self, parent, **kw):
        return tk.Frame(parent, bg=self.theme['surface'],
                        highlightbackground=self.theme['border'],
                        highlightthickness=1, **kw)

    def section_title(self, parent, title, subtitle=None):
        box = tk.Frame(parent, bg=self.theme['bg'])
        box.pack(fill='x', pady=(0, 14))
        tk.Label(box, text=title, bg=self.theme['bg'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'] + 6, 'bold')).pack(anchor='w')
        if subtitle:
            tk.Label(box, text=subtitle, bg=self.theme['bg'], fg=self.theme['muted'],
                     font=('Segoe UI', self.font_scale['base'])).pack(anchor='w', pady=(2, 0))
        return box

    def stat_card(self, parent, label, value, hint='', accent=None):
        c = self.card(parent)
        c.pack(side='left', fill='both', expand=True, padx=(0, 10))
        if accent:
            tk.Frame(c, bg=accent, width=4).pack(side='left', fill='y')
        inner = tk.Frame(c, bg=self.theme['surface'])
        inner.pack(fill='both', expand=True, padx=16, pady=13)
        tk.Label(inner, text=value, bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['stat'], 'bold')).pack(anchor='w')
        tk.Label(inner, text=label, bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', self.font_scale['base'], 'bold')).pack(anchor='w', pady=(2, 0))
        if hint:
            tk.Label(inner, text=hint, bg=self.theme['surface'], fg=self.theme['muted'],
                     font=('Segoe UI', self.font_scale['base'] - 1)).pack(anchor='w', pady=(4, 0))
        return c

    def do_backup(self):
        ts = datetime.now().strftime('%Y%m%d_%H%M%S')
        dest = filedialog.asksaveasfilename(
            title='Save database backup', defaultextension='.db',
            initialfile=f'student_logs_backup_{ts}.db',
            filetypes=[('SQLite database', '*.db'), ('All files', '*.*')], parent=self)
        if not dest:
            return
        try:
            saved = backup_database(dest)
            messagebox.showinfo('Backup complete', f'Database backed up to:\n{saved}', parent=self)
        except Exception as exc:
            log_error('do_backup', exc)
            messagebox.showerror('Backup failed', f'{type(exc).__name__}: {exc}', parent=self)

    def open_data_folder(self):
        folder = DB_PATH.parent
        folder.mkdir(parents=True, exist_ok=True)
        try:
            os.startfile(str(folder))
        except Exception as exc:
            log_error('open_data_folder', exc)
            messagebox.showinfo('Data folder', str(folder), parent=self)

    # ── Page: Dashboard ──────────────────────────────────────────

    def build_dashboard(self):
        cat_labels = get_category_labels()
        wrap = tk.Frame(self.page, bg=self.theme['bg'])
        wrap.pack(fill='both', expand=True, padx=28, pady=24)
        self.section_title(wrap, 'Daily Overview', f'Today: {date.today().strftime("%A, %d %B %Y")}')

        students, logs, days, today, cat_keys, batches = totals()

        stats = tk.Frame(wrap, bg=self.theme['bg'])
        stats.pack(fill='x', pady=(0, 16))
        self.stat_card(stats, 'Registered Students', str(students), 'Saved locally', self.theme['accent'])
        self.stat_card(stats, 'Batches / Classes', str(batches), 'Configured groups', self.theme['accent'])
        colors = [self.theme['danger'], self.theme['warning'], self.theme['success']]
        for i, k in enumerate(cat_keys[:1]):
            self.stat_card(stats, f'{cat_labels[k]} today', str(today[k]),
                           f'{cat_labels[k]} today', colors[i % len(colors)])
        self.stat_card(stats, 'Total Recorded Days', str(days), 'Active dates logged', self.theme['success'])

        lower = tk.Frame(wrap, bg=self.theme['bg'])
        lower.pack(fill='both', expand=True)

        # Recent daily records table
        recent = self.card(lower)
        recent.pack(side='left', fill='both', expand=True, padx=(0, 10))

        top = tk.Frame(recent, bg=self.theme['surface'])
        top.pack(fill='x', padx=18, pady=(16, 10))
        tk.Label(top, text='Recent Daily Records', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(side='left')
        tk.Button(top, text='View all students →', command=lambda: self.show_page('all'),
                  bg=self.theme['surface'], fg=self.theme['accent'], relief='flat', bd=0,
                  cursor='hand2', font=('Segoe UI', 9, 'bold')).pack(side='right')

        cols = ('date', 'students') + tuple(cat_keys)
        tree = ttk.Treeview(recent, columns=cols, show='headings', height=8)
        heads = ['Date', 'Students'] + [cat_labels[k] for k in cat_keys]
        bw = max(65, 460 // max(len(cat_keys), 1))
        widths = [110, 80] + [bw] * len(cat_keys)

        for c, h, w in zip(cols, heads, widths):
            tree.heading(c, text=h)
            tree.column(c, width=w, anchor='center')

        # Zebra striping
        tree.tag_configure('oddrow', background=self.theme['row_odd'])
        tree.tag_configure('evenrow', background=self.theme['row_even'])

        rows, _ = recent_days()
        for idx, r in enumerate(rows):
            tag = 'evenrow' if idx % 2 == 0 else 'oddrow'
            tree.insert('', 'end', values=(r['log_date'], r['students']) + tuple(r[k] for k in cat_keys), tags=(tag,))
        tree.pack(fill='both', expand=True, padx=12, pady=(0, 12))

        # Quick Actions Card
        quick = self.card(lower)
        quick.pack(side='right', fill='both', expand=False, ipadx=14, padx=(6, 0))
        tk.Label(quick, text='Quick Navigation', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(18, 4))
        tk.Label(quick, text='Fast workflows & record lookups.', bg=self.theme['surface'],
                 fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 14))

        actions = [
            ('Batches & Classes', 'Manage study groups & classes', lambda: self.show_page('batches')),
            ('Import Daily Report', 'Read Excel template file', lambda: self.show_page('import')),
            ('Collect Student Report', 'Filter by Date/Week/Month', lambda: self.show_page('report')),
            ('Manual Entry', 'Direct student log', lambda: self.show_page('manual')),
            ('App Customisation', 'Change theme & accent colors', lambda: self.show_page('settings')),
        ]
        for title, desc, cmd in actions:
            b = tk.Button(quick, text=title, command=cmd,
                          bg=self.theme['surface2'], fg=self.theme['text'],
                          activebackground=self.theme['sidebar_hover'], activeforeground=self.theme['text'],
                          relief='flat', bd=0, cursor='hand2', anchor='w', padx=14, pady=9,
                          font=('Segoe UI', 9, 'bold'))
            b.pack(fill='x', padx=18, pady=3)
            tk.Label(quick, text=desc, bg=self.theme['surface'], fg=self.theme['muted'],
                     font=('Segoe UI', 8)).pack(anchor='w', padx=32, pady=(0, 4))

        tk.Label(quick, text=f'{len(cat_keys)} Active Categories · V4.3 Speed',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 8)).pack(anchor='w', padx=20, pady=(14, 18))

    # ── Page: Batches & Study Classes (V4.3 With Progress & Comparative Analytics) ──

    def build_batches(self):
        wrap = tk.Frame(self.page, bg=self.theme['bg'])
        wrap.pack(fill='both', expand=True, padx=28, pady=24)
        self.section_title(wrap, 'Batches & Study Classes',
                           'Class rosters, student enrolment, and multi-period comparative analytics.')

        # Top Segmented Navigation (Roster vs Analytics)
        v_bar = self.card(wrap)
        v_bar.pack(fill='x', pady=(0, 14))
        v_inner = tk.Frame(v_bar, bg=self.theme['surface'])
        v_inner.pack(fill='x', padx=8, pady=8)

        cur_view = getattr(self, 'batch_view_mode', 'roster')

        def set_view(m):
            self.batch_view_mode = m
            self.show_page('batches')

        modes = [
            ('roster',    '👥  Class Rosters & Enrolment'),
            ('analytics', '📊  Progress & Comparative Analytics')
        ]
        for m_key, m_label in modes:
            is_a = (cur_view == m_key)
            btn = tk.Button(v_inner, text=m_label, relief='flat', cursor='hand2',
                            bg=self.theme['accent'] if is_a else self.theme['surface2'],
                            fg=self.theme['accent_text'] if is_a else self.theme['text'],
                            activebackground=self.theme['accent_dark'] if is_a else self.theme['sidebar_hover'],
                            activeforeground=self.theme['accent_text'] if is_a else self.theme['text'],
                            font=('Segoe UI', self.font_scale['base'], 'bold' if is_a else 'normal'),
                            padx=16, pady=8, command=lambda k=m_key: set_view(k))
            btn.pack(side='left', padx=4)

        if cur_view == 'roster':
            self._build_batches_roster(wrap)
        else:
            self._build_batches_analytics(wrap)

    def _build_batches_roster(self, wrap):
        # Top Stat cards
        stats_box = tk.Frame(wrap, bg=self.theme['bg'])
        stats_box.pack(fill='x', pady=(0, 14))

        batches = get_batches()
        all_students = get_students_for_batch('all')
        unassigned_students = get_students_for_batch('unassigned')
        enrolled_count = len(all_students) - len(unassigned_students)

        self.stat_card(stats_box, 'Active Batches', str(len(batches)), 'Configured groups', self.theme['accent'])
        self.stat_card(stats_box, 'Enrolled Students', str(enrolled_count), 'Assigned to a batch', self.theme['success'])
        self.stat_card(stats_box, 'Unassigned Students', str(len(unassigned_students)), 'No batch assigned yet', self.theme['warning'])
        self.stat_card(stats_box, 'Total Roster', str(len(all_students)), 'Students stored locally', self.theme['accent'])

        # Split Container
        main_split = tk.Frame(wrap, bg=self.theme['bg'])
        main_split.pack(fill='both', expand=True)

        left_pane = tk.Frame(main_split, bg=self.theme['bg'], width=380)
        left_pane.pack(side='left', fill='y', padx=(0, 14))
        left_pane.pack_propagate(False)

        right_pane = tk.Frame(main_split, bg=self.theme['bg'])
        right_pane.pack(side='left', fill='both', expand=True)

        # ── LEFT PANE: Create Batch + List ──
        create_card = self.card(left_pane)
        create_card.pack(fill='x', pady=(0, 12))

        tk.Label(create_card, text='Create New Batch / Class', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 11, 'bold')).pack(anchor='w', padx=16, pady=(14, 2))
        tk.Label(create_card, text='Define a class, timing, or study group.', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 8)).pack(anchor='w', padx=16, pady=(0, 10))

        c_form = tk.Frame(create_card, bg=self.theme['surface'])
        c_form.pack(fill='x', padx=16, pady=(0, 10))

        tk.Label(c_form, text='Batch / Class Name:', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 8, 'bold')).pack(anchor='w')
        new_batch_name_var = tk.StringVar()
        ttk.Entry(c_form, textvariable=new_batch_name_var).pack(fill='x', pady=(2, 6))

        tk.Label(c_form, text='Description / Timing (Optional):', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 8, 'bold')).pack(anchor='w')
        new_batch_desc_var = tk.StringVar()
        ttk.Entry(c_form, textvariable=new_batch_desc_var).pack(fill='x', pady=(2, 10))

        create_msg = tk.Label(create_card, text='', bg=self.theme['surface'], fg=self.theme['danger'], font=('Segoe UI', 8))
        create_msg.pack(anchor='w', padx=16)

        def do_create_batch():
            name = new_batch_name_var.get().strip()
            desc = new_batch_desc_var.get().strip()
            if not name:
                create_msg.config(text='Batch name is required.', fg=self.theme['danger'])
                return
            try:
                add_batch(name, desc)
                new_batch_name_var.set('')
                new_batch_desc_var.set('')
                create_msg.config(text=f'Batch "{name}" created!', fg=self.theme['success'])
                self.show_page('batches')
            except Exception as e:
                create_msg.config(text=str(e), fg=self.theme['danger'])

        ttk.Button(create_card, text='+ Create Batch', style='Accent.TButton', command=do_create_batch).pack(anchor='w', padx=16, pady=(0, 14))

        # Existing Batches List Card
        batch_list_card = self.card(left_pane)
        batch_list_card.pack(fill='both', expand=True)

        list_head = tk.Frame(batch_list_card, bg=self.theme['surface'])
        list_head.pack(fill='x', padx=16, pady=(12, 6))
        tk.Label(list_head, text='Configured Batches', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 11, 'bold')).pack(side='left')

        # Treeview for Batches
        batch_tree_cols = ('name', 'count')
        batch_tree = ttk.Treeview(batch_list_card, columns=batch_tree_cols, show='headings', height=8)
        batch_tree.heading('name', text='Batch / Group Name')
        batch_tree.column('name', width=220, anchor='w')
        batch_tree.heading('count', text='Students')
        batch_tree.column('count', width=80, anchor='center')

        batch_tree.tag_configure('special', background=self.theme['accent_soft'])
        batch_tree.tag_configure('oddrow', background=self.theme['row_odd'])
        batch_tree.tag_configure('evenrow', background=self.theme['row_even'])

        ys_b = ttk.Scrollbar(batch_list_card, orient='vertical', command=batch_tree.yview)
        batch_tree.configure(yscrollcommand=ys_b.set)
        batch_tree.pack(fill='both', expand=True, padx=10, pady=(0, 8))

        b_actions = tk.Frame(batch_list_card, bg=self.theme['surface'])
        b_actions.pack(fill='x', padx=10, pady=(0, 12))

        self._selected_batch = 'all'

        def populate_batches_tree():
            for x in batch_tree.get_children():
                batch_tree.delete(x)
            all_s = get_students_for_batch('all')
            unassigned_s = get_students_for_batch('unassigned')
            batch_tree.insert('', 'end', iid='__all__', values=('★ All Batches', len(all_s)), tags=('special',))
            batch_tree.insert('', 'end', iid='__unassigned__', values=('— Unassigned Students', len(unassigned_s)), tags=('special',))
            for idx, b in enumerate(get_batches()):
                tag = 'evenrow' if idx % 2 == 0 else 'oddrow'
                batch_tree.insert('', 'end', iid=b['name'], values=(b['name'], b['student_count']), tags=(tag,))

        populate_batches_tree()
        batch_tree.selection_set('__all__')

        def on_batch_select(e=None):
            sel = batch_tree.selection()
            if not sel:
                return
            item = sel[0]
            if item == '__all__':
                self._selected_batch = 'all'
            elif item == '__unassigned__':
                self._selected_batch = 'unassigned'
            else:
                self._selected_batch = item
            refresh_students_table()

        batch_tree.bind('<<TreeviewSelect>>', on_batch_select)

        def edit_batch_action():
            sel = batch_tree.selection()
            if not sel or sel[0] in ('__all__', '__unassigned__'):
                messagebox.showinfo('Select Batch', 'Please select a custom batch from the list to rename/edit.', parent=self)
                return
            b_name = sel[0]
            batches_dict = {b['name']: b for b in get_batches()}
            b_info = batches_dict.get(b_name)
            self._edit_batch_dialog(b_name, b_info['description'] if b_info else '', lambda: self.show_page('batches'))

        def delete_batch_action():
            sel = batch_tree.selection()
            if not sel or sel[0] in ('__all__', '__unassigned__'):
                messagebox.showinfo('Select Batch', 'Please select a custom batch from the list to delete.', parent=self)
                return
            b_name = sel[0]
            if messagebox.askyesno('Delete Batch?',
                                   f'Delete batch "{b_name}"?\n\nStudents assigned to this batch will be set to Unassigned.\nTheir performance records will NOT be deleted.',
                                   parent=self):
                delete_batch(b_name)
                self.show_page('batches')

        ttk.Button(b_actions, text='✏ Rename / Edit', command=edit_batch_action).pack(side='left', padx=(0, 6))
        ttk.Button(b_actions, text='🗑 Delete', style='Danger.TButton', command=delete_batch_action).pack(side='left')

        # ── RIGHT PANE: Students Roster in Selected Batch ──
        roster_card = self.card(right_pane)
        roster_card.pack(fill='both', expand=True)

        roster_head = tk.Frame(roster_card, bg=self.theme['surface'])
        roster_head.pack(fill='x', padx=18, pady=(14, 10))

        roster_title_lbl = tk.Label(roster_head, text='Students Roster', bg=self.theme['surface'], fg=self.theme['text'],
                                    font=('Segoe UI', self.font_scale['heading'], 'bold'))
        roster_title_lbl.pack(side='left')

        search_fr = tk.Frame(roster_head, bg=self.theme['surface'])
        search_fr.pack(side='right')
        tk.Label(search_fr, text='Search:', bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(0, 6))
        batch_search_var = tk.StringVar()
        batch_search_entry = ttk.Entry(search_fr, textvariable=batch_search_var, width=18)
        batch_search_entry.pack(side='left')

        cat_keys = get_category_keys()
        cat_labels = get_category_labels()

        s_cols = ('id', 'name', 'batch', 'logs') + tuple(cat_keys)
        s_tree = ttk.Treeview(roster_card, columns=s_cols, show='headings', selectmode='extended')
        s_tree.heading('id', text='ID')
        s_tree.column('id', width=90, anchor='center')
        s_tree.heading('name', text='Student Name')
        s_tree.column('name', width=220, anchor='w')
        s_tree.heading('batch', text='Batch / Class')
        s_tree.column('batch', width=130, anchor='center')
        s_tree.heading('logs', text='Total Logs')
        s_tree.column('logs', width=85, anchor='center')

        bw = max(65, 400 // max(len(cat_keys), 1))
        for k in cat_keys:
            s_tree.heading(k, text=cat_labels[k])
            s_tree.column(k, width=bw, anchor='center')

        s_tree.tag_configure('oddrow', background=self.theme['row_odd'])
        s_tree.tag_configure('evenrow', background=self.theme['row_even'])

        ys_s = ttk.Scrollbar(roster_card, orient='vertical', command=s_tree.yview)
        s_tree.configure(yscrollcommand=ys_s.set)
        s_tree.pack(side='left', fill='both', expand=True, padx=1, pady=1)
        ys_s.pack(side='right', fill='y')

        def refresh_students_table():
            for x in s_tree.get_children():
                s_tree.delete(x)

            sq = batch_search_var.get().strip().lower()
            b_target = self._selected_batch
            display_title = 'All Students' if b_target == 'all' else ('Unassigned Students' if b_target == 'unassigned' else f'Batch: {b_target}')

            rows = get_students_for_batch(batch_filter=b_target, search_query=sq)
            roster_title_lbl.config(text=f'{display_title} ({len(rows)} Students)')

            for idx, r in enumerate(rows):
                tag = 'evenrow' if idx % 2 == 0 else 'oddrow'
                s_tree.insert('', 'end', iid=r['student_id'],
                              values=(r['student_id'], r['student_name'], r['batch_name'] or 'Unassigned', r['total_logs']) + tuple(r[k] for k in cat_keys),
                              tags=(tag,))

        batch_search_var.trace_add('write', lambda *a: refresh_students_table())
        refresh_students_table()

        r_actions = tk.Frame(right_pane, bg=self.theme['bg'])
        r_actions.pack(fill='x', pady=(10, 0))

        def enroll_students_action():
            target = self._selected_batch
            if target in ('all', 'unassigned'):
                all_b = get_batch_names()
                if not all_b:
                    messagebox.showinfo('No Batches', 'Please create a batch first using the form on the left.', parent=self)
                    return
                self._assign_batch_dialog([], lambda: (populate_batches_tree(), refresh_students_table()), is_enroll=True)
            else:
                self._enroll_students_into_batch_dialog(target, lambda: (populate_batches_tree(), refresh_students_table()))

        def move_selected_action():
            sel = s_tree.selection()
            if not sel:
                messagebox.showinfo('Select Students', 'Please select one or more students from the table.', parent=self)
                return
            self._assign_batch_dialog(list(sel), lambda: (populate_batches_tree(), refresh_students_table()))

        def remove_selected_action():
            sel = s_tree.selection()
            if not sel:
                messagebox.showinfo('Select Students', 'Please select one or more students to remove from their batch.', parent=self)
                return
            if messagebox.askyesno('Remove from Batch?', f'Remove {len(sel)} student(s) from their batch?\nThey will become Unassigned.', parent=self):
                bulk_assign_students_batch(list(sel), '')
                populate_batches_tree()
                refresh_students_table()

        def export_batch_action():
            b_target = self._selected_batch
            default_fname = f'batch_{b_target}_roster.xlsx' if b_target not in ('all', 'unassigned') else 'batch_students_roster.xlsx'
            path = filedialog.asksaveasfilename(defaultextension='.xlsx', initialfile=default_fname, filetypes=[('Excel files', '*.xlsx')], parent=self)
            if not path:
                return
            export_batch_report(b_target, path)
            messagebox.showinfo('Export Complete', f'Batch roster report exported to:\n{path}', parent=self)

        ttk.Button(r_actions, text='➕ Enroll Student(s)', style='Accent.TButton', command=enroll_students_action).pack(side='left', padx=(0, 8))
        ttk.Button(r_actions, text='🔄 Move / Assign Batch', command=move_selected_action).pack(side='left', padx=(0, 8))
        ttk.Button(r_actions, text='✖ Remove from Batch', command=remove_selected_action).pack(side='left', padx=(0, 8))
        ttk.Button(r_actions, text='Export Roster to Excel', command=export_batch_action).pack(side='right')

    def _build_batches_analytics(self, wrap):
        cur_tf = getattr(self, 'batch_analytics_timeframe', 'month')

        # Timeframe Filter Toolbar Card
        tf_card = self.card(wrap)
        tf_card.pack(fill='x', pady=(0, 14))
        tf_inner = tk.Frame(tf_card, bg=self.theme['surface'])
        tf_inner.pack(fill='x', padx=16, pady=10)

        tk.Label(tf_inner, text='Analytics Timeframe:', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(side='left', padx=(0, 8))

        def switch_tf(tf):
            self.batch_analytics_timeframe = tf
            self.show_page('batches')

        tf_options = [
            ('day',   '📅  Today (Daily)'),
            ('week',  '📆  This Week'),
            ('month', '🗓  This Month'),
            ('year',  '📈  This Year'),
            ('all',   '🌐  All-Time')
        ]
        for tf_k, tf_lbl in tf_options:
            is_active = (cur_tf == tf_k)
            btn = tk.Button(tf_inner, text=tf_lbl, relief='flat', cursor='hand2',
                            bg=self.theme['accent'] if is_active else self.theme['surface2'],
                            fg=self.theme['accent_text'] if is_active else self.theme['text'],
                            font=('Segoe UI', 8, 'bold' if is_active else 'normal'),
                            padx=10, pady=5, command=lambda k=tf_k: switch_tf(k))
            btn.pack(side='left', padx=3)

        today = date.today()
        if cur_tf == 'day':
            tf_label = f"Daily Report ({today.strftime('%d %B %Y')})"
        elif cur_tf == 'week':
            s_d = today - timedelta(days=today.weekday())
            e_d = s_d + timedelta(days=6)
            tf_label = f"Weekly ({s_d.strftime('%d %b')} – {e_d.strftime('%d %b %Y')})"
        elif cur_tf == 'month':
            tf_label = f"Monthly ({today.strftime('%B %Y')})"
        elif cur_tf == 'year':
            tf_label = f"Annual ({today.strftime('%Y')})"
        else:
            tf_label = "All-Time Overall"

        stats = get_batch_comparison_data(cur_tf)
        cat_keys = get_category_keys()
        cat_labels = get_category_labels()

        # Export Button on the right
        def do_export_analytics():
            if not stats:
                messagebox.showinfo('No Data', 'No batch statistics to export for this timeframe.', parent=self)
                return
            default_fname = f"batch_comparative_analytics_{cur_tf}.xlsx"
            p = filedialog.asksaveasfilename(defaultextension='.xlsx', initialfile=default_fname,
                                             filetypes=[('Excel files', '*.xlsx')], parent=self)
            if not p:
                return
            export_batch_comparison_report(p, tf_label, stats, cat_keys, cat_labels)
            messagebox.showinfo('Export Complete', f'Batch analytics report exported to:\n{p}', parent=self)

        ttk.Button(tf_inner, text='📊 Export Analytics to Excel', command=do_export_analytics).pack(side='right')

        # Top KPI Cards
        top_kpi_box = tk.Frame(wrap, bg=self.theme['bg'])
        top_kpi_box.pack(fill='x', pady=(0, 14))

        top_batch = stats[0] if stats else None
        top_batch_txt = f"{top_batch['batch_name']} ({top_batch['score']}%)" if top_batch and top_batch['total_logs'] > 0 else '—'
        top_hint = top_batch['grade'] if top_batch and top_batch['total_logs'] > 0 else 'No active records'

        tot_students = sum(r['enrolled_students'] for r in stats)
        tot_logs = sum(r['total_logs'] for r in stats)
        logged_batches = [r for r in stats if r['total_logs'] > 0]
        avg_score = round(sum(r['score'] for r in logged_batches) / max(len(logged_batches), 1), 1)

        self.stat_card(top_kpi_box, '🏆 Top Ranked Batch', top_batch_txt, top_hint, self.theme['accent'])
        self.stat_card(top_kpi_box, 'Total Enrolled', str(tot_students), 'Students in batches', self.theme['success'])
        self.stat_card(top_kpi_box, 'Logged Days in Period', str(tot_logs), tf_label, self.theme['warning'])
        self.stat_card(top_kpi_box, 'Average Score', f"{avg_score}%" if tot_logs > 0 else '—', 'Institute aggregate', self.theme['accent'])

        # Split Card: Canvas Leaderboard on Left, Category Grouped Bars on Right
        charts_split = tk.Frame(wrap, bg=self.theme['bg'])
        charts_split.pack(fill='x', pady=(0, 14))

        # LEFT: Score Leaderboard Chart
        left_chart_card = self.card(charts_split)
        left_chart_card.pack(side='left', fill='both', expand=True, padx=(0, 7))

        tk.Label(left_chart_card, text='Batch Performance Score Leaderboard', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=18, pady=(14, 2))
        tk.Label(left_chart_card, text=f'Ranked comparison of composite performance scores (0–100%) for {tf_label}.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 8)).pack(anchor='w', padx=18, pady=(0, 10))

        c_height = max(190, min(340, len(stats) * 56 + 30))
        cv_leader = tk.Canvas(left_chart_card, bg=self.theme['surface'], height=c_height, highlightthickness=0)
        cv_leader.pack(fill='both', expand=True, padx=14, pady=(0, 14))

        def draw_leader(e=None):
            self._render_leaderboard_canvas(cv_leader, stats)

        cv_leader.bind('<Configure>', draw_leader)

        # RIGHT: Category Breakdown Chart
        right_chart_card = self.card(charts_split)
        right_chart_card.pack(side='right', fill='both', expand=True, padx=(7, 0))

        tk.Label(right_chart_card, text='Category Issue Breakdown', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=18, pady=(14, 2))
        tk.Label(right_chart_card, text=f'Absences, Takheer, Sabaq, Sabaqi and Manzil misses across batches.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 8)).pack(anchor='w', padx=18, pady=(0, 10))

        cv_breakdown = tk.Canvas(right_chart_card, bg=self.theme['surface'], height=c_height, highlightthickness=0)
        cv_breakdown.pack(fill='both', expand=True, padx=14, pady=(0, 14))

        def draw_breakdown(e=None):
            self._render_category_breakdown_canvas(cv_breakdown, stats, cat_keys, cat_labels)

        cv_breakdown.bind('<Configure>', draw_breakdown)

        # Full Comparative Analytics Table Card
        tbl_card = self.card(wrap)
        tbl_card.pack(fill='both', expand=True)

        tbl_top = tk.Frame(tbl_card, bg=self.theme['surface'])
        tbl_top.pack(fill='x', padx=18, pady=(14, 8))
        tk.Label(tbl_top, text='Comparative Analytics Summary Table', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(side='left')
        tk.Label(tbl_top, text=f'Detailed metrics for {tf_label}', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9)).pack(side='left', padx=10)

        cols = ('rank', 'name', 'desc', 'students', 'logs', 'score', 'grade', 'att_rate') + tuple(cat_keys)
        tree = ttk.Treeview(tbl_card, columns=cols, show='headings', height=6)
        heads = ['Rank', 'Batch / Class', 'Timing / Desc', 'Students', 'Total Logs', 'Score (%)', 'Grade', 'Attendance (%)'] + [cat_labels[k] for k in cat_keys]
        widths = [65, 180, 140, 85, 90, 85, 120, 100] + [max(65, 300 // max(len(cat_keys), 1))] * len(cat_keys)

        for c, h, w in zip(cols, heads, widths):
            tree.heading(c, text=h)
            tree.column(c, width=w, anchor='center' if c not in ('name', 'desc') else 'w')

        tree.tag_configure('oddrow', background=self.theme['row_odd'])
        tree.tag_configure('evenrow', background=self.theme['row_even'])
        tree.tag_configure('toprank', background=self.theme['accent_soft'])

        for idx, r in enumerate(stats):
            tag = 'toprank' if idx == 0 and r['total_logs'] > 0 else ('evenrow' if idx % 2 == 0 else 'oddrow')
            tree.insert('', 'end', values=(
                f"#{r['rank']}", r['batch_name'], r['description'] or '—',
                r['enrolled_students'], r['total_logs'],
                f"{r['score']}%", r['grade'],
                f"{r['attendance_rate']}%"
            ) + tuple(r.get(k, 0) for k in cat_keys), tags=(tag,))

        ys_t = ttk.Scrollbar(tbl_card, orient='vertical', command=tree.yview)
        tree.configure(yscrollcommand=ys_t.set)
        tree.pack(side='left', fill='both', expand=True, padx=1, pady=1)
        ys_t.pack(side='right', fill='y')

    def _render_leaderboard_canvas(self, canvas, stats):
        canvas.delete('all')
        if not stats:
            canvas.create_text(20, 60, text='No batches configured.',
                               anchor='w', fill=self.theme['muted'], font=('Segoe UI', 10))
            return

        w = canvas.winfo_width()
        if w < 100:
            w = 520
        start_y = 12
        row_h = 54
        bar_start_x = 140
        bar_max_w = max(100, w - bar_start_x - 120)

        medals = {1: '🥇 #1', 2: '🥈 #2', 3: '🥉 #3'}

        for idx, r in enumerate(stats[:6]):
            y = start_y + idx * row_h
            rank_medal = medals.get(r['rank'], f"#{r['rank']}")
            b_name = r['batch_name']
            if len(b_name) > 16:
                b_name = b_name[:15] + '…'

            canvas.create_text(10, y + 12, text=f"{rank_medal}  {b_name}", anchor='w',
                               fill=self.theme['text'], font=('Segoe UI', 9, 'bold'))

            sc_val = r['score']
            canvas.create_text(w - 15, y + 12, text=f"{sc_val}%", anchor='e',
                               fill=r['badge_color'], font=('Segoe UI', 11, 'bold'))

            bx1 = bar_start_x
            bx2 = bx1 + bar_max_w
            by1 = y + 5
            by2 = by1 + 13
            canvas.create_rectangle(bx1, by1, bx2, by2, fill=self.theme['surface2'], outline='', width=0)

            fill_len = max(4, int(bar_max_w * (sc_val / 100.0))) if r['total_logs'] > 0 else 0
            if fill_len > 0:
                canvas.create_rectangle(bx1, by1, bx1 + fill_len, by2, fill=r['badge_color'], outline='', width=0)

            sub_info = f"{r['enrolled_students']} students · {r['total_logs']} logs · Att: {r['attendance_rate']}% · {r['grade']}"
            canvas.create_text(10, y + 32, text=sub_info, anchor='w',
                               fill=self.theme['muted'], font=('Segoe UI', 8))

            canvas.create_line(10, y + 46, w - 10, y + 46, fill=self.theme['border'], width=1)

    def _render_category_breakdown_canvas(self, canvas, stats, cat_keys, cat_labels):
        canvas.delete('all')
        if not stats:
            canvas.create_text(20, 60, text='No batches configured.',
                               anchor='w', fill=self.theme['muted'], font=('Segoe UI', 10))
            return

        w = canvas.winfo_width()
        if w < 100:
            w = 520

        legend_colors = [
            ('Absent', self.theme['danger']),
            ('Takheer', self.theme['warning']),
            ('Sabaq', '#8B5CF6'),
            ('Sabaqi', '#0284C7'),
            ('Manzil', '#10B981')
        ]
        leg_x = 10
        for l_txt, l_col in legend_colors:
            canvas.create_oval(leg_x, 6, leg_x + 8, 14, fill=l_col, outline='')
            canvas.create_text(leg_x + 12, 10, text=l_txt, anchor='w', fill=self.theme['muted'], font=('Segoe UI', 8))
            leg_x += len(l_txt) * 7 + 22

        start_y = 32
        row_h = 50
        bar_start_x = 130
        bar_max_w = max(100, w - bar_start_x - 30)

        key_col_map = {
            'absent': self.theme['danger'],
            'takheer': self.theme['warning'],
            'sabaq': '#8B5CF6',
            'sabaqi': '#0284C7',
            'manzil': '#10B981'
        }

        for idx, r in enumerate(stats[:6]):
            y = start_y + idx * row_h
            b_name = r['batch_name']
            if len(b_name) > 15:
                b_name = b_name[:14] + '…'

            canvas.create_text(10, y + 10, text=b_name, anchor='w', fill=self.theme['text'], font=('Segoe UI', 9, 'bold'))

            total_issues = sum(r.get(k, 0) for k in cat_keys)
            if total_issues == 0:
                canvas.create_text(bar_start_x, y + 10, text='✓ Perfect Record — Zero Issues Logged',
                                   anchor='w', fill=self.theme['success'], font=('Segoe UI', 8, 'bold'))
            else:
                curr_x = bar_start_x
                for k in cat_keys:
                    cnt = r.get(k, 0)
                    if cnt > 0:
                        seg_w = max(6, int((cnt / total_issues) * min(bar_max_w, max(40, total_issues * 8))))
                        c_col = key_col_map.get(k, self.theme['accent'])
                        canvas.create_rectangle(curr_x, y + 2, curr_x + seg_w, y + 18, fill=c_col, outline='', width=0)
                        curr_x += seg_w + 2

                summary_str = ' · '.join(f"{cat_labels[k]}: {r.get(k, 0)}" for k in cat_keys if r.get(k, 0) > 0)
                canvas.create_text(10, y + 28, text=summary_str, anchor='w', fill=self.theme['muted'], font=('Segoe UI', 8))

            canvas.create_line(10, y + 42, w - 10, y + 42, fill=self.theme['border'], width=1)

    def _edit_batch_dialog(self, batch_name, current_desc, on_done):
        d = tk.Toplevel(self)
        d.title(f'Edit Batch — {batch_name}')
        d.geometry('440x260')
        d.configure(bg=self.theme['bg'])
        d.transient(self)
        d.grab_set()

        tk.Frame(d, bg=self.theme['accent'], height=4).pack(fill='x')
        body = tk.Frame(d, bg=self.theme['bg'])
        body.pack(fill='both', expand=True, padx=26, pady=20)

        tk.Label(body, text=f'Edit Batch: {batch_name}', bg=self.theme['bg'], fg=self.theme['text'],
                 font=('Segoe UI', 13, 'bold')).pack(anchor='w')
        tk.Label(body, text='Renaming will automatically update all assigned students.', bg=self.theme['bg'],
                 fg=self.theme['muted'], font=('Segoe UI', 8)).pack(anchor='w', pady=(2, 12))

        form = tk.Frame(body, bg=self.theme['bg'])
        form.pack(fill='x')

        name_var = tk.StringVar(value=batch_name)
        desc_var = tk.StringVar(value=current_desc or '')

        tk.Label(form, text='Batch Name:', bg=self.theme['bg'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).grid(row=0, column=0, sticky='w', pady=6)
        ttk.Entry(form, textvariable=name_var, width=24).grid(row=0, column=1, sticky='w', padx=(10, 0), pady=6)

        tk.Label(form, text='Description:', bg=self.theme['bg'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).grid(row=1, column=0, sticky='w', pady=6)
        ttk.Entry(form, textvariable=desc_var, width=24).grid(row=1, column=1, sticky='w', padx=(10, 0), pady=6)

        err_lbl = tk.Label(body, text='', bg=self.theme['bg'], fg=self.theme['danger'], font=('Segoe UI', 8))
        err_lbl.pack(anchor='w', pady=(8, 0))

        btns = tk.Frame(body, bg=self.theme['bg'])
        btns.pack(side='bottom', fill='x', pady=(10, 0))
        ttk.Button(btns, text='Cancel', command=d.destroy).pack(side='right')

        def save_changes():
            n = name_var.get().strip()
            desc = desc_var.get().strip()
            if not n:
                err_lbl.config(text='Batch name cannot be empty.')
                return
            try:
                update_batch(batch_name, n, desc)
                on_done()
                d.destroy()
            except Exception as e:
                err_lbl.config(text=str(e))

        ttk.Button(btns, text='Save Changes', style='Accent.TButton', command=save_changes).pack(side='right', padx=8)

    def _assign_batch_dialog(self, sids, on_done, is_enroll=False):
        d = tk.Toplevel(self)
        d.title('Assign Students to Batch')
        d.geometry('460x320')
        d.configure(bg=self.theme['bg'])
        d.transient(self)
        d.grab_set()

        tk.Frame(d, bg=self.theme['accent'], height=4).pack(fill='x')
        body = tk.Frame(d, bg=self.theme['bg'])
        body.pack(fill='both', expand=True, padx=24, pady=18)

        batches = get_batch_names()
        if not batches:
            messagebox.showinfo('No Batches', 'Please create at least one batch first.', parent=d)
            d.destroy()
            return

        title_txt = 'Enroll Student into Batch' if is_enroll else f'Assign {len(sids)} Selected Student(s)'
        tk.Label(body, text=title_txt, bg=self.theme['bg'], fg=self.theme['text'],
                 font=('Segoe UI', 13, 'bold')).pack(anchor='w')
        tk.Label(body, text='Select the destination batch / class below.', bg=self.theme['bg'],
                 fg=self.theme['muted'], font=('Segoe UI', 8)).pack(anchor='w', pady=(2, 12))

        form = tk.Frame(body, bg=self.theme['bg'])
        form.pack(fill='x')

        sid_var = tk.StringVar(value=sids[0] if len(sids) == 1 else '')
        if is_enroll or not sids:
            tk.Label(form, text='Student ID or Pick Student:', bg=self.theme['bg'], fg=self.theme['muted'],
                     font=('Segoe UI', 9, 'bold')).grid(row=0, column=0, sticky='w', pady=6)
            all_st = get_students_for_batch('all')
            st_vals = [f"{s['student_id']} - {s['student_name'] or 'Student'}" for s in all_st]
            st_combo = ttk.Combobox(form, values=st_vals, width=28)
            st_combo.grid(row=0, column=1, sticky='w', padx=(10, 0), pady=6)
            if st_vals:
                st_combo.set(st_vals[0])
        else:
            tk.Label(form, text='Selected Students:', bg=self.theme['bg'], fg=self.theme['muted'],
                     font=('Segoe UI', 9, 'bold')).grid(row=0, column=0, sticky='w', pady=6)
            tk.Label(form, text=f'{len(sids)} students selected ({", ".join(sids[:5])}{"..." if len(sids) > 5 else ""})',
                     bg=self.theme['bg'], fg=self.theme['text'], font=('Segoe UI', 9)).grid(row=0, column=1, sticky='w', padx=(10, 0), pady=6)

        tk.Label(form, text='Destination Batch:', bg=self.theme['bg'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).grid(row=1, column=0, sticky='w', pady=6)
        dest_batch_var = tk.StringVar(value=batches[0] if batches else '')
        batch_combo = ttk.Combobox(form, textvariable=dest_batch_var, values=batches + ['[ Unassign ]'], state='readonly', width=28)
        batch_combo.grid(row=1, column=1, sticky='w', padx=(10, 0), pady=6)

        err_lbl = tk.Label(body, text='', bg=self.theme['bg'], fg=self.theme['danger'], font=('Segoe UI', 8))
        err_lbl.pack(anchor='w', pady=(8, 0))

        btns = tk.Frame(body, bg=self.theme['bg'])
        btns.pack(side='bottom', fill='x', pady=(10, 0))
        ttk.Button(btns, text='Cancel', command=d.destroy).pack(side='right')

        def apply_assign():
            b_chosen = dest_batch_var.get().strip()
            if b_chosen == '[ Unassign ]':
                b_chosen = ''
            target_ids = list(sids)
            if is_enroll or not target_ids:
                raw_st = st_combo.get().strip()
                if not raw_st:
                    err_lbl.config(text='Please select a student.')
                    return
                picked_sid = raw_st.split(' - ')[0].strip()
                target_ids = [picked_sid]

            bulk_assign_students_batch(target_ids, b_chosen)
            on_done()
            d.destroy()
            messagebox.showinfo('Success', f'Updated batch assignment for {len(target_ids)} student(s).', parent=self)

        ttk.Button(btns, text='Assign Batch', style='Accent.TButton', command=apply_assign).pack(side='right', padx=8)

    def _enroll_students_into_batch_dialog(self, target_batch, on_done):
        d = tk.Toplevel(self)
        d.title(f'Enroll Students — {target_batch}')
        d.geometry('600x520')
        d.configure(bg=self.theme['bg'])
        d.transient(self)
        d.grab_set()

        tk.Frame(d, bg=self.theme['accent'], height=4).pack(fill='x')
        body = tk.Frame(d, bg=self.theme['bg'])
        body.pack(fill='both', expand=True, padx=22, pady=16)

        tk.Label(body, text=f'Enroll Students into "{target_batch}"', bg=self.theme['bg'], fg=self.theme['text'],
                 font=('Segoe UI', 13, 'bold')).pack(anchor='w')
        tk.Label(body, text='Select one or multiple students from below to enroll into this batch.', bg=self.theme['bg'],
                 fg=self.theme['muted'], font=('Segoe UI', 8)).pack(anchor='w', pady=(2, 10))

        search_bar = tk.Frame(body, bg=self.theme['bg'])
        search_bar.pack(fill='x', pady=(0, 8))
        tk.Label(search_bar, text='Search Student:', bg=self.theme['bg'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(0, 6))
        s_var = tk.StringVar()
        ttk.Entry(search_bar, textvariable=s_var, width=22).pack(side='left', padx=(0, 10))

        # Filter option: Show Unassigned Only or All
        filter_unassigned_var = tk.BooleanVar(value=True)
        tk.Checkbutton(search_bar, text='Unassigned Only', variable=filter_unassigned_var,
                       bg=self.theme['bg'], fg=self.theme['text'], selectcolor=self.theme['surface2']).pack(side='left')

        tree_cols = ('id', 'name', 'batch')
        st_tree = ttk.Treeview(body, columns=tree_cols, show='headings', selectmode='extended', height=12)
        st_tree.heading('id', text='ID')
        st_tree.column('id', width=100, anchor='center')
        st_tree.heading('name', text='Student Name')
        st_tree.column('name', width=260, anchor='w')
        st_tree.heading('batch', text='Current Batch')
        st_tree.column('batch', width=150, anchor='center')

        st_tree.tag_configure('oddrow', background=self.theme['row_odd'])
        st_tree.tag_configure('evenrow', background=self.theme['row_even'])

        ys = ttk.Scrollbar(body, orient='vertical', command=st_tree.yview)
        st_tree.configure(yscrollcommand=ys.set)
        st_tree.pack(side='left', fill='both', expand=True)
        ys.pack(side='right', fill='y')

        def reload_dialog_students():
            for x in st_tree.get_children():
                st_tree.delete(x)
            q = s_var.get().strip().lower()
            u_only = filter_unassigned_var.get()
            batch_key = 'unassigned' if u_only else 'all'
            rows = get_students_for_batch(batch_filter=batch_key, search_query=q)
            for idx, r in enumerate(rows):
                tag = 'evenrow' if idx % 2 == 0 else 'oddrow'
                st_tree.insert('', 'end', iid=r['student_id'],
                               values=(r['student_id'], r['student_name'], r['batch_name'] or 'Unassigned'),
                               tags=(tag,))

        s_var.trace_add('write', lambda *a: reload_dialog_students())
        filter_unassigned_var.trace_add('write', lambda *a: reload_dialog_students())
        reload_dialog_students()

        btn_box = tk.Frame(d, bg=self.theme['bg'])
        btn_box.pack(side='bottom', fill='x', padx=22, pady=(0, 14))
        ttk.Button(btn_box, text='Cancel', command=d.destroy).pack(side='right')

        def do_enroll():
            sel = st_tree.selection()
            if not sel:
                messagebox.showinfo('Select Students', 'Please select one or more students to enroll.', parent=d)
                return
            bulk_assign_students_batch(list(sel), target_batch)
            on_done()
            d.destroy()
            messagebox.showinfo('Success', f'Successfully enrolled {len(sel)} student(s) into "{target_batch}".', parent=self)

        ttk.Button(btn_box, text=f'Enroll Selected into "{target_batch}"', style='Accent.TButton', command=do_enroll).pack(side='right', padx=8)


    # ── Page: Import Daily Report ────────────────────────────────

    def build_import(self):
        settings   = get_app_settings()
        cat_labels = get_category_labels()
        wrap = tk.Frame(self.page, bg=self.theme['bg'])
        wrap.pack(fill='both', expand=True, padx=28, pady=24)
        self.section_title(wrap, "Import Daily Report", 'Select the formatted Excel file. Review detected records before saving.')

        hero = self.card(wrap)
        hero.pack(fill='x')
        left = tk.Frame(hero, bg=self.theme['surface'])
        left.pack(side='left', fill='both', expand=True, padx=24, pady=22)

        tk.Label(left, text='Daily Excel Report', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w')
        id_c = settings.get('id_columns', 'B,F')
        name_c = settings.get('name_columns', 'C,G')
        tk.Label(left, text=f'Importer reads student IDs from columns [{id_c}] and names from [{name_c}].\n'
                            f'Categories and row ranges can be tuned in App Settings.',
                 bg=self.theme['surface'], fg=self.theme['muted'], justify='left',
                 font=('Segoe UI', self.font_scale['base'])).pack(anchor='w', pady=(5, 16))

        ttk.Button(left, text='Select Excel File', style='Accent.TButton', command=self.do_import).pack(anchor='w')
        self.import_status = tk.Label(left, text='No file selected yet.', bg=self.theme['surface'],
                                      fg=self.theme['muted'], font=('Segoe UI', 9))
        self.import_status.pack(anchor='w', pady=(12, 0))

        side = tk.Frame(hero, bg=self.theme['accent_soft'], width=270)
        side.pack(side='right', fill='y')
        side.pack_propagate(False)

        tk.Label(side, text='IMPORT WORKFLOW', bg=self.theme['accent_soft'], fg=self.theme['accent'],
                 font=('Segoe UI', 8, 'bold')).pack(anchor='w', padx=18, pady=(20, 8))
        steps = ['1. Select Excel File', '2. Review Detected Records', '3. Verify Report Date', '4. Save & Index']
        for s in steps:
            tk.Label(side, text=s, bg=self.theme['accent_soft'], fg=self.theme['text'], font=('Segoe UI', 9)).pack(anchor='w', padx=18, pady=4)
        tk.Label(side, text='Future dates are protected.', bg=self.theme['accent_soft'],
                 fg=self.theme['muted'], font=('Segoe UI', 8)).pack(anchor='w', padx=18, pady=(12, 0))

        stats = tk.Frame(wrap, bg=self.theme['bg'])
        stats.pack(fill='x', pady=16)
        self.stat_card(stats, 'Active Categories', str(len(cat_labels)), ' · '.join(cat_labels.values()), self.theme['accent'])
        self.stat_card(stats, 'Database Engine', 'SQLite WAL', 'High concurrency', self.theme['success'])
        self.stat_card(stats, 'Security', '100% Local', 'Zero cloud exposure', self.theme['warning'])

    def do_import(self):
        p = filedialog.askopenfilename(title='Select Daily Report', filetypes=[('Excel files', '*.xlsx *.xlsm'), ('All files', '*.*')])
        if not p:
            return
        try:
            source, recs, counts = read_report(p)
        except Exception as e:
            messagebox.showerror('Could not read report', str(e), parent=self)
            return

        if not recs:
            messagebox.showwarning('No records found', 'No student IDs were found in the configured ranges.', parent=self)
            return

        self.import_status.config(text=f'{Path(p).name} • {len(recs)} students detected', fg=self.theme['accent'])

        cat_labels = get_category_labels()
        cat_keys   = list(cat_labels.keys())

        w = tk.Toplevel(self)
        w.title(f'{self.app_name} V4.3 — Review Import')
        w.geometry('780x640')
        w.minsize(700, 580)
        w.configure(bg=self.theme['bg'])
        w.transient(self)
        w.grab_set()

        tk.Frame(w, bg=self.theme['accent'], height=4).pack(fill='x')
        body = tk.Frame(w, bg=self.theme['bg'])
        body.pack(fill='both', expand=True, padx=28, pady=20)

        tk.Label(body, text='Review Daily Import', bg=self.theme['bg'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'] + 4, 'bold')).pack(anchor='w')
        tk.Label(body, text=Path(p).name, bg=self.theme['bg'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', pady=(2, 14))

        date_card = self.card(body)
        date_card.pack(fill='x', pady=(0, 14))
        row = tk.Frame(date_card, bg=self.theme['surface'])
        row.pack(fill='x', padx=18, pady=14)

        labels_fr = tk.Frame(row, bg=self.theme['surface'])
        labels_fr.pack(side='left', fill='x', expand=True)
        tk.Label(labels_fr, text='Report Date', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 10, 'bold')).pack(anchor='w')
        tk.Label(labels_fr, text=f'Excel date: {source} · Formatted: YYYY-MM-DD',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', pady=(2, 0))

        dv = tk.StringVar(value=date.today().isoformat())
        ttk.Entry(row, textvariable=dv, width=16).pack(side='right')

        tk.Label(body, text='Detected Records Summary', bg=self.theme['bg'], fg=self.theme['text'],
                 font=('Segoe UI', 10, 'bold')).pack(anchor='w', pady=(4, 6))

        grid = tk.Frame(body, bg=self.theme['bg'])
        grid.pack(fill='x')
        stat_items = [('Students', len(recs))] + [(cat_labels[k], counts.get(k, 0)) for k in cat_keys]
        ncols = min(len(stat_items), 4)
        for i, (lab, val) in enumerate(stat_items):
            q = self.card(grid)
            q.grid(row=i // ncols, column=i % ncols, sticky='ew', padx=3, pady=3)
            grid.grid_columnconfigure(i % ncols, weight=1)
            tk.Label(q, text=str(val), bg=self.theme['surface'], fg=self.theme['text'],
                     font=('Segoe UI', 14, 'bold')).pack(pady=(8, 0))
            tk.Label(q, text=lab, bg=self.theme['surface'], fg=self.theme['muted'],
                     font=('Segoe UI', 9)).pack(pady=(0, 8))

        err = tk.Label(body, text='', bg=self.theme['bg'], fg=self.theme['danger'], font=('Segoe UI', 9))
        err.pack(anchor='w', pady=(8, 0))

        buttons = tk.Frame(body, bg=self.theme['bg'])
        buttons.pack(side='bottom', fill='x', pady=(16, 0))
        ttk.Button(buttons, text='Cancel', command=w.destroy).pack(side='right')

        def save():
            try:
                chosen = datetime.strptime(dv.get().strip(), '%Y-%m-%d').date()
            except ValueError:
                err.config(text='Enter the date in YYYY-MM-DD format.')
                return
            if chosen > date.today():
                err.config(text='Future dates are not allowed.')
                return

            existing = get_records_for_date(chosen.isoformat())
            if existing:
                if not messagebox.askyesno('Overwrite existing records?',
                        f'{existing} record(s) already exist for {chosen.isoformat()}.\n'
                        f'Importing will update them.\n\nProceed?',
                        icon='warning', parent=w):
                    return
            try:
                backup_database()
            except Exception as bk:
                log_error('pre-import auto-backup', bk)

            try:
                save_records(chosen.isoformat(), recs)
                self.import_status.config(text=f'Saved {len(recs)} students for {chosen.isoformat()}', fg=self.theme['success'])
                w.destroy()
                messagebox.showinfo('Import Complete', f'Successfully imported {len(recs)} student records for {chosen.isoformat()}.', parent=self)
            except Exception as e:
                log_error('save_records', e)
                err.config(text=f'Save error: {e}')
                messagebox.showerror('Save failed', str(e), parent=w)

        ttk.Button(buttons, text='Import & Save', style='Accent.TButton', command=save).pack(side='right', padx=8)

    # ── Page: Manual Daily Entry ─────────────────────────────────

    def build_manual(self):
        cat_labels = get_category_labels()
        cat_keys   = list(cat_labels.keys())
        wrap = tk.Frame(self.page, bg=self.theme['bg'])
        wrap.pack(fill='both', expand=True, padx=28, pady=24)
        self.section_title(wrap, 'Manual Daily Entry', 'Record a student directly into the local database without Excel.')

        top = self.card(wrap)
        top.pack(fill='x', pady=(0, 14))
        inner = tk.Frame(top, bg=self.theme['surface'])
        inner.pack(fill='x', padx=20, pady=18)

        tk.Label(inner, text='Record Date', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).grid(row=0, column=0, sticky='w')
        dv = tk.StringVar(value=date.today().isoformat())
        ttk.Entry(inner, textvariable=dv, width=15).grid(row=1, column=0, sticky='w', pady=(5, 0))

        tk.Label(inner, text='Student ID', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).grid(row=0, column=1, sticky='w', padx=(20, 0))
        sidv = tk.StringVar()
        sid_entry = ttk.Entry(inner, textvariable=sidv, width=20)
        sid_entry.grid(row=1, column=1, sticky='w', padx=(20, 0), pady=(5, 0))

        tk.Label(inner, text='Student Name', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).grid(row=0, column=2, sticky='w', padx=(20, 0))
        namev = tk.StringVar()
        ttk.Entry(inner, textvariable=namev, width=24).grid(row=1, column=2, sticky='w', padx=(20, 0), pady=(5, 0))

        tk.Label(inner, text='Batch / Class', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).grid(row=0, column=3, sticky='w', padx=(20, 0))
        batch_var = tk.StringVar(value='Unassigned')
        batch_combo = ttk.Combobox(inner, textvariable=batch_var, values=['Unassigned'] + get_batch_names(), state='readonly', width=16)
        batch_combo.grid(row=1, column=3, sticky='w', padx=(20, 0), pady=(5, 0))

        def load_student():
            sid = norm(sidv.get())
            if not sid:
                return
            with conn() as c:
                row = c.execute('SELECT student_name, COALESCE(batch_name, "") as batch_name FROM students WHERE student_id=?', (sid,)).fetchone()
            if row:
                if row['student_name']:
                    namev.set(row['student_name'])
                batch_var.set(row['batch_name'] if row['batch_name'] else 'Unassigned')
                msg.config(text=f'Existing student loaded (Batch: {row["batch_name"] or "Unassigned"}).', fg=self.theme['success'])
            else:
                msg.config(text='New student ID — enter name and select batch.', fg=self.theme['muted'])

        ttk.Button(inner, text='Load Student', command=load_student).grid(row=1, column=4, padx=(12, 0), pady=(5, 0))

        body = self.card(wrap)
        body.pack(fill='x')
        tk.Label(body, text='Daily Status Conditions', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        tk.Label(body, text='Check each category that applies for today.', bg=self.theme['surface'],
                 fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 14))

        cat_vars = {k: tk.IntVar(value=0) for k in cat_keys}
        checks = tk.Frame(body, bg=self.theme['surface'])
        checks.pack(fill='x', padx=18, pady=(0, 18))
        per_row = min(len(cat_keys), 5) or 1

        for i, (k, label) in enumerate(cat_labels.items()):
            box = tk.Frame(checks, bg=self.theme['surface2'], highlightbackground=self.theme['border'], highlightthickness=1)
            box.grid(row=i // per_row, column=i % per_row, sticky='ew', padx=4, pady=4)
            checks.grid_columnconfigure(i % per_row, weight=1)
            tk.Checkbutton(box, text=label, variable=cat_vars[k],
                           bg=self.theme['surface2'], fg=self.theme['text'],
                           activebackground=self.theme['surface2'], activeforeground=self.theme['text'],
                           selectcolor=self.theme['surface2'], font=('Segoe UI', 9),
                           anchor='w', padx=10, pady=10).pack(fill='x')

        msg = tk.Label(wrap, text='', bg=self.theme['bg'], fg=self.theme['danger'], font=('Segoe UI', 9))
        msg.pack(anchor='w', pady=(10, 0))

        buttons = tk.Frame(wrap, bg=self.theme['bg'])
        buttons.pack(fill='x', pady=(14, 0))

        def clear_form():
            sidv.set('')
            namev.set('')
            batch_var.set('Unassigned')
            dv.set(date.today().isoformat())
            for v in cat_vars.values():
                v.set(0)
            msg.config(text='')
            sid_entry.focus_set()

        def save_manual():
            sid = norm(sidv.get())
            name = norm(namev.get())
            if not sid:
                msg.config(text='Student ID is required.', fg=self.theme['danger'])
                sid_entry.focus_set()
                return
            if not name:
                msg.config(text='Student Name is required.', fg=self.theme['danger'])
                return
            try:
                chosen = datetime.strptime(dv.get().strip(), '%Y-%m-%d').date()
            except ValueError:
                msg.config(text='Enter the date as YYYY-MM-DD.', fg=self.theme['danger'])
                return
            if chosen > date.today():
                msg.config(text='Future dates are not allowed.', fg=self.theme['danger'])
                return

            rec = {'student_id': sid, 'student_name': name,
                   **{k: int(v.get()) for k, v in cat_vars.items()}}
            try:
                save_records(chosen.isoformat(), [rec])
                b_val = batch_var.get().strip()
                if b_val == 'Unassigned':
                    b_val = ''
                assign_student_batch(sid, b_val)
                clear_form()
                msg.config(text=f'Saved successfully for {sid}.', fg=self.theme['success'])
            except Exception as e:
                messagebox.showerror('Save failed', str(e), parent=self)

        ttk.Button(buttons, text='Clear Form', command=clear_form).pack(side='right')
        ttk.Button(buttons, text='Save Manual Record', style='Accent.TButton', command=save_manual).pack(side='right', padx=8)
        sid_entry.bind('<Return>', lambda e: load_student())

    # ── Page: Collect Student Report (With V4 Date/Week/Month/Year Filtering) ─

    def build_report(self):
        cat_labels = get_category_labels()
        cat_keys   = list(cat_labels.keys())

        wrap = tk.Frame(self.page, bg=self.theme['bg'])
        wrap.pack(fill='both', expand=True, padx=28, pady=24)
        self.section_title(wrap, 'Collect Student Report', 'Search a student and filter records by Date, Day, Week, Month, or Year.')

        # Search & Action Bar
        search_bar = self.card(wrap)
        search_bar.pack(fill='x', pady=(0, 12))

        # Row 1: Lookup & Student Picker
        row1 = tk.Frame(search_bar, bg=self.theme['surface'])
        row1.pack(fill='x', padx=18, pady=(14, 8))

        tk.Label(row1, text='Student ID:', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(side='left', padx=(0, 6))
        self.report_sid_entry = ttk.Entry(row1, width=14)
        self.report_sid_entry.pack(side='left', padx=(0, 8))
        self.report_sid_entry.bind('<Return>', lambda e: self.find_student())
        ttk.Button(row1, text='🔍 Find Student', style='Accent.TButton', command=self.find_student).pack(side='left', padx=(0, 16))

        tk.Label(row1, text='Or Select by Batch:', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).pack(side='left', padx=(0, 6))
        self.report_batch_filter_var = tk.StringVar(value='All Batches')
        all_b_names = ['All Batches'] + get_batch_names() + ['Unassigned']
        self.report_batch_combo = ttk.Combobox(row1, textvariable=self.report_batch_filter_var,
                                               values=all_b_names, state='readonly', width=14)
        self.report_batch_combo.pack(side='left', padx=(0, 6))

        self.report_student_combo = ttk.Combobox(row1, state='readonly', width=22)
        self.report_student_combo.pack(side='left', padx=(0, 12))

        ttk.Button(row1, text='📊 Export to Excel', command=self.export_current_report).pack(side='right')
        ttk.Button(row1, text='📄 Export PDF', command=self.export_current_report_pdf).pack(side='right', padx=(0, 6))

        def on_batch_selected(e=None):
            b_sel = self.report_batch_filter_var.get()
            b_key = 'all' if b_sel == 'All Batches' else ('unassigned' if b_sel == 'Unassigned' else b_sel)
            st_list = get_students_for_batch(b_key)
            vals = [f"{s['student_id']} - {s['student_name'] or 'Student'}" for s in st_list]
            self.report_student_combo.config(values=vals)
            if vals:
                self.report_student_combo.set('Select Student...')
            else:
                self.report_student_combo.set('No students')

        def on_student_picked(e=None):
            val = self.report_student_combo.get()
            if val and ' - ' in val:
                picked_id = val.split(' - ')[0].strip()
                self.report_sid_entry.delete(0, 'end')
                self.report_sid_entry.insert(0, picked_id)
                self.find_student()

        self.report_batch_combo.bind('<<ComboboxSelected>>', on_batch_selected)
        self.report_student_combo.bind('<<ComboboxSelected>>', on_student_picked)
        on_batch_selected()

        # Row 2: Management & Danger Actions
        row2 = tk.Frame(search_bar, bg=self.theme['surface'])
        row2.pack(fill='x', padx=18, pady=(0, 14))

        tk.Label(row2, text='Record Actions:', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 8, 'bold')).pack(side='left', padx=(0, 8))
        ttk.Button(row2, text='Delete Selected Day', style='Danger.TButton', command=self.delete_selected_record).pack(side='left', padx=(0, 6))
        ttk.Button(row2, text='Delete All Logs for Student', style='Danger.TButton', command=self.delete_all_records).pack(side='left', padx=(0, 6))
        ttk.Button(row2, text='Delete Entire Student', style='Danger.TButton', command=self.delete_current_student).pack(side='left')

        # Filter Toolbar Card
        self.filter_card = self.card(wrap)
        self.filter_card.pack(fill='x', pady=(0, 12))
        f_bar = tk.Frame(self.filter_card, bg=self.theme['surface'])
        f_bar.pack(fill='x', padx=16, pady=10)

        tk.Label(f_bar, text='Filter By:', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(side='left')

        self.filter_type_var = tk.StringVar(value='All Records')
        filter_modes = ['All Records', 'Specific Date', 'Day of Week', 'Week', 'Month', 'Year']
        self.filter_combo = ttk.Combobox(f_bar, textvariable=self.filter_type_var, values=filter_modes, state='readonly', width=14)
        self.filter_combo.pack(side='left', padx=(6, 12))
        self.filter_combo.bind('<<ComboboxSelected>>', lambda e: self.update_filter_inputs())

        # Container for dynamic inputs based on selected filter mode
        self.filter_inputs_frame = tk.Frame(f_bar, bg=self.theme['surface'])
        self.filter_inputs_frame.pack(side='left', fill='x', expand=True)

        self.apply_filter_btn = ttk.Button(f_bar, text='Apply Filter', style='Filter.TButton', command=self.apply_report_filter)
        self.apply_filter_btn.pack(side='right', padx=4)

        self.reset_filter_btn = ttk.Button(f_bar, text='Reset / Show All', command=self.reset_report_filter)
        self.reset_filter_btn.pack(side='right', padx=4)

        # Student info and summary card
        self.report_summary_card = self.card(wrap)
        self.report_summary_card.pack(fill='x', pady=(0, 12))
        self.report_summary_label = tk.Label(self.report_summary_card, text='Enter a Student ID and click "Find Student".',
                                             bg=self.theme['surface'], fg=self.theme['muted'],
                                             anchor='w', justify='left', padx=18, pady=14)
        self.report_summary_label.pack(fill='x')

        # Results Table
        table_card = self.card(wrap)
        table_card.pack(fill='both', expand=True)

        cols = ('date', 'day', 'name') + tuple(cat_keys)
        self.report_tree = ttk.Treeview(table_card, columns=cols, show='headings')
        heads = ['Date', 'Day', 'Student Name'] + [cat_labels[k] for k in cat_keys]
        bw = max(65, 450 // max(len(cat_keys), 1))

        self.report_tree.heading('date', text='Date')
        self.report_tree.column('date', width=110, anchor='center')
        self.report_tree.heading('day', text='Day')
        self.report_tree.column('day', width=100, anchor='center')
        self.report_tree.heading('name', text='Student Name')
        self.report_tree.column('name', width=150, anchor='w')

        for k in cat_keys:
            self.report_tree.heading(k, text=cat_labels[k])
            self.report_tree.column(k, width=bw, anchor='center')

        self.report_tree.tag_configure('oddrow', background=self.theme['row_odd'])
        self.report_tree.tag_configure('evenrow', background=self.theme['row_even'])

        ys = ttk.Scrollbar(table_card, orient='vertical', command=self.report_tree.yview)
        self.report_tree.configure(yscrollcommand=ys.set)
        self.report_tree.pack(side='left', fill='both', expand=True, padx=1, pady=1)
        ys.pack(side='right', fill='y')

        self.report_sid_entry.bind('<Return>', lambda e: self.find_student())
        self.update_filter_inputs()

    def update_filter_inputs(self):
        """Build dynamic input controls according to selected filter mode."""
        for w in self.filter_inputs_frame.winfo_children():
            w.destroy()

        mode = self.filter_type_var.get()
        today = date.today()

        if mode == 'All Records':
            tk.Label(self.filter_inputs_frame, text='Showing full student history.',
                     bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9, 'italic')).pack(side='left', padx=4)

        elif mode == 'Specific Date':
            tk.Label(self.filter_inputs_frame, text='Date (YYYY-MM-DD):', bg=self.theme['surface'],
                     fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(4, 6))
            self.filter_date_var = tk.StringVar(value=today.isoformat())
            ttk.Entry(self.filter_inputs_frame, textvariable=self.filter_date_var, width=13).pack(side='left')
            tk.Button(self.filter_inputs_frame, text='Today', command=lambda: self.filter_date_var.set(date.today().isoformat()),
                      bg=self.theme['surface2'], fg=self.theme['text'], relief='flat', font=('Segoe UI', 8)).pack(side='left', padx=4)

        elif mode == 'Day of Week':
            tk.Label(self.filter_inputs_frame, text='Select Day:', bg=self.theme['surface'],
                     fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(4, 6))
            self.filter_dow_var = tk.StringVar(value='Friday (جمعہ)')
            dow_names = [
                'Monday (پیر)', 'Tuesday (منگل)', 'Wednesday (بدھ)',
                'Thursday (جمعرات)', 'Friday (جمعہ)', 'Saturday (ہفتہ)', 'Sunday (اتوار)'
            ]
            ttk.Combobox(self.filter_inputs_frame, textvariable=self.filter_dow_var,
                         values=dow_names, state='readonly', width=18).pack(side='left')

        elif mode == 'Week':
            tk.Label(self.filter_inputs_frame, text='Week # (1-53):', bg=self.theme['surface'],
                     fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(4, 4))
            curr_week = int(today.strftime('%W'))
            self.filter_week_var = tk.StringVar(value=str(curr_week))
            ttk.Spinbox(self.filter_inputs_frame, from_=1, to=53, textvariable=self.filter_week_var, width=5).pack(side='left', padx=(0, 10))

            tk.Label(self.filter_inputs_frame, text='Year:', bg=self.theme['surface'],
                     fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(0, 4))
            self.filter_week_year_var = tk.StringVar(value=str(today.year))
            ttk.Spinbox(self.filter_inputs_frame, from_=2020, to=2040, textvariable=self.filter_week_year_var, width=6).pack(side='left')

        elif mode == 'Month':
            tk.Label(self.filter_inputs_frame, text='Month:', bg=self.theme['surface'],
                     fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(4, 4))
            months = [
                '01 - January', '02 - February', '03 - March', '04 - April',
                '05 - May', '06 - June', '07 - July', '08 - August',
                '09 - September', '10 - October', '11 - November', '12 - December'
            ]
            self.filter_month_var = tk.StringVar(value=months[today.month - 1])
            ttk.Combobox(self.filter_inputs_frame, textvariable=self.filter_month_var,
                         values=months, state='readonly', width=15).pack(side='left', padx=(0, 10))

            tk.Label(self.filter_inputs_frame, text='Year:', bg=self.theme['surface'],
                     fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(0, 4))
            self.filter_month_year_var = tk.StringVar(value=str(today.year))
            ttk.Spinbox(self.filter_inputs_frame, from_=2020, to=2040, textvariable=self.filter_month_year_var, width=6).pack(side='left')

        elif mode == 'Year':
            tk.Label(self.filter_inputs_frame, text='Select Year:', bg=self.theme['surface'],
                     fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=(4, 6))
            self.filter_year_var = tk.StringVar(value=str(today.year))
            ttk.Spinbox(self.filter_inputs_frame, from_=2020, to=2040, textvariable=self.filter_year_var, width=8).pack(side='left')

    def find_student(self):
        sid = norm(self.report_sid_entry.get())
        if not sid:
            return

        with conn() as c:
            st = c.execute('SELECT student_id, student_name, COALESCE(batch_name, "") as batch_name FROM students WHERE student_id=?', (sid,)).fetchone()
            rows = c.execute('SELECT * FROM daily_logs WHERE student_id=? ORDER BY log_date DESC', (sid,)).fetchall()

        if not st:
            messagebox.showinfo('Not Found', f'No student with ID "{sid}" found in local database.', parent=self)
            return

        self.current = (sid, st['student_name'])
        self.current_student_batch = st['batch_name'] or ''
        self.all_student_records = rows
        self.apply_report_filter()

    def reset_report_filter(self):
        self.filter_type_var.set('All Records')
        self.update_filter_inputs()
        self.apply_report_filter()

    def apply_report_filter(self):
        if not self.current:
            return

        sid, student_name = self.current
        mode = self.filter_type_var.get()
        cat_keys = get_category_keys()
        cat_labels = get_category_labels()

        filter_desc = 'All Recorded Days'
        rows = []

        if mode == 'All Records':
            rows = query_student_records(sid, 'all')
            filter_desc = 'All Recorded History'

        elif mode == 'Specific Date':
            d = getattr(self, 'filter_date_var', None)
            val = d.get().strip() if d else ''
            rows = query_student_records(sid, 'date', date=val)
            filter_desc = f'Specific Date: {val}'

        elif mode == 'Day of Week':
            dow_str = getattr(self, 'filter_dow_var', None)
            txt = dow_str.get() if dow_str else ''
            dow_map = {
                'Sunday (اتوار)': 0, 'Monday (پیر)': 1, 'Tuesday (منگل)': 2,
                'Wednesday (بدھ)': 3, 'Thursday (جمعرات)': 4, 'Friday (جمعہ)': 5, 'Saturday (ہفتہ)': 6
            }
            dow_idx = dow_map.get(txt, 5)
            rows = query_student_records(sid, 'day_of_week', day_of_week=dow_idx)
            filter_desc = f'Every {txt}'

        elif mode == 'Week':
            w_var = getattr(self, 'filter_week_var', None)
            y_var = getattr(self, 'filter_week_year_var', None)
            wk = int(w_var.get()) if w_var else 1
            yr = int(y_var.get()) if y_var else date.today().year
            rows = query_student_records(sid, 'week', week=wk, year=yr)
            filter_desc = f'Week {wk} of {yr}'

        elif mode == 'Month':
            m_var = getattr(self, 'filter_month_var', None)
            y_var = getattr(self, 'filter_month_year_var', None)
            m_txt = m_var.get() if m_var else '01'
            m_num = int(m_txt[:2])
            yr = int(y_var.get()) if y_var else date.today().year
            rows = query_student_records(sid, 'month', month=m_num, year=yr)
            filter_desc = f'{m_txt[5:]} {yr}'

        elif mode == 'Year':
            y_var = getattr(self, 'filter_year_var', None)
            yr = y_var.get().strip() if y_var else str(date.today().year)
            rows = query_student_records(sid, 'year', year=yr)
            filter_desc = f'Year {yr}'

        self.filter_records = rows

        # Clear and repopulate table
        for item in self.report_tree.get_children():
            self.report_tree.delete(item)

        totals_filtered = {k: 0 for k in cat_keys}
        for idx, r in enumerate(rows):
            for k in totals_filtered:
                totals_filtered[k] += r[k]

            try:
                d_obj = datetime.strptime(r['log_date'], '%Y-%m-%d')
                day_name = d_obj.strftime('%A')
            except Exception:
                day_name = '—'

            tag = 'evenrow' if idx % 2 == 0 else 'oddrow'
            self.report_tree.insert('', 'end',
                                    values=(r['log_date'], day_name, r['student_name'] or student_name) + tuple(r[k] for k in cat_keys),
                                    tags=(tag,))

        # Lifetime totals for comparison
        lifetime_totals = {k: 0 for k in cat_keys}
        for r in self.all_student_records:
            for k in lifetime_totals:
                lifetime_totals[k] += r[k]

        # Compute performance score for the filtered period & lifetime
        score, grade, badge_color = compute_performance_score(len(rows), totals_filtered, cat_keys)
        life_score, life_grade, _ = compute_performance_score(len(self.all_student_records), lifetime_totals, cat_keys)

        # Clear summary card
        for w in self.report_summary_card.winfo_children():
            w.destroy()

        # ── Visual Header: Student Identity + Performance Score Pill ──
        prof_card = tk.Frame(self.report_summary_card, bg=self.theme['surface'])
        prof_card.pack(fill='x', padx=18, pady=(14, 8))

        # Left Info
        p_left = tk.Frame(prof_card, bg=self.theme['surface'])
        p_left.pack(side='left', fill='x', expand=True)

        meta_row = tk.Frame(p_left, bg=self.theme['surface'])
        meta_row.pack(anchor='w', pady=(0, 3))
        tk.Label(meta_row, text=f'ID  {sid}', bg=self.theme['surface'], fg=self.theme['accent'],
                 font=('Segoe UI', 9, 'bold')).pack(side='left')

        cur_b = getattr(self, 'current_student_batch', '')
        b_txt = f'Batch: {cur_b}' if cur_b else 'Batch: Unassigned'
        tk.Label(meta_row, text=b_txt, bg=self.theme['accent_soft'] if cur_b else self.theme['surface2'],
                 fg=self.theme['accent'] if cur_b else self.theme['muted'],
                 font=('Segoe UI', 8, 'bold'), padx=8, pady=2).pack(side='left', padx=(10, 0))

        tk.Label(meta_row, text=f'{len(rows)} of {len(self.all_student_records)} records ({filter_desc})',
                 bg=self.theme['surface2'], fg=self.theme['muted'], font=('Segoe UI', 8), padx=8, pady=2).pack(side='left', padx=(8, 0))

        tk.Label(p_left, text=student_name or f'Student {sid}', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 14, 'bold')).pack(anchor='w', pady=(2, 0))

        # Right Score Badge
        score_box = tk.Frame(prof_card, bg=self.theme['surface'])
        score_box.pack(side='right', padx=(10, 0))

        sc_top = tk.Frame(score_box, bg=self.theme['surface'])
        sc_top.pack(anchor='e')

        tk.Label(sc_top, text=f'{score}%', bg=self.theme['surface'], fg=badge_color,
                 font=('Segoe UI', 18, 'bold')).pack(side='left')

        tk.Label(sc_top, text=f'  {grade}  ', bg=badge_color, fg='#FFFFFF',
                 font=('Segoe UI', 9, 'bold'), padx=8, pady=3).pack(side='left', padx=(10, 0))

        tk.Label(score_box, text=f'Filtered Performance Score  ·  Lifetime: {life_score}% ({life_grade})',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 8)).pack(anchor='e', pady=(2, 0))

        # ── Visual KPI Metric Cards Row ──
        kpi_row = tk.Frame(self.report_summary_card, bg=self.theme['surface'])
        kpi_row.pack(fill='x', padx=18, pady=(4, 10))

        cat_colors = {
            'absent':  self.theme['danger'],
            'takheer': self.theme['warning'],
            'sabaq':   '#8B5CF6',
            'sabaqi':  '#0284C7',
            'manzil':  '#10B981'
        }

        t_count = len(rows)
        for k in cat_keys:
            c_tile = tk.Frame(kpi_row, bg=self.theme['surface2'],
                              highlightbackground=self.theme['border'], highlightthickness=1)
            c_tile.pack(side='left', fill='both', expand=True, padx=4)

            accent_bar = cat_colors.get(k, self.theme['accent'])
            tk.Frame(c_tile, bg=accent_bar, height=3).pack(fill='x')

            t_body = tk.Frame(c_tile, bg=self.theme['surface2'])
            t_body.pack(fill='both', expand=True, padx=10, pady=8)

            tk.Label(t_body, text=cat_labels[k], bg=self.theme['surface2'], fg=self.theme['text'],
                     font=('Segoe UI', 9, 'bold')).pack(anchor='w')

            cnt = totals_filtered[k]
            tk.Label(t_body, text=str(cnt), bg=self.theme['surface2'],
                     fg=accent_bar if cnt > 0 else self.theme['muted'],
                     font=('Segoe UI', 16, 'bold')).pack(anchor='w', pady=(2, 2))

            life_cnt = lifetime_totals[k]
            rate = round(max(0.0, (1.0 - cnt / max(t_count, 1)) * 100), 1)
            sub_txt = f"{rate}% Clear · Total: {life_cnt}" if t_count > 0 else f"Total: {life_cnt}"
            tk.Label(t_body, text=sub_txt, bg=self.theme['surface2'], fg=self.theme['muted'],
                     font=('Segoe UI', 7)).pack(anchor='w')

        # ── Visual Activity Streak Canvas ──
        streak_container = tk.Frame(self.report_summary_card, bg=self.theme['surface'])
        streak_container.pack(fill='x', padx=18, pady=(0, 14))

        tk.Label(streak_container, text='Recent Daily Activity Streak (Latest Sessions)', bg=self.theme['surface'],
                 fg=self.theme['muted'], font=('Segoe UI', 8, 'bold')).pack(anchor='w', pady=(0, 4))

        cv_streak = tk.Canvas(streak_container, bg=self.theme['surface2'], height=52,
                              highlightbackground=self.theme['border'], highlightthickness=1)
        cv_streak.pack(fill='x')

        self._render_student_streak_canvas(cv_streak, rows)

    def _render_student_streak_canvas(self, canvas, rows):
        canvas.delete('all')
        if not rows:
            canvas.create_text(20, 26, text='No daily activity logged in this period.',
                               anchor='w', fill=self.theme['muted'], font=('Segoe UI', 9))
            return

        recent_days = rows[:20]
        recent_days = list(reversed(recent_days))

        box_w = 44
        box_h = 36
        start_x = 12
        start_y = 8
        gap = 8

        for idx, r in enumerate(recent_days):
            rd = dict(r)
            x1 = start_x + idx * (box_w + gap)
            x2 = x1 + box_w
            y1 = start_y
            y2 = y1 + box_h

            absent_val = rd.get('absent', 0)
            takheer_val = rd.get('takheer', 0)
            sabaq_val = rd.get('sabaq', 0)

            if absent_val > 0:
                fill_col = self.theme['danger']
                status_txt = 'ABS'
            elif sabaq_val > 0:
                fill_col = '#F43F5E'
                status_txt = 'SBQ'
            elif takheer_val > 0:
                fill_col = self.theme['warning']
                status_txt = 'TKH'
            else:
                fill_col = self.theme['success']
                status_txt = '✓'

            canvas.create_rectangle(x1, y1, x2, y2, fill=fill_col, outline='', width=0)

            date_str = rd.get('log_date', '')
            try:
                d_obj = datetime.strptime(date_str, '%Y-%m-%d')
                day_lbl = d_obj.strftime('%d %b')
            except Exception:
                day_lbl = date_str[-5:]

            canvas.create_text((x1 + x2) / 2, y1 + 11, text=status_txt, fill='#FFFFFF',
                               font=('Segoe UI', 8, 'bold'))
            canvas.create_text((x1 + x2) / 2, y1 + 25, text=day_lbl, fill='#FFFFFF',
                               font=('Segoe UI', 7))

    def export_current_report(self):
        if not self.current:
            messagebox.showinfo('Report', 'Find a student first.', parent=self)
            return

        sid, name = self.current
        rows = self.filter_records if self.filter_records else self.all_student_records
        if not rows:
            messagebox.showinfo('Report', 'No records to export.', parent=self)
            return

        mode = self.filter_type_var.get()
        p = filedialog.asksaveasfilename(
            defaultextension='.xlsx',
            initialfile=f'student_{sid}_report_{mode.replace(" ", "_")}.xlsx',
            filetypes=[('Excel files', '*.xlsx')],
            parent=self
        )
        if p:
            try:
                export_student_report(sid, name, p, rows, filter_desc=mode,
                                      batch_name=getattr(self, 'current_student_batch', ''))
                messagebox.showinfo('Exported', f'Student report successfully saved to:\n{p}', parent=self)
            except Exception as e:
                log_error('export_current_report', e)
                messagebox.showerror('Export failed', str(e), parent=self)

    def export_current_report_pdf(self):
        if not self.current:
            messagebox.showinfo('Report', 'Find a student first.', parent=self)
            return

        sid, name = self.current
        rows = self.filter_records if self.filter_records else self.all_student_records
        if not rows:
            messagebox.showinfo('Report', 'No records to export.', parent=self)
            return

        mode = self.filter_type_var.get()
        p = filedialog.asksaveasfilename(
            defaultextension='.pdf',
            initialfile=f'student_{sid}_report_{mode.replace(" ", "_")}.pdf',
            filetypes=[('PDF files', '*.pdf')],
            parent=self
        )
        if p:
            try:
                export_student_report_pdf(sid, name, p, rows, filter_desc=mode,
                                          batch_name=getattr(self, 'current_student_batch', ''))
                messagebox.showinfo('Exported', f'Student PDF report successfully saved to:\n{p}', parent=self)
            except Exception as e:
                log_error('export_current_report_pdf', e)
                messagebox.showerror('Export failed', str(e), parent=self)

    def delete_selected_record(self):
        if not self.current:
            messagebox.showinfo('Report', 'Find a student first.', parent=self)
            return
        sel = self.report_tree.selection()
        if not sel:
            messagebox.showinfo('Select', 'Select a row in the table to delete.', parent=self)
            return

        vals = self.report_tree.item(sel[0], 'values')
        log_date = vals[0]
        sid = self.current[0]

        if messagebox.askyesno('Delete record?',
                               f'Delete the daily record for {sid} on {log_date}?\n\nThis cannot be undone.',
                               icon='warning', parent=self):
            try:
                backup_database()
            except Exception as e:
                log_error('pre-delete backup', e)
            delete_single_log(sid, log_date)
            self.find_student()

    def delete_all_records(self):
        if not self.current:
            messagebox.showinfo('Report', 'Find a student first.', parent=self)
            return
        sid, name = self.current
        if messagebox.askyesno('Delete all records?',
                               f'Delete ALL daily records for {name} ({sid})?\n\n'
                               f'The student will remain registered but with 0 logs.\n'
                               f'This cannot be undone.',
                               icon='warning', parent=self):
            try:
                backup_database()
            except Exception as e:
                log_error('pre-delete backup', e)
            delete_student_logs(sid)
            self.find_student()

    def delete_current_student(self):
        if not self.current:
            messagebox.showinfo('Report', 'Find a student first.', parent=self)
            return
        sid, name = self.current
        if messagebox.askyesno('Delete student entirely?',
                               f'Permanently delete {name} ({sid}) and ALL their records?\n\n'
                               f'This removes the student directory entry and logs completely.\n'
                               f'This cannot be undone.',
                               icon='warning', parent=self):
            try:
                backup_database()
            except Exception as e:
                log_error('pre-delete backup', e)
            delete_student_full(sid)
            self.current = None
            for x in self.report_tree.get_children():
                self.report_tree.delete(x)
            for w in self.report_summary_card.winfo_children():
                w.destroy()
            tk.Label(self.report_summary_card, text=f'Student {sid} has been completely deleted.',
                     bg=self.theme['surface'], fg=self.theme['danger'],
                     anchor='w', padx=18, pady=14).pack(fill='x')

    # ── Page: All Students Directory ─────────────────────────────

    def build_all(self):
        cat_keys   = get_category_keys()
        cat_labels = get_category_labels()

        wrap = tk.Frame(self.page, bg=self.theme['bg'])
        wrap.pack(fill='both', expand=True, padx=28, pady=24)

        head = tk.Frame(wrap, bg=self.theme['bg'])
        head.pack(fill='x')
        left = tk.Frame(head, bg=self.theme['bg'])
        left.pack(side='left')
        tk.Label(left, text='All Students Directory', bg=self.theme['bg'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'] + 6, 'bold')).pack(anchor='w')
        tk.Label(left, text='Cumulative performance totals for every student in the local database.',
                 bg=self.theme['bg'], fg=self.theme['muted'], font=('Segoe UI', 10)).pack(anchor='w', pady=(2, 0))

        right = tk.Frame(head, bg=self.theme['bg'])
        right.pack(side='right', anchor='s')
        ttk.Button(right, text='🔄 Refresh', command=self.refresh_all).pack(side='left')
        ttk.Button(right, text='👥 Assign to Batch', style='Accent.TButton', command=self.assign_selected_all_students).pack(side='left', padx=6)
        ttk.Button(right, text='📊 Export All to Excel', command=self.export_all).pack(side='left', padx=6)
        ttk.Button(right, text='🗑 Delete Student', style='Danger.TButton', command=self.delete_selected_student).pack(side='left')

        # Filter bar: Batch / Class & Search
        f_card = self.card(wrap)
        f_card.pack(fill='x', pady=(14, 0))
        f_inner = tk.Frame(f_card, bg=self.theme['surface'])
        f_inner.pack(fill='x', padx=16, pady=10)

        tk.Label(f_inner, text='Filter by Batch:', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(side='left', padx=(0, 6))

        all_b_names = ['All Batches'] + get_batch_names() + ['Unassigned']
        self.all_batch_filter_var = tk.StringVar(value='All Batches')
        self.all_batch_combo = ttk.Combobox(f_inner, textvariable=self.all_batch_filter_var,
                                            values=all_b_names, state='readonly', width=16)
        self.all_batch_combo.pack(side='left', padx=(0, 16))
        self.all_batch_combo.bind('<<ComboboxSelected>>', lambda e: self.refresh_all())

        tk.Label(f_inner, text='Search Name/ID:', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).pack(side='left', padx=(0, 6))
        self.all_search_var = tk.StringVar()
        all_s_entry = ttk.Entry(f_inner, textvariable=self.all_search_var, width=20)
        all_s_entry.pack(side='left', padx=(0, 12))
        self.all_search_var.trace_add('write', lambda *a: self.refresh_all())

        ttk.Button(f_inner, text='Reset Filters', command=lambda: (self.all_batch_filter_var.set('All Batches'), self.all_search_var.set(''), self.refresh_all())).pack(side='left')

        stats = self.card(wrap)
        stats.pack(fill='x', pady=14)
        self.all_count = tk.Label(stats, text='0', bg=self.theme['surface'], fg=self.theme['text'],
                                  font=('Segoe UI', self.font_scale['stat'], 'bold'))
        self.all_count.pack(anchor='w', padx=18, pady=(12, 0))
        tk.Label(stats, text='Students Displayed (Matching Filter)', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9)).pack(anchor='w', padx=18, pady=(0, 12))

        table = self.card(wrap)
        table.pack(fill='both', expand=True)

        cols = ('id', 'name', 'batch') + tuple(cat_keys)
        self.all_tree = ttk.Treeview(table, columns=cols, show='headings', selectmode='extended')
        head_map = {'id': 'ID', 'name': 'Student Name', 'batch': 'Batch / Class'}
        for k in cat_keys:
            head_map[k] = cat_labels[k]

        bw = max(75, 580 // max(len(cat_keys), 1))
        widths = {'id': 95, 'name': 230, 'batch': 140}
        for k in cat_keys:
            widths[k] = bw

        for c in cols:
            self.all_tree.heading(c, text=head_map[c])
            self.all_tree.column(c, width=widths.get(c, bw), anchor='center' if c not in ('name', 'batch') else 'w')

        self.all_tree.tag_configure('oddrow', background=self.theme['row_odd'])
        self.all_tree.tag_configure('evenrow', background=self.theme['row_even'])

        ys = ttk.Scrollbar(table, orient='vertical', command=self.all_tree.yview)
        self.all_tree.configure(yscrollcommand=ys.set)
        self.all_tree.pack(side='left', fill='both', expand=True, padx=1, pady=1)
        ys.pack(side='right', fill='y')

        self.refresh_all()

    def all_rows(self):
        batch_f = getattr(self, 'all_batch_filter_var', None)
        bf = batch_f.get() if batch_f else 'All Batches'
        search_f = getattr(self, 'all_search_var', None)
        sq = search_f.get().strip().lower() if search_f else ''

        b_key = 'all' if bf == 'All Batches' else ('unassigned' if bf == 'Unassigned' else bf)
        return get_students_for_batch(batch_filter=b_key, search_query=sq)

    def refresh_all(self):
        if not hasattr(self, 'all_tree'):
            return
        cat_keys = get_category_keys()
        for x in self.all_tree.get_children():
            self.all_tree.delete(x)
        rows = self.all_rows()
        for idx, r in enumerate(rows):
            tag = 'evenrow' if idx % 2 == 0 else 'oddrow'
            self.all_tree.insert('', 'end', iid=r['student_id'],
                                 values=(r['student_id'], r['student_name'], r['batch_name'] or 'Unassigned') + tuple(r[k] for k in cat_keys),
                                 tags=(tag,))
        if hasattr(self, 'all_count'):
            self.all_count.config(text=str(len(rows)))

    def assign_selected_all_students(self):
        if not hasattr(self, 'all_tree'):
            return
        sel = self.all_tree.selection()
        if not sel:
            messagebox.showinfo('Select Students', 'Please select one or more students from the table to assign to a batch.', parent=self)
            return
        self._assign_batch_dialog(list(sel), self.refresh_all)

    def export_all(self):
        cat_keys   = get_category_keys()
        cat_labels = get_category_labels()
        rows = self.all_rows()
        if not rows:
            messagebox.showinfo('No Students', 'There are no students matching the filter to export.', parent=self)
            return

        bf = getattr(self, 'all_batch_filter_var', None)
        b_label = bf.get() if bf else 'All Batches'

        path = filedialog.asksaveasfilename(defaultextension='.xlsx', initialfile=f'all_students_{b_label.lower().replace(" ", "_")}_totals_v4.3.xlsx', filetypes=[('Excel files', '*.xlsx')])
        if not path:
            return

        wb = Workbook()
        ws = wb.active
        ws.title = 'All Students'

        header_font = Font(name='Segoe UI', size=11, bold=True, color='FFFFFF')
        header_fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')

        ws.append([f'{self.app_name} V4.3 — All Students Directory ({b_label})'])
        ws.append(['Exported On:', datetime.now().strftime('%Y-%m-%d %H:%M'), 'Batch Filter:', b_label, 'Total Students:', len(rows)])
        ws.append([])

        headers = ['ID', 'Student Name', 'Batch / Class'] + [cat_labels[k] for k in cat_keys]
        ws.append(headers)
        for cell in ws[4]:
            cell.font = header_font
            cell.fill = header_fill

        for r in rows:
            ws.append([r['student_id'], r['student_name'], r['batch_name'] or 'Unassigned'] + [r[k] for k in cat_keys])

        ws.append([])
        ws.append(['TOTALS', len(rows), ''] + [sum(r[k] for r in rows) for k in cat_keys])
        ws.freeze_panes = 'A5'
        wb.save(path)
        messagebox.showinfo('Exported', f'All students directory report saved to:\n{path}', parent=self)

    def delete_selected_student(self):
        if not hasattr(self, 'all_tree'):
            return
        sel = self.all_tree.selection()
        if not sel:
            messagebox.showinfo('Select', 'Select a student row to delete.', parent=self)
            return
        vals = self.all_tree.item(sel[0], 'values')
        sid  = vals[0]
        name = vals[1]

        if messagebox.askyesno('Delete student?',
                               f'Permanently delete {name} ({sid}) and ALL their records?\n\n'
                               f'This cannot be undone.',
                               icon='warning', parent=self):
            try:
                backup_database()
            except Exception as e:
                log_error('pre-delete backup', e)
            delete_student_full(sid)
            self.refresh_all()
            messagebox.showinfo('Deleted', f'Student {name} ({sid}) has been deleted.', parent=self)

    # ── Page: App Settings & Customisation (V4.3 Multi-Section) ──

    def build_settings(self):
        settings = get_app_settings()

        canvas = tk.Canvas(self.page, bg=self.theme['bg'], highlightthickness=0)
        scrollbar = ttk.Scrollbar(self.page, orient='vertical', command=canvas.yview)
        scrollable_content = tk.Frame(canvas, bg=self.theme['bg'])

        scrollable_content.bind(
            "<Configure>",
            lambda e: canvas.configure(scrollregion=canvas.bbox("all"))
        )
        canvas_win = canvas.create_window((0, 0), window=scrollable_content, anchor="nw")

        def _on_canvas_configure(e):
            canvas.itemconfig(canvas_win, width=e.width)

        canvas.bind("<Configure>", _on_canvas_configure)
        canvas.configure(yscrollcommand=scrollbar.set)

        def _on_mousewheel(e):
            if canvas.winfo_exists():
                canvas.yview_scroll(int(-1 * (e.delta / 120)), "units")

        canvas.bind("<Enter>", lambda e: canvas.bind_all("<MouseWheel>", _on_mousewheel))
        canvas.bind("<Leave>", lambda e: canvas.unbind_all("<MouseWheel>"))

        scrollbar.pack(side='right', fill='y')
        canvas.pack(side='left', fill='both', expand=True)

        wrap = tk.Frame(scrollable_content, bg=self.theme['bg'])
        wrap.pack(fill='both', expand=True, padx=28, pady=24)
        self.section_title(wrap, 'App Settings & Customisation', 'Manage your institute brand, visual theme, Excel mapping, categories, and system maintenance.')

        # ── Segmented Navigation Bar ──────────────────────────────
        sec_bar = self.card(wrap)
        sec_bar.pack(fill='x', pady=(0, 16))

        sec_inner = tk.Frame(sec_bar, bg=self.theme['surface'])
        sec_inner.pack(fill='x', padx=8, pady=8)

        sections = [
            ('brand',       '🎨  Brand & Identity'),
            ('appearance',  '☀  Theme & Appearance'),
            ('excel',       '📑  Excel Import'),
            ('categories',  '🏷  Categories Manager'),
            ('data',        '💾  Data & Maintenance'),
        ]

        cur_sec = getattr(self, 'settings_section', 'brand')

        def switch_section(target_sec):
            self.settings_section = target_sec
            self.show_page('settings')

        for s_key, s_label in sections:
            is_active = (cur_sec == s_key)
            btn = tk.Button(
                sec_inner, text=s_label, relief='flat', cursor='hand2',
                bg=self.theme['accent'] if is_active else self.theme['surface2'],
                fg=self.theme['accent_text'] if is_active else self.theme['text'],
                activebackground=self.theme['accent_dark'] if is_active else self.theme['sidebar_hover'],
                activeforeground=self.theme['accent_text'] if is_active else self.theme['text'],
                font=('Segoe UI', self.font_scale['base'], 'bold' if is_active else 'normal'),
                padx=16, pady=8,
                command=lambda k=s_key: switch_section(k)
            )
            btn.pack(side='left', padx=4)

        # ── Section Content Container ────────────────────────────
        sec_container = tk.Frame(wrap, bg=self.theme['bg'])
        sec_container.pack(fill='both', expand=True)

        if cur_sec == 'brand':
            self._build_settings_brand(sec_container, settings)
        elif cur_sec == 'appearance':
            self._build_settings_appearance(sec_container, settings)
        elif cur_sec == 'excel':
            self._build_settings_excel(sec_container, settings)
        elif cur_sec == 'categories':
            self._build_settings_categories(sec_container, settings)
        elif cur_sec == 'data':
            self._build_settings_data(sec_container, settings)
        else:
            self._build_settings_brand(sec_container, settings)

    def _build_settings_brand(self, parent, settings):
        brand_card = self.card(parent)
        brand_card.pack(fill='x', pady=(0, 14))

        tk.Label(brand_card, text='Brand Identity & Logo Customisation (V4.3)', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        tk.Label(brand_card, text='Personalize your app / institute name, Arabic title, and customize the logo with preset icons, custom symbols/emojis, or an image file.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 14))

        b_body = tk.Frame(brand_card, bg=self.theme['surface'])
        b_body.pack(fill='x', padx=20, pady=(0, 16))

        left_b = tk.Frame(b_body, bg=self.theme['surface'])
        left_b.pack(side='left', fill='both', expand=True, padx=(0, 24))

        right_b = tk.Frame(b_body, bg=self.theme['surface'])
        right_b.pack(side='right', anchor='n')

        edit_state = {
            'icon_type': self.app_icon_type,
            'preset': self.app_icon_preset or 'ن',
            'text': self.app_icon_text or 'ن',
            'image_path': self.app_icon_image_path or ''
        }

        # App Name & Subtitle
        name_grid = tk.Frame(left_b, bg=self.theme['surface'])
        name_grid.pack(fill='x', pady=(0, 12))

        n_box = tk.Frame(name_grid, bg=self.theme['surface'])
        n_box.pack(side='left', fill='x', expand=True, padx=(0, 14))
        tk.Label(n_box, text='App / Institute Name:', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(anchor='w', pady=(0, 4))
        app_name_var = tk.StringVar(value=self.app_name)
        n_entry = ttk.Entry(n_box, textvariable=app_name_var)
        n_entry.pack(fill='x')

        s_box = tk.Frame(name_grid, bg=self.theme['surface'])
        s_box.pack(side='left', fill='x', expand=True)
        tk.Label(s_box, text='Arabic Title / Subtitle:', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(anchor='w', pady=(0, 4))
        app_sub_var = tk.StringVar(value=self.app_subtitle)
        s_entry = ttk.Entry(s_box, textvariable=app_sub_var)
        s_entry.pack(fill='x')

        # Logo Options Section
        tk.Label(left_b, text='Logo Icon Options:', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(anchor='w', pady=(4, 6))

        # 1. Preset Icons
        preset_row = tk.Frame(left_b, bg=self.theme['surface'])
        preset_row.pack(fill='x', pady=(0, 8))
        tk.Label(preset_row, text='Default Presets: ', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 8, 'bold')).pack(side='left', padx=(0, 8))

        preset_btns = {}

        def select_preset(p_char):
            edit_state['icon_type'] = 'preset'
            edit_state['preset'] = p_char
            update_preset_highlights()
            refresh_preview()

        for p_char, p_label in DEFAULT_ICON_PRESETS:
            btn = tk.Button(preset_row, text=f'  {p_char}  ', relief='flat', cursor='hand2',
                            padx=8, pady=4, font=('Segoe UI Emoji', 11))
            btn.configure(command=lambda c=p_char: select_preset(c))
            btn.pack(side='left', padx=3)
            preset_btns[p_char] = btn

        def update_preset_highlights():
            for p_char, btn in preset_btns.items():
                is_sel = (edit_state['icon_type'] == 'preset' and edit_state['preset'] == p_char)
                btn.configure(
                    bg=self.theme['accent'] if is_sel else self.theme['surface2'],
                    fg=self.theme['accent_text'] if is_sel else self.theme['text']
                )

        # 2. Custom Letter / Symbol / Emoji
        custom_txt_row = tk.Frame(left_b, bg=self.theme['surface'])
        custom_txt_row.pack(fill='x', pady=(4, 8))
        tk.Label(custom_txt_row, text='Custom Symbol / Letter / Emoji:', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 8, 'bold')).pack(side='left', padx=(0, 8))

        custom_text_var = tk.StringVar(value=edit_state['text'] if edit_state['icon_type'] == 'custom_text' else '')
        txt_ent = ttk.Entry(custom_txt_row, textvariable=custom_text_var, width=12, font=('Segoe UI Emoji', 9))
        txt_ent.pack(side='left', padx=(0, 8))

        def apply_custom_text():
            val = custom_text_var.get().strip()
            if not val:
                messagebox.showwarning('Missing Text', 'Please enter a character, emoji, or abbreviation.', parent=self)
                return
            edit_state['icon_type'] = 'custom_text'
            edit_state['text'] = val
            update_preset_highlights()
            refresh_preview()

        ttk.Button(custom_txt_row, text='Apply Symbol', command=apply_custom_text).pack(side='left')

        # 3. Custom Image Upload
        img_row = tk.Frame(left_b, bg=self.theme['surface'])
        img_row.pack(fill='x', pady=(4, 8))
        tk.Label(img_row, text='Custom Image Logo:', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 8, 'bold')).pack(side='left', padx=(0, 8))

        img_status_var = tk.StringVar()
        if edit_state['icon_type'] == 'custom_image' and edit_state['image_path']:
            img_status_var.set(os.path.basename(edit_state['image_path']))
        else:
            img_status_var.set('No image selected')

        def choose_image():
            f = filedialog.askopenfilename(
                title='Select App Logo Image',
                filetypes=[('Image files', '*.png *.jpg *.jpeg *.ico *.gif *.bmp'), ('All files', '*.*')],
                parent=self
            )
            if not f:
                return
            try:
                if PIL_AVAILABLE:
                    from PIL import Image
                    test_im = Image.open(f)
                    test_im.verify()
                dest_ext = Path(f).suffix.lower()
                dest_file = BRANDING_DIR / f'custom_logo{dest_ext}'
                shutil.copy2(f, dest_file)
                edit_state['icon_type'] = 'custom_image'
                edit_state['image_path'] = str(dest_file)
                img_status_var.set(dest_file.name)
                update_preset_highlights()
                refresh_preview()
            except Exception as err:
                messagebox.showerror('Invalid Image', f'Could not load the selected image:\n{err}', parent=self)

        def clear_image():
            edit_state['icon_type'] = 'preset'
            edit_state['preset'] = 'ن'
            edit_state['image_path'] = ''
            img_status_var.set('No image selected')
            update_preset_highlights()
            refresh_preview()

        ttk.Button(img_row, text='📁 Choose Image File...', command=choose_image).pack(side='left', padx=(0, 8))
        tk.Label(img_row, textvariable=img_status_var, bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 8)).pack(side='left', padx=(0, 8))
        ttk.Button(img_row, text='✖ Remove', command=clear_image).pack(side='left')

        # ── Live Preview Box ─────────────────────────────────────────
        prev_container = tk.Frame(right_b, bg=self.theme['sidebar'],
                                  highlightbackground=self.theme['border'], highlightthickness=1, padx=16, pady=14)
        prev_container.pack()

        tk.Label(prev_container, text='SIDEBAR HEADER PREVIEW', bg=self.theme['sidebar'], fg=self.theme['muted'],
                 font=('Segoe UI', 8, 'bold')).pack(anchor='w', pady=(0, 10))

        preview_brand_frame = tk.Frame(prev_container, bg=self.theme['sidebar'])
        preview_brand_frame.pack(anchor='w')

        def refresh_preview():
            for child in preview_brand_frame.winfo_children():
                child.destroy()

            # Logo box
            logo_box = self.create_logo_badge(
                preview_brand_frame, size=44,
                icon_type=edit_state['icon_type'],
                icon_preset=edit_state['preset'],
                icon_text=custom_text_var.get() if edit_state['icon_type'] == 'custom_text' else edit_state['text'],
                icon_image_path=edit_state['image_path']
            )
            logo_box.pack(side='left')

            # Text box
            tbox = tk.Frame(preview_brand_frame, bg=self.theme['sidebar'])
            tbox.pack(side='left', padx=10)

            name_val = app_name_var.get().strip() or 'Noor-ul-Hifz'
            sub_val = app_sub_var.get().strip() or 'نور الحفظ'

            tk.Label(tbox, text=name_val, bg=self.theme['sidebar'], fg=self.theme['text'],
                     font=('Segoe UI', 12, 'bold')).pack(anchor='w')

            bbox = tk.Frame(tbox, bg=self.theme['sidebar'])
            bbox.pack(anchor='w', pady=(1, 0))
            tk.Label(bbox, text=sub_val, bg=self.theme['sidebar'], fg=self.theme['muted'],
                     font=('Segoe UI', 9)).pack(side='left')
            tk.Label(bbox, text='V4.3', bg=self.theme['accent_soft'], fg=self.theme['accent'],
                     font=('Segoe UI', 7, 'bold'), padx=5, pady=0).pack(side='left', padx=(6, 0))

        app_name_var.trace_add('write', lambda *a: refresh_preview())
        app_sub_var.trace_add('write', lambda *a: refresh_preview())
        update_preset_highlights()
        refresh_preview()

        # ── Action Buttons Bar ──────────────────────────────────────
        action_bar = tk.Frame(brand_card, bg=self.theme['surface'])
        action_bar.pack(fill='x', padx=20, pady=(6, 16))

        def save_branding():
            final_name = app_name_var.get().strip() or 'Noor-ul-Hifz'
            final_sub = app_sub_var.get().strip() or 'نور الحفظ'
            final_text = custom_text_var.get().strip() or edit_state['text']
            self.set_branding(
                name=final_name,
                subtitle=final_sub,
                icon_type=edit_state['icon_type'],
                icon_preset=edit_state['preset'],
                icon_text=final_text,
                icon_image_path=edit_state['image_path']
            )
            messagebox.showinfo('Branding Saved', 'Brand name and logo icon have been updated successfully!', parent=self)

        def reset_branding():
            if messagebox.askyesno('Reset Branding', 'Reset app name, subtitle, and logo back to default Noor-ul-Hifz?', parent=self):
                self.set_branding(
                    name='Noor-ul-Hifz',
                    subtitle='نور الحفظ',
                    icon_type='preset',
                    icon_preset='ن',
                    icon_text='ن',
                    icon_image_path=''
                )

        ttk.Button(action_bar, text='✓ Save Branding Changes', style='Accent.TButton', command=save_branding).pack(side='left', padx=(0, 10))
        ttk.Button(action_bar, text='↺ Reset to Default', command=reset_branding).pack(side='left')

    def _build_settings_appearance(self, parent, settings):
        custom_card = self.card(parent)
        custom_card.pack(fill='x', pady=(0, 14))

        tk.Label(custom_card, text='Theme Mode & Interface Sizing', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        tk.Label(custom_card, text='Change theme mode, interface typography scaling, and window styling.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 14))

        c_body = tk.Frame(custom_card, bg=self.theme['surface'])
        c_body.pack(fill='x', padx=20, pady=(0, 18))

        # Mode Selection
        mode_box = tk.Frame(c_body, bg=self.theme['surface'])
        mode_box.grid(row=0, column=0, sticky='nw', padx=(0, 32))
        tk.Label(mode_box, text='Theme Mode', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(anchor='w', pady=(0, 6))

        mode_btn_box = tk.Frame(mode_box, bg=self.theme['surface'])
        mode_btn_box.pack(anchor='w')

        def set_mode(m):
            self.set_customisation(mode=m)

        light_active = (self.theme_mode == 'light')
        tk.Button(mode_btn_box, text='☀  Light Mode', command=lambda: set_mode('light'),
                  bg=self.theme['accent'] if light_active else self.theme['surface2'],
                  fg=self.theme['accent_text'] if light_active else self.theme['text'],
                  relief='flat', padx=14, pady=8, cursor='hand2', font=('Segoe UI', 9, 'bold')).pack(side='left', padx=(0, 6))

        dark_active = (self.theme_mode == 'dark')
        tk.Button(mode_btn_box, text='☾  Dark Mode', command=lambda: set_mode('dark'),
                  bg=self.theme['accent'] if dark_active else self.theme['surface2'],
                  fg=self.theme['accent_text'] if dark_active else self.theme['text'],
                  relief='flat', padx=14, pady=8, cursor='hand2', font=('Segoe UI', 9, 'bold')).pack(side='left')

        # Font Scale Selection
        font_box = tk.Frame(c_body, bg=self.theme['surface'])
        font_box.grid(row=0, column=1, sticky='nw', padx=(0, 24))
        tk.Label(font_box, text='Font Scaling / UI Size', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', 9, 'bold')).pack(anchor='w', pady=(0, 6))

        font_btn_box = tk.Frame(font_box, bg=self.theme['surface'])
        font_btn_box.pack(anchor='w')

        for sc_key, sc_label in [('small', 'Small (Compact)'), ('normal', 'Normal (Standard)'), ('large', 'Large (High-DPI)')]:
            is_cur = (self.font_scale_key == sc_key)
            tk.Button(font_btn_box, text=sc_label, command=lambda k=sc_key: self.set_customisation(scale=k),
                      bg=self.theme['accent'] if is_cur else self.theme['surface2'],
                      fg=self.theme['accent_text'] if is_cur else self.theme['text'],
                      relief='flat', padx=12, pady=8, cursor='hand2',
                      font=('Segoe UI', 9, 'bold' if is_cur else 'normal')).pack(side='left', padx=3)

        # Accent Palette Swatches
        accent_card = self.card(parent)
        accent_card.pack(fill='x', pady=(0, 14))

        tk.Label(accent_card, text='Accent Color Palette', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        tk.Label(accent_card, text='Select an accent theme preset or enter any custom hex color code.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 14))

        accent_body = tk.Frame(accent_card, bg=self.theme['surface'])
        accent_body.pack(fill='x', padx=20, pady=(0, 18))

        swatches_frame = tk.Frame(accent_body, bg=self.theme['surface'])
        swatches_frame.pack(anchor='w')

        for name, col_hex in ACCENT_PRESETS:
            is_active_color = (self.accent_color.upper() == col_hex.upper())
            sw = tk.Button(swatches_frame, bg=col_hex, width=4, height=1, relief='flat',
                           cursor='hand2', text='✓' if is_active_color else '', fg='#FFFFFF',
                           font=('Segoe UI', 9, 'bold'),
                           command=lambda h=col_hex: self.set_customisation(accent=h))
            sw.pack(side='left', padx=4)

        # Custom Hex Input
        hex_row = tk.Frame(accent_body, bg=self.theme['surface'])
        hex_row.pack(anchor='w', pady=(12, 0))
        tk.Label(hex_row, text='Custom Hex Code:', bg=self.theme['surface'], fg=self.theme['text'], font=('Segoe UI', 9, 'bold')).pack(side='left', padx=(0, 6))
        hex_entry_var = tk.StringVar(value=self.accent_color)
        ttk.Entry(hex_row, textvariable=hex_entry_var, width=12).pack(side='left', padx=(0, 8))

        def apply_custom_hex():
            val = hex_entry_var.get().strip()
            if re.match(r'^#[0-9A-Fa-f]{6}$', val):
                self.set_customisation(accent=val)
            else:
                messagebox.showerror('Invalid Color', 'Please enter a valid hex color code (e.g. #4776D8).', parent=self)

        ttk.Button(hex_row, text='Apply Color', command=apply_custom_hex).pack(side='left')

    def _build_settings_excel(self, parent, settings):
        imp_card = self.card(parent)
        imp_card.pack(fill='x', pady=(0, 14))

        tk.Label(imp_card, text='Excel Import Configuration', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        tk.Label(imp_card, text='Configure worksheet name, date cell, and student ID/Name scanning columns.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 14))

        form = tk.Frame(imp_card, bg=self.theme['surface'])
        form.pack(fill='x', padx=20, pady=(0, 14))

        sheet_var = tk.StringVar(value=settings.get('sheet_name', 'یومیہ رپورٹ'))
        date_var  = tk.StringVar(value=settings.get('date_cell', 'G1'))
        id_var    = tk.StringVar(value=settings.get('id_columns', 'B,F'))
        name_var  = tk.StringVar(value=settings.get('name_columns', 'C,G'))

        fields = [
            ('Worksheet Name:', sheet_var, 'Exact title of the sheet in your Excel workbook'),
            ('Report Date Cell:', date_var, 'Cell coordinate containing the date of the daily report (e.g. G1)'),
            ('Student ID Columns:', id_var, 'Comma-separated column letters containing student IDs (e.g. B,F)'),
            ('Student Name Columns:', name_var, 'Comma-separated column letters containing student names (e.g. C,G)'),
        ]
        for r, (lbl, var, hint) in enumerate(fields):
            tk.Label(form, text=lbl, bg=self.theme['surface'], fg=self.theme['text'],
                     font=('Segoe UI', 9, 'bold')).grid(row=r, column=0, sticky='w', pady=6)
            ttk.Entry(form, textvariable=var, width=28).grid(row=r, column=1, sticky='w', padx=(14, 14), pady=6)
            tk.Label(form, text=hint, bg=self.theme['surface'], fg=self.theme['muted'],
                     font=('Segoe UI', 8)).grid(row=r, column=2, sticky='w', pady=6)

        imp_msg = tk.Label(imp_card, text='', bg=self.theme['surface'], fg=self.theme['success'], font=('Segoe UI', 9))
        imp_msg.pack(anchor='w', padx=20)

        action_row = tk.Frame(imp_card, bg=self.theme['surface'])
        action_row.pack(fill='x', padx=20, pady=(6, 18))

        def save_settings():
            save_app_setting('sheet_name', sheet_var.get().strip())
            save_app_setting('date_cell', date_var.get().strip())
            save_app_setting('id_columns', id_var.get().strip())
            save_app_setting('name_columns', name_var.get().strip())
            imp_msg.config(text='✓ Import settings saved successfully.', fg=self.theme['success'])

        def reset_excel_settings():
            sheet_var.set('یومیہ رپورٹ')
            date_var.set('G1')
            id_var.set('B,F')
            name_var.set('C,G')
            save_settings()

        ttk.Button(action_row, text='Save Import Settings', style='Accent.TButton', command=save_settings).pack(side='left', padx=(0, 10))
        ttk.Button(action_row, text='↺ Reset to Defaults', command=reset_excel_settings).pack(side='left')

        # Guide Card
        guide_card = self.card(parent)
        guide_card.pack(fill='x')

        tk.Label(guide_card, text='Excel Import Structure Guide', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        guide_text = (
            "• Column pairing: Column B (ID) maps with Column C (Name), and Column F (ID) maps with Column G (Name).\n"
            "• Empty rows and blank cells are automatically skipped without error.\n"
            "• Row boundaries for categories (e.g. Absences, Takheer, Sabaq) are configured in the Categories Manager tab."
        )
        tk.Label(guide_card, text=guide_text, bg=self.theme['surface'], fg=self.theme['muted'],
                 justify='left', font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 16))

    def _build_settings_categories(self, parent, settings):
        # 1. Add New Category Card
        add_card = self.card(parent)
        add_card.pack(fill='x', pady=(0, 14))

        tk.Label(add_card, text='Add New Category', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        tk.Label(add_card, text='Define a new condition category. This adds a dedicated metric column to all student records.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 12))

        add_form = tk.Frame(add_card, bg=self.theme['surface'])
        add_form.pack(fill='x', padx=20, pady=(0, 8))

        new_key_var   = tk.StringVar()
        new_label_var = tk.StringVar()
        new_sr_var    = tk.StringVar(value='0')
        new_er_var    = tk.StringVar(value='0')

        tk.Label(add_form, text='Key (English, lowercase):', bg=self.theme['surface'], fg=self.theme['text'], font=('Segoe UI', 9, 'bold')).grid(row=0, column=0, sticky='w', pady=4)
        ttk.Entry(add_form, textvariable=new_key_var, width=20).grid(row=0, column=1, sticky='w', padx=(10, 20), pady=4)

        tk.Label(add_form, text='Label (Display Name):', bg=self.theme['surface'], fg=self.theme['text'], font=('Segoe UI', 9, 'bold')).grid(row=0, column=2, sticky='w', pady=4)
        ttk.Entry(add_form, textvariable=new_label_var, width=20).grid(row=0, column=3, sticky='w', padx=(10, 20), pady=4)

        tk.Label(add_form, text='Start Row:', bg=self.theme['surface'], fg=self.theme['text'], font=('Segoe UI', 9, 'bold')).grid(row=1, column=0, sticky='w', pady=4)
        ttk.Entry(add_form, textvariable=new_sr_var, width=10).grid(row=1, column=1, sticky='w', padx=(10, 20), pady=4)

        tk.Label(add_form, text='End Row:', bg=self.theme['surface'], fg=self.theme['text'], font=('Segoe UI', 9, 'bold')).grid(row=1, column=2, sticky='w', pady=4)
        ttk.Entry(add_form, textvariable=new_er_var, width=10).grid(row=1, column=3, sticky='w', padx=(10, 20), pady=4)

        add_msg = tk.Label(add_card, text='', bg=self.theme['surface'], fg=self.theme['danger'], font=('Segoe UI', 9))
        add_msg.pack(anchor='w', padx=20)

        def do_add_category():
            key   = new_key_var.get().strip()
            label = new_label_var.get().strip()
            if not key or not label:
                add_msg.config(text='Key and label are required.', fg=self.theme['danger'])
                return
            try:
                sr = int(new_sr_var.get().strip() or 0)
                er = int(new_er_var.get().strip() or 0)
            except ValueError:
                add_msg.config(text='Row numbers must be integers.', fg=self.theme['danger'])
                return

            try:
                final_key = add_category(key, label, sr, er)
                add_msg.config(text=f'✓ Category "{final_key}" added successfully.', fg=self.theme['success'])
                new_key_var.set('')
                new_label_var.set('')
                new_sr_var.set('0')
                new_er_var.set('0')
                refresh_cat_tree()
            except Exception as exc:
                add_msg.config(text=str(exc), fg=self.theme['danger'])

        ttk.Button(add_card, text='+ Add Category', style='Accent.TButton', command=do_add_category).pack(anchor='w', padx=20, pady=(6, 16))

        # 2. Configured Categories Table Card
        cat_card = self.card(parent)
        cat_card.pack(fill='both', expand=True)

        top_bar = tk.Frame(cat_card, bg=self.theme['surface'])
        top_bar.pack(fill='x', padx=20, pady=(16, 8))
        tk.Label(top_bar, text='Configured Categories', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(side='left')
        tk.Label(top_bar, text='Select a category row below to edit, deactivate, or restore.', bg=self.theme['surface'],
                 fg=self.theme['muted'], font=('Segoe UI', 9)).pack(side='left', padx=12)

        cols = ('key', 'label', 'rows', 'status')
        cat_tree = ttk.Treeview(cat_card, columns=cols, show='headings', height=7)
        for c, h, w in zip(cols, ['Key', 'Label', 'Excel Rows', 'Status'], [140, 220, 140, 100]):
            cat_tree.heading(c, text=h)
            cat_tree.column(c, width=w, anchor='center')

        cat_tree.tag_configure('oddrow', background=self.theme['row_odd'])
        cat_tree.tag_configure('evenrow', background=self.theme['row_even'])
        cat_tree.pack(fill='both', expand=True, padx=16, pady=(0, 10))

        def refresh_cat_tree():
            for x in cat_tree.get_children():
                cat_tree.delete(x)
            for idx, cat in enumerate(get_categories(active_only=False)):
                status = '✓ Active' if cat['active'] else '✗ Inactive'
                rows_str = f'{cat["start_row"]}–{cat["end_row"]}' if cat['start_row'] and cat['end_row'] else '—'
                tag = 'evenrow' if idx % 2 == 0 else 'oddrow'
                cat_tree.insert('', 'end', values=(cat['key'], cat['label'], rows_str, status), tags=(tag,))

        refresh_cat_tree()

        btn_row = tk.Frame(cat_card, bg=self.theme['surface'])
        btn_row.pack(fill='x', padx=16, pady=(0, 16))

        def edit_selected():
            sel = cat_tree.selection()
            if not sel:
                messagebox.showinfo('Select', 'Select a category to edit.', parent=self)
                return
            key = cat_tree.item(sel[0], 'values')[0]
            cats = {c['key']: c for c in get_categories(active_only=False)}
            if key in cats:
                self._edit_category_dialog(cats[key], refresh_cat_tree)

        def remove_selected():
            sel = cat_tree.selection()
            if not sel:
                messagebox.showinfo('Select', 'Select a category to remove.', parent=self)
                return
            key = cat_tree.item(sel[0], 'values')[0]
            if messagebox.askyesno('Deactivate category?',
                                   f'Deactivate category "{key}"?\n\nExisting historical data is preserved and can be restored anytime.',
                                   parent=self):
                try:
                    deactivate_category(key)
                    refresh_cat_tree()
                except Exception as exc:
                    messagebox.showwarning('Cannot remove', str(exc), parent=self)

        def restore_selected():
            sel = cat_tree.selection()
            if not sel:
                messagebox.showinfo('Select', 'Select an inactive category to restore.', parent=self)
                return
            key = cat_tree.item(sel[0], 'values')[0]
            cats = {c['key']: c for c in get_categories(active_only=False)}
            if key not in cats:
                return
            cat = cats[key]
            if cat['active']:
                messagebox.showinfo('Already active', f'"{key}" is already active.', parent=self)
                return
            try:
                add_category(key, cat['label'], cat['start_row'], cat['end_row'])
                refresh_cat_tree()
            except Exception as exc:
                messagebox.showerror('Error', str(exc), parent=self)

        ttk.Button(btn_row, text='✏ Edit Selected', command=edit_selected).pack(side='left', padx=(0, 8))
        ttk.Button(btn_row, text='Deactivate Selected', style='Danger.TButton', command=remove_selected).pack(side='left', padx=(0, 8))
        ttk.Button(btn_row, text='↺ Restore Selected', style='Accent.TButton', command=restore_selected).pack(side='left')

    def _build_settings_data(self, parent, settings):
        stats = get_database_stats()

        # Top 4 Metrics Cards
        kpi_row = tk.Frame(parent, bg=self.theme['bg'])
        kpi_row.pack(fill='x', pady=(0, 16))

        self.stat_card(kpi_row, 'Registered Students', str(stats['students']), 'Stored in database', self.theme['accent'])
        self.stat_card(kpi_row, 'Daily Logs Recorded', str(stats['logs']), f"{stats['days']} distinct dates", self.theme['success'])
        self.stat_card(kpi_row, 'Batches & Classes', str(stats['batches']), 'Configured groups', self.theme['warning'])
        self.stat_card(kpi_row, 'Database File Size', f"{stats['size_kb']:.1f} KB", 'SQLite WAL storage', self.theme['accent'])

        # Storage & Location Card
        store_card = self.card(parent)
        store_card.pack(fill='x', pady=(0, 14))

        tk.Label(store_card, text='Database Storage & Engine Details', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        tk.Label(store_card, text='All records are stored entirely on your local machine with zero external cloud dependencies.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 14))

        s_body = tk.Frame(store_card, bg=self.theme['surface'])
        s_body.pack(fill='x', padx=20, pady=(0, 16))

        tk.Label(s_body, text='Database Location:', bg=self.theme['surface'], fg=self.theme['muted'],
                 font=('Segoe UI', 9, 'bold')).pack(anchor='w')
        path_box = tk.Frame(s_body, bg=self.theme['surface2'], highlightbackground=self.theme['border'], highlightthickness=1)
        path_box.pack(fill='x', pady=(4, 10))
        tk.Label(path_box, text=stats['path'], bg=self.theme['surface2'], fg=self.theme['text'],
                 font=('Consolas', 9), padx=10, pady=8).pack(side='left', fill='x', expand=True)

        action_store = tk.Frame(s_body, bg=self.theme['surface'])
        action_store.pack(fill='x')
        ttk.Button(action_store, text='📁 Open Data Directory in File Explorer', command=self.open_data_folder).pack(side='left')

        # System Maintenance & Optimization Card
        maint_card = self.card(parent)
        maint_card.pack(fill='x')

        tk.Label(maint_card, text='System Maintenance & Control Operations', bg=self.theme['surface'], fg=self.theme['text'],
                 font=('Segoe UI', self.font_scale['heading'], 'bold')).pack(anchor='w', padx=20, pady=(16, 2))
        tk.Label(maint_card, text='Run optimization tasks, create timestamped backups, and flush database transaction journals.',
                 bg=self.theme['surface'], fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', padx=20, pady=(0, 14))

        m_body = tk.Frame(maint_card, bg=self.theme['surface'])
        m_body.pack(fill='x', padx=20, pady=(0, 18))

        m_status = tk.Label(m_body, text='', bg=self.theme['surface'], fg=self.theme['success'], font=('Segoe UI', 9))

        def run_optimize():
            try:
                optimize_database()
                new_stats = get_database_stats()
                m_status.config(text=f'✓ Database optimized and vacuumed! Current size: {new_stats["size_kb"]:.1f} KB.', fg=self.theme['success'])
                messagebox.showinfo('Database Optimized', f'Database has been vacuumed and re-indexed.\n\nCurrent size: {new_stats["size_kb"]:.1f} KB', parent=self)
            except Exception as e:
                m_status.config(text=f'Optimization error: {e}', fg=self.theme['danger'])

        def run_checkpoint():
            try:
                checkpoint_wal()
                new_stats = get_database_stats()
                m_status.config(text=f'✓ WAL log merged into main database. Current size: {new_stats["size_kb"]:.1f} KB.', fg=self.theme['success'])
            except Exception as e:
                m_status.config(text=f'Checkpoint error: {e}', fg=self.theme['danger'])

        op_row = tk.Frame(m_body, bg=self.theme['surface'])
        op_row.pack(fill='x', pady=(0, 10))

        ttk.Button(op_row, text='💾 Create Instant Backup', style='Accent.TButton', command=self.do_backup).pack(side='left', padx=(0, 10))
        ttk.Button(op_row, text='⚡ Optimize & Vacuum Database', command=run_optimize).pack(side='left', padx=(0, 10))
        ttk.Button(op_row, text='↺ Checkpoint WAL Log', command=run_checkpoint).pack(side='left')

        m_status.pack(anchor='w')

    def _edit_category_dialog(self, cat, on_save):
        d = tk.Toplevel(self)
        d.title(f'Edit Category — {cat["key"]}')
        d.geometry('440x320')
        d.configure(bg=self.theme['bg'])
        d.transient(self)
        d.grab_set()

        tk.Frame(d, bg=self.theme['accent'], height=4).pack(fill='x')
        body = tk.Frame(d, bg=self.theme['bg'])
        body.pack(fill='both', expand=True, padx=28, pady=20)

        tk.Label(body, text=f'Edit Category: {cat["key"]}', bg=self.theme['bg'], fg=self.theme['text'],
                 font=('Segoe UI', 15, 'bold')).pack(anchor='w')
        tk.Label(body, text='Modify category label or Excel row scanning range.', bg=self.theme['bg'],
                 fg=self.theme['muted'], font=('Segoe UI', 9)).pack(anchor='w', pady=(2, 14))

        form = tk.Frame(body, bg=self.theme['bg'])
        form.pack(fill='x')
        lbl_var = tk.StringVar(value=cat['label'])
        sr_var  = tk.StringVar(value=str(cat['start_row']))
        er_var  = tk.StringVar(value=str(cat['end_row']))

        for r, (txt, var) in enumerate([('Label (Display Name):', lbl_var), ('Start Row:', sr_var), ('End Row:', er_var)]):
            tk.Label(form, text=txt, bg=self.theme['bg'], fg=self.theme['muted'],
                     font=('Segoe UI', 9, 'bold')).grid(row=r, column=0, sticky='w', pady=6)
            ttk.Entry(form, textvariable=var, width=22).grid(row=r, column=1, sticky='w', padx=(12, 0), pady=6)

        msg = tk.Label(body, text='', bg=self.theme['bg'], fg=self.theme['danger'], font=('Segoe UI', 9))
        msg.pack(anchor='w', pady=(10, 0))

        btns = tk.Frame(body, bg=self.theme['bg'])
        btns.pack(side='bottom', fill='x', pady=(14, 0))
        ttk.Button(btns, text='Cancel', command=d.destroy).pack(side='right')

        def save_edit():
            label = lbl_var.get().strip()
            if not label:
                msg.config(text='Label cannot be empty.')
                return
            try:
                sr = int(sr_var.get().strip() or 0)
                er = int(er_var.get().strip() or 0)
            except ValueError:
                msg.config(text='Row numbers must be integers.')
                return
            update_category(cat['key'], label=label, start_row=sr, end_row=er)
            on_save()
            d.destroy()

        ttk.Button(btns, text='Save Changes', style='Accent.TButton', command=save_edit).pack(side='right', padx=8)

if __name__ == '__main__':
    App().mainloop()
