import os
import sys
import json
import shutil
import tempfile
import sqlite3
from pathlib import Path
from datetime import datetime, date

import werkzeug
if not hasattr(werkzeug, '__version__'):
    werkzeug.__version__ = '3.1.0'

from flask import Flask, request, jsonify, send_from_directory, send_file

import app as core

def get_base_dir():
    if getattr(sys, 'frozen', False):
        return Path(getattr(sys, '_MEIPASS', Path(__file__).resolve().parent))
    return Path(__file__).resolve().parent

BASE_DIR = get_base_dir()
FRONTEND_DIST = BASE_DIR / 'frontend' / 'dist'
DATA_DIR = core.app_data_dir()
BRANDING_DIR = DATA_DIR / 'branding'
BRANDING_DIR.mkdir(parents=True, exist_ok=True)

server = Flask(__name__, static_folder=str(FRONTEND_DIST), static_url_path='')

def rows_to_dicts(rows):
    if not rows:
        return []
    return [dict(r) for r in rows]

# Ensure CORS support in case frontend is run from Vite dev server (port 5173)
@server.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, PUT, DELETE, OPTIONS'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    return response

# Serve React static assets or index.html
@server.route('/', defaults={'path': ''})
@server.route('/<path:path>')
def serve_react(path):
    if path != '' and (FRONTEND_DIST / path).exists():
        return send_from_directory(str(FRONTEND_DIST), path)
    if (FRONTEND_DIST / 'index.html').exists():
        return send_from_directory(str(FRONTEND_DIST), 'index.html')
    return jsonify({
        'status': 'ok',
        'message': 'Noor-ul-Hifz Backend API is running. Build frontend with: npm run build in frontend/',
        'version': '4.3'
    })

# ── API: App Settings & Brand ──────────────────────────────────────────────
@server.route('/api/settings', methods=['GET', 'POST', 'OPTIONS'])
def handle_settings():
    if request.method == 'OPTIONS':
        return ('', 204)
    if request.method == 'POST':
        data = request.json or {}
        for k, v in data.items():
            core.save_app_setting(k, str(v))
        return jsonify({'status': 'ok', 'settings': core.get_app_settings()})
    
    st = core.get_app_settings()
    stats = core.get_database_stats()
    return jsonify({
        'settings': st,
        'stats': stats,
        'data_dir': str(DATA_DIR),
        'db_path': str(core.DB_PATH)
    })

@server.route('/api/settings/logo', methods=['POST', 'OPTIONS'])
def upload_logo():
    if request.method == 'OPTIONS':
        return ('', 204)
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400
    f = request.files['file']
    ext = Path(f.filename).suffix.lower()
    if ext not in ('.png', '.jpg', '.jpeg', '.ico', '.svg', '.webp'):
        return jsonify({'error': 'Invalid image format'}), 400
    
    dest = BRANDING_DIR / f'custom_logo{ext}'
    f.save(dest)
    core.save_app_setting('app_icon_type', 'custom_image')
    core.save_app_setting('app_icon_image_path', str(dest))
    return jsonify({'status': 'ok', 'path': str(dest)})

