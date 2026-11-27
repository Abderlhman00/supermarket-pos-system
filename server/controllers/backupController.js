const path = require('path');
const fs = require('fs');
const { get, all } = require('../database/db');

const dbPath = path.join(__dirname, '../database/supermarket.db');
const backupsDir = path.join(__dirname, '../database/backups');

// Ensure backups directory exists
if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
}

/**
 * Downloads a live, safe backup of the database
 */
async function downloadBackup(req, res) {
    try {
        if (!fs.existsSync(dbPath)) {
            return res.status(404).json({ success: false, message: 'ملف قاعدة البيانات غير موجود' });
        }

        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        const backupFileName = `supermarket_backup_${timestamp}.db`;
        const backupFilePath = path.join(backupsDir, backupFileName);

        // Copy file
        fs.copyFileSync(dbPath, backupFilePath);

        res.download(backupFilePath, backupFileName, (err) => {
            if (err) {
                console.error('Error downloading backup:', err);
            }
        });
    } catch (err) {
        console.error('Backup error:', err);
        res.status(500).json({ success: false, message: 'فشل إنشاء النسخة الاحتياطية: ' + err.message });
    }
}

/**
 * Returns database health and size statistics
 */
async function getBackupStats(req, res) {
    try {
        let dbSizeMb = 0;
        if (fs.existsSync(dbPath)) {
            const stats = fs.statSync(dbPath);
            dbSizeMb = (stats.size / (1024 * 1024)).toFixed(2);
        }

        const [prodCount, salesCount, custCount] = await Promise.all([
            get('SELECT COUNT(*) as count FROM products WHERE is_active = 1'),
            get('SELECT COUNT(*) as count FROM sales'),
            get('SELECT COUNT(*) as count FROM customers')
        ]);

        // Get list of local backups
        let existingBackups = [];
        if (fs.existsSync(backupsDir)) {
            const files = fs.readdirSync(backupsDir).filter(f => f.endsWith('.db'));
            existingBackups = files.map(f => {
                const stat = fs.statSync(path.join(backupsDir, f));
                return {
                    name: f,
                    sizeMb: (stat.size / (1024 * 1024)).toFixed(2),
                    createdAt: stat.mtime
                };
            }).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
        }

        res.json({
            success: true,
            stats: {
                dbSizeMb,
                productsCount: prodCount?.count || 0,
                salesCount: salesCount?.count || 0,
                customersCount: custCount?.count || 0,
                recentBackups: existingBackups
            }
        });
    } catch (err) {
        console.error('Stats error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    downloadBackup,
    getBackupStats
};
