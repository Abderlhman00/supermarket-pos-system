const express = require('express');
const router = express.Router();

const { authenticateToken, requirePermission } = require('../middleware/auth');
const authCtrl = require('../controllers/authController');
const prodCtrl = require('../controllers/productController');
const posCtrl = require('../controllers/posController');
const purCtrl = require('../controllers/purchaseController');
const custCtrl = require('../controllers/customerController');
const supCtrl = require('../controllers/supplierController');
const invCtrl = require('../controllers/inventoryController');
const retCtrl = require('../controllers/returnsController');
const wasteCtrl = require('../controllers/wasteController');
const expCtrl = require('../controllers/expenseController');
const cashCtrl = require('../controllers/cashController');
const repCtrl = require('../controllers/reportController');
const dashCtrl = require('../controllers/dashboardController');
const auditCtrl = require('../controllers/auditController');
const sysCtrl = require('../controllers/systemController');
const storeSettingsCtrl = require('../controllers/storeSettingsController');
const licenseCtrl = require('../controllers/licenseController');
const backupCtrl = require('../controllers/backupController');

// 1. Auth & Users
router.post('/auth/login', authCtrl.login);
router.get('/auth/me', authenticateToken, authCtrl.getMe);
router.post('/auth/verify-pin', authenticateToken, authCtrl.verifyPinAction);
router.get('/auth/users', authenticateToken, requirePermission('manage_users'), authCtrl.listUsers);
router.post('/auth/users', authenticateToken, requirePermission('manage_users'), authCtrl.createUser);
router.put('/auth/users/:id', authenticateToken, requirePermission('manage_users'), authCtrl.updateUser);
router.delete('/auth/users/:id', authenticateToken, requirePermission('manage_users'), authCtrl.deleteUser);
router.post('/system/reset-data', authenticateToken, sysCtrl.resetSystemData);

// Public Storefront Routes (No Auth Required)
router.get('/store/featured-products', prodCtrl.getStoreFeaturedProducts);
router.get('/store/settings', storeSettingsCtrl.getStoreSettings);
router.post('/store/settings', authenticateToken, storeSettingsCtrl.updateStoreSettings);

// 2. Categories
router.get('/categories', authenticateToken, prodCtrl.getCategories);
router.post('/categories', authenticateToken, prodCtrl.createCategory);

// 3. Products
router.get('/products', authenticateToken, prodCtrl.getProducts);
router.get('/products/quick', authenticateToken, prodCtrl.getQuickProducts);
router.get('/products/catalog/egyptian', authenticateToken, prodCtrl.getEgyptianCatalog);
router.post('/products/catalog/import', authenticateToken, prodCtrl.importCatalogProducts);
router.get('/products/lookup-barcode/:barcode', authenticateToken, prodCtrl.lookupBarcode);
router.get('/products/barcode/:barcode', authenticateToken, prodCtrl.getProductByBarcode);
router.patch('/products/:id/quick-price', authenticateToken, prodCtrl.quickUpdatePrice);
router.patch('/products/:id/deal', authenticateToken, prodCtrl.updateProductDeal);
router.get('/products/:id', authenticateToken, prodCtrl.getProductById);
router.post('/products', authenticateToken, prodCtrl.createProduct);
router.put('/products/:id', authenticateToken, prodCtrl.updateProduct);
router.delete('/products/all', authenticateToken, requirePermission('manage_products'), prodCtrl.deleteAllProducts);
router.delete('/products/:id', authenticateToken, requirePermission('manage_products'), prodCtrl.deleteProduct);

// 4. POS & Sales
router.post('/pos/checkout', authenticateToken, requirePermission('pos_sell'), posCtrl.checkout);
router.get('/pos/sales', authenticateToken, posCtrl.listSales);
router.get('/pos/sales/:id', authenticateToken, posCtrl.getSaleDetails);
router.post('/pos/sales/:id/cancel', authenticateToken, posCtrl.cancelSale);
router.delete('/pos/sales/:id', authenticateToken, posCtrl.deleteSale);

// 5. Purchases
router.post('/purchases', authenticateToken, purCtrl.createPurchase);
router.get('/purchases', authenticateToken, purCtrl.listPurchases);
router.get('/purchases/:id', authenticateToken, purCtrl.getPurchaseDetails);
router.post('/purchases/:id/cancel', authenticateToken, purCtrl.cancelPurchase);

