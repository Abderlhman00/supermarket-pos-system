@echo off
:: Check for Admin rights
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Admin rights...
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

echo.
echo =========================================
echo   Setting Static IP: 192.168.1.13
echo =========================================
echo.

:: Remove old IP
netsh interface ip set address name="WiFi" static 192.168.1.13 255.255.255.0 192.168.1.1

:: Set DNS
netsh interface ip set dns name="WiFi" static 8.8.8.8
netsh interface ip add dns name="WiFi" 8.8.4.4 index=2

echo.
echo =========================================
echo   DONE! Your fixed server address:
echo.
echo   http://192.168.1.13:5000
echo.
echo   This IP will NEVER change again.
echo =========================================
echo.
pause
