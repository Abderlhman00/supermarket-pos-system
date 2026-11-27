const { run, get, all, recordCashMovement } = require('./db');

async function cleanData() {
    console.log('--- Cleaning Dummy Data & Resetting to Fresh Supermarket State ---');

    // 1. Delete all past sales & items
    await run('DELETE FROM sale_items');
    await run('DELETE FROM sales');

    // 2. Delete customer payments & returns
    await run('DELETE FROM customer_payments');
    await run('DELETE FROM return_items');
    await run('DELETE FROM returns');

    // 3. Delete waste & expenses
    await run('DELETE FROM waste_records');
    await run('DELETE FROM expenses');

    // 4. Delete stock adjustments & sessions
    await run('DELETE FROM stock_adjustments');
    await run('DELETE FROM stock_take_sessions');

    // 5. Delete purchases & purchase items
    await run('DELETE FROM purchase_items');
    await run('DELETE FROM purchases');

    // 6. Delete all dummy customers, keep ONLY one generic walk-in cash customer
    await run('DELETE FROM customers');
    await run(`
        INSERT INTO customers (id, name, phone, address, credit_limit, payment_terms_days, current_balance, notes)
        VALUES (1, 'عميل نقدي عام (زبون المحل)', '0000000000', 'مشتريات نقدية بالدرج', 0, 0, 0.0, 'حساب افتراضي للزبائن النقديين بدون ديون')
    `);

    // 7. Reset supplier balances to 0.0
    await run('UPDATE suppliers SET balance = 0.0');

    // 8. Clean cash transactions completely to 0.00 EGP (no default cash)
    await run('DELETE FROM cash_transactions');

    // 9. Reset product stock to 0 so Total Stock Value = 0.00 EGP
    await run('UPDATE products SET current_stock = 0');
    await run('DELETE FROM stock_movements');

    // 10. Reset audit logs
    await run('DELETE FROM audit_logs');
    await run(`
        INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
        VALUES (1, 'SYSTEM_RESET', 'SYSTEM', 1, 'تم تصفير النظام بالكامل: رصيد الخزينة = 0، قيمة المخزون = 0، المبيعات = 0، الديون = 0')
    `);

    console.log('✅ Database is now 100% clean and fresh:');
    console.log(' - Customers: 0 dummy customers (only generic walk-in cash customer with 0.00 EGP balance)');
    console.log(' - Debts: 0.00 EGP');
    console.log(' - Overdue invoices: 0');
    console.log(' - Sales: 0');
    console.log(' - Ready for real supermarket operations!');
}

if (require.main === module) {
    cleanData().then(() => {
        process.exit(0);
    }).catch(err => {
        console.error('Clean failed:', err);
        process.exit(1);
    });
}

module.exports = cleanData;
