const { get, all, run, transaction, logAudit } = require('../database/db');
const { toBoxesAndPieces, toTotalUnits, formatStockDisplay } = require('../utils/packagingUtils');

// Get Inventory Summary & Valuation
async function getInventorySummary(req, res) {
    try {
        const stats = await get(`
            SELECT 
                COUNT(*) as total_items,
                COALESCE(SUM(current_stock), 0) as total_units,
                COALESCE(SUM(current_stock * avg_cost), 0) as total_cost_value,
                COALESCE(SUM(current_stock * selling_price), 0) as total_retail_value,
                SUM(CASE WHEN current_stock <= min_stock THEN 1 ELSE 0 END) as low_stock_count,
                SUM(CASE WHEN has_expiry = 1 AND expiry_date IS NOT NULL AND expiry_date < date('now') THEN 1 ELSE 0 END) as expired_count,
                SUM(CASE WHEN has_expiry = 1 AND expiry_date IS NOT NULL AND expiry_date >= date('now') AND expiry_date <= date('now', '+30 days') THEN 1 ELSE 0 END) as near_expiry_count
            FROM products
            WHERE is_active = 1
        `);

        // Customer Credit Debt & Active Receivables (ديون العملاء الآجلة)
        const creditStats = await get(`
            SELECT 
                COALESCE(SUM(current_balance), 0) as total_customer_debt,
                COUNT(CASE WHEN current_balance > 0 THEN 1 END) as debtor_customers_count
            FROM customers
            WHERE is_active = 1
        `);

        // Credit Sales metrics
        const creditSalesStats = await get(`
            SELECT 
                COALESCE(SUM(remaining_amount), 0) as total_unpaid_credit,
                COALESCE(SUM(total_amount), 0) as total_credit_invoices_amount,
                COUNT(*) as credit_invoices_count
            FROM sales 
            WHERE (payment_method = 'credit' OR remaining_amount > 0) AND status != 'cancelled'
        `);

        const totalCostValue = Number(stats.total_cost_value) || 0;
        const totalRetailValue = Number(stats.total_retail_value) || 0;
        const totalCustomerDebt = Number(creditStats?.total_customer_debt) || 0;

        res.json({
            success: true,
            summary: {
                totalProducts: stats.total_items,
                totalUnits: stats.total_units,
                totalCostValue,
                totalRetailValue,
                potentialGrossProfit: totalRetailValue - totalCostValue,
                lowStockCount: stats.low_stock_count,
                expiredCount: stats.expired_count,
                nearExpiryCount: stats.near_expiry_count,
                // Linked Credit Debt & Inventory Valuation (حساب الآجل مع الجرد الفعلي)
                totalCustomerDebt,
                debtorCustomersCount: creditStats?.debtor_customers_count || 0,
                totalInventoryWithDebt: totalCostValue + totalCustomerDebt, // رأس المال الفعلي = بضاعة المخزن بسعر التكلفة + ديون العملاء
                totalInventoryRetailWithDebt: totalRetailValue + totalCustomerDebt, // القيمة البيعية الإجمالية = بضاعة بسعر البيع + ديون العملاء
                totalUnpaidCreditSales: creditSalesStats?.total_unpaid_credit || 0,
                creditInvoicesCount: creditSalesStats?.credit_invoices_count || 0
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Get Stock Movements Ledger
async function getStockMovements(req, res) {
    const { productId, movementType, startDate, endDate, page = 1, limit = 50 } = req.query;

    try {
        let sql = `
            SELECT sm.*, p.name as product_name, p.barcode, p.unit, p.packaging_type, p.units_per_box, u.full_name as user_name
            FROM stock_movements sm
            JOIN products p ON sm.product_id = p.id
            LEFT JOIN users u ON sm.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (productId) {
            sql += ' AND sm.product_id = ?';
            params.push(productId);
        }
        if (movementType) {
            sql += ' AND sm.movement_type = ?';
            params.push(movementType);
        }
        if (startDate) {
            sql += ' AND date(sm.created_at) >= date(?)';
            params.push(startDate);
        }
        if (endDate) {
            sql += ' AND date(sm.created_at) <= date(?)';
            params.push(endDate);
        }

        sql += ' ORDER BY sm.id DESC LIMIT ? OFFSET ?';
        params.push(Number(limit), (Number(page) - 1) * Number(limit));

        const movements = await all(sql, params);

        movements.forEach(m => {
            const upb = m.units_per_box || 1;
            m.packaging_display = formatStockDisplay(m.quantity, upb, m.packaging_type, m.unit);
            m.new_stock_display = formatStockDisplay(m.new_stock, upb, m.packaging_type, m.unit);
        });

        res.json({ success: true, count: movements.length, movements });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Start New Stock Taking Session
async function createStockTakeSession(req, res) {
    const { notes } = req.body;
    const sessionCode = `ST-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;

    try {
        const result = await run(`
            INSERT INTO stock_take_sessions (session_code, start_date, status, notes, user_id)
            VALUES (?, CURRENT_TIMESTAMP, 'open', ?, ?)
        `, [sessionCode, notes || null, req.user?.id || null]);

        res.status(201).json({
            success: true,
            message: 'تم بدء جلسة جرد جديدة',
            sessionId: result.lastID,
            sessionCode
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Record Single Stock Adjustment
async function recordStockAdjustment(req, res) {
    const { sessionId, productId, actualQuantity, actualBoxes, actualPieces, reason = 'تسوية جرد دوري', notes } = req.body;

    if (!productId) {
        return res.status(400).json({ success: false, message: 'المنتج مطلوب' });
    }

    try {
        const product = await get('SELECT * FROM products WHERE id = ?', [productId]);
        if (!product) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });

        const upb = product.units_per_box || 1;

        // Calculate actual total pieces
        let actual = 0;
        if (actualBoxes !== undefined || actualPieces !== undefined) {
            actual = toTotalUnits(Number(actualBoxes) || 0, Number(actualPieces) || 0, upb);
        } else if (actualQuantity !== undefined) {
            actual = Number(actualQuantity);
        } else {
            return res.status(400).json({ success: false, message: 'يرجى إدخال الكمية الفعلية (كراتين أو قطع)' });
        }

        const system = product.current_stock;
        const diff = actual - system;
        const unitCost = product.avg_cost || product.cost_price || 0;
        const varianceValue = diff * unitCost;

        const result = await transaction(async (tx) => {
            // 1. Insert Stock Adjustment
            const insertAdj = await tx.run(`
                INSERT INTO stock_adjustments (
                    session_id, product_id, system_quantity, actual_quantity,
                    difference, unit_cost, total_variance_value, reason, user_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                sessionId || null, product.id, system, actual, diff, unitCost, varianceValue,
                reason, req.user?.id || null
            ]);

            // 2. Update Product Stock
            await tx.run('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [actual, product.id]);

            // 3. Record Stock Movement
            await tx.run(`
                INSERT INTO stock_movements (
                    product_id, movement_type, quantity, previous_stock, new_stock,
                    unit_cost, reference_id, reference_type, notes, user_id
                ) VALUES (?, 'ADJUSTMENT', ?, ?, ?, ?, ?, 'STOCK_TAKE', ?, ?)
            `, [
                product.id, diff, system, actual, unitCost, insertAdj.lastID,
                `تسوية جرد: ${reason} (الفرق: ${diff} قطعة)`, req.user?.id || null
            ]);

            return { adjustmentId: insertAdj.lastID, system, actual, diff, varianceValue };
        });

        await logAudit({
            userId: req.user?.id,
            action: 'STOCK_ADJUSTMENT',
            entity: 'PRODUCTS',
            entityId: product.id,
            details: {
                productName: product.name,
                systemStock: system,
                actualStock: actual,
                difference: diff,
                varianceValue,
                reason
            },
            ip: req.ip
        });

        const actualBreakdown = toBoxesAndPieces(actual, upb);
        const systemBreakdown = toBoxesAndPieces(system, upb);

        res.json({
            success: true,
            message: 'تم تسوية رصيد المنتج وتحديث المخزون بنجاح',
            adjustment: {
                ...result,
                productName: product.name,
                unitsPerBox: upb,
                packagingType: product.packaging_type,
                actualBoxes: actualBreakdown.boxes,
                actualPieces: actualBreakdown.pieces,
                systemBoxes: systemBreakdown.boxes,
                systemPieces: systemBreakdown.pieces,
                displayDiff: `${diff > 0 ? '+' : ''}${diff} ${product.unit}`
            }
        });
    } catch (err) {
        console.error('Stock adjustment error:', err);
        res.status(500).json({ success: false, message: 'فشل تسوية الرصيد: ' + err.message });
    }
}

// Batch Stock Adjustments (Save multiple counted products in one click)
async function batchStockAdjustments(req, res) {
    const { sessionId, adjustments, reason = 'جرد شامل' } = req.body;

    if (!adjustments || !Array.isArray(adjustments) || adjustments.length === 0) {
        return res.status(400).json({ success: false, message: 'لا توجد بيانات تسوية مرسلة' });
    }

    try {
        const results = [];

        await transaction(async (tx) => {
            for (const adj of adjustments) {
                const product = await tx.get('SELECT * FROM products WHERE id = ?', [adj.productId]);
                if (!product) continue;

                const upb = product.units_per_box || 1;
                let actual = 0;
                if (adj.actualBoxes !== undefined || adj.actualPieces !== undefined) {
                    actual = toTotalUnits(Number(adj.actualBoxes) || 0, Number(adj.actualPieces) || 0, upb);
                } else if (adj.actualQuantity !== undefined) {
                    actual = Number(adj.actualQuantity);
                } else {
                    continue;
                }

                const system = product.current_stock;
                const diff = actual - system;
                const unitCost = product.avg_cost || product.cost_price || 0;
                const varianceValue = diff * unitCost;

                // 1. Insert Adjustment
                const ins = await tx.run(`
                    INSERT INTO stock_adjustments (
                        session_id, product_id, system_quantity, actual_quantity,
                        difference, unit_cost, total_variance_value, reason, user_id
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    sessionId || null, product.id, system, actual, diff, unitCost, varianceValue,
                    adj.reason || reason, req.user?.id || null
                ]);

                // 2. Update Product
                await tx.run('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [actual, product.id]);

                // 3. Record Movement
                await tx.run(`
                    INSERT INTO stock_movements (
                        product_id, movement_type, quantity, previous_stock, new_stock,
                        unit_cost, reference_id, reference_type, notes, user_id
                    ) VALUES (?, 'ADJUSTMENT', ?, ?, ?, ?, ?, 'STOCK_TAKE', ?, ?)
                `, [
                    product.id, diff, system, actual, unitCost, ins.lastID,
                    `تسوية جرد شامل: ${adj.reason || reason}`, req.user?.id || null
                ]);

                results.push({
                    productId: product.id,
                    name: product.name,
                    system,
                    actual,
                    diff,
                    varianceValue
                });
            }
        });

        await logAudit({
            userId: req.user?.id,
            action: 'BATCH_STOCK_ADJUSTMENT',
            entity: 'STOCK_TAKE',
            entityId: sessionId || null,
            details: { count: results.length, totalVariance: results.reduce((sum, r) => sum + r.varianceValue, 0) },
            ip: req.ip
        });

        res.json({
            success: true,
            message: `تم اعتماد وتسوية جرد ${results.length} صنف بنجاح`,
            adjustments: results
        });
    } catch (err) {
        console.error('Batch stock adjustment error:', err);
        res.status(500).json({ success: false, message: 'فشل اعتماد التسويات: ' + err.message });
    }
}

// Get Stock Take Adjustments List
async function getStockAdjustments(req, res) {
    const { sessionId } = req.query;

    try {
        let sql = `
            SELECT sa.*, p.name as product_name, p.barcode, p.unit, p.packaging_type, p.units_per_box, u.full_name as user_name
            FROM stock_adjustments sa
            JOIN products p ON sa.product_id = p.id
            LEFT JOIN users u ON sa.user_id = u.id
            WHERE 1=1
        `;
        const params = [];
        if (sessionId) {
            sql += ' AND sa.session_id = ?';
            params.push(sessionId);
        }

        sql += ' ORDER BY sa.id DESC';
        const adjustments = await all(sql, params);

        adjustments.forEach(sa => {
            const upb = sa.units_per_box || 1;
            const pType = sa.packaging_type || 'كرتونة';
            sa.system_display = formatStockDisplay(sa.system_quantity, upb, pType, sa.unit);
            sa.actual_display = formatStockDisplay(sa.actual_quantity, upb, pType, sa.unit);
            sa.diff_display = `${sa.difference > 0 ? '+' : ''}${sa.difference} ${sa.unit}`;
        });

        res.json({ success: true, count: adjustments.length, adjustments });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Close Stock Take Session
async function closeStockTakeSession(req, res) {
    const { id } = req.params;
    try {
        await run("UPDATE stock_take_sessions SET status = 'completed', completed_at = CURRENT_TIMESTAMP WHERE id = ?", [id]);
        res.json({ success: true, message: 'تم إغلاق جلسة الجرد بنجاح' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getInventorySummary,
    getStockMovements,
    createStockTakeSession,
    recordStockAdjustment,
    batchStockAdjustments,
    getStockAdjustments,
    closeStockTakeSession
};
