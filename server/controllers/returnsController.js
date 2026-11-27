const { get, all, run, transaction, logAudit, recordCashMovement } = require('../database/db');
const { toTotalUnits, toBoxesAndPieces, formatStockDisplay } = require('../utils/packagingUtils');

// Process Return (Customer or Supplier)
async function processReturn(req, res) {
    const {
        returnType, // 'CUSTOMER' or 'SUPPLIER'
        partyId,    // customerId or supplierId
        referenceInvoiceId,
        items,
        refundMethod = 'cash', // 'cash' or 'account_credit'
        reason,
        notes
    } = req.body;

    if (!returnType || !['CUSTOMER', 'SUPPLIER'].includes(returnType)) {
        return res.status(400).json({ success: false, message: 'نوع المرتجع غير صالح (عميل أو مورد)' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, message: 'قائمة الأصناف المرتجعة فارغة' });
    }

    try {
        let totalAmount = 0;
        const verifiedItems = [];

        for (const item of items) {
            const product = await get('SELECT * FROM products WHERE id = ?', [item.productId]);
            if (!product) return res.status(400).json({ success: false, message: `المنتج ${item.productId} غير موجود` });

            const upb = Math.max(1, Number(product.units_per_box) || 1);
            let qty = 0;
            if (item.boxes !== undefined || item.pieces !== undefined) {
                qty = toTotalUnits(Number(item.boxes) || 0, Number(item.pieces) || 0, upb);
            } else {
                qty = Number(item.quantity) || 0;
            }

            if (qty <= 0) continue;

            const price = Number(item.unitPrice) || 0;
            const lineTotal = qty * price;
            totalAmount += lineTotal;

            verifiedItems.push({
                productId: product.id,
                name: product.name,
                currentStock: product.current_stock,
                qty,
                price,
                costPrice: product.avg_cost || product.cost_price || 0,
                restock: item.restock !== false ? 1 : 0
            });
        }

        const returnNumber = `RET-${returnType.slice(0, 3)}-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

        const result = await transaction(async (tx) => {
            // 1. Insert Return Header
            const insertRet = await tx.run(`
                INSERT INTO returns (
                    return_number, return_type, party_id, reference_invoice_id,
                    return_date, total_amount, refund_method, reason, user_id
                ) VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?)
            `, [
                returnNumber, returnType, partyId || null, referenceInvoiceId || null,
                totalAmount, refundMethod, reason || null, req.user?.id || null
            ]);

            const returnId = insertRet.lastID;

            // 2. Process Items and update inventory
            for (const item of verifiedItems) {
                await tx.run(`
                    INSERT INTO return_items (
                        return_id, product_id, quantity, unit_price, unit_cost, restock
                    ) VALUES (?, ?, ?, ?, ?, ?)
                `, [returnId, item.productId, item.qty, item.price, item.costPrice, item.restock]);

                if (returnType === 'CUSTOMER') {
                    // Customer Return: Increase stock if restock is true
                    if (item.restock) {
                        const newStock = item.currentStock + item.qty;
                        await tx.run('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStock, item.productId]);
                        await tx.run(`
                            INSERT INTO stock_movements (
                                product_id, movement_type, quantity, previous_stock, new_stock,
                                unit_cost, reference_id, reference_type, notes, user_id
                            ) VALUES (?, 'RETURN_IN', ?, ?, ?, ?, ?, 'RETURN', 'مرتجع عميل ${returnNumber}', ?)
                        `, [item.productId, item.qty, item.currentStock, newStock, item.costPrice, returnId, req.user?.id || null]);
                    }
                } else if (returnType === 'SUPPLIER') {
                    // Supplier Return: Deduct stock
                    const newStock = item.currentStock - item.qty;
                    await tx.run('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStock, item.productId]);
                    await tx.run(`
                        INSERT INTO stock_movements (
                            product_id, movement_type, quantity, previous_stock, new_stock,
                            unit_cost, reference_id, reference_type, notes, user_id
                        ) VALUES (?, 'RETURN_OUT', ?, ?, ?, ?, ?, 'RETURN', 'مرتجع لمورد ${returnNumber}', ?)
                    `, [item.productId, -item.qty, item.currentStock, newStock, item.costPrice, returnId, req.user?.id || null]);
                }
            }

            // 3. Handle Financial Adjustments
            if (returnType === 'CUSTOMER') {
                if (partyId && refundMethod === 'account_credit') {
                    // Reduce customer receivable balance
                    const customer = await tx.get('SELECT current_balance FROM customers WHERE id = ?', [partyId]);
                    if (customer) {
                        const newBal = Math.max(0, customer.current_balance - totalAmount);
                        await tx.run('UPDATE customers SET current_balance = ? WHERE id = ?', [newBal, partyId]);
                    }
                } else if (refundMethod === 'cash') {
                    // Refund cash to customer from vault
                    await recordCashMovement({
                        type: 'OUT',
                        source: 'MANUAL_OUT',
                        amount: totalAmount,
                        referenceId: returnId,
                        notes: `رد نقدية مرتجع عميل (${returnNumber})`,
                        userId: req.user?.id || null
                    }, tx);
                }
            } else if (returnType === 'SUPPLIER') {
                if (partyId && refundMethod === 'account_credit') {
                    // Reduce our debt to supplier
                    const supplier = await tx.get('SELECT balance FROM suppliers WHERE id = ?', [partyId]);
                    if (supplier) {
                        const newBal = Math.max(0, supplier.balance - totalAmount);
                        await tx.run('UPDATE suppliers SET balance = ? WHERE id = ?', [newBal, partyId]);
                    }
                } else if (refundMethod === 'cash') {
                    // Receive cash from supplier into vault
                    await recordCashMovement({
                        type: 'IN',
                        source: 'MANUAL_IN',
                        amount: totalAmount,
                        referenceId: returnId,
                        notes: `استلام نقدية مرتجع لمورد (${returnNumber})`,
                        userId: req.user?.id || null
                    }, tx);
                }
            }

            return { returnId, returnNumber, totalAmount };
        });

        res.status(201).json({
            success: true,
            message: 'تم تسجيل المرتجع وتحديث المخزون والحسابات بنجاح',
            returnRecord: result
        });
    } catch (err) {
        console.error('Process return error:', err);
        res.status(500).json({ success: false, message: 'فشل معالجة المرتجع: ' + err.message });
    }
}

// List Returns
async function listReturns(req, res) {
    const { returnType, startDate, endDate } = req.query;

    try {
        let sql = `
            SELECT r.*, u.full_name as user_name,
                CASE 
                    WHEN r.return_type = 'CUSTOMER' THEN c.name 
                    WHEN r.return_type = 'SUPPLIER' THEN s.name 
                END as party_name
            FROM returns r
            LEFT JOIN customers c ON r.return_type = 'CUSTOMER' AND r.party_id = c.id
            LEFT JOIN suppliers s ON r.return_type = 'SUPPLIER' AND r.party_id = s.id
            LEFT JOIN users u ON r.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (returnType) {
            sql += ' AND r.return_type = ?';
            params.push(returnType);
        }
        if (startDate) {
            sql += ' AND date(r.return_date) >= date(?)';
            params.push(startDate);
        }
        if (endDate) {
            sql += ' AND date(r.return_date) <= date(?)';
            params.push(endDate);
        }

        sql += ' ORDER BY r.id DESC';
        const returnsList = await all(sql, params);
        res.json({ success: true, count: returnsList.length, returns: returnsList });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    processReturn,
    listReturns
};
