@echo off
chcp 65001 > nul
title تجهيز حزمة بيع لعميل جديد

echo ========================================================
echo       جاري تجهيز نسخة نظيفة جاهزة للتسليم للعميل...
echo ========================================================
echo.

node tools/package_customer_release.js

echo.
echo اضغط أي زر لفتح مجلد النسخة المجهزة...
pause > nul
explorer "dist-release-نسخة-العميل"
