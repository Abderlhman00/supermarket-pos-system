import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
    Plus, Sparkles, Check, Search, Edit3, Trash2, Printer, Camera,
    Tag, Filter, AlertTriangle, CheckCircle, X, ShieldAlert, PackagePlus, Package
} from 'lucide-react';
import BarcodeScannerModal from '../components/common/BarcodeScannerModal';
import BarcodeLabelPrinter from '../components/common/BarcodeLabelPrinter';

export default function Products() {
    const { hasPermission } = useAuth();
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [search, setSearch] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('');
    const [lowStockOnly, setLowStockOnly] = useState(false);
    const [nearExpiryOnly, setNearExpiryOnly] = useState(false);

    // Modals
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [isLabelPrinterOpen, setIsLabelPrinterOpen] = useState(false);
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [isDeleteAllOpen, setIsDeleteAllOpen] = useState(false);
    const [isDeletingAll, setIsDeletingAll] = useState(false);

    // Quick Restock Modal (إضافة وتوريد بضاعة بالعلب والقطع الفرط)
    const [isRestockOpen, setIsRestockOpen] = useState(false);
    const [restockProduct, setRestockProduct] = useState(null);
    const [addBoxes, setAddBoxes] = useState('');
    const [addPieces, setAddPieces] = useState('');
    const [isSubmittingRestock, setIsSubmittingRestock] = useState(false);

    // Egyptian Catalog Modal State
    const [isCatalogOpen, setIsCatalogOpen] = useState(false);
    const [catalogItems, setCatalogItems] = useState([]);
    const [catalogLoading, setCatalogLoading] = useState(false);
    const [catalogSearch, setCatalogSearch] = useState('');
    const [catalogCatFilter, setCatalogCatFilter] = useState('');
    const [selectedCatalogItems, setSelectedCatalogItems] = useState({}); // { [barcode]: { selected: bool, sellingPrice, costPrice, currentStock } }
    const [isImportingCatalog, setIsImportingCatalog] = useState(false);

    // Deals Management Modal State
    const [isDealsModalOpen, setIsDealsModalOpen] = useState(false);
    const [dealSelectedProductId, setDealSelectedProductId] = useState('');
    const [dealDiscountPrice, setDealDiscountPrice] = useState('');
    const [dealBadge, setDealBadge] = useState('عرض خاص 🔥');
    const [dealIsFeatured, setDealIsFeatured] = useState(false);
    const [isSavingDeal, setIsSavingDeal] = useState(false);

    // Auto-fill status in create modal
    const [barcodeLookupStatus, setBarcodeLookupStatus] = useState(null); // { found: bool, msg: string, inShop: bool }
    const [isLookingUpBarcode, setIsLookingUpBarcode] = useState(false);

    // Quick inline price editing in table
    const [editingPriceId, setEditingPriceId] = useState(null);
    const [inlineSellingPrice, setInlineSellingPrice] = useState('');
    const [inlineCostPrice, setInlineCostPrice] = useState('');
    const [feedback, setFeedback] = useState({ message: '', type: '' });

    const showFeedback = (msg, type = 'success') => {
        setFeedback({ message: msg, type });
        setTimeout(() => setFeedback({ message: '', type: '' }), 4000);
    };

    const handleDeleteAllProducts = async () => {
        try {
            setIsDeletingAll(true);
            const res = await api.deleteAllProducts();
            if (res.success) {
                setIsDeleteAllOpen(false);
                showFeedback(res.message || 'تم مسح كافة المنتجات بنجاح', 'success');
                loadData();
            }
        } catch (err) {
            showFeedback(err.message || 'فشل مسح المنتجات', 'error');
        } finally {
            setIsDeletingAll(false);
        }
    };

    // Form Data
    const [formData, setFormData] = useState({
        barcode: '',
        name: '',
        altName: '',
        categoryId: '',
        brand: '',
        unit: 'كيس',
        packagingType: 'علبة',
        unitsPerBox: 12,
        boxCount: '',
        boxCostPrice: '',
        costPrice: '',
        sellingPrice: '',
        minStock: '10',
        maxStock: '100',
        currentStock: '0',
        hasExpiry: false,
        expiryDate: '',
        supplierId: '',
        isQuickProduct: false,
        imageUrl: '',
        discountPrice: '',
        dealBadge: '',
        isFeatured: false
    });

    useEffect(() => {
        loadData();
    }, [selectedCategory, lowStockOnly, nearExpiryOnly]);

    const loadData = async () => {
        setLoading(true);
        try {
            const params = {};
            if (search) params.search = search;
            if (selectedCategory) params.category = selectedCategory;
            if (lowStockOnly) params.lowStock = 'true';
            if (nearExpiryOnly) params.nearExpiry = 'true';

            const [prodRes, catRes, supRes] = await Promise.all([
                api.getProducts(params),
                api.getCategories(),
                api.getSuppliers()
            ]);

            if (prodRes.success) setProducts(prodRes.products);
            if (catRes.success) setCategories(catRes.categories);
            if (supRes.success) setSuppliers(supRes.suppliers);
        } catch (err) {
            console.error('Failed to load products:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        loadData();
    };

    const handleOpenCreate = () => {
        setFormData({
            barcode: '',
            name: '',
            altName: '',
            categoryId: categories[0]?.id || '',
            brand: '',
            unit: 'كيس',
            packagingType: 'علبة',
            unitsPerBox: 12,
            boxCount: '',
            loosePiecesCount: '',
            boxCostPrice: '',
            costPrice: '',
            sellingPrice: '',
            minStock: '10',
            maxStock: '100',
            currentStock: '0',
            hasExpiry: false,
            expiryDate: '',
            supplierId: '',
            isQuickProduct: false,
            imageUrl: '',
            discountPrice: '',
            dealBadge: '',
            isFeatured: false
        });
        setIsCreateOpen(true);
    };

    const handleOpenEdit = (p) => {
        const pUnits = p.units_per_box || 1;
        const pPackType = p.packaging_type || 'علبة';
        const pCurrentStock = p.current_stock || 0;

        // Calculate full boxes and leftover loose pieces
        const fullBoxes = pUnits > 1 ? Math.floor(pCurrentStock / pUnits) : pCurrentStock;
        const loosePieces = pUnits > 1 ? (pCurrentStock % pUnits) : 0;

        setSelectedProduct(p);
        setFormData({
            barcode: p.barcode || '',
            name: p.name,
            altName: p.alt_name || '',
            categoryId: p.category_id || '',
            brand: p.brand || '',
            unit: p.unit || 'قطعة',
            packagingType: pPackType,
            unitsPerBox: pUnits,
            boxCount: fullBoxes > 0 ? String(fullBoxes) : '',
            loosePiecesCount: loosePieces > 0 ? String(loosePieces) : '',
            boxCostPrice: p.box_cost_price || (p.cost_price ? (p.cost_price * pUnits).toFixed(2) : ''),
            costPrice: p.cost_price || '',
            sellingPrice: p.selling_price || '',
            minStock: p.min_stock,
            maxStock: p.max_stock,
            currentStock: pCurrentStock.toString(),
            hasExpiry: Boolean(p.has_expiry),
            expiryDate: p.expiry_date || '',
            supplierId: p.supplier_id || '',
            isQuickProduct: Boolean(p.is_quick_product),
            imageUrl: p.image_url || '',
            discountPrice: p.discount_price || '',
            dealBadge: p.deal_badge || '',
            isFeatured: Boolean(p.is_featured)
        });
        setIsEditOpen(true);
    };

    const handleSaveProduct = async (e) => {
        e.preventDefault();
        try {
            if (isEditOpen && selectedProduct) {
                await api.updateProduct(selectedProduct.id, formData);
                setIsEditOpen(false);
            } else {
                await api.createProduct(formData);
                setIsCreateOpen(false);
            }
            loadData();
        } catch (err) {
            alert('خطأ أثناء الحفظ: ' + err.message);
        }
    };

    const handleDeleteProduct = async (id, name) => {
        if (!window.confirm(`هل أنت متأكد من تعطيل/حذف الصنف "${name}"؟`)) return;
        try {
            await api.deleteProduct(id);
            loadData();
        } catch (err) {
            alert('فشل الحذف: ' + err.message);
        }
    };

    // Deals Management Handlers
    const handleSaveDeal = async (e) => {
        e.preventDefault();
        if (!dealSelectedProductId) {
            alert('يرجى اختيار الصنف أولاً');
            return;
        }
        const disc = parseFloat(dealDiscountPrice);
        if (isNaN(disc) || disc <= 0) {
            alert('يرجى كتابة سعر العرض المخفض بشكل صحيح');
            return;
        }

        try {
            setIsSavingDeal(true);
            const res = await api.updateProductDeal(dealSelectedProductId, {
                discount_price: disc,
                is_featured: dealIsFeatured ? 1 : 0,
                deal_badge: dealBadge || 'عرض خاص 🔥'
            });

            if (res.success) {
                showFeedback('تم تفعيل العرض بنجاح وسيظهر فوراً في المتجر!', 'success');
                setDealDiscountPrice('');
                loadData();
            }
        } catch (err) {
            alert('فشل حفظ العرض: ' + err.message);
        } finally {
            setIsSavingDeal(false);
        }
    };

    const handleRemoveDeal = async (productId) => {
        try {
            const res = await api.updateProductDeal(productId, {
                discount_price: null,
                is_featured: 0,
                deal_badge: null
            });
            if (res.success) {
                showFeedback('تم إلغاء العرض وإعادة الصنف لسعره الطبيعي', 'success');
                loadData();
            }
        } catch (err) {
            alert('فشل إلغاء العرض: ' + err.message);
        }
    };

    // Quick Restock Handlers (إضافة وتوريد بضاعة بالعلب والقطع)
    const handleOpenRestock = (p) => {
        setRestockProduct(p);
        setAddBoxes('');
        setAddPieces('');
        setIsRestockOpen(true);
    };

    const handleSaveRestock = async (e) => {
        e.preventDefault();
        if (!restockProduct) return;
        const b = parseFloat(addBoxes) || 0;
        const p = parseFloat(addPieces) || 0;
        const u = restockProduct.units_per_box || 1;
        const addedUnits = (b * u) + p;
        if (addedUnits <= 0) {
            alert('يرجى إدخال عدد العلب أو القطع المراد إضافتها للمخزن');
            return;
        }

        try {
            setIsSubmittingRestock(true);
            const newTotal = Number(restockProduct.current_stock || 0) + addedUnits;
            const res = await api.recordStockAdjustment({
                productId: restockProduct.id,
                actualQuantity: newTotal,
                reason: `توريد سريع / إضافة بضاعة (${b > 0 ? b + ' ' + (restockProduct.packaging_type || 'علبة') : ''}${b > 0 && p > 0 ? ' + ' : ''}${p > 0 ? p + ' قطعة فرط' : ''})`
            });
            if (res.success) {
                showFeedback(`تمت إضافة ${addedUnits} ${restockProduct.unit || 'قطعة'} بنجاح لمخزون "${restockProduct.name}" 👍`, 'success');
                setIsRestockOpen(false);
                loadData();
            }
        } catch (err) {
            alert('فشل إضافة البضاعة: ' + err.message);
        } finally {
            setIsSubmittingRestock(false);
        }
    };

    // Barcode lookup for auto-fill in Create Modal
    const handleBarcodeChangeAndLookup = async (barcodeVal) => {
        const cleaned = (barcodeVal || '').trim();
        setFormData(prev => ({ ...prev, barcode: barcodeVal }));
        setBarcodeLookupStatus(null);

        if (cleaned.length < 5) return;

        try {
            setIsLookingUpBarcode(true);
            const res = await api.lookupBarcode(cleaned);
            if (res.success && res.found) {
                if (res.inShop) {
                    setBarcodeLookupStatus({
                        found: true,
                        inShop: true,
                        msg: `⚠️ الصنف مسجل مسبقاً في المحل باسم: "${res.product.name}"`
                    });
                } else if (res.catalogItem) {
                    const item = res.catalogItem;
                    setBarcodeLookupStatus({
                        found: true,
                        inShop: false,
                        msg: `✨ تم التعرف التلقائي من الكتالوج المصري: ${item.name}`
                    });
                    setFormData(prev => {
                        const uPerBox = item.units_per_box || 12;
                        const bCost = item.suggested_cost ? (item.suggested_cost * uPerBox).toFixed(2) : prev.boxCostPrice;
                        return {
                            ...prev,
                            name: item.name,
                            altName: item.alt_name || prev.altName,
                            categoryId: item.category_id || prev.categoryId || categories[0]?.id || '',
                            brand: item.brand || prev.brand,
                            unit: item.unit || prev.unit,
                            packagingType: item.packaging_type || prev.packagingType,
                            unitsPerBox: uPerBox,
                            boxCostPrice: bCost,
                            costPrice: item.suggested_cost ? item.suggested_cost.toString() : prev.costPrice,
                            sellingPrice: item.suggested_price ? item.suggested_price.toString() : prev.sellingPrice
                        };
                    });
                }
            }
        } catch (err) {
            console.error('Barcode lookup error:', err);
        } finally {
            setIsLookingUpBarcode(false);
        }
    };

    // Open Catalog Modal & load catalog
    const handleOpenCatalogModal = async () => {
        setIsCatalogOpen(true);
        setCatalogLoading(true);
        try {
            const res = await api.getEgyptianCatalog();
            if (res.success) {
                setCatalogItems(res.catalog);
                // Pre-populate selections map
                const map = {};
                res.catalog.forEach(item => {
                    map[item.barcode] = {
                        selected: false,
                        sellingPrice: item.suggested_price || '',
                        costPrice: item.suggested_cost || '',
                        currentStock: '0'
                    };
                });
                setSelectedCatalogItems(map);
            }
        } catch (err) {
            showFeedback('فشل تحميل الكتالوج المصري: ' + err.message, 'error');
        } finally {
            setCatalogLoading(false);
        }
    };

    // Toggle catalog item selection
    const toggleCatalogItem = (barcode) => {
        setSelectedCatalogItems(prev => ({
            ...prev,
            [barcode]: {
                ...prev[barcode],
                selected: !prev[barcode]?.selected
            }
        }));
    };

    // Select/Deselect All filtered
    const handleToggleAllFilteredCatalog = (shouldSelect) => {
        const filtered = getFilteredCatalog();
        setSelectedCatalogItems(prev => {
            const updated = { ...prev };
            filtered.forEach(item => {
                if (!item.inShop) {
                    updated[item.barcode] = {
                        ...updated[item.barcode],
                        selected: shouldSelect
                    };
                }
            });
            return updated;
        });
    };

    const getFilteredCatalog = () => {
        return catalogItems.filter(item => {
            const matchesSearch = !catalogSearch ||
                item.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
                item.barcode.includes(catalogSearch) ||
                (item.brand && item.brand.toLowerCase().includes(catalogSearch.toLowerCase()));
            const matchesCat = !catalogCatFilter || item.category_name === catalogCatFilter;
            return matchesSearch && matchesCat;
        });
    };

    // Import selected products into shop
    const handleConfirmImportCatalog = async () => {
        const selectedList = [];
        catalogItems.forEach(item => {
            const sel = selectedCatalogItems[item.barcode];
            if (sel && sel.selected && !item.inShop) {
                selectedList.push({
                    barcode: item.barcode,
                    name: item.name,
                    altName: item.alt_name,
                    categoryId: item.category_id,
                    brand: item.brand,
                    unit: item.unit,
                    packagingType: item.packaging_type,
                    unitsPerBox: item.units_per_box,
                    sellingPrice: Number(sel.sellingPrice) || item.suggested_price || 0,
                    costPrice: Number(sel.costPrice) || item.suggested_cost || 0,
                    currentStock: Number(sel.currentStock) || 0
                });
            }
        });

        if (selectedList.length === 0) {
            alert('يرجى تحديد صنف واحد على الأقل لإضافته للمحل');
            return;
        }

        try {
            setIsImportingCatalog(true);
            const res = await api.importCatalogProducts(selectedList);
            if (res.success) {
                showFeedback(res.message, 'success');
                setIsCatalogOpen(false);
                loadData();
            }
        } catch (err) {
            alert('فشل استيراد المنتجات: ' + err.message);
        } finally {
            setIsImportingCatalog(false);
        }
    };

    // Save Quick Inline Price Update
    const handleSaveInlinePrice = async (productId) => {
        try {
            const res = await api.quickUpdatePrice(productId, {
                sellingPrice: inlineSellingPrice,
                costPrice: inlineCostPrice ? Number(inlineCostPrice) : undefined
            });
            if (res.success) {
                setEditingPriceId(null);
                showFeedback('تم تحديث السعر بنجاح', 'success');
                loadData();
            }
        } catch (err) {
            alert('فشل تحديث السعر: ' + err.message);
        }
    };

    const handleBarcodeScanned = (code) => {
        setIsScannerOpen(false);
        if (isCreateOpen || isEditOpen) {
            handleBarcodeChangeAndLookup(code);
            return;
        }
        setSearch(code);
        // Instant search
        api.getProducts({ search: code }).then(res => {
            if (res.success) setProducts(res.products);
        });
    };

    return (
        <div className="space-y-4 pb-12">
            {/* Feedback Notification */}
            {feedback.message && (
                <div className={`p-3 rounded-2xl border flex items-center gap-2 text-xs font-bold animate-fade-in ${
                    feedback.type === 'error'
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}>
                    {feedback.type === 'error' ? <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" /> : <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />}
                    <span>{feedback.message}</span>
                </div>
            )}

            {/* Header & Actions */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Tag className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">إدارة المنتجات والباركود</h2>
                        <p className="text-[11px] text-slate-500 font-medium">الكتالوج الكامل للمنتجات والأسعار والتكلفة</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        onClick={() => setIsScannerOpen(true)}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 px-3 py-2 rounded-xl text-xs font-black transition-all shadow-2xs"
                        title="فتح كاميرا الموبايل أو اللابتوب لمسح الباركود"
                    >
                        <Camera className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>مسح باركود 📷</span>
                    </button>

                    <button
                        onClick={handleOpenCatalogModal}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 px-3 py-2 rounded-xl text-xs font-black shadow-xs transition-colors"
                        title="كتالوج بأشهر أصناف السوبرماركت المصرية للاختيار بنقرة واحدة"
                    >
                        <Sparkles className="w-4 h-4 text-slate-950 shrink-0" />
                        <span>الكتالوج المصري ✨</span>
                    </button>

                    <button
                        onClick={() => setIsDealsModalOpen(true)}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 rounded-xl text-xs font-black shadow-md shadow-rose-600/30 transition-all hover:scale-105"
                        title="تحديد عروض وخصومات تظهر على صفحة المتجر الإلكتروني"
                    >
                        <span>🔥 عروض المتجر والخصومات</span>
                    </button>

                    <button
                        onClick={handleOpenCreate}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                    >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>إضافة صنف</span>
                    </button>

                    {hasPermission('manage_products') && products.length > 0 && (
                        <button
                            onClick={() => setIsDeleteAllOpen(true)}
                            className="flex items-center justify-center gap-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-2.5 py-2 rounded-xl text-xs font-bold transition-colors shadow-2xs"
                            title="مسح وتصفير كافة المنتجات للبدء من الصفر"
                        >
                            <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            <span>مسح الكل ({products.length})</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Filters Bar */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
                    <div className="relative flex-1">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="ابحث باسم المنتج أو الباركود أو الكود الداخلي..."
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 pr-9 text-xs focus:ring-2 focus:ring-emerald-500 text-slate-800"
                        />
                        <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                    </div>
                    <button
                        type="submit"
                        className="bg-slate-800 hover:bg-slate-900 text-white px-4 py-2 rounded-xl text-xs font-bold"
                    >
                        بحث
                    </button>
                </form>

                <div className="flex items-center gap-2 flex-wrap text-xs">
                    {/* Category Filter */}
                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 font-semibold text-slate-700"
                    >
                        <option value="">جميع التصنيفات</option>
                        {categories.map(c => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                    </select>

                    {/* Low Stock Toggle */}
                    <button
                        onClick={() => setLowStockOnly(!lowStockOnly)}
                        className={`px-3 py-2 rounded-xl font-bold transition-colors ${lowStockOnly ? 'bg-amber-500 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'}`}
                    >
                        نواقص المخزون
                    </button>

                    {/* Near Expiry Toggle */}
                    <button
                        onClick={() => setNearExpiryOnly(!nearExpiryOnly)}
                        className={`px-3 py-2 rounded-xl font-bold transition-colors ${nearExpiryOnly ? 'bg-purple-600 text-white' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200'}`}
                    >
                        صلاحية قريبة (&le; 30 يوم)
                    </button>
                </div>
            </div>

            {/* Products List (Responsive: Desktop Table / Mobile Cards) */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                {/* Desktop & Tablet Table View */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3">الصنف</th>
                                <th className="p-3">الباركود</th>
                                <th className="p-3">التصنيف</th>
                                <th className="p-3">المخزون الحالي</th>
                                <th className="p-3">سعر التكلفة (متوسط)</th>
                                <th className="p-3">سعر البيع</th>
                                <th className="p-3">هامش الربح</th>
                                <th className="p-3">الصلاحية</th>
                                <th className="p-3 text-center">إجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="9" className="p-8 text-center text-slate-400 font-bold">
                                        جاري تحميل الأصناف...
                                    </td>
                                </tr>
                            ) : products.length === 0 ? (
                                <tr>
                                    <td colSpan="9" className="p-8 text-center text-slate-400 font-bold">
                                        لا توجد أصناف مطابقة للبحث
                                    </td>
                                </tr>
                            ) : (
                                products.map(p => {
                                    const margin = p.selling_price > 0
                                        ? (((p.selling_price - (p.avg_cost || p.cost_price)) / p.selling_price) * 100).toFixed(0)
                                        : 0;
                                    const isLow = p.current_stock <= p.min_stock;

                                    return (
                                        <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                                            <td className="p-3">
                                                <div className="flex items-center gap-2.5">
                                                    {p.image_url ? (
                                                        <img
                                                            src={p.image_url}
                                                            alt={p.name}
                                                            className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0 bg-slate-50"
                                                            onError={(e) => { e.target.style.display = 'none'; }}
                                                        />
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center font-bold text-xs shrink-0 border border-slate-200">
                                                            🛒
                                                        </div>
                                                    )}
                                                    <div>
                                                        <div className="font-extrabold text-slate-900">{p.name}</div>
                                                        {p.alt_name && <div className="text-[10px] text-slate-400">{p.alt_name}</div>}
                                                        {p.discount_price && (
                                                            <span className="inline-block mt-0.5 bg-rose-100 text-rose-700 text-[9px] font-black px-1.5 py-0.2 rounded ml-1">
                                                                عرض: {p.discount_price} ج.م
                                                            </span>
                                                        )}
                                                        {p.is_quick_product === 1 && (
                                                            <span className="inline-block mt-0.5 bg-emerald-100 text-emerald-800 text-[9px] font-bold px-1.5 py-0.2 rounded">
                                                                صنف سريع بالـ POS
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-3 font-mono text-slate-700">
                                                <div>{p.barcode || p.internal_code}</div>
                                                <div className="text-[9px] text-slate-400">داخلي: {p.internal_code}</div>
                                            </td>
                                            <td className="p-3 text-slate-600 font-medium">
                                                {p.category_name || 'بدون تصنيف'}
                                            </td>
                                            <td className="p-3">
                                                <div className="flex items-center gap-1.5">
                                                    <span className={`font-black px-2 py-0.5 rounded-md ${isLow ? 'bg-rose-100 text-rose-700' : 'text-slate-800'}`}>
                                                        {p.current_stock} {p.unit || 'قطعة'}
                                                    </span>
                                                    <button
                                                        onClick={() => handleOpenRestock(p)}
                                                        title="إضافة وتوريد بضاعة بالعلب والقطع"
                                                        className="px-1.5 py-0.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-md text-[10px] font-bold flex items-center gap-0.5 transition-colors shadow-2xs"
                                                    >
                                                        <Plus className="w-3 h-3 text-amber-600" />
                                                        <span>بضاعة</span>
                                                    </button>
                                                </div>
                                                {p.units_per_box > 1 && (
                                                    <div className="text-[10px] text-slate-600 font-bold mt-0.5">
                                                        {p.stock_display || `(${Math.floor(p.current_stock / p.units_per_box)} ${p.packaging_type || 'كرتونة'} + ${p.current_stock % p.units_per_box} قطعة)`}
                                                    </div>
                                                )}
                                                {isLow && <span className="block text-[9px] text-rose-600 font-bold">تحت حد الطلب ({p.min_stock})</span>}
                                            </td>
                                            <td className="p-3 font-bold text-slate-700">
                                                {hasPermission('view_cost_price') ? (
                                                    <span>{Number(p.avg_cost || p.cost_price).toFixed(2)} ج.م</span>
                                                ) : (
                                                    <span className="text-slate-400">••••</span>
                                                )}
                                            </td>
                                            <td className="p-3">
                                                {editingPriceId === p.id ? (
                                                    <div className="flex items-center gap-1">
                                                        <input
                                                            type="number"
                                                            step="0.5"
                                                            value={inlineSellingPrice}
                                                            onChange={(e) => setInlineSellingPrice(e.target.value)}
                                                            className="w-20 px-2 py-1 text-xs font-black text-emerald-700 border-2 border-emerald-500 rounded-lg bg-white"
                                                            autoFocus
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') handleSaveInlinePrice(p.id);
                                                                if (e.key === 'Escape') setEditingPriceId(null);
                                                            }}
                                                        />
                                                        <button
                                                            onClick={() => handleSaveInlinePrice(p.id)}
                                                            className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-700"
                                                            title="حفظ"
                                                        >
                                                            <Check className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            onClick={() => setEditingPriceId(null)}
                                                            className="p-1 bg-slate-200 text-slate-600 rounded hover:bg-slate-300"
                                                            title="إلغاء"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div
                                                        onClick={() => {
                                                            setEditingPriceId(p.id);
                                                            setInlineSellingPrice(p.selling_price);
                                                            setInlineCostPrice(p.cost_price);
                                                        }}
                                                        className="cursor-pointer group flex items-center gap-1.5"
                                                        title="اضغط لتعديل السعر فوراً"
                                                    >
                                                        <span className="font-black text-emerald-700 text-sm group-hover:underline">
                                                            {Number(p.selling_price).toFixed(2)} ج.م
                                                        </span>
                                                        <Edit3 className="w-3 h-3 text-slate-300 group-hover:text-emerald-600 transition-colors" />
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-3 font-bold text-slate-600">
                                                {hasPermission('view_cost_price') ? `${margin}%` : '••••'}
                                            </td>
                                            <td className="p-3 text-slate-600">
                                                {p.has_expiry === 1 && p.expiry_date ? (
                                                    <span className="text-[11px] font-medium">{p.expiry_date}</span>
                                                ) : (
                                                    <span className="text-slate-400">-</span>
                                                )}
                                            </td>
                                            <td className="p-3 text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button
                                                        onClick={() => handleOpenRestock(p)}
                                                        title="إضافة بضاعة بالعلب والقطع (توريد سريع)"
                                                        className="p-1.5 text-amber-700 hover:text-amber-800 hover:bg-amber-50 rounded-lg transition-colors"
                                                    >
                                                        <PackagePlus className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            setSelectedProduct(p);
                                                            setIsLabelPrinterOpen(true);
                                                        }}
                                                        title="طباعة ملصق الباركود"
                                                        className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                                    >
                                                        <Printer className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleOpenEdit(p)}
                                                        title="تعديل المنتج"
                                                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                    >
                                                        <Edit3 className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteProduct(p.id, p.name)}
                                                        title="تعطيل المنتج"
                                                        className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile View: High-Performance Clean Cards */}
                <div className="md:hidden divide-y divide-slate-100">
                    {loading ? (
                        <div className="p-8 text-center text-slate-400 font-bold">جاري تحميل الأصناف...</div>
                    ) : products.length === 0 ? (
                        <div className="p-8 text-center text-slate-400 font-bold">لا توجد أصناف مطابقة للبحث</div>
                    ) : (
                        products.map(p => {
                            const margin = p.selling_price > 0
                                ? (((p.selling_price - (p.avg_cost || p.cost_price)) / p.selling_price) * 100).toFixed(0)
                                : 0;
                            const isLow = p.current_stock <= p.min_stock;

                            return (
                                <div key={p.id} className="p-3.5 hover:bg-slate-50/70 transition-colors">
                                    {/* Top Row: Name, Barcode & Category */}
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1 min-w-0">
                                            <div className="font-black text-slate-900 text-sm leading-snug">
                                                {p.name}
                                            </div>
                                            <div className="flex items-center gap-1.5 flex-wrap mt-1">
                                                <span className="font-mono text-[11px] text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                                                    {p.barcode || p.internal_code}
                                                </span>
                                                {p.category_name && (
                                                    <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded font-medium">
                                                        {p.category_name}
                                                    </span>
                                                )}
                                                {p.is_quick_product === 1 && (
                                                    <span className="bg-emerald-100 text-emerald-800 text-[9px] font-bold px-1.5 py-0.2 rounded">
                                                        صنف سريع
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Price block */}
                                        <div className="text-left shrink-0">
                                            {editingPriceId === p.id ? (
                                                <div className="flex items-center gap-1">
                                                    <input
                                                        type="number"
                                                        step="0.5"
                                                        value={inlineSellingPrice}
                                                        onChange={(e) => setInlineSellingPrice(e.target.value)}
                                                        className="w-16 px-1.5 py-1 text-xs font-black text-emerald-700 border-2 border-emerald-500 rounded bg-white"
                                                        autoFocus
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') handleSaveInlinePrice(p.id);
                                                            if (e.key === 'Escape') setEditingPriceId(null);
                                                        }}
                                                    />
                                                    <button
                                                        onClick={() => handleSaveInlinePrice(p.id)}
                                                        className="p-1 bg-emerald-600 text-white rounded"
                                                    >
                                                        <Check className="w-3 h-3" />
                                                    </button>
                                                    <button
                                                        onClick={() => setEditingPriceId(null)}
                                                        className="p-1 bg-slate-200 text-slate-600 rounded"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <div
                                                    onClick={() => {
                                                        setEditingPriceId(p.id);
                                                        setInlineSellingPrice(p.selling_price);
                                                        setInlineCostPrice(p.cost_price);
                                                    }}
                                                    className="cursor-pointer group text-left"
                                                >
                                                    <div className="font-black text-emerald-700 text-sm">
                                                        {Number(p.selling_price).toFixed(2)} <span className="text-[10px] font-normal">ج.م</span>
                                                    </div>
                                                    {hasPermission('view_cost_price') && (
                                                        <div className="text-[10px] text-slate-400 font-medium">
                                                            تكلفة: {Number(p.avg_cost || p.cost_price).toFixed(2)} ({margin}%)
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Stock info and packaging */}
                                    <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-dashed border-slate-100">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className={`font-black text-xs px-2 py-0.5 rounded-md ${isLow ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-800'}`}>
                                                المخزون: {p.current_stock} {p.unit || 'قطعة'}
                                            </span>
                                            {p.units_per_box > 1 && (
                                                <span className="text-[10px] text-slate-500 font-bold">
                                                    {p.stock_display || `(${Math.floor(p.current_stock / p.units_per_box)} كرتونة + ${p.current_stock % p.units_per_box} ق)`}
                                                </span>
                                            )}
                                            {isLow && (
                                                <span className="text-[10px] text-rose-600 font-black">
                                                    ⚠️ نواقص
                                                </span>
                                            )}
                                        </div>

                                        {/* Actions Bar */}
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                                onClick={() => handleOpenRestock(p)}
                                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg text-xs font-bold flex items-center gap-1 transition-colors shadow-2xs"
                                                title="إضافة وتوريد بضاعة"
                                            >
                                                <Plus className="w-3 h-3 text-amber-600" />
                                                <span>+ بضاعة</span>
                                            </button>

                                            <button
                                                onClick={() => {
                                                    setSelectedProduct(p);
                                                    setIsLabelPrinterOpen(true);
                                                }}
                                                className="p-1.5 text-slate-500 hover:text-emerald-600 bg-slate-50 hover:bg-emerald-50 rounded-lg border border-slate-200"
                                                title="طباعة باركود"
                                            >
                                                <Printer className="w-3.5 h-3.5" />
                                            </button>

                                            <button
                                                onClick={() => handleOpenEdit(p)}
                                                className="p-1.5 text-slate-600 hover:text-blue-600 bg-slate-50 hover:bg-blue-50 rounded-lg border border-slate-200"
                                                title="تعديل المنتج"
                                            >
                                                <Edit3 className="w-3.5 h-3.5" />
                                            </button>

                                            <button
                                                onClick={() => handleDeleteProduct(p.id, p.name)}
                                                className="p-1.5 text-slate-400 hover:text-rose-600 bg-slate-50 hover:bg-rose-50 rounded-lg border border-slate-200"
                                                title="حذف الصنف"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* Create / Edit Product Modal */}
            {(isCreateOpen || isEditOpen) && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="font-black text-sm">
                                {isEditOpen ? 'تعديل بيانات المنتج' : 'إضافة منتج جديد للكتالوج'}
                            </h3>
                            <button
                                onClick={() => { setIsCreateOpen(false); setIsEditOpen(false); }}
                                className="text-slate-400 hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveProduct} className="p-5 space-y-3.5 max-h-[80vh] overflow-y-auto">
                            {/* Barcode & Auto Generator note */}
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="text-xs font-bold text-slate-700">الباركود (Barcode):</label>
                                    {isLookingUpBarcode && (
                                        <span className="text-[10px] font-bold text-blue-600 animate-pulse">
                                            🔍 جاري البحث في الكتالوج المصري...
                                        </span>
                                    )}
                                </div>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        value={formData.barcode}
                                        onChange={(e) => handleBarcodeChangeAndLookup(e.target.value)}
                                        placeholder="امسح الباركود أو اكتبه (سيتعرف النظام على المنتج تلقائياً)"
                                        className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-emerald-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setIsScannerOpen(true)}
                                        className="flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 px-3 py-2 rounded-xl text-xs font-bold transition-colors shrink-0 shadow-2xs"
                                        title="فتح كاميرا الموبايل لمسح الباركود"
                                    >
                                        <Camera className="w-4 h-4 text-emerald-600" />
                                        <span>الكاميرا 📷</span>
                                    </button>
                                </div>
                                {barcodeLookupStatus && (
                                    <div className={`mt-1 text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                                        barcodeLookupStatus.inShop
                                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                            : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                    }`}>
                                        {barcodeLookupStatus.msg}
                                    </div>
                                )}
                                <span className="text-[10px] text-slate-400">إذا كان للمنتج باركود معروف، سيتم ملء اسمه وتصنيفه ووحدته آلياً!</span>
                            </div>

                            {/* Name & Alt Name */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">اسم المنتج (عربي):</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold focus:ring-2 focus:ring-emerald-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">اسم بديل / إنجليزي:</label>
                                    <input
                                        type="text"
                                        value={formData.altName}
                                        onChange={(e) => setFormData({ ...formData, altName: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-emerald-500"
                                    />
                                </div>
                            </div>

                            {/* Category & Brand */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">التصنيف:</label>
                                    <select
                                        value={formData.categoryId}
                                        onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-emerald-500"
                                    >
                                        <option value="">بدون تصنيف</option>
                                        {categories.map(c => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">الماركة / الشركة (اختياري):</label>
                                    <input
                                        type="text"
                                        placeholder="مثال: شيبسي، كادبوري، لمار..."
                                        value={formData.brand}
                                        onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500"
                                    />
                                </div>
                            </div>

                            {/* Smart Packaging & Units Calculator */}
                            <div className="p-4 bg-amber-50/70 rounded-2xl border-2 border-amber-300 space-y-3">
                                <div className="flex items-center justify-between border-b border-amber-200/80 pb-2">
                                    <label className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                                        <span className="text-base">📦</span>
                                        <span>نظام التعبئة وحساب قطع المخزن:</span>
                                    </label>
                                    <span className="text-[10px] font-extrabold text-amber-800 bg-amber-200/70 px-2 py-0.5 rounded-full">
                                        حساب فوري ذكي
                                    </span>
                                </div>

                                <div className="grid grid-cols-3 gap-2.5">
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">نوع التعبئة / الشراء:</label>
                                        <select
                                            value={formData.packagingType}
                                            onChange={(e) => {
                                                const pType = e.target.value;
                                                const isSingle = pType === 'قطعة فردية';
                                                const u = isSingle ? 1 : (formData.unitsPerBox || 12);
                                                const bCount = parseFloat(formData.boxCount) || 0;
                                                setFormData({
                                                    ...formData,
                                                    packagingType: pType,
                                                    unitsPerBox: u,
                                                    currentStock: isSingle ? formData.currentStock : (bCount * u).toString()
                                                });
                                            }}
                                            className="w-full bg-white border border-amber-400 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 shadow-sm"
                                        >
                                            <option value="علبة">علبة</option>
                                            <option value="كرتونة">كرتونة</option>
                                            <option value="باكت">باكت</option>
                                            <option value="دستة">دستة</option>
                                            <option value="قطعة فردية">قطعة فردية (بدون تعبئة)</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                            {formData.packagingType === 'قطعة فردية' ? 'محتوى العبوة:' : `كم قطعة داخل الـ (${formData.packagingType})؟:`}
                                        </label>
                                        <input
                                            type="number"
                                            min="1"
                                            disabled={formData.packagingType === 'قطعة فردية'}
                                            value={formData.packagingType === 'قطعة فردية' ? 1 : formData.unitsPerBox}
                                            onChange={(e) => {
                                                const u = Math.max(1, parseInt(e.target.value, 10) || 1);
                                                const bCount = parseFloat(formData.boxCount) || 0;
                                                const bCost = parseFloat(formData.boxCostPrice) || 0;
                                                setFormData({
                                                    ...formData,
                                                    unitsPerBox: u,
                                                    currentStock: (bCount * u).toString(),
                                                    costPrice: bCost > 0 ? (bCost / u).toFixed(2) : formData.costPrice
                                                });
                                            }}
                                            className="w-full bg-white border border-amber-400 rounded-xl px-2.5 py-1.5 text-xs font-black text-center text-amber-950 shadow-sm disabled:bg-slate-100 disabled:text-slate-400"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">وحدة البيع للزبون:</label>
                                        <select
                                            value={formData.unit}
                                            onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                                            className="w-full bg-white border border-amber-400 rounded-xl px-2.5 py-1.5 text-xs font-bold text-slate-800 shadow-sm"
                                        >
                                            <option value="كيس">كيس</option>
                                            <option value="قطعة">قطعة</option>
                                            <option value="علبة">علبة</option>
                                            <option value="زجاجة">زجاجة</option>
                                            <option value="باكت">باكت</option>
                                            <option value="حبة">حبة</option>
                                            <option value="كجم">كجم</option>
                                            <option value="لتر">لتر</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Dynamic Box to Pieces Count — shown in BOTH create and edit modes */}
                                {formData.packagingType !== 'قطعة فردية' && (
                                    <div className="space-y-2.5 pt-1">
                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="block text-[11px] font-black text-amber-950 mb-1">
                                                    عدد الـ ({formData.packagingType}) الكاملة:
                                                </label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    placeholder="مثال: 5"
                                                    value={formData.boxCount}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        const bCount = parseFloat(val) || 0;
                                                        const u = parseInt(formData.unitsPerBox, 10) || 1;
                                                        const loose = parseFloat(formData.loosePiecesCount) || 0;
                                                        setFormData({
                                                            ...formData,
                                                            boxCount: val,
                                                            currentStock: ((bCount * u) + loose).toString()
                                                        });
                                                    }}
                                                    className="w-full bg-white border-2 border-amber-500 rounded-xl px-3 py-2 text-sm font-black text-amber-950 shadow-sm focus:ring-2 focus:ring-amber-500"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-[11px] font-black text-amber-950 mb-1">
                                                    قطع فرط (خارج الـ {formData.packagingType}):
                                                </label>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    step="any"
                                                    placeholder="مثال: 6"
                                                    value={formData.loosePiecesCount}
                                                    onChange={(e) => {
                                                        const val = e.target.value;
                                                        const loose = parseFloat(val) || 0;
                                                        const bCount = parseFloat(formData.boxCount) || 0;
                                                        const u = parseInt(formData.unitsPerBox, 10) || 1;
                                                        setFormData({
                                                            ...formData,
                                                            loosePiecesCount: val,
                                                            currentStock: ((bCount * u) + loose).toString()
                                                        });
                                                    }}
                                                    className="w-full bg-white border-2 border-slate-400 rounded-xl px-3 py-2 text-sm font-black text-slate-800 shadow-sm focus:ring-2 focus:ring-slate-400"
                                                />
                                            </div>
                                        </div>

                                        <div className="bg-emerald-600 text-white rounded-xl p-3 flex flex-col justify-center shadow-md">
                                            <span className="text-[10px] font-bold opacity-90">إجمالي قطع المخزن المحسوبة:</span>
                                            <div className="text-base font-black tracking-wide mt-0.5">
                                                {formData.currentStock || 0} {formData.unit}
                                            </div>
                                            <span className="text-[9px] opacity-80 mt-0.5">
                                                ({formData.boxCount || 0} {formData.packagingType} × {formData.unitsPerBox} {formData.unit}
                                                {parseFloat(formData.loosePiecesCount) > 0 ? ` + ${formData.loosePiecesCount} قطعة فرط` : ''})
                                            </span>
                                        </div>
                                    </div>
                                )}


                                {formData.packagingType === 'قطعة فردية' && (
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                            الرصيد بالمخزن ({formData.unit}):
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            value={formData.currentStock}
                                            onChange={(e) => setFormData({ ...formData, currentStock: e.target.value })}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold"
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Prices & Profit Margin */}
                            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
                                <div className="text-xs font-black text-slate-800 flex items-center justify-between">
                                    <span>💰 الأسعار وحساب الأرباح:</span>
                                    {formData.sellingPrice > 0 && formData.costPrice > 0 && (
                                        <span className="text-[11px] text-emerald-700 bg-emerald-100 font-bold px-2 py-0.5 rounded-full">
                                            هامش الربح: {(((Number(formData.sellingPrice) - Number(formData.costPrice)) / Number(formData.sellingPrice)) * 100).toFixed(0)}%
                                        </span>
                                    )}
                                </div>

                                <div className="grid grid-cols-3 gap-2.5">
                                    {formData.packagingType !== 'قطعة فردية' && (
                                        <div>
                                            <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                                شراء الـ ({formData.packagingType}) كاملة:
                                            </label>
                                            <input
                                                type="number"
                                                step="0.01"
                                                placeholder="مثال: 120"
                                                value={formData.boxCostPrice}
                                                onChange={(e) => {
                                                    const val = e.target.value;
                                                    const bCost = parseFloat(val) || 0;
                                                    const u = parseInt(formData.unitsPerBox, 10) || 1;
                                                    setFormData({
                                                        ...formData,
                                                        boxCostPrice: val,
                                                        costPrice: bCost > 0 ? (bCost / u).toFixed(2) : formData.costPrice
                                                    });
                                                }}
                                                className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold focus:ring-2 focus:ring-emerald-500"
                                            />
                                        </div>
                                    )}

                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                                            تكلفة {formData.unit} الواحدة:
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            placeholder="مثال: 10"
                                            value={formData.costPrice}
                                            onChange={(e) => {
                                                const val = e.target.value;
                                                const c = parseFloat(val) || 0;
                                                const u = parseInt(formData.unitsPerBox, 10) || 1;
                                                setFormData({
                                                    ...formData,
                                                    costPrice: val,
                                                    boxCostPrice: c > 0 ? (c * u).toFixed(2) : formData.boxCostPrice
                                                });
                                            }}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-xs font-bold focus:ring-2 focus:ring-emerald-500"
                                        />
                                    </div>

                                    <div className={formData.packagingType === 'قطعة فردية' ? 'col-span-2' : ''}>
                                        <label className="block text-[11px] font-black text-emerald-800 mb-1">
                                            سعر بيع {formData.unit} للزبون:
                                        </label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            required
                                            placeholder="مثال: 15"
                                            value={formData.sellingPrice}
                                            onChange={(e) => setFormData({ ...formData, sellingPrice: e.target.value })}
                                            className="w-full bg-white border-2 border-emerald-500 rounded-xl px-2.5 py-1.5 text-xs font-black text-emerald-800 focus:ring-2 focus:ring-emerald-500"
                                        />
                                    </div>
                                </div>

                                {formData.sellingPrice > 0 && formData.costPrice > 0 && (
                                    <div className="text-[11px] text-emerald-800 font-bold pt-1">
                                        💡 ربحك في {formData.unit} الواحدة = {(Number(formData.sellingPrice) - Number(formData.costPrice)).toFixed(2)} ج.م
                                        {formData.packagingType !== 'قطعة فردية' && (
                                            <span className="mr-2 text-slate-600">
                                                (ربح الـ {formData.packagingType} كاملة = {((Number(formData.sellingPrice) - Number(formData.costPrice)) * (formData.unitsPerBox || 1)).toFixed(2)} ج.م)
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Min Stock */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">حد الطلب الأدنى للتنبيه بالنواقص ({formData.unit}):</label>
                                <input
                                    type="number"
                                    value={formData.minStock}
                                    onChange={(e) => setFormData({ ...formData, minStock: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold"
                                />
                            </div>

                            {/* Expiry Date */}
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                                    <input
                                        type="checkbox"
                                        checked={formData.hasExpiry}
                                        onChange={(e) => setFormData({ ...formData, hasExpiry: e.target.checked })}
                                        className="rounded text-emerald-600"
                                    />
                                    <span>المنتج له تاريخ صلاحية</span>
                                </label>

                                {formData.hasExpiry && (
                                    <div>
                                        <label className="block text-[11px] font-bold text-slate-600 mb-1">تاريخ انتهاء الصلاحية:</label>
                                        <input
                                            type="date"
                                            value={formData.expiryDate}
                                            onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })}
                                            className="bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-semibold"
                                        />
                                    </div>
                                )}
                            </div>

                            {/* Quick Product in POS Toggle */}
                            <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800 bg-emerald-50/50 border border-emerald-200 p-2.5 rounded-xl">
                                <input
                                    type="checkbox"
                                    checked={formData.isQuickProduct}
                                    onChange={(e) => setFormData({ ...formData, isQuickProduct: e.target.checked })}
                                    className="rounded text-emerald-600"
                                />
                                <span>إظهار في أزرار "المنتجات السريعة" بشاشة الكاشير (POS)</span>
                            </label>

                            {/* Store Front & Deals Configuration (Amazon / Noon Style) */}
                            <div className="p-3.5 bg-gradient-to-br from-amber-50/70 to-blue-50/50 border-2 border-amber-200 rounded-2xl space-y-3">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                                        <span>📸</span>
                                        <span>صورة المنتج وعروض واجهة المتجر (E-Commerce)</span>
                                    </span>
                                    <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                                        يظهر للمتسوقين
                                    </span>
                                </div>

                                {/* Image URL Input with Live Preview */}
                                <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                        رابط صورة المنتج (URL مباشر):
                                    </label>
                                    <div className="flex gap-2">
                                        <input
                                            type="url"
                                            value={formData.imageUrl}
                                            onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                                            placeholder="https://images.unsplash.com/... أو رابط الصورة"
                                            className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-mono"
                                        />
                                        {formData.imageUrl && (
                                            <div className="w-10 h-10 rounded-xl overflow-hidden border-2 border-emerald-500 shrink-0 bg-white shadow-xs">
                                                <img
                                                    src={formData.imageUrl}
                                                    alt="معاينة"
                                                    className="w-full h-full object-cover"
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Quick Image Gallery Presets */}
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-500 mb-1">
                                        أو اختر صورة سريعة بضغطة واحدة من المعرض:
                                    </label>
                                    <div className="grid grid-cols-4 gap-1.5">
                                        {[
                                            { label: 'بسكوت/كيك', url: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'شيبس/سناكس', url: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'شوكولاتة', url: 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'مياه/مشروبات', url: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'عصائر', url: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'ألبان/جبن', url: 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'زيت/سمن', url: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'مكرونة/أرز', url: 'https://images.unsplash.com/photo-1621996346565-e3d5d6281691?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'شاي/سكر', url: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=80' },
                                            { label: 'منظفات', url: 'https://images.unsplash.com/photo-1585421514284-efb74c2b69ba?w=500&auto=format&fit=crop&q=80' }
                                        ].map(preset => (
                                            <button
                                                key={preset.label}
                                                type="button"
                                                onClick={() => setFormData({ ...formData, imageUrl: preset.url })}
                                                className={`px-1.5 py-1 text-[10px] font-bold rounded-lg border transition-all truncate text-center ${
                                                    formData.imageUrl === preset.url
                                                        ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                                }`}
                                            >
                                                {preset.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Deal Discount & Badge */}
                                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-amber-200/60">
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-700 mb-1">
                                            سعر العرض المخفض (ج.م):
                                        </label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            value={formData.discountPrice}
                                            onChange={(e) => setFormData({ ...formData, discountPrice: e.target.value })}
                                            placeholder="اتركه فارغاً إن لم يكن عرضاً"
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold text-rose-600"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-bold text-slate-700 mb-1">
                                            شارة العرض (Badge):
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.dealBadge}
                                            onChange={(e) => setFormData({ ...formData, dealBadge: e.target.value })}
                                            placeholder="مثال: عرض خاص 🔥"
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold"
                                        />
                                    </div>
                                </div>

                                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-800">
                                    <input
                                        type="checkbox"
                                        checked={formData.isFeatured}
                                        onChange={(e) => setFormData({ ...formData, isFeatured: e.target.checked })}
                                        className="rounded text-amber-500"
                                    />
                                    <span>إظهار في قسم "صفقات الفلاش المميزة" بأعلى المتجر ⚡</span>
                                </label>
                            </div>

                            <div className="flex gap-2 pt-3">
                                <button
                                    type="button"
                                    onClick={() => { setIsCreateOpen(false); setIsEditOpen(false); }}
                                    className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 py-2.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md"
                                >
                                    {isEditOpen ? 'حفظ التعديلات' : 'إضافة المنتج'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Barcode Scanner Camera Modal */}
            <BarcodeScannerModal
                isOpen={isScannerOpen}
                onClose={() => setIsScannerOpen(false)}
                onScanSuccess={handleBarcodeScanned}
            />

            {/* Egyptian Supermarket Catalog Modal */}
            {isCatalogOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4 backdrop-blur-xs animate-fade-in">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-4xl w-full overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh] transition-colors">
                        {/* Modal Header */}
                        <div className="p-4 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-amber-500 text-slate-950 rounded-xl shadow-xs">
                                    <Sparkles className="w-5 h-5 text-slate-950" />
                                </div>
                                <div>
                                    <h3 className="font-black text-sm sm:text-base">الكتالوج المصري لأشهر أصناف السوبرماركت</h3>
                                    <p className="text-[11px] text-slate-400">حدد الأصناف التي تبيعها في المحل وسيتم إضافتها فوراً بباركودها وسعرها</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsCatalogOpen(false)}
                                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Search & Filter Toolbar */}
                        <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
                                <div className="relative flex-1">
                                    <input
                                        type="text"
                                        value={catalogSearch}
                                        onChange={(e) => setCatalogSearch(e.target.value)}
                                        placeholder="ابحث في الكتالوج المصري (شيبسي، بيبسي، إندومي، زيت، جبنة...)"
                                        className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 pr-9 text-xs outline-none focus:ring-2 focus:ring-amber-500"
                                    />
                                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                                </div>
                                <select
                                    value={catalogCatFilter}
                                    onChange={(e) => setCatalogCatFilter(e.target.value)}
                                    className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-bold outline-none"
                                >
                                    <option value="">جميع الأقسام ({catalogItems.length})</option>
                                    {[
                                        'بسكوتات وشيبسيات ومقرمشات',
                                        'مياه وغازيات وعصائر',
                                        'ألبان وأجبان وبيض',
                                        'شوكولاتات وحلويات ومسليات',
                                        'مكرونة وأرز وبقوليات',
                                        'معلبات وزيوت وصلصات',
                                        'منظفات ومناديل وعناية بالمنزل',
                                        'مخبوزات وسلع طازجة'
                                    ].map(cat => (
                                        <option key={cat} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => handleToggleAllFilteredCatalog(true)}
                                    className="px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                                >
                                    تحديد الكل
                                </button>
                                <button
                                    onClick={() => handleToggleAllFilteredCatalog(false)}
                                    className="px-2.5 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition"
                                >
                                    إلغاء التحديد
                                </button>
                            </div>
                        </div>

                        {/* Catalog Items List */}
                        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
                            {catalogLoading ? (
                                <div className="p-12 text-center text-slate-400 font-bold">جاري تحميل الكتالوج المصري...</div>
                            ) : getFilteredCatalog().length === 0 ? (
                                <div className="p-12 text-center text-slate-400 font-bold">لا توجد أصناف مطابقة للبحث في الكتالوج</div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    {getFilteredCatalog().map(item => {
                                        const sel = selectedCatalogItems[item.barcode] || {};
                                        const isSelected = Boolean(sel.selected);
                                        const alreadyInShop = item.inShop;

                                        return (
                                            <div
                                                key={item.barcode}
                                                className={`p-3 rounded-2xl border transition-all text-xs flex flex-col justify-between gap-2.5 ${
                                                    alreadyInShop
                                                        ? 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-60'
                                                        : isSelected
                                                        ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-400 dark:border-amber-600/80 shadow-xs'
                                                        : 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <label className="flex items-start gap-2.5 cursor-pointer flex-1">
                                                        <input
                                                            type="checkbox"
                                                            disabled={alreadyInShop}
                                                            checked={isSelected}
                                                            onChange={() => toggleCatalogItem(item.barcode)}
                                                            className="mt-0.5 w-4 h-4 rounded text-amber-600 focus:ring-amber-500 cursor-pointer disabled:cursor-not-allowed"
                                                        />
                                                        <div>
                                                            <div className="font-black text-slate-900 dark:text-white text-xs leading-snug">
                                                                {item.name}
                                                            </div>
                                                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                                                <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400 font-bold bg-slate-100 dark:bg-slate-700/60 px-1.5 py-0.5 rounded">
                                                                    {item.barcode}
                                                                </span>
                                                                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold bg-amber-100/70 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">
                                                                    {item.category_name}
                                                                </span>
                                                                {item.units_per_box > 1 && (
                                                                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">
                                                                        ({item.packaging_type} = {item.units_per_box} {item.unit})
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </label>

                                                    {alreadyInShop && (
                                                        <span className="shrink-0 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-300 dark:border-emerald-800">
                                                            ✓ موجود بالمحل
                                                        </span>
                                                    )}
                                                </div>

                                                {!alreadyInShop && isSelected && (
                                                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-amber-200/60 dark:border-amber-900/40 text-[11px]">
                                                        <div>
                                                            <label className="block text-slate-500 dark:text-slate-400 font-bold text-[10px] mb-0.5">التكلفة:</label>
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                value={sel.costPrice !== undefined ? sel.costPrice : (item.suggested_cost || '')}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    setSelectedCatalogItems(prev => ({
                                                                        ...prev,
                                                                        [item.barcode]: { ...prev[item.barcode], costPrice: val }
                                                                    }));
                                                                }}
                                                                className="w-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg px-2 py-1 font-mono font-bold text-slate-900 dark:text-white"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-emerald-700 dark:text-emerald-400 font-bold text-[10px] mb-0.5">سعر البيع:</label>
                                                            <input
                                                                type="number"
                                                                step="0.01"
                                                                value={sel.sellingPrice !== undefined ? sel.sellingPrice : (item.suggested_price || '')}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    setSelectedCatalogItems(prev => ({
                                                                        ...prev,
                                                                        [item.barcode]: { ...prev[item.barcode], sellingPrice: val }
                                                                    }));
                                                                }}
                                                                className="w-full bg-white dark:bg-slate-700 border-2 border-emerald-500 rounded-lg px-2 py-1 font-mono font-black text-emerald-800 dark:text-emerald-300"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-slate-500 dark:text-slate-400 font-bold text-[10px] mb-0.5">الرصيد بالمحل:</label>
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                value={sel.currentStock !== undefined ? sel.currentStock : '0'}
                                                                onChange={(e) => {
                                                                    const val = e.target.value;
                                                                    setSelectedCatalogItems(prev => ({
                                                                        ...prev,
                                                                        [item.barcode]: { ...prev[item.barcode], currentStock: val }
                                                                    }));
                                                                }}
                                                                className="w-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-lg px-2 py-1 font-mono font-bold text-slate-900 dark:text-white"
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Modal Footer with Import Action */}
                        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                            <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                تم تحديد: <span className="font-mono text-sm font-black text-amber-600 dark:text-amber-400">
                                    {Object.values(selectedCatalogItems).filter(x => x.selected).length}
                                </span> صنف جديد
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setIsCatalogOpen(false)}
                                    className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-300 dark:hover:bg-slate-700 transition"
                                >
                                    إلغاء
                                </button>
                                <button
                                    onClick={handleConfirmImportCatalog}
                                    disabled={isImportingCatalog || Object.values(selectedCatalogItems).filter(x => x.selected).length === 0}
                                    className="flex items-center gap-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 px-5 py-2 rounded-xl text-xs font-black shadow-md transition-colors"
                                >
                                    <Sparkles className="w-4 h-4 text-slate-950" />
                                    <span>{isImportingCatalog ? 'جاري استيراد المنتجات...' : 'إضافة الأصناف المحددة للمحل فوراً 🚀'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Barcode Sticker Label Printer */}
            <BarcodeLabelPrinter
                isOpen={isLabelPrinterOpen}
                onClose={() => setIsLabelPrinterOpen(false)}
                product={selectedProduct}
            />

            {/* Delete All Products Confirmation Modal */}
            {isDeleteAllOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full overflow-hidden border border-slate-200 p-6 text-center space-y-4">
                        <div className="w-14 h-14 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center text-rose-600 mx-auto">
                            <Trash2 className="w-7 h-7" />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-slate-900">مسح وتصفير جميع المنتجات</h3>
                            <p className="text-xs text-slate-500 mt-1 font-medium">
                                هل أنت متأكد من رغبتك في مسح كافة المنتجات المسجلة في السوبر ماركت؟
                            </p>
                            <div className="bg-rose-50 text-rose-800 p-2.5 rounded-xl border border-rose-200 mt-2 text-[11px] font-bold">
                                سيتم حذف <span className="font-mono text-xs underline">{products.length} منتج</span> بالكامل من قاعدة البيانات لتبدأ بإدخال بضاعتك الخاصة من الصفر.
                            </div>
                        </div>
                        <div className="flex gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setIsDeleteAllOpen(false)}
                                className="flex-1 py-2.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
                            >
                                تراجع
                            </button>
                            <button
                                type="button"
                                onClick={handleDeleteAllProducts}
                                disabled={isDeletingAll}
                                className="flex-1 py-2.5 text-xs font-black text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow transition disabled:opacity-50"
                            >
                                {isDeletingAll ? 'جاري المسح...' : 'نعم، مسح كل المنتجات'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Quick Restock Modal (توريد وزيادة بضاعة بالعلب والقطع الفرط) */}
            {isRestockOpen && restockProduct && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        {/* Header */}
                        <div className="p-4 bg-amber-600 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <PackagePlus className="w-5 h-5 text-amber-200" />
                                <div>
                                    <h3 className="font-black text-sm">إضافة بضاعة للمخزن (توريد سريع)</h3>
                                    <p className="text-[11px] text-amber-100">زيادة عدد العلب أو القطع بدون تعديل باقي البيانات</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsRestockOpen(false)}
                                className="text-amber-200 hover:text-white"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSaveRestock} className="p-5 space-y-4">
                            {/* Product Info Banner */}
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                                <div className="font-black text-sm text-slate-900">{restockProduct.name}</div>
                                <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                                    الباركود: {restockProduct.barcode || restockProduct.internal_code}
                                </div>
                                <div className="mt-2 pt-2 border-t border-slate-200 flex items-center justify-between text-xs">
                                    <span className="text-slate-600 font-bold">الرصيد الحالي بالمخزن:</span>
                                    <span className="font-black text-slate-900 bg-white px-2.5 py-1 rounded-lg border border-slate-200 shadow-2xs">
                                        {restockProduct.current_stock} {restockProduct.unit || 'قطعة'}
                                        {restockProduct.units_per_box > 1 && (
                                            <span className="text-amber-700 mr-1.5 font-bold">
                                                ({Math.floor(restockProduct.current_stock / restockProduct.units_per_box)} {restockProduct.packaging_type || 'علبة'} + {restockProduct.current_stock % restockProduct.units_per_box} فرط)
                                            </span>
                                        )}
                                    </span>
                                </div>
                            </div>

                            {/* Restock inputs */}
                            <div className="p-3.5 bg-amber-50/80 rounded-2xl border-2 border-amber-300 space-y-3">
                                <div className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                                    <span>📦 حدد الكمية الواردة الجديدة:</span>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-black text-amber-950 mb-1">
                                            {restockProduct.packaging_type !== 'قطعة فردية' ? `عدد الـ (${restockProduct.packaging_type || 'علبة'}) الكاملة:` : `عدد الـ (${restockProduct.unit}):`}
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            placeholder="مثال: 5"
                                            value={addBoxes}
                                            onChange={(e) => setAddBoxes(e.target.value)}
                                            autoFocus
                                            className="w-full bg-white border-2 border-amber-500 rounded-xl px-3 py-2 text-sm font-black text-amber-950 shadow-sm focus:ring-2 focus:ring-amber-500 text-center"
                                        />
                                        {restockProduct.units_per_box > 1 && (
                                            <span className="text-[10px] text-amber-800 font-bold block mt-1 text-center">
                                                (العلبة بها {restockProduct.units_per_box} {restockProduct.unit})
                                            </span>
                                        )}
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-black text-slate-800 mb-1">
                                            قطع فرط إضافية:
                                        </label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="any"
                                            placeholder="مثال: 3"
                                            value={addPieces}
                                            onChange={(e) => setAddPieces(e.target.value)}
                                            className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2 text-sm font-black text-slate-800 shadow-sm focus:ring-2 focus:ring-slate-400 text-center"
                                        />
                                        <span className="text-[10px] text-slate-500 font-bold block mt-1 text-center">
                                            (فردية خارج العلبة)
                                        </span>
                                    </div>
                                </div>

                                {/* Live preview of added & new total */}
                                {(() => {
                                    const b = parseFloat(addBoxes) || 0;
                                    const p = parseFloat(addPieces) || 0;
                                    const u = restockProduct.units_per_box || 1;
                                    const addedTotal = (b * u) + p;
                                    const newStockTotal = Number(restockProduct.current_stock || 0) + addedTotal;
                                    return (
                                        <div className="bg-emerald-600 text-white rounded-xl p-3 shadow-md space-y-1">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="font-bold opacity-90">الكمية المضافة الآن:</span>
                                                <span className="font-black text-sm bg-emerald-700/80 px-2 py-0.5 rounded-lg">
                                                    +{addedTotal} {restockProduct.unit || 'قطعة'}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs pt-1 border-t border-emerald-500/60">
                                                <span className="font-bold opacity-90">إجمالي الرصيد الجديد:</span>
                                                <span className="font-black text-sm">
                                                    {newStockTotal} {restockProduct.unit || 'قطعة'}
                                                    {u > 1 && (
                                                        <span className="text-[11px] font-bold opacity-90 mr-1.5">
                                                            ({Math.floor(newStockTotal / u)} {restockProduct.packaging_type || 'علبة'} + {newStockTotal % u} فرط)
                                                        </span>
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })()}
                            </div>

                            {/* Buttons */}
                            <div className="flex gap-2 pt-1">
                                <button
                                    type="button"
                                    onClick={() => setIsRestockOpen(false)}
                                    className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmittingRestock}
                                    className="flex-1 py-2.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition disabled:opacity-50"
                                >
                                    {isSubmittingRestock ? 'جاري الإضافة...' : 'تأكيد إضافة البضاعة للمخزن 📦'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* DEALS & STOREFRONT DISCOUNTS MANAGEMENT MODAL */}
            {isDealsModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
                    <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border-2 border-slate-200 max-h-[90vh] flex flex-col">
                        
                        {/* Header */}
                        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-md shadow-rose-600/30">
                                    <span className="text-xl">🔥</span>
                                </div>
                                <div>
                                    <h3 className="font-black text-lg text-slate-950">إدارة عروض وتخفيضات المتجر الإلكتروني</h3>
                                    <p className="text-xs text-slate-500 font-bold">حدد الخصومات والأسعار المخفضة لتظهر فوراً على صفحة الهبوط للزبائن</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsDealsModalOpen(false)}
                                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-y-auto py-4 space-y-6">
                            
                            {/* Create / Set New Deal Form */}
                            <form onSubmit={handleSaveDeal} className="bg-slate-50 p-5 rounded-2xl border-2 border-slate-200 space-y-4">
                                <h4 className="font-black text-sm text-slate-950 flex items-center gap-2">
                                    <span>إضافة عرض جديد على صنف</span>
                                </h4>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {/* Product Select */}
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-black text-slate-800 mb-1">اختر الصنف من المحل:</label>
                                        <select
                                            value={dealSelectedProductId}
                                            onChange={(e) => {
                                                const pid = e.target.value;
                                                setDealSelectedProductId(pid);
                                                const p = products.find(x => String(x.id) === String(pid));
                                                if (p) {
                                                    setDealDiscountPrice(p.discount_price ? String(p.discount_price) : String((p.selling_price * 0.85).toFixed(0)));
                                                    setDealBadge(p.deal_badge || 'عرض خاص 🔥');
                                                    setDealIsFeatured(Boolean(p.is_featured));
                                                }
                                            }}
                                            required
                                            className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-900 focus:border-rose-600 focus:outline-none"
                                        >
                                            <option value="">-- اضغط هنا لاختيار صنف من منتجاتك --</option>
                                            {products.map(p => (
                                                <option key={p.id} value={p.id}>
                                                    {p.name} (سعره الحالي: {p.selling_price} ج.م) {p.discount_price ? `[عليه عرض حالياً: ${p.discount_price} ج.م]` : ''}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Discount Price */}
                                    <div>
                                        <label className="block text-xs font-black text-slate-800 mb-1">
                                            سعر العرض المخفض (ج.م):
                                        </label>
                                        <input
                                            type="number"
                                            step="0.5"
                                            required
                                            value={dealDiscountPrice}
                                            onChange={(e) => setDealDiscountPrice(e.target.value)}
                                            placeholder="مثال: 45"
                                            className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2.5 text-sm font-black text-rose-600 focus:border-rose-600 focus:outline-none font-mono"
                                        />
                                        {dealSelectedProductId && (() => {
                                            const p = products.find(x => String(x.id) === String(dealSelectedProductId));
                                            if (p && dealDiscountPrice && Number(dealDiscountPrice) < p.selling_price) {
                                                const diff = p.selling_price - Number(dealDiscountPrice);
                                                const pct = Math.round((diff / p.selling_price) * 100);
                                                return (
                                                    <span className="text-[11px] font-black text-emerald-700 mt-1 block">
                                                        الزبون هيوفر: {diff.toFixed(2)} ج.م (خصم {pct}%)
                                                    </span>
                                                );
                                            }
                                            return null;
                                        })()}
                                    </div>

                                    {/* Deal Badge / Tag */}
                                    <div>
                                        <label className="block text-xs font-black text-slate-800 mb-1">
                                            شارة العرض (الكلمة المكتوبة):
                                        </label>
                                        <input
                                            type="text"
                                            value={dealBadge}
                                            onChange={(e) => setDealBadge(e.target.value)}
                                            placeholder="مثال: عرض اليوم، وفر 20%"
                                            className="w-full bg-white border-2 border-slate-300 rounded-xl px-3 py-2.5 text-xs font-black text-slate-900 focus:border-rose-600 focus:outline-none"
                                        />
                                    </div>

                                    {/* Spotlight Toggle */}
                                    <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                                        <input
                                            type="checkbox"
                                            id="dealFeatured"
                                            checked={dealIsFeatured}
                                            onChange={(e) => setDealIsFeatured(e.target.checked)}
                                            className="w-4 h-4 text-rose-600 rounded focus:ring-rose-500"
                                        />
                                        <label htmlFor="dealFeatured" className="text-xs font-black text-slate-800 cursor-pointer">
                                            تمييز هذا الصنف كـ "نجم الأسبوع" في صدارة المتجر (Spotlight) 🌟
                                        </label>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={isSavingDeal || !dealSelectedProductId}
                                    className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-black text-sm rounded-xl shadow-md shadow-rose-600/30 transition disabled:opacity-50 flex items-center justify-center gap-2"
                                >
                                    <span>{isSavingDeal ? 'جاري تفعيل العرض...' : 'تفعيل العرض فوراً على صفحة المتجر 🔥'}</span>
                                </button>
                            </form>

                            {/* Active Deals Table */}
                            <div className="space-y-3">
                                <h4 className="font-black text-sm text-slate-950 flex items-center justify-between">
                                    <span>الأصناف المعروضة حالياً بتخفيض:</span>
                                    <span className="text-xs text-rose-600 font-bold">
                                        {products.filter(p => p.discount_price && Number(p.discount_price) > 0).length} صنف مفعل
                                    </span>
                                </h4>

                                <div className="border-2 border-slate-200 rounded-2xl overflow-hidden">
                                    <table className="w-full text-right text-xs">
                                        <thead className="bg-slate-100 text-slate-700 font-black border-b border-slate-200">
                                            <tr>
                                                <th className="p-3">الصنف</th>
                                                <th className="p-3">السعر الأصلي</th>
                                                <th className="p-3">سعر العرض</th>
                                                <th className="p-3">نسبة التوفير</th>
                                                <th className="p-3">الشارة</th>
                                                <th className="p-3 text-center">إلغاء العرض</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 font-bold">
                                            {products.filter(p => p.discount_price && Number(p.discount_price) > 0).length === 0 ? (
                                                <tr>
                                                    <td colSpan="6" className="p-6 text-center text-slate-400 font-bold">
                                                        لا توجد عروض مخصصة حالياً (المتجر يعرض العروض الافتراضية)
                                                    </td>
                                                </tr>
                                            ) : (
                                                products.filter(p => p.discount_price && Number(p.discount_price) > 0).map(p => {
                                                    const discPct = Math.round(((p.selling_price - p.discount_price) / p.selling_price) * 100);
                                                    return (
                                                        <tr key={p.id} className="hover:bg-slate-50">
                                                            <td className="p-3 font-black text-slate-950">{p.name}</td>
                                                            <td className="p-3 text-slate-400 line-through font-mono">{p.selling_price} ج.م</td>
                                                            <td className="p-3 text-rose-600 font-black font-mono">{p.discount_price} ج.م</td>
                                                            <td className="p-3 text-emerald-700 font-black">وفر {discPct}%</td>
                                                            <td className="p-3">
                                                                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-black">
                                                                    {p.deal_badge || 'عرض خاص'}
                                                                </span>
                                                            </td>
                                                            <td className="p-3 text-center">
                                                                <button
                                                                    onClick={() => handleRemoveDeal(p.id)}
                                                                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-100 text-rose-700 text-xs font-black transition"
                                                                    title="إلغاء التخفيض وإعادة السعر الأصلي"
                                                                >
                                                                    إلغاء
                                                                </button>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                        </div>

                        {/* Footer */}
                        <div className="pt-4 border-t border-slate-200 flex justify-end">
                            <button
                                onClick={() => setIsDealsModalOpen(false)}
                                className="px-6 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-black rounded-xl transition"
                            >
                                إغلاق النافذة
                            </button>
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
}
