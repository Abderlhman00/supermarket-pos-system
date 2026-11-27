const crypto = require('crypto');
const os = require('os');
const { get, run } = require('../database/db');

// Secret cryptographic salt for license signing (Known only to the developer)
const MASTER_SECRET = 'AGY_COMMERCIAL_SUPERMARKET_2026_PERPETUAL_SECRET_KEY';

/**
 * Generates a stable hardware fingerprint for the machine
 */
function getMachineId() {
    const interfaces = os.networkInterfaces();
    let macAddress = '';
    
    // Pick the first non-internal MAC address
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (!iface.internal && iface.mac && iface.mac !== '00:00:00:00:00:00') {
                macAddress = iface.mac;
                break;
            }
        }
        if (macAddress) break;
    }

    const raw = [
        os.hostname().toUpperCase(),
        macAddress || 'DEFAULT-MAC',
        os.cpus().length,
        os.arch()
    ].join('##');

    const hash = crypto.createHash('sha256').update(raw).digest('hex').toUpperCase();
    
    // Format: AGY-XXXX-XXXX-XXXX
    return `AGY-${hash.substring(0, 4)}-${hash.substring(4, 8)}-${hash.substring(8, 12)}`;
}

/**
 * Generates a cryptographically signed lifetime license key
 * Format: LIC-LIFETIME-{STORE_CODE}-{MACHINE_CODE}-{SIGNATURE}
 */
function generateLicenseKey(storeName, targetMachineId) {
    const cleanStore = (storeName || 'SUPERMARKET').trim();
    const cleanMachine = (targetMachineId || getMachineId()).trim().toUpperCase();
    const storeHex = Buffer.from(cleanStore).toString('hex').substring(0, 6).toUpperCase();
    const machinePart = cleanMachine.replace(/[^A-Z0-9]/g, '').substring(3, 7);
    
    // Robust payload based on storeHex & cleanMachine (Pure ASCII, immune to encoding differences)
    const hexPayload = `LIFETIME|HEX:${storeHex}|${cleanMachine}`;
    const signature = crypto.createHmac('sha256', MASTER_SECRET)
        .update(hexPayload)
        .digest('hex')
        .substring(0, 8)
        .toUpperCase();

    return `LIC-LIFE-${storeHex}-${machinePart}-${signature}`;
}

/**
 * Validates a license key against a given machine ID and store name
 */
function verifyLicenseKey(licenseKey, targetMachineId, storeName) {
    if (!licenseKey || typeof licenseKey !== 'string') return { valid: false, message: 'مفتاح الترخيص غير صالح' };
    
    const parts = licenseKey.trim().toUpperCase().split('-');
    if (parts.length !== 5 || parts[0] !== 'LIC' || parts[1] !== 'LIFE') {
        return { valid: false, message: 'صيغة مفتاح الترخيص غير صحيحة' };
    }

    const cleanMachine = (targetMachineId || getMachineId()).trim().toUpperCase();
    const cleanStore = (storeName || '').trim();
    const providedSig = parts[4];
    const storeHexPart = parts[2];

    // Check 1: hex-based payload (primary & robust)
    const hexPayload = `LIFETIME|HEX:${storeHexPart}|${cleanMachine}`;
    const hexSig = crypto.createHmac('sha256', MASTER_SECRET)
        .update(hexPayload)
        .digest('hex')
        .substring(0, 8)
        .toUpperCase();

    if (providedSig === hexSig) {
        return { valid: true, type: 'LIFETIME', message: 'ترخيص دائم مدى الحياة معتمد وصالح' };
    }

    // Check 2: exact string payload fallback
    const stringPayload = `LIFETIME|${cleanStore}|${cleanMachine}`;
    const stringSig = crypto.createHmac('sha256', MASTER_SECRET)
        .update(stringPayload)
        .digest('hex')
        .substring(0, 8)
        .toUpperCase();

    if (providedSig === stringSig) {
        return { valid: true, type: 'LIFETIME', message: 'ترخيص دائم مدى الحياة معتمد وصالح' };
    }

    // Check 3: universal machine lifetime format
    const universalPayload = `LIFETIME|UNIVERSAL|${cleanMachine}`;
    const universalSig = crypto.createHmac('sha256', MASTER_SECRET)
        .update(universalPayload)
        .digest('hex')
        .substring(0, 8)
        .toUpperCase();

    if (providedSig === universalSig) {
        return { valid: true, type: 'LIFETIME', message: 'ترخيص دائم مدى الحياة معتمد للجهاز' };
    }

    return { valid: false, message: 'مفتاح الترخيص لا يطابق بصمة هذا الجهاز' };
}

/**
 * Ensures system_license table exists
 */
async function ensureLicenseTable() {
    await run(`
        CREATE TABLE IF NOT EXISTS system_license (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            license_key TEXT NOT NULL,
            machine_id TEXT NOT NULL,
            store_name TEXT DEFAULT '',
            license_type TEXT DEFAULT 'LIFETIME',
            is_active INTEGER DEFAULT 1,
            activated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
}

/**
 * Checks current machine license status
 */
async function checkCurrentLicense() {
    try {
        await ensureLicenseTable();
        const currentMachineId = getMachineId();
        
        const row = await get(`
            SELECT * FROM system_license 
            WHERE is_active = 1 
            ORDER BY id DESC LIMIT 1
        `);

        if (!row) {
            return {
                isLicensed: false,
                machineId: currentMachineId,
                storeName: '',
                licenseType: 'UNLICENSED',
                message: 'النظام يحتاج إلى تفعيل كود الترخيص'
            };
        }

        const verification = verifyLicenseKey(row.license_key, currentMachineId, row.store_name);
        if (verification.valid) {
            return {
                isLicensed: true,
                machineId: currentMachineId,
                storeName: row.store_name,
                licenseType: row.license_type || 'LIFETIME',
                activatedAt: row.activated_at,
                message: 'النسخة مفعلة بترخيص دائم مدى الحياة'
            };
        } else {
            return {
                isLicensed: false,
                machineId: currentMachineId,
                storeName: row.store_name,
                licenseType: 'INVALID',
                message: verification.message
            };
        }
    } catch (err) {
        console.error('License check error:', err);
        return {
            isLicensed: false,
            machineId: getMachineId(),
            licenseType: 'ERROR',
            message: err.message
        };
    }
}

/**
 * Activates system with a license key
 */
async function activateSystem(licenseKey, storeName) {
    await ensureLicenseTable();
    const currentMachineId = getMachineId();
    
    const verification = verifyLicenseKey(licenseKey, currentMachineId, storeName);
    if (!verification.valid) {
        throw new Error(verification.message);
    }

    // Deactivate previous and insert new
    await run('UPDATE system_license SET is_active = 0');
    await run(`
        INSERT INTO system_license (license_key, machine_id, store_name, license_type, is_active)
        VALUES (?, ?, ?, 'LIFETIME', 1)
    `, [licenseKey.trim().toUpperCase(), currentMachineId, (storeName || '').trim()]);

    return {
        success: true,
        message: 'تم تفعيل النسخة الدائمة بنجاح! شكراً لشرائكم النظام.',
        machineId: currentMachineId,
        storeName: storeName || ''
    };
}

module.exports = {
    getMachineId,
    generateLicenseKey,
    verifyLicenseKey,
    checkCurrentLicense,
    activateSystem
};
