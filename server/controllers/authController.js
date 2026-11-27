const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { get, all, run, logAudit } = require('../database/db');
const { JWT_SECRET, ROLE_PERMISSIONS, verifyManagerPin } = require('../middleware/auth');

async function login(req, res) {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'اسم المستخدم وكلمة المرور مطلوبان' });
    }

    try {
        const user = await get('SELECT * FROM users WHERE username = ?', [username]);
        if (!user) {
            return res.status(401).json({ success: false, message: 'بيانات الدخول غير صحيحة' });
        }

        if (!user.is_active) {
            return res.status(403).json({ success: false, message: 'تم تعطيل هذا الحساب' });
        }

        const validPass = await bcrypt.compare(password, user.password_hash);
        if (!validPass) {
            return res.status(401).json({ success: false, message: 'بيانات الدخول غير صحيحة' });
        }

        const token = jwt.sign(
            { id: user.id, username: user.username, role: user.role },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        await logAudit({
            userId: user.id,
            action: 'USER_LOGIN',
            entity: 'USERS',
            entityId: user.id,
            details: { username: user.username },
            ip: req.ip
        });

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                username: user.username,
                fullName: user.full_name,
                role: user.role,
                phone: user.phone,
                permissions: ROLE_PERMISSIONS[user.role] || []
            }
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ success: false, message: 'حدث خطأ في الخادم أثناء تسجيل الدخول' });
    }
}

async function getMe(req, res) {
    res.json({
        success: true,
        user: {
            ...req.user,
            permissions: req.permissions
        }
    });
}

async function verifyPinAction(req, res) {
    const { pin } = req.body;
    if (!pin) {
        return res.status(400).json({ success: false, message: 'رمز PIN مطلوب' });
    }

    const manager = await verifyManagerPin(pin);
    if (!manager) {
        return res.status(403).json({ success: false, message: 'رمز PIN غير صحيح أو غير مصرح به' });
    }

    res.json({
        success: true,
        message: 'تم التحقق من الصلاحية بنجاح',
        authorizedBy: { id: manager.id, name: manager.full_name, role: manager.role }
    });
}

async function listUsers(req, res) {
    try {
        const users = await all('SELECT id, username, full_name, role, phone, is_active, created_at FROM users ORDER BY id ASC');
        res.json({ success: true, users });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

async function createUser(req, res) {
    const { username, password, fullName, role, pinCode, phone } = req.body;
    if (!username || !password || !fullName || !role) {
        return res.status(400).json({ success: false, message: 'جميع الحقول الأساسية مطلوبة' });
    }

    try {
        const existing = await get('SELECT id FROM users WHERE username = ?', [username]);
        if (existing) {
            return res.status(400).json({ success: false, message: 'اسم المستخدم مسجل بالفعل' });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const result = await run(
            'INSERT INTO users (username, password_hash, full_name, role, pin_code, phone) VALUES (?, ?, ?, ?, ?, ?)',
            [username, passwordHash, fullName, role, pinCode || null, phone || null]
        );

        await logAudit({
            userId: req.user.id,
            action: 'CREATE_USER',
            entity: 'USERS',
            entityId: result.lastID,
            details: { username, fullName, role },
            ip: req.ip
        });

        res.status(201).json({ success: true, message: 'تم إنشاء المستخدم بنجاح', userId: result.lastID });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

async function updateUser(req, res) {
    const { id } = req.params;
    const { fullName, role, pinCode, phone, isActive, password } = req.body;

    try {
        const target = await get('SELECT id, username, role FROM users WHERE id = ?', [id]);
        if (!target) {
            return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });
        }

        let updateSql = 'UPDATE users SET full_name = ?, role = ?, phone = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP';
        const params = [fullName, role, phone, isActive ? 1 : 0];

        if (pinCode) {
            updateSql += ', pin_code = ?';
            params.push(pinCode);
        }

        if (password) {
            const salt = await bcrypt.genSalt(10);
            const passwordHash = await bcrypt.hash(password, salt);
            updateSql += ', password_hash = ?';
            params.push(passwordHash);
        }

        updateSql += ' WHERE id = ?';
        params.push(id);

        await run(updateSql, params);

        await logAudit({
            userId: req.user.id,
            action: 'UPDATE_USER',
            entity: 'USERS',
            entityId: id,
            details: { updatedFields: req.body },
            ip: req.ip
        });

        res.json({ success: true, message: 'تم تحديث بيانات المستخدم بنجاح' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

async function deleteUser(req, res) {
    const { id } = req.params;

    try {
        const target = await get('SELECT id, username, role FROM users WHERE id = ?', [id]);
        if (!target) {
            return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });
        }

        // Cannot delete yourself
        if (target.id === req.user.id) {
            return res.status(400).json({ success: false, message: 'لا يمكنك حذف حسابك الخاص أثناء تسجيل الدخول به' });
        }

        // Cannot delete the last admin
        if (target.role === 'admin') {
            const adminCount = await get('SELECT COUNT(*) as cnt FROM users WHERE role = ? AND is_active = 1', ['admin']);
            if (adminCount.cnt <= 1) {
                return res.status(400).json({ success: false, message: 'لا يمكن حذف آخر مدير نظام في النظام' });
            }
        }

        await run('DELETE FROM users WHERE id = ?', [id]);

        await logAudit({
            userId: req.user.id,
            action: 'DELETE_USER',
            entity: 'USERS',
            entityId: id,
            details: { deletedUsername: target.username, deletedRole: target.role },
            ip: req.ip
        });

        res.json({ success: true, message: `تم حذف المستخدم "${target.username}" بنجاح` });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    login,
    getMe,
    verifyPinAction,
    listUsers,
    createUser,
    updateUser,
    deleteUser
};
