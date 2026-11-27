const { run, get, all, logAudit } = require('../database/db');

// Completely reset / zero-out supermarket data to a fresh blank-slate
async function resetSystemData(req, res) {
    const { wipeProducts = false } = req.body;

    if (req.user?.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'هذه العملية الحساسة تتطلب صلاحية مدير النظام (Admin)' });
    }

    try {
        // 1. Sales & items
        await run('DELETE FROM sale_items');
        await run('DELETE FROM sales');

        // 2. Customer payments & returns
        await run('DELETE FROM customer_payments');
        await run('DELETE FROM return_items');
        await run('DELETE FROM returns');

        // 3. Waste & Expenses
        await run('DELETE FROM waste_records');
        await run('DELETE FROM expenses');

        // 4. Stock adjustments & sessions
        await run('DELETE FROM stock_adjustments');
        await run('DELETE FROM stock_take_sessions');

        // 5. Purchases & items
        await run('DELETE FROM purchase_items');
        await run('DELETE FROM purchases');

        // 6. Cash transactions - completely empty (0.00 EGP)
        await run('DELETE FROM cash_transactions');

        // 7. Customers: clean dummy customers, only keep walk-in cash customer with 0 balance
        await run('DELETE FROM customers');
        await run(`
            INSERT INTO customers (id, name, phone, address, credit_limit, payment_terms_days, current_balance, notes)
            VALUES (1, 'عميل نقدي عام (زبون المحل)', '0000000000', 'مبيعات نقدية فورية بالدرج', 0, 0, 0.0, 'حساب افتراضي للزبائن بدون ديون')
        `);

        // 8. Suppliers: reset all balances to 0.00 EGP
        await run('UPDATE suppliers SET balance = 0.0');

        // 9. Stock movements: clear
        await run('DELETE FROM stock_movements');

        // 10. Products stock: set to 0.00 EGP value or wipe completely
        if (wipeProducts) {
            await run('DELETE FROM product_barcodes');
            await run('DELETE FROM products');
        } else {
            await run('UPDATE products SET current_stock = 0');
        }

        // 11. Audit log
        await run('DELETE FROM audit_logs');
        await logAudit({
            userId: req.user?.id || 1,
            action: 'SYSTEM_PURGE_ZERO',
            entity: 'SYSTEM',
            entityId: 1,
            details: { message: 'تم تصفير النظام بالكامل: رصيد الخزينة = 0، قيمة المخزون = 0، المبيعات = 0، الديون = 0' }
        });

        res.json({
            success: true,
            message: 'تم تصفير النظام بالكامل بنجاح! جميع الأرصدة (الخزينة، المخزون، الديون، المبيعات) أصبحت 0.00 ج.م.'
        });
    } catch (err) {
        console.error('Reset system error:', err);
        res.status(500).json({ success: false, message: 'فشل تصفير النظام: ' + err.message });
    }
}

module.exports = {
    resetSystemData
};
