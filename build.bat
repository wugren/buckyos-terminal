@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0src\scripts\build.ps1"
exit /b %errorlevel%
