@echo off
REM Markdown Reader - Quick run (no .exe build needed)
REM This runs the app directly with Python. Use build.bat if you want a
REM standalone .exe you can pin to the Start Menu / Taskbar.
REM
REM This script always talks to its OWN virtual environment's python.exe
REM directly (never relies on PATH or "activate.bat"), and checks that
REM every step actually worked before continuing.

setlocal enabledelayedexpansion
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
    echo.
    echo ERROR: Python was not found. Install Python 3.10+ from https://www.python.org/downloads/
    echo Make sure to check "Add python.exe to PATH" during install.
    pause
    exit /b 1
)

if exist "venv\Scripts\python.exe" (
    echo [1/3] Using existing virtual environment.
) else (
    if exist "venv\" (
        echo [1/3] Found an incomplete "venv" folder - removing it...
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
    echo [1/3] Creating virtual environment...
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

echo [2/3] Installing/updating dependencies...
"%PY%" -m pip install --upgrade pip --quiet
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

echo [3/3] Launching Markdown Reader...
"%PY%" app.py %*

endlocal
