@echo off
setlocal
cd /d "%~dp0"
echo =======================================================
echo   Noor-ul-Hifz V4.3 (React UI) - Windows Release Builder
echo =======================================================
echo.

echo [1/3] Building React Frontend (Vite + Tailwind CSS)...
cd frontend
call npm run build
if errorlevel 1 (
  echo React build failed.
  pause
  exit /b 1
)
cd ..

echo.
echo [2/3] Installing Python Dependencies...
python -m pip install --upgrade pyinstaller openpyxl pillow flask pywebview reportlab

echo.
echo [3/3] Compiling Single-File Windows Executable...
python -m PyInstaller --noconfirm --clean --windowed --onefile --name "Noor-ul-Hifz" --icon "icon.ico" --add-data "frontend/dist;frontend/dist" main.py
if errorlevel 1 (
  echo.
  echo BUILD FAILED.
  pause
  exit /b 1
)

echo.
echo =======================================================
echo BUILD COMPLETE: dist\Noor-ul-Hifz.exe
echo =======================================================
pause
