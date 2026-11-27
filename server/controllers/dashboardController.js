const { get, all } = require('../database/db');

// Main Supermarket Live Executive Dashboard
async function getDashboardData(req, res) {
    try {
        const todaySales = await get(`
            SELECT 
                COUNT(*) as orders_count,
                COALESCE(SUM(total_amount), 0) as total_amount,
                COALESCE(SUM(profit), 0) as total_profit
            FROM sales
            WHERE date(sale_date) = date('now') AND status != 'cancelled'
        `);

        // Yesterday Sales for trend comparison
        const yesterdaySales = await get(`
            SELECT 
                COUNT(*) as orders_count,
                COALESCE(SUM(total_amount), 0) as total_amount,
                COALESCE(SUM(profit), 0) as total_profit
            FROM sales
            WHERE date(sale_date) = date('now', '-1 day') AND status != 'cancelled'
        `);

        const todayGrowthPct = yesterdaySales.total_amount > 0
            ? Number((((todaySales.total_amount - yesterdaySales.total_amount) / yesterdaySales.total_amount) * 100).toFixed(1))
            : (todaySales.total_amount > 0 ? 100 : 0);

        const monthSales = await get(`
            SELECT 
                COUNT(*) as orders_count,
                COALESCE(SUM(total_amount), 0) as total_amount,
                COALESCE(SUM(profit), 0) as total_profit
            FROM sales
            WHERE strftime('%Y-%m', sale_date) = strftime('%Y-%m', 'now') AND status != 'cancelled'
        `);

        // Week Sales
        const weekSales = await get(`
            SELECT 
                COUNT(*) as orders_count,
                COALESCE(SUM(total_amount), 0) as total_amount,
                COALESCE(SUM(profit), 0) as total_profit
            FROM sales
            WHERE date(sale_date) >= date('now', '-6 days') AND status != 'cancelled'
        `);

        // Year Sales (مبيعات السنة بالكامل)
        const yearSales = await get(`
            SELECT 
                COUNT(*) as orders_count,
                COALESCE(SUM(total_amount), 0) as total_amount,
                COALESCE(SUM(profit), 0) as total_profit
            FROM sales
            WHERE strftime('%Y', sale_date) = strftime('%Y', 'now') AND status != 'cancelled'
        `);

        // Month Expenses & Waste
        const monthExpenses = await get(`
            SELECT COALESCE(SUM(amount), 0) as total
            FROM expenses
            WHERE strftime('%Y-%m', expense_date) = strftime('%Y-%m', 'now')
        `);

        const monthWaste = await get(`
            SELECT COALESCE(SUM(total_cost), 0) as total
            FROM waste_records
            WHERE strftime('%Y-%m', waste_date) = strftime('%Y-%m', 'now')
        `);

        const monthGrossProfit = monthSales.total_profit;
        const monthNetProfit = monthGrossProfit - monthExpenses.total - monthWaste.total;

        // Year Expenses & Waste (مصروفات وهدر السنة)
        const yearExpenses = await get(`
            SELECT COALESCE(SUM(amount), 0) as total
            FROM expenses
            WHERE strftime('%Y', expense_date) = strftime('%Y', 'now')
        `);

        const yearWaste = await get(`
            SELECT COALESCE(SUM(total_cost), 0) as total
            FROM waste_records
            WHERE strftime('%Y', waste_date) = strftime('%Y', 'now')
        `);

        const yearGrossProfit = yearSales.total_profit;
        const yearNetProfit = yearGrossProfit - yearExpenses.total - yearWaste.total;

        // Monthly Breakdown for all months of the current year (مبيعات وأرباح كل شهر في السنة)
        const monthlyBreakdown = await all(`
            SELECT 
                strftime('%Y-%m', sale_date) as month,
                strftime('%m', sale_date) as month_num,
                COUNT(*) as orders_count,
                COALESCE(SUM(total_amount), 0) as total_amount,
                COALESCE(SUM(profit), 0) as total_profit
            FROM sales
            WHERE strftime('%Y', sale_date) = strftime('%Y', 'now') AND status != 'cancelled'
            GROUP BY strftime('%Y-%m', sale_date)
            ORDER BY month ASC
        `);

        // 2. Inventory Valuation & Alert Counts
        const inventoryStats = await get(`
            SELECT 
                COALESCE(SUM(current_stock * avg_cost), 0) as stock_cost_value,
                COALESCE(SUM(current_stock * selling_price), 0) as stock_retail_value,
                SUM(CASE WHEN current_stock <= min_stock THEN 1 ELSE 0 END) as low_stock_count,
                SUM(CASE WHEN has_expiry = 1 AND expiry_date IS NOT NULL AND expiry_date >= date('now') AND expiry_date <= date('now', '+30 days') THEN 1 ELSE 0 END) as near_expiry_count,
                SUM(CASE WHEN has_expiry = 1 AND expiry_date IS NOT NULL AND expiry_date < date('now') THEN 1 ELSE 0 END) as expired_count
            FROM products
            WHERE is_active = 1
        `);

        // 3. Receivables & Credit Stats
        const customerReceivables = await get(`
            SELECT 
                COALESCE(SUM(current_balance), 0) as total_receivables
            FROM customers
            WHERE is_active = 1
        `);

        const overdueStats = await get(`
            SELECT 
                COALESCE(SUM(remaining_amount), 0) as overdue_amount,
                COUNT(*) as overdue_count
            FROM sales
            WHERE remaining_amount > 0 AND due_date < date('now')
        `);

        const dueTodayStats = await get(`
            SELECT 
                COALESCE(SUM(remaining_amount), 0) as due_today_amount,
                COUNT(*) as due_today_count
            FROM sales
            WHERE remaining_amount > 0 AND due_date = date('now')
        `);

        const due7DaysStats = await get(`
            SELECT 
                COALESCE(SUM(remaining_amount), 0) as due_7days_amount,
                COUNT(*) as due_7days_count
            FROM sales
            WHERE remaining_amount > 0 AND due_date > date('now') AND due_date <= date('now', '+7 days')
        `);

        // 4. Payables (Suppliers)
        const supplierPayables = await get(`
            SELECT COALESCE(SUM(balance), 0) as total_payables
            FROM suppliers
            WHERE is_active = 1
        `);

        // 5. Total Waste
        const totalWasteAll = await get(`
            SELECT COALESCE(SUM(total_cost), 0) as total_waste_value
            FROM waste_records
        `);

        // 6. Cash Vault
        const lastCashTx = await get('SELECT balance_after FROM cash_transactions ORDER BY id DESC LIMIT 1');
        const cashVaultBalance = lastCashTx ? lastCashTx.balance_after : 0.0;

        // 7. Charts Data
        // Daily Sales & Profit over last 7 days
        const dailyTrends = await all(`
            SELECT 
                date(sale_date) as date,
                COALESCE(SUM(total_amount), 0) as sales,
                COALESCE(SUM(profit), 0) as profit,
                COUNT(*) as count
            FROM sales
            WHERE date(sale_date) >= date('now', '-6 days')
            GROUP BY date(sale_date)
            ORDER BY date(sale_date) ASC
        `);

        // Category breakdown
        const categorySales = await all(`
            SELECT 
                COALESCE(c.name, 'أخرى') as category_name,
                SUM(si.subtotal) as total_amount
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            LEFT JOIN categories c ON p.category_id = c.id
            GROUP BY c.id
            ORDER BY total_amount DESC
            LIMIT 6
        `);

        // Top 5 Best Selling Products
        const topSelling = await all(`
            SELECT 
                p.id, p.name, p.barcode,
                SUM(si.quantity) as total_qty,
                SUM(si.subtotal) as total_revenue
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            GROUP BY p.id
            ORDER BY total_qty DESC
            LIMIT 5
        `);

        // Top 5 Most Profitable Products
        const topProfitable = await all(`
            SELECT 
                p.id, p.name, p.barcode,
                SUM(si.subtotal - (si.quantity * si.cost_price)) as total_profit
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            GROUP BY p.id
            ORDER BY total_profit DESC
            LIMIT 5
        `);

        // Top 5 Highest Waste Products
        const topWaste = await all(`
            SELECT 
                p.name, SUM(w.quantity) as qty, SUM(w.total_cost) as cost
            FROM waste_records w
            JOIN products p ON w.product_id = p.id
            GROUP BY p.id
            ORDER BY cost DESC
            LIMIT 5
        `);

        // 8. Actionable Alerts
        // Alert: Overdue Customers
        const overdueCustomersAlert = await all(`
            SELECT 
                c.id, c.name, c.phone, c.current_balance,
                CAST(julianday('now') - julianday(MIN(s.due_date)) AS INTEGER) as max_days_overdue
            FROM customers c
            JOIN sales s ON c.id = s.customer_id
            WHERE s.remaining_amount > 0 AND s.due_date < date('now')
            GROUP BY c.id
            LIMIT 5
        `);

        // Alert: Customers Exceeded Credit Limit
        const creditLimitAlert = await all(`
            SELECT id, name, phone, credit_limit, current_balance, (current_balance - credit_limit) as excess
            FROM customers
            WHERE credit_limit > 0 AND current_balance > credit_limit
            LIMIT 5
        `);

        // Alert: Low Stock Items
        const lowStockAlert = await all(`
            SELECT id, name, barcode, current_stock, min_stock, unit
            FROM products
            WHERE is_active = 1 AND current_stock <= min_stock
            ORDER BY current_stock ASC
            LIMIT 8
        `);

        // Alert: Near Expiry Items (Next 30 days)
        const nearExpiryAlert = await all(`
            SELECT id, name, barcode, current_stock, expiry_date,
                   CAST(julianday(expiry_date) - julianday('now') AS INTEGER) as days_remaining
            FROM products
            WHERE is_active = 1 AND has_expiry = 1 AND expiry_date >= date('now') AND expiry_date <= date('now', '+30 days')
            ORDER BY expiry_date ASC
            LIMIT 5
        `);

        // Alert: Unreconciled Stock Take Discrepancies
        const stockDiscrepancyAlert = await all(`
            SELECT sa.*, p.name as product_name
            FROM stock_adjustments sa
            JOIN products p ON sa.product_id = p.id
            ORDER BY sa.id DESC
            LIMIT 5
        `);

        res.json({
            success: true,
            cards: {
                todaySales: todaySales.total_amount,
                todayOrders: todaySales.orders_count,
                todayProfit: todaySales.total_profit,
                yesterdaySales: yesterdaySales.total_amount,
                yesterdayOrders: yesterdaySales.orders_count,
                todayGrowthPct,
                weekSales: weekSales.total_amount,
                weekOrders: weekSales.orders_count,
                weekProfit: weekSales.total_profit,
                monthSales: monthSales.total_amount,
                monthOrders: monthSales.orders_count,
                monthGrossProfit,
                monthNetProfit,
                monthExpenses: monthExpenses.total,
                monthWaste: monthWaste.total,
                yearSales: yearSales.total_amount,
                yearOrders: yearSales.orders_count,
                yearGrossProfit,
                yearNetProfit,
                yearExpenses: yearExpenses.total,
                yearWaste: yearWaste.total,
                stockCostValue: inventoryStats.stock_cost_value,
                stockRetailValue: inventoryStats.stock_retail_value,
                totalCapital: (Number(inventoryStats.stock_cost_value) || 0) + (Number(customerReceivables.total_receivables) || 0),
                customerReceivables: customerReceivables.total_receivables,
                overdueAmount: overdueStats.overdue_amount,
                overdueCount: overdueStats.overdue_count,
                dueTodayAmount: dueTodayStats.due_today_amount,
                due7DaysAmount: due7DaysStats.due_7days_amount,
                supplierPayables: supplierPayables.total_payables,
                totalWasteCost: totalWasteAll.total_waste_value,
                lowStockCount: inventoryStats.low_stock_count,
                nearExpiryCount: inventoryStats.near_expiry_count,
                expiredCount: inventoryStats.expired_count,
                cashVaultBalance
            },
            charts: {
                dailyTrends,
                monthlyBreakdown,
                categorySales,
                topSelling,
                topProfitable,
                topWaste
            },
            alerts: {
                overdueCustomers: overdueCustomersAlert,
                creditLimitExceeded: creditLimitAlert,
                lowStock: lowStockAlert,
                nearExpiry: nearExpiryAlert,
                stockDiscrepancies: stockDiscrepancyAlert
            }
        });
    } catch (err) {
        console.error('Dashboard error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getDashboardData
};
