-- Supermarket POS & ERP Database Schema
PRAGMA foreign_keys = ON;

-- 1. Users & Roles
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'cashier', -- 'admin', 'manager', 'cashier', 'inventory'
    pin_code TEXT, -- Manager/Admin authorization PIN
    phone TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 2. Product Categories
CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    icon TEXT,
    display_order INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 3. Suppliers
CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    company_name TEXT,
    address TEXT,
    balance REAL NOT NULL DEFAULT 0.0, -- Positive means supermarket owes supplier (Payable)
    payment_terms_days INTEGER DEFAULT 30,
    notes TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. Customers
CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    credit_limit REAL NOT NULL DEFAULT 0.0,
    payment_terms_days INTEGER NOT NULL DEFAULT 30,
    current_balance REAL NOT NULL DEFAULT 0.0, -- Positive means customer owes supermarket (Receivable)
    notes TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 5. Products
CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    barcode TEXT UNIQUE,
    internal_code TEXT UNIQUE,
    name TEXT NOT NULL,
    alt_name TEXT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    brand TEXT,
    unit TEXT NOT NULL DEFAULT 'قطعة',
    packaging_type TEXT NOT NULL DEFAULT 'علبة', -- 'علبة', 'كرتونة', 'باكت', 'دستة', 'قطعة فردية'
    units_per_box INTEGER NOT NULL DEFAULT 1,    -- عدد القطع داخل العبوة/الكرتونة
    box_cost_price REAL NOT NULL DEFAULT 0.0,    -- سعر شراء العبوة/الكرتونة
    cost_price REAL NOT NULL DEFAULT 0.0,       -- Latest purchase price (per piece)
    avg_cost REAL NOT NULL DEFAULT 0.0,         -- Weighted average cost
    selling_price REAL NOT NULL DEFAULT 0.0,    -- Retail price
    min_stock REAL NOT NULL DEFAULT 5.0,
    max_stock REAL NOT NULL DEFAULT 100.0,
    current_stock REAL NOT NULL DEFAULT 0.0,
    has_expiry INTEGER NOT NULL DEFAULT 0,
    expiry_date DATE,
    supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
    is_quick_product INTEGER NOT NULL DEFAULT 0, -- Display in POS quick panel
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 6. Product Barcodes (Supports multiple manufacturer barcodes per item)
CREATE TABLE IF NOT EXISTS product_barcodes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    barcode TEXT UNIQUE NOT NULL,
    is_primary INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 7. Purchases
CREATE TABLE IF NOT EXISTS purchases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT UNIQUE NOT NULL,
    supplier_id INTEGER REFERENCES suppliers(id) ON DELETE SET NULL,
    supplier_invoice_no TEXT,
    purchase_date DATE NOT NULL,
    subtotal REAL NOT NULL DEFAULT 0.0,
    discount REAL NOT NULL DEFAULT 0.0,
    total_amount REAL NOT NULL DEFAULT 0.0,
    paid_amount REAL NOT NULL DEFAULT 0.0,
    remaining_amount REAL NOT NULL DEFAULT 0.0, -- Credit to supplier
    payment_method TEXT NOT NULL DEFAULT 'cash', -- 'cash', 'credit', 'card', 'partial'
    notes TEXT,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 8. Purchase Items
CREATE TABLE IF NOT EXISTS purchase_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    purchase_id INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity REAL NOT NULL,
    unit_cost REAL NOT NULL,
    discount REAL NOT NULL DEFAULT 0.0,
    total REAL NOT NULL,
    expiry_date DATE,
    batch_number TEXT
);

-- 9. Sales
CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number TEXT UNIQUE NOT NULL,
    sale_date DATETIME NOT NULL,
    customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
    subtotal REAL NOT NULL DEFAULT 0.0,
    discount REAL NOT NULL DEFAULT 0.0,
    tax REAL NOT NULL DEFAULT 0.0,
    total_amount REAL NOT NULL DEFAULT 0.0,
    paid_amount REAL NOT NULL DEFAULT 0.0,
    remaining_amount REAL NOT NULL DEFAULT 0.0, -- Credit sale / accounts receivable
    total_cost REAL NOT NULL DEFAULT 0.0,       -- COGS (Cost of Goods Sold frozen at sale time)
    profit REAL NOT NULL DEFAULT 0.0,           -- Net revenue minus COGS
    payment_method TEXT NOT NULL DEFAULT 'cash', -- 'cash', 'credit', 'card', 'partial'
    due_date DATE,                             -- For credit sales
    status TEXT NOT NULL DEFAULT 'paid',        -- 'paid', 'credit', 'partial', 'cancelled'
    user_id INTEGER REFERENCES users(id),
    notes TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 10. Sale Items
CREATE TABLE IF NOT EXISTS sale_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity REAL NOT NULL,
    unit_price REAL NOT NULL,
    cost_price REAL NOT NULL, -- Frozen average cost at moment of transaction
    discount REAL NOT NULL DEFAULT 0.0,
    subtotal REAL NOT NULL
);

