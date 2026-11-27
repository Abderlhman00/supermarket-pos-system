import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
    Camera, Search, Plus, Minus, Trash2, CreditCard,
    DollarSign, User, AlertCircle, ShoppingBag, Check,
    Printer, X, Percent, RefreshCw, Zap, Receipt
} from 'lucide-react';
import BarcodeScannerModal from '../components/common/BarcodeScannerModal';
import ReceiptModal from '../components/common/ReceiptModal';
import ManagerPinModal from '../components/common/ManagerPinModal';

export default function POS({ setActiveTab }) {
    const { user } = useAuth();

    // Products & Quick Products
    const [quickProducts, setQuickProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);

    // Cart
    const [cart, setCart] = useState([]);
    const [discount, setDiscount] = useState(0);
    const [notes, setNotes] = useState('');

    // Customers
    const [customers, setCustomers] = useState([]);
    const [selectedCustomerId, setSelectedCustomerId] = useState('');

    // Modals
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);
    const [lastCompletedSale, setLastCompletedSale] = useState(null);
    const [lastSaleItems, setLastSaleItems] = useState([]);

    // Quick Add Modal (for unregistered barcode scanned during sale)
    const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
    const [newBarcode, setNewBarcode] = useState('');
    const [newProductName, setNewProductName] = useState('');
    const [newPurchasePrice, setNewPurchasePrice] = useState('');
    const [newSellingPrice, setNewSellingPrice] = useState('');
    const [newUnit, setNewUnit] = useState('قطعة');
    const [newCategoryId, setNewCategoryId] = useState('');

    // Manager Override PIN Modal
    const [isPinModalOpen, setIsPinModalOpen] = useState(false);
    const [pinMessage, setPinMessage] = useState('');
    const [pendingCheckoutData, setPendingCheckoutData] = useState(null);

    // Payment state
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [paidAmount, setPaidAmount] = useState('');
    const [checkoutError, setCheckoutError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Barcode input ref for hardware USB scanners
    const barcodeInputRef = useRef(null);

    useEffect(() => {
        loadInitialData();
        // Keep focus on barcode input
        if (barcodeInputRef.current) barcodeInputRef.current.focus();
    }, []);

    const loadInitialData = async () => {
        try {
            const [quickRes, catsRes, custsRes] = await Promise.all([
                api.getQuickProducts(),
                api.getCategories(),
                api.getCustomers()
            ]);
            if (quickRes.success) setQuickProducts(quickRes.products);
            if (catsRes.success) setCategories(catsRes.categories);
            if (custsRes.success) setCustomers(custsRes.customers);
        } catch (err) {
            console.error('POS init error:', err);
        }
    };

    // Live search by name or barcode
    useEffect(() => {
        if (!searchQuery.trim()) {
            setSearchResults([]);
            return;
        }

        const timer = setTimeout(async () => {
            try {
                const res = await api.getProducts({ search: searchQuery.trim(), activeOnly: 'true' });
                if (res.success) setSearchResults(res.products);
            } catch (e) {}
        }, 200);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Add product to cart (or increment if already in cart)
    const addToCart = (product, quantityToAdd = 1) => {
        const uPerBox = Math.max(1, Number(product.units_per_box) || 1);
        const pType = product.packaging_type || 'علبة';
        setCart(prevCart => {
            const existingIndex = prevCart.findIndex(item => item.productId === product.id);
            if (existingIndex > -1) {
                const updated = [...prevCart];
                const newQty = updated[existingIndex].qty + quantityToAdd;
                updated[existingIndex] = {
                    ...updated[existingIndex],
                    qty: newQty,
                    lineTotal: (newQty * updated[existingIndex].unitPrice) - updated[existingIndex].discount
                };
                return updated;
            } else {
                return [...prevCart, {
                    productId: product.id,
                    name: product.name,
                    barcode: product.barcode,
                    unitPrice: Number(product.selling_price),
                    costPrice: Number(product.avg_cost || product.cost_price),
                    currentStock: product.current_stock,
                    unit: product.unit || 'قطعة',
                    unitsPerBox: uPerBox,
                    packagingType: pType,
                    qty: quantityToAdd,
                    discount: 0,
                    lineTotal: Number(product.selling_price) * quantityToAdd
                }];
            }
        });
        setSearchQuery('');
        setSearchResults([]);
        if (barcodeInputRef.current) barcodeInputRef.current.focus();
    };

    const addBoxToCart = (product) => {
        const u = Math.max(1, Number(product.units_per_box) || 1);
        addToCart(product, u);
    };

    // Handle Barcode Scan (from Camera or Hardware Scanner)
    const handleBarcodeScanned = async (barcode) => {
        if (!barcode) return;
        try {
            const res = await api.getProductByBarcode(barcode);
            if (res.success && res.product) {
                addToCart(res.product);
                setIsScannerOpen(false);
            }
        } catch (err) {
            // Barcode not found -> Trigger Quick Add flow
            setNewBarcode(barcode);
            setNewProductName('');
            setNewPurchasePrice('');
            setNewSellingPrice('');
            setNewUnit('قطعة');
            setNewCategoryId(categories[0]?.id || '');
            setIsScannerOpen(false);
            setIsQuickAddOpen(true);
        }
    };

    // Save Quick Added Product and Add Directly to Current Sale
    const handleQuickAddSubmit = async (e) => {
        e.preventDefault();
        if (!newProductName || !newSellingPrice) return;

        try {
            const res = await api.createProduct({
                barcode: newBarcode,
                name: newProductName,
                costPrice: Number(newPurchasePrice) || 0,
                sellingPrice: Number(newSellingPrice),
                unit: newUnit,
                categoryId: newCategoryId || null,
                currentStock: 50 // Default reasonable initial stock for quick sale
            });

            if (res.success && res.product) {
                setIsQuickAddOpen(false);
                addToCart(res.product);
                loadInitialData(); // Refresh catalog in background
            }
        } catch (err) {
            alert('فشل إضافة الصنف: ' + err.message);
        }
    };

    const updateQty = (productId, delta) => {
        setCart(prevCart => prevCart.map(item => {
            if (item.productId === productId) {
                const newQty = Math.max(1, item.qty + delta);
                return {
                    ...item,
                    qty: newQty,
                    lineTotal: (newQty * item.unitPrice) - item.discount
                };
            }
            return item;
        }));
    };

    const addBoxToExistingCartItem = (productId) => {
        setCart(prevCart => prevCart.map(item => {
            if (item.productId === productId) {
                const u = item.unitsPerBox || 1;
                const newQty = item.qty + u;
                return {
                    ...item,
                    qty: newQty,
                    lineTotal: (newQty * item.unitPrice) - item.discount
                };
            }
            return item;
        }));
    };

    const removeFromCart = (productId) => {
        setCart(prevCart => prevCart.filter(item => item.productId !== productId));
    };

    const clearCart = () => {
        if (cart.length > 0 && window.confirm('هل أنت متأكد من مسح سلة البيع بالكامل؟')) {
            setCart([]);
            setDiscount(0);
            setSelectedCustomerId('');
        }
    };

    // Totals Calculations
    const subtotal = cart.reduce((sum, item) => sum + item.lineTotal, 0);
    const grandTotal = Math.max(0, subtotal - Number(discount));

    // Open Checkout Modal
    const handleOpenCheckout = () => {
        if (cart.length === 0) return;
        setPaidAmount(grandTotal.toString());
        setPaymentMethod('cash');
        setCheckoutError('');
        setIsCheckoutOpen(true);
    };

    // Process Final Checkout
    const handleProcessCheckout = async (managerPin = null) => {
        setIsSubmitting(true);
        setCheckoutError('');

        const selectedCustomer = customers.find(c => String(c.id) === String(selectedCustomerId));

        const salePayload = {
            customerId: selectedCustomer ? selectedCustomer.id : null,
            items: cart.map(i => ({
                productId: i.productId,
                quantity: i.qty,
                unitPrice: i.unitPrice,
                discount: i.discount
            })),
            discount: Number(discount),
            paymentMethod,
            paidAmount: Number(paidAmount),
            managerPin,
            notes
        };

        try {
            const res = await api.checkout(salePayload);
            if (res.success) {
                // Success!
                setLastCompletedSale({
                    ...res.sale,
                    subtotal,
                    discount: Number(discount),
                    customer_name: selectedCustomer?.name,
                    cashier_name: user?.fullName || user?.username,
                    due_date: res.sale.due_date
                });
                setLastSaleItems([...cart]);
                setCart([]);
                setDiscount(0);
                setSelectedCustomerId('');
                setIsCheckoutOpen(false);
                setIsReceiptOpen(true);
                loadInitialData(); // Refresh customer balances and inventory
            }
        } catch (err) {
            // Check if credit limit exceeded
            if (err.message && err.message.includes('تجاوز الحد الائتماني')) {
                setPinMessage(err.message);
                setPendingCheckoutData(salePayload);
                setIsPinModalOpen(true);
            } else {
                setCheckoutError(err.message || 'فشل إتمام البيع');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handlePinSuccess = (pin) => {
        handleProcessCheckout(pin);
    };

    const selectedCustomer = customers.find(c => String(c.id) === String(selectedCustomerId));

    return (
        <div className="h-[calc(100vh-4.2rem)] flex flex-col md:flex-row gap-3 overflow-hidden">
            {/* Left/Middle: Catalog, Barcode Search, Quick Products */}
            <div className="flex-1 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                {/* Search & Barcode Header */}
                <div className="p-3 border-b border-slate-100 flex items-center gap-2">
                    {/* Camera Scanner Trigger */}
                    <button
                        onClick={() => setIsScannerOpen(true)}
                        className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors shrink-0"
                        title="مسح بكاميرا الهاتف"
                    >
                        <Camera className="w-4 h-4" />
                        <span className="hidden sm:inline">كاميرا</span>
                    </button>

                    {/* Sales Invoices Link */}
                    {setActiveTab && (
                        <button
                            onClick={() => setActiveTab('sales')}
                            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white px-3 py-2 rounded-xl text-xs font-bold transition-colors shrink-0"
                            title="فواتير المبيعات وإلغاء الفواتير"
                        >
                            <Receipt className="w-4 h-4 text-emerald-400" />
                            <span className="hidden md:inline">فواتير اليوم</span>
                        </button>
                    )}

                    {/* Barcode & Search Input */}
                    <div className="relative flex-1">
                        <input
                            ref={barcodeInputRef}
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && searchQuery.trim()) {
                                    handleBarcodeScanned(searchQuery.trim());
                                }
                            }}
                            placeholder="امسح الباركود بالماسح الضوئي أو ابحث بالاسم والرمز..."
                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 pr-9 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-slate-800"
                        />
                        <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />

                        {/* Search Dropdown Results */}
                        {searchResults.length > 0 && (
                            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 max-h-64 overflow-y-auto">
                                {searchResults.map(p => (
                                    <div
                                        key={p.id}
                                        onClick={() => addToCart(p)}
                                        className="p-2.5 hover:bg-emerald-50 cursor-pointer flex items-center justify-between border-b border-slate-100 last:border-0 text-xs"
                                    >
                                        <div>
                                            <div className="font-bold text-slate-800">{p.name}</div>
                                            <div className="text-[10px] text-slate-400 font-mono">{p.barcode} | مخزون: {p.current_stock} {p.unit}</div>
                                        </div>
                                        <div className="font-black text-emerald-700">
                                            {Number(p.selling_price).toFixed(2)} ج.م
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Categories Tabs */}
                <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <button
                        onClick={() => setSelectedCategory(null)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${selectedCategory === null ? 'bg-emerald-600 text-white shadow-2xs' : 'bg-white text-slate-600 hover:bg-slate-200'}`}
                    >
                        الكل (الأكثر طلباً)
                    </button>
                    {categories.map(c => (
                        <button
                            key={c.id}
                            onClick={() => setSelectedCategory(c.id)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${selectedCategory === c.id ? 'bg-emerald-600 text-white shadow-2xs' : 'bg-white text-slate-600 hover:bg-slate-200'}`}
                        >
                            {c.name}
                        </button>
                    ))}
                </div>

                {/* Quick Products Grid */}
                <div className="flex-1 p-3 overflow-y-auto">
                    {(() => {
                        const filtered = quickProducts.filter(p => {
                            if (selectedCategory === null) {
                                const hasQuick = quickProducts.some(x => x.is_quick_product === 1);
                                return hasQuick ? p.is_quick_product === 1 : true;
                            }
                            return Number(p.category_id) === Number(selectedCategory);
                        });

                        if (filtered.length === 0) {
                            return (
                                <div className="h-full flex flex-col items-center justify-center text-slate-400 p-8 text-center">
                                    <ShoppingBag className="w-12 h-12 text-slate-300 mb-2" />
                                    <p className="font-bold text-xs text-slate-600">لا توجد منتجات في هذا التصنيف حالياً</p>
                                    <p className="text-[11px] text-slate-400 mt-1">امسح الباركود لإضافة الصنف فورياً أو اختر تصنيفاً آخر</p>
                                </div>
                            );
                        }

                        return (
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                                {filtered.map(p => {
                                    const hasBoxes = p.units_per_box > 1;
                                    return (
                                        <div
                                            key={p.id}
                                            className="bg-slate-50 hover:bg-emerald-50/50 border border-slate-200 hover:border-emerald-300 rounded-xl p-3 flex flex-col justify-between text-right transition-all group shadow-2xs"
                                        >
                                            <div onClick={() => addToCart(p, 1)} className="cursor-pointer">
                                                <span className="text-[10px] text-slate-400 font-medium line-clamp-1">{p.category_name || 'عام'}</span>
                                                <h4 className="font-extrabold text-slate-900 text-xs line-clamp-2 mt-0.5 group-hover:text-emerald-800">{p.name}</h4>
                                            </div>
                                            <div className="mt-2 pt-2 border-t border-slate-100 space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <div className="text-right">
                                                        <span className="text-[10px] text-slate-700 font-bold block">{p.current_stock} {p.unit || 'قطعة'}</span>
                                                        {hasBoxes && (
                                                            <span className="text-[9px] text-slate-400 block font-medium">
                                                                {p.stock_short || `${Math.floor(p.current_stock / p.units_per_box)} ك + ${p.current_stock % p.units_per_box} ق`}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="font-black text-emerald-700 text-xs">{Number(p.selling_price).toFixed(2)} ج.م</span>
                                                </div>

                                                {/* Action buttons: + Piece vs + Box */}
                                                <div className="flex items-center gap-1 pt-0.5">
                                                    <button
                                                        onClick={() => addToCart(p, 1)}
                                                        className="flex-1 bg-white hover:bg-emerald-600 text-slate-700 hover:text-white border border-slate-200 hover:border-emerald-600 font-bold text-[11px] py-1 rounded-lg transition-colors shadow-2xs text-center"
                                                        title="إضافة قطعة واحدة"
                                                    >
                                                        + قطعة
                                                    </button>
                                                    {hasBoxes && (
                                                        <button
                                                            onClick={() => addBoxToCart(p)}
                                                            className="flex-1 bg-amber-100 hover:bg-amber-600 text-amber-900 hover:text-white border border-amber-300 hover:border-amber-600 font-black text-[11px] py-1 rounded-lg transition-colors shadow-2xs text-center"
                                                            title={`إضافة ${p.packaging_type || 'علبة'} كاملة (${p.units_per_box} قطعة)`}
                                                        >
                                                            + {p.packaging_type || 'علبة'}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })()}
                </div>
            </div>

            {/* Right: Cart & Checkout Summary */}
            <div className="w-full md:w-96 flex flex-col bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                {/* Cart Header */}
                <div className="p-3 bg-slate-900 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4 text-emerald-400" />
                        <span className="font-black text-xs">سلة البيع ({cart.length} أصناف)</span>
                    </div>
                    {cart.length > 0 && (
                        <button
                            onClick={clearCart}
                            className="text-rose-400 hover:text-rose-300 text-[11px] font-bold"
                        >
                            إفراغ السلة
                        </button>
                    )}
                </div>

                {/* Customer Selector */}
                <div className="p-2.5 bg-slate-50 border-b border-slate-100 flex items-center gap-2">
                    <User className="w-4 h-4 text-slate-400 shrink-0" />
                    <select
                        value={selectedCustomerId}
                        onChange={(e) => setSelectedCustomerId(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded-xl px-2 py-1.5 text-xs font-semibold focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800"
                    >
                        <option value="">عميل نقدي عام (بدون حساب)</option>
                        {customers.map(c => (
                            <option key={c.id} value={c.id}>
                                {c.name} (رصيده: {Number(c.current_balance).toFixed(0)} ج.م)
                            </option>
                        ))}
                    </select>
                </div>

                {/* Customer Balance Alert if selected */}
                {selectedCustomer && (
                    <div className="px-3 py-1.5 bg-amber-50 border-b border-amber-200 text-[11px] flex justify-between items-center text-amber-900 font-semibold">
                        <span>الرصيد الحالي: <strong className="font-bold">{Number(selectedCustomer.current_balance).toFixed(2)} ج.م</strong></span>
                        <span>الحد الائتماني: <strong className="font-bold">{Number(selectedCustomer.credit_limit).toFixed(2)} ج.م</strong></span>
                    </div>
                )}

                {/* Cart Items List */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
                    {cart.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                            <ShoppingBag className="w-12 h-12 text-slate-300 mb-2" />
                            <p className="font-bold text-xs">سلة البيع فارغة</p>
                            <p className="text-[10px] text-slate-400 mt-1">امسح الباركود أو اضغط على أحد المنتجات للبدء</p>
                        </div>
                    ) : (
                        cart.map(item => {
                            const uBox = item.unitsPerBox || 1;
                            const hasBoxes = uBox > 1;
                            const fullBoxes = Math.floor(item.qty / uBox);
                            const loosePieces = item.qty % uBox;

                            return (
                                <div key={item.productId} className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex flex-col gap-1.5 text-xs">
                                    <div className="flex items-center justify-between">
                                        <div className="flex-1 min-w-0 pl-2">
                                            <div className="font-bold text-slate-800 truncate">{item.name}</div>
                                            <div className="text-[10px] text-slate-500 font-semibold flex items-center gap-1.5 flex-wrap">
                                                <span>{Number(item.unitPrice).toFixed(2)} ج.م / {item.unit}</span>
                                                {hasBoxes && (
                                                    <span className="text-amber-800 font-bold bg-amber-100/90 px-1.5 py-0.2 rounded text-[10px]">
                                                        {fullBoxes > 0 ? `${fullBoxes} ${item.packagingType}` : ''}
                                                        {fullBoxes > 0 && loosePieces > 0 ? ' + ' : ''}
                                                        {loosePieces > 0 ? `${loosePieces} قطعة` : ''}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div className="text-left font-black text-slate-900 pr-2">
                                            {Number(item.lineTotal).toFixed(2)} ج.م
                                        </div>
                                        <button
                                            onClick={() => removeFromCart(item.productId)}
                                            className="text-slate-400 hover:text-rose-600 p-1"
                                            title="حذف من السلة"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    {/* Qty Controls: Pieces & Full Boxes */}
                                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            {/* Piece +/- */}
                                            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
                                                <button
                                                    onClick={() => updateQty(item.productId, -1)}
                                                    className="p-1 text-slate-600 hover:text-rose-600 hover:bg-slate-100 rounded"
                                                    title="إنقاص قطعة"
                                                >
                                                    <Minus className="w-3 h-3" />
                                                </button>
                                                <span className="min-w-6 text-center font-black text-slate-900 text-xs px-1">
                                                    {item.qty} {item.unit}
                                                </span>
                                                <button
                                                    onClick={() => updateQty(item.productId, 1)}
                                                    className="p-1 text-slate-600 hover:text-emerald-600 hover:bg-slate-100 rounded"
                                                    title="زيادة قطعة (+1)"
                                                >
                                                    <Plus className="w-3 h-3" />
                                                </button>
                                            </div>

                                            {/* Quick +1 Box Button */}
                                            {hasBoxes && (
                                                <button
                                                    onClick={() => addBoxToExistingCartItem(item.productId)}
                                                    className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-extrabold text-[11px] px-2 py-1 rounded-lg transition-colors shadow-2xs flex items-center gap-1"
                                                    title={`إضافة 1 ${item.packagingType} كاملة (+${uBox} قطعة)`}
                                                >
                                                    <Plus className="w-3 h-3 text-amber-700" />
                                                    <span>+ {item.packagingType} ({uBox})</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Cart Footer / Totals */}
                <div className="p-3 bg-slate-50 border-t border-slate-200 space-y-2">
                    <div className="flex justify-between text-xs text-slate-600">
                        <span>المجموع الفرعي:</span>
                        <span className="font-bold">{Number(subtotal).toFixed(2)} ج.م</span>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-600">
                        <span>خصم إضافي:</span>
                        <input
                            type="number"
                            min="0"
                            value={discount}
                            onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                            className="w-20 bg-white border border-slate-300 rounded px-2 py-0.5 text-left font-bold text-xs"
                        />
                    </div>

                    <div className="pt-2 border-t border-slate-200 flex justify-between items-center">
                        <span className="font-black text-slate-900 text-sm">الصافي المطلوب:</span>
                        <span className="font-black text-emerald-700 text-lg">{Number(grandTotal).toFixed(2)} ج.م</span>
                    </div>

                    <button
                        disabled={cart.length === 0}
                        onClick={handleOpenCheckout}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black py-3 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm"
                    >
                        <CreditCard className="w-4 h-4" />
                        <span>متابعة الدفع (F2)</span>
                    </button>
                </div>
            </div>

            {/* Payment & Checkout Modal */}
            {isCheckoutOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="font-black text-sm">إتمام عملية البيع والدفع</h3>
                            <button onClick={() => setIsCheckoutOpen(false)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            {checkoutError && (
                                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-bold">
                                    {checkoutError}
                                </div>
                            )}

                            <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl flex justify-between items-center">
                                <span className="text-xs font-bold text-emerald-900">المبلغ المطلوب:</span>
                                <span className="text-2xl font-black text-emerald-800">{Number(grandTotal).toFixed(2)} ج.م</span>
                            </div>

                            {/* Payment Method Selector */}
                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPaymentMethod('cash');
                                        setPaidAmount(grandTotal.toString());
                                    }}
                                    className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${paymentMethod === 'cash' ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}
                                >
                                    <DollarSign className="w-4 h-4" />
                                    <span>نقدي (Cash)</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPaymentMethod('credit');
                                        setPaidAmount('0');
                                    }}
                                    className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${paymentMethod === 'credit' ? 'bg-rose-600 text-white border-rose-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}
                                >
                                    <CreditCard className="w-4 h-4" />
                                    <span>آجل بالكامل</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setPaymentMethod('partial');
                                        setPaidAmount((grandTotal / 2).toFixed(0));
                                    }}
                                    className={`p-2.5 rounded-xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all ${paymentMethod === 'partial' ? 'bg-amber-600 text-white border-amber-600 shadow-sm' : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'}`}
                                >
                                    <Percent className="w-4 h-4" />
                                    <span>دفع جزئي</span>
                                </button>
                            </div>

                            {/* Amount Paid input */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">المبلغ المدفوع فعلياً (ج.م):</label>
                                <input
                                    type="number"
                                    min="0"
                                    value={paidAmount}
                                    onChange={(e) => setPaidAmount(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-base font-black text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>

                            {/* Change or Remaining calculation */}
                            {paymentMethod === 'cash' && Number(paidAmount) > grandTotal && (
                                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex justify-between items-center text-xs font-bold text-blue-900">
                                    <span>المتبقي للعميل (الفكة):</span>
                                    <span className="text-sm font-black">{(Number(paidAmount) - grandTotal).toFixed(2)} ج.م</span>
                                </div>
                            )}

                            {Number(paidAmount) < grandTotal && (
                                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex justify-between items-center text-xs font-bold text-rose-900">
                                    <span>المتبقي على العميل (دين آجل):</span>
                                    <span className="text-sm font-black">{(grandTotal - Number(paidAmount)).toFixed(2)} ج.م</span>
                                </div>
                            )}

                            {/* Notes */}
                            <input
                                type="text"
                                placeholder="ملاحظات على الفاتورة (اختياري)..."
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                            />

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsCheckoutOpen(false)}
                                    className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => handleProcessCheckout()}
                                    className="flex-1 py-2.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    <Check className="w-4 h-4" />
                                    <span>{isSubmitting ? 'جاري الحفظ...' : 'تأكيد وحفظ'}</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Quick Add Modal when Unregistered Barcode Scanned */}
            {isQuickAddOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
                        <div className="p-4 bg-emerald-700 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Zap className="w-5 h-5 text-amber-300" />
                                <h3 className="font-bold text-sm">باركود جديد غير مسجل! إضافة سريعة</h3>
                            </div>
                            <button onClick={() => setIsQuickAddOpen(false)} className="text-emerald-200 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleQuickAddSubmit} className="p-5 space-y-3">
                            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center text-xs">
                                <span className="text-slate-500">الباركود المقروء:</span>
                                <span className="font-mono font-bold text-slate-900 bg-white px-2 py-0.5 rounded border">{newBarcode}</span>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">اسم المنتج الجديد:</label>
                                <input
                                    type="text"
                                    required
                                    autoFocus
                                    value={newProductName}
                                    onChange={(e) => setNewProductName(e.target.value)}
                                    placeholder="مثال: شيبسي حار 50 جم"
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">سعر الشراء:</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={newPurchasePrice}
                                        onChange={(e) => setNewPurchasePrice(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">سعر البيع (مطلوب):</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        required
                                        value={newSellingPrice}
                                        onChange={(e) => setNewSellingPrice(e.target.value)}
                                        placeholder="0.00"
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500 focus:bg-white"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">الوحدة:</label>
                                    <select
                                        value={newUnit}
                                        onChange={(e) => setNewUnit(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs"
                                    >
                                        <option value="قطعة">قطعة</option>
                                        <option value="علبة">علبة</option>
                                        <option value="كيس">كيس</option>
                                        <option value="كجم">كجم</option>
                                        <option value="لتر">لتر</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">التصنيف:</label>
                                    <select
                                        value={newCategoryId}
                                        onChange={(e) => setNewCategoryId(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs"
                                    >
                                        {categories.map(c => (
                                            <option key={c.id} value={c.id}>{c.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsQuickAddOpen(false)}
                                    className="flex-1 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 py-2 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm"
                                >
                                    حفظ وإضافة للسلة فوراً
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Camera Barcode Scanner Modal */}
            <BarcodeScannerModal
                isOpen={isScannerOpen}
                onClose={() => setIsScannerOpen(false)}
                onScanSuccess={handleBarcodeScanned}
            />

            {/* Thermal Receipt Print Modal */}
            <ReceiptModal
                isOpen={isReceiptOpen}
                onClose={() => setIsReceiptOpen(false)}
                sale={lastCompletedSale}
                items={lastSaleItems}
            />

            {/* Manager Override PIN Modal */}
            <ManagerPinModal
                isOpen={isPinModalOpen}
                onClose={() => setIsPinModalOpen(false)}
                onSuccess={handlePinSuccess}
                title="تجاوز الحد الائتماني للعميل"
                message={pinMessage}
            />
        </div>
    );
}
