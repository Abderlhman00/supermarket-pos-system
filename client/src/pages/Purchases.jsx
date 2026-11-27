import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
    Truck, Plus, Search, Camera, Trash2, Check,
    X, DollarSign, Calendar, FileText, Eye
} from 'lucide-react';
import BarcodeScannerModal from '../components/common/BarcodeScannerModal';

export default function Purchases() {
    const [purchases, setPurchases] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);

    // New Purchase Form state
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [supplierId, setSupplierId] = useState('');
    const [supplierInvoiceNo, setSupplierInvoiceNo] = useState('');
    const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [paidAmount, setPaidAmount] = useState('');
    const [notes, setNotes] = useState('');

    // Items in purchase
    const [items, setItems] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [isScannerOpen, setIsScannerOpen] = useState(false);

    // View Details
    const [viewPurchase, setViewPurchase] = useState(null);
    const [viewItems, setViewItems] = useState([]);
    const [isViewOpen, setIsViewOpen] = useState(false);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const [purRes, supRes] = await Promise.all([
                api.getPurchases(),
                api.getSuppliers()
            ]);
            if (purRes.success) setPurchases(purRes.purchases);
            if (supRes.success) setSuppliers(supRes.suppliers);
        } catch (err) {
            console.error('Failed to load purchases:', err);
        } finally {
            setLoading(false);
        }
    };

    // Live search for purchase items
    useEffect(() => {
        if (!searchQuery.trim()) {
            setSearchResults([]);
            return;
        }

        const timer = setTimeout(async () => {
            try {
                const res = await api.getProducts({ search: searchQuery.trim() });
                if (res.success) setSearchResults(res.products);
            } catch (e) {}
        }, 200);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    const addItemToPurchase = (product) => {
        const uPerBox = Math.max(1, Number(product.units_per_box) || 1);
        const existing = items.find(i => i.productId === product.id);
        if (existing) {
            setItems(items.map(i => i.productId === product.id ? { 
                ...i, 
                boxes: i.boxes + 1,
                quantity: (i.boxes + 1) * uPerBox + i.pieces
            } : i));
        } else {
            const initialCost = Number(product.cost_price || product.avg_cost || 0);
            const initialBoxCost = Number(product.box_cost_price) || (initialCost * uPerBox);
            setItems([...items, {
                productId: product.id,
                name: product.name,
                barcode: product.barcode,
                unit: product.unit || 'قطعة',
                packagingType: product.packaging_type || 'كرتونة',
                unitsPerBox: uPerBox,
                currentStock: product.current_stock,
                boxes: 1,
                pieces: 0,
                quantity: uPerBox,
                boxCost: initialBoxCost,
                unitCost: initialCost,
                discount: 0,
                expiryDate: product.expiry_date || ''
            }]);
        }
        setSearchQuery('');
        setSearchResults([]);
    };

    const handleBarcodeScanned = async (barcode) => {
        setIsScannerOpen(false);
        try {
            const res = await api.getProductByBarcode(barcode);
            if (res.success && res.product) {
                addItemToPurchase(res.product);
            }
        } catch (err) {
            alert('الباركود غير مسجل في النظام. يرجى إضافته أولاً في صفحة المنتجات.');
        }
    };

    const updateItem = (productId, field, value) => {
        setItems(items.map(i => {
            if (i.productId !== productId) return i;
            const updated = { ...i, [field]: value };
            const uBox = Math.max(1, Number(updated.unitsPerBox) || 1);
            
            if (field === 'boxes' || field === 'pieces') {
                const b = Math.max(0, Number(field === 'boxes' ? value : updated.boxes) || 0);
                const p = Math.max(0, Number(field === 'pieces' ? value : updated.pieces) || 0);
                updated.quantity = (b * uBox) + p;
            } else if (field === 'quantity') {
                const q = Math.max(0, Number(value) || 0);
                updated.boxes = Math.floor(q / uBox);
                updated.pieces = q % uBox;
            } else if (field === 'boxCost') {
                const bc = Math.max(0, Number(value) || 0);
                updated.boxCost = bc;
                updated.unitCost = parseFloat((bc / uBox).toFixed(2));
            } else if (field === 'unitCost') {
                const uc = Math.max(0, Number(value) || 0);
                updated.unitCost = uc;
                updated.boxCost = parseFloat((uc * uBox).toFixed(2));
            }
            return updated;
        }));
    };

    const removeItem = (productId) => {
        setItems(items.filter(i => i.productId !== productId));
    };

    const subtotal = items.reduce((sum, i) => {
        const totalQty = Number(i.quantity) || ((Number(i.boxes || 0) * (i.unitsPerBox || 1)) + Number(i.pieces || 0));
        return sum + (totalQty * Number(i.unitCost || 0) - Number(i.discount || 0));
    }, 0);

    const handleSubmitPurchase = async (e) => {
        e.preventDefault();
        if (items.length === 0) {
            alert('يرجى إضافة أصناف لفاتورة الشراء');
            return;
        }

        const paid = paidAmount !== '' ? Number(paidAmount) : (paymentMethod === 'credit' ? 0 : subtotal);

        try {
            const res = await api.createPurchase({
                supplierId: supplierId || null,
                supplierInvoiceNo,
                purchaseDate,
                items,
                discount: 0,
                paymentMethod,
                paidAmount: paid,
                notes
            });

            if (res.success) {
                alert('تم تسجيل فاتورة الشراء وتحديث المخزون ومتوسط التكلفة بنجاح');
                setIsCreateOpen(false);
                setItems([]);
                setSupplierId('');
                setPaidAmount('');
                loadData();
            }
        } catch (err) {
            alert('فشل حفظ فاتورة الشراء: ' + err.message);
        }
    };

    const handleOpenView = async (id) => {
        try {
            const res = await api.getPurchaseDetails(id);
            if (res.success) {
                setViewPurchase(res.purchase);
                setViewItems(res.items);
                setIsViewOpen(true);
            }
        } catch (err) {
            alert(err.message);
        }
    };

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Truck className="w-5 h-5 text-blue-600" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">فواتير المشتريات وتوريد البضاعة</h2>
                        <p className="text-[11px] text-slate-500 font-medium">تسجيل استلام البضائع، تحديث متوسط التكلفة، وأرصدة الموردين</p>
                    </div>
                </div>

                <button
                    onClick={() => {
                        setItems([]);
                        setIsCreateOpen(true);
                    }}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>فاتورة شراء جديدة</span>
                </button>
            </div>

            {/* Purchases List Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3">رقم الفاتورة</th>
                                <th className="p-3">التاريخ</th>
                                <th className="p-3">المورد</th>
                                <th className="p-3">فاتورة المورد</th>
                                <th className="p-3">إجمالي الفاتورة</th>
                                <th className="p-3">المدفوع</th>
                                <th className="p-3">المتبقي (آجل)</th>
                                <th className="p-3">طريقة الدفع</th>
                                <th className="p-3 text-center">عرض</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="9" className="p-8 text-center text-slate-400">جاري التحميل...</td></tr>
                            ) : purchases.length === 0 ? (
                                <tr><td colSpan="9" className="p-8 text-center text-slate-400">لا توجد فواتير مشتريات مسجلة</td></tr>
                            ) : (
                                purchases.map(p => (
                                    <tr key={p.id} className="hover:bg-slate-50/80">
                                        <td className="p-3 font-mono font-bold text-blue-700">{p.invoice_number}</td>
                                        <td className="p-3 text-slate-600">{p.purchase_date}</td>
                                        <td className="p-3 font-bold text-slate-900">{p.supplier_name || 'مورد نقدي عام'}</td>
                                        <td className="p-3 font-mono text-slate-500">{p.supplier_invoice_no || '-'}</td>
                                        <td className="p-3 font-black text-slate-900">{Number(p.total_amount).toFixed(2)} ج.م</td>
                                        <td className="p-3 font-bold text-emerald-700">{Number(p.paid_amount).toFixed(2)} ج.م</td>
                                        <td className="p-3 font-bold text-rose-700">
                                            {p.remaining_amount > 0 ? `${Number(p.remaining_amount).toFixed(2)} ج.م` : '-'}
                                        </td>
                                        <td className="p-3">
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                                                {p.payment_method === 'cash' ? 'نقدي' : p.payment_method === 'credit' ? 'آجل' : 'جزئي'}
                                            </span>
                                        </td>
                                        <td className="p-3 text-center">
                                            <button
                                                onClick={() => handleOpenView(p.id)}
                                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
                                                title="تفاصيل الفاتورة"
                                            >
                                                <Eye className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create Purchase Modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="font-black text-sm">تسجيل فاتورة شراء بضاعة جديدة</h3>
                            <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitPurchase} className="flex-1 overflow-y-auto p-5 space-y-4">
                            {/* Supplier & Dates */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">المورد:</label>
                                    <select
                                        value={supplierId}
                                        onChange={(e) => setSupplierId(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                    >
                                        <option value="">مورد عام (نقدي)</option>
                                        {suppliers.map(s => (
                                            <option key={s.id} value={s.id}>{s.name} ({s.company_name || ''})</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">رقم فاتورة المورد:</label>
                                    <input
                                        type="text"
                                        value={supplierInvoiceNo}
                                        onChange={(e) => setSupplierInvoiceNo(e.target.value)}
                                        placeholder="مثال: INV-1002"
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ الشراء:</label>
                                    <input
                                        type="date"
                                        value={purchaseDate}
                                        onChange={(e) => setPurchaseDate(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                                    />
                                </div>
                            </div>

                            {/* Add Items search bar & camera */}
                            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setIsScannerOpen(true)}
                                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shrink-0"
                                >
                                    <Camera className="w-4 h-4" />
                                    <span>مسح الباركود بالكاميرا</span>
                                </button>

                                <div className="relative flex-1">
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="ابحث عن صنف لإضافته للفاتورة..."
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 pr-9 text-xs focus:ring-2 focus:ring-blue-500"
                                    />
                                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />

                                    {searchResults.length > 0 && (
                                        <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-20 max-h-48 overflow-y-auto">
                                            {searchResults.map(p => (
                                                <div
                                                    key={p.id}
                                                    onClick={() => addItemToPurchase(p)}
                                                    className="p-2.5 hover:bg-blue-50 cursor-pointer flex justify-between items-center text-xs border-b border-slate-100 last:border-0"
                                                >
                                                    <div>
                                                        <span className="font-bold text-slate-800">{p.name}</span>
                                                        <span className="text-[10px] text-slate-400 block font-mono">{p.barcode}</span>
                                                    </div>
                                                    <span className="font-bold text-slate-600">التكلفة السابقة: {p.avg_cost} ج.م</span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Items List Table */}
                            <div className="border border-slate-200 rounded-xl overflow-hidden">
                                <table className="w-full text-right text-xs">
                                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                        <tr>
                                            <th className="p-2.5">الصنف</th>
                                            <th className="p-2.5 text-center">الكراتين والقطع</th>
                                            <th className="p-2.5 text-center">إجمالي القطع</th>
                                            <th className="p-2.5 text-center">سعر الكرتونة</th>
                                            <th className="p-2.5 text-center">سعر القطعة (ج.م)</th>
                                            <th className="p-2.5">الإجمالي</th>
                                            <th className="p-2.5">تاريخ الصلاحية</th>
                                            <th className="p-2.5 text-center w-10">حذف</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {items.length === 0 ? (
                                            <tr><td colSpan="8" className="p-6 text-center text-slate-400">لم يتم إضافة أصناف بعد</td></tr>
                                        ) : (
                                            items.map(i => (
                                                <tr key={i.productId}>
                                                    <td className="p-2.5">
                                                        <div className="font-bold text-slate-800">{i.name}</div>
                                                        <div className="text-[10px] text-slate-500 font-semibold">
                                                            {i.packagingType || 'كرتونة'} = {i.unitsPerBox || 1} {i.unit || 'قطعة'}
                                                        </div>
                                                    </td>
                                                    <td className="p-2.5">
                                                        <div className="flex items-center gap-1 justify-center">
                                                            <div className="text-center">
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    value={i.boxes}
                                                                    onChange={(e) => updateItem(i.productId, 'boxes', e.target.value)}
                                                                    className="w-14 bg-slate-50 border border-slate-300 rounded px-1.5 py-1 font-bold text-center text-xs"
                                                                />
                                                                <span className="text-[9px] text-slate-400 block">{i.packagingType || 'كرتونة'}</span>
                                                            </div>
                                                            <span className="font-bold text-slate-400 text-xs">+</span>
                                                            <div className="text-center">
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    value={i.pieces}
                                                                    onChange={(e) => updateItem(i.productId, 'pieces', e.target.value)}
                                                                    className="w-14 bg-slate-50 border border-slate-300 rounded px-1.5 py-1 font-bold text-center text-xs"
                                                                />
                                                                <span className="text-[9px] text-slate-400 block">{i.unit || 'قطعة'}</span>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-2.5 text-center font-bold text-slate-700">
                                                        <span className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                                                            {i.quantity} {i.unit || 'قطعة'}
                                                        </span>
                                                    </td>
                                                    <td className="p-2.5 text-center">
                                                        <input
                                                            type="number"
                                                            step="0.5"
                                                            min="0"
                                                            value={i.boxCost}
                                                            onChange={(e) => updateItem(i.productId, 'boxCost', e.target.value)}
                                                            className="w-20 bg-slate-50 border border-slate-300 rounded px-1.5 py-1 font-bold text-center text-xs text-blue-700"
                                                        />
                                                    </td>
                                                    <td className="p-2.5 text-center">
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            min="0"
                                                            value={i.unitCost}
                                                            onChange={(e) => updateItem(i.productId, 'unitCost', e.target.value)}
                                                            className="w-18 bg-slate-50 border border-slate-300 rounded px-1.5 py-1 font-bold text-center text-xs"
                                                        />
                                                    </td>
                                                    <td className="p-2.5 font-black text-slate-900 font-mono">
                                                        {(i.quantity * i.unitCost).toFixed(2)}
                                                    </td>
                                                    <td className="p-2.5">
                                                        <input
                                                            type="date"
                                                            value={i.expiryDate}
                                                            onChange={(e) => updateItem(i.productId, 'expiryDate', e.target.value)}
                                                            className="bg-slate-50 border border-slate-300 rounded px-1.5 py-1 text-[11px]"
                                                        />
                                                    </td>
                                                    <td className="p-2.5 text-center">
                                                        <button
                                                            type="button"
                                                            onClick={() => removeItem(i.productId)}
                                                            className="text-slate-400 hover:text-rose-600 p-1"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Payment Options */}
                            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                                <div className="flex justify-between items-center text-sm font-black text-slate-900">
                                    <span>إجمالي فاتورة الشراء:</span>
                                    <span className="text-xl text-blue-700 font-mono">{subtotal.toFixed(2)} ج.م</span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">طريقة السداد:</label>
                                        <select
                                            value={paymentMethod}
                                            onChange={(e) => setPaymentMethod(e.target.value)}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                        >
                                            <option value="cash">نقدي (صرف من الخزينة)</option>
                                            <option value="credit">آجل (زيادة حساب المورد)</option>
                                            <option value="partial">سداد جزئي</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-bold text-slate-700 mb-1">المبلغ المدفوع نقدًا:</label>
                                        <input
                                            type="number"
                                            step="0.01"
                                            value={paidAmount}
                                            onChange={(e) => setPaidAmount(e.target.value)}
                                            placeholder={paymentMethod === 'credit' ? '0.00' : subtotal.toFixed(2)}
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold font-mono"
                                        />
                                    </div>

                                    <div className="sm:col-span-1">
                                        <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات:</label>
                                        <input
                                            type="text"
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                            placeholder="رقم إذن الاستلام..."
                                            className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateOpen(false)}
                                    className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    disabled={items.length === 0}
                                    className="flex-1 py-2.5 text-xs font-black text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md disabled:opacity-50"
                                >
                                    حفظ وتحديث التكلفة والمخزون
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* View Purchase Details Modal */}
            {isViewOpen && viewPurchase && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="font-bold text-sm">تفاصيل فاتورة الشراء: {viewPurchase.invoice_number}</h3>
                            <button onClick={() => setIsViewOpen(false)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-5 space-y-3">
                            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl">
                                <div><span className="text-slate-500">المورد:</span> <strong className="font-bold text-slate-800">{viewPurchase.supplier_name || 'عام'}</strong></div>
                                <div><span className="text-slate-500">التاريخ:</span> <span className="font-semibold text-slate-800">{viewPurchase.purchase_date}</span></div>
                                <div><span className="text-slate-500">الإجمالي:</span> <span className="font-black text-slate-900">{Number(viewPurchase.total_amount).toFixed(2)} ج.م</span></div>
                                <div><span className="text-slate-500">المتبقي (آجل):</span> <span className="font-black text-rose-700">{Number(viewPurchase.remaining_amount).toFixed(2)} ج.م</span></div>
                            </div>

                            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                                <table className="w-full text-right text-xs">
                                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                                        <tr>
                                            <th className="p-2">الصنف</th>
                                            <th className="p-2 text-center">الكمية</th>
                                            <th className="p-2 text-left">سعر الشراء</th>
                                            <th className="p-2 text-left">الإجمالي</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {viewItems.map(item => (
                                            <tr key={item.id}>
                                                <td className="p-2 font-semibold">{item.product_name}</td>
                                                <td className="p-2 text-center font-bold">{item.quantity}</td>
                                                <td className="p-2 text-left">{Number(item.unit_cost).toFixed(2)}</td>
                                                <td className="p-2 text-left font-black">{Number(item.total).toFixed(2)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Barcode Camera Scanner */}
            <BarcodeScannerModal
                isOpen={isScannerOpen}
                onClose={() => setIsScannerOpen(false)}
                onScanSuccess={handleBarcodeScanned}
            />
        </div>
    );
}