-- 11. Stock Movements (The immutable inventory ledger)
CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id),
    movement_type TEXT NOT NULL, -- 'OPENING', 'PURCHASE', 'SALE', 'RETURN_IN', 'RETURN_OUT', 'WASTE', 'ADJUSTMENT'
    quantity REAL NOT NULL,      -- Positive for in, negative for out
    previous_stock REAL NOT NULL,
    new_stock REAL NOT NULL,
    unit_cost REAL,
    reference_id INTEGER,
    reference_type TEXT,
    notes TEXT,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 12. Customer Payments (Collections)
CREATE TABLE IF NOT EXISTS customer_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_number TEXT UNIQUE NOT NULL,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    amount REAL NOT NULL,
    payment_date DATETIME NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'cash',
    previous_balance REAL NOT NULL,
    new_balance REAL NOT NULL,
    notes TEXT,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 13. Supplier Payments (Disbursements)
CREATE TABLE IF NOT EXISTS supplier_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_number TEXT UNIQUE NOT NULL,
    supplier_id INTEGER NOT NULL REFERENCES suppliers(id),
    amount REAL NOT NULL,
    payment_date DATETIME NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'cash',
    previous_balance REAL NOT NULL,
    new_balance REAL NOT NULL,
    notes TEXT,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 14. Returns
CREATE TABLE IF NOT EXISTS returns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    return_number TEXT UNIQUE NOT NULL,
    return_type TEXT NOT NULL, -- 'CUSTOMER' or 'SUPPLIER'
    party_id INTEGER,          -- customer_id or supplier_id
    reference_invoice_id INTEGER,
    return_date DATETIME NOT NULL,
    total_amount REAL NOT NULL,
    refund_method TEXT NOT NULL DEFAULT 'cash', -- 'cash', 'account_credit'
    reason TEXT,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 15. Return Items
CREATE TABLE IF NOT EXISTS return_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    return_id INTEGER NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity REAL NOT NULL,
    unit_price REAL NOT NULL,
    unit_cost REAL NOT NULL,
    restock INTEGER NOT NULL DEFAULT 1 -- Return item back to available stock
);

-- 16. Waste & Spoilage Records
CREATE TABLE IF NOT EXISTS waste_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    record_number TEXT UNIQUE NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id),
    quantity REAL NOT NULL,
    unit_cost REAL NOT NULL, -- Calculated using cost price!
    total_cost REAL NOT NULL,
    reason TEXT NOT NULL, -- 'EXPIRED', 'DAMAGED', 'BROKEN', 'LOST', 'SPOILED', 'OTHER'
    waste_date DATETIME NOT NULL,
    notes TEXT,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 17. Stock Take Sessions & Adjustments
CREATE TABLE IF NOT EXISTS stock_take_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_code TEXT UNIQUE NOT NULL,
    start_date DATETIME NOT NULL,
    status TEXT NOT NULL DEFAULT 'open', -- 'open', 'completed'
    notes TEXT,
    user_id INTEGER REFERENCES users(id),
    completed_at DATETIME
);

CREATE TABLE IF NOT EXISTS stock_adjustments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER REFERENCES stock_take_sessions(id) ON DELETE SET NULL,
    product_id INTEGER NOT NULL REFERENCES products(id),
    system_quantity REAL NOT NULL,
    actual_quantity REAL NOT NULL,
    difference REAL NOT NULL,
    unit_cost REAL NOT NULL,
    total_variance_value REAL NOT NULL,
    reason TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 18. Expenses
CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL, -- 'Rent', 'Electricity', 'Water', 'Salaries', 'Transport', 'Maintenance', 'Packaging', 'Other'
    amount REAL NOT NULL,
    expense_date DATE NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'cash',
    notes TEXT,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 19. Cash Vault Transactions
CREATE TABLE IF NOT EXISTS cash_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_type TEXT NOT NULL, -- 'IN', 'OUT'
    source TEXT NOT NULL,           -- 'SALE_CASH', 'CUSTOMER_PAYMENT', 'PURCHASE_CASH', 'SUPPLIER_PAYMENT', 'EXPENSE', 'MANUAL_IN', 'MANUAL_OUT'
    amount REAL NOT NULL,
    balance_after REAL NOT NULL,
    reference_id INTEGER,
    notes TEXT,
    user_id INTEGER REFERENCES users(id),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 20. Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id),
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    entity_id INTEGER,
    details TEXT, -- JSON details of before/after
    ip_address TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for lightning fast lookups
CREATE INDEX IF NOT EXISTS idx_products_barcode ON products(barcode);
CREATE INDEX IF NOT EXISTS idx_products_internal ON products(internal_code);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_product_barcodes ON product_barcodes(barcode);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_due ON sales(due_date);
CREATE INDEX IF NOT EXISTS idx_purchases_date ON purchases(purchase_date);
CREATE INDEX IF NOT EXISTS idx_purchases_supplier ON purchases(supplier_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_product ON stock_movements(product_id);
CREATE INDEX IF NOT EXISTS idx_customer_payments_cust ON customer_payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_waste_date ON waste_records(waste_date);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(expense_date);
