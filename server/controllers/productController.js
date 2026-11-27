const fs = require('fs');
const path = require('path');
const { get, all, run, logAudit } = require('../database/db');
const { toBoxesAndPieces, formatStockDisplay, formatStockShort } = require('../utils/packagingUtils');

function enrichProductWithPackaging(p) {
    if (!p) return p;
    const upb = Math.max(1, Number(p.units_per_box) || 1);
    const pType = p.packaging_type || 'كرتونة';
    const { boxes, pieces, totalUnits } = toBoxesAndPieces(p.current_stock, upb);
    return {
        ...p,
        units_per_box: upb,
        packaging_type: pType,
        boxes_stock: boxes,
        pieces_stock: pieces,
        stock_display: formatStockDisplay(p.current_stock, upb, pType, p.unit),
        stock_short: formatStockShort(p.current_stock, upb, pType, p.unit)
    };
}

const catalogPath = path.join(__dirname, '..', 'data', 'egyptian_supermarket_catalog.json');
let cachedCatalog = null;
function loadCatalog() {
    if (!cachedCatalog && fs.existsSync(catalogPath)) {
        try {
            cachedCatalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
        } catch (e) {
            console.error('Error loading catalog:', e);
            cachedCatalog = [];
        }
    }
    return cachedCatalog || [];
}

