const { get, all } = require('../database/db');
const { toBoxesAndPieces, formatStockDisplay } = require('../utils/packagingUtils');

// Income Statement / Profit & Loss (P&L) Report
async function getProfitAndLoss(req, res) {
    const { startDate, endDate } = req.query;

    try {
        let dateCondition = "WHERE status != 'cancelled'";
        const params = [];
        if (startDate && endDate) {
            dateCondition += ' AND date(sale_date) >= date(?) AND date(sale_date) <= date(?)';
            params.push(startDate, endDate);
        } else if (startDate) {
            dateCondition += ' AND date(sale_date) >= date(?)';
            params.push(startDate);
        } else if (endDate) {
            dateCondition += ' AND date(sale_date) <= date(?)';
            params.push(endDate);
        }

        // 1. Sales & COGS
        const salesData = await get(`
            SELECT 
                COUNT(*) as total_orders,
                COALESCE(SUM(subtotal), 0) as gross_sales,
                COALESCE(SUM(discount), 0) as total_discounts,
                COALESCE(SUM(total_amount), 0) as net_sales_revenue,
                COALESCE(SUM(total_cost), 0) as total_cogs
            FROM sales
            ${dateCondition}
        `, params);

        // 2. Customer Returns
        let retDateCondition = '';
        const retParams = [];
        if (startDate && endDate) {
            retDateCondition = 'WHERE return_type = "CUSTOMER" AND date(return_date) >= date(?) AND date(return_date) <= date(?)';
            retParams.push(startDate, endDate);
        } else {
            retDateCondition = 'WHERE return_type = "CUSTOMER"';
        }

        const returnsData = await get(`
            SELECT COALESCE(SUM(total_amount), 0) as customer_returns
            FROM returns
            ${retDateCondition}
        `, retParams);

        // 3. Operating Expenses
        let expDateCondition = '';
        const expParams = [];
        if (startDate && endDate) {
            expDateCondition = 'WHERE date(expense_date) >= date(?) AND date(expense_date) <= date(?)';
            expParams.push(startDate, endDate);
        }

        const expensesData = await get(`
            SELECT COALESCE(SUM(amount), 0) as total_operating_expenses
            FROM expenses
            ${expDateCondition}
        `, expParams);

        // 4. Waste & Spoilage Loss
        let wasteDateCondition = '';
        const wasteParams = [];
        if (startDate && endDate) {
            wasteDateCondition = 'WHERE date(waste_date) >= date(?) AND date(waste_date) <= date(?)';
            wasteParams.push(startDate, endDate);
        }

        const wasteData = await get(`
            SELECT COALESCE(SUM(total_cost), 0) as total_waste_loss
            FROM waste_records
            ${wasteDateCondition}
        `, wasteParams);

        // Accurate Accounting Calculations:
        const grossSales = salesData.gross_sales;
        const discounts = salesData.total_discounts;
        const customerReturns = returnsData.customer_returns;
        const netSales = Math.max(0, grossSales - discounts - customerReturns);
        const cogs = salesData.total_cogs;
        const grossProfit = netSales - cogs;
        const operatingExpenses = expensesData.total_operating_expenses;
        const wasteLoss = wasteData.total_waste_loss;
        const netProfit = grossProfit - operatingExpenses - wasteLoss;
        const grossMarginPercent = netSales > 0 ? ((grossProfit / netSales) * 100).toFixed(2) : 0;
        const netMarginPercent = netSales > 0 ? ((netProfit / netSales) * 100).toFixed(2) : 0;

        res.json({
            success: true,
            period: { startDate: startDate || 'All time', endDate: endDate || 'All time' },
            incomeStatement: {
                totalOrders: salesData.total_orders,
                grossSales,
                discounts,
                customerReturns,
                netSales,
                cogs,
                grossProfit,
                grossMarginPercent: Number(grossMarginPercent),
                operatingExpenses,
                wasteLoss,
                netProfit,
                netMarginPercent: Number(netMarginPercent)
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Sales by Product Report
async function getSalesByProduct(req, res) {
    const { startDate, endDate, limit = 20 } = req.query;

    try {
        let sql = `
            SELECT 
                p.id as product_id,
                p.name as product_name,
                p.barcode,
                c.name as category_name,
                SUM(si.quantity) as total_qty_sold,
                SUM(si.subtotal) as total_revenue,
                SUM(si.quantity * si.cost_price) as total_cost,
                SUM(si.subtotal - (si.quantity * si.cost_price)) as profit
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE 1=1
        `;
        const params = [];
        if (startDate) {
            sql += ' AND date(s.sale_date) >= date(?)';
            params.push(startDate);
        }
        if (endDate) {
            sql += ' AND date(s.sale_date) <= date(?)';
            params.push(endDate);
        }

        sql += `
            GROUP BY p.id
            ORDER BY total_revenue DESC
            LIMIT ?
        `;
        params.push(Number(limit));

        const products = await all(sql, params);
        res.json({ success: true, count: products.length, products });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Sales by Category Report
async function getSalesByCategory(req, res) {
    const { startDate, endDate } = req.query;

    try {
        let sql = `
            SELECT 
                COALESCE(c.name, 'بدون تصنيف') as category_name,
                COUNT(DISTINCT s.id) as invoice_count,
                SUM(si.quantity) as total_units_sold,
                SUM(si.subtotal) as total_revenue,
                SUM(si.subtotal - (si.quantity * si.cost_price)) as category_profit
            FROM sale_items si
            JOIN sales s ON si.sale_id = s.id
            JOIN products p ON si.product_id = p.id
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE 1=1
        `;
        const params = [];
        if (startDate) {
            sql += ' AND date(s.sale_date) >= date(?)';
            params.push(startDate);
        }
        if (endDate) {
            sql += ' AND date(s.sale_date) <= date(?)';
            params.push(endDate);
        }

        sql += ' GROUP BY c.id ORDER BY total_revenue DESC';
        const categories = await all(sql, params);
        res.json({ success: true, categories });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Daily Operations & Stock/Finance Reconciliation (المطابقة والتقفيل اليومي الشامل)
async function getDailyReconciliation(req, res) {
    const { date: targetDate = new Date().toISOString().slice(0, 10) } = req.query;

    try {
        // 1. Sales on date
        const sales = await get(`
            SELECT 
                COUNT(*) as orders_count,
                COALESCE(SUM(total_amount), 0) as total_sales,
                COALESCE(SUM(paid_amount), 0) as cash_sales,
                COALESCE(SUM(remaining_amount), 0) as credit_sales,
                COALESCE(SUM(total_cost), 0) as cogs,
                COALESCE(SUM(profit), 0) as gross_profit
            FROM sales 
            WHERE date(sale_date) = date(?) AND status != 'cancelled'
        `, [targetDate]);

        // 2. Purchases on date
        const purchases = await get(`
            SELECT 
                COUNT(*) as count,
                COALESCE(SUM(total_amount), 0) as total_purchases,
                COALESCE(SUM(paid_amount), 0) as paid_purchases,
                COALESCE(SUM(remaining_amount), 0) as credit_purchases
            FROM purchases 
            WHERE date(purchase_date) = date(?) AND status != 'cancelled'
        `, [targetDate]);

        // 3. Customer Payments collected on date
        const customerPayments = await get(`
            SELECT COALESCE(SUM(amount), 0) as total_collected
            FROM customer_payments 
            WHERE date(payment_date) = date(?)
        `, [targetDate]);

        // 4. Supplier Payments made on date
        const supplierPayments = await get(`
            SELECT COALESCE(SUM(amount), 0) as total_paid_to_suppliers
            FROM supplier_payments 
            WHERE date(payment_date) = date(?)
        `, [targetDate]);

        // 5. Customer Returns on date
        const customerReturns = await get(`
            SELECT COALESCE(SUM(total_amount), 0) as total_amount
            FROM returns 
            WHERE return_type = 'CUSTOMER' AND date(return_date) = date(?)
        `, [targetDate]);

        // 6. Supplier Returns on date
        const supplierReturns = await get(`
            SELECT COALESCE(SUM(total_amount), 0) as total_amount
            FROM returns 
            WHERE return_type = 'SUPPLIER' AND date(return_date) = date(?)
        `, [targetDate]);

        // 7. Waste on date
        const waste = await get(`
            SELECT 
                COUNT(*) as records_count,
                COALESCE(SUM(total_cost), 0) as total_waste_cost
            FROM waste_records 
            WHERE date(waste_date) = date(?)
        `, [targetDate]);

        // 8. Operating Expenses on date
        const expenses = await get(`
            SELECT COALESCE(SUM(amount), 0) as total_expenses
            FROM expenses 
            WHERE date(expense_date) = date(?)
        `, [targetDate]);

        // 9. Stock Adjustments / Stocktake on date
        const adjustments = await get(`
            SELECT 
                COUNT(*) as count,
                COALESCE(SUM(difference), 0) as net_diff_units,
                COALESCE(SUM(total_variance_value), 0) as net_variance_value
            FROM stock_adjustments 
            WHERE date(created_at) = date(?)
        `, [targetDate]);

        // 10. Cash Movement summary on date
        const cashSummary = await get(`
            SELECT 
                COALESCE(SUM(CASE WHEN flow_type = 'IN' THEN amount ELSE 0 END), 0) as total_in,
                COALESCE(SUM(CASE WHEN flow_type = 'OUT' THEN amount ELSE 0 END), 0) as total_out
            FROM cash_movements 
            WHERE date(created_at) = date(?)
        `, [targetDate]);

        // 11. Per-product movements for this date (Detailed ledger for reconciliation)
        const productMovements = await all(`
            SELECT 
                p.id as product_id,
                p.name as product_name,
                p.barcode,
                p.unit,
                p.packaging_type,
                p.units_per_box,
                p.current_stock,
                COALESCE(SUM(CASE WHEN sm.movement_type = 'PURCHASE' THEN sm.quantity ELSE 0 END), 0) as purchased_qty,
                COALESCE(SUM(CASE WHEN sm.movement_type = 'SALE' THEN ABS(sm.quantity) ELSE 0 END), 0) as sold_qty,
                COALESCE(SUM(CASE WHEN sm.movement_type = 'RETURN_IN' THEN sm.quantity ELSE 0 END), 0) as returned_in_qty,
                COALESCE(SUM(CASE WHEN sm.movement_type = 'RETURN_OUT' THEN ABS(sm.quantity) ELSE 0 END), 0) as returned_out_qty,
                COALESCE(SUM(CASE WHEN sm.movement_type = 'WASTE' THEN ABS(sm.quantity) ELSE 0 END), 0) as waste_qty,
                COALESCE(SUM(CASE WHEN sm.movement_type = 'ADJUSTMENT' THEN sm.quantity ELSE 0 END), 0) as adjustment_qty
            FROM products p
            JOIN stock_movements sm ON p.id = sm.product_id
            WHERE date(sm.created_at) = date(?)
            GROUP BY p.id
            ORDER BY p.name ASC
        `, [targetDate]);

        // Enriched product movements with packaging breakdown
        const enrichedProductMovements = productMovements.map(item => {
            const upb = Math.max(1, Number(item.units_per_box) || 1);
            const netChange = (item.purchased_qty + item.returned_in_qty + item.adjustment_qty) - (item.sold_qty + item.returned_out_qty + item.waste_qty);
            const curBreakdown = toBoxesAndPieces(item.current_stock, upb);

            return {
                ...item,
                net_change_units: netChange,
                current_stock_boxes: curBreakdown.boxes,
                current_stock_pieces: curBreakdown.pieces,
                stock_display: formatStockDisplay(item.current_stock, upb, item.packaging_type, item.unit)
            };
        });

        // Net Profit Calculation
        const grossProfit = sales.gross_profit - customerReturns.total_amount;
        const netProfit = grossProfit - expenses.total_expenses - waste.total_waste_cost;

        res.json({
            success: true,
            date: targetDate,
            summary: {
                sales: {
                    total: sales.total_sales,
                    cash: sales.cash_sales,
                    credit: sales.credit_sales,
                    cogs: sales.cogs,
                    grossProfit: sales.gross_profit,
                    ordersCount: sales.orders_count
                },
                purchases: {
                    total: purchases.total_purchases,
                    paid: purchases.paid_purchases,
                    credit: purchases.credit_purchases,
                    count: purchases.count
                },
                cashFlow: {
                    salesCashIn: sales.cash_sales,
                    customerCollectionsIn: customerPayments.total_collected,
                    totalIn: cashSummary.total_in,
                    purchasesPaidOut: purchases.paid_purchases,
                    supplierPaymentsOut: supplierPayments.total_paid_to_suppliers,
                    expensesOut: expenses.total_expenses,
                    totalOut: cashSummary.total_out,
                    netCashChange: cashSummary.total_in - cashSummary.total_out
                },
                credit: {
                    newReceivables: sales.credit_sales,
                    collectedReceivables: customerPayments.total_collected,
                    newPayables: purchases.credit_purchases,
                    paidPayables: supplierPayments.total_paid_to_suppliers
                },
                inventoryActivity: {
                    wasteCost: waste.total_waste_cost,
                    wasteCount: waste.records_count,
                    adjustmentsCount: adjustments.count,
                    netAdjustmentUnits: adjustments.net_diff_units,
                    netVarianceValue: adjustments.net_variance_value
                },
                profitability: {
                    grossProfit,
                    operatingExpenses: expenses.total_expenses,
                    wasteLoss: waste.total_waste_cost,
                    netProfit
                }
            },
            productMovements: enrichedProductMovements
        });
    } catch (err) {
        console.error('Daily reconciliation error:', err);
        res.status(500).json({ success: false, message: 'فشل تقرير التقفيل اليومي: ' + err.message });
    }
}

module.exports = {
    getProfitAndLoss,
    getSalesByProduct,
    getSalesByCategory,
    getDailyReconciliation
};