@server.route('/api/settings/open-data-folder', methods=['POST', 'OPTIONS'])
def open_data_folder():
    if request.method == 'OPTIONS':
        return ('', 204)
    try:
        if sys.platform == 'win32':
            os.startfile(DATA_DIR)
        return jsonify({'status': 'ok'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@server.route('/api/settings/backup', methods=['POST', 'OPTIONS'])
def trigger_backup():
    if request.method == 'OPTIONS':
        return ('', 204)
    try:
        b_path = core.backup_database()
        return jsonify({'status': 'ok', 'backup_path': str(b_path)})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@server.route('/api/settings/optimize', methods=['POST', 'OPTIONS'])
def trigger_optimize():
    if request.method == 'OPTIONS':
        return ('', 204)
    try:
        core.optimize_database()
        core.checkpoint_wal()
        return jsonify({'status': 'ok', 'stats': core.get_database_stats()})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ── API: Categories ────────────────────────────────────────────────────────
@server.route('/api/categories', methods=['GET', 'POST', 'OPTIONS'])
def handle_categories():
    if request.method == 'OPTIONS':
        return ('', 204)
    if request.method == 'POST':
        data = request.json or {}
        k = data.get('key', '').strip().lower()
        lbl = data.get('label', '').strip()
        sr = int(data.get('start_row', 0) or 0)
        er = int(data.get('end_row', 0) or 0)
        if not k or not lbl:
            return jsonify({'error': 'Key and Label required'}), 400
        try:
            core.add_category(k, lbl, sr, er)
            return jsonify({'status': 'ok', 'categories': rows_to_dicts(core.get_categories(active_only=False))})
        except Exception as e:
            return jsonify({'error': str(e)}), 400

    cats = core.get_categories(active_only=False)
    return jsonify({'categories': rows_to_dicts(cats)})

@server.route('/api/categories/<key>', methods=['PUT', 'DELETE', 'OPTIONS'])
def modify_category(key):
    if request.method == 'OPTIONS':
        return ('', 204)
    if request.method == 'DELETE':
        core.deactivate_category(key)
        return jsonify({'status': 'ok', 'categories': rows_to_dicts(core.get_categories(active_only=False))})
    
    data = request.json or {}
    kwargs = {}
    if 'label' in data and data['label'] is not None:
        kwargs['label'] = data['label']
    if 'start_row' in data and data['start_row'] is not None:
        kwargs['start_row'] = data['start_row']
    if 'end_row' in data and data['end_row'] is not None:
        kwargs['end_row'] = data['end_row']
    if 'active' in data and data['active'] is not None:
        kwargs['active'] = data['active']
    core.update_category(key, **kwargs)
    return jsonify({'status': 'ok', 'categories': rows_to_dicts(core.get_categories(active_only=False))})

# ── API: Batches ───────────────────────────────────────────────────────────
@server.route('/api/batches', methods=['GET', 'POST', 'OPTIONS'])
def handle_batches():
    if request.method == 'OPTIONS':
        return ('', 204)
    if request.method == 'POST':
        data = request.json or {}
        name = data.get('name', '').strip()
        desc = data.get('description', '').strip()
        if not name:
            return jsonify({'error': 'Batch name is required'}), 400
        try:
            core.add_batch(name, desc)
            return jsonify({'status': 'ok', 'batches': rows_to_dicts(core.get_batches())})
        except Exception as e:
            return jsonify({'error': str(e)}), 400

    b_list = core.get_batches()
    return jsonify({'batches': rows_to_dicts(b_list)})

@server.route('/api/batches/<name>', methods=['PUT', 'DELETE', 'OPTIONS'])
def update_or_delete_batch(name):
    if request.method == 'OPTIONS':
        return ('', 204)
    if request.method == 'DELETE':
        core.delete_batch(name)
        return jsonify({'status': 'ok', 'batches': rows_to_dicts(core.get_batches())})
    
    data = request.json or {}
    new_name = data.get('name', '').strip() or name
    desc = data.get('description', '')
    core.update_batch(name, new_name, desc)
    return jsonify({'status': 'ok', 'batches': rows_to_dicts(core.get_batches())})

@server.route('/api/batches/<name>/students', methods=['GET', 'OPTIONS'])
def get_batch_students(name):
    if request.method == 'OPTIONS':
        return ('', 204)
    sq = request.args.get('q', '').strip()
    f_mode = request.args.get('filter_mode', 'all')
    d_val = request.args.get('date', None)
    s_date = request.args.get('start_date', None)
    e_date = request.args.get('end_date', None)
    week = request.args.get('week', None)
    month = request.args.get('month', None)
    year = request.args.get('year', None)
    cat_filter = request.args.get('category', '')

    stus = core.get_students_for_batch(
        batch_filter=name,
        search_query=sq,
        filter_mode=f_mode,
        date_val=d_val,
        start_date=s_date,
        end_date=e_date,
        week=week,
        month=month,
        year=year,
        category_filter=cat_filter
    )
    _, _, tf_label = core._resolve_timeframe_sql(
        filter_mode=f_mode or 'all',
        date_val=d_val, start_date=s_date, end_date=e_date,
        week=week, month=month, year=year
    )
    cats = core.get_categories(active_only=True)
    return jsonify({
        'students': rows_to_dicts(stus),
        'batch': name,
        'timeframe_label': tf_label,
        'categories': [{'key': c['key'], 'label': c['label']} for c in cats]
    })

@server.route('/api/batches/<name>/reorder', methods=['POST', 'OPTIONS'])
def reorder_batch_students(name):
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.json or {}
    student_ids = data.get('student_ids', [])
    if not isinstance(student_ids, list) or not student_ids:
        return jsonify({'error': 'student_ids list is required'}), 400
    core.reorder_batch_students(name, student_ids)
    stus = core.get_students_for_batch(batch_filter=name)
    return jsonify({'status': 'ok', 'students': rows_to_dicts(stus)})

@server.route('/api/batches/<name>/reset-order', methods=['POST', 'OPTIONS'])
def reset_batch_students_order(name):
    if request.method == 'OPTIONS':
        return ('', 204)
    core.reset_batch_order(name)
    stus = core.get_students_for_batch(batch_filter=name)
    return jsonify({'status': 'ok', 'students': rows_to_dicts(stus)})

@server.route('/api/batches/<name>/excel-matrix', methods=['GET', 'OPTIONS'])
def get_batch_excel_matrix_api(name):
    if request.method == 'OPTIONS':
        return ('', 204)
    f_mode = request.args.get('filter_mode', 'today')
    d_val = request.args.get('date', None)
    s_date = request.args.get('start_date', None)
    e_date = request.args.get('end_date', None)
    week = request.args.get('week', None)
    month = request.args.get('month', None)
    year = request.args.get('year', None)

    res = core.get_batch_excel_matrix(
        batch_name=name,
        filter_mode=f_mode,
        date_val=d_val,
        start_date=s_date,
        end_date=e_date,
        week=week,
        month=month,
        year=year
    )
    return jsonify(res)

@server.route('/api/batches/<name>/export', methods=['GET', 'POST', 'OPTIONS'])
def export_batch_roster(name):
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.args if request.method == 'GET' else (request.json or {})
    f_mode = data.get('filter_mode', 'all')
    d_val = data.get('date', None)
    s_date = data.get('start_date', None)
    e_date = data.get('end_date', None)
    week = data.get('week', None)
    month = data.get('month', None)
    year = data.get('year', None)
    cat_filter = data.get('category', '')

    tmp_file = tempfile.NamedTemporaryFile(suffix='.xlsx', delete=False)
    tmp_path = tmp_file.name
    tmp_file.close()
    core.export_batch_report(
        name, tmp_path,
        filter_mode=f_mode, date_val=d_val, start_date=s_date, end_date=e_date,
        week=week, month=month, year=year, category_filter=cat_filter
    )
    clean_name = name.lower().replace(' ', '_')
    return send_file(tmp_path, as_attachment=True, download_name=f'batch_{clean_name}_roster.xlsx')

@server.route('/api/batches/assign', methods=['POST', 'OPTIONS'])
def assign_batch():
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.json or {}
    sids = data.get('student_ids', [])
    b_name = data.get('batch_name', '').strip()
    if not sids or not b_name:
        return jsonify({'error': 'student_ids and batch_name required'}), 400
    core.bulk_assign_students_batch(sids, b_name)
    return jsonify({'status': 'ok'})

@server.route('/api/batches/unassign', methods=['POST', 'OPTIONS'])
def unassign_batch():
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.json or {}
    sids = data.get('student_ids', [])
    if not sids:
        return jsonify({'error': 'student_ids required'}), 400
    core.bulk_assign_students_batch(sids, '')
    return jsonify({'status': 'ok'})

# ── API: Batch Comparative Analytics (V4.3) ────────────────────────────────
@server.route('/api/batches/analytics', methods=['GET', 'OPTIONS'])
def get_batch_analytics():
    if request.method == 'OPTIONS':
        return ('', 204)
    tf = request.args.get('timeframe', 'month')
    custom_val = request.args.get('custom', None)
    d_val = request.args.get('date', None)
    s_date = request.args.get('start_date', None)
    e_date = request.args.get('end_date', None)
    week = request.args.get('week', None)
    month = request.args.get('month', None)
    year = request.args.get('year', None)
    
    stats = core.get_batch_comparison_data(
        timeframe=tf, custom_val=custom_val,
        date_val=d_val, start_date=s_date, end_date=e_date,
        week=week, month=month, year=year
    )
    _, _, tf_label = core._resolve_timeframe_sql(
        filter_mode=('today' if tf == 'day' else tf),
        date_val=d_val or custom_val, start_date=s_date, end_date=e_date,
        week=week, month=month or custom_val, year=year or custom_val
    )
    cat_labels = core.get_category_labels(active_only=True)
    
    # Calculate top summary totals
    total_enrolled = sum(s.get('enrolled_students', 0) for s in stats)
    total_logs = sum(s.get('total_logs', 0) for s in stats)
    avg_score = round(sum(s.get('score', 0) for s in stats) / max(1, len(stats)), 1) if stats else 0
    top_batch = stats[0]['batch_name'] if stats else 'N/A'

    return jsonify({
        'timeframe': tf,
        'timeframe_label': tf_label,
        'stats': stats,
        'cat_labels': cat_labels,
        'cat_keys': list(cat_labels.keys()),
        'summary': {
            'total_batches': len(stats),
            'total_enrolled': total_enrolled,
            'total_logs': total_logs,
            'avg_score': avg_score,
            'top_batch': top_batch
        }
    })

@server.route('/api/batches/analytics/export', methods=['GET', 'POST', 'OPTIONS'])
def export_batch_analytics():
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.args if request.method == 'GET' else (request.json or {})
    tf = data.get('timeframe', 'month')
    custom_val = data.get('custom', None)
    d_val = data.get('date', None)
    s_date = data.get('start_date', None)
    e_date = data.get('end_date', None)
    week = data.get('week', None)
    month = data.get('month', None)
    year = data.get('year', None)

    stats = core.get_batch_comparison_data(
        timeframe=tf, custom_val=custom_val,
        date_val=d_val, start_date=s_date, end_date=e_date,
        week=week, month=month, year=year
    )
    cat_labels = core.get_category_labels(active_only=True)
    cat_keys = list(cat_labels.keys())
    
    _, _, tf_lbl = core._resolve_timeframe_sql(
        filter_mode=('today' if tf == 'day' else tf),
        date_val=d_val or custom_val, start_date=s_date, end_date=e_date,
        week=week, month=month or custom_val, year=year or custom_val
    )
    
    tmp_file = tempfile.NamedTemporaryFile(suffix='.xlsx', delete=False)
    tmp_path = tmp_file.name
    tmp_file.close()
    
    core.export_batch_comparison_report(tmp_path, tf_lbl, stats, cat_keys, cat_labels)
    return send_file(tmp_path, as_attachment=True, download_name=f'batch_comparative_analytics_{tf}.xlsx')

# ── API: Dashboard ─────────────────────────────────────────────────────────
@server.route('/api/dashboard', methods=['GET', 'OPTIONS'])
def get_dashboard_data():
    if request.method == 'OPTIONS':
        return ('', 204)
    db_stats = core.get_database_stats()
    batches = core.get_batches()
    cat_labels = core.get_category_labels(active_only=True)
    cat_keys = list(cat_labels.keys())

    # Today's records
    today_str = date.today().isoformat()
    today_recs = core.get_records_for_date(today_str)
    
    # Recent activity
    recent_rows, _ = core.recent_days(limit=7)

    return jsonify({
        'stats': db_stats,
        'batches_count': len(batches),
        'active_categories': [{'key': k, 'label': cat_labels[k]} for k in cat_keys],
        'today': {
            'date': today_str,
            'logs_count': today_recs if isinstance(today_recs, int) else len(today_recs),
        },
        'recent_days': rows_to_dicts(recent_rows)
    })

# ── API: Students & Reports ────────────────────────────────────────────────
@server.route('/api/students', methods=['GET', 'OPTIONS'])
def get_students_directory():
    if request.method == 'OPTIONS':
        return ('', 204)
    b_filter = request.args.get('batch', 'all')
    search_q = request.args.get('q', '').strip()
    
    students = core.get_students_for_batch(batch_filter=b_filter, search_query=search_q)
    cat_keys = core.get_category_keys(active_only=True)
    cat_labels = core.get_category_labels(active_only=True)

    result = []
    for s in students:
        s_dict = dict(s)
        entry = {
            'student_id': s_dict['student_id'],
            'student_name': s_dict['student_name'],
            'batch_name': s_dict.get('batch_name') or 'Unassigned',
            'age': s_dict.get('age') or '',
            'sort_order': s_dict.get('sort_order') or 0,
            'categories': {k: s_dict.get(k, 0) for k in cat_keys}
        }
        result.append(entry)

    return jsonify({
        'students': result,
        'cat_labels': cat_labels,
        'cat_keys': cat_keys
    })

def _resolve_temp_token(token):
    clean_token = os.path.basename(token or '')
    if not clean_token:
        return None
    tmp_path = Path(tempfile.gettempdir()) / clean_token
    if tmp_path.exists():
        return tmp_path
    alt_path = Path(os.environ.get('TEMP', tempfile.gettempdir())) / clean_token
    if alt_path.exists():
        return alt_path
    return None

@server.route('/api/students/bulk-import/inspect', methods=['POST', 'OPTIONS'])
def inspect_bulk_students_import():
    if request.method == 'OPTIONS':
        return ('', 204)

    sheet_name = None
    header_row = None

    if 'file' in request.files:
        f = request.files['file']
        orig_name = (f.filename or '').lower()
        suffix = '.xlsm' if orig_name.endswith('.xlsm') else '.xlsx'
        tmp_file = tempfile.NamedTemporaryFile(suffix=suffix, delete=False)
        tmp_path = Path(tmp_file.name)
        tmp_file.close()
        f.save(str(tmp_path))
        sheet_name = request.form.get('sheet_name') or None
        hr_raw = request.form.get('header_row')
        header_row = int(hr_raw) if hr_raw and str(hr_raw).isdigit() else None
    else:
        data = request.json or {}
        token = data.get('temp_file_token', '')
        tmp_path = _resolve_temp_token(token)
        if not tmp_path:
            return jsonify({'error': 'Upload session expired or file missing. Please re-upload.'}), 400
        sheet_name = data.get('sheet_name') or None
        hr_raw = data.get('header_row')
        header_row = int(hr_raw) if hr_raw and str(hr_raw).isdigit() else None

    try:
        info = core.inspect_student_excel(str(tmp_path), sheet_name=sheet_name, header_row=header_row)
        return jsonify({
            'status': 'ok',
            'temp_file_token': tmp_path.name,
            **info
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@server.route('/api/students/bulk-import/commit', methods=['POST', 'OPTIONS'])
def commit_bulk_students_import():
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.json or {}
    tmp_path = _resolve_temp_token(data.get('temp_file_token', ''))
    if not tmp_path:
        return jsonify({'error': 'Import session expired or temporary file not found. Please re-upload.'}), 400

    mapping = data.get('mapping', {})
    sheet_name = data.get('sheet_name') or None
    header_row = int(data.get('header_row') or 1)
    has_headers = bool(data.get('has_headers', True))
    default_batch = data.get('default_batch', '')

    try:
        res = core.bulk_import_students(
            str(tmp_path),
            mapping=mapping,
            sheet_name=sheet_name,
            header_row=header_row,
            has_headers=has_headers,
            default_batch=default_batch
        )
        try:
            os.remove(tmp_path)
        except Exception:
            pass
        return jsonify({'status': 'ok', **res})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@server.route('/api/students/export-all', methods=['GET', 'POST', 'OPTIONS'])
def export_all_students():
    if request.method == 'OPTIONS':
        return ('', 204)
    b_filter = request.args.get('batch', 'all')
    search_q = request.args.get('q', '').strip()
    rows = core.get_students_for_batch(batch_filter=b_filter, search_query=search_q)
    cat_keys = core.get_category_keys()
    cat_labels = core.get_category_labels()
    
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
    wb = Workbook()
    ws = wb.active
    ws.title = 'All Students'
    header_font = Font(name='Segoe UI', size=11, bold=True, color='FFFFFF')
    header_fill = PatternFill(start_color='2563EB', end_color='2563EB', fill_type='solid')
    app_st = core.get_app_settings()
    app_name = app_st.get('app_name', 'Noor-ul-Hifz')
    
    ws.append([f'{app_name} V4.3 — All Students Directory ({b_filter})'])
    ws.append(['Exported On:', datetime.now().strftime('%Y-%m-%d %H:%M'), 'Batch Filter:', b_filter, 'Total Students:', len(rows)])
    ws.append([])
    headers = ['ID', 'Student Name', 'Batch / Class', 'Age'] + [cat_labels[k] for k in cat_keys]
    ws.append(headers)
    for cell in ws[4]:
        cell.font = header_font
        cell.fill = header_fill
    for r in rows:
        rd = dict(r)
        ws.append([rd['student_id'], rd['student_name'], rd.get('batch_name') or 'Unassigned', rd.get('age') or ''] + [rd.get(k, 0) for k in cat_keys])
    
    tmp_file = tempfile.NamedTemporaryFile(suffix='.xlsx', delete=False)
    tmp_path = tmp_file.name
    tmp_file.close()
    wb.save(tmp_path)
    return send_file(tmp_path, as_attachment=True, download_name=f'all_students_{b_filter}_totals.xlsx')

@server.route('/api/students/<sid>/report', methods=['GET', 'OPTIONS'])
def get_student_report(sid):
    if request.method == 'OPTIONS':
        return ('', 204)
    f_mode = request.args.get('filter_mode', 'all')
    params = {}
    for p in ['date', 'day_of_week', 'week', 'month', 'year', 'start_date', 'end_date']:
        if p in request.args:
            params[p] = request.args[p]

    s_info = core.get_student_batch_info(sid)
    if not s_info:
        return jsonify({'error': 'Student not found'}), 404

    rows = core.query_student_records(sid, filter_mode=f_mode, **params)
    rows_dicts = rows_to_dicts(rows)
    
    cat_keys = core.get_category_keys(active_only=True)
    cat_labels = core.get_category_labels(active_only=True)

    # Calculate category totals for this student
    cat_totals = {}
    for k in cat_keys:
        cat_totals[k] = sum(r.get(k, 0) for r in rows_dicts)

    total_logs = len(rows_dicts)
    score_val, grade_lbl, badge_col = core.compute_performance_score(total_logs, cat_totals, cat_keys)
    score_dict = {
        'score': score_val,
        'grade': grade_lbl,
        'badge_color': badge_col
    }

    # Category rates
    cat_rates = {}
    for k in cat_keys:
        misses = cat_totals.get(k, 0)
        rate = round(max(0.0, (1.0 - misses / max(1, total_logs)) * 100), 1)
        cat_rates[k] = {
            'label': cat_labels.get(k, k),
            'count': misses,
            'rate': rate
        }

    # Recent streak (up to 20 days)
    streak = rows_dicts[:20]

    return jsonify({
        'student': {
            'student_id': sid,
            'student_name': s_info['student_name'],
            'batch_name': s_info['batch_name'] or 'Unassigned'
        },
        'total_logs': total_logs,
        'score': score_dict,
        'category_rates': cat_rates,
        'streak': streak,
        'records': rows_dicts
    })

@server.route('/api/students/<sid>/export', methods=['GET', 'POST', 'OPTIONS'])
def export_student(sid):
    if request.method == 'OPTIONS':
        return ('', 204)
    s_info = core.get_student_batch_info(sid)
    if not s_info:
        return jsonify({'error': 'Student not found'}), 404

    if request.method == 'GET':
        f_mode = request.args.get('filter_mode', 'all')
        params = {k: v for k, v in request.args.items() if k != 'filter_mode'}
    else:
        data = request.json or {}
        f_mode = data.get('filter_mode', 'all')
        params = data.get('params', {})

    rows = core.query_student_records(sid, filter_mode=f_mode, **params)
    
    tmp_file = tempfile.NamedTemporaryFile(suffix='.xlsx', delete=False)
    tmp_path = tmp_file.name
    tmp_file.close()

    core.export_student_report(
        sid, s_info['student_name'], tmp_path, rows,
        filter_desc=f_mode, batch_name=s_info['batch_name'] or ''
    )
    return send_file(tmp_path, as_attachment=True, download_name=f'student_{sid}_report.xlsx')

@server.route('/api/students/<sid>/export-pdf', methods=['GET', 'POST', 'OPTIONS'])
def export_student_pdf(sid):
    if request.method == 'OPTIONS':
        return ('', 204)
    s_info = core.get_student_batch_info(sid)
    if not s_info:
        return jsonify({'error': 'Student not found'}), 404

    if request.method == 'GET':
        f_mode = request.args.get('filter_mode', 'all')
        params = {k: v for k, v in request.args.items() if k != 'filter_mode'}
    else:
        data = request.json or {}
        f_mode = data.get('filter_mode', 'all')
        params = data.get('params', {})

    rows = core.query_student_records(sid, filter_mode=f_mode, **params)

    tmp_file = tempfile.NamedTemporaryFile(suffix='.pdf', delete=False)
    tmp_path = tmp_file.name
    tmp_file.close()

    core.export_student_report_pdf(
        sid, s_info['student_name'], tmp_path, rows,
        filter_desc=f_mode, batch_name=s_info['batch_name'] or ''
    )
    return send_file(tmp_path, as_attachment=True, download_name=f'student_{sid}_report.pdf', mimetype='application/pdf')

# ── API: Multi-Student Category Collection (V4.3) ────────────────────────
@server.route('/api/reports/category-students', methods=['GET', 'OPTIONS'])
def get_category_students_api():
    if request.method == 'OPTIONS':
        return ('', 204)
    cat = request.args.get('category', 'absent')
    f_mode = request.args.get('filter_mode', 'today')
    d_val = request.args.get('date', None)
    s_date = request.args.get('start_date', None)
    e_date = request.args.get('end_date', None)
    week = request.args.get('week', None)
    month = request.args.get('month', None)
    year = request.args.get('year', None)
    b_filter = request.args.get('batch', 'all')

    data = core.get_category_students(
        category_key=cat,
        filter_mode=f_mode,
        date_val=d_val,
        start_date=s_date,
        end_date=e_date,
        week=week,
        month=month,
        year=year,
        batch_filter=b_filter
    )
    return jsonify(data)

@server.route('/api/reports/category-students/export-excel', methods=['GET', 'POST', 'OPTIONS'])
def export_category_excel():
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.args if request.method == 'GET' else (request.json or {})
    cat = data.get('category', 'absent')
    f_mode = data.get('filter_mode', 'today')
    d_val = data.get('date', None)
    s_date = data.get('start_date', None)
    e_date = data.get('end_date', None)
    week = data.get('week', None)
    month = data.get('month', None)
    year = data.get('year', None)
    b_filter = data.get('batch', 'all')

    res = core.get_category_students(
        category_key=cat,
        filter_mode=f_mode,
        date_val=d_val,
        start_date=s_date,
        end_date=e_date,
        week=week,
        month=month,
        year=year,
        batch_filter=b_filter
    )

    tmp_file = tempfile.NamedTemporaryFile(suffix='.xlsx', delete=False)
    tmp_path = tmp_file.name
    tmp_file.close()

    core.export_category_students_report(
        tmp_path,
        cat,
        res['category_label'],
        res['timeframe_label'],
        res['students'],
        batch_filter=b_filter
    )
    clean_cat = cat.lower().replace(' ', '_')
    return send_file(tmp_path, as_attachment=True, download_name=f'{clean_cat}_students_report.xlsx')

@server.route('/api/reports/category-students/export-pdf', methods=['GET', 'POST', 'OPTIONS'])
def export_category_pdf():
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.args if request.method == 'GET' else (request.json or {})
    cat = data.get('category', 'absent')
    f_mode = data.get('filter_mode', 'today')
    d_val = data.get('date', None)
    s_date = data.get('start_date', None)
    e_date = data.get('end_date', None)
    week = data.get('week', None)
    month = data.get('month', None)
    year = data.get('year', None)
    b_filter = data.get('batch', 'all')

    res = core.get_category_students(
        category_key=cat,
        filter_mode=f_mode,
        date_val=d_val,
        start_date=s_date,
        end_date=e_date,
        week=week,
        month=month,
        year=year,
        batch_filter=b_filter
    )

    tmp_file = tempfile.NamedTemporaryFile(suffix='.pdf', delete=False)
    tmp_path = tmp_file.name
    tmp_file.close()

    core.export_category_students_pdf(
        tmp_path,
        cat,
        res['category_label'],
        res['timeframe_label'],
        res['students'],
        batch_filter=b_filter
    )
    clean_cat = cat.lower().replace(' ', '_')
    return send_file(tmp_path, as_attachment=True, download_name=f'{clean_cat}_students_report.pdf', mimetype='application/pdf')

@server.route('/api/students/<sid>', methods=['DELETE', 'OPTIONS'])
def delete_student(sid):
    if request.method == 'OPTIONS':
        return ('', 204)
    core.delete_student_full(sid)
    return jsonify({'status': 'ok'})

@server.route('/api/students/<sid>/records/<log_date>', methods=['DELETE', 'OPTIONS'])
def delete_record(sid, log_date):
    if request.method == 'OPTIONS':
        return ('', 204)
    core.delete_single_log(sid, log_date)
    return jsonify({'status': 'ok'})

# ── API: Daily Entry & Manual Logging ──────────────────────────────────────
@server.route('/api/logs/manual', methods=['POST', 'OPTIONS'])
def manual_entry():
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.json or {}
    sid = data.get('student_id', '').strip()
    name = data.get('student_name', '').strip()
    log_date = data.get('log_date', date.today().isoformat()).strip()
    batch_name = data.get('batch_name', '').strip()
    cat_vals = data.get('categories', {})

    if not sid or not name:
        return jsonify({'error': 'Student ID and Name required'}), 400

    rec = {
        'student_id': sid,
        'student_name': name,
        **{k: int(v) for k, v in cat_vals.items()}
    }

    core.save_records(log_date, [rec])
    if batch_name:
        core.assign_student_batch(sid, batch_name)

    return jsonify({'status': 'ok'})

# ── API: Excel Import ──────────────────────────────────────────────────────
@server.route('/api/import/preview', methods=['POST', 'OPTIONS'])
def preview_excel_import():
    if request.method == 'OPTIONS':
        return ('', 204)
    if 'file' not in request.files:
        return jsonify({'error': 'No file uploaded'}), 400
    f = request.files['file']
    orig_name = (f.filename or '').lower()
    suffix = '.xlsm' if orig_name.endswith('.xlsm') else '.xlsx'
    
    tmp_file = tempfile.NamedTemporaryFile(suffix=suffix, delete=False)
    tmp_path = tmp_file.name
    tmp_file.close()
    f.save(tmp_path)

    try:
        log_date, recs, _ = core.read_report(tmp_path)
        cat_labels = core.get_category_labels(active_only=True)
        cat_keys = list(cat_labels.keys())

        # Calculate summary counts
        counts = {k: sum(r.get(k, 0) for r in recs) for k in cat_keys}

        return jsonify({
            'status': 'ok',
            'log_date': log_date.isoformat() if hasattr(log_date, 'isoformat') else str(log_date),
            'records_count': len(recs),
            'counts': counts,
            'cat_labels': cat_labels,
            'preview_records': recs[:15],
            'temp_file_token': os.path.basename(tmp_path)
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@server.route('/api/import/commit', methods=['POST', 'OPTIONS'])
def commit_excel_import():
    if request.method == 'OPTIONS':
        return ('', 204)
    data = request.json or {}
    token = data.get('temp_file_token', '')
    override_date = data.get('override_date', '')

    tmp_path = _resolve_temp_token(token)
    if not tmp_path:
        return jsonify({'error': 'Import session expired or temporary file not found. Please re-upload.'}), 400

    try:
        log_date, recs, _ = core.read_report(str(tmp_path))
        if not recs:
            return jsonify({'error': 'No student records were found in the uploaded file to import.'}), 400
        target_date = override_date if override_date else (log_date.isoformat() if hasattr(log_date, 'isoformat') else str(log_date))
        core.save_records(target_date, recs)
        try:
            os.remove(tmp_path)
        except Exception:
            pass
        return jsonify({'status': 'ok', 'saved_count': len(recs), 'date': target_date})
    except Exception as e:
        return jsonify({'error': str(e)}), 400

if __name__ == '__main__':
    core.init_db()
    server.run(host='127.0.0.1', port=5000, debug=False)
