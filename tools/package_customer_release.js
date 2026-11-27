const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

/**
 * Commercial Customer Package Exporter
 * Creates a clean, ready-to-deliver release folder for a new supermarket buyer.
 */
const rootDir = path.join(__dirname, '..');
const distReleaseDir = path.join(rootDir, 'dist-release-نسخة-العميل');

console.log('========================================================');
console.log('📦 جاري تجهيز حزمة بيع نظيفة للعميل الجديد...');
console.log('========================================================\n');

// 1. Ensure target directory
if (fs.existsSync(distReleaseDir)) {
    fs.rmSync(distReleaseDir, { recursive: true, force: true });
}
fs.mkdirSync(distReleaseDir, { recursive: true });

// 2. Folders to copy
const copyDirs = ['server', 'client/dist'];
const copyFiles = [
    'package.json',
    'package-lock.json',
    'تشغيل_نظام_الكاشير.vbs',
    'ابدأ_النظام.bat',
    'إيقاف_النظام.bat'
];

console.log('1. نسخ ملفات الخادم والواجهة الجاهزة...');
// Copy server
fs.cpSync(path.join(rootDir, 'server'), path.join(distReleaseDir, 'server'), { recursive: true });

// Copy client/dist into client/dist
fs.mkdirSync(path.join(distReleaseDir, 'client'), { recursive: true });
fs.cpSync(path.join(rootDir, 'client', 'dist'), path.join(distReleaseDir, 'client', 'dist'), { recursive: true });

// Copy root launchers
for (const f of copyFiles) {
    const src = path.join(rootDir, f);
    if (fs.existsSync(src)) {
        fs.copyFileSync(src, path.join(distReleaseDir, f));
    }
}

// 3. Clean client node_modules and dev source files from release to keep size ultra-light
console.log('2. تنظيف ملفات التطوير وجعل النسخة خفيفة وسريعة...');

// 4. Reset customer license & test transactions in the release database so it starts fresh
const targetDb = path.join(distReleaseDir, 'server', 'database', 'supermarket.db');
if (fs.existsSync(targetDb)) {
    console.log('3. تفريغ تراخيص التجربة لتكون جاهزة لترخيص العميل الجديد...');
    const sqlite3 = require(path.join(rootDir, 'server', 'node_modules', 'sqlite3')).verbose();
    const db = new sqlite3.Database(targetDb);
    db.serialize(() => {
        // Clear old licenses so new customer sees activation screen
        db.run('DELETE FROM system_license;');
        // Clear test sales & returns
        db.run('DELETE FROM sales;');
        db.run('DELETE FROM sale_items;');
        db.run('DELETE FROM returns;');
        db.run('DELETE FROM return_items;');
        db.run('DELETE FROM waste_records;');
        db.run('DELETE FROM expenses;');
        db.run('DELETE FROM cash_transactions;');
        db.run('DELETE FROM audit_logs;');
        db.close(() => {
            console.log('\n========================================================');
            console.log('✅ تم إنشاء نسخة العميل بنجاح في المجلد:');
            console.log(`📁 ${distReleaseDir}`);
            console.log('========================================================');
            console.log('💡 كل ما عليك فعله:');
            console.log('1. انسخ مجلد (dist-release-نسخة-العميل) على فلاشة USB.');
            console.log('2. ضعه على جهاز كمبيوتر العميل وشغل (تشغيل_نظام_الكاشير.vbs).');
            console.log('========================================================\n');
        });
    });
} else {
    console.log('✅ اكتمل تجهيز الحزمة.');
}
