# =====================================================
# سكريبت ضبط IP ثابت لسيرفر السوبر ماركت
# شغّله مرة واحدة بس، وبعدها الـ IP ثابت للأبد
# =====================================================

$AdapterName = "WiFi"
$StaticIP    = "192.168.1.13"
$Gateway     = "192.168.1.1"
$PrefixLen   = 24
$DNS1        = "8.8.8.8"
$DNS2        = "8.8.4.4"

Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "   ضبط IP ثابت لسيرفر السوبر ماركت" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host ""

# إزالة الـ IP القديم
Write-Host ">> إزالة الـ IP القديم..." -ForegroundColor Yellow
Get-NetIPAddress -InterfaceAlias $AdapterName -AddressFamily IPv4 -ErrorAction SilentlyContinue | Remove-NetIPAddress -Confirm:$false -ErrorAction SilentlyContinue
Get-NetRoute -InterfaceAlias $AdapterName -AddressFamily IPv4 -ErrorAction SilentlyContinue | Remove-NetRoute -Confirm:$false -ErrorAction SilentlyContinue

# ضبط الـ IP الثابت
Write-Host ">> ضبط IP ثابت: $StaticIP ..." -ForegroundColor Yellow
New-NetIPAddress -InterfaceAlias $AdapterName -IPAddress $StaticIP -PrefixLength $PrefixLen -DefaultGateway $Gateway | Out-Null

# ضبط الـ DNS
Write-Host ">> ضبط DNS..." -ForegroundColor Yellow
Set-DnsClientServerAddress -InterfaceAlias $AdapterName -ServerAddresses ($DNS1, $DNS2)

Write-Host ""
Write-Host "=========================================" -ForegroundColor Green
Write-Host " تم بنجاح! الـ IP الثابت بتاعك هو:" -ForegroundColor Green
Write-Host ""
Write-Host "   http://192.168.1.13:5000" -ForegroundColor White
Write-Host ""
Write-Host " ده رابط دايم ما هيتغيرش تاني" -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Green
Write-Host ""
Write-Host "اضغط أي زرار للخروج..."
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
