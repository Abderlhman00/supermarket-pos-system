const BASE_URL = '/api';

function getToken() {
    return localStorage.getItem('token');
}

export function setToken(token) {
    if (token) localStorage.setItem('token', token);
    else localStorage.removeItem('token');
}

export function getCurrentUser() {
    const userStr = localStorage.getItem('user');
    try {
        return userStr ? JSON.parse(userStr) : null;
    } catch {
        return null;
    }
}

export function setCurrentUser(user) {
    if (user) localStorage.setItem('user', JSON.stringify(user));
    else localStorage.removeItem('user');
}

async function request(endpoint, options = {}) {
    const url = `${BASE_URL}${endpoint}`;
    const token = getToken();

    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...options.headers
    };

    try {
        const response = await fetch(url, { ...options, headers });
        const data = await response.json();

        if (!response.ok) {
            if (response.status === 401) {
                setToken(null);
                setCurrentUser(null);
            }
            throw new Error(data.message || 'حدث خطأ في استجابة الخادم');
        }

        return data;
    } catch (err) {
        throw err;
    }
}

export const api = {
    // Auth
    login: (username, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
    getMe: () => request('/auth/me'),
    verifyPin: (pin) => request('/auth/verify-pin', { method: 'POST', body: JSON.stringify({ pin }) }),
    getUsers: () => request('/auth/users'),
    createUser: (userData) => request('/auth/users', { method: 'POST', body: JSON.stringify(userData) }),
    updateUser: (id, userData) => request('/auth/users/' + id, { method: 'PUT', body: JSON.stringify(userData) }),
    deleteUser: (id) => request('/auth/users/' + id, { method: 'DELETE' }),

    // Categories & Products
    getCategories: () => request('/categories'),
    createCategory: (data) => request('/categories', { method: 'POST', body: JSON.stringify(data) }),
    getProducts: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/products${q ? '?' + q : ''}`);
    },
    getQuickProducts: () => request('/products/quick'),
    getProductByBarcode: (barcode) => request(`/products/barcode/${encodeURIComponent(barcode)}`),
    lookupBarcode: (barcode) => request(`/products/lookup-barcode/${encodeURIComponent(barcode)}`),
    getEgyptianCatalog: () => request('/products/catalog/egyptian'),
    importCatalogProducts: (items) => request('/products/catalog/import', { method: 'POST', body: JSON.stringify({ items }) }),
    quickUpdatePrice: (id, data) => request(`/products/${id}/quick-price`, { method: 'PATCH', body: JSON.stringify(data) }),
    updateProductDeal: (id, data) => request(`/products/${id}/deal`, { method: 'PATCH', body: JSON.stringify(data) }),
    getProductById: (id) => request(`/products/${id}`),
    createProduct: (data) => request('/products', { method: 'POST', body: JSON.stringify(data) }),
    updateProduct: (id, data) => request(`/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
    deleteAllProducts: () => request('/products/all', { method: 'DELETE' }),
    getStoreSettings: () => request('/store/settings'),
    updateStoreSettings: (settings) => request('/store/settings', { method: 'POST', body: JSON.stringify({ settings }) }),

    // POS & Sales
    checkout: (saleData) => request('/pos/checkout', { method: 'POST', body: JSON.stringify(saleData) }),
    getSales: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/pos/sales${q ? '?' + q : ''}`);
    },
    getSaleDetails: (id) => request(`/pos/sales/${id}`),
    cancelSale: (id, data = {}) => request(`/pos/sales/${id}/cancel`, { method: 'POST', body: JSON.stringify(data) }),
    deleteSale: (id, data = {}) => request(`/pos/sales/${id}`, { method: 'DELETE', body: JSON.stringify(data) }),
    resetSystemData: (data = {}) => request('/system/reset-data', { method: 'POST', body: JSON.stringify(data) }),

    // Purchases
    createPurchase: (purchaseData) => request('/purchases', { method: 'POST', body: JSON.stringify(purchaseData) }),
    getPurchases: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/purchases${q ? '?' + q : ''}`);
    },
    getPurchaseDetails: (id) => request(`/purchases/${id}`),
    cancelPurchase: (id, data = {}) => request(`/purchases/${id}/cancel`, { method: 'POST', body: JSON.stringify(data) }),

    // Inventory & Stock Taking
    getInventorySummary: () => request('/inventory/summary'),
    getStockMovements: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/inventory/movements${q ? '?' + q : ''}`);
    },
    createStockTakeSession: (data) => request('/inventory/stock-take/sessions', { method: 'POST', body: JSON.stringify(data) }),
    recordStockAdjustment: (data) => request('/inventory/stock-take/adjust', { method: 'POST', body: JSON.stringify(data) }),
    batchStockAdjustments: (data) => request('/inventory/stock-take/batch-adjust', { method: 'POST', body: JSON.stringify(data) }),
    getStockAdjustments: (sessionId) => request(`/inventory/stock-take/adjustments${sessionId ? '?sessionId=' + sessionId : ''}`),
    closeStockTakeSession: (id) => request(`/inventory/stock-take/sessions/${id}/close`, { method: 'PUT' }),

    // Customers & Credit
    getCustomers: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/customers${q ? '?' + q : ''}`);
    },
    getCustomerDetails: (id) => request(`/customers/${id}`),
    getCustomerStatement: (id, params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/customers/${id}/statement${q ? '?' + q : ''}`);
    },
    createCustomer: (data) => request('/customers', { method: 'POST', body: JSON.stringify(data) }),
    updateCustomer: (id, data) => request(`/customers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteCustomer: (id) => request(`/customers/${id}`, { method: 'DELETE' }),
    recordCustomerPayment: (data) => request('/customers/payments/record', { method: 'POST', body: JSON.stringify(data) }),
    recordCreditSale: (id, data) => request(`/customers/${id}/credit-sale`, { method: 'POST', body: JSON.stringify(data) }),
    deleteCustomerPayment: (id) => request(`/customers/payments/${id}`, { method: 'DELETE' }),
    getOverdueReport: () => request('/customers/reports/overdue'),

    // Suppliers & Payables
    getSuppliers: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/suppliers${q ? '?' + q : ''}`);
    },
    getSupplierDetails: (id) => request(`/suppliers/${id}`),
    getSupplierStatement: (id) => request(`/suppliers/${id}/statement`),
    createSupplier: (data) => request('/suppliers', { method: 'POST', body: JSON.stringify(data) }),
    updateSupplier: (id, data) => request(`/suppliers/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteSupplier: (id) => request(`/suppliers/${id}`, { method: 'DELETE' }),
    recordSupplierPayment: (data) => request('/suppliers/payments/record', { method: 'POST', body: JSON.stringify(data) }),

    // Returns
    processReturn: (data) => request('/returns', { method: 'POST', body: JSON.stringify(data) }),
    getReturns: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/returns${q ? '?' + q : ''}`);
    },

    // Waste
    recordWaste: (data) => request('/waste', { method: 'POST', body: JSON.stringify(data) }),
    getWasteRecords: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/waste${q ? '?' + q : ''}`);
    },

    // Expenses
    createExpense: (data) => request('/expenses', { method: 'POST', body: JSON.stringify(data) }),
    getExpenses: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/expenses${q ? '?' + q : ''}`);
    },

    // Cash
    getCashSummary: () => request('/cash'),
    recordManualCash: (data) => request('/cash/manual', { method: 'POST', body: JSON.stringify(data) }),

    // Reports
    getProfitAndLoss: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/reports/pnl${q ? '?' + q : ''}`);
    },
    getDailyReconciliation: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/reports/daily-reconciliation${q ? '?' + q : ''}`);
    },
    getSalesByProduct: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/reports/sales-by-product${q ? '?' + q : ''}`);
    },
    getSalesByCategory: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/reports/sales-by-category${q ? '?' + q : ''}`);
    },

    // Dashboard
    getDashboard: () => request('/dashboard'),

    // Audit Logs
    getAuditLogs: (params = {}) => {
        const q = new URLSearchParams(params).toString();
        return request(`/audit-logs${q ? '?' + q : ''}`);
    },

    // Licensing & Hardware Lock
    getLicenseStatus: () => request('/license/status'),
    getMachineId: () => request('/license/machine-id'),
    activateLicense: (licenseKey, storeName) => request('/license/activate', { method: 'POST', body: JSON.stringify({ licenseKey, storeName }) }),

    // Backup & System
    getBackupStats: () => request('/system/backup/stats'),
    downloadBackupUrl: '/api/system/backup/download',
    triggerBackupDownload: () => {
        const token = getToken();
        const url = `/api/system/backup/download${token ? `?token=${encodeURIComponent(token)}` : ''}`;
        window.location.href = url;
    }
};
