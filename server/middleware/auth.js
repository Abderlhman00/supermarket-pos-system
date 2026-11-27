const jwt = require('jsonwebtoken');
const { get } = require('../database/db');

const JWT_SECRET = process.env.JWT_SECRET || 'supermarket_pos_secret_key_2026';

// Role permission mapping
const ROLE_PERMISSIONS = {
    admin: [
        'pos_sell', 'view_cost_price', 'edit_prices', 'apply_discount',
        'override_credit_limit', 'delete_invoice', 'adjust_stock', 'manage_users',
        'view_reports', 'manage_expenses', 'manage_suppliers', 'manage_inventory',
        'manage_customers', 'manage_waste', 'manage_products'
    ],
    manager: [
        'pos_sell', 'view_cost_price', 'edit_prices', 'apply_discount',
        'override_credit_limit', 'adjust_stock', 'view_reports',
        'manage_expenses', 'manage_suppliers', 'manage_inventory',
        'manage_customers', 'manage_waste', 'manage_products'
    ],
    cashier: [
        'pos_sell', 'apply_discount', 'customer_payment'
    ],
    inventory: [
        'adjust_stock', 'manage_inventory', 'manage_waste', 'view_products'
    ]
};

// Authenticate JWT Token
async function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = (authHeader && authHeader.split(' ')[1]) || req.query.token;

    if (!token) {
        return res.status(401).json({ success: false, message: 'مطلوب تسجيل الدخول' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await get('SELECT id, username, full_name, role, is_active FROM users WHERE id = ?', [decoded.id]);
        
        if (!user || !user.is_active) {
            return res.status(403).json({ success: false, message: 'المستخدم غير موجود أو معطل' });
        }

        req.user = user;
        req.permissions = ROLE_PERMISSIONS[user.role] || [];
        next();
    } catch (err) {
        return res.status(403).json({ success: false, message: 'جلسة الدخول غير صالحة أو منتهية' });
    }
}

// Require specific permission
function requirePermission(permission) {
    return (req, res, next) => {
        if (!req.permissions || !req.permissions.includes(permission)) {
            return res.status(403).json({
                success: false,
                message: `ليس لديك الصلاحية المطلوبة: ${permission}`
            });
        }
        next();
    };
}

// Verify Manager/Admin PIN code for on-the-fly override (e.g. Credit Limit Override)
async function verifyManagerPin(pin) {
    if (!pin) return false;
    const manager = await get(
        "SELECT id, full_name, role FROM users WHERE role IN ('admin', 'manager') AND pin_code = ? AND is_active = 1",
        [pin]
    );
    return manager || null;
}

module.exports = {
    JWT_SECRET,
    ROLE_PERMISSIONS,
    authenticateToken,
    requirePermission,
    verifyManagerPin
};
