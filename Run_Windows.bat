@echo off
cd /d "%~dp0"

REM Detect Python installation
set "PYTHON_CMD="

where py >nul 2>nul
if not errorlevel 1 set "PYTHON_CMD=py -3"

if not defined PYTHON_CMD (
    where python >nul 2>nul
    if not errorlevel 1 set "PYTHON_CMD=python"
)

if not defined PYTHON_CMD (
    echo Python 3 not found.
    pause
    exit /b 1
)

REM Open browser
start "" http://localhost:8765/

REM Start local HTTP server
%PYTHON_CMD% -m http.server 8765 --bind 127.0.0.1

pause