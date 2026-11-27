const { get, all, run, transaction, logAudit, recordCashMovement } = require('../database/db');
const { toBoxesAndPieces, formatStockShort } = require('../utils/packagingUtils');

// List Customers
async function getCustomers(req, res) {
    const { search, hasBalance, overdueOnly } = req.query;

    try {
        let sql = 'SELECT * FROM customers WHERE is_active = 1';
        const params = [];

        if (search) {
            sql += ' AND (name LIKE ? OR phone LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        if (hasBalance === 'true') {
            sql += ' AND current_balance > 0';
        }

        sql += ' ORDER BY name ASC';

        const customers = await all(sql, params);

        // Global receivables and debt summary
        const globalSummary = await get(`
            SELECT 
                COUNT(*) as total_customers,
                COUNT(CASE WHEN current_balance > 0 THEN 1 END) as debtor_customers_count,
                COALESCE(SUM(CASE WHEN current_balance > 0 THEN current_balance ELSE 0 END), 0) as total_debt
            FROM customers
            WHERE is_active = 1
        `);

        const paymentsSummary = await get(`
            SELECT COALESCE(SUM(amount), 0) as total_collected
            FROM customer_payments
        `);

        const creditSalesSummary = await get(`
            SELECT COALESCE(SUM(total_amount), 0) as total_credit_sales
            FROM sales
            WHERE payment_method = 'credit' AND status != 'cancelled'
        `);

        const summary = {
            totalCustomers: globalSummary?.total_customers || 0,
            debtorCustomersCount: globalSummary?.debtor_customers_count || 0,
            totalDebt: Number(globalSummary?.total_debt) || 0,
            totalCollected: Number(paymentsSummary?.total_collected) || 0,
            totalCreditSales: Number(creditSalesSummary?.total_credit_sales) || 0
        };

        // If overdueOnly, filter those who have unpaid invoices past due date
        if (overdueOnly === 'true') {
            const overdueCustomers = [];
            for (const c of customers) {
                const overdueInv = await get(
                    "SELECT id FROM sales WHERE customer_id = ? AND remaining_amount > 0 AND due_date < date('now') LIMIT 1",
                    [c.id]
                );
                if (overdueInv) overdueCustomers.push(c);
            }
            return res.json({ success: true, count: overdueCustomers.length, customers: overdueCustomers, summary });
        }

        res.json({ success: true, count: customers.length, customers, summary });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Get Customer Profile & Financial Summary
async function getCustomerDetails(req, res) {
    const { id } = req.params;

    try {
        const customer = await get('SELECT * FROM customers WHERE id = ?', [id]);
        if (!customer) {
            return res.status(404).json({ success: false, message: 'العميل غير موجود' });
        }

        // Summary aggregates
        const salesAgg = await get(`
            SELECT 
                COUNT(*) as total_invoices,
                COALESCE(SUM(total_amount), 0) as total_sales,
                COALESCE(SUM(paid_amount), 0) as total_paid_in_sales,
                COALESCE(SUM(remaining_amount), 0) as total_remaining
            FROM sales 
            WHERE customer_id = ? AND status != 'cancelled'
        `, [id]);

        const paymentsAgg = await get(`
            SELECT COALESCE(SUM(amount), 0) as total_payments_collected
            FROM customer_payments
            WHERE customer_id = ?
        `, [id]);

        const lastSale = await get(
            "SELECT sale_date, total_amount, invoice_number FROM sales WHERE customer_id = ? AND status != 'cancelled' ORDER BY id DESC LIMIT 1",
            [id]
        );

        const lastPayment = await get(
            'SELECT payment_date, amount, payment_number FROM customer_payments WHERE customer_id = ? ORDER BY id DESC LIMIT 1',
            [id]
        );

        // Fetch All Invoices (Paid & Unpaid) with full item breakdowns
        const allInvoices = await all(`
            SELECT id, invoice_number, sale_date, due_date, total_amount, paid_amount, remaining_amount, status, payment_method,
                   CAST(julianday('now') - julianday(due_date) AS INTEGER) as days_overdue
            FROM sales
            WHERE customer_id = ? AND status != 'cancelled'
            ORDER BY sale_date DESC
        `, [id]);

        if (allInvoices.length > 0) {
            const allInvIds = allInvoices.map(x => x.id);
            const placeholders = allInvIds.map(() => '?').join(',');
            const items = await all(`
                SELECT si.sale_id, si.quantity, si.unit_price, si.subtotal as total_price, si.subtotal, p.name as product_name, p.unit, p.packaging_type, p.units_per_box
                FROM sale_items si
                JOIN products p ON si.product_id = p.id
                WHERE si.sale_id IN (${placeholders})
                ORDER BY si.id ASC
            `, allInvIds);

            const itemsMap = {};
            items.forEach(it => {
                if (!itemsMap[it.sale_id]) itemsMap[it.sale_id] = [];
                itemsMap[it.sale_id].push(it);
            });

            allInvoices.forEach(inv => {
                inv.items = itemsMap[inv.id] || [];
                inv.items_summary = inv.items.map(it => `${it.product_name} (${it.quantity} ${it.unit || 'قطعة'})`).join('، ');
                const rem = Number(inv.remaining_amount) || 0;
                const paid = Number(inv.paid_amount) || 0;
                if (rem <= 0.009) {
                    inv.payment_status = 'paid';
                    inv.payment_status_text = 'مسددة بالكامل ✅';
                } else if (paid > 0.009) {
                    inv.payment_status = 'partial';
                    inv.payment_status_text = 'سداد جزئي ⚠️';
                } else {
                    inv.payment_status = 'unpaid';
                    inv.payment_status_text = 'آجلة بالكامل ⏳';
                }
            });
        }

        const openInvoices = allInvoices.filter(inv => Number(inv.remaining_amount) > 0.009);

        res.json({
            success: true,
            customer,
            summary: {
                totalInvoices: salesAgg.total_invoices,
                totalPurchases: salesAgg.total_sales,
                totalPayments: paymentsAgg.total_payments_collected,
                currentBalance: customer.current_balance,
                creditLimit: customer.credit_limit,
                availableCredit: Math.max(0, customer.credit_limit - customer.current_balance),
                lastSale,
                lastPayment,
                openInvoicesCount: openInvoices.length
            },
            openInvoices,
            allInvoices
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Create Customer
async function createCustomer(req, res) {
    const { name, phone, address, creditLimit = 0, paymentTermsDays = 30, openingBalance = 0, notes } = req.body;

    if (!name) {
        return res.status(400).json({ success: false, message: 'اسم العميل مطلوب' });
    }

    try {
        const initialBalance = Number(openingBalance) || 0;
        const result = await run(`
            INSERT INTO customers (name, phone, address, credit_limit, payment_terms_days, current_balance, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [name, phone || null, address || null, Number(creditLimit), Number(paymentTermsDays), initialBalance, notes || null]);

        const customerId = result.lastID;

        // If there is an opening balance, create an initial opening balance invoice in sales so it shows on statements
        if (initialBalance > 0) {
            const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
            const openingInvNo = `INV-OPEN-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`;
            const insSale = await run(`
                INSERT INTO sales (
                    invoice_number, sale_date, customer_id, subtotal, discount, tax,
                    total_amount, paid_amount, remaining_amount, total_cost, profit,
                    payment_method, status, user_id, notes
                ) VALUES (?, datetime('now'), ?, ?, 0, 0, ?, 0, ?, 0, ?, 'credit', 'credit', ?, ?)
            `, [openingInvNo, customerId, initialBalance, initialBalance, initialBalance, initialBalance, req.user?.id || null, notes ? `رصيد سابق افتتاحي: ${notes}` : 'رصيد سابق افتتاحي عند فتح الحساب']);

            let openProd = await get("SELECT id FROM products WHERE name = 'رصيد سابق'");
            if (!openProd) {
                const insProd = await run(`
                    INSERT INTO products (name, unit, selling_price, cost_price, avg_cost, current_stock, is_active)
                    VALUES ('رصيد سابق', 'حساب', ?, 0, 0, 0, 1)
                `, [initialBalance]);
                openProd = { id: insProd.lastID };
            }
            await run(`
                INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, cost_price, discount, subtotal)
                VALUES (?, ?, 1, ?, 0, 0, ?)
            `, [insSale.lastID, openProd.id, initialBalance, initialBalance]);
        }

        await logAudit({
            userId: req.user?.id,
            action: 'CREATE_CUSTOMER',
            entity: 'CUSTOMERS',
            entityId: customerId,
            details: { name, phone, creditLimit, initialBalance },
            ip: req.ip
        });

        res.status(201).json({ success: true, message: 'تم إضافة العميل بنجاح', customerId });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Update Customer
async function updateCustomer(req, res) {
    const { id } = req.params;
    const { name, phone, address, creditLimit, paymentTermsDays, notes } = req.body;

    try {
        const customer = await get('SELECT * FROM customers WHERE id = ?', [id]);
        if (!customer) return res.status(404).json({ success: false, message: 'العميل غير موجود' });

        await run(`
            UPDATE customers SET
                name = COALESCE(?, name),
                phone = COALESCE(?, phone),
                address = COALESCE(?, address),
                credit_limit = COALESCE(?, credit_limit),
                payment_terms_days = COALESCE(?, payment_terms_days),
                notes = COALESCE(?, notes)
            WHERE id = ?
        `, [name, phone, address, creditLimit !== undefined ? Number(creditLimit) : customer.credit_limit, paymentTermsDays !== undefined ? Number(paymentTermsDays) : customer.payment_terms_days, notes, id]);

        await logAudit({
            userId: req.user?.id,
            action: 'UPDATE_CUSTOMER',
            entity: 'CUSTOMERS',
            entityId: id,
            details: { old: customer, new: req.body },
            ip: req.ip
        });

        res.json({ success: true, message: 'تم تحديث بيانات العميل بنجاح' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Collect Payment from Customer (Partial or Full)
async function recordPayment(req, res) {
    const { customerId, amount, paymentMethod = 'cash', paymentDate = new Date().toISOString(), notes } = req.body;

    if (!customerId || !amount || Number(amount) <= 0) {
        return res.status(400).json({ success: false, message: 'يرجى تحديد العميل وقيمة الدفعة بشكل صحيح' });
    }

    try {
        const customer = await get('SELECT * FROM customers WHERE id = ?', [customerId]);
        if (!customer) return res.status(404).json({ success: false, message: 'العميل غير موجود' });

        const payAmount = Number(amount);
        const previousBalance = customer.current_balance;
        const newBalance = Math.max(0, previousBalance - payAmount);

        const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const paymentNumber = `PAY-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`;

        const result = await transaction(async (tx) => {
            // 1. Insert Payment Record
            const insertPay = await tx.run(`
                INSERT INTO customer_payments (
                    payment_number, customer_id, amount, payment_date, payment_method,
                    previous_balance, new_balance, notes, user_id
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                paymentNumber, customer.id, payAmount, paymentDate, paymentMethod,
                previousBalance, newBalance, notes || null, req.user?.id || null
            ]);

            const paymentId = insertPay.lastID;

            // 2. Update Customer Balance
            await tx.run('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, customer.id]);

            // 3. Allocate Payment to open credit sales (FIFO)
            let remainingToAllocate = payAmount;
            const openInvoices = await tx.all(
                'SELECT id, remaining_amount, paid_amount FROM sales WHERE customer_id = ? AND remaining_amount > 0 ORDER BY sale_date ASC, id ASC',
                [customer.id]
            );

            for (const inv of openInvoices) {
                if (remainingToAllocate <= 0) break;
                const deduct = Math.min(inv.remaining_amount, remainingToAllocate);
                const updatedRemaining = inv.remaining_amount - deduct;
                const updatedPaid = inv.paid_amount + deduct;
                const updatedStatus = updatedRemaining === 0 ? 'paid' : 'partial';

                await tx.run(
                    'UPDATE sales SET paid_amount = ?, remaining_amount = ?, status = ? WHERE id = ?',
                    [updatedPaid, updatedRemaining, updatedStatus, inv.id]
                );

                remainingToAllocate -= deduct;
            }

            // 4. Update Cash Vault if cash payment
            if (paymentMethod === 'cash') {
                await recordCashMovement({
                    type: 'IN',
                    source: 'CUSTOMER_PAYMENT',
                    amount: payAmount,
                    referenceId: paymentId,
                    notes: `سداد من العميل: ${customer.name} (${paymentNumber})`,
                    userId: req.user?.id || null
                }, tx);
            }

            return { paymentId, paymentNumber, previousBalance, newBalance, payAmount };
        });

        res.json({
            success: true,
            message: 'تم تسجيل الدفعة وتحديث رصيد العميل والخزينة بنجاح',
            payment: result
        });
    } catch (err) {
        console.error('Customer payment error:', err);
        res.status(500).json({ success: false, message: 'فشل تسجيل الدفعة: ' + err.message });
    }
}

// Generate Detailed Customer Statement (كشف حساب العميل)
async function getCustomerStatement(req, res) {
    const { id } = req.params;
    let { startDate, endDate, year, month } = req.query;

    try {
        const customer = await get('SELECT * FROM customers WHERE id = ?', [id]);
        if (!customer) return res.status(404).json({ success: false, message: 'العميل غير موجود' });

        // Build list of transactions:
        // 1. Credit sales (Debit)
        // 2. Payments (Credit)
        // 3. Customer Returns (Credit)

        let salesSql = `
            SELECT id, invoice_number as ref_no, sale_date as tx_date, 'فاتورة مبيعات' as tx_type,
                   total_amount as debit, 0 as credit, notes, payment_method, remaining_amount,
                   paid_amount, subtotal, discount, status
            FROM sales
            WHERE customer_id = ? AND status != 'cancelled'
        `;
        const salesParams = [id];

        let paymentsSql = `
            SELECT id, payment_number as ref_no, payment_date as tx_date, 'سداد دفعة' as tx_type,
                   0 as debit, amount as credit, notes, payment_method
            FROM customer_payments
            WHERE customer_id = ?
        `;
        const paymentsParams = [id];

        let returnsSql = `
            SELECT id, return_number as ref_no, return_date as tx_date, 'مرتجع مبيعات' as tx_type,
                   0 as debit, total_amount as credit, reason as notes
            FROM returns
            WHERE return_type = 'CUSTOMER' AND party_id = ?
        `;
        const returnsParams = [id];

        const [salesList, paymentsList, returnsList] = await Promise.all([
            all(salesSql, salesParams),
            all(paymentsSql, paymentsParams),
            all(returnsSql, returnsParams)
        ]);

        // Fetch detailed items for each sale
        const saleIds = salesList.map(s => s.id);
        let saleItemsMap = {};
        if (saleIds.length > 0) {
            const placeholders = saleIds.map(() => '?').join(',');
            const items = await all(`
                SELECT si.sale_id, si.quantity, si.unit_price, si.subtotal as total_price, si.subtotal, si.discount,
                       p.name as product_name, p.unit, p.barcode, p.packaging_type, p.units_per_box
                FROM sale_items si
                JOIN products p ON si.product_id = p.id
                WHERE si.sale_id IN (${placeholders})
                ORDER BY si.id ASC
            `, saleIds);

            items.forEach(it => {
                const upb = Math.max(1, Number(it.units_per_box) || 1);
                const packType = it.packaging_type || 'علبة';
                const unitName = it.unit || 'قطعة';
                let packagingDisplay = '';
                if (upb > 1) {
                    packagingDisplay = formatStockShort(it.quantity, upb, packType, unitName);
                }
                it.packaging_display = packagingDisplay;

                if (!saleItemsMap[it.sale_id]) saleItemsMap[it.sale_id] = [];
                saleItemsMap[it.sale_id].push(it);
            });
        }

        // Attach items and payment status to each sale
        salesList.forEach(s => {
            s.items = saleItemsMap[s.id] || [];
            s.items_count = s.items.length;
            const remaining = Number(s.remaining_amount) || 0;
            const paid = Number(s.paid_amount) || 0;
            if (remaining <= 0.009) {
                s.payment_status = 'paid';
                s.payment_status_text = 'مسددة بالكامل ✅';
            } else if (paid > 0.009) {
                s.payment_status = 'partial';
                s.payment_status_text = 'سداد جزئي ⚠️';
            } else {
                s.payment_status = 'unpaid';
                s.payment_status_text = 'آجلة بالكامل ⏳';
            }
            s.items_summary = s.items.map(it => {
                const pack = it.packaging_display ? ` [${it.packaging_display}]` : '';
                return `${it.product_name} (${it.quantity} ${it.unit || 'قطعة'}${pack} × ${Number(it.unit_price).toFixed(2)} ج.م)`;
            }).join('، ');
        });

        // Fetch detailed items for each return
        const returnIds = returnsList.map(r => r.id);
        let returnItemsMap = {};
        if (returnIds.length > 0) {
            const retPlaceholders = returnIds.map(() => '?').join(',');
            const retItems = await all(`
                SELECT ri.return_id, ri.quantity, ri.unit_price, (ri.quantity * ri.unit_price) as total_price,
                       p.name as product_name, p.unit, p.packaging_type, p.units_per_box
                FROM return_items ri
                JOIN products p ON ri.product_id = p.id
                WHERE ri.return_id IN (${retPlaceholders})
                ORDER BY ri.id ASC
            `, returnIds);

            retItems.forEach(it => {
                const upb = Math.max(1, Number(it.units_per_box) || 1);
                if (upb > 1) {
                    it.packaging_display = formatStockShort(it.quantity, upb, it.packaging_type || 'علبة', it.unit || 'قطعة');
                }
                if (!returnItemsMap[it.return_id]) returnItemsMap[it.return_id] = [];
                returnItemsMap[it.return_id].push(it);
            });
        }

        returnsList.forEach(r => {
            r.items = returnItemsMap[r.id] || [];
            r.items_summary = r.items.map(it => `${it.product_name} (${it.quantity} ${it.unit || 'قطعة'})`).join('، ');
        });

        // Combine and sort all transactions by date
        const allTransactions = [...salesList, ...paymentsList, ...returnsList].sort(
            (a, b) => new Date(a.tx_date) - new Date(b.tx_date)
        );

        // Detect available years
        const currentYear = new Date().getFullYear();
        const yearsSet = new Set([currentYear]);
        allTransactions.forEach(tx => {
            if (tx.tx_date) {
                const yr = new Date(tx.tx_date).getFullYear();
                if (!isNaN(yr) && yr > 2000) yearsSet.add(yr);
            }
        });
        const availableYears = Array.from(yearsSet).sort((a, b) => b - a);

        // Determine target year
        const targetYear = year ? parseInt(year, 10) : (availableYears[0] || currentYear);

        // 12 Months Breakdown calculation for targetYear
        const monthNamesArabic = [
            'يناير', 'فبراير', 'مارس', 'إبريل', 'مايو', 'يونيو',
            'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
        ];

        const monthlyBreakdown = Array.from({ length: 12 }, (_, i) => ({
            month: i + 1,
            name: monthNamesArabic[i],
            totalSales: 0,
            totalPaid: 0,
            totalReturns: 0,
            salesCount: 0,
            paymentsCount: 0,
            itemsCount: 0,
            hasActivity: false
        }));

        allTransactions.forEach(tx => {
            if (!tx.tx_date) return;
            const d = new Date(tx.tx_date);
            if (d.getFullYear() === targetYear) {
                const mIdx = d.getMonth();
                if (mIdx >= 0 && mIdx < 12) {
                    monthlyBreakdown[mIdx].hasActivity = true;
                    if (tx.tx_type === 'فاتورة مبيعات') {
                        monthlyBreakdown[mIdx].totalSales += Number(tx.debit) || 0;
                        monthlyBreakdown[mIdx].salesCount += 1;
                        monthlyBreakdown[mIdx].itemsCount += (tx.items ? tx.items.length : 0);
                    } else if (tx.tx_type === 'سداد دفعة') {
                        monthlyBreakdown[mIdx].totalPaid += Number(tx.credit) || 0;
                        monthlyBreakdown[mIdx].paymentsCount += 1;
                    } else if (tx.tx_type === 'مرتجع مبيعات') {
                        monthlyBreakdown[mIdx].totalReturns += Number(tx.credit) || 0;
                    }
                }
            }
        });

        // Determine date range if year/month were passed
        if (year && month && month !== 'all') {
            const m = parseInt(month, 10);
            const y = parseInt(year, 10);
            const mStr = String(m).padStart(2, '0');
            startDate = `${y}-${mStr}-01`;
            const lastDay = new Date(y, m, 0).getDate();
            endDate = `${y}-${mStr}-${String(lastDay).padStart(2, '0')}`;
        } else if (year && (month === 'all' || !month)) {
            const y = parseInt(year, 10);
            startDate = `${y}-01-01`;
            endDate = `${y}-12-31`;
        }

        // Filter transactions based on date range
        let filteredTransactions = allTransactions;
        let openingBalance = 0;

        if (startDate || endDate) {
            filteredTransactions = [];
            for (const tx of allTransactions) {
                const txD = tx.tx_date.split('T')[0];
                if (startDate && txD < startDate) {
                    openingBalance += (tx.debit - tx.credit);
                } else if (endDate && txD > endDate) {
                    // after filter range
                } else {
                    filteredTransactions.push(tx);
                }
            }
        }

        // Compute running balance
        let runningBalance = openingBalance;
        let totalDebit = 0;
        let totalCredit = 0;

        const ledger = filteredTransactions.map(tx => {
            runningBalance += (tx.debit - tx.credit);
            totalDebit += tx.debit;
            totalCredit += tx.credit;
            return {
                ...tx,
                balanceAfter: runningBalance
            };
        });

        res.json({
            success: true,
            customer,
            selectedYear: targetYear,
            selectedMonth: month ? (month === 'all' ? 'all' : parseInt(month, 10)) : 'all',
            availableYears,
            monthlyBreakdown,
            summary: {
                openingBalance,
                totalDebit,
                totalCredit,
                closingBalance: (startDate || endDate) ? runningBalance : customer.current_balance
            },
            ledger
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Safe Delete / Deactivate Customer
async function deleteCustomer(req, res) {
    const { id } = req.params;
    try {
        const customer = await get('SELECT * FROM customers WHERE id = ?', [id]);
        if (!customer) return res.status(404).json({ success: false, message: 'العميل غير موجود' });

        // Check if customer has any financial history
        const salesCount = await get('SELECT COUNT(*) as cnt FROM sales WHERE customer_id = ?', [id]);
        const paymentsCount = await get('SELECT COUNT(*) as cnt FROM customer_payments WHERE customer_id = ?', [id]);

        if (salesCount.cnt > 0 || paymentsCount.cnt > 0 || customer.current_balance > 0) {
            // Cannot destroy accounting history - soft-deactivate instead
            await run('UPDATE customers SET is_active = 0 WHERE id = ?', [id]);
            await logAudit({
                userId: req.user?.id,
                action: 'DEACTIVATE_CUSTOMER',
                entity: 'CUSTOMERS',
                entityId: id,
                details: { customerName: customer.name, balance: customer.current_balance, reason: 'حساب مرتبط بفواتير أو ديون - تم التعطيل فقط للحفاظ على السجلات' },
                ip: req.ip
            });
            return res.json({
                success: true,
                message: `تم تعطيل حساب العميل "${customer.name}" بنجاح مع الاحتفاظ بكافة فواتيره وسجلاته المالية.`
            });
        }

        // Safe hard delete for new customers with no records
        await run('DELETE FROM customers WHERE id = ?', [id]);
        await logAudit({
            userId: req.user?.id,
            action: 'DELETE_CUSTOMER',
            entity: 'CUSTOMERS',
            entityId: id,
            details: { customerName: customer.name },
            ip: req.ip
        });

        res.json({ success: true, message: `تم حذف العميل "${customer.name}" نهائياً لعدم وجود أي معاملات مرتبطة به.` });
    } catch (err) {
        res.status(500).json({ success: false, message: 'فشل حذف العميل: ' + err.message });
    }
}

// Overdue Customers & Aging Buckets
async function getOverdueReport(req, res) {
    try {
        const overdueInvoices = await all(`
            SELECT 
                s.id as invoice_id,
                s.invoice_number,
                s.sale_date,
                s.due_date,
                s.remaining_amount,
                c.id as customer_id,
                c.name as customer_name,
                c.phone as customer_phone,
                c.current_balance,
                CAST(julianday('now') - julianday(s.due_date) AS INTEGER) as days_overdue
            FROM sales s
            JOIN customers c ON s.customer_id = c.id
            WHERE s.remaining_amount > 0 AND s.due_date < date('now')
            ORDER BY days_overdue DESC
        `);

        // Categorize into aging buckets
        const buckets = {
            today: [],        // due today
            days1To7: [],     // 1 - 7 days overdue
            days8To30: [],    // 8 - 30 days overdue
            days31To60: [],   // 31 - 60 days overdue
            days60Plus: []    // 60+ days overdue
        };

        let totalOverdueAmount = 0;

        for (const item of overdueInvoices) {
            totalOverdueAmount += item.remaining_amount;
            const days = item.days_overdue;

            if (days <= 0) buckets.today.push(item);
            else if (days <= 7) buckets.days1To7.push(item);
            else if (days <= 30) buckets.days8To30.push(item);
            else if (days <= 60) buckets.days31To60.push(item);
            else buckets.days60Plus.push(item);
        }

        res.json({
            success: true,
            totalOverdueAmount,
            totalCount: overdueInvoices.length,
            buckets,
            allOverdue: overdueInvoices
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Record a Credit Sale (قيد مشتريات بالشكك في نوتة العميل)
async function recordCreditSale(req, res) {
    const { id } = req.params; // customerId
    const {
        items, // [{ name, productId, quantity, unitPrice, unit, notes }]
        paidAmount = 0,
        notes = '',
        saleDate = new Date().toISOString()
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, message: 'يرجى إضافة صنف واحد على الأقل في النوتة' });
    }

    try {
        const customer = await get('SELECT * FROM customers WHERE id = ?', [id]);
        if (!customer) return res.status(404).json({ success: false, message: 'العميل غير موجود' });

        const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const invoiceNumber = `INV-CR-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`;

        const result = await transaction(async (tx) => {
            let totalAmount = 0;
            let totalCost = 0;
            const processedItems = [];

            for (const item of items) {
                const qty = Math.max(0.01, Number(item.quantity) || 1);
                const price = Math.max(0, Number(item.unitPrice) || 0);
                const lineTotal = qty * price;
                totalAmount += lineTotal;

                let product = null;
                if (item.productId) {
                    product = await tx.get('SELECT * FROM products WHERE id = ?', [item.productId]);
                }
                if (!product && item.name && item.name.trim()) {
                    product = await tx.get('SELECT * FROM products WHERE name = ? COLLATE NOCASE', [item.name.trim()]);
                }
                if (!product) {
                    const itemName = item.name ? item.name.trim() : 'صنف نوتة عام';
                    const insProd = await tx.run(`
                        INSERT INTO products (name, unit, selling_price, cost_price, avg_cost, current_stock, is_active)
                        VALUES (?, ?, ?, ?, ?, ?, 1)
                    `, [itemName, item.unit || 'قطعة', price, price * 0.8, price * 0.8, 0]);
                    product = { id: insProd.lastID, name: itemName, cost_price: price * 0.8, avg_cost: price * 0.8 };
                }

                const costPrice = product.avg_cost || product.cost_price || 0;
                totalCost += (qty * costPrice);

                const currentStock = Number(product.current_stock) || 0;
                const newStock = currentStock - qty;

                processedItems.push({
                    productId: product.id,
                    name: product.name,
                    quantity: qty,
                    currentStock,
                    newStock,
                    unitPrice: price,
                    costPrice,
                    subtotal: lineTotal
                });

                // Deduct stock if active
                await tx.run('UPDATE products SET current_stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [newStock, product.id]);
            }

            const paid = Math.max(0, Number(paidAmount) || 0);
            const remaining = Math.max(0, totalAmount - paid);
            const profit = totalAmount - totalCost;
            const status = remaining === 0 ? 'paid' : (paid > 0 ? 'partial' : 'credit');

            // Insert into sales
            const insSale = await tx.run(`
                INSERT INTO sales (
                    invoice_number, sale_date, customer_id, subtotal, discount, tax,
                    total_amount, paid_amount, remaining_amount, total_cost, profit,
                    payment_method, status, user_id, notes
                ) VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, 'credit', ?, ?, ?)
            `, [
                invoiceNumber, saleDate, customer.id, totalAmount, totalAmount, paid, remaining,
                totalCost, profit, status, req.user?.id || null, notes || 'قيد مشتريات بالشكك'
            ]);

            const saleId = insSale.lastID;

            // Insert sale_items and stock_movements for complete inventory link
            for (const pi of processedItems) {
                await tx.run(`
                    INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, cost_price, discount, subtotal)
                    VALUES (?, ?, ?, ?, ?, 0, ?)
                `, [saleId, pi.productId, pi.quantity, pi.unitPrice, pi.costPrice, pi.subtotal]);

                // Record stock movement (حركة مخزن - مبيعات آجل)
                await tx.run(`
                    INSERT INTO stock_movements (
                        product_id, movement_type, quantity, previous_stock, new_stock, unit_cost, reference_id, reference_type, notes, user_id
                    ) VALUES (?, 'SALE', ?, ?, ?, ?, ?, 'CREDIT_SALE', ?, ?)
                `, [
                    pi.productId,
                    -pi.quantity,
                    pi.currentStock,
                    pi.newStock,
                    pi.costPrice,
                    saleId,
                    `مبيعات نوتة آجل - عميل: ${customer.name} (فاتورة ${invoiceNumber})`,
                    req.user?.id || null
                ]);
            }

            // Update customer balance
            const newBalance = customer.current_balance + remaining;
            await tx.run('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, customer.id]);

            // If cash was paid partially, record in cash drawer
            if (paid > 0) {
                await recordCashMovement({
                    type: 'IN',
                    source: 'SALE',
                    amount: paid,
                    referenceId: saleId,
                    notes: `سداد جزئي عند الشراء بالآجل: ${customer.name} (${invoiceNumber})`,
                    userId: req.user?.id || null
                }, tx);
            }

            return {
                saleId,
                invoiceNumber,
                totalAmount,
                paidAmount: paid,
                remainingAmount: remaining,
                previousBalance: customer.current_balance,
                newBalance
            };
        });

        res.json({
            success: true,
            message: `تم قيد المشتريات في نوتة العميل بنجاح (المبلغ: ${result.totalAmount.toFixed(2)} ج.م)`,
            sale: result
        });
    } catch (err) {
        console.error('Record credit sale error:', err);
        res.status(500).json({ success: false, message: 'فشل قيد المشتريات: ' + err.message });
    }
}

// Delete / Reverse a Customer Payment
async function deleteCustomerPayment(req, res) {
    const { id } = req.params;
    try {
        const payment = await get('SELECT * FROM customer_payments WHERE id = ?', [id]);
        if (!payment) return res.status(404).json({ success: false, message: 'سند السداد غير موجود' });

        const customer = await get('SELECT * FROM customers WHERE id = ?', [payment.customer_id]);

        await transaction(async (tx) => {
            if (customer) {
                const newBalance = customer.current_balance + payment.amount;
                await tx.run('UPDATE customers SET current_balance = ? WHERE id = ?', [newBalance, customer.id]);
            }

            if (payment.payment_method === 'cash') {
                await recordCashMovement({
                    type: 'OUT',
                    source: 'EXPENSE',
                    amount: payment.amount,
                    referenceId: payment.id,
                    notes: `إلغاء سند سداد عميل #${payment.payment_number}`,
                    userId: req.user?.id || null
                }, tx);
            }

            await tx.run('DELETE FROM customer_payments WHERE id = ?', [payment.id]);

            await logAudit({
                userId: req.user?.id,
                action: 'DELETE_CUSTOMER_PAYMENT',
                entity: 'CUSTOMER_PAYMENTS',
                entityId: payment.id,
                details: { amount: payment.amount, customerId: payment.customer_id, paymentNumber: payment.payment_number },
                ip: req.ip
            });
        });

        res.json({ success: true, message: 'تم إلغاء سند السداد وإعادة المبلغ لرصيد العميل وتعديل الخزينة.' });
    } catch (err) {
        console.error('Delete payment error:', err);
        res.status(500).json({ success: false, message: 'فشل إلغاء السداد: ' + err.message });
    }
}

module.exports = {
    getCustomers,
    getCustomerDetails,
    createCustomer,
    updateCustomer,
    deleteCustomer,
    recordPayment,
    deleteCustomerPayment,
    recordCreditSale,
    getCustomerStatement,
    getOverdueReport
};

