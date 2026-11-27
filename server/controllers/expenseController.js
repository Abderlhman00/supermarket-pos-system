const { get, all, run, transaction, logAudit, recordCashMovement } = require('../database/db');

// Add Expense
async function createExpense(req, res) {
    const {
        category,
        amount,
        expenseDate = new Date().toISOString().split('T')[0],
        paymentMethod = 'cash',
        notes
    } = req.body;

    if (!category || !amount || Number(amount) <= 0) {
        return res.status(400).json({ success: false, message: 'بند المصروف والمبلغ مطلوبان' });
    }

    try {
        const expAmount = Number(amount);

        const result = await transaction(async (tx) => {
            // 1. Insert Expense Record
            const insertExp = await tx.run(`
                INSERT INTO expenses (category, amount, expense_date, payment_method, notes, user_id)
                VALUES (?, ?, ?, ?, ?, ?)
            `, [category, expAmount, expenseDate, paymentMethod, notes || null, req.user?.id || null]);

            const expenseId = insertExp.lastID;

            // 2. Deduct from Cash Vault if cash
            if (paymentMethod === 'cash') {
                await recordCashMovement({
                    type: 'OUT',
                    source: 'EXPENSE',
                    amount: expAmount,
                    referenceId: expenseId,
                    notes: `مصروف تشغيلي: ${category} - ${notes || ''}`,
                    userId: req.user?.id || null
                }, tx);
            }

            return { expenseId, expAmount, category };
        });

        await logAudit({
            userId: req.user?.id,
            action: 'CREATE_EXPENSE',
            entity: 'EXPENSES',
            entityId: result.expenseId,
            details: { category, amount: expAmount, paymentMethod },
            ip: req.ip
        });

        res.status(201).json({
            success: true,
            message: 'تم تسجيل المصروف وخصمه من الخزينة بنجاح',
            expense: result
        });
    } catch (err) {
        console.error('Create expense error:', err);
        res.status(500).json({ success: false, message: 'فشل تسجيل المصروف: ' + err.message });
    }
}

// List Expenses
async function getExpenses(req, res) {
    const { startDate, endDate, category } = req.query;

    try {
        let sql = `
            SELECT e.*, u.full_name as user_name
            FROM expenses e
            LEFT JOIN users u ON e.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (startDate) {
            sql += ' AND date(e.expense_date) >= date(?)';
            params.push(startDate);
        }
        if (endDate) {
            sql += ' AND date(e.expense_date) <= date(?)';
            params.push(endDate);
        }
        if (category) {
            sql += ' AND e.category = ?';
            params.push(category);
        }

        sql += ' ORDER BY e.expense_date DESC, e.id DESC';
        const expenses = await all(sql, params);

        // Aggregate by Category
        const byCategory = await all(`
            SELECT category, COUNT(*) as count, SUM(amount) as total
            FROM expenses
            WHERE 1=1 ${startDate ? "AND date(expense_date) >= date(?)" : ""} ${endDate ? "AND date(expense_date) <= date(?)" : ""}
            GROUP BY category
            ORDER BY total DESC
        `, [startDate, endDate].filter(Boolean));

        const totalExpense = expenses.reduce((sum, item) => sum + item.amount, 0);

        res.json({
            success: true,
            count: expenses.length,
            totalExpense,
            byCategory,
            expenses
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    createExpense,
    getExpenses
};