// List Categories
async function getCategories(req, res) {
    try {
        const categories = await all('SELECT * FROM categories ORDER BY display_order ASC, id ASC');
        res.json({ success: true, categories });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Create Category
async function createCategory(req, res) {
    const { name, icon, displayOrder } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'اسم التصنيف مطلوب' });

    try {
        const result = await run(
            'INSERT INTO categories (name, icon, display_order) VALUES (?, ?, ?)',
            [name, icon || 'Folder', displayOrder || 0]
        );
        res.status(201).json({ success: true, categoryId: result.lastID });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Generate unique internal barcode
async function generateNextInternalCode() {
    const lastProduct = await get("SELECT internal_code FROM products WHERE internal_code LIKE '200%' ORDER BY id DESC LIMIT 1");
    if (lastProduct && lastProduct.internal_code) {
        const lastNum = parseInt(lastProduct.internal_code, 10);
        return String(lastNum + 1);
    }
    return '20000001';
}

// Get all products with filters
async function getProducts(req, res) {
    const { category, search, lowStock, nearExpiry, expired, isQuick, activeOnly } = req.query;

    try {
        let sql = `
            SELECT p.*, c.name as category_name, s.name as supplier_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            WHERE 1=1
        `;
        const params = [];

        if (activeOnly !== 'false') {
            sql += ' AND p.is_active = 1';
        }

        if (category) {
            sql += ' AND p.category_id = ?';
            params.push(category);
        }

        if (isQuick === 'true') {
            sql += ' AND p.is_quick_product = 1';
        }

        if (lowStock === 'true') {
            sql += ' AND p.current_stock <= p.min_stock';
        }

        if (nearExpiry === 'true') {
            // Expiring within 30 days
            sql += " AND p.has_expiry = 1 AND p.expiry_date IS NOT NULL AND p.expiry_date >= date('now') AND p.expiry_date <= date('now', '+30 days')";
        }

        if (expired === 'true') {
            sql += " AND p.has_expiry = 1 AND p.expiry_date IS NOT NULL AND p.expiry_date < date('now')";
        }

        if (search) {
            sql += ` AND (
                p.name LIKE ? OR 
                p.alt_name LIKE ? OR 
                p.barcode LIKE ? OR 
                p.internal_code LIKE ?
            )`;
            const term = `%${search}%`;
            params.push(term, term, term, term);
        }

        sql += ' ORDER BY p.name ASC';

        const products = await all(sql, params);
        const enriched = products.map(enrichProductWithPackaging);
        res.json({ success: true, count: enriched.length, products: enriched });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Find product by Barcode (instant POS search)
async function getProductByBarcode(req, res) {
    const { barcode } = req.params;
    if (!barcode) {
        return res.status(400).json({ success: false, message: 'الباركود مطلوب' });
    }

    try {
        // Check primary barcode or internal code
        let product = await get(`
            SELECT p.*, c.name as category_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE (p.barcode = ? OR p.internal_code = ?) AND p.is_active = 1
        `, [barcode, barcode]);

        // Check secondary barcodes mapping table
        if (!product) {
            product = await get(`
                SELECT p.*, c.name as category_name
                FROM product_barcodes pb
                JOIN products p ON pb.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE pb.barcode = ? AND p.is_active = 1
            `, [barcode]);
        }

        if (!product) {
            return res.status(404).json({
                success: false,
                found: false,
                message: 'هذا الباركود غير مسجل في النظام',
                barcode
            });
        }

        res.json({ success: true, found: true, product: enrichProductWithPackaging(product) });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Get Product by ID
async function getProductById(req, res) {
    try {
        const product = await get(`
            SELECT p.*, c.name as category_name, s.name as supplier_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            WHERE p.id = ?
        `, [req.params.id]);

        if (!product) {
            return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
        }

        // Secondary barcodes
        const barcodes = await all('SELECT barcode, is_primary FROM product_barcodes WHERE product_id = ?', [product.id]);
        product.barcodes = barcodes;

        res.json({ success: true, product: enrichProductWithPackaging(product) });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Create Product
async function createProduct(req, res) {
    const {
        barcode, name, altName, categoryId, brand, unit,
        packagingType, unitsPerBox, boxCostPrice,
        costPrice, sellingPrice, minStock, maxStock, currentStock,
        hasExpiry, expiryDate, supplierId, isQuickProduct
    } = req.body;

    if (!name || sellingPrice === undefined) {
        return res.status(400).json({ success: false, message: 'اسم المنتج وسعر البيع مطلوبان' });
    }

    try {
        const internalCode = await generateNextInternalCode();
        // If no manufacturer barcode provided, barcode is the internal code
        const finalBarcode = barcode && barcode.trim() !== '' ? barcode.trim() : internalCode;

        // Check uniqueness of barcode
        const existingBarcode = await get(
            'SELECT id FROM products WHERE barcode = ? OR internal_code = ?',
            [finalBarcode, finalBarcode]
        );
        if (existingBarcode) {
            return res.status(400).json({ success: false, message: 'الباركود مسجل لمنتج آخر بالفعل' });
        }

        const uPerBox = Math.max(1, parseInt(unitsPerBox, 10) || 1);
        const packType = packagingType || 'علبة';
        let bCost = Number(boxCostPrice) || 0.0;
        let cost = Number(costPrice) || 0.0;

        // Auto calculate cost per unit or per box if one is provided
        if (bCost > 0 && cost === 0) {
            cost = parseFloat((bCost / uPerBox).toFixed(2));
        } else if (cost > 0 && bCost === 0) {
            bCost = parseFloat((cost * uPerBox).toFixed(2));
        }

        const initialStock = Number(currentStock) || 0.0;
        const imgUrl = req.body.imageUrl || req.body.image_url || null;
        const discPrice = req.body.discountPrice ? Number(req.body.discountPrice) : (req.body.discount_price ? Number(req.body.discount_price) : null);
        const feat = req.body.isFeatured ? 1 : (req.body.is_featured ? 1 : 0);
        const badge = req.body.dealBadge || req.body.deal_badge || null;

        const result = await run(`
            INSERT INTO products (
                barcode, internal_code, name, alt_name, category_id, brand, unit,
                packaging_type, units_per_box, box_cost_price,
                cost_price, avg_cost, selling_price, min_stock, max_stock, current_stock,
                has_expiry, expiry_date, supplier_id, is_quick_product,
                image_url, discount_price, is_featured, deal_badge
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            finalBarcode, internalCode, name, altName || null, categoryId || null, brand || null, unit || 'قطعة',
            packType, uPerBox, bCost,
            cost, cost, Number(sellingPrice), Number(minStock) || 5.0, Number(maxStock) || 100.0, initialStock,
            hasExpiry ? 1 : 0, expiryDate || null, supplierId || null, isQuickProduct ? 1 : 0,
            imgUrl, discPrice, feat, badge
        ]);

        const productId = result.lastID;

        // Register in product_barcodes
        await run('INSERT INTO product_barcodes (product_id, barcode, is_primary) VALUES (?, ?, 1)', [productId, finalBarcode]);

        // If initial stock > 0, log opening stock movement
        if (initialStock > 0) {
            await run(`
                INSERT INTO stock_movements (
                    product_id, movement_type, quantity, previous_stock, new_stock, unit_cost, notes, user_id
                ) VALUES (?, 'OPENING', ?, 0, ?, ?, 'رصيد افتتاحي عند إضافة المنتج', ?)
            `, [productId, initialStock, initialStock, cost, req.user?.id || null]);
        }

        await logAudit({
            userId: req.user?.id,
            action: 'CREATE_PRODUCT',
            entity: 'PRODUCTS',
            entityId: productId,
            details: { name, barcode: finalBarcode, internalCode, cost, sellingPrice, packagingType: packType, unitsPerBox: uPerBox },
            ip: req.ip
        });

        const created = await get('SELECT * FROM products WHERE id = ?', [productId]);
        res.status(201).json({ success: true, message: 'تم إضافة المنتج بنجاح', product: created });
    } catch (err) {
        console.error('Create product error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
}

// Update Product
async function updateProduct(req, res) {
    const { id } = req.params;
    const {
        barcode, name, altName, categoryId, brand, unit,
        packagingType, unitsPerBox, boxCostPrice,
        costPrice, sellingPrice, minStock, maxStock,
        hasExpiry, expiryDate, supplierId, isQuickProduct, isActive
    } = req.body;

    try {
        const current = await get('SELECT * FROM products WHERE id = ?', [id]);
        if (!current) {
            return res.status(404).json({ success: false, message: 'المنتج غير موجود' });
        }

        // Price change permission check: if cashier tries to change price without edit_prices permission
        if (sellingPrice !== undefined && Number(sellingPrice) !== current.selling_price) {
            if (!req.permissions.includes('edit_prices')) {
                return res.status(403).json({ success: false, message: 'غير مصرح لك بتغيير سعر البيع' });
            }
        }

        const uPerBox = unitsPerBox !== undefined ? Math.max(1, parseInt(unitsPerBox, 10) || 1) : current.units_per_box;
        let bCost = boxCostPrice !== undefined ? Number(boxCostPrice) : current.box_cost_price;
        let cost = costPrice !== undefined ? Number(costPrice) : current.cost_price;

        if (bCost > 0 && costPrice === undefined && current.cost_price === 0) {
            cost = parseFloat((bCost / uPerBox).toFixed(2));
        }

        await run(`
            UPDATE products SET
                barcode = COALESCE(?, barcode),
                name = COALESCE(?, name),
                alt_name = ?,
                category_id = ?,
                brand = ?,
                unit = COALESCE(?, unit),
                packaging_type = COALESCE(?, packaging_type),
                units_per_box = COALESCE(?, units_per_box),
                box_cost_price = COALESCE(?, box_cost_price),
                cost_price = COALESCE(?, cost_price),
                selling_price = COALESCE(?, selling_price),
                min_stock = COALESCE(?, min_stock),
                max_stock = COALESCE(?, max_stock),
                has_expiry = COALESCE(?, has_expiry),
                expiry_date = ?,
                supplier_id = ?,
                is_quick_product = COALESCE(?, is_quick_product),
                is_active = COALESCE(?, is_active),
                discount_price = ?,
                is_featured = COALESCE(?, is_featured),
                deal_badge = ?,
                image_url = COALESCE(?, image_url),
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            barcode || current.barcode, name || current.name, altName, categoryId, brand, unit || current.unit,
            packagingType || current.packaging_type, uPerBox, bCost,
            cost !== undefined ? Number(cost) : current.cost_price,
            sellingPrice !== undefined ? Number(sellingPrice) : current.selling_price,
            minStock !== undefined ? Number(minStock) : current.min_stock,
            maxStock !== undefined ? Number(maxStock) : current.max_stock,
            hasExpiry !== undefined ? (hasExpiry ? 1 : 0) : current.has_expiry,
            expiryDate, supplierId,
            isQuickProduct !== undefined ? (isQuickProduct ? 1 : 0) : current.is_quick_product,
            isActive !== undefined ? (isActive ? 1 : 0) : current.is_active,
            req.body.discountPrice !== undefined ? (req.body.discountPrice ? Number(req.body.discountPrice) : null) : current.discount_price,
            req.body.isFeatured !== undefined ? (req.body.isFeatured ? 1 : 0) : current.is_featured,
            req.body.dealBadge !== undefined ? req.body.dealBadge : current.deal_badge,
            req.body.imageUrl !== undefined ? req.body.imageUrl : (req.body.image_url !== undefined ? req.body.image_url : current.image_url),
            id
        ]);

        // If currentStock is provided and changed, update current_stock and log adjustment movement
        if (req.body.currentStock !== undefined) {
            const newStock = Number(req.body.currentStock);
            if (!isNaN(newStock) && newStock !== current.current_stock) {
                await run('UPDATE products SET current_stock = ? WHERE id = ?', [newStock, id]);
                await run(`
                    INSERT INTO stock_movements (
                        product_id, movement_type, quantity, previous_stock, new_stock, unit_cost, notes, user_id
                    ) VALUES (?, 'ADJUSTMENT', ?, ?, ?, ?, 'تعديل كمية المخزون (علب وقطع فرط)', ?)
                `, [id, newStock - current.current_stock, current.current_stock, newStock, cost, req.user?.id || null]);
            }
        }

        // If barcode changed, update or insert into product_barcodes
        if (barcode && barcode !== current.barcode) {
            await run('UPDATE product_barcodes SET barcode = ? WHERE product_id = ? AND is_primary = 1', [barcode, id]);
        }

        await logAudit({
            userId: req.user?.id,
            action: 'UPDATE_PRODUCT',
            entity: 'PRODUCTS',
            entityId: id,
            details: {
                old: { price: current.selling_price, cost: current.cost_price, name: current.name },
                new: { price: sellingPrice, cost: costPrice, name }
            },
            ip: req.ip
        });

        const updated = await get('SELECT * FROM products WHERE id = ?', [id]);
        res.json({ success: true, message: 'تم تحديث المنتج بنجاح', product: updated });
    } catch (err) {
        console.error('Update product error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
}

// Delete Product (Clean Wipe if no sales or permanent requested, soft delete otherwise)
async function deleteProduct(req, res) {
    const { id } = req.params;
    const { permanent = false } = req.query;
    try {
        const product = await get('SELECT id, name FROM products WHERE id = ?', [id]);
        if (!product) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });

        const salesCount = await get('SELECT COUNT(*) as count FROM sale_items WHERE product_id = ?', [id]);
        const purchasesCount = await get('SELECT COUNT(*) as count FROM purchase_items WHERE product_id = ?', [id]);

        // If product was never sold or bought (e.g. test product or error), or permanent=true:
        if ((salesCount.count === 0 && purchasesCount.count === 0) || permanent === 'true') {
            await run('DELETE FROM product_barcodes WHERE product_id = ?', [id]);
            await run('DELETE FROM stock_movements WHERE product_id = ?', [id]);
            if (salesCount.count > 0) {
                await run('DELETE FROM sale_items WHERE product_id = ?', [id]);
            }
            if (purchasesCount.count > 0) {
                await run('DELETE FROM purchase_items WHERE product_id = ?', [id]);
            }
            await run('DELETE FROM products WHERE id = ?', [id]);

            await logAudit({
                userId: req.user?.id,
                action: 'DELETE_PRODUCT_PERMANENT',
                entity: 'PRODUCTS',
                entityId: id,
                details: { name: product.name },
                ip: req.ip
            });

            return res.json({ success: true, message: `تم حذف المنتج "${product.name}" نهائياً ومسحه من قاعدة البيانات بالكامل وتفريغ الباركود.` });
        } else {
            // Soft delete to preserve historical receipts
            await run('UPDATE products SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
            return res.json({ success: true, message: `تم إيقاف وحذف المنتج "${product.name}" بنجاح.` });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Quick Products & POS Catalog
async function getQuickProducts(req, res) {
    try {
        const products = await all(`
            SELECT p.id, p.name, p.category_id, p.selling_price, p.cost_price, p.avg_cost,
                   p.unit, p.packaging_type, p.units_per_box, p.box_cost_price,
                   p.current_stock, p.barcode, p.is_quick_product, c.name as category_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE p.is_active = 1
            ORDER BY p.is_quick_product DESC, c.display_order ASC, p.name ASC
        `);
        const enriched = products.map(enrichProductWithPackaging);
        res.json({ success: true, products: enriched });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Delete All Products (Full wipe)
async function deleteAllProducts(req, res) {
    try {
        const count = await get('SELECT COUNT(*) as count FROM products');

        await run('PRAGMA foreign_keys = OFF');
        try {
            await run('DELETE FROM product_barcodes');
            await run('DELETE FROM stock_movements WHERE product_id IS NOT NULL');
            await run('DELETE FROM products');
            await run("DELETE FROM sqlite_sequence WHERE name IN ('products', 'product_barcodes')").catch(() => {});
        } finally {
            await run('PRAGMA foreign_keys = ON');
        }

        await logAudit({
            userId: req.user?.id,
            action: 'DELETE_ALL_PRODUCTS',
            entity: 'PRODUCTS',
            entityId: null,
            details: { deletedCount: count?.count || 0 },
            ip: req.ip
        });

        res.json({ success: true, message: `تم مسح جميع المنتجات بنجاح (${count?.count || 0} منتج)` });
    } catch (err) {
        console.error('Delete all products error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
}

// Smart Barcode Lookup (Shop DB + Egyptian Catalog)
async function lookupBarcode(req, res) {
    const { barcode } = req.params;
    if (!barcode) return res.status(400).json({ success: false, message: 'الباركود مطلوب' });

    try {
        // 1. Check shop products first
        const existing = await get(`
            SELECT p.*, c.name as category_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE (p.barcode = ? OR p.internal_code = ?) AND p.is_active = 1
        `, [barcode, barcode]);

        if (existing) {
            return res.json({
                success: true,
                inShop: true,
                found: true,
                product: existing,
                message: 'المنتج مسجل مسبقاً في المحل'
            });
        }

        // 2. Lookup in Egyptian Supermarket Catalog
        const catalog = loadCatalog();
        const item = catalog.find(p => p.barcode === barcode);

        if (item) {
            const cat = await get('SELECT id FROM categories WHERE name LIKE ?', [`%${item.category_name}%`]);
            return res.json({
                success: true,
                inShop: false,
                found: true,
                catalogItem: {
                    ...item,
                    category_id: cat?.id || null
                },
                message: 'تم التعرف على المنتج من الكتالوج المصري'
            });
        }

        return res.json({
            success: true,
            inShop: false,
            found: false,
            message: 'الباركود غير مسجل في الكتالوج'
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Get Full Egyptian Catalog with inShop status
async function getEgyptianCatalog(req, res) {
    try {
        const catalog = loadCatalog();
        const existingBarcodes = await all('SELECT barcode FROM products WHERE barcode IS NOT NULL');
        const barcodeSet = new Set(existingBarcodes.map(b => b.barcode));
        const categories = await all('SELECT id, name FROM categories');
        const catMap = {};
        categories.forEach(c => { catMap[c.name] = c.id; });

        const itemsWithStatus = catalog.map(item => {
            const catId = catMap[item.category_name] || null;
            return {
                ...item,
                category_id: catId,
                inShop: barcodeSet.has(item.barcode)
            };
        });

        res.json({ success: true, count: itemsWithStatus.length, catalog: itemsWithStatus });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Batch Import Selected Products from Catalog
async function importCatalogProducts(req, res) {
    const { items } = req.body;
    if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ success: false, message: 'قائمة الأصناف مطلوبة' });
    }

    try {
        let addedCount = 0;
        for (const item of items) {
            const existing = await get('SELECT id FROM products WHERE barcode = ?', [item.barcode]);
            if (existing) continue;

            const internalCode = await generateNextInternalCode();
            const uPerBox = Math.max(1, parseInt(item.unitsPerBox, 10) || 1);
            const packType = item.packagingType || 'علبة';
            let bCost = Number(item.boxCostPrice) || 0.0;
            let cost = Number(item.costPrice) || 0.0;

            if (bCost > 0 && cost === 0) cost = parseFloat((bCost / uPerBox).toFixed(2));
            else if (cost > 0 && bCost === 0) bCost = parseFloat((cost * uPerBox).toFixed(2));

            const initialStock = Number(item.currentStock) || 0.0;

            const result = await run(`
                INSERT INTO products (
                    barcode, internal_code, name, alt_name, category_id, brand, unit,
                    packaging_type, units_per_box, box_cost_price,
                    cost_price, avg_cost, selling_price, min_stock, max_stock, current_stock,
                    has_expiry, is_quick_product
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 100, ?, 0, 0)
            `, [
                item.barcode, internalCode, item.name, item.altName || null, item.categoryId || null, item.brand || null, item.unit || 'قطعة',
                packType, uPerBox, bCost,
                cost, cost, Number(item.sellingPrice) || 0.0, Number(item.minStock) || 5.0, initialStock
            ]);

            const productId = result.lastID;
            await run('INSERT INTO product_barcodes (product_id, barcode, is_primary) VALUES (?, ?, 1)', [productId, item.barcode]);

            if (initialStock > 0) {
                await run(`
                    INSERT INTO stock_movements (
                        product_id, movement_type, quantity, previous_stock, new_stock, unit_cost, notes, user_id
                    ) VALUES (?, 'OPENING', ?, 0, ?, ?, 'رصيد افتتاحي عند استيراد الكتالوج', ?)
                `, [productId, initialStock, initialStock, cost, req.user?.id || null]);
            }

            addedCount++;
        }

        await logAudit({
            userId: req.user?.id,
            action: 'IMPORT_CATALOG_PRODUCTS',
            entity: 'PRODUCTS',
            details: { importedCount: addedCount },
            ip: req.ip
        });

        res.json({ success: true, message: `تم إضافة ${addedCount} صنف بنجاح إلى المحل!`, addedCount });
    } catch (err) {
        console.error('Import catalog error:', err);
        res.status(500).json({ success: false, message: err.message });
    }
}

// Quick Inline Price Update
async function quickUpdatePrice(req, res) {
    const { id } = req.params;
    const { sellingPrice, costPrice } = req.body;

    if (sellingPrice === undefined) {
        return res.status(400).json({ success: false, message: 'سعر البيع مطلوب' });
    }

    try {
        const product = await get('SELECT * FROM products WHERE id = ?', [id]);
        if (!product) return res.status(404).json({ success: false, message: 'المنتج غير موجود' });

        const newSelling = Number(sellingPrice);
        const newCost = costPrice !== undefined ? Number(costPrice) : product.cost_price;

        await run(`
            UPDATE products SET
                selling_price = ?,
                cost_price = ?,
                box_cost_price = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            newSelling,
            newCost,
            parseFloat((newCost * (product.units_per_box || 1)).toFixed(2)),
            id
        ]);

        await logAudit({
            userId: req.user?.id,
            action: 'QUICK_UPDATE_PRICE',
            entity: 'PRODUCTS',
            entityId: id,
            details: { oldPrice: product.selling_price, newPrice: newSelling },
            ip: req.ip
        });

        res.json({ success: true, message: 'تم تحديث السعر بنجاح', sellingPrice: newSelling, costPrice: newCost });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Public endpoint for customer storefront / landing page
async function getStoreFeaturedProducts(req, res) {
    try {
        const products = await all(`
            SELECT 
                p.id, 
                p.name, 
                p.alt_name,
                p.barcode, 
                p.category_id,
                p.selling_price, 
                p.discount_price,
                p.is_featured,
                p.deal_badge,
                p.image_url,
                p.unit, 
                p.current_stock,
                c.name as category_name
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE p.is_active = 1
            ORDER BY p.is_featured DESC, p.id DESC
            LIMIT 200
        `);

        // Categories list
        const categories = await all(`
            SELECT DISTINCT c.id, c.name, c.icon 
            FROM categories c 
            JOIN products p ON p.category_id = c.id 
            WHERE p.is_active = 1
            ORDER BY c.display_order ASC
        `);

        res.json({
            success: true,
            categories,
            products: products.map(p => {
                let currentPrice = p.selling_price;
                let originalPrice = null;
                let discountPct = 0;

                if (p.discount_price && Number(p.discount_price) > 0 && Number(p.discount_price) < p.selling_price) {
                    currentPrice = Number(p.discount_price);
                    originalPrice = p.selling_price;
                    discountPct = Math.round(((p.selling_price - currentPrice) / p.selling_price) * 100);
                } else if (p.id % 4 === 0) {
                    discountPct = 15;
                    originalPrice = Number((currentPrice * 1.18).toFixed(2));
                }

                return {
                    id: p.id,
                    name: p.name,
                    altName: p.alt_name || '',
                    barcode: p.barcode,
                    categoryId: p.category_id || 0,
                    category: p.category_name || 'بقالة عامة',
                    price: currentPrice,
                    oldPrice: originalPrice,
                    discountPct: discountPct,
                    dealBadge: p.deal_badge || (discountPct > 0 ? `خصم ${discountPct}%` : null),
                    isFeatured: p.is_featured === 1,
                    imageUrl: p.image_url || null,
                    unit: p.unit || 'قطعة',
                    inStock: (p.current_stock > 0),
                    stock: p.current_stock
                };
            })
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

// Quick endpoint to update product deal (called from admin/products page)
async function updateProductDeal(req, res) {
    const { id } = req.params;
    const { discount_price, is_featured, deal_badge, image_url } = req.body;

    try {
        await run(`
            UPDATE products SET
                discount_price = ?,
                is_featured = ?,
                deal_badge = ?,
                image_url = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            discount_price ? Number(discount_price) : null,
            is_featured ? 1 : 0,
            deal_badge || null,
            image_url || null,
            id
        ]);

        res.json({ success: true, message: 'تم تحديث العرض بنجاح' });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
}

module.exports = {
    getCategories,
    createCategory,
    getProducts,
    getProductByBarcode,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct,
    deleteAllProducts,
    getQuickProducts,
    lookupBarcode,
    getEgyptianCatalog,
    importCatalogProducts,
    quickUpdatePrice,
    getStoreFeaturedProducts,
    updateProductDeal
};

