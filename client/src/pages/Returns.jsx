import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Undo2, Plus, Search, Trash2, Check, X } from 'lucide-react';

export default function Returns() {
    const [returns, setReturns] = useState([]);
    const [loading, setLoading] = useState(true);

    // New Return Modal
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [returnType, setReturnType] = useState('CUSTOMER'); // 'CUSTOMER' or 'SUPPLIER'
    const [partyId, setPartyId] = useState('');
    const [refundMethod, setRefundMethod] = useState('cash');
    const [reason, setReason] = useState('إرجاع بمعرفة العميل');

    // Parties & Products
    const [customers, setCustomers] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [products, setProducts] = useState([]);

    // Items to return
    const [items, setItems] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const [retRes, custRes, supRes, prodRes] = await Promise.all([
                api.getReturns(),
                api.getCustomers(),
                api.getSuppliers(),
                api.getProducts({ activeOnly: 'true' })
            ]);
            if (retRes.success) setReturns(retRes.returns);
            if (custRes.success) setCustomers(custRes.customers);
            if (supRes.success) setSuppliers(supRes.suppliers);
            if (prodRes.success) setProducts(prodRes.products);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const addItem = (product) => {
        const price = returnType === 'CUSTOMER' ? product.selling_price : (product.avg_cost || product.cost_price);
        setItems([...items, {
            productId: product.id,
            name: product.name,
            unit: product.unit,
            quantity: 1,
            unitPrice: price,
            restock: true
        }]);
        setSearchQuery('');
        setSearchResults([]);
    };

    const totalReturnAmount = items.reduce((sum, i) => sum + (Number(i.quantity) * Number(i.unitPrice)), 0);

    const handleSubmitReturn = async (e) => {
        e.preventDefault();
        if (items.length === 0) return;

        try {
            const res = await api.processReturn({
                returnType,
                partyId: partyId || null,
                items,
                refundMethod,
                reason
            });

            if (res.success) {
                alert('تم تسجيل المرتجع وتحديث المخزون والحسابات بنجاح');
                setIsCreateOpen(false);
                setItems([]);
                loadData();
            }
        } catch (err) {
            alert('فشل تسجيل المرتجع: ' + err.message);
        }
    };

    return (
        <div className="space-y-4 pb-12">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Undo2 className="w-5 h-5 text-purple-600" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">إدارة المرتجعات (العملاء والموردين)</h2>
                        <p className="text-[11px] text-slate-500 font-medium">تسجيل البضاعة المسترجعة وإعادة المخزن وتعديل النقدية والديون</p>
                    </div>
                </div>

                <button
                    onClick={() => { setItems([]); setIsCreateOpen(true); }}
                    className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs"
                >
                    <Plus className="w-4 h-4" />
                    <span>تسجيل مرتجع جديد</span>
                </button>
            </div>

            {/* Returns Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3">رقم المرتجع</th>
                                <th className="p-3">النوع</th>
                                <th className="p-3">التاريخ</th>
                                <th className="p-3">الطرف المعني</th>
                                <th className="p-3">إجمالي القيمة</th>
                                <th className="p-3">طريقة التسوية</th>
                                <th className="p-3">السبب</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400">جاري التحميل...</td></tr>
                            ) : returns.length === 0 ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400">لا توجد مرتجعات مسجلة</td></tr>
                            ) : (
                                returns.map(r => (
                                    <tr key={r.id} className="hover:bg-slate-50">
                                        <td className="p-3 font-mono font-bold text-purple-700">{r.return_number}</td>
                                        <td className="p-3">
                                            <span className={`px-2 py-0.5 rounded font-black text-[10px] ${r.return_type === 'CUSTOMER' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'}`}>
                                                {r.return_type === 'CUSTOMER' ? 'مرتجع عميل' : 'مرتجع لمورد'}
                                            </span>
                                        </td>
                                        <td className="p-3 text-slate-600">{r.return_date?.slice(0, 10)}</td>
                                        <td className="p-3 font-bold text-slate-900">{r.party_name || 'عام'}</td>
                                        <td className="p-3 font-black text-slate-900">{Number(r.total_amount).toFixed(2)} ج.م</td>
                                        <td className="p-3 text-slate-600">{r.refund_method === 'cash' ? 'نقدي' : 'تخفيض حساب'}</td>
                                        <td className="p-3 text-slate-500">{r.reason}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create Return Modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="font-bold text-sm">تسجيل مرتجع جديد</h3>
                            <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
                        </div>

                        <form onSubmit={handleSubmitReturn} className="p-5 space-y-4 overflow-y-auto">
                            {/* Type selector */}
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => { setReturnType('CUSTOMER'); setPartyId(''); }}
                                    className={`py-2 rounded-xl text-xs font-bold transition-all ${returnType === 'CUSTOMER' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                                >
                                    مرتجع من عميل
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { setReturnType('SUPPLIER'); setPartyId(''); }}
                                    className={`py-2 rounded-xl text-xs font-bold transition-all ${returnType === 'SUPPLIER' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'}`}
                                >
                                    مرتجع إلى مورد
                                </button>
                            </div>

                            {/* Party & Refund Method */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">
                                        {returnType === 'CUSTOMER' ? 'العميل:' : 'المورد:'}
                                    </label>
                                    <select
                                        value={partyId}
                                        onChange={(e) => setPartyId(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                    >
                                        <option value="">{returnType === 'CUSTOMER' ? 'عميل نقدي عام' : 'مورد عام'}</option>
                                        {(returnType === 'CUSTOMER' ? customers : suppliers).map(p => (
                                            <option key={p.id} value={p.id}>{p.name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">طريقة التسوية:</label>
                                    <select
                                        value={refundMethod}
                                        onChange={(e) => setRefundMethod(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                    >
                                        <option value="cash">رد نقدية فورية (من الخزينة)</option>
                                        <option value="account_credit">تعديل رصيد الحساب الآجل</option>
                                    </select>
                                </div>
                            </div>

                            {/* Search Product */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">إضافة الأصناف المرتجعة:</label>
                                <select
                                    onChange={(e) => {
                                        const prod = products.find(p => String(p.id) === e.target.value);
                                        if (prod) addItem(prod);
                                        e.target.value = '';
                                    }}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                >
                                    <option value="">اختر صنفاً لإضافته للمرتجع...</option>
                                    {products.map(p => (
                                        <option key={p.id} value={p.id}>{p.name} ({p.selling_price} ج.م)</option>
                                    ))}
                                </select>
                            </div>

                            {/* Items Table */}
                            {items.length > 0 && (
                                <div className="border border-slate-200 rounded-xl overflow-hidden">
                                    <table className="w-full text-right text-xs">
                                        <thead className="bg-slate-50 font-bold text-slate-600 border-b">
                                            <tr>
                                                <th className="p-2">الصنف</th>
                                                <th className="p-2 w-20">الكمية</th>
                                                <th className="p-2 w-24">السعر</th>
                                                <th className="p-2">الإجمالي</th>
                                                <th className="p-2 text-center">إعادة للمخزن</th>
                                                <th className="p-2 text-center">حذف</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {items.map((i, idx) => (
                                                <tr key={idx}>
                                                    <td className="p-2 font-bold text-slate-800">{i.name}</td>
                                                    <td className="p-2">
                                                        <input
                                                            type="number"
                                                            min="1"
                                                            value={i.quantity}
                                                            onChange={(e) => {
                                                                const val = Math.max(1, Number(e.target.value) || 1);
                                                                setItems(items.map((it, index) => index === idx ? { ...it, quantity: val } : it));
                                                            }}
                                                            className="w-16 bg-slate-50 border rounded px-1.5 py-0.5 text-center font-bold"
                                                        />
                                                    </td>
                                                    <td className="p-2">
                                                        <input
                                                            type="number"
                                                            step="0.01"
                                                            value={i.unitPrice}
                                                            onChange={(e) => {
                                                                const val = Math.max(0, Number(e.target.value) || 0);
                                                                setItems(items.map((it, index) => index === idx ? { ...it, unitPrice: val } : it));
                                                            }}
                                                            className="w-20 bg-slate-50 border rounded px-1.5 py-0.5 text-left font-bold"
                                                        />
                                                    </td>
                                                    <td className="p-2 font-black text-slate-900">{(i.quantity * i.unitPrice).toFixed(2)}</td>
                                                    <td className="p-2 text-center">
                                                        <input
                                                            type="checkbox"
                                                            checked={i.restock}
                                                            onChange={(e) => {
                                                                setItems(items.map((it, index) => index === idx ? { ...it, restock: e.target.checked } : it));
                                                            }}
                                                            className="rounded text-purple-600"
                                                        />
                                                    </td>
                                                    <td className="p-2 text-center">
                                                        <button type="button" onClick={() => setItems(items.filter((_, index) => index !== idx))} className="text-slate-400 hover:text-rose-600">
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            <div className="flex justify-between items-center bg-slate-50 p-3 rounded-xl font-bold">
                                <span>إجمالي قيمة المرتجع:</span>
                                <span className="text-base font-black text-purple-800">{totalReturnAmount.toFixed(2)} ج.م</span>
                            </div>

                            <input
                                type="text"
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="سبب الإرجاع..."
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                            />

                            <div className="flex gap-2 pt-2">
                                <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2 text-xs font-bold bg-slate-100 rounded-xl">إلغاء</button>
                                <button type="submit" disabled={items.length === 0} className="flex-1 py-2 text-xs font-black text-white bg-purple-600 rounded-xl shadow disabled:opacity-50">تأكيد المرتجع</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
