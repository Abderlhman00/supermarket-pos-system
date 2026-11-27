const { get, all, run, transaction, logAudit, recordCashMovement } = require('../database/db');
const { toBoxesAndPieces, toTotalUnits, formatStockDisplay } = require('../utils/packagingUtils');

// Generate unique purchase invoice number
async function generatePurchaseNumber() {
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `PUR-${todayStr}-`;
    const last = await get(
        "SELECT invoice_number FROM purchases WHERE invoice_number LIKE ? ORDER BY id DESC LIMIT 1",
        [`${prefix}%`]
    );

    let nextSeq = 1;
    if (last && last.invoice_number) {
        const parts = last.invoice_number.split('-');
        const lastSeq = parseInt(parts[2], 10);
        if (!isNaN(lastSeq)) nextSeq = lastSeq + 1;
    }
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

// Create Purchase Invoice
async function createPurchase(req, res) {
    const {
        supplierId,
        supplierInvoiceNo,
        purchaseDate = new Date().toISOString().split('T')[0],
        items,
        discount = 0,
        paymentMethod = 'cash',
        paidAmount,
        notes
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, message: 'قائمة أصناف الشراء فارغة' });
    }

    try {
        let supplier = null;
        if (supplierId) {
            supplier = await get('SELECT * FROM suppliers WHERE id = ?', [supplierId]);
            if (!supplier) {
                return res.status(404).json({ success: false, message: 'المورد المحدد غير موجود' });
            }
        }

        let subtotal = 0;
        const verifiedItems = [];

        for (const item of items) {
            const product = await get('SELECT * FROM products WHERE id = ?', [item.productId]);
            if (!product) {
                return res.status(400).json({ success: false, message: `المنتج برقم ${item.productId} غير موجود` });
            }

            const unitsPerBox = product.units_per_box || 1;

            // Handle cartons/boxes + pieces input or direct quantity
            let qty = 0;
            if (item.boxes !== undefined || item.pieces !== undefined) {
                const b = Number(item.boxes) || 0;
                const p = Number(item.pieces) || 0;
                qty = toTotalUnits(b, p, unitsPerBox);
            } else {
                qty = Number(item.quantity) || 0;
            }

            // Handle unit cost from box cost or direct unit cost
            let unitCost = 0;
            if (item.boxCost !== undefined && Number(item.boxCost) > 0) {
                unitCost = parseFloat((Number(item.boxCost) / unitsPerBox).toFixed(2));
            } else if (item.unitCost !== undefined) {
                unitCost = Number(item.unitCost);
            } else {
                unitCost = product.cost_price || 0;
            }

            const itemDiscount = Number(item.discount) || 0;
            const lineTotal = (qty * unitCost) - itemDiscount;

            if (qty <= 0 || unitCost < 0) {
                return res.status(400).json({ success: false, message: `الكمية وسعر الشراء للمنتج "${product.name}" يجب أن يكونا أرقاماً موجبة` });
            }

            subtotal += lineTotal;
            verifiedItems.push({
                productId: product.id,
                name: product.name,
                currentStock: product.current_stock,
                oldAvgCost: product.avg_cost || product.cost_price || 0,
                qty,
                unitCost,
                itemDiscount,
                lineTotal,
                expiryDate: item.expiryDate || null,
                batchNumber: item.batchNumber || null
            });
        }

        const totalAmount = Math.max(0, subtotal - Number(discount));
        const paid = paidAmount !== undefined ? Number(paidAmount) : (paymentMethod === 'credit' ? 0 : totalAmount);
        const remaining = Math.max(0, totalAmount - paid);

        if (remaining > 0 && !supplier) {
            return res.status(400).json({ success: false, message: 'لا يمكن شراء بضاعة بالآجل دون تحديد المورد' });
        }

        const invoiceNumber = await generatePurchaseNumber();

        // Atomic Transaction
        const purchaseResult = await transaction(async (tx) => {
            // 1. Insert Purchase Invoice
            const insertPur = await tx.run(`
                INSERT INTO purchases (
                    invoice_number, supplier_id, supplier_invoice_no, purchase_date,
                    subtotal, discount, total_amount, paid_amount, remaining_amount,
                    payment_method, notes, user_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                invoiceNumber, supplier?.id || null, supplierInvoiceNo || null, purchaseDate,
                subtotal, Number(discount), totalAmount, paid, remaining,
                paymentMethod, notes || null, req.user?.id || null
            ]);

            const purchaseId = insertPur.lastID;

            // 2. Insert items, update inventory, and recalculate Weighted Average Cost
            for (const item of verifiedItems) {
                await tx.run(`
                    INSERT INTO purchase_items (
                        purchase_id, product_id, quantity, unit_cost, discount, total, expiry_date, batch_number
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                `, [
                    purchaseId, item.productId, item.qty, item.unitCost, item.itemDiscount, item.lineTotal,
                    item.expiryDate, item.batchNumber
                ]);

                // Calculate new weighted average cost
                const oldStock = Math.max(0, item.currentStock);
                const newStock = item.currentStock + item.qty;
                let newAvgCost = item.unitCost;
                if (oldStock > 0 && newStock > 0) {
                    newAvgCost = ((oldStock * item.oldAvgCost) + (item.qty * item.unitCost)) / newStock;
                }

                // Update product stock, latest cost_price, and avg_cost
                let updateProductSql = `
                    UPDATE products SET
                        current_stock = ?,
                        cost_price = ?,
                        avg_cost = ?,
                        updated_at = CURRENT_TIMESTAMP
                `;
                const updateParams = [newStock, item.unitCost, newAvgCost];

                if (item.expiryDate) {
                    updateProductSql += ', expiry_date = ?, has_expiry = 1';
                    updateParams.push(item.expiryDate);
                }

                updateProductSql += ' WHERE id = ?';
                updateParams.push(item.productId);

                await tx.run(updateProductSql, updateParams);

                // Record Stock Movement
                await tx.run(`
                    INSERT INTO stock_movements (
                        product_id, movement_type, quantity, previous_stock, new_stock, unit_cost,
                        reference_id, reference_type, notes, user_id
                    ) VALUES (?, 'PURCHASE', ?, ?, ?, ?, ?, 'PURCHASE', 'فاتورة مشتريات ${invoiceNumber}', ?)
                `, [
                    item.productId, item.qty, item.currentStock, newStock, item.unitCost,
                    purchaseId, req.user?.id || null
                ]);
            }

            // 3. Update Supplier balance if remaining > 0
            if (remaining > 0 && supplier) {
                const newSupplierBalance = supplier.balance + remaining;
                await tx.run('UPDATE suppliers SET balance = ? WHERE id = ?', [newSupplierBalance, supplier.id]);
            }

            // 4. Update Cash Vault if paid > 0 and cash payment
            if (paid > 0 && paymentMethod !== 'bank_transfer') {
                await recordCashMovement({
                    type: 'OUT',
                    source: 'PURCHASE_CASH',
                    amount: paid,
                    referenceId: purchaseId,
                    notes: `سداد مشتريات فاتورة ${invoiceNumber}`,
                    userId: req.user?.id || null
                }, tx);
            }

            return { purchaseId, invoiceNumber, totalAmount, paid, remaining };
        });

        res.status(201).json({
            success: true,
            message: 'تم تسجيل فاتورة المشتريات وتحديث المخزون ومتوسط التكلفة بنجاح',
            purchase: purchaseResult
        });
    } catch (err) {
        console.error('Create Purchase Error:', err);
        res.status(500).json({ success: false, message: 'فشل تسجيل فاتورة المشتريات: ' + err.message });
    }
}

// List Purchases
async function listPurchases(req, res) {
    const { supplierId, startDate, endDate, page = 1, limit = 50 } = req.query;

    try {
        let sql = `
            SELECT p.*, s.name as supplier_name, u.full_name as user_name
            FROM purchases p
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            LEFT JOIN users u ON p.user_id = u.id
            WHERE 1=1
        `;
        const params = [];

        if (supplierId) {
            sql += ' AND p.supplier_id = ?';
            params.push(supplierId);
        }
        if (startDate) {
            sql += ' AND date(p.purchase_date) >= date(?)';
            params.push(startDate);
        }
        if (endDate) {
            sql += ' AND date(p.purchase_date) <= date(?)';
            params.push(endDate);
        }

        sql += ' ORDER BY p.id DESC LIMIT ? OFFSET ?';
        params.push(Number(limit), (Number(page) - 1) * Number(limit));

        const purchases = await all(sql, params);
        res.json({ success: true, purchases });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Get Purchase Details
async function getPurchaseDetails(req, res) {
    const { id } = req.params;
    try {
        const purchase = await get(`
            SELECT p.*, s.name as supplier_name, s.phone as supplier_phone, u.full_name as user_name
            FROM purchases p
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            LEFT JOIN users u ON p.user_id = u.id
            WHERE p.id = ?
        `, [id]);

        if (!purchase) {
            return res.status(404).json({ success: false, message: 'فاتورة المشتريات غير موجودة' });
        }

        const items = await all(`
            SELECT pi.*, pr.name as product_name, pr.barcode, pr.unit, pr.packaging_type, pr.units_per_box
            FROM purchase_items pi
            JOIN products pr ON pi.product_id = pr.id
            WHERE pi.purchase_id = ?
        `, [purchase.id]);

        items.forEach(it => {
            const upb = it.units_per_box || 1;
            const { boxes, pieces } = toBoxesAndPieces(it.quantity, upb);
            it.boxes = boxes;
            it.pieces = pieces;
            it.packaging_display = formatStockDisplay(it.quantity, upb, it.packaging_type, it.unit);
        });

        res.json({ success: true, purchase, items });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Void / Cancel Purchase Invoice safely
async function cancelPurchase(req, res) {
    const { id } = req.params;
    const { reason = '' } = req.body;

    try {
        const purchase = await get('SELECT * FROM purchases WHERE id = ?', [id]);
        if (!purchase) return res.status(404).json({ success: false, message: 'فاتورة المشتريات غير موجودة' });
        if (purchase.status === 'cancelled') {
            return res.status(400).json({ success: false, message: 'هذه الفاتورة ملغاة بالفعل' });
        }

        await transaction(async (tx) => {
            const items = await tx.all('SELECT * FROM purchase_items WHERE purchase_id = ?', [purchase.id]);

            // 1. Reverse stock added by this purchase
            for (const item of items) {
                const prod = await tx.get('SELECT id, current_stock FROM products WHERE id = ?', [item.product_id]);
                if (prod) {
                    const newStock = Math.max(0, prod.current_stock - item.quantity);
                    await tx.run('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStock, prod.id]);
                    await tx.run(`
                        INSERT INTO stock_movements (product_id, movement_type, quantity, previous_stock, new_stock, notes, user_id)
                        VALUES (?, 'OUT', ?, ?, ?, ?, ?)
                    `, [prod.id, -item.quantity, prod.current_stock, newStock, `إلغاء فاتورة مشتريات ${purchase.invoice_number}`, req.user?.id || null]);
                }
            }

            // 2. Reverse cash paid if cash payment
            if (purchase.paid_amount > 0) {
                await recordCashMovement({
                    type: 'IN',
                    source: 'PURCHASE_CASH',
                    amount: purchase.paid_amount,
                    referenceId: purchase.id,
                    notes: `استرداد نقدي لإلغاء فاتورة المشتريات ${purchase.invoice_number}`,
                    userId: req.user?.id || null
                }, tx);
            }

            // 3. Reverse supplier debt
            if (purchase.supplier_id && purchase.remaining_amount > 0) {
                await tx.run('UPDATE suppliers SET balance = MAX(0, balance - ?) WHERE id = ?', [purchase.remaining_amount, purchase.supplier_id]);
            }

            // 4. Mark purchase as cancelled
            await tx.run("UPDATE purchases SET status = 'cancelled', notes = COALESCE(notes, '') || ? WHERE id = ?", [` [ملغاة: ${reason || 'إلغاء مشتريات'}]`, purchase.id]);
        });

        await logAudit({
            userId: req.user?.id,
            action: 'CANCEL_PURCHASE',
            entity: 'PURCHASES',
            entityId: purchase.id,
            details: { invoiceNumber: purchase.invoice_number, totalAmount: purchase.total_amount, reason },
            ip: req.ip
        });

        res.json({ success: true, message: `تم إلغاء فاتورة المشتريات ${purchase.invoice_number} وعكس أثرها على المخزون والخزينة بنجاح.` });
    } catch (err) {
        res.status(500).json({ success: false, message: 'فشل إلغاء فاتورة المشتريات: ' + err.message });
    }
}

module.exports = {
    createPurchase,
    listPurchases,
    getPurchaseDetails,
    cancelPurchase
};
