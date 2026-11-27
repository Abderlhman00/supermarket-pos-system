const { checkCurrentLicense, activateSystem, getMachineId } = require('../utils/licensing');

async function getLicenseStatus(req, res) {
    try {
        const info = await checkCurrentLicense();
        res.json({
            success: true,
            ...info
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

async function activate(req, res) {
    try {
        const { licenseKey, storeName } = req.body;
        if (!licenseKey) {
            return res.status(400).json({ success: false, message: 'يرجى إدخال مفتاح الترخيص' });
        }

        const result = await activateSystem(licenseKey, storeName);
        res.json(result);
    } catch (err) {
        res.status(400).json({ success: false, message: err.message });
    }
}

async function getMachineFingerprint(req, res) {
    res.json({
        success: true,
        machineId: getMachineId()
    });
}

module.exports = {
    getLicenseStatus,
    activate,
    getMachineFingerprint
};
