@echo off
chcp 65001 >nul
cls
echo 正在启动数据库配置...

set /p DB_USERNAME="请输入 MySQL 数据库用户名: "
for /f "delims=" %%p in ('powershell -Command "$pword = Read-Host '请输入数据库密码' -AsSecureString; $BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($pword); [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR)"') do set DB_PASSWORD=%%p

:: =======================
:: 获取邮箱账号和密码
:: =======================
set /p SMTP_USER="请输入邮箱账号: "
for /f "delims=" %%p in ('powershell -Command "$pword = Read-Host '请输入邮箱授权码' -AsSecureString; $BSTR = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($pword); [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($BSTR)"') do set SMTP_PASS=%%p

:: 定义 .env 文件路径
set "ENV_FILE=%~dp0backend\.env"

if not exist "%ENV_FILE%" (
    echo ❌ 错误: 未找到 .env 文件, 路径: %ENV_FILE%
    pause
    exit /b 1
)

echo 🔄 正在更新 .env 文件...
copy "%ENV_FILE%" "%ENV_FILE%.bak" >nul

:: 使用 PowerShell 替换 DB 和 邮箱配置
powershell -Command ^
    "$content = Get-Content '%ENV_FILE%' -Encoding UTF8; " ^
    "$content = $content -replace '^DB_USERNAME=.*$', 'DB_USERNAME=%DB_USERNAME%'; " ^
    "$content = $content -replace '^DB_PASSWORD=.*$', 'DB_PASSWORD=%DB_PASSWORD%'; " ^
    "$content = $content -replace '^SMTP_USER=.*$', 'SMTP_USER=%SMTP_USER%'; " ^
    "$content = $content -replace '^SMTP_PASS=.*$', 'SMTP_PASS=%SMTP_PASS%'; " ^
    "Set-Content '%ENV_FILE%' -Value $content -Encoding UTF8"
if %ERRORLEVEL% neq 0 (
    echo ❌ 错误: 更新 .env 文件失败！
    pause
    exit /b 1
)
echo ✅ .env 文件更新成功！

:: 定义 schema.sql 文件路径
set "SCHEMA_SQL=%~dp0backend\src\config\schema.sql"
set "INIT_SQL=%~dp0backend\src\config\init.sql"

if not exist "%SCHEMA_SQL%" (
    echo ❌ 错误: 未找到 schema.sql 文件, 路径: %SCHEMA_SQL%
    pause
    exit /b 1
)

echo 🚀 正在执行 schema.sql...
mysql -u %DB_USERNAME% -p%DB_PASSWORD% --default-character-set=utf8mb4 < "%SCHEMA_SQL%"
if %ERRORLEVEL% neq 0 (
    echo ❌ 错误: 执行 schema.sql 失败！
    pause
    exit /b 1
)
echo ✅ schema.sql 执行成功！

:: 检查并执行 init.sql
if not exist "%INIT_SQL%" (
    echo ❌ 错误: 未找到 init.sql 文件, 路径: %INIT_SQL%
    pause
    exit /b 1
)

echo 🚀 正在执行 init.sql...
mysql -u %DB_USERNAME% -p%DB_PASSWORD% --default-character-set=utf8mb4 < "%INIT_SQL%"
if %ERRORLEVEL% neq 0 (
    echo ❌ 错误: 执行 init.sql 失败！
    pause
    exit /b 1
)
echo ✅ init.sql 执行成功！

echo 🎉 数据库配置完成！

:: 执行 1.ps1 PowerShell 脚本
echo 🚀 正在执行 1.ps1...
powershell -ExecutionPolicy Bypass -File "%~dp0\1.ps1"
if %ERRORLEVEL% neq 0 (
    echo ❌ 错误: 执行失败！
    pause
    exit /b 1
)
echo ✅ 11.ps1 执行成功！
pause
