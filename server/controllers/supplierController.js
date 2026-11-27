const { get, all, run, transaction, logAudit, recordCashMovement } = require('../database/db');

// List Suppliers
async function getSuppliers(req, res) {
    const { search, hasBalance } = req.query;

    try {
        let sql = 'SELECT * FROM suppliers WHERE is_active = 1';
        const params = [];

        if (search) {
            sql += ' AND (name LIKE ? OR company_name LIKE ? OR phone LIKE ?)';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        if (hasBalance === 'true') {
            sql += ' AND balance > 0';
        }

        sql += ' ORDER BY name ASC';
        const suppliers = await all(sql, params);
        res.json({ success: true, count: suppliers.length, suppliers });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Get Supplier Details & Open Invoices
async function getSupplierDetails(req, res) {
    const { id } = req.params;

    try {
        const supplier = await get('SELECT * FROM suppliers WHERE id = ?', [id]);
        if (!supplier) return res.status(404).json({ success: false, message: 'المورد غير موجود' });

        const purchasesAgg = await get(`
            SELECT 
                COUNT(*) as total_invoices,
                COALESCE(SUM(total_amount), 0) as total_purchases,
                COALESCE(SUM(paid_amount), 0) as total_paid_in_invoices,
                COALESCE(SUM(remaining_amount), 0) as total_remaining
            FROM purchases
            WHERE supplier_id = ?
        `, [id]);

        const paymentsAgg = await get(`
            SELECT COALESCE(SUM(amount), 0) as total_payments_disbursed
            FROM supplier_payments
            WHERE supplier_id = ?
        `, [id]);

        const openInvoices = await all(`
            SELECT id, invoice_number, purchase_date, total_amount, paid_amount, remaining_amount
            FROM purchases
            WHERE supplier_id = ? AND remaining_amount > 0
            ORDER BY purchase_date ASC
        `, [id]);

        res.json({
            success: true,
            supplier,
            summary: {
                totalInvoices: purchasesAgg.total_invoices,
                totalPurchases: purchasesAgg.total_purchases,
                totalDisbursed: paymentsAgg.total_payments_disbursed,
                currentBalance: supplier.balance,
                openInvoicesCount: openInvoices.length
            },
            openInvoices
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Create Supplier
async function createSupplier(req, res) {
    const { name, phone, companyName, address, openingBalance = 0, paymentTermsDays = 30, notes } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'اسم المورد مطلوب' });

    try {
        const result = await run(`
            INSERT INTO suppliers (name, phone, company_name, address, balance, payment_terms_days, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [name, phone || null, companyName || null, address || null, Number(openingBalance) || 0, Number(paymentTermsDays), notes || null]);

        await logAudit({
            userId: req.user?.id,
            action: 'CREATE_SUPPLIER',
            entity: 'SUPPLIERS',
            entityId: result.lastID,
            details: { name, companyName, phone },
            ip: req.ip
        });

        res.status(201).json({ success: true, message: 'تم إضافة المورد بنجاح', supplierId: result.lastID });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Update Supplier
async function updateSupplier(req, res) {
    const { id } = req.params;
    const { name, phone, companyName, address, paymentTermsDays, notes } = req.body;

    try {
        const supplier = await get('SELECT * FROM suppliers WHERE id = ?', [id]);
        if (!supplier) return res.status(404).json({ success: false, message: 'المورد غير موجود' });

        await run(`
            UPDATE suppliers SET
                name = COALESCE(?, name),
                phone = COALESCE(?, phone),
                company_name = COALESCE(?, company_name),
                address = COALESCE(?, address),
                payment_terms_days = COALESCE(?, payment_terms_days),
                notes = COALESCE(?, notes)
            WHERE id = ?
        `, [name, phone, companyName, address, paymentTermsDays !== undefined ? Number(paymentTermsDays) : supplier.payment_terms_days, notes, id]);

        res.json({ success: true, message: 'تم تحديث بيانات المورد بنجاح' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Pay Supplier (Disbursement)
async function recordSupplierPayment(req, res) {
    const { supplierId, amount, paymentMethod = 'cash', paymentDate = new Date().toISOString(), notes } = req.body;

    if (!supplierId || !amount || Number(amount) <= 0) {
        return res.status(400).json({ success: false, message: 'يرجى تحديد المورد والمبلغ بشكل صحيح' });
    }

    try {
        const supplier = await get('SELECT * FROM suppliers WHERE id = ?', [supplierId]);
        if (!supplier) return res.status(404).json({ success: false, message: 'المورد غير موجود' });

        const payAmount = Number(amount);
        const previousBalance = supplier.balance;
        const newBalance = Math.max(0, previousBalance - payAmount);

        const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const paymentNumber = `SPAY-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`;

        const result = await transaction(async (tx) => {
            // 1. Insert Payment Record
            const insertPay = await tx.run(`
                INSERT INTO supplier_payments (
                    payment_number, supplier_id, amount, payment_date, payment_method,
                    previous_balance, new_balance, notes, user_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                paymentNumber, supplier.id, payAmount, paymentDate, paymentMethod,
                previousBalance, newBalance, notes || null, req.user?.id || null
            ]);

            const paymentId = insertPay.lastID;

            // 2. Update Supplier Balance
            await tx.run('UPDATE suppliers SET balance = ? WHERE id = ?', [newBalance, supplier.id]);

            // 3. Allocate to open purchases
            let remainingToAllocate = payAmount;
            const openInvoices = await tx.all(
                'SELECT id, remaining_amount, paid_amount FROM purchases WHERE supplier_id = ? AND remaining_amount > 0 ORDER BY purchase_date ASC, id ASC',
                [supplier.id]
            );

            for (const inv of openInvoices) {
                if (remainingToAllocate <= 0) break;
                const deduct = Math.min(inv.remaining_amount, remainingToAllocate);
                const updatedRemaining = inv.remaining_amount - deduct;
                const updatedPaid = inv.paid_amount + deduct;

                await tx.run(
                    'UPDATE purchases SET paid_amount = ?, remaining_amount = ? WHERE id = ?',
                    [updatedPaid, updatedRemaining, inv.id]
                );

                remainingToAllocate -= deduct;
            }

            // 4. Update Cash Vault (Cash Out)
            if (paymentMethod === 'cash') {
                await recordCashMovement({
                    type: 'OUT',
                    source: 'SUPPLIER_PAYMENT',
                    amount: payAmount,
                    referenceId: paymentId,
                    notes: `سداد للمورد: ${supplier.name} (${paymentNumber})`,
                    userId: req.user?.id || null
                }, tx);
            }

            return { paymentId, paymentNumber, previousBalance, newBalance, payAmount };
        });

        res.json({
            success: true,
            message: 'تم تسجيل سداد المورد وتحديث الخزينة بنجاح',
            payment: result
        });
    } catch (err) {
        console.error('Supplier payment error:', err);
        res.status(500).json({ success: false, message: 'فشل سداد المورد: ' + err.message });
    }
}

// Supplier Statement (كشف حساب المورد)
async function getSupplierStatement(req, res) {
    const { id } = req.params;

    try {
        const supplier = await get('SELECT * FROM suppliers WHERE id = ?', [id]);
        if (!supplier) return res.status(404).json({ success: false, message: 'المورد غير موجود' });

        const purchasesList = await all(`
            SELECT id, invoice_number as ref_no, purchase_date as tx_date, 'فاتورة مشتريات' as tx_type,
                   total_amount as credit, 0 as debit, notes
            FROM purchases
            WHERE supplier_id = ?
        `, [id]);

        const paymentsList = await all(`
            SELECT id, payment_number as ref_no, payment_date as tx_date, 'سداد دفعة' as tx_type,
                   0 as credit, amount as debit, notes
            FROM supplier_payments
            WHERE supplier_id = ?
        `, [id]);

        const returnsList = await all(`
            SELECT id, return_number as ref_no, return_date as tx_date, 'مرتجع لمورد' as tx_type,
                   0 as credit, total_amount as debit, reason as notes
            FROM returns
            WHERE return_type = 'SUPPLIER' AND party_id = ?
        `, [id]);

        const allTransactions = [...purchasesList, ...paymentsList, ...returnsList].sort(
            (a, b) => new Date(a.tx_date) - new Date(b.tx_date)
        );

        let runningBalance = 0;
        let totalPurchases = 0;
        let totalPaid = 0;

        const ledger = allTransactions.map(tx => {
            // For suppliers: Credit increases our debt, Debit decreases our debt
            runningBalance += (tx.credit - tx.debit);
            totalPurchases += tx.credit;
            totalPaid += tx.debit;
            return {
                ...tx,
                balanceAfter: runningBalance
            };
        });

        res.json({
            success: true,
            supplier,
            summary: {
                totalPurchases,
                totalPaid,
                closingBalance: supplier.balance
            },
            ledger
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Safe Delete / Deactivate Supplier
async function deleteSupplier(req, res) {
    const { id } = req.params;
    try {
        const supplier = await get('SELECT * FROM suppliers WHERE id = ?', [id]);
        if (!supplier) return res.status(404).json({ success: false, message: 'المورد غير موجود' });

        // Check if supplier has any purchasing history or balance
        const purchasesCount = await get('SELECT COUNT(*) as cnt FROM purchases WHERE supplier_id = ?', [id]);
        const paymentsCount = await get('SELECT COUNT(*) as cnt FROM supplier_payments WHERE supplier_id = ?', [id]);

        if (purchasesCount.cnt > 0 || paymentsCount.cnt > 0 || supplier.balance > 0) {
            // Cannot destroy accounting history - soft-deactivate instead
            await run('UPDATE suppliers SET is_active = 0 WHERE id = ?', [id]);
            await logAudit({
                userId: req.user?.id,
                action: 'DEACTIVATE_SUPPLIER',
                entity: 'SUPPLIERS',
                entityId: id,
                details: { supplierName: supplier.name, balance: supplier.balance, reason: 'مورد مرتبط بفواتير مشتريات أو مستحقات - تم التعطيل فقط للحفاظ على السجلات' },
                ip: req.ip
            });
            return res.json({
                success: true,
                message: `تم تعطيل حساب المورد "${supplier.name}" بنجاح مع الاحتفاظ بكافة فواتيره وسجلاته المالية.`
            });
        }

        // Safe hard delete for new suppliers with no records
        await run('DELETE FROM suppliers WHERE id = ?', [id]);
        await logAudit({
            userId: req.user?.id,
            action: 'DELETE_SUPPLIER',
            entity: 'SUPPLIERS',
            entityId: id,
            details: { supplierName: supplier.name },
            ip: req.ip
        });

        res.json({ success: true, message: `تم حذف المورد "${supplier.name}" نهائياً لعدم وجود أي معاملات مرتبطة به.` });
    } catch (err) {
        res.status(500).json({ success: false, message: 'فشل حذف المورد: ' + err.message });
    }
}

module.exports = {
    getSuppliers,
    getSupplierDetails,
    createSupplier,
    updateSupplier,
    deleteSupplier,
    recordSupplierPayment,
    getSupplierStatement
};

