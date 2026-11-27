const { get, all, run, logAudit, recordCashMovement } = require('../database/db');

// Get Cash Vault Summary & Ledger
async function getCashSummary(req, res) {
    try {
        const lastTx = await get('SELECT balance_after FROM cash_transactions ORDER BY id DESC LIMIT 1');
        const currentBalance = lastTx ? lastTx.balance_after : 0.0;

        // Today's movements
        const todayStats = await get(`
            SELECT 
                COALESCE(SUM(CASE WHEN transaction_type = 'IN' THEN amount ELSE 0 END), 0) as total_in_today,
                COALESCE(SUM(CASE WHEN transaction_type = 'OUT' THEN amount ELSE 0 END), 0) as total_out_today
            FROM cash_transactions
            WHERE date(created_at) = date('now')
        `);

        // Recent 50 transactions
        const transactions = await all(`
            SELECT ct.*, u.full_name as user_name
            FROM cash_transactions ct
            LEFT JOIN users u ON ct.user_id = u.id
            ORDER BY ct.id DESC
            LIMIT 50
        `);

        res.json({
            success: true,
            currentBalance,
            today: {
                cashIn: todayStats.total_in_today,
                cashOut: todayStats.total_out_today,
                netFlow: todayStats.total_in_today - todayStats.total_out_today
            },
            transactions
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Record Manual Cash In/Out
async function recordManualCash(req, res) {
    const { type, amount, notes } = req.body;

    if (!type || !['IN', 'OUT'].includes(type) || !amount || Number(amount) <= 0) {
        return res.status(400).json({ success: false, message: 'نوع الحركة والمبلغ مطلوبان بشكل صحيح' });
    }

    try {
        const source = type === 'IN' ? 'MANUAL_IN' : 'MANUAL_OUT';
        const result = await recordCashMovement({
            type,
            source,
            amount: Number(amount),
            notes: notes || (type === 'IN' ? 'إيداع نقدي يدوي' : 'سحب نقدي يدوي'),
            userId: req.user?.id || null
        });

        await logAudit({
            userId: req.user?.id,
            action: `CASH_${type}`,
            entity: 'CASH_VAULT',
            entityId: result.transactionId,
            details: { type, amount: Number(amount), newBalance: result.balanceAfter, notes },
            ip: req.ip
        });

        res.json({
            success: true,
            message: `تم تسجيل حركة النقدية (${type === 'IN' ? 'إيداع' : 'سحب'}) بنجاح`,
            balanceAfter: result.balanceAfter
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getCashSummary,
    recordManualCash
};
