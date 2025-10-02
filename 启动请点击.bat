@echo off
echo Starting project services...
start powershell -Command "taskkill /f /IM node.exe"
REM 设置当前目录
cd /d "%~dp0"

REM 启动 backend 服务
echo Starting backend development server...
cd backend
start powershell -NoExit -Command "npm run dev"

REM 启动 frontend 服务
echo Starting frontend...
cd ..\frontend
start powershell -NoExit -Command "npm start"

echo Services started!
echo Backend and frontend are running in separate PowerShell windows
pause