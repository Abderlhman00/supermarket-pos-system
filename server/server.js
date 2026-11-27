const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { initSchema } = require('./database/db');
const apiRoutes = require('./routes/api');

const app = express();
const PORT = process.env.PORT || 5000;

// Auto-detect LAN IP (picks the first non-loopback IPv4 on a local subnet)
function getLanIP() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            if (
                iface.family === 'IPv4' &&
                !iface.internal &&
                (iface.address.startsWith('192.168.') ||
                 iface.address.startsWith('10.') ||
                 iface.address.startsWith('172.'))
            ) {
                return iface.address;
            }
        }
    }
    return '127.0.0.1';
}

const LAN_IP = getLanIP();
const HOSTNAME = os.hostname();

// Enable CORS for frontend
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logger for development
app.use((req, res, next) => {
    if (req.url !== '/api/health') {
        console.log(`[${new Date().toISOString().slice(11, 19)}] ${req.method} ${req.url}`);
    }
    next();
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        system: 'Supermarket POS & ERP System API',
        timestamp: new Date().toISOString()
    });
});

// API Routes
app.use('/api', apiRoutes);

// Serve compiled React frontend if exists
const distPath = path.join(__dirname, '../client/dist');
if (fs.existsSync(distPath)) {
    app.use(express.static(distPath, {
        setHeaders: (res, filePath) => {
            if (filePath.endsWith('.html')) {
                res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
                res.setHeader('Pragma', 'no-cache');
                res.setHeader('Expires', '0');
            }
        }
    }));
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api')) return next();
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        res.sendFile(path.join(distPath, 'index.html'));
    });
}

// Error Handling Middleware
app.use((err, req, res, next) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({
        success: false,
        message: 'حدث خطأ غير متوقع في الخادم',
        error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

const https = require('https');
const forge = require('node-forge');

// Generate a modern self-signed certificate compatible with Chrome
function generateModernCert(ip) {
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();

    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date();
    cert.validity.notAfter = new Date();
    cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 2);

    const attrs = [
        { name: 'commonName', value: ip },
        { name: 'organizationName', value: 'Supermarket POS' },
        { name: 'countryName', value: 'EG' }
    ];
    cert.setSubject(attrs);
    cert.setIssuer(attrs);

    cert.setExtensions([
        { name: 'basicConstraints', cA: true },
        { name: 'keyUsage', keyCertSign: true, digitalSignature: true, nonRepudiation: true, keyEncipherment: true, dataEncipherment: true },
        { name: 'extKeyUsage', serverAuth: true },
        {
            name: 'subjectAltName',
            altNames: [
                { type: 7, ip: ip },          // IP SAN
                { type: 7, ip: '127.0.0.1' }, // localhost IP
                { type: 2, value: 'localhost'} // DNS SAN
            ]
        }
    ]);

    cert.sign(keys.privateKey, forge.md.sha256.create());

    return {
        key: forge.pki.privateKeyToPem(keys.privateKey),
        cert: forge.pki.certificateToPem(cert)
    };
}

// Start Server
async function startServer() {
    try {
        await initSchema();

        // 1. HTTP Server on port 5000
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`====================================================`);
            console.log(`🚀 Supermarket POS Server running on port ${PORT} (HTTP)`);
            console.log(`🔗 Local URL:      http://localhost:${PORT}`);
            console.log(`📱 Mobile IP URL:  http://${LAN_IP}:${PORT}`);
            console.log(`🏠 Hostname URL:   http://${HOSTNAME}:${PORT}`);
            console.log(`🩺 Health:         http://localhost:${PORT}/api/health`);
            console.log(`====================================================`);
        });

        // 2. HTTPS Server on port 5001 (Enables live mobile camera stream)
        try {
            const HTTPS_PORT = 5001;

            console.log('🔐 Generating modern TLS certificate (RSA-2048/SHA-256)...');
            const { key, cert } = generateModernCert(LAN_IP);

            const httpsServer = https.createServer({ key, cert }, app);

            httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
                console.log(`🔒 HTTPS Server running on port ${HTTPS_PORT}`);
                console.log(`📷 Mobile Camera URL: https://${LAN_IP}:${HTTPS_PORT}`);
                console.log(`   ⚠️  Accept the self-signed cert warning in your browser`);
                console.log(`====================================================`);
            });
        } catch (httpsErr) {
            console.warn('⚠️  Could not start HTTPS server:', httpsErr.message);
        }

    } catch (err) {
        console.error('Failed to start server:', err);
        process.exit(1);
    }
}

startServer();

module.exports = app;

