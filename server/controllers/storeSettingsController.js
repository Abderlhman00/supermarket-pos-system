const { get, all, run } = require('../database/db');

// Public: Get all store settings
async function getStoreSettings(req, res) {
    try {
        const rows = await all('SELECT key, value FROM store_settings');
        const settings = {};
        rows.forEach(r => {
            settings[r.key] = r.value;
        });
        res.json({ success: true, settings });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Protected: Update store settings (Admin/Manager)
async function updateStoreSettings(req, res) {
    const { settings } = req.body;
    if (!settings || typeof settings !== 'object') {
        return res.status(400).json({ success: false, message: 'بيانات الإعدادات غير صالحة' });
    }

    try {
        for (const [key, value] of Object.entries(settings)) {
            const exists = await get('SELECT key FROM store_settings WHERE key = ?', [key]);
            if (exists) {
                await run('UPDATE store_settings SET value = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?', [String(value), key]);
            } else {
                await run('INSERT INTO store_settings (key, value) VALUES (?, ?)', [key, String(value)]);
            }
        }
        res.json({ success: true, message: 'تم حفظ وتحديث إعدادات صفحة المتجر بنجاح' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getStoreSettings,
    updateStoreSettings
};
