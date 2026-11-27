const { all, get } = require('../database/db');

// List Audit Logs
async function getAuditLogs(req, res) {
    const { action, entity, startDate, endDate, page = 1, limit = 50 } = req.query;

    try {
        let sql = `
            SELECT al.*, u.full_name as user_name, u.role as user_role
            FROM audit_logs al
            LEFT JOIN users u ON al.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (action) {
            sql += ' AND al.action LIKE ?';
            params.push(`%${action}%`);
        }
        if (entity) {
            sql += ' AND al.entity = ?';
            params.push(entity);
        }
        if (startDate) {
            sql += ' AND date(al.created_at) >= date(?)';
            params.push(startDate);
        }
        if (endDate) {
            sql += ' AND date(al.created_at) <= date(?)';
            params.push(endDate);
        }

        sql += ' ORDER BY al.id DESC LIMIT ? OFFSET ?';
        params.push(Number(limit), (Number(page) - 1) * Number(limit));

        const logs = await all(sql, params);

        // Parse JSON details safely
        const parsedLogs = logs.map(log => {
            let detailsObj = null;
            try {
                if (log.details) detailsObj = JSON.parse(log.details);
            } catch (e) {
                detailsObj = log.details;
            }
            return {
                ...log,
                details: detailsObj
            };
        });

        res.json({ success: true, count: parsedLogs.length, logs: parsedLogs });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getAuditLogs
};
