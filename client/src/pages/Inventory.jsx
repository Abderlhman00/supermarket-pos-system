import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
    Boxes, CheckCircle, ArrowDownUp, Camera, Search,
    AlertTriangle, Calendar, DollarSign, Plus, RefreshCw, X, ShieldAlert
} from 'lucide-react';
import BarcodeScannerModal from '../components/common/BarcodeScannerModal';

export default function Inventory() {
    const [activeSubTab, setActiveSubTab] = useState('stock'); // 'stock', 'stocktake', 'movements', 'reconciliation'
    const [summary, setSummary] = useState(null);
    const [products, setProducts] = useState([]);
    const [movements, setMovements] = useState([]);
    const [adjustments, setAdjustments] = useState([]);
    const [loading, setLoading] = useState(true);

    // Stock Take Session state
    const [currentSessionId, setCurrentSessionId] = useState(null);
    const [stockTakeProduct, setStockTakeProduct] = useState(null);
    const [actualBoxes, setActualBoxes] = useState('0');
    const [actualPieces, setActualPieces] = useState('0');
    const [adjustmentReason, setAdjustmentReason] = useState('تسوية جرد دوري');
    const [isScannerOpen, setIsScannerOpen] = useState(false);
    const [stockSearchQuery, setStockSearchQuery] = useState('');

    // Daily Reconciliation state
    const [reconDate, setReconDate] = useState(new Date().toISOString().slice(0, 10));
    const [reconData, setReconData] = useState(null);
    const [reconLoading, setReconLoading] = useState(false);

    useEffect(() => {
        loadData();
    }, [activeSubTab]);

    const loadReconciliation = async (date) => {
        setReconLoading(true);
        try {
            const res = await api.getDailyReconciliation({ date: date || reconDate });
            if (res.success) setReconData(res);
        } catch (err) {
            console.error('Failed to load reconciliation:', err);
        } finally {
            setReconLoading(false);
        }
    };

    const loadData = async () => {
        setLoading(true);
        try {
            const sumRes = await api.getInventorySummary();
            if (sumRes.success) setSummary(sumRes.summary);

            if (activeSubTab === 'stock') {
                const prodRes = await api.getProducts({ activeOnly: 'true' });
                if (prodRes.success) setProducts(prodRes.products);
            } else if (activeSubTab === 'movements') {
                const movRes = await api.getStockMovements();
                if (movRes.success) setMovements(movRes.movements);
            } else if (activeSubTab === 'stocktake') {
                const adjRes = await api.getStockAdjustments();
                if (adjRes.success) setAdjustments(adjRes.adjustments);
            } else if (activeSubTab === 'reconciliation') {
                await loadReconciliation();
            }
        } catch (err) {
            console.error('Failed to load inventory data:', err);
        } finally {
            setLoading(false);
        }
    };

    // Handle Barcode Scanned in Stock Taking
    const handleStockTakeBarcode = async (barcode) => {
        setIsScannerOpen(false);
        try {
            const res = await api.getProductByBarcode(barcode);
            if (res.success && res.product) {
                const p = res.product;
                const upb = Math.max(1, p.units_per_box || 1);
                setStockTakeProduct(p);
                setActualBoxes(Math.floor(p.current_stock / upb).toString());
                setActualPieces((p.current_stock % upb).toString());
            }
        } catch (err) {
            alert('المنتج غير مسجل في النظام');
        }
    };

    // Submit Stock Adjustment
    const handleSubmitAdjustment = async (e) => {
        e.preventDefault();
        if (!stockTakeProduct) return;

        const upb = Math.max(1, stockTakeProduct.units_per_box || 1);
        const b = Math.max(0, Number(actualBoxes) || 0);
        const p = Math.max(0, Number(actualPieces) || 0);
        const totalActual = (b * upb) + p;

        try {
            const res = await api.recordStockAdjustment({
                sessionId: currentSessionId,
                productId: stockTakeProduct.id,
                actualBoxes: b,
                actualPieces: p,
                actualQuantity: totalActual,
                reason: adjustmentReason
            });

            if (res.success) {
                alert(`تمت التسوية بنجاح! الفرق: ${res.adjustment.diff} (${(res.adjustment.varianceValue).toFixed(2)} ج.م)`);
                setStockTakeProduct(null);
                setActualBoxes('0');
                setActualPieces('0');
                loadData();
            }
        } catch (err) {
            alert('فشل تسوية الرصيد: ' + err.message);
        }
    };

    const handleStartSession = async () => {
        try {
            const res = await api.createStockTakeSession({ notes: 'جلسة جرد جديدة' });
            if (res.success) {
                setCurrentSessionId(res.sessionId);
                alert('تم فتح جلسة جرد جديدة: ' + res.sessionCode);
            }
        } catch (err) {
            alert(err.message);
        }
    };

    return (
        <div className="space-y-4 pb-12">
            {/* Header & Valuation Cards */}
            {summary && (
                <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
                    <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                        <span className="text-xs font-bold text-slate-500 block mb-1">المخزون (بالتكلفة)</span>
                        <div className="text-lg font-black text-slate-900">{Number(summary.totalCostValue).toFixed(2)} <span className="text-xs font-normal">ج.م</span></div>
                        <span className="text-[11px] text-slate-500">{summary.totalUnits} وحدة مخزنة</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                        <span className="text-xs font-bold text-slate-500 block mb-1">المخزون (بالتجزئة)</span>
                        <div className="text-lg font-black text-emerald-700">{Number(summary.totalRetailValue).toFixed(2)} <span className="text-xs font-normal">ج.م</span></div>
                        <span className="text-[11px] text-emerald-600 font-bold">ربح متوقع: {Number(summary.potentialGrossProfit).toFixed(0)} ج.م</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-2xl border border-indigo-200 bg-indigo-50/30 shadow-2xs">
                        <span className="text-xs font-bold text-indigo-700 block mb-1">بضاعة بالآجل (ديون عملاء) 📝</span>
                        <div className="text-lg font-black text-indigo-800">{Number(summary.totalCustomerDebt || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span></div>
                        <span className="text-[11px] text-indigo-600 font-bold">{summary.debtorCustomersCount || 0} عملاء مدينون</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-2xl border border-blue-200 bg-blue-50/30 shadow-2xs">
                        <span className="text-xs font-bold text-blue-700 block mb-1">إجمالي رأس المال (بضاعة + آجل)</span>
                        <div className="text-lg font-black text-blue-900">{Number(summary.totalInventoryWithDebt || ((summary.totalCostValue || 0) + (summary.totalCustomerDebt || 0))).toFixed(2)} <span className="text-xs font-normal">ج.م</span></div>
                        <span className="text-[11px] text-blue-600 font-bold">بضاعة بالتكلفة ({Number(summary.totalCostValue || 0).toFixed(0)}) + ديون السوق ({Number(summary.totalCustomerDebt || 0).toFixed(0)})</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                        <span className="text-xs font-bold text-slate-500 block mb-1">نواقص حد الطلب</span>
                        <div className="text-lg font-black text-amber-600">{summary.lowStockCount}</div>
                        <span className="text-[11px] text-amber-700 font-semibold">تحتاج توريد</span>
                    </div>

                    <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                        <span className="text-xs font-bold text-slate-500 block mb-1">تنبيهات الصلاحية</span>
                        <div className="text-lg font-black text-rose-600">{summary.nearExpiryCount}</div>
                        <span className="text-[11px] text-slate-400">تنتهي خلال 30 يوم</span>
                    </div>
                </div>
            )}

            {/* Navigation Tabs (Responsive grid/scroll) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-2xs">
                <button
                    onClick={() => setActiveSubTab('stock')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all text-center ${activeSubTab === 'stock' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                    حالة المخزون الحالي
                </button>
                <button
                    onClick={() => setActiveSubTab('stocktake')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all text-center ${activeSubTab === 'stocktake' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                    الجرد الفعلي وتسوية الفروقات
                </button>
                <button
                    onClick={() => setActiveSubTab('reconciliation')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all text-center ${activeSubTab === 'reconciliation' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                    التقفيل والمطابقة اليومية 📑
                </button>
                <button
                    onClick={() => setActiveSubTab('movements')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all text-center ${activeSubTab === 'movements' ? 'bg-slate-800 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                    حركات المخزن (Movements)
                </button>
            </div>

            {/* Tab 1: Current Stock List (Responsive) */}
            {activeSubTab === 'stock' && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-right text-xs">
                            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                                <tr>
                                    <th className="p-3">اسم الصنف</th>
                                    <th className="p-3">الباركود</th>
                                    <th className="p-3">الرصيد الفعلي</th>
                                    <th className="p-3">متوسط التكلفة</th>
                                    <th className="p-3">قيمة التكلفة</th>
                                    <th className="p-3">سعر البيع</th>
                                    <th className="p-3">قيمة البيع</th>
                                    <th className="p-3">حد الطلب</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {products.map(p => {
                                    const isLow = p.current_stock <= p.min_stock;
                                    const costVal = p.current_stock * (p.avg_cost || p.cost_price);
                                    const retailVal = p.current_stock * p.selling_price;
                                    return (
                                        <tr key={p.id} className="hover:bg-slate-50/80">
                                            <td className="p-3 font-extrabold text-slate-900">{p.name}</td>
                                            <td className="p-3 font-mono text-slate-600 text-[11px]">{p.barcode || p.internal_code}</td>
                                            <td className="p-3">
                                                <span className={`font-black px-2 py-0.5 rounded-md text-xs ${isLow ? 'bg-rose-100 text-rose-700' : 'text-slate-900'}`}>
                                                    {p.current_stock} {p.unit || 'قطعة'}
                                                </span>
                                                {p.units_per_box > 1 && (
                                                    <div className="text-[10px] text-slate-500 font-bold mt-0.5">
                                                        {p.stock_display || `(${Math.floor(p.current_stock / p.units_per_box)} ${p.packaging_type || 'كرتونة'} + ${p.current_stock % p.units_per_box} قطعة)`}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-3 font-bold text-slate-700">{Number(p.avg_cost || p.cost_price).toFixed(2)} ج.م</td>
                                            <td className="p-3 font-black text-slate-900">{costVal.toFixed(2)} ج.م</td>
                                            <td className="p-3 font-bold text-emerald-700">{Number(p.selling_price).toFixed(2)} ج.م</td>
                                            <td className="p-3 font-black text-emerald-800">{retailVal.toFixed(2)} ج.م</td>
                                            <td className="p-3 text-slate-600 font-medium">{p.min_stock} {p.unit}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-slate-100">
                        {products.length === 0 ? (
                            <div className="p-8 text-center text-slate-400 font-bold">لا توجد أصناف</div>
                        ) : products.map(p => {
                            const isLow = p.current_stock <= p.min_stock;
                            const costVal = p.current_stock * (p.avg_cost || p.cost_price);
                            const retailVal = p.current_stock * p.selling_price;
                            return (
                                <div key={p.id} className={`p-3.5 ${isLow ? 'bg-rose-50/40' : 'hover:bg-slate-50/60'}`}>
                                    {/* Product Name & Barcode */}
                                    <div className="flex items-start justify-between gap-2 mb-2.5">
                                        <div className="flex-1 min-w-0">
                                            <div className="font-extrabold text-slate-900 text-sm leading-snug">{p.name}</div>
                                            <div className="text-[11px] font-mono text-slate-400 mt-0.5">{p.barcode || p.internal_code}</div>
                                        </div>
                                        {isLow && (
                                            <span className="shrink-0 bg-rose-100 text-rose-700 text-[10px] font-black px-2 py-0.5 rounded-md">
                                                ⚠️ نواقص
                                            </span>
                                        )}
                                    </div>

                                    {/* Stock Badge */}
                                    <div className="mb-2.5">
                                        <span className={`inline-block font-black text-sm px-2.5 py-1 rounded-lg ${isLow ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-900'}`}>
                                            {p.current_stock} {p.unit || 'قطعة'}
                                        </span>
                                        {p.units_per_box > 1 && (
                                            <span className="text-[11px] text-slate-500 font-bold mr-2">
                                                {p.stock_display || `(${Math.floor(p.current_stock / p.units_per_box)} ${p.packaging_type || 'كرتونة'} + ${p.current_stock % p.units_per_box} قطعة)`}
                                            </span>
                                        )}
                                    </div>

                                    {/* Price & Value Grid */}
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="bg-slate-50 rounded-xl p-2.5 text-center">
                                            <div className="text-[10px] text-slate-500 font-bold mb-0.5">متوسط التكلفة</div>
                                            <div className="font-black text-slate-800 text-sm">{Number(p.avg_cost || p.cost_price).toFixed(2)}</div>
                                            <div className="text-[10px] text-slate-400">إجمالي: {costVal.toFixed(2)} ج.م</div>
                                        </div>
                                        <div className="bg-emerald-50 rounded-xl p-2.5 text-center">
                                            <div className="text-[10px] text-emerald-700 font-bold mb-0.5">سعر البيع</div>
                                            <div className="font-black text-emerald-800 text-sm">{Number(p.selling_price).toFixed(2)}</div>
                                            <div className="text-[10px] text-emerald-600 font-bold">إجمالي: {retailVal.toFixed(2)} ج.م</div>
                                        </div>
                                    </div>

                                    {isLow && (
                                        <div className="mt-2 text-[10px] text-rose-600 font-bold">
                                            حد الطلب الأدنى: {p.min_stock} {p.unit}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Tab 2: Stock Take (الجرد الفعلي) */}
            {activeSubTab === 'stocktake' && (
                <div className="space-y-4">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                            <div>
                                <h3 className="text-sm font-black text-slate-900">جلسة الجرد الفعلي ومطابقة الأرصدة</h3>
                                <p className="text-[11px] text-slate-500">امسح المنتج بكاميرا الهاتف أو ابحث عنه، وأدخل الكمية الفعلية ليقوم النظام بحساب الفروقات وتسويتها</p>
                            </div>

                            <button
                                onClick={handleStartSession}
                                className="bg-purple-600 hover:bg-purple-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold"
                            >
                                بدء جلسة جرد جديدة
                            </button>
                        </div>

                        {/* Scanner / Search for Item to Count */}
                        <div className="flex items-center gap-2 max-w-xl">
                            <button
                                type="button"
                                onClick={() => setIsScannerOpen(true)}
                                className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-xl text-xs font-bold shrink-0"
                            >
                                <Camera className="w-4 h-4" />
                                <span>مسح بالكاميرا للجرد</span>
                            </button>

                            <input
                                type="text"
                                placeholder="أو أدخل باركود الصنف واضغط Enter..."
                                value={stockSearchQuery}
                                onChange={(e) => setStockSearchQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleStockTakeBarcode(stockSearchQuery.trim());
                                }}
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-xs font-semibold focus:ring-2 focus:ring-purple-500"
                            />
                        </div>

                        {/* Selected Item Count & Comparison Panel */}
                        {stockTakeProduct && (
                            <form onSubmit={handleSubmitAdjustment} className="p-4 bg-purple-50/50 border border-purple-200 rounded-2xl space-y-3">
                                <div className="flex justify-between items-center">
                                    <div>
                                        <h4 className="font-black text-slate-900 text-sm">{stockTakeProduct.name}</h4>
                                        <span className="text-xs font-mono text-slate-500">{stockTakeProduct.barcode}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setStockTakeProduct(null)}
                                        className="text-slate-400 hover:text-slate-700"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                    <div className="bg-white p-3 rounded-xl border border-purple-100">
                                        <span className="text-[11px] text-slate-500 block">الرصيد الدفتري بالنظام:</span>
                                        <span className="text-base font-black text-slate-800 block">
                                            {stockTakeProduct.current_stock} {stockTakeProduct.unit || 'قطعة'}
                                        </span>
                                        <span className="text-[10px] text-slate-400 font-bold">
                                            {stockTakeProduct.stock_display || `(${stockTakeProduct.boxes_stock || Math.floor(stockTakeProduct.current_stock / (stockTakeProduct.units_per_box || 1))} كرتونة + ${stockTakeProduct.pieces_stock || (stockTakeProduct.current_stock % (stockTakeProduct.units_per_box || 1))} قطعة)`}
                                        </span>
                                    </div>

                                    <div className="bg-white p-3 rounded-xl border border-purple-100">
                                        <span className="text-[11px] text-slate-700 font-bold block mb-1">الكمية الفعلية بالجرد:</span>
                                        <div className="flex items-center gap-1.5">
                                            <div className="flex-1 text-center">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    required
                                                    value={actualBoxes}
                                                    onChange={(e) => setActualBoxes(e.target.value)}
                                                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-sm font-black text-center text-purple-900"
                                                />
                                                <span className="text-[9px] text-slate-400 block">{stockTakeProduct.packaging_type || 'كرتونة'}</span>
                                            </div>
                                            <span className="font-bold text-slate-400 text-xs">+</span>
                                            <div className="flex-1 text-center">
                                                <input
                                                    type="number"
                                                    min="0"
                                                    required
                                                    value={actualPieces}
                                                    onChange={(e) => setActualPieces(e.target.value)}
                                                    className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2 py-1 text-sm font-black text-center text-purple-900"
                                                />
                                                <span className="text-[9px] text-slate-400 block">{stockTakeProduct.unit || 'قطعة'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Difference calculation */}
                                    {(() => {
                                        const upb = Math.max(1, stockTakeProduct.units_per_box || 1);
                                        const totalAct = (Number(actualBoxes || 0) * upb) + Number(actualPieces || 0);
                                        const diff = totalAct - stockTakeProduct.current_stock;
                                        const unitCost = stockTakeProduct.avg_cost || stockTakeProduct.cost_price || 0;
                                        const varianceVal = diff * unitCost;

                                        return (
                                            <>
                                                <div className="bg-white p-3 rounded-xl border border-purple-100">
                                                    <span className="text-[11px] text-slate-500 block">الفارق (الفعلي - الدفتري):</span>
                                                    <span className={`text-base font-black ${diff < 0 ? 'text-rose-600' : diff > 0 ? 'text-emerald-600' : 'text-slate-700'}`}>
                                                        {diff > 0 ? `+${diff}` : diff} {stockTakeProduct.unit || 'قطعة'}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 font-bold block">
                                                        إجمالي الفعلي: {totalAct} قطعة
                                                    </span>
                                                </div>

                                                <div className="bg-white p-3 rounded-xl border border-purple-100">
                                                    <span className="text-[11px] text-slate-500 block">قيمة الفارق المالي:</span>
                                                    <span className={`text-base font-black font-mono ${diff < 0 ? 'text-rose-600' : diff > 0 ? 'text-emerald-600' : 'text-slate-800'}`}>
                                                        {varianceVal > 0 ? `+${varianceVal.toFixed(2)}` : varianceVal.toFixed(2)} ج.م
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 block">
                                                        {diff < 0 ? 'عجز مخزني' : diff > 0 ? 'زيادة جردية' : 'مطابق تماماً'}
                                                    </span>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>

                                <div className="flex flex-wrap items-center gap-3 pt-2">
                                    <input
                                        type="text"
                                        value={adjustmentReason}
                                        onChange={(e) => setAdjustmentReason(e.target.value)}
                                        placeholder="سبب التسوية (مثال: عجز جرد، تالف غير مسجل، كسر...)"
                                        className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                    />
                                    <button
                                        type="submit"
                                        className="bg-purple-600 hover:bg-purple-700 text-white px-5 py-2 rounded-xl text-xs font-black shadow-md"
                                    >
                                        تأكيد وتسوية الرصيد
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>

                    {/* Previous Adjustments History */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                        <div className="p-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-700">
                            سجل تسويات الجرد الأخيرة
                        </div>
                        {/* Desktop Table */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-right text-xs">
                                <thead className="text-slate-500 font-bold border-b border-slate-200">
                                    <tr>
                                        <th className="p-3">التاريخ</th>
                                        <th className="p-3">الصنف</th>
                                        <th className="p-3">الرصيد الدفتري</th>
                                        <th className="p-3">الرصيد الفعلي</th>
                                        <th className="p-3">الفارق</th>
                                        <th className="p-3">قيمة الفارق</th>
                                        <th className="p-3">السبب</th>
                                        <th className="p-3">المسؤول</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {adjustments.map(a => (
                                        <tr key={a.id} className="hover:bg-slate-50">
                                            <td className="p-3 text-slate-500">{a.created_at?.slice(0, 10)}</td>
                                            <td className="p-3 font-bold text-slate-900">{a.product_name}</td>
                                            <td className="p-3 text-slate-700">{a.system_quantity}</td>
                                            <td className="p-3 text-purple-900 font-bold">{a.actual_quantity}</td>
                                            <td className="p-3">
                                                <span className={`font-black ${a.difference < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                                    {a.difference > 0 ? '+' : ''}{a.difference}
                                                </span>
                                            </td>
                                            <td className="p-3 font-black font-mono">{Number(a.total_variance_value).toFixed(2)} ج.م</td>
                                            <td className="p-3 text-slate-600">{a.reason}</td>
                                            <td className="p-3 text-slate-500">{a.user_name || 'مدير'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Cards */}
                        <div className="md:hidden divide-y divide-slate-100">
                            {adjustments.length === 0 ? (
                                <div className="p-8 text-center text-slate-400 font-bold text-sm">لا توجد تسويات مسجلة</div>
                            ) : adjustments.map(a => (
                                <div key={a.id} className="p-3.5">
                                    <div className="flex items-start justify-between gap-2 mb-2">
                                        <div>
                                            <div className="font-extrabold text-slate-900 text-sm">{a.product_name}</div>
                                            <div className="text-[11px] text-slate-400 mt-0.5">{a.created_at?.slice(0, 10)}</div>
                                        </div>
                                        <span className={`shrink-0 font-black text-sm px-2.5 py-1 rounded-lg ${a.difference < 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                                            {a.difference > 0 ? '+' : ''}{a.difference}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 mb-2">
                                        <div className="bg-slate-50 rounded-lg p-2 text-center">
                                            <div className="text-[10px] text-slate-500 font-bold">الدفتري</div>
                                            <div className="font-black text-slate-800 text-sm">{a.system_quantity}</div>
                                        </div>
                                        <div className="bg-purple-50 rounded-lg p-2 text-center">
                                            <div className="text-[10px] text-purple-600 font-bold">الفعلي</div>
                                            <div className="font-black text-purple-900 text-sm">{a.actual_quantity}</div>
                                        </div>
                                        <div className={`rounded-lg p-2 text-center ${a.difference < 0 ? 'bg-rose-50' : 'bg-emerald-50'}`}>
                                            <div className="text-[10px] text-slate-500 font-bold">قيمة الفارق</div>
                                            <div className={`font-black text-sm ${a.difference < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{Number(a.total_variance_value).toFixed(0)} ج.م</div>
                                        </div>
                                    </div>
                                    {a.reason && <div className="text-[11px] text-slate-500">السبب: {a.reason}</div>}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Tab 3: Stock Movements History (Responsive) */}
            {activeSubTab === 'movements' && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                    <div className="p-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-700">
                        السجل الدفتري التراكمي لكافة حركات المخزن
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-right text-xs">
                            <thead className="text-slate-500 font-bold border-b border-slate-200">
                                <tr>
                                    <th className="p-3">التاريخ</th>
                                    <th className="p-3">الصنف</th>
                                    <th className="p-3">نوع الحركة</th>
                                    <th className="p-3">الكمية</th>
                                    <th className="p-3">الرصيد السابق</th>
                                    <th className="p-3">الرصيد الجديد</th>
                                    <th className="p-3">التكلفة</th>
                                    <th className="p-3">البيان</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {movements.map(m => (
                                    <tr key={m.id} className="hover:bg-slate-50">
                                        <td className="p-3 text-slate-500 text-[11px]">{m.created_at?.slice(0, 16)}</td>
                                        <td className="p-3 font-bold text-slate-900">{m.product_name}</td>
                                        <td className="p-3">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                                m.movement_type === 'PURCHASE' ? 'bg-blue-100 text-blue-800' :
                                                m.movement_type === 'SALE' ? 'bg-emerald-100 text-emerald-800' :
                                                m.movement_type === 'WASTE' ? 'bg-rose-100 text-rose-800' :
                                                m.movement_type === 'ADJUSTMENT' ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-700'
                                            }`}>
                                                {m.movement_type}
                                            </span>
                                        </td>
                                        <td className="p-3">
                                            <span className={`font-black ${m.quantity > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                {m.quantity > 0 ? '+' : ''}{m.quantity} {m.unit}
                                            </span>
                                        </td>
                                        <td className="p-3 text-slate-600">{m.previous_stock}</td>
                                        <td className="p-3 font-bold text-slate-900">{m.new_stock}</td>
                                        <td className="p-3 font-mono">{Number(m.unit_cost || 0).toFixed(2)} ج.م</td>
                                        <td className="p-3 text-slate-600 text-[11px]">{m.notes}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards */}
                    <div className="md:hidden divide-y divide-slate-100">
                        {movements.length === 0 ? (
                            <div className="p-8 text-center text-slate-400 font-bold text-sm">لا توجد حركات مسجلة</div>
                        ) : movements.map(m => {
                            const typeLabel = {
                                'PURCHASE': { label: 'شراء', color: 'bg-blue-100 text-blue-800' },
                                'SALE': { label: 'مبيعات', color: 'bg-emerald-100 text-emerald-800' },
                                'WASTE': { label: 'هدر', color: 'bg-rose-100 text-rose-800' },
                                'ADJUSTMENT': { label: 'تسوية', color: 'bg-purple-100 text-purple-800' },
                                'CREDIT_SALE': { label: 'آجل', color: 'bg-indigo-100 text-indigo-800' },
                            }[m.movement_type] || { label: m.movement_type, color: 'bg-slate-100 text-slate-700' };

                            return (
                                <div key={m.id} className="p-3.5 hover:bg-slate-50/60">
                                    <div className="flex items-start justify-between gap-2 mb-2">
                                        <div className="flex-1 min-w-0">
                                            <div className="font-extrabold text-slate-900 text-sm truncate">{m.product_name}</div>
                                            <div className="text-[11px] text-slate-400 mt-0.5">{m.created_at?.slice(0, 16)}</div>
                                        </div>
                                        <div className="shrink-0 flex items-center gap-1.5">
                                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-md ${typeLabel.color}`}>
                                                {typeLabel.label}
                                            </span>
                                            <span className={`font-black text-sm ${m.quantity > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                                {m.quantity > 0 ? '+' : ''}{m.quantity}
                                            </span>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 mb-1.5">
                                        <div className="bg-slate-50 rounded-lg p-2 text-center">
                                            <div className="text-[10px] text-slate-400 font-bold">رصيد قبل</div>
                                            <div className="font-black text-slate-700 text-sm">{m.previous_stock}</div>
                                        </div>
                                        <div className="bg-slate-100 rounded-lg p-2 text-center">
                                            <div className="text-[10px] text-slate-400 font-bold">رصيد بعد</div>
                                            <div className="font-black text-slate-900 text-sm">{m.new_stock}</div>
                                        </div>
                                        <div className="bg-slate-50 rounded-lg p-2 text-center">
                                            <div className="text-[10px] text-slate-400 font-bold">تكلفة الوحدة</div>
                                            <div className="font-black text-slate-700 text-sm">{Number(m.unit_cost || 0).toFixed(2)}</div>
                                        </div>
                                    </div>
                                    {m.notes && <div className="text-[11px] text-slate-500 truncate">{m.notes}</div>}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Tab 4: Daily Reconciliation (المطابقة والتقفيل اليومي الشامل) */}
            {activeSubTab === 'reconciliation' && (
                <div className="space-y-4">
                    {/* Date Selector & Refresh */}
                    <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-700">تاريخ التقفيل والمطابقة:</span>
                            <input
                                type="date"
                                value={reconDate}
                                onChange={(e) => {
                                    setReconDate(e.target.value);
                                    loadReconciliation(e.target.value);
                                }}
                                className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-1.5 text-xs font-bold font-mono text-slate-800"
                            />
                            <button
                                onClick={() => loadReconciliation(reconDate)}
                                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 shadow-xs"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${reconLoading ? 'animate-spin' : ''}`} />
                                <span>تحديث الحسابات</span>
                            </button>
                        </div>
                        <span className="text-[11px] text-slate-500 font-medium">
                            يربط المخزون والمشتريات والمبيعات والتحصيلات والمصروفات والخزينة والأرباح لحظياً
                        </span>
                    </div>

                    {reconLoading ? (
                        <div className="bg-white p-12 text-center text-slate-400 font-bold rounded-2xl border border-slate-200">
                            جاري تجميع وحساب بيانات اليوم المحددة...
                        </div>
                    ) : reconData?.summary ? (
                        <>
                            {/* Summary Metrics Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {/* Sales Metric */}
                                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                                    <span className="text-[11px] font-bold text-slate-500 block">إجمالي المبيعات</span>
                                    <div className="text-lg font-black text-slate-900 font-mono mt-0.5">
                                        {Number(reconData.summary.sales.total).toFixed(2)} ج.م
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                                        <span>نقدي: {Number(reconData.summary.sales.cash).toFixed(0)}</span>
                                        <span>آجل: {Number(reconData.summary.sales.credit).toFixed(0)}</span>
                                    </div>
                                </div>

                                {/* Purchases Metric */}
                                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                                    <span className="text-[11px] font-bold text-slate-500 block">إجمالي المشتريات والتوريد</span>
                                    <div className="text-lg font-black text-blue-700 font-mono mt-0.5">
                                        {Number(reconData.summary.purchases.total).toFixed(2)} ج.م
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                                        <span>مسدد: {Number(reconData.summary.purchases.paid).toFixed(0)}</span>
                                        <span>آجل: {Number(reconData.summary.purchases.credit).toFixed(0)}</span>
                                    </div>
                                </div>

                                {/* Net Cash Flow */}
                                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                                    <span className="text-[11px] font-bold text-slate-500 block">صافي حركة النقدية (الخزينة)</span>
                                    <div className={`text-lg font-black font-mono mt-0.5 ${
                                        reconData.summary.cashFlow.netCashChange >= 0 ? 'text-emerald-600' : 'text-rose-600'
                                    }`}>
                                        {reconData.summary.cashFlow.netCashChange > 0 ? '+' : ''}
                                        {Number(reconData.summary.cashFlow.netCashChange).toFixed(2)} ج.م
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                                        <span>وارد: {Number(reconData.summary.cashFlow.totalIn).toFixed(0)}</span>
                                        <span>منصرف: {Number(reconData.summary.cashFlow.totalOut).toFixed(0)}</span>
                                    </div>
                                </div>

                                {/* Net Profit */}
                                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
                                    <span className="text-[11px] font-bold text-slate-500 block">صافي الأرباح التشغيلية</span>
                                    <div className={`text-lg font-black font-mono mt-0.5 ${
                                        reconData.summary.profitability.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                                    }`}>
                                        {Number(reconData.summary.profitability.netProfit).toFixed(2)} ج.م
                                    </div>
                                    <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                                        <span>مجمل: {Number(reconData.summary.profitability.grossProfit).toFixed(0)}</span>
                                        <span>مصاريف: {Number(reconData.summary.profitability.operatingExpenses).toFixed(0)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Product Inventory Movements & Daily Reconciliation Table */}
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                                <div className="p-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                                    <div>
                                        <h4 className="font-black text-slate-900 text-xs">حركة الأصناف والمخزون خلال اليوم ({reconDate})</h4>
                                        <p className="text-[10px] text-slate-500">حساب الوارد والمنصرف والتسويات لكل صنف بالكراتين والقطع الفردية</p>
                                    </div>
                                    <span className="text-xs font-bold text-slate-600">
                                        {reconData.productMovements?.length || 0} صنف تحرك اليوم
                                    </span>
                                </div>

                                {/* Desktop Table */}
                                <div className="hidden md:block overflow-x-auto">
                                    <table className="w-full text-right text-xs">
                                        <thead className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold">
                                            <tr>
                                                <th className="p-3">الصنف</th>
                                                <th className="p-3">حجم العبوة</th>
                                                <th className="p-3 text-center text-blue-700">وارد مشتريات</th>
                                                <th className="p-3 text-center text-emerald-700">مبيعات</th>
                                                <th className="p-3 text-center text-amber-700">مرتجعات</th>
                                                <th className="p-3 text-center text-rose-700">هدر / تالف</th>
                                                <th className="p-3 text-center text-purple-700">تسويات جرد</th>
                                                <th className="p-3 text-center">صافي التغير</th>
                                                <th className="p-3">الرصيد الحالي</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {!reconData.productMovements || reconData.productMovements.length === 0 ? (
                                                <tr>
                                                    <td colSpan="9" className="p-8 text-center text-slate-400 font-bold">
                                                        لا توجد حركات مخزون مسجلة في هذا التاريخ
                                                    </td>
                                                </tr>
                                            ) : (
                                                reconData.productMovements.map(item => (
                                                    <tr key={item.product_id} className="hover:bg-slate-50/80">
                                                        <td className="p-3">
                                                            <div className="font-extrabold text-slate-900">{item.product_name}</div>
                                                            <span className="text-[10px] font-mono text-slate-400">{item.barcode}</span>
                                                        </td>
                                                        <td className="p-3 text-slate-600 font-medium">
                                                            1 {item.packaging_type || 'كرتونة'} = {item.units_per_box || 1} {item.unit || 'قطعة'}
                                                        </td>
                                                        <td className="p-3 text-center font-bold text-blue-700">
                                                            {item.purchased_qty > 0 ? `+${item.purchased_qty}` : '-'}
                                                        </td>
                                                        <td className="p-3 text-center font-bold text-emerald-700">
                                                            {item.sold_qty > 0 ? `-${item.sold_qty}` : '-'}
                                                        </td>
                                                        <td className="p-3 text-center font-bold text-amber-700">
                                                            {item.returned_in_qty > 0 ? `+${item.returned_in_qty}` : '-'}
                                                        </td>
                                                        <td className="p-3 text-center font-bold text-rose-700">
                                                            {item.waste_qty > 0 ? `-${item.waste_qty}` : '-'}
                                                        </td>
                                                        <td className="p-3 text-center font-bold text-purple-700">
                                                            {item.adjustment_qty !== 0 ? (item.adjustment_qty > 0 ? `+${item.adjustment_qty}` : item.adjustment_qty) : '-'}
                                                        </td>
                                                        <td className="p-3 text-center font-black">
                                                            <span className={`px-2 py-0.5 rounded text-xs ${
                                                                item.net_change_units > 0 ? 'bg-emerald-100 text-emerald-800' :
                                                                item.net_change_units < 0 ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                                                            }`}>
                                                                {item.net_change_units > 0 ? `+${item.net_change_units}` : item.net_change_units} {item.unit || 'قطعة'}
                                                            </span>
                                                        </td>
                                                        <td className="p-3 font-extrabold text-slate-900">
                                                            {item.stock_display}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Mobile Cards */}
                                <div className="md:hidden divide-y divide-slate-100">
                                    {!reconData.productMovements || reconData.productMovements.length === 0 ? (
                                        <div className="p-8 text-center text-slate-400 font-bold text-sm">لا توجد حركات مخزون في هذا التاريخ</div>
                                    ) : reconData.productMovements.map(item => (
                                        <div key={item.product_id} className="p-3.5 hover:bg-slate-50/60">
                                            {/* Product Name & Barcode */}
                                            <div className="flex items-start justify-between gap-2 mb-2.5">
                                                <div className="flex-1 min-w-0">
                                                    <div className="font-extrabold text-slate-900 text-sm">{item.product_name}</div>
                                                    <div className="text-[11px] font-mono text-slate-400 mt-0.5">{item.barcode}</div>
                                                </div>
                                                <div className="shrink-0 text-right">
                                                    <span className={`inline-block font-black text-sm px-2.5 py-1 rounded-lg ${
                                                        item.net_change_units > 0 ? 'bg-emerald-100 text-emerald-800' :
                                                        item.net_change_units < 0 ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                                                    }`}>
                                                        {item.net_change_units > 0 ? `+${item.net_change_units}` : item.net_change_units}
                                                    </span>
                                                    <div className="text-[10px] text-slate-400 mt-0.5 text-center">صافي التغير</div>
                                                </div>
                                            </div>

                                            {/* Movements Grid */}
                                            <div className="grid grid-cols-4 gap-1.5 mb-2.5">
                                                <div className="bg-blue-50 rounded-lg p-2 text-center">
                                                    <div className="text-[10px] text-blue-600 font-bold">شراء</div>
                                                    <div className="font-black text-blue-800 text-sm">{item.purchased_qty > 0 ? `+${item.purchased_qty}` : '-'}</div>
                                                </div>
                                                <div className="bg-emerald-50 rounded-lg p-2 text-center">
                                                    <div className="text-[10px] text-emerald-600 font-bold">مبيع</div>
                                                    <div className="font-black text-emerald-800 text-sm">{item.sold_qty > 0 ? `-${item.sold_qty}` : '-'}</div>
                                                </div>
                                                <div className="bg-amber-50 rounded-lg p-2 text-center">
                                                    <div className="text-[10px] text-amber-600 font-bold">مرتجع</div>
                                                    <div className="font-black text-amber-800 text-sm">{item.returned_in_qty > 0 ? `+${item.returned_in_qty}` : '-'}</div>
                                                </div>
                                                <div className="bg-rose-50 rounded-lg p-2 text-center">
                                                    <div className="text-[10px] text-rose-600 font-bold">هدر</div>
                                                    <div className="font-black text-rose-800 text-sm">{item.waste_qty > 0 ? `-${item.waste_qty}` : '-'}</div>
                                                </div>
                                            </div>

                                            {/* Stock Display */}
                                            <div className="flex items-center justify-between">
                                                <div className="text-[11px] text-slate-500">
                                                    العبوة: 1 {item.packaging_type || 'كرتونة'} = {item.units_per_box || 1} {item.unit || 'قطعة'}
                                                </div>
                                                <div className="font-extrabold text-slate-900 text-sm">{item.stock_display}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    ) : null}
                </div>
            )}

            {/* Camera Barcode Scanner Modal */}
            <BarcodeScannerModal
                isOpen={isScannerOpen}
                onClose={() => setIsScannerOpen(false)}
                onScanSuccess={handleStockTakeBarcode}
            />
        </div>
    );
}
