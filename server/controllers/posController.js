const { get, all, run, transaction, logAudit, recordCashMovement } = require('../database/db');
const { verifyManagerPin } = require('../middleware/auth');

// Generate unique invoice number
async function generateInvoiceNumber() {
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = `INV-${todayStr}-`;
    const lastInvoice = await get(
        "SELECT invoice_number FROM sales WHERE invoice_number LIKE ? ORDER BY id DESC LIMIT 1",
        [`${prefix}%`]
    );

    let nextSeq = 1;
    if (lastInvoice && lastInvoice.invoice_number) {
        const parts = lastInvoice.invoice_number.split('-');
        const lastSeq = parseInt(parts[2], 10);
        if (!isNaN(lastSeq)) {
            nextSeq = lastSeq + 1;
        }
    }
    return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

// Create New Sale (POS Checkout)
async function checkout(req, res) {
    const {
        customerId,
        items,
        discount = 0,
        tax = 0,
        paymentMethod = 'cash',
        paidAmount,
        managerPin, // optional override PIN
        notes
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, message: 'سلة البيع فارغة' });
    }

    try {
        let customer = null;
        if (customerId) {
            customer = await get('SELECT * FROM customers WHERE id = ?', [customerId]);
            if (!customer) {
                return res.status(404).json({ success: false, message: 'العميل المحدد غير موجود' });
            }
        }

        // Calculate totals and verify items
        let subtotal = 0;
        let totalCost = 0;
        const verifiedItems = [];

        for (const item of items) {
            const product = await get('SELECT * FROM products WHERE id = ? AND is_active = 1', [item.productId]);
            if (!product) {
                return res.status(400).json({
                    success: false,
                    message: `المنتج برقم ${item.productId} غير متوفر أو غير مفعل`
                });
            }

            const unitsPerBox = Math.max(1, Number(product.units_per_box) || 1);
            const isBoxSale = item.unitType === 'box' || item.unitType === 'carton';

            let qty = Number(item.quantity) || 1;
            let unitPrice = item.unitPrice !== undefined ? Number(item.unitPrice) : product.selling_price;

            if (isBoxSale) {
                // If sold by box, quantity in base units is (boxes * unitsPerBox)
                const boxesCount = qty;
                qty = boxesCount * unitsPerBox;
                // If price was passed per box, convert unitPrice to per base unit
                if (item.boxPrice !== undefined) {
                    unitPrice = parseFloat((Number(item.boxPrice) / unitsPerBox).toFixed(2));
                }
            }

            const itemDiscount = Number(item.discount) || 0;
            const lineTotal = (qty * unitPrice) - itemDiscount;

            // Use the product's current weighted average cost
            const costPrice = product.avg_cost || product.cost_price || 0;
            const lineCost = qty * costPrice;

            subtotal += lineTotal;
            totalCost += lineCost;

            verifiedItems.push({
                productId: product.id,
                name: product.name,
                currentStock: product.current_stock,
                unitsPerBox,
                packagingType: product.packaging_type,
                unitName: isBoxSale ? product.packaging_type : product.unit,
                isBoxSale,
                qty,
                unitPrice,
                costPrice,
                itemDiscount,
                lineTotal
            });
        }

        const totalAmount = Math.max(0, subtotal - Number(discount) + Number(tax));
        let paid = paidAmount !== undefined ? Number(paidAmount) : (paymentMethod === 'credit' ? 0 : totalAmount);
        let remaining = Math.max(0, totalAmount - paid);

        let saleStatus = 'paid';
        if (remaining > 0) {
            saleStatus = paid > 0 ? 'partial' : 'credit';
            if (!customer) {
                return res.status(400).json({
                    success: false,
                    message: 'لا يمكن إتمام عملية بيع آجل أو جزئي دون تحديد العميل'
                });
            }

            // Check Credit Limit
            const projectedBalance = customer.current_balance + remaining;
            if (customer.credit_limit > 0 && projectedBalance > customer.credit_limit) {
                // If over limit, verify manager override PIN
                const authorizedManager = await verifyManagerPin(managerPin);
                if (!authorizedManager) {
                    return res.status(400).json({
                        success: false,
                        creditLimitExceeded: true,
                        message: `تجاوز الحد الائتماني للعميل! الحد: ${customer.credit_limit} ج.م، الرصيد الحالي: ${customer.current_balance} ج.م، الرصيد المتوقع: ${projectedBalance} ج.م. يلزم إدخال رمز PIN للمدير للموافقة على التجاوز.`,
                        currentBalance: customer.current_balance,
                        creditLimit: customer.credit_limit,
                        projectedBalance
                    });
                } else {
                    await logAudit({
                        userId: authorizedManager.id,
                        action: 'OVERRIDE_CREDIT_LIMIT',
                        entity: 'CUSTOMERS',
                        entityId: customer.id,
                        details: {
                            customerId: customer.id,
                            customerName: customer.name,
                            creditLimit: customer.credit_limit,
                            oldBalance: customer.current_balance,
                            newBalance: projectedBalance,
                            manager: authorizedManager.full_name
                        },
                        ip: req.ip
                    });
                }
            }
        }

        const invoiceNumber = await generateInvoiceNumber();
        const profit = (totalAmount) - totalCost;

        // Calculate Due Date for credit sales
        let dueDate = null;
        if (remaining > 0 && customer) {
            const terms = customer.payment_terms_days || 30;
            const d = new Date();
            d.setDate(d.getDate() + terms);
            dueDate = d.toISOString().split('T')[0];
        }

        // Execute Sale atomically in transaction
        const saleResult = await transaction(async (tx) => {
            // 1. Insert Sale record
            const insertSale = await tx.run(`
                INSERT INTO sales (
                    invoice_number, sale_date, customer_id, subtotal, discount, tax,
                    total_amount, paid_amount, remaining_amount, total_cost, profit,
                    payment_method, due_date, status, user_id, notes
                ) VALUES (?, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                invoiceNumber, customer?.id || null, subtotal, Number(discount), Number(tax),
                totalAmount, paid, remaining, totalCost, profit,
                paymentMethod, dueDate, saleStatus, req.user?.id || null, notes || null
            ]);

            const saleId = insertSale.lastID;

            // 2. Insert Sale Items & update stock & record stock movements
            for (const item of verifiedItems) {
                await tx.run(`
                    INSERT INTO sale_items (
                        sale_id, product_id, quantity, unit_price, cost_price, discount, subtotal
                    ) VALUES (?, ?, ?, ?, ?, ?, ?)
                `, [
                    saleId, item.productId, item.qty, item.unitPrice, item.costPrice, item.itemDiscount, item.lineTotal
                ]);

                // Update product stock
                const newStock = item.currentStock - item.qty;
                await tx.run('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStock, item.productId]);

                // Record Stock Movement
                await tx.run(`
                    INSERT INTO stock_movements (
                        product_id, movement_type, quantity, previous_stock, new_stock, unit_cost, reference_id, reference_type, notes, user_id
                    ) VALUES (?, 'SALE', ?, ?, ?, ?, ?, 'SALE', 'فاتورة مبيعات ${invoiceNumber}', ?)
                `, [
                    item.productId, -item.qty, item.currentStock, newStock, item.costPrice, saleId, req.user?.id || null
                ]);
            }

            // 3. Update Customer Balance if credit or remaining > 0
            if (remaining > 0 && customer) {
                const newCustomerBalance = customer.current_balance + remaining;
                await tx.run('UPDATE customers SET current_balance = ? WHERE id = ?', [newCustomerBalance, customer.id]);
            }

            // 4. Update Cash Drawer if paid > 0 and payment is cash
            if (paid > 0 && paymentMethod !== 'card_online') {
                await recordCashMovement({
                    type: 'IN',
                    source: 'SALE_CASH',
                    amount: paid,
                    referenceId: saleId,
                    notes: `مبيعات نقدية فاتورة ${invoiceNumber}`,
                    userId: req.user?.id || null
                }, tx);
            }

            return { saleId, invoiceNumber, totalAmount, paid, remaining, profit };
        });

        res.status(201).json({
            success: true,
            message: 'تم تسجيل فاتورة البيع بنجاح',
            sale: saleResult
        });
    } catch (err) {
        console.error('POS Checkout Error:', err);
        res.status(500).json({ success: false, message: 'فشل إتمام عملية البيع: ' + err.message });
    }
}

// Get Sale Invoice Details (For Printing / Viewing)
async function getSaleDetails(req, res) {
    const { id } = req.params;
    try {
        const sale = await get(`
            SELECT s.*, c.name as customer_name, c.phone as customer_phone, c.current_balance as customer_balance, u.full_name as cashier_name
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            LEFT JOIN users u ON s.user_id = u.id
            WHERE s.id = ? OR s.invoice_number = ?
        `, [id, id]);

        if (!sale) {
            return res.status(404).json({ success: false, message: 'فاتورة البيع غير موجودة' });
        }

        const items = await all(`
            SELECT si.*, p.name as product_name, p.barcode, p.unit, p.packaging_type, p.units_per_box
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            WHERE si.sale_id = ?
        `, [sale.id]);

        const { toBoxesAndPieces, formatStockDisplay } = require('../utils/packagingUtils');
        items.forEach(it => {
            const upb = it.units_per_box || 1;
            const { boxes, pieces } = toBoxesAndPieces(it.quantity, upb);
            it.boxes = boxes;
            it.pieces = pieces;
            it.packaging_display = formatStockDisplay(it.quantity, upb, it.packaging_type, it.unit);
        });

        res.json({ success: true, sale, items });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// List Sales with filters
async function listSales(req, res) {
    const { startDate, endDate, customerId, status, paymentMethod, page = 1, limit = 50 } = req.query;

    try {
        let sql = `
            SELECT s.*, c.name as customer_name, u.full_name as cashier_name
            FROM sales s
            LEFT JOIN customers c ON s.customer_id = c.id
            LEFT JOIN users u ON s.user_id = u.id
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
        if (customerId) {
            sql += ' AND s.customer_id = ?';
            params.push(customerId);
        }
        if (status) {
            sql += ' AND s.status = ?';
            params.push(status);
        }
        if (paymentMethod) {
            sql += ' AND s.payment_method = ?';
            params.push(paymentMethod);
        }

        sql += ' ORDER BY s.id DESC LIMIT ? OFFSET ?';
        params.push(Number(limit), (Number(page) - 1) * Number(limit));

        const sales = await all(sql, params);
        res.json({ success: true, sales });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Void / Cancel Sale Invoice (Reverses Stock, Cash & Debt)
async function cancelSale(req, res) {
    const { id } = req.params;
    const { reason = '', managerPin } = req.body;

    // Check manager authorization if cashier
    if (req.user?.role === 'cashier') {
        if (!managerPin) {
            return res.status(403).json({ success: false, requirePin: true, message: 'إلغاء الفاتورة يتطلب صلاحية مدير أو إدخال رقم PIN للمدير' });
        }
        const pinValid = await verifyManagerPin(managerPin);
        if (!pinValid) {
            return res.status(403).json({ success: false, message: 'رقم PIN للمدير غير صحيح' });
        }
    }

    try {
        const sale = await get('SELECT * FROM sales WHERE id = ?', [id]);
        if (!sale) {
            return res.status(404).json({ success: false, message: 'فاتورة البيع غير موجودة' });
        }

        if (sale.status === 'cancelled') {
            return res.status(400).json({ success: false, message: 'هذه الفاتورة ملغاة بالفعل مسبقاً' });
        }

        await transaction(async (tx) => {
            // 1. Fetch sale items
            const items = await all('SELECT * FROM sale_items WHERE sale_id = ?', [sale.id]);

            // 2. Restore stock for each product
            for (const item of items) {
                const prod = await get('SELECT id, name, current_stock FROM products WHERE id = ?', [item.product_id]);
                if (prod) {
                    const newStock = prod.current_stock + item.quantity;
                    await run('UPDATE products SET current_stock = ? WHERE id = ?', [newStock, prod.id], tx);

                    await run(`
                        INSERT INTO stock_movements (product_id, movement_type, quantity, previous_stock, new_stock, notes)
                        VALUES (?, 'IN', ?, ?, ?, ?)
                    `, [prod.id, item.quantity, prod.current_stock, newStock, `استرجاع بضاعة بسبب إلغاء الفاتورة ${sale.invoice_number}`], tx);
                }
            }

            // 3. Reverse cash received
            if (sale.paid_amount > 0) {
                await recordCashMovement({
                    type: 'OUT',
                    source: 'REFUND',
                    amount: sale.paid_amount,
                    referenceId: sale.id,
                    notes: `استرداد نقدي لإلغاء الفاتورة ${sale.invoice_number}${reason ? ': ' + reason : ''}`,
                    userId: req.user?.id || null
                }, tx);
            }

            // 4. Reverse customer debt if credit sale
            if (sale.customer_id && sale.remaining_amount > 0) {
                await run(`
                    UPDATE customers 
                    SET current_balance = MAX(0, current_balance - ?)
                    WHERE id = ?
                `, [sale.remaining_amount, sale.customer_id], tx);
            }

            // 5. Update sale status to 'cancelled'
            const cancelNote = ` [ملغاة: ${reason || 'خطأ في التسجيل'}]`;
            await run(`
                UPDATE sales 
                SET status = 'cancelled',
                    notes = COALESCE(notes, '') || ?
                WHERE id = ?
            `, [cancelNote, sale.id], tx);

            // 6. Audit Log
            await logAudit({
                userId: req.user?.id,
                action: 'CANCEL_SALE',
                entity: 'SALES',
                entityId: sale.id,
                details: {
                    invoiceNumber: sale.invoice_number,
                    totalAmount: sale.total_amount,
                    paidAmount: sale.paid_amount,
                    reason
                },
                ip: req.ip
            });
        });

        res.json({
            success: true,
            message: `تم إلغاء الفاتورة ${sale.invoice_number} بنجاح، وتم إرجاع البضاعة للمخزن وتعديل الخزينة والديون.`
        });
    } catch (err) {
        console.error('Cancel sale error:', err);
        res.status(500).json({ success: false, message: 'فشل إلغاء الفاتورة: ' + err.message });
    }
}

// Delete Sale Invoice Permanently
async function deleteSale(req, res) {
    const { id } = req.params;
    const { reason = '', managerPin } = req.body;

    // Only Admin or Manager can permanently delete
    if (req.user?.role !== 'admin' && req.user?.role !== 'manager') {
        if (!managerPin) {
            return res.status(403).json({ success: false, requirePin: true, message: 'حذف الفاتورة نهائياً يتطلب صلاحية مدير أو إدخال PIN' });
        }
        const pinValid = await verifyManagerPin(managerPin);
        if (!pinValid) {
            return res.status(403).json({ success: false, message: 'رقم PIN للمدير غير صحيح' });
        }
    }

    try {
        const sale = await get('SELECT * FROM sales WHERE id = ?', [id]);
        if (!sale) {
            return res.status(404).json({ success: false, message: 'فاتورة البيع غير موجودة' });
        }

        await transaction(async (tx) => {
            // Only reverse stock/cash if the sale wasn't already cancelled
            if (sale.status !== 'cancelled') {
                const items = await all('SELECT * FROM sale_items WHERE sale_id = ?', [sale.id]);
                for (const item of items) {
                    const prod = await get('SELECT id, name, current_stock FROM products WHERE id = ?', [item.product_id]);
                    if (prod) {
                        const newStock = prod.current_stock + item.quantity;
                        await run('UPDATE products SET current_stock = ? WHERE id = ?', [newStock, prod.id], tx);

                        await run(`
                            INSERT INTO stock_movements (product_id, movement_type, quantity, previous_stock, new_stock, notes)
                            VALUES (?, 'IN', ?, ?, ?, ?)
                        `, [prod.id, item.quantity, prod.current_stock, newStock, `استرجاع بضاعة لحذف الفاتورة ${sale.invoice_number}`], tx);
                    }
                }

                if (sale.paid_amount > 0) {
                    await recordCashMovement({
                        type: 'OUT',
                        source: 'REFUND',
                        amount: sale.paid_amount,
                        referenceId: sale.id,
                        notes: `استرداد نقدي لحذف الفاتورة ${sale.invoice_number}`,
                        userId: req.user?.id || null
                    }, tx);
                }

                if (sale.customer_id && sale.remaining_amount > 0) {
                    await run(`
                        UPDATE customers 
                        SET current_balance = MAX(0, current_balance - ?)
                        WHERE id = ?
                    `, [sale.remaining_amount, sale.customer_id], tx);
                }
            }

            // Remove items and sale record
            await run('DELETE FROM sale_items WHERE sale_id = ?', [sale.id], tx);
            await run('DELETE FROM sales WHERE id = ?', [sale.id], tx);

            await logAudit({
                userId: req.user?.id,
                action: 'DELETE_SALE_PERMANENT',
                entity: 'SALES',
                entityId: sale.id,
                details: { invoiceNumber: sale.invoice_number, totalAmount: sale.total_amount, reason },
                ip: req.ip
            });
        });

        res.json({
            success: true,
            message: `تم حذف الفاتورة ${sale.invoice_number} نهائياً وتحديث المخزن والخزينة.`
        });
    } catch (err) {
        console.error('Delete sale error:', err);
        res.status(500).json({ success: false, message: 'فشل حذف الفاتورة: ' + err.message });
    }
}

module.exports = {
    checkout,
    getSaleDetails,
    listSales,
    cancelSale,
    deleteSale
};
