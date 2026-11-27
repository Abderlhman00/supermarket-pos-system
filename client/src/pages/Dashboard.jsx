import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import {
    DollarSign, TrendingUp, ShoppingBag, AlertTriangle, Calendar,
    AlertCircle, Users, Truck, Trash2, Wallet, ArrowUpRight,
    ArrowDownLeft, Clock, ShieldAlert, Plus, CheckCircle, Receipt,
    RotateCcw, Sparkles, ChevronRight, Activity, Percent, ArrowRight,
    TrendingDown, ShoppingCart, Layers, ArrowUp, Download
} from 'lucide-react';

export default function Dashboard({ setActiveTab }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [timePeriod, setTimePeriod] = useState('today'); // 'today' | 'week' | 'month' | 'year'

    const fetchDashboard = async () => {
        try {
            setLoading(true);
            const res = await api.getDashboard();
            if (res.success) {
                setData(res);
            }
        } catch (err) {
            setError(err.message || 'فشل تحميل بيانات لوحة التحكم');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboard();
    }, []);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[450px] text-slate-500 gap-3">
                <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="font-bold text-sm">جاري تحميل المؤشرات الحية للسوبر ماركت...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="p-6 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl text-rose-700 dark:text-rose-300 font-bold text-sm">
                {error}
            </div>
        );
    }

    const { cards, charts, alerts } = data;

    // Period specific values for the Hero Highlights
    const periodStats = {
        today: {
            label: 'اليوم',
            sales: Number(cards.todaySales || 0),
            orders: cards.todayOrders || 0,
            profit: Number(cards.todayProfit || 0),
            compareText: cards.yesterdaySales > 0 ? `مقارنة بأمس (${Number(cards.yesterdaySales).toFixed(0)} ج.م)` : 'بداية التداول اليومي',
            growth: cards.todayGrowthPct ?? 0
        },
        week: {
            label: 'هذا الأسبوع',
            sales: Number(cards.weekSales || 0),
            orders: cards.weekOrders || 0,
            profit: Number(cards.weekProfit || 0),
            compareText: 'خلال آخر 7 أيام تداول',
            growth: null
        },
        month: {
            label: 'هذا الشهر',
            sales: Number(cards.monthSales || 0),
            orders: cards.monthOrders || 0,
            profit: Number(cards.monthNetProfit || 0),
            compareText: `مجمل ربح: ${Number(cards.monthGrossProfit || 0).toFixed(0)} ج.م`,
            growth: null
        },
        year: {
            label: 'هذه السنة',
            sales: Number(cards.yearSales || 0),
            orders: cards.yearOrders || 0,
            profit: Number(cards.yearNetProfit || 0),
            compareText: `إجمالي فواتير السنة`,
            growth: null
        }
    };

    const currentPeriod = periodStats[timePeriod];
    const avgBasketSize = currentPeriod.orders > 0 ? (currentPeriod.sales / currentPeriod.orders).toFixed(1) : '0';
    const netProfitMargin = Number(cards.monthSales) > 0 ? ((Number(cards.monthNetProfit) / Number(cards.monthSales)) * 100).toFixed(1) : '0';

    return (
        <div className="space-y-6 pb-12 font-cairo">
            
            {/* Top Navigation & Live Header */}
            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                            مؤشرات حية ومباشرة
                        </span>
                        <span className="text-xs text-slate-400">
                            {new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
                        لوحة التحكم والقيادة التنفيذية
                    </h1>
                </div>

                {/* Period Filter Tabs */}
                <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl self-start md:self-auto border border-slate-200/80 dark:border-slate-700/80">
                    <button
                        onClick={() => setTimePeriod('today')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                            timePeriod === 'today'
                                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                    >
                        اليوم ⚡
                    </button>
                    <button
                        onClick={() => setTimePeriod('week')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                            timePeriod === 'week'
                                ? 'bg-white dark:bg-slate-900 text-teal-700 dark:text-teal-400 shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                    >
                        هذا الأسبوع
                    </button>
                    <button
                        onClick={() => setTimePeriod('month')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                            timePeriod === 'month'
                                ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                    >
                        هذا الشهر
                    </button>
                    <button
                        onClick={() => setTimePeriod('year')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all ${
                            timePeriod === 'year'
                                ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-400 shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                    >
                        هذه السنة
                    </button>
                </div>
            </div>

            {/* Quick Actions Shortcuts Bar */}
            <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-2.5 transition-colors">
                <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>إجراءات فورية:</span>
                </span>
                <div className="flex flex-wrap gap-2 flex-1 justify-end">
                    <button
                        onClick={() => setActiveTab('pos')}
                        className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-black shadow-xs transition-colors"
                    >
                        <ShoppingCart className="w-4 h-4 shrink-0" />
                        <span>فاتورة كاشير (POS)</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('customers')}
                        className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 rounded-xl text-xs font-black shadow-xs transition-colors"
                    >
                        <Users className="w-4 h-4 shrink-0" />
                        <span>نوتة الآجل والشكك</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('purchases')}
                        className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-xl text-xs font-black shadow-xs transition-colors"
                    >
                        <Truck className="w-4 h-4 shrink-0" />
                        <span>فاتورة توريد</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('products')}
                        className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                    >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>إضافة صنف</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('inventory')}
                        className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                    >
                        <CheckCircle className="w-4 h-4 shrink-0" />
                        <span>جلسة جرد</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('expenses')}
                        className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                    >
                        <DollarSign className="w-4 h-4 shrink-0" />
                        <span>تسجيل مصروف</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => api.triggerBackupDownload()}
                        className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white px-3 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                        title="تحميل نسخة احتياطية آمنة وفورية من قاعدة البيانات إلى جهازك"
                    >
                        <Download className="w-4 h-4 shrink-0" />
                        <span>نسخ احتياطي 💾</span>
                    </button>
                </div>
            </div>

            {/* SECTION 1: حركة المبيعات والكاش (Revenue & Cash Stream) */}
            <div>
                <div className="flex items-center justify-between mb-3 px-1">
                    <h3 className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                        <span>1. حركة المبيعات والسيولة النقدية ({currentPeriod.label})</span>
                    </h3>
                    <span className="text-[11px] text-slate-400 font-bold">{currentPeriod.compareText}</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {/* Active Period Sales */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-emerald-200 dark:border-emerald-800/80 shadow-2xs bg-emerald-50/20 relative overflow-hidden flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-emerald-800 dark:text-emerald-300">مبيعات {currentPeriod.label}</span>
                            <div className="p-2 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 rounded-2xl">
                                <DollarSign className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                                {currentPeriod.sales.toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                    {currentPeriod.orders} فواتير مباعة
                                </span>
                                {timePeriod === 'today' && currentPeriod.growth !== null && (
                                    <span className={`inline-flex items-center text-[10px] font-black px-1.5 py-0.5 rounded-lg ${
                                        currentPeriod.growth >= 0 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                    }`}>
                                        {currentPeriod.growth >= 0 ? '+' : ''}{currentPeriod.growth}% عن أمس
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Cash Vault Available Balance */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-teal-200 dark:border-teal-800/80 shadow-2xs bg-teal-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-teal-800 dark:text-teal-300">نقدية الخزينة (الدرج)</span>
                            <div className="p-2 bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-400 rounded-2xl">
                                <Wallet className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-teal-900 dark:text-teal-200 font-mono">
                                {Number(cards.cashVaultBalance || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-teal-700 dark:text-teal-400 font-bold block mt-1">
                                سيولة نقدية جاهزة ومتاحة
                            </span>
                        </div>
                    </div>

                    {/* Average Basket Size (متوسط الفاتورة) */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-slate-600 dark:text-slate-400">متوسط قيمة الفاتورة</span>
                            <div className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-2xl">
                                <Activity className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                                {avgBasketSize} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium block mt-1">
                                متوسط مشتروات الزبون الواحد
                            </span>
                        </div>
                    </div>

                    {/* Week or Month Sales Total */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-slate-600 dark:text-slate-400">مبيعات الشهر الحالية</span>
                            <div className="p-2 bg-blue-50 dark:bg-blue-950/80 text-blue-700 dark:text-blue-400 rounded-2xl">
                                <TrendingUp className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-blue-900 dark:text-blue-300 font-mono">
                                {Number(cards.monthSales || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-blue-600 dark:text-blue-400 font-bold block mt-1">
                                {cards.monthOrders || 0} فاتورة هذا الشهر
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION 2: الأرباح وهوامش الدخل (Profitability & Margins) */}
            <div>
                <div className="flex items-center justify-between mb-3 px-1">
                    <h3 className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
                        <span>2. الأرباح وهوامش الدخل (أداء الشهر الحالي)</span>
                    </h3>
                    <span className="text-[11px] text-slate-400 font-bold">المبيعات ناقص التكلفة والمصروفات</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {/* Gross Profit */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-indigo-200 dark:border-indigo-800/80 shadow-2xs bg-indigo-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-indigo-800 dark:text-indigo-300">مجمل ربح البضاعة</span>
                            <div className="p-2 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 rounded-2xl">
                                <ArrowUpRight className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-indigo-950 dark:text-indigo-200 font-mono">
                                {Number(cards.monthGrossProfit || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold block mt-1">
                                سعر البيع ناقص سعر الشراء
                            </span>
                        </div>
                    </div>

                    {/* Net Real Profit */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-emerald-200 dark:border-emerald-800/80 shadow-2xs bg-emerald-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-emerald-800 dark:text-emerald-300">صافي الربح الفعلي 🏆</span>
                            <div className="p-2 bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 rounded-2xl">
                                <TrendingUp className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-emerald-950 dark:text-emerald-200 font-mono">
                                {Number(cards.monthNetProfit || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold block mt-1">
                                بعد خصم المصاريف ({Number(cards.monthExpenses || 0).toFixed(0)}) والهدر
                            </span>
                        </div>
                    </div>

                    {/* Net Margin Percent */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-slate-600 dark:text-slate-400">نسبة هامش الربح</span>
                            <div className="p-2 bg-purple-50 dark:bg-purple-950/80 text-purple-700 dark:text-purple-400 rounded-2xl">
                                <Percent className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-purple-900 dark:text-purple-300 font-mono">
                                %{netProfitMargin}
                            </div>
                            <span className="text-[11px] text-purple-600 dark:text-purple-400 font-bold block mt-1">
                                نسبة العائد من إجمالي المبيعات
                            </span>
                        </div>
                    </div>

                    {/* Total Operating Expenses */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-slate-600 dark:text-slate-400">مصروفات الشهر التشغيلية</span>
                            <div className="p-2 bg-amber-50 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400 rounded-2xl">
                                <Trash2 className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-amber-800 dark:text-amber-300 font-mono">
                                {Number(cards.monthExpenses || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-amber-600 dark:text-amber-400 font-bold block mt-1">
                                كهرباء، إيجار، عمالة، بوفيه
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION 3: المخزون ورأس المال التجاري (Inventory & Capital) */}
            <div>
                <div className="flex items-center justify-between mb-3 px-1">
                    <h3 className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-500"></span>
                        <span>3. تقييم المخزون ورأس المال التجاري الفعلي</span>
                    </h3>
                    <span className="text-[11px] text-slate-400 font-bold">بضاعة على الرفوف + أموال في السوق</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {/* Stock Value at Cost */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-blue-200 dark:border-blue-800/80 shadow-2xs bg-blue-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-blue-800 dark:text-blue-300">بضاعة المخزن (بالتكلفة)</span>
                            <div className="p-2 bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400 rounded-2xl">
                                <ShoppingBag className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-blue-900 dark:text-blue-200 font-mono">
                                {Number(cards.stockCostValue || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-blue-600 dark:text-blue-400 font-bold block mt-1">
                                سعر التجزئة: {Number(cards.stockRetailValue || 0).toFixed(0)} ج.م
                            </span>
                        </div>
                    </div>

                    {/* True Total Capital (Cost + Debt) */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-indigo-200 dark:border-indigo-800/80 shadow-2xs bg-indigo-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-indigo-800 dark:text-indigo-300">رأس المال الفعلي (بضاعة + آجل)</span>
                            <div className="p-2 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 rounded-2xl">
                                <Layers className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-indigo-950 dark:text-indigo-200 font-mono">
                                {Number(cards.totalCapital || ((Number(cards.stockCostValue) || 0) + (Number(cards.customerReceivables) || 0))).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold block mt-1">
                                رأس مال المحل كاملاً في البضاعة والسوق
                            </span>
                        </div>
                    </div>

                    {/* Low Stock Alerts */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-amber-200 dark:border-amber-800/80 shadow-2xs bg-amber-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-amber-800 dark:text-amber-300">نواقص حد الطلب</span>
                            <div className="p-2 bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 rounded-2xl">
                                <AlertTriangle className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-amber-800 dark:text-amber-200 font-mono">
                                {cards.lowStockCount} <span className="text-xs font-normal">صنف</span>
                            </div>
                            <button
                                onClick={() => setActiveTab('inventory')}
                                className="text-[11px] text-amber-700 dark:text-amber-400 font-bold hover:underline block mt-1 text-right"
                            >
                                تحتاج إعادة شراء وتوريد ←
                            </button>
                        </div>
                    </div>

                    {/* Near Expiry Alerts */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-rose-200 dark:border-rose-800/80 shadow-2xs bg-rose-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-rose-800 dark:text-rose-300">تنبيهات الصلاحية (30 يوم)</span>
                            <div className="p-2 bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 rounded-2xl">
                                <Clock className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-rose-800 dark:text-rose-200 font-mono">
                                {cards.nearExpiryCount} <span className="text-xs font-normal">صنف</span>
                            </div>
                            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-bold block mt-1">
                                تنتهي قريباً (يُنصح بعمل عروض)
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION 4: الحسابات الآجلة والديون (Market Debt & Payables) */}
            <div>
                <div className="flex items-center justify-between mb-3 px-1">
                    <h3 className="text-xs font-black text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-orange-500"></span>
                        <span>4. الحسابات الآجلة (ديون العملاء ومستحقات الموردين)</span>
                    </h3>
                    <span className="text-[11px] text-slate-400 font-bold">متابعة دفتر الشكك ومسحوبات الزبائن</span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
                    {/* Customer Receivables Total */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-orange-200 dark:border-orange-800/80 shadow-2xs bg-orange-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-orange-800 dark:text-orange-300">إجمالي ديون العملاء (الآجل)</span>
                            <div className="p-2 bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-400 rounded-2xl">
                                <Users className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-orange-950 dark:text-orange-200 font-mono">
                                {Number(cards.customerReceivables || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <button
                                onClick={() => setActiveTab('customers')}
                                className="text-[11px] text-orange-700 dark:text-orange-400 font-bold hover:underline block mt-1 text-right"
                            >
                                فتح سجل الشكك والعملاء ←
                            </button>
                        </div>
                    </div>

                    {/* Overdue Debt */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-rose-200 dark:border-rose-800/80 shadow-2xs bg-rose-50/20 flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-rose-800 dark:text-rose-300">مبالغ متأخرة السداد</span>
                            <div className="p-2 bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-400 rounded-2xl">
                                <AlertCircle className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-rose-900 dark:text-rose-200 font-mono">
                                {Number(cards.overdueAmount || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <button
                                onClick={() => setActiveTab('overdue')}
                                className="text-[11px] text-rose-700 dark:text-rose-400 font-bold hover:underline block mt-1 text-right"
                            >
                                {cards.overdueCount || 0} فواتير متأخرة (عرض الأعمار) ←
                            </button>
                        </div>
                    </div>

                    {/* Due Today / 7 Days */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-slate-600 dark:text-slate-400">مستحق التحصيل قريباً</span>
                            <div className="p-2 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 rounded-2xl">
                                <Clock className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                                {Number(cards.dueTodayAmount || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold block mt-1">
                                خلال 7 أيام: {Number(cards.due7DaysAmount || 0).toFixed(0)} ج.م
                            </span>
                        </div>
                    </div>

                    {/* Supplier Payables */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-black text-slate-600 dark:text-slate-400">مستحقات الموردين (علينا)</span>
                            <div className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-2xl">
                                <Truck className="w-4 h-4" />
                            </div>
                        </div>
                        <div>
                            <div className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                                {Number(cards.supplierPayables || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                            </div>
                            <button
                                onClick={() => setActiveTab('suppliers')}
                                className="text-[11px] text-slate-500 dark:text-slate-400 font-bold hover:underline block mt-1 text-right"
                            >
                                فواتير الشركات والموزعين ←
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION 5: التنبيهات العاجلة وسجل التدخل السريع */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Alert 1: Overdue Customers */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-rose-200 dark:border-rose-900/60 p-4 shadow-2xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between pb-3 border-b border-rose-100 dark:border-rose-900/40">
                            <div className="flex items-center gap-2 text-rose-700 dark:text-rose-400 font-black text-xs">
                                <AlertCircle className="w-4 h-4 shrink-0" />
                                <span>عملاء متأخرون عن موعد السداد</span>
                            </div>
                            <button
                                onClick={() => setActiveTab('overdue')}
                                className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline"
                            >
                                عرض الكل ({alerts.overdueCustomers.length})
                            </button>
                        </div>
                        <div className="pt-3 space-y-2">
                            {alerts.overdueCustomers.length === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center font-bold">لا يوجد عملاء متأخرون حالياً 👍</p>
                            ) : (
                                alerts.overdueCustomers.slice(0, 4).map(c => (
                                    <div key={c.id} className="flex items-center justify-between p-2 rounded-2xl bg-rose-50/60 dark:bg-rose-950/40 text-xs">
                                        <div>
                                            <div className="font-extrabold text-slate-900 dark:text-white">{c.name}</div>
                                            <div className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">تأخير: {c.max_days_overdue} يوم {c.phone ? `(${c.phone})` : ''}</div>
                                        </div>
                                        <div className="text-left font-black text-rose-700 dark:text-rose-400 font-mono">
                                            {Number(c.current_balance).toFixed(2)} ج.م
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* Alert 2: Low Stock Products */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-amber-200 dark:border-amber-900/60 p-4 shadow-2xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between pb-3 border-b border-amber-100 dark:border-amber-900/40">
                            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-black text-xs">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>نواقص قاربت على النفاد</span>
                            </div>
                            <button
                                onClick={() => setActiveTab('inventory')}
                                className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline"
                            >
                                المخزن ({alerts.lowStock.length})
                            </button>
                        </div>
                        <div className="pt-3 space-y-2">
                            {alerts.lowStock.length === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center font-bold">المخزون متوفر ولا توجد نواقص 👍</p>
                            ) : (
                                alerts.lowStock.slice(0, 4).map(p => (
                                    <div key={p.id} className="flex items-center justify-between p-2 rounded-2xl bg-amber-50/60 dark:bg-amber-950/40 text-xs">
                                        <div>
                                            <div className="font-extrabold text-slate-900 dark:text-white">{p.name}</div>
                                            <div className="text-[10px] text-slate-500 dark:text-slate-400">حد الطلب: {p.min_stock} {p.unit}</div>
                                        </div>
                                        <div className="text-left font-black text-amber-700 dark:text-amber-400 font-mono">
                                            المتبقي: {p.current_stock}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>

                {/* Alert 3: Near Expiry Items */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-purple-200 dark:border-purple-900/60 p-4 shadow-2xs flex flex-col justify-between">
                    <div>
                        <div className="flex items-center justify-between pb-3 border-b border-purple-100 dark:border-purple-900/40">
                            <div className="flex items-center gap-2 text-purple-700 dark:text-purple-400 font-black text-xs">
                                <Calendar className="w-4 h-4 shrink-0" />
                                <span>صلاحيات قريبة (خلال شهر)</span>
                            </div>
                            <button
                                onClick={() => setActiveTab('inventory')}
                                className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline"
                            >
                                فحص ({alerts.nearExpiry.length})
                            </button>
                        </div>
                        <div className="pt-3 space-y-2">
                            {alerts.nearExpiry.length === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center font-bold">كل تواريخ الصلاحية آمنة 👍</p>
                            ) : (
                                alerts.nearExpiry.slice(0, 4).map(p => (
                                    <div key={p.id} className="flex items-center justify-between p-2 rounded-2xl bg-purple-50/60 dark:bg-purple-950/40 text-xs">
                                        <div>
                                            <div className="font-extrabold text-slate-900 dark:text-white">{p.name}</div>
                                            <div className="text-[10px] text-purple-700 dark:text-purple-400 font-semibold">باقي: {p.days_remaining} يوم ({p.expiry_date})</div>
                                        </div>
                                        <div className="text-left font-black text-slate-700 dark:text-slate-300 font-mono">
                                            {p.current_stock} قطعة
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* SECTION 6: لوحات الترتيب والأكثر مبيعاً وربحية */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* Top Selling Products */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs">
                    <h4 className="font-black text-xs text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span>الأكثر مبيعاً (Top 5 Items)</span>
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                    </h4>
                    <div className="pt-3 space-y-2.5">
                        {charts.topSelling.length === 0 ? (
                            <p className="text-xs text-slate-400 py-6 text-center font-bold">لا توجد مبيعات كافية مسجلة</p>
                        ) : (
                            charts.topSelling.map((item, idx) => (
                                <div key={item.id} className="flex items-center justify-between text-xs p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-black text-slate-600 dark:text-slate-300">{idx + 1}</span>
                                        <span className="font-extrabold text-slate-900 dark:text-white">{item.name}</span>
                                    </div>
                                    <div className="text-left font-black text-emerald-700 dark:text-emerald-400 font-mono">
                                        {item.total_qty} <span className="text-[10px] font-normal text-slate-500">قطعة</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Top Profitable Products */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs">
                    <h4 className="font-black text-xs text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span>الأكثر تحقيقاً للأرباح (Top Profit)</span>
                        <ArrowUpRight className="w-4 h-4 text-indigo-600" />
                    </h4>
                    <div className="pt-3 space-y-2.5">
                        {charts.topProfitable.length === 0 ? (
                            <p className="text-xs text-slate-400 py-6 text-center font-bold">لا توجد أرباح كافية مسجلة</p>
                        ) : (
                            charts.topProfitable.map((item, idx) => (
                                <div key={item.id} className="flex items-center justify-between text-xs p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                    <div className="flex items-center gap-2">
                                        <span className="w-5 h-5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 flex items-center justify-center text-[10px] font-black">{idx + 1}</span>
                                        <span className="font-extrabold text-slate-900 dark:text-white">{item.name}</span>
                                    </div>
                                    <div className="text-left font-black text-indigo-700 dark:text-indigo-400 font-mono">
                                        {Number(item.total_profit).toFixed(2)} ج.م
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Sales by Category */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 shadow-2xs">
                    <h4 className="font-black text-xs text-slate-900 dark:text-white pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span>المبيعات حسب الأقسام والتصنيفات</span>
                        <ShoppingBag className="w-4 h-4 text-slate-600" />
                    </h4>
                    <div className="pt-3 space-y-2.5">
                        {charts.categorySales.length === 0 ? (
                            <p className="text-xs text-slate-400 py-6 text-center font-bold">لا توجد تصنيفات مسجلة</p>
                        ) : (
                            charts.categorySales.map((cat, idx) => (
                                <div key={idx} className="flex items-center justify-between text-xs p-1.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                                    <span className="font-extrabold text-slate-800 dark:text-slate-200">{cat.category_name}</span>
                                    <span className="font-black text-slate-900 dark:text-white font-mono">{Number(cat.total_amount).toFixed(2)} ج.م</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>

            {/* SECTION 7: تفصيلة المبيعات الشهرية خلال السنة */}
            {charts.monthlyBreakdown && charts.monthlyBreakdown.length > 0 && (() => {
                const monthNames = {
                    '01': 'يناير', '02': 'فبراير', '03': 'مارس', '04': 'أبريل',
                    '05': 'مايو', '06': 'يونيو', '07': 'يوليو', '08': 'أغسطس',
                    '09': 'سبتمبر', '10': 'أكتوبر', '11': 'نوفمبر', '12': 'ديسمبر'
                };
                const maxSales = Math.max(...charts.monthlyBreakdown.map(m => m.total_amount || 0), 1);
                return (
                    <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-2xs">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div>
                                <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-blue-600" />
                                    <span>مبيعات وأداء كل شهر — السنة المالية الحالية</span>
                                </h4>
                                <p className="text-[11px] text-slate-400 mt-0.5">مقارنة حجم التداول وتطور المبيعات شهراً بشهر</p>
                            </div>
                        </div>
                        <div className="pt-4 space-y-3">
                            {charts.monthlyBreakdown.map((row) => {
                                const pct = Math.round(((row.total_amount || 0) / maxSales) * 100);
                                return (
                                    <div key={row.month} className="flex items-center gap-3 text-xs">
                                        <span className="w-16 text-right font-extrabold text-slate-800 dark:text-slate-200 shrink-0">
                                            {monthNames[row.month_num] || row.month}
                                        </span>
                                        <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full h-3 overflow-hidden p-0.5 border border-slate-200/50 dark:border-slate-700/50">
                                            <div
                                                className="h-full bg-gradient-to-l from-emerald-500 to-teal-500 rounded-full transition-all duration-500"
                                                style={{ width: `${Math.max(pct, 4)}%` }}
                                            />
                                        </div>
                                        <span className="w-28 text-left font-black text-emerald-700 dark:text-emerald-400 shrink-0 font-mono text-sm">
                                            {Number(row.total_amount || 0).toFixed(2)} ج.م
                                        </span>
                                        <span className="text-slate-400 shrink-0 font-bold">{row.orders_count} فاتورة</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                );
            })()}

        </div>
    );
}
