const bcrypt = require('bcryptjs');
const { initSchema, run, get, all, logAudit, recordCashMovement } = require('./db');

async function seed() {
    console.log('--- Starting Database Seeding ---');
    await initSchema();

    // Check if users already seeded
    const existingUsers = await get('SELECT COUNT(*) as count FROM users');
    if (existingUsers && existingUsers.count > 0) {
        console.log('Database already seeded. Skipping initial seeding.');
        return;
    }

    // 1. Seed Users
    const salt = await bcrypt.genSalt(10);
    const adminPass = await bcrypt.hash('admin123', salt);
    const managerPass = await bcrypt.hash('manager123', salt);
    const cashierPass = await bcrypt.hash('cashier123', salt);
    const invPass = await bcrypt.hash('inv123', salt);

    await run(`INSERT INTO users (username, password_hash, full_name, role, pin_code, phone) VALUES
        ('admin', ?, 'عبد الرحمن أحمد (مدير النظام)', 'admin', '1234', '01011112222'),
        ('manager', ?, 'مدير الفرع - محمود سامي', 'manager', '5678', '01122223333'),
        ('cashier', ?, 'كاشير - علي حسن', 'cashier', '1111', '01233334444'),
        ('inventory', ?, 'أمين المخزن - إبراهيم عمر', 'inventory', '2222', '01544445555')`,
        [adminPass, managerPass, cashierPass, invPass]
    );
    console.log('Seeded Users: admin, manager, cashier, inventory');

    // 2. Seed Categories
    const categories = [
        { name: 'بسكوتات وشيبسيات ومقرمشات', icon: 'Cookie', display_order: 1 },
        { name: 'مياه وغازيات وعصائر', icon: 'CupSoda', display_order: 2 },
        { name: 'ألبان وأجبان وبيض', icon: 'Milk', display_order: 3 },
        { name: 'شوكولاتات وحلويات ومسليات', icon: 'Candy', display_order: 4 },
        { name: 'مكرونة وأرز وبقوليات', icon: 'Wheat', display_order: 5 },
        { name: 'معلبات وزيوت وصلصات', icon: 'Soup', display_order: 6 },
        { name: 'منظفات ومناديل وعناية بالمنزل', icon: 'Sparkles', display_order: 7 },
        { name: 'مخبوزات وسلع طازجة', icon: 'Apple', display_order: 8 }
    ];
    for (const cat of categories) {
        await run('INSERT INTO categories (name, icon, display_order) VALUES (?, ?, ?)', [cat.name, cat.icon, cat.display_order]);
    }
    console.log('Seeded Categories');

    // 3. Seed Suppliers
    const suppliers = [
        { name: 'شركة بيبسي كولا مصر', phone: '0223456789', company_name: 'بيبسيكو للتوزيع', address: 'مدينة نصر، القاهرة', balance: 4500.0 },
        { name: 'شركة جهينة للصناعات الغذائية', phone: '0238350000', company_name: 'جهينة جروب', address: 'السادس من أكتوبر', balance: 6200.0 },
        { name: 'شركة الضحى للأغذية والحبوب', phone: '0224567890', company_name: 'الضحى للصناعات', address: 'العبور، القليوبية', balance: 2100.0 },
        { name: 'شركة صافولا للأغذية والزيوت', phone: '0233445566', company_name: 'صافولا مصر (عافية، سلايت)', address: 'العاشر من رمضان', balance: 3400.0 },
        { name: 'شركة بروكتر آند جامبل (P&G)', phone: '0228889999', company_name: 'P&G مصر', address: 'المعادي، القاهرة', balance: 1800.0 }
    ];
    for (const s of suppliers) {
        await run(
            'INSERT INTO suppliers (name, phone, company_name, address, balance) VALUES (?, ?, ?, ?, ?)',
            [s.name, s.phone, s.company_name, s.address, s.balance]
        );
    }
    console.log('Seeded Suppliers');

    // 4. Seed Customers
    const customers = [
        { name: 'عميل نقدي عام', phone: '0000000000', address: 'مشتريات نقدية', credit_limit: 0, payment_terms_days: 0, current_balance: 0 },
        { name: 'أحمد محمود السعيد', phone: '01098765432', address: 'عمارة 12، شارع النصر', credit_limit: 5000, payment_terms_days: 15, current_balance: 1450.0 },
        { name: 'محمد عبد الله حسن', phone: '01155443322', address: 'فيلا 4، حي الزهور', credit_limit: 8000, payment_terms_days: 30, current_balance: 6200.0 }, // Overdue scenario
        { name: 'فاطمة علي إبراهيم', phone: '01222334455', address: 'شقة 6، شارع الجمهورية', credit_limit: 2000, payment_terms_days: 7, current_balance: 1920.0 }, // Close to limit
        { name: 'كافيه ومطعم البرنس', phone: '01055566677', address: 'الميدان الرئيسي', credit_limit: 15000, payment_terms_days: 30, current_balance: 4800.0 }
    ];
    for (const c of customers) {
        await run(
            'INSERT INTO customers (name, phone, address, credit_limit, payment_terms_days, current_balance) VALUES (?, ?, ?, ?, ?, ?)',
            [c.name, c.phone, c.address, c.credit_limit, c.payment_terms_days, c.current_balance]
        );
    }
    console.log('Seeded Customers');

    // 5. Seed Products (Realistic supermarket catalog with real barcodes)
    const products = [
        // Beverages
        { barcode: '6221234567890', internal: '20000001', name: 'بيبسي كانز 330 مل', alt_name: 'Pepsi Can 330ml', cat: 1, unit: 'علبة', cost: 10.5, avg_cost: 10.5, price: 14.0, stock: 120, min: 24, quick: 1, exp: 0 },
        { barcode: '6221234567891', internal: '20000002', name: 'كوكاكولا كانز 330 مل', alt_name: 'Coca Cola Can 330ml', cat: 1, unit: 'علبة', cost: 10.5, avg_cost: 10.5, price: 14.0, stock: 95, min: 24, quick: 1, exp: 0 },
        { barcode: '6221001002003', internal: '20000003', name: 'مياه نستله 600 مل', alt_name: 'Nestle Pure Life 600ml', cat: 1, unit: 'زجاجة', cost: 4.5, avg_cost: 4.5, price: 7.0, stock: 240, min: 48, quick: 1, exp: 0 },
        { barcode: '6221001002004', internal: '20000004', name: 'مياه نستله 1.5 لتر', alt_name: 'Nestle Pure Life 1.5L', cat: 1, unit: 'زجاجة', cost: 7.5, avg_cost: 7.5, price: 11.0, stock: 110, min: 24, quick: 1, exp: 0 },
        { barcode: '6221123445566', internal: '20000005', name: 'عصير جهينة بيور برتقال 1 لتر', alt_name: 'Juhayna Pure Orange 1L', cat: 1, unit: 'علبة', cost: 32.0, avg_cost: 32.0, price: 42.0, stock: 35, min: 10, quick: 0, exp: 1, exp_date: '2026-12-30' },
        { barcode: '6221123445567', internal: '20000006', name: 'عصير جهينة مانجو 200 مل', alt_name: 'Juhayna Mango 200ml', cat: 1, unit: 'علبة', cost: 8.0, avg_cost: 8.0, price: 11.0, stock: 80, min: 20, quick: 1, exp: 1, exp_date: '2026-11-15' },

        // Dairy & Cheese
        { barcode: '6221055001122', internal: '20000007', name: 'حليب جهينة كامل الدسم 1 لتر', alt_name: 'Juhayna Full Cream Milk 1L', cat: 2, unit: 'علبة', cost: 38.0, avg_cost: 38.0, price: 46.0, stock: 50, min: 15, quick: 1, exp: 1, exp_date: '2026-11-20' },
        { barcode: '6221055001123', internal: '20000008', name: 'زبادي جهينة طبيعي 105 جم', alt_name: 'Juhayna Plain Yoghurt 105g', cat: 2, unit: 'علبة', cost: 7.5, avg_cost: 7.5, price: 10.0, stock: 45, min: 20, quick: 1, exp: 1, exp_date: '2026-10-05' }, // Near expiry test
        { barcode: '6222011002233', internal: '20000009', name: 'جبنة دومتي بلس فيتا 500 جم', alt_name: 'Domty Feta Cheese 500g', cat: 2, unit: 'علبة', cost: 31.0, avg_cost: 31.0, price: 40.0, stock: 40, min: 10, quick: 0, exp: 1, exp_date: '2027-01-15' },
        { barcode: '6222011002234', internal: '20000010', name: 'جبنة كيري 12 قطعة', alt_name: 'Kiri Cheese 12 Portions', cat: 2, unit: 'علبة', cost: 72.0, avg_cost: 72.0, price: 90.0, stock: 25, min: 8, quick: 0, exp: 1, exp_date: '2027-02-10' },

        // Grocery & Grains
        { barcode: '6223000551122', internal: '20000011', name: 'أرز الضحى مصري 1 كجم', alt_name: 'El-Doha Egyptian Rice 1kg', cat: 3, unit: 'كيس', cost: 33.0, avg_cost: 33.0, price: 42.0, stock: 90, min: 20, quick: 1, exp: 0 },
        { barcode: '6223000551123', internal: '20000012', name: 'سكر الأسرة فاخر 1 كجم', alt_name: 'El-Osra Sugar 1kg', cat: 3, unit: 'كيس', cost: 28.0, avg_cost: 28.0, price: 36.0, stock: 120, min: 30, quick: 1, exp: 0 },
        { barcode: '6223000551124', internal: '20000013', name: 'مكرونة الملكة فرن 400 جم', alt_name: 'El-Maleka Penne 400g', cat: 3, unit: 'كيس', cost: 9.5, avg_cost: 9.5, price: 13.0, stock: 150, min: 30, quick: 0, exp: 0 },
        { barcode: '6223000551125', internal: '20000014', name: 'شاي العروسة ناعم 250 جم', alt_name: 'El-Arosa Tea 250g', cat: 3, unit: 'باكت', cost: 48.0, avg_cost: 48.0, price: 60.0, stock: 65, min: 15, quick: 1, exp: 0 },

        // Canned & Oils
        { barcode: '6224001122334', internal: '20000015', name: 'زيت ذرة عافية 800 مل', alt_name: 'Afia Corn Oil 800ml', cat: 4, unit: 'زجاجة', cost: 82.0, avg_cost: 82.0, price: 98.0, stock: 40, min: 12, quick: 0, exp: 0 },
        { barcode: '6224001122335', internal: '20000016', name: 'زيت عباد الشمس سلايت 750 مل', alt_name: 'Slight Sunflower Oil 750ml', cat: 4, unit: 'زجاجة', cost: 64.0, avg_cost: 64.0, price: 78.0, stock: 55, min: 15, quick: 0, exp: 0 },
        { barcode: '6224001122336', internal: '20000017', name: 'تونة صن شاين قطع 185 جم', alt_name: 'Sun Shine Tuna Chunks 185g', cat: 4, unit: 'علبة', cost: 45.0, avg_cost: 45.0, price: 58.0, stock: 60, min: 15, quick: 0, exp: 1, exp_date: '2028-06-30' },
        { barcode: '6224001122337', internal: '20000018', name: 'فول أمريكانا سادة 400 جم', alt_name: 'Americana Plain Fava Beans 400g', cat: 4, unit: 'علبة', cost: 16.0, avg_cost: 16.0, price: 22.0, stock: 75, min: 20, quick: 0, exp: 1, exp_date: '2027-08-20' },

        // Snacks & Confectionery
        { barcode: '6221008899001', internal: '20000019', name: 'شيبسي عائلي جبنة متبلة 90 جم', alt_name: 'Chipsy Cheese 90g', cat: 5, unit: 'كيس', cost: 11.5, avg_cost: 11.5, price: 15.0, stock: 85, min: 20, quick: 1, exp: 0 },
        { barcode: '6221008899002', internal: '20000020', name: 'شوكولاتة جلاكسي سادة 40 جم', alt_name: 'Galaxy Smooth Milk 40g', cat: 5, unit: 'قطعة', cost: 24.0, avg_cost: 24.0, price: 32.0, stock: 45, min: 10, quick: 1, exp: 0 },
        { barcode: '6221008899003', internal: '20000021', name: 'بسكويت أوريو الأصلي 6 قطع', alt_name: 'Oreo Original 6 Pack', cat: 5, unit: 'باكت', cost: 9.0, avg_cost: 9.0, price: 12.0, stock: 110, min: 24, quick: 1, exp: 0 },
        { barcode: '6221008899004', internal: '20000022', name: 'كيك هوهوز شوكولاتة', alt_name: 'Hohos Chocolate Cake', cat: 5, unit: 'قطعة', cost: 6.0, avg_cost: 6.0, price: 8.0, stock: 90, min: 25, quick: 1, exp: 0 },

        // Detergents & Home Care
        { barcode: '6225007788990', internal: '20000023', name: 'مسحوق أريال أوتوماتيك 2.5 كجم', alt_name: 'Ariel Auto Powder 2.5kg', cat: 6, unit: 'كيس', cost: 175.0, avg_cost: 175.0, price: 215.0, stock: 18, min: 5, quick: 0, exp: 0 },
        { barcode: '6225007788991', internal: '20000024', name: 'سائل غسيل الأطباق فيري 650 مل', alt_name: 'Fairy Lemon Dishwash 650ml', cat: 6, unit: 'زجاجة', cost: 36.0, avg_cost: 36.0, price: 46.0, stock: 30, min: 8, quick: 0, exp: 0 },
        { barcode: '6225007788992', internal: '20000025', name: 'صابون ديتول أصلي 165 جم', alt_name: 'Dettol Original Soap 165g', cat: 6, unit: 'قطعة', cost: 21.0, avg_cost: 21.0, price: 28.0, stock: 40, min: 10, quick: 0, exp: 0 },

        // Fresh & Bakery (Internal Barcodes without external barcodes initially)
        { barcode: null, internal: '20000026', name: 'خبز بلدي طازج (ربطة 5 أرغفة)', alt_name: 'Fresh Egyptian Baladi Bread', cat: 7, unit: 'ربطة', cost: 7.0, avg_cost: 7.0, price: 10.0, stock: 50, min: 15, quick: 1, exp: 0 },
        { barcode: null, internal: '20000027', name: 'فينو سوبر ماركت (كيس 5 أرغفة)', alt_name: 'Fino Bread Bag 5pcs', cat: 7, unit: 'كيس', cost: 8.0, avg_cost: 8.0, price: 12.0, stock: 40, min: 10, quick: 1, exp: 0 },
        { barcode: null, internal: '20000028', name: 'بيض مائدة أبيض (كرتونة 30 بيضة)', alt_name: 'White Table Eggs Tray 30pcs', cat: 7, unit: 'كرتونة', cost: 145.0, avg_cost: 145.0, price: 165.0, stock: 22, min: 6, quick: 1, exp: 1, exp_date: '2026-10-10' }
    ];

    for (const p of products) {
        // If no external barcode, the barcode field defaults to the internal code for seamless scanning
        const mainBarcode = p.barcode || p.internal;
        const res = await run(
            `INSERT INTO products (
                barcode, internal_code, name, alt_name, category_id, unit,
                cost_price, avg_cost, selling_price, min_stock, current_stock,
                has_expiry, expiry_date, is_quick_product
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                mainBarcode, p.internal, p.name, p.alt_name, p.cat, p.unit,
                p.cost, p.avg_cost, p.price, p.min, p.stock,
                p.exp, p.exp_date || null, p.quick
            ]
        );

        const productId = res.lastID;

        // Add primary barcode entry
        await run('INSERT INTO product_barcodes (product_id, barcode, is_primary) VALUES (?, ?, 1)', [productId, mainBarcode]);

        // Record Initial Stock Movement
        await run(
            `INSERT INTO stock_movements (
                product_id, movement_type, quantity, previous_stock, new_stock, unit_cost, notes
            ) VALUES (?, 'OPENING', ?, 0, ?, ?, 'رصيد افتتاحي أولي للمخزن')`,
            [productId, p.stock, p.stock, p.cost]
        );
    }
    console.log(`Seeded ${products.length} Products with Stock Movements and Barcodes`);

    // 6. Initial Opening Cash in Drawer / Vault (5,000 EGP)
    await recordCashMovement({
        type: 'IN',
        source: 'MANUAL_IN',
        amount: 5000.0,
        notes: 'الرصيد الافتتاحي للخزينة النقدية',
        userId: 1
    });
    console.log('Seeded Initial Cash Vault: 5,000.00 EGP');

    // 7. Initial Past Credit Sales for Overdue Demonstration
    // Create an overdue invoice for customer #3 (محمد عبد الله حسن) from 45 days ago
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 45);
    const pastDueDate = new Date();
    pastDueDate.setDate(pastDueDate.getDate() - 15); // Due 15 days ago -> OVERDUE

    const saleRes = await run(
        `INSERT INTO sales (
            invoice_number, sale_date, customer_id, subtotal, discount, total_amount,
            paid_amount, remaining_amount, total_cost, profit, payment_method, due_date, status, user_id, notes
        ) VALUES (?, ?, 3, 6200.0, 0, 6200.0, 0, 6200.0, 4800.0, 1400.0, 'credit', ?, 'credit', 1, 'فاتورة آجلة سابقة لاختبار نظام المتأخرات')`,
        ['INV-2026-0001', pastDate.toISOString(), pastDueDate.toISOString().split('T')[0]]
    );
    console.log('Seeded Overdue Credit Invoice for Customer #3');

    // 8. Initial Audit Log
    await logAudit({
        userId: 1,
        action: 'SYSTEM_INIT',
        entity: 'SYSTEM',
        entityId: 1,
        details: { message: 'تهيئة النظام والبيانات الأولية بنجاح' }
    });

    console.log('--- Database Seeding Completed Successfully! ---');
}

if (require.main === module) {
    seed().then(() => {
        console.log('Seed completed. Exiting.');
        process.exit(0);
    }).catch(err => {
        console.error('Seed failed:', err);
        process.exit(1);
    });
}

module.exports = seed;
