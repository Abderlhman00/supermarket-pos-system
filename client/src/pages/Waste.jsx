import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Trash2, Plus, AlertCircle, PackageX, Calendar, Check, X } from 'lucide-react';

export default function Waste() {
    const [wasteData, setWasteData] = useState(null);
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    // Modal
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [productId, setProductId] = useState('');
    const [boxes, setBoxes] = useState('0');
    const [pieces, setPieces] = useState('1');
    const [reason, setReason] = useState('EXPIRED');
    const [notes, setNotes] = useState('');

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        setLoading(true);
        try {
            const [wRes, prodRes] = await Promise.all([
                api.getWasteRecords(),
                api.getProducts({ activeOnly: 'true' })
            ]);
            if (wRes.success) setWasteData(wRes);
            if (prodRes.success) setProducts(prodRes.products);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const selectedProduct = products.find(p => String(p.id) === String(productId));
    const upb = selectedProduct ? Math.max(1, Number(selectedProduct.units_per_box) || 1) : 1;
    const calculatedTotalPieces = (Number(boxes || 0) * upb) + Number(pieces || 0);

    const handleRecordWaste = async (e) => {
        e.preventDefault();
        if (!productId || calculatedTotalPieces <= 0) {
            alert('يرجى تحديد كمية تالفة أكبر من صفر');
            return;
        }

        try {
            const res = await api.recordWaste({
                productId: Number(productId),
                boxes: Number(boxes || 0),
                pieces: Number(pieces || 0),
                quantity: calculatedTotalPieces,
                reason,
                notes
            });

            if (res.success) {
                alert(`تم تسجيل التالف وخصم الكمية (${calculatedTotalPieces} قطعة) من المخزون بنجاح (الخسارة: ${Number(res.waste.totalCost).toFixed(2)} ج.م بسعر التكلفة)`);
                setIsCreateOpen(false);
                setProductId('');
                setBoxes('0');
                setPieces('1');
                setNotes('');
                loadData();
            }
        } catch (err) {
            alert('فشل تسجيل التالف: ' + err.message);
        }
    };

    const reasonLabels = {
        EXPIRED: 'انتهاء الصلاحية',
        DAMAGED: 'تالف / سوء نقل',
        BROKEN: 'مكسور',
        LOST: 'مفقود / عجز',
        SPOILED: 'فاسد / سوء تخزين',
        OTHER: 'أخرى'
    };

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 bg-rose-50/20">
                <div className="flex items-center gap-2 text-rose-700">
                    <Trash2 className="w-5 h-5" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">إدارة الهدر والتالف (Waste & Spoilage)</h2>
                        <p className="text-[11px] text-slate-500 font-medium">تسجيل المنتجات منتهية الصلاحية والتالفة واحتساب الخسارة بسعر التكلفة الحقيقي</p>
                    </div>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    <span>تسجيل صنف هدر/تالف</span>
                </button>
            </div>

            {/* Summary Cards */}
            {wasteData && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-2xs">
                        <span className="text-xs font-bold text-slate-500 block mb-1">إجمالي الخسائر المالية للهدر</span>
                        <div className="text-2xl font-black text-rose-700 font-mono">
                            {Number(wasteData.summary.totalWasteCost).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                        </div>
                        <span className="text-[10px] text-slate-400">محسوبة بسعر الشراء الفعلي (COGS)</span>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                        <span className="text-xs font-bold text-slate-500 block mb-1">إجمالي الوحدات التالفة</span>
                        <div className="text-2xl font-black text-slate-900">
                            {wasteData.summary.totalUnitsWasted} <span className="text-xs font-normal text-slate-500">وحدة</span>
                        </div>
                        <span className="text-[10px] text-slate-400">{wasteData.summary.totalRecords} عمليات هدر مسجلة</span>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                        <span className="text-xs font-bold text-slate-500 block mb-2">أعلى أسباب الهدر</span>
                        <div className="space-y-1">
                            {wasteData.byReason?.slice(0, 2).map((r, idx) => (
                                <div key={idx} className="flex justify-between text-xs">
                                    <span className="font-semibold text-slate-700">{reasonLabels[r.reason] || r.reason}:</span>
                                    <span className="font-bold text-rose-700 font-mono">{Number(r.total_cost).toFixed(0)} ج.م</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Waste Records Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3">رقم الإذن</th>
                                <th className="p-3">التاريخ</th>
                                <th className="p-3">اسم المنتج</th>
                                <th className="p-3">الكمية التالفة</th>
                                <th className="p-3">تكلفة الوحدة</th>
                                <th className="p-3">إجمالي الخسارة</th>
                                <th className="p-3">سبب الهدر</th>
                                <th className="p-3">المسؤول</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="8" className="p-8 text-center text-slate-400">جاري التحميل...</td></tr>
                            ) : wasteData?.records?.length === 0 ? (
                                <tr><td colSpan="8" className="p-8 text-center text-slate-400">لا توجد سجلات هدر وتالف مسجلة 👍</td></tr>
                            ) : (
                                wasteData?.records?.map(w => (
                                    <tr key={w.id} className="hover:bg-slate-50">
                                        <td className="p-3 font-mono text-rose-700 font-bold">{w.record_number}</td>
                                        <td className="p-3 text-slate-500">{w.waste_date?.slice(0, 10)}</td>
                                        <td className="p-3 font-bold text-slate-900">{w.product_name}</td>
                                        <td className="p-3 font-bold text-rose-700">{w.quantity} {w.unit}</td>
                                        <td className="p-3 font-bold text-slate-700">{Number(w.unit_cost).toFixed(2)} ج.م</td>
                                        <td className="p-3 font-black text-rose-700 font-mono text-sm">{Number(w.total_cost).toFixed(2)} ج.م</td>
                                        <td className="p-3">
                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">
                                                {reasonLabels[w.reason] || w.reason}
                                            </span>
                                        </td>
                                        <td className="p-3 text-slate-500">{w.user_name || 'مدير'}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Record Waste Modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-rose-700 text-white flex items-center justify-between">
                            <h3 className="font-bold text-sm">تسجيل صنف هدر / تالف</h3>
                            <button onClick={() => setIsCreateOpen(false)} className="text-rose-200 hover:text-white"><X className="w-5 h-5" /></button>
                        </div>

                        <form onSubmit={handleRecordWaste} className="p-5 space-y-3.5">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">اختر الصنف التالف:</label>
                                <select
                                    required
                                    value={productId}
                                    onChange={(e) => setProductId(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                >
                                    <option value="">اختر المنتج...</option>
                                    {products.map(p => (
                                        <option key={p.id} value={p.id}>
                                            {p.name} (المخزون الحالي: {p.current_stock} {p.unit} - التكلفة: {p.avg_cost || p.cost_price} ج.م)
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Cartons + Loose pieces input */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">الكمية التالفة (كراتين + قطع فرط):</label>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <input
                                            type="number"
                                            min="0"
                                            value={boxes}
                                            onChange={(e) => setBoxes(e.target.value)}
                                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-center"
                                        />
                                        <span className="text-[10px] text-slate-400 block mt-0.5 text-center font-bold">
                                            {selectedProduct?.packaging_type || 'كرتونة'}
                                        </span>
                                    </div>
                                    <div>
                                        <input
                                            type="number"
                                            min="0"
                                            value={pieces}
                                            onChange={(e) => setPieces(e.target.value)}
                                            className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-center"
                                        />
                                        <span className="text-[10px] text-slate-400 block mt-0.5 text-center font-bold">
                                            {selectedProduct?.unit || 'قطعة فرط'}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-[10px] text-slate-500 font-bold mt-1 text-center">
                                    إجمالي التالف الفعلي: <span className="text-rose-700 font-black">{calculatedTotalPieces}</span> قطعة
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">سبب الهدر:</label>
                                <select
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs font-semibold"
                                >
                                    <option value="EXPIRED">انتهاء الصلاحية</option>
                                    <option value="DAMAGED">تالف / سوء نقل</option>
                                    <option value="BROKEN">مكسور</option>
                                    <option value="LOST">مفقود / عجز</option>
                                    <option value="SPOILED">فاسد / سوء تخزين</option>
                                    <option value="OTHER">أخرى</option>
                                </select>
                            </div>

                            {selectedProduct && (
                                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs flex justify-between items-center font-bold text-rose-900">
                                    <span>إجمالي الخسارة (بسعر التكلفة):</span>
                                    <span className="text-sm font-black font-mono">
                                        {(calculatedTotalPieces * (selectedProduct.avg_cost || selectedProduct.cost_price)).toFixed(2)} ج.م
                                    </span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">ملاحظات توضيحية:</label>
                                <input
                                    type="text"
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="مثال: تم إتلاف عبوات مكسورة أثناء تفريغ الكرتونة..."
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                                />
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2 text-xs font-bold bg-slate-100 rounded-xl">إلغاء</button>
                                <button type="submit" className="flex-1 py-2 text-xs font-black text-white bg-rose-600 rounded-xl shadow">خصم وإتلاف</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
