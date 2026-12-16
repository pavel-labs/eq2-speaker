@echo off
cd /d "%~dp0"
if not exist node_modules\electron call npm install
if errorlevel 1 goto fail
call npm start
if errorlevel 1 goto fail
exit /b 0
:fail
echo Start failed. See the messages above.
pause
