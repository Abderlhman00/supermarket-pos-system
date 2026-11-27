const { get, all, run, transaction, logAudit } = require('../database/db');
const { toTotalUnits, toBoxesAndPieces, formatStockDisplay } = require('../utils/packagingUtils');

// Record Waste / Spoilage
async function recordWaste(req, res) {
    const { productId, quantity, boxes, pieces, reason = 'DAMAGED', wasteDate = new Date().toISOString(), notes } = req.body;

    if (!productId) {
        return res.status(400).json({ success: false, message: 'يرجى تحديد الصنف' });
    }

    try {
        const product = await get('SELECT * FROM products WHERE id = ?', [productId]);
        if (!product) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });

        const upb = Math.max(1, Number(product.units_per_box) || 1);
        let qty = 0;
        if (boxes !== undefined || pieces !== undefined) {
            qty = toTotalUnits(Number(boxes) || 0, Number(pieces) || 0, upb);
        } else if (quantity !== undefined) {
            qty = Number(quantity);
        }

        if (qty <= 0) {
            return res.status(400).json({ success: false, message: 'يرجى إدخال كمية تالفة صحيحة أكبر من صفر' });
        }
        // Calculate waste based on purchase COST, never selling price!
        const unitCost = product.avg_cost || product.cost_price || 0;
        const totalCost = qty * unitCost;

        const recordNumber = `WST-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

        const result = await transaction(async (tx) => {
            // 1. Insert Waste Record
            const insertWaste = await tx.run(`
                INSERT INTO waste_records (
                    record_number, product_id, quantity, unit_cost, total_cost,
                    reason, waste_date, notes, user_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                recordNumber, product.id, qty, unitCost, totalCost,
                reason, wasteDate, notes || null, req.user?.id || null
            ]);

            const wasteId = insertWaste.lastID;

            // 2. Deduct Stock
            const newStock = product.current_stock - qty;
            await tx.run('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStock, product.id]);

            // 3. Record Stock Movement
            await tx.run(`
                INSERT INTO stock_movements (
                    product_id, movement_type, quantity, previous_stock, new_stock,
                    unit_cost, reference_id, reference_type, notes, user_id
                ) VALUES (?, 'WASTE', ?, ?, ?, ?, ?, 'WASTE', 'تسجيل هدر/تالف ${recordNumber}', ?)
            `, [
                product.id, -qty, product.current_stock, newStock, unitCost,
                wasteId, req.user?.id || null
            ]);

            return { wasteId, recordNumber, totalCost, newStock };
        });

        await logAudit({
            userId: req.user?.id,
            action: 'RECORD_WASTE',
            entity: 'PRODUCTS',
            entityId: product.id,
            details: {
                productName: product.name,
                qty,
                unitCost,
                totalCost,
                reason
            },
            ip: req.ip
        });

        res.status(201).json({
            success: true,
            message: 'تم تسجيل الهدر والتالف وخصمه من المخزون بنجاح',
            waste: result
        });
    } catch (err) {
        console.error('Record waste error:', err);
        res.status(500).json({ success: false, message: 'فشل تسجيل التالف: ' + err.message });
    }
}

// List Waste Records with analytics
async function listWasteRecords(req, res) {
    const { startDate, endDate, reason, productId } = req.query;

    try {
        let sql = `
            SELECT w.*, p.name as product_name, p.barcode, p.unit, c.name as category_name, u.full_name as user_name
            FROM waste_records w
            JOIN products p ON w.product_id = p.id
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN users u ON w.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (startDate) {
            sql += ' AND date(w.waste_date) >= date(?)';
            params.push(startDate);
        }
        if (endDate) {
            sql += ' AND date(w.waste_date) <= date(?)';
            params.push(endDate);
        }
        if (reason) {
            sql += ' AND w.reason = ?';
            params.push(reason);
        }
        if (productId) {
            sql += ' AND w.product_id = ?';
            params.push(productId);
        }

        sql += ' ORDER BY w.id DESC';
        const records = await all(sql, params);

        // Calculate summary
        const summary = await get(`
            SELECT 
                COUNT(*) as count,
                COALESCE(SUM(quantity), 0) as total_qty,
                COALESCE(SUM(total_cost), 0) as total_cost_value
            FROM waste_records
        `);

        // Group by Reason
        const byReason = await all(`
            SELECT reason, COUNT(*) as count, SUM(total_cost) as total_cost
            FROM waste_records
            GROUP BY reason
            ORDER BY total_cost DESC
        `);

        res.json({
            success: true,
            count: records.length,
            summary: {
                totalRecords: summary.count,
                totalUnitsWasted: summary.total_qty,
                totalWasteCost: summary.total_cost_value
            },
            byReason,
            records
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    recordWaste,
    listWasteRecords
};
