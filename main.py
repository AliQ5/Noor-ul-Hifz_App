import sys
import socket
import threading
import time
import webbrowser
from pathlib import Path

import app as core
import server

def find_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]

def run_server(port):
    server.server.run(host='127.0.0.1', port=port, debug=False, use_reloader=False)

def main():
    # If user explicitly asks for legacy Tkinter UI
    if '--legacy' in sys.argv:
        from app import App
        App().mainloop()
        return

    # Initialize SQLite database
    core.init_db()

    # Find free port
    port = find_free_port()

    # Start Flask server in background thread
    t = threading.Thread(target=run_server, args=(port,), daemon=True)
    t.start()

    # Give server a moment to bind
    time.sleep(0.4)

    url = f'http://127.0.0.1:{port}'
    app_settings = core.get_app_settings()
    app_title = f"{app_settings.get('app_name', 'Noor-ul-Hifz')} V4.3 — {app_settings.get('app_subtitle', 'نور الحفظ')}"

    # Try launching PyWebView native window
    try:
        import webview
        # CRITICAL: Allow downloads so WebView2 prompts native Windows SaveFileDialog
        webview.settings['ALLOW_DOWNLOADS'] = True
        webview.settings['ALLOW_FILE_URLS'] = True

        # Create native desktop window running the React app
        window = webview.create_window(
            title=app_title,
            url=url,
            width=1280,
            height=820,
            min_size=(1024, 680)
        )
        webview.start()
    except Exception as e:
        print(f"Native desktop window unavailable ({e}). Opening in default browser...")
        webbrowser.open(url)
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            pass

if __name__ == '__main__':
    main()