// 6. Inventory & Stock Taking
router.get('/inventory/summary', authenticateToken, invCtrl.getInventorySummary);
router.get('/inventory/movements', authenticateToken, invCtrl.getStockMovements);
router.post('/inventory/stock-take/sessions', authenticateToken, invCtrl.createStockTakeSession);
router.post('/inventory/stock-take/adjust', authenticateToken, invCtrl.recordStockAdjustment);
router.post('/inventory/stock-take/batch-adjust', authenticateToken, invCtrl.batchStockAdjustments);
router.get('/inventory/stock-take/adjustments', authenticateToken, invCtrl.getStockAdjustments);
router.put('/inventory/stock-take/sessions/:id/close', authenticateToken, invCtrl.closeStockTakeSession);

// 7. Customers & Credit
router.get('/customers', authenticateToken, custCtrl.getCustomers);
router.get('/customers/reports/overdue', authenticateToken, custCtrl.getOverdueReport);
router.get('/customers/:id', authenticateToken, custCtrl.getCustomerDetails);
router.get('/customers/:id/statement', authenticateToken, custCtrl.getCustomerStatement);
router.post('/customers', authenticateToken, custCtrl.createCustomer);
router.put('/customers/:id', authenticateToken, custCtrl.updateCustomer);
router.delete('/customers/:id', authenticateToken, custCtrl.deleteCustomer);
router.post('/customers/payments/record', authenticateToken, custCtrl.recordPayment);
router.post('/customers/:id/credit-sale', authenticateToken, custCtrl.recordCreditSale);
router.delete('/customers/payments/:id', authenticateToken, custCtrl.deleteCustomerPayment);

// 8. Suppliers
router.get('/suppliers', authenticateToken, supCtrl.getSuppliers);
router.get('/suppliers/:id', authenticateToken, supCtrl.getSupplierDetails);
router.get('/suppliers/:id/statement', authenticateToken, supCtrl.getSupplierStatement);
router.post('/suppliers', authenticateToken, supCtrl.createSupplier);
router.put('/suppliers/:id', authenticateToken, supCtrl.updateSupplier);
router.delete('/suppliers/:id', authenticateToken, supCtrl.deleteSupplier);
router.post('/suppliers/payments/record', authenticateToken, supCtrl.recordSupplierPayment);

// 9. Returns
router.post('/returns', authenticateToken, retCtrl.processReturn);
router.get('/returns', authenticateToken, retCtrl.listReturns);

// 10. Waste & Spoilage
router.post('/waste', authenticateToken, wasteCtrl.recordWaste);
router.get('/waste', authenticateToken, wasteCtrl.listWasteRecords);

// 11. Expenses
router.post('/expenses', authenticateToken, expCtrl.createExpense);
router.get('/expenses', authenticateToken, expCtrl.getExpenses);

// 12. Cash Vault
router.get('/cash', authenticateToken, cashCtrl.getCashSummary);
router.post('/cash/manual', authenticateToken, cashCtrl.recordManualCash);

// 13. Reports
router.get('/reports/pnl', authenticateToken, repCtrl.getProfitAndLoss);
router.get('/reports/daily-reconciliation', authenticateToken, repCtrl.getDailyReconciliation);
router.get('/reports/sales-by-product', authenticateToken, repCtrl.getSalesByProduct);
router.get('/reports/sales-by-category', authenticateToken, repCtrl.getSalesByCategory);

// 14. Executive Dashboard
router.get('/dashboard', authenticateToken, dashCtrl.getDashboardData);

// 15. Audit Logs
router.get('/audit-logs', authenticateToken, auditCtrl.getAuditLogs);

// 16. Licensing & Hardware Lock
router.get('/license/status', licenseCtrl.getLicenseStatus);
router.post('/license/activate', licenseCtrl.activate);
router.get('/license/machine-id', licenseCtrl.getMachineFingerprint);

// 17. System Backup & Health
router.get('/system/backup/download', (req, res, next) => {
    const token = (req.headers['authorization'] && req.headers['authorization'].split(' ')[1]) || req.query.token;
    if (token) {
        return authenticateToken(req, res, next);
    }
    // Allow local direct downloads from localhost machine
    const ip = req.ip || req.connection?.remoteAddress;
    const isLocal = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || req.hostname === 'localhost';
    if (isLocal) {
        return next();
    }
    return authenticateToken(req, res, next);
}, backupCtrl.downloadBackup);
router.get('/system/backup/stats', authenticateToken, backupCtrl.getBackupStats);

module.exports = router;
