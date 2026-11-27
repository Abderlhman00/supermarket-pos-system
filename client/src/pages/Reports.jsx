import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { BarChart3, TrendingUp, Calendar, Printer, DollarSign, ArrowUpRight, ArrowDownLeft } from 'lucide-react';

export default function Reports() {
    const [pnl, setPnl] = useState(null);
    const [salesByProduct, setSalesByProduct] = useState([]);
    const [salesByCategory, setSalesByCategory] = useState([]);
    const [loading, setLoading] = useState(true);

    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    useEffect(() => {
        loadReports();
    }, []);

    const loadReports = async () => {
        setLoading(true);
        try {
            const params = {};
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;

            const [pnlRes, prodRes, catRes] = await Promise.all([
                api.getProfitAndLoss(params),
                api.getSalesByProduct(params),
                api.getSalesByCategory(params)
            ]);

            if (pnlRes.success) setPnl(pnlRes.incomeStatement);
            if (prodRes.success) setSalesByProduct(prodRes.products);
            if (catRes.success) setSalesByCategory(catRes.categories);
        } catch (err) {
            console.error('Reports load error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleFilterSubmit = (e) => {
        e.preventDefault();
        loadReports();
    };

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 no-print">
                <div className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-indigo-600" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">التقارير المالية والأرباح الحقيقية (P&L)</h2>
                        <p className="text-[11px] text-slate-500 font-medium">حساب دقيق لصافي الأرباح، تكلفة المبيعات (COGS)، وهامش الربحية</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => window.print()}
                        className="flex items-center gap-1.5 bg-slate-900 hover:bg-black text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs"
                    >
                        <Printer className="w-4 h-4" />
                        <span>طباعة التقرير</span>
                    </button>
                </div>
            </div>

            {/* Date Filters Bar */}
            <form onSubmit={handleFilterSubmit} className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center gap-3 text-xs no-print">
                <span className="font-bold text-slate-700">الفترة الزمنية:</span>
                <div className="flex items-center gap-2">
                    <span>من:</span>
                    <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1 text-xs"
                    />
                </div>
                <div className="flex items-center gap-2">
                    <span>إلى:</span>
                    <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-1 text-xs"
                    />
                </div>
                <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-1.5 rounded-xl font-bold"
                >
                    تطبيق الفلترة
                </button>
                <button
                    type="button"
                    onClick={() => { setStartDate(''); setEndDate(''); setTimeout(loadReports, 50); }}
                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded-xl font-semibold"
                >
                    إلغاء الفلترة (الكل)
                </button>
            </form>

            {/* Income Statement (P&L) Presentation */}
            {pnl && (
                <div className="printable-area bg-white p-6 rounded-3xl border border-slate-200 shadow-2xs space-y-4">
                    <div className="border-b pb-3 flex justify-between items-center">
                        <div>
                            <h3 className="text-lg font-black text-slate-900">قائمة الدخل والأرباح الحقيقية (Income Statement)</h3>
                            <p className="text-xs text-slate-500">معالجة محاسبية متكاملة لسوبر ماركت إلي أحمد</p>
                        </div>
                        <div className="text-left font-mono text-xs text-slate-500">
                            {startDate || endDate ? `${startDate || 'البداية'} إلى ${endDate || 'الآن'}` : 'كافة العمليات التراكمية'}
                        </div>
                    </div>

                    <div className="divide-y divide-slate-100 text-xs font-semibold">
                        {/* 1. Gross Sales */}
                        <div className="py-2.5 flex justify-between items-center text-slate-800">
                            <span>إجمالي المبيعات (Gross Sales):</span>
                            <span className="font-bold font-mono">{Number(pnl.grossSales).toFixed(2)} ج.م</span>
                        </div>

                        {/* Less: Discounts */}
                        <div className="py-2.5 flex justify-between items-center text-rose-700 pl-4">
                            <span>- يخصم: الخصومات الممنوحة للعملاء:</span>
                            <span className="font-mono">({Number(pnl.discounts).toFixed(2)}) ج.م</span>
                        </div>

                        {/* Less: Customer Returns */}
                        <div className="py-2.5 flex justify-between items-center text-rose-700 pl-4">
                            <span>- يخصم: مرتجعات المبيعات من العملاء:</span>
                            <span className="font-mono">({Number(pnl.customerReturns).toFixed(2)}) ج.م</span>
                        </div>

                        {/* Net Sales */}
                        <div className="py-3 flex justify-between items-center text-slate-900 font-black text-sm bg-slate-50 px-3 rounded-xl">
                            <span>صافي إيراد المبيعات (Net Sales):</span>
                            <span className="font-mono text-emerald-800">{Number(pnl.netSales).toFixed(2)} ج.م</span>
                        </div>

                        {/* Less: COGS */}
                        <div className="py-2.5 flex justify-between items-center text-rose-700 pl-4">
                            <span>- يخصم: تكلفة البضاعة المباعة (COGS بالمتوسط المرجح):</span>
                            <span className="font-mono font-bold">({Number(pnl.cogs).toFixed(2)}) ج.م</span>
                        </div>

                        {/* Gross Profit */}
                        <div className="py-3 flex justify-between items-center text-indigo-900 font-black text-sm bg-indigo-50/50 px-3 rounded-xl">
                            <span>مجمل الربح (Gross Profit):</span>
                            <span className="font-mono">{Number(pnl.grossProfit).toFixed(2)} ج.م ({pnl.grossMarginPercent}%)</span>
                        </div>

                        {/* Operating Expenses */}
                        <div className="py-2.5 flex justify-between items-center text-rose-700 pl-4">
                            <span>- يخصم: المصروفات التشغيلية (إيجار، كهرباء، مرتبات، صيانة):</span>
                            <span className="font-mono">({Number(pnl.operatingExpenses).toFixed(2)}) ج.م</span>
                        </div>

                        {/* Waste / Damage Loss */}
                        <div className="py-2.5 flex justify-between items-center text-rose-700 pl-4">
                            <span>- يخصم: خسائر الهدر والتالف ومنتهي الصلاحية:</span>
                            <span className="font-mono">({Number(pnl.wasteLoss).toFixed(2)}) ج.م</span>
                        </div>

                        {/* Net Profit */}
                        <div className="py-4 flex justify-between items-center font-black text-base bg-emerald-50 text-emerald-950 px-4 rounded-2xl border border-emerald-200">
                            <span>صافي الربح الحقيقي النهائي (Net Profit):</span>
                            <span className="font-mono text-emerald-800 text-lg">
                                {Number(pnl.netProfit).toFixed(2)} ج.م ({pnl.netMarginPercent}%)
                            </span>
                        </div>
                    </div>
                </div>
            )}

            {/* Sales by Product Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="p-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-700">
                    أداء المبيعات حسب الصنف (الأعلى إيرادًا)
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="text-slate-500 font-bold border-b">
                            <tr>
                                <th className="p-3">اسم المنتج</th>
                                <th className="p-3">التصنيف</th>
                                <th className="p-3">الكمية المباعة</th>
                                <th className="p-3">إجمالي الإيراد</th>
                                <th className="p-3">تكلفة البضاعة</th>
                                <th className="p-3">الربح المحقق</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {salesByProduct.map(p => (
                                <tr key={p.product_id} className="hover:bg-slate-50">
                                    <td className="p-3 font-extrabold text-slate-900">{p.product_name}</td>
                                    <td className="p-3 text-slate-500">{p.category_name || '-'}</td>
                                    <td className="p-3 font-bold text-slate-800">{p.total_qty_sold}</td>
                                    <td className="p-3 font-black text-slate-900 font-mono">{Number(p.total_revenue).toFixed(2)} ج.م</td>
                                    <td className="p-3 text-slate-600 font-mono">{Number(p.total_cost).toFixed(2)} ج.م</td>
                                    <td className="p-3 font-black text-emerald-700 font-mono">{Number(p.profit).toFixed(2)} ج.م</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
