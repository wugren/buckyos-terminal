@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\scripts\debug.ps1"
exit /b %errorlevel%
