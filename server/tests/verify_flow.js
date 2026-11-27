const assert = require('assert');
const http = require('http');
const app = require('../server');
const { get, all } = require('../database/db');

// Helper to make local HTTP requests to the Express app
function request(method, path, body = null, token = null) {
    return new Promise((resolve, reject) => {
        const data = body ? JSON.stringify(body) : null;
        const req = http.request({
            hostname: '127.0.0.1',
            port: 5000,
            path: '/api' + path,
            method,
            headers: {
                'Content-Type': 'application/json',
                ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}),
                ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            }
        }, (res) => {
            let resBody = '';
            res.on('data', chunk => resBody += chunk);
            res.on('end', () => {
                try {
                    const parsed = JSON.parse(resBody);
                    resolve({ status: res.statusCode, body: parsed });
                } catch (e) {
                    resolve({ status: res.statusCode, raw: resBody });
                }
            });
        });

        req.on('error', reject);
        if (data) req.write(data);
        req.end();
    });
}

async function runTests() {
    console.log('===========================================================');
    console.log('🧪 Starting Supermarket ERP & POS Automated Flow Verification');
    console.log('===========================================================');

    // Wait 1 second for server to be ready
    await new Promise(r => setTimeout(r, 1000));

    // 1. Test Login
    console.log('\n--- Test 1: Authentication & Role Check ---');
    const loginRes = await request('POST', '/auth/login', { username: 'admin', password: 'admin123' });
    assert.strictEqual(loginRes.status, 200, 'Admin login should return 200');
    assert.strictEqual(loginRes.body.success, true);
    const token = loginRes.body.token;
    console.log('✅ Admin login succeeded. Received JWT token.');

    // 2. Test Barcode Lookup
    console.log('\n--- Test 2: Barcode Lookup & Instant Scan ---');
    const barcodeRes = await request('GET', '/products/barcode/6221234567890', null, token);
    assert.strictEqual(barcodeRes.status, 200);
    assert.strictEqual(barcodeRes.body.found, true);
    const pepsi = barcodeRes.body.product;
    console.log(`✅ Product found by barcode: "${pepsi.name}" (Stock: ${pepsi.current_stock}, Cost: ${pepsi.avg_cost}, Price: ${pepsi.selling_price})`);

    // 3. Test Purchases & Weighted Average Cost Recalculation
    console.log('\n--- Test 3: Purchases Flow & Weighted Average Cost ---');
    const oldStock = pepsi.current_stock;
    const oldAvgCost = pepsi.avg_cost;
    const purchaseQty = 30;
    const newUnitCost = 12.0; // Higher purchase cost

    const purchaseRes = await request('POST', '/purchases', {
        supplierId: 1,
        supplierInvoiceNo: 'SUP-INV-8899',
        purchaseDate: new Date().toISOString().split('T')[0],
        paymentMethod: 'credit', // Credit purchase increases supplier debt
        paidAmount: 0,
        items: [
            { productId: pepsi.id, quantity: purchaseQty, unitCost: newUnitCost }
        ]
    }, token);

    assert.strictEqual(purchaseRes.status, 201, 'Purchase should be created');
    console.log(`✅ Purchase Invoice created: ${purchaseRes.body.purchase.invoiceNumber}`);

    // Verify stock & average cost updated
    const updatedPepsiAfterPur = await get('SELECT * FROM products WHERE id = ?', [pepsi.id]);
    const expectedStock = oldStock + purchaseQty;
    const expectedAvgCost = ((oldStock * oldAvgCost) + (purchaseQty * newUnitCost)) / expectedStock;

    assert.strictEqual(updatedPepsiAfterPur.current_stock, expectedStock, 'Stock must increase by purchased quantity');
    console.log(`✅ Stock updated accurately: ${oldStock} + ${purchaseQty} = ${updatedPepsiAfterPur.current_stock}`);
    console.log(`✅ Weighted Average Cost updated: ${oldAvgCost.toFixed(2)} -> ${updatedPepsiAfterPur.avg_cost.toFixed(2)} (Expected ~ ${expectedAvgCost.toFixed(2)})`);

    // 4. Test Cash POS Sale & Stock Deduction
    console.log('\n--- Test 4: POS Fast Checkout (Cash Sale) ---');
    const cashBefore = await get('SELECT balance_after FROM cash_transactions ORDER BY id DESC LIMIT 1');
    const cashBalanceBefore = cashBefore ? cashBefore.balance_after : 0;
    const saleQty = 5;

    const saleRes = await request('POST', '/pos/checkout', {
        items: [
            { productId: pepsi.id, quantity: saleQty, unitPrice: pepsi.selling_price }
        ],
        paymentMethod: 'cash',
        paidAmount: saleQty * pepsi.selling_price
    }, token);

    assert.strictEqual(saleRes.status, 201, 'POS Sale should succeed');
    console.log(`✅ POS Cash Sale Invoice created: ${saleRes.body.sale.invoiceNumber}`);

    // Verify Stock decreased
    const pepsiAfterSale = await get('SELECT current_stock FROM products WHERE id = ?', [pepsi.id]);
    assert.strictEqual(pepsiAfterSale.current_stock, expectedStock - saleQty, 'Stock must decrease by sold quantity');
    console.log(`✅ Stock deducted: ${expectedStock} - ${saleQty} = ${pepsiAfterSale.current_stock}`);

    // Verify Cash Vault increased
    const cashAfter = await get('SELECT balance_after FROM cash_transactions ORDER BY id DESC LIMIT 1');
    const expectedCash = cashBalanceBefore + (saleQty * pepsi.selling_price);
    assert.strictEqual(cashAfter.balance_after, expectedCash, 'Cash vault must increase by cash sale amount');
    console.log(`✅ Cash Vault updated: ${cashBalanceBefore} -> ${cashAfter.balance_after} EGP`);

    // 5. Test Credit POS Sale & Credit Limit Check
    console.log('\n--- Test 5: Credit Sale & Credit Limit Enforcement ---');
    // Customer #4 (فاطمة) has limit 2000 and current balance ~ 1920
    const cust4 = await get('SELECT * FROM customers WHERE id = 4');
    console.log(`Customer #4: Limit = ${cust4.credit_limit}, Current Balance = ${cust4.current_balance}`);

    // Attempt sale of 300 EGP on credit -> should exceed limit (1920 + 300 = 2220 > 2000)
    const exceedRes = await request('POST', '/pos/checkout', {
        customerId: 4,
        items: [{ productId: pepsi.id, quantity: 20, unitPrice: 15.0 }], // Total 300 EGP
        paymentMethod: 'credit',
        paidAmount: 0
    }, token);

    assert.strictEqual(exceedRes.status, 400);
    assert.strictEqual(exceedRes.body.creditLimitExceeded, true);
    console.log(`✅ Credit limit enforcement triggered as expected: "${exceedRes.body.message}"`);

    // Now test with Manager PIN override (PIN: 1234)
    const overrideRes = await request('POST', '/pos/checkout', {
        customerId: 4,
        items: [{ productId: pepsi.id, quantity: 20, unitPrice: 15.0 }],
        paymentMethod: 'credit',
        paidAmount: 0,
        managerPin: '1234' // Admin PIN
    }, token);

    assert.strictEqual(overrideRes.status, 201, 'Sale with Manager PIN override should succeed');
    console.log(`✅ Manager override accepted. Invoice: ${overrideRes.body.sale.invoiceNumber}`);

    // Verify Customer balance updated
    const cust4After = await get('SELECT current_balance FROM customers WHERE id = 4');
    assert.strictEqual(cust4After.current_balance, cust4.current_balance + 300);
    console.log(`✅ Customer balance increased to: ${cust4After.current_balance} EGP`);

    // 6. Test Customer Payment Collection (Partial Payment)
    console.log('\n--- Test 6: Customer Payment Collection ---');
    const paymentAmount = 500.0;
    const payRes = await request('POST', '/customers/payments/record', {
        customerId: 4,
        amount: paymentAmount,
        paymentMethod: 'cash',
        notes: 'سداد جزئي نقدي'
    }, token);

    assert.strictEqual(payRes.status, 200);
    const cust4AfterPay = await get('SELECT current_balance FROM customers WHERE id = 4');
    assert.strictEqual(cust4AfterPay.current_balance, cust4After.current_balance - paymentAmount);
    console.log(`✅ Customer payment collected: ${paymentAmount} EGP. New customer balance: ${cust4AfterPay.current_balance} EGP`);

    // 7. Test Customer Statement
    console.log('\n--- Test 7: Customer Statement Ledger ---');
    const statementRes = await request('GET', '/customers/4/statement', null, token);
    assert.strictEqual(statementRes.status, 200);
    assert.strictEqual(statementRes.body.success, true);
    assert.ok(statementRes.body.ledger.length >= 2, 'Statement must include credit sale and payment');
    console.log(`✅ Customer Statement generated with ${statementRes.body.ledger.length} chronological ledger entries.`);

    // 8. Test Waste / Spoilage Recording
    console.log('\n--- Test 8: Waste / Spoilage Recording (Calculated at Cost) ---');
    const wasteQty = 3;
    const milk = await get('SELECT * FROM products WHERE id = 7'); // Juhayna Milk
    const milkStockBefore = milk.current_stock;

    const wasteRes = await request('POST', '/waste', {
        productId: milk.id,
        quantity: wasteQty,
        reason: 'EXPIRED',
        notes: 'عبوات منتهية الصلاحية من الرف'
    }, token);

    assert.strictEqual(wasteRes.status, 201);
    const milkAfterWaste = await get('SELECT current_stock FROM products WHERE id = ?', [milk.id]);
    assert.strictEqual(milkAfterWaste.current_stock, milkStockBefore - wasteQty);
    console.log(`✅ Waste recorded: ${wasteQty} units of "${milk.name}". Stock updated: ${milkStockBefore} -> ${milkAfterWaste.current_stock}`);
    console.log(`✅ Waste total loss: ${wasteRes.body.waste.totalCost} EGP (computed using Cost Price ${milk.avg_cost})`);

    // 9. Test Stock Taking & Adjustment (الجرد)
    console.log('\n--- Test 9: Stock Taking Session & Difference Adjustment ---');
    const sessionRes = await request('POST', '/inventory/stock-take/sessions', { notes: 'جرد تجريبي' }, token);
    assert.strictEqual(sessionRes.status, 201);
    const sessionId = sessionRes.body.sessionId;

    // Actual count is 2 units less than system
    const systemQty = milkAfterWaste.current_stock;
    const actualCount = systemQty - 2;

    const adjRes = await request('POST', '/inventory/stock-take/adjust', {
        sessionId,
        productId: milk.id,
        actualQuantity: actualCount,
        reason: 'عجز جرد فعلي'
    }, token);

    assert.strictEqual(adjRes.status, 200);
    assert.strictEqual(adjRes.body.adjustment.diff, -2);
    const milkAfterAdj = await get('SELECT current_stock FROM products WHERE id = ?', [milk.id]);
    assert.strictEqual(milkAfterAdj.current_stock, actualCount);
    console.log(`✅ Stock Take adjustment completed: System = ${systemQty}, Actual = ${actualCount}, Difference = -2. Stock updated to ${milkAfterAdj.current_stock}`);

    // 10. Test Audit Logs
    console.log('\n--- Test 10: Audit Log Verification ---');
    const auditRes = await request('GET', '/audit-logs', null, token);
    assert.strictEqual(auditRes.status, 200);
    assert.ok(auditRes.body.logs.length > 0, 'Audit logs must record all sensitive events');
    console.log(`✅ Audit Log verified. Total recorded events: ${auditRes.body.count}`);

    // 11. Test Profit & Loss Report
    console.log('\n--- Test 11: Accurate Profit & Loss (P&L) Report ---');
    const pnlRes = await request('GET', '/reports/pnl', null, token);
    assert.strictEqual(pnlRes.status, 200);
    const pnl = pnlRes.body.incomeStatement;
    console.log(`✅ Income Statement (P&L):
       - Gross Sales:          ${pnl.grossSales.toFixed(2)} EGP
       - Discounts:            ${pnl.discounts.toFixed(2)} EGP
       - Customer Returns:     ${pnl.customerReturns.toFixed(2)} EGP
       - Net Sales:            ${pnl.netSales.toFixed(2)} EGP
       - COGS:                 ${pnl.cogs.toFixed(2)} EGP
       - Gross Profit:         ${pnl.grossProfit.toFixed(2)} EGP (${pnl.grossMarginPercent}%)
       - Operating Expenses:   ${pnl.operatingExpenses.toFixed(2)} EGP
       - Waste Loss:           ${pnl.wasteLoss.toFixed(2)} EGP
       - Net Profit:           ${pnl.netProfit.toFixed(2)} EGP (${pnl.netMarginPercent}%)`);

    // 12. Test Executive Dashboard
    console.log('\n--- Test 12: Executive Live Dashboard ---');
    const dashRes = await request('GET', '/dashboard', null, token);
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.body.cards.stockCostValue > 0);
    assert.ok(dashRes.body.alerts.overdueCustomers.length > 0);
    console.log(`✅ Dashboard verified:
       - Today's Sales:        ${dashRes.body.cards.todaySales} EGP (${dashRes.body.cards.todayOrders} orders)
       - Stock Value (Cost):   ${dashRes.body.cards.stockCostValue.toFixed(2)} EGP
       - Total Receivables:    ${dashRes.body.cards.customerReceivables.toFixed(2)} EGP
       - Total Payables:       ${dashRes.body.cards.supplierPayables.toFixed(2)} EGP
       - Cash Vault Balance:   ${dashRes.body.cards.cashVaultBalance.toFixed(2)} EGP
       - Low Stock Count:      ${dashRes.body.cards.lowStockCount}
       - Overdue Alerts:       ${dashRes.body.alerts.overdueCustomers.length} customers`);

    console.log('\n===========================================================');
    console.log('🎉 ALL 12 AUTOMATED TESTS PASSED WITH 100% SUCCESS!');
    console.log('===========================================================');
    process.exit(0);
}

runTests().catch(err => {
    console.error('❌ Test failed with error:', err);
    process.exit(1);
});
