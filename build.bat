@echo off
REM Markdown Reader - Build a standalone Windows .exe
REM Produces dist\MarkdownReader\MarkdownReader.exe which can be copied
REM anywhere, zipped, or shortcut-pinned. No Python needed to run it
REM once built.
REM
REM This script always talks to its OWN virtual environment's python.exe
REM directly (never relies on PATH or "activate.bat"), and checks that
REM every step actually worked before claiming success.

setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================================
echo  Markdown Reader - Build standalone .exe
echo ============================================================
echo.

REM --- 1. Make sure a real Python is available -------------------------
where python >nul 2>nul
if errorlevel 1 (
    echo ERROR: Python was not found on PATH.
    echo Install Python 3.10+ from https://www.python.org/downloads/
    echo and check "Add python.exe to PATH" during install, then restart
    echo this computer and try again.
    pause
    exit /b 1
)

REM --- 2. Create (or repair) the virtual environment --------------------
if exist "venv\Scripts\python.exe" (
    echo [1/4] Using existing virtual environment.
) else (
    if exist "venv\" (
        echo [1/4] Found an incomplete "venv" folder - removing it...
        rmdir /s /q "venv" 2>nul
        if exist "venv\" (
            echo.
            echo ERROR: Could not remove the old "venv" folder ^(it may be
            echo in use^). Close any running MarkdownReader.exe or Python
            echo windows, delete the "venv" folder manually, then re-run
            echo this script.
            pause
            exit /b 1
        )
    )
    echo [1/4] Creating virtual environment...
    python -m venv venv
    if not exist "venv\Scripts\python.exe" (
        echo.
        echo ERROR: Failed to create the virtual environment.
        echo A common cause: "python" on your PATH is the Microsoft Store
        echo app-alias stub instead of a real install. Install Python from
        echo https://www.python.org/downloads/, then in Windows Settings
        echo search "App execution aliases" and turn OFF the python.exe
        echo alias, then re-run this script.
        pause
        exit /b 1
    )
)

set "PY=venv\Scripts\python.exe"

REM --- 3. Install dependencies into the venv only (never global) -------
echo [2/4] Installing build dependencies ^(this can take a few minutes^)...
"%PY%" -m pip install --upgrade pip --quiet
if errorlevel 1 (
    echo.
    echo ERROR: Failed to upgrade pip inside the virtual environment.
    echo See the message above for details, then try again.
    pause
    exit /b 1
)

"%PY%" -m pip install -r requirements.txt --quiet
if errorlevel 1 (
    echo.
    echo ERROR: Failed to install one or more dependencies. Common causes:
    echo   - No internet connection
    echo   - Antivirus blocking pip or locking a package file
    echo   - A previous MarkdownReader.exe / python.exe still running
    echo     ^(close it and retry^)
    echo See the pip output above for the exact package that failed.
    pause
    exit /b 1
)

REM --- 4. Clean previous build ------------------------------------------
echo [3/4] Cleaning previous build...
if exist "build" rmdir /s /q "build"
if exist "dist" rmdir /s /q "dist"

REM --- 5. Build -----------------------------------------------------------
echo [4/4] Building MarkdownReader.exe with PyInstaller...
REM --collect-all pythonnet/clr_loader bundles the .NET bridge that
REM pywebview's Windows file-open dialog needs; without it the dialog can
REM fail silently in the built .exe (it works fine when run from source).
"%PY%" -m PyInstaller --noconfirm --windowed --name "MarkdownReader" ^
    --add-data "assets;assets" ^
    --collect-all webview ^
    --collect-all pythonnet ^
    --collect-all clr_loader ^
    --hidden-import clr ^
    app.py

if not exist "dist\MarkdownReader\MarkdownReader.exe" (
    echo.
    echo ============================================================
    echo  BUILD FAILED - MarkdownReader.exe was not created.
    echo  Scroll up to see the actual PyInstaller error above.
    echo ============================================================
    pause
    exit /b 1
)

echo.
echo ============================================================
copy /y "LICENSE" "dist\MarkdownReader\LICENSE" >nul
if errorlevel 1 (
    echo.
    echo ============================================================
    echo  BUILD FAILED - Could not copy LICENSE to the distribution folder.
    echo ============================================================
    pause
    exit /b 1
)
echo  Build complete!
echo  Your app is at: dist\MarkdownReader\MarkdownReader.exe
echo  Copy the whole "MarkdownReader" folder wherever you like,
echo  or create a desktop shortcut to the .exe inside it.
echo ============================================================
pause

endlocal
