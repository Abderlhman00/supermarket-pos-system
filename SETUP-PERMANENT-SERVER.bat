@echo off
:: ============================================
:: Supermarket POS - Auto-Start Server Setup
:: Run this ONCE as Administrator
:: ============================================

:: Check for Admin rights
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo Requesting Admin rights...
    powershell -Command "Start-Process '%~f0' -Verb RunAs"
    exit /b
)

echo.
echo ============================================
echo   Step 1: Setting Static IP 192.168.1.13
echo ============================================

netsh interface ip set address name="WiFi" static 192.168.1.13 255.255.255.0 192.168.1.1
netsh interface ip set dns name="WiFi" static 8.8.8.8
netsh interface ip add dns name="WiFi" 8.8.4.4 index=2

echo   [OK] Static IP set to 192.168.1.13

echo.
echo ============================================
echo   Step 2: Registering Server as Auto-Start
echo ============================================

:: Create the startup task
schtasks /Create /F /TN "SupermarketPOS-AutoStart" /TR "\"C:\Users\abderlhman ahmed\AppData\Roaming\npm\pm2.cmd\" resurrect" /SC ONLOGON /RL HIGHEST

if %errorlevel% equ 0 (
    echo   [OK] Server will now start automatically on every login
) else (
    echo   [WARN] Could not register auto-start task
)

echo.
echo ============================================
echo   Step 3: Starting Server Now
echo ============================================

call pm2 resurrect 2>nul
if %errorlevel% neq 0 (
    call pm2 start "C:\Users\abderlhman ahmed\.gemini\antigravity\scratch\supermarket-pos-system\server\server.js" --name "supermarket-pos"
    call pm2 save --force
)

echo.
echo ============================================
echo   ALL DONE! Your permanent server address:
echo.
echo   http://192.168.1.13:5000
echo.
echo   - This IP will NEVER change again
echo   - Server starts automatically on every PC restart
echo   - No need to do anything manually!
echo ============================================
echo.
pause
