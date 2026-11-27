import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
    AlertTriangle, Phone, Calendar, Clock, DollarSign,
    Users, FileText, CheckCircle, ArrowRight
} from 'lucide-react';

export default function OverdueCustomers({ setActiveTab }) {
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedBucket, setSelectedBucket] = useState('all'); // 'all', 'today', 'days1To7', 'days8To30', 'days31To60', 'days60Plus'

    useEffect(() => {
        loadOverdue();
    }, []);

    const loadOverdue = async () => {
        setLoading(true);
        try {
            const res = await api.getOverdueReport();
            if (res.success) setReport(res);
        } catch (err) {
            console.error('Failed to load overdue report:', err);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-slate-400 font-bold">جاري تحليل أعمار الديون والمتأخرات...</div>;
    }

    if (!report) return null;

    const { totalOverdueAmount, totalCount, buckets, allOverdue } = report;

    let displayList = allOverdue;
    if (selectedBucket !== 'all') {
        displayList = buckets[selectedBucket] || [];
    }

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 bg-rose-50/20">
                <div className="flex items-center gap-2 text-rose-700">
                    <AlertTriangle className="w-6 h-6 shrink-0" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">لوحة مراقبة العملاء المتأخرين وأعمار الديون (Aging)</h2>
                        <p className="text-[11px] text-slate-500 font-medium">متابعة الفواتير الآجلة التي تجاوزت موعد الاستحقاق مقسمة حسب فترات التأخير</p>
                    </div>
                </div>

                <div className="bg-rose-100 text-rose-800 border border-rose-200 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2">
                    <span>إجمالي المبالغ المتأخرة:</span>
                    <span className="font-mono text-base font-black">{Number(totalOverdueAmount).toFixed(2)} ج.م</span>
                </div>
            </div>

            {/* Aging Buckets Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <button
                    onClick={() => setSelectedBucket('all')}
                    className={`p-3 rounded-2xl border text-right transition-all shadow-2xs ${selectedBucket === 'all' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
                >
                    <span className="text-[10px] block opacity-75">جميع المتأخرات</span>
                    <div className="text-lg font-black">{totalCount} فواتير</div>
                </button>

                <button
                    onClick={() => setSelectedBucket('today')}
                    className={`p-3 rounded-2xl border text-right transition-all shadow-2xs ${selectedBucket === 'today' ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
                >
                    <span className="text-[10px] block opacity-75">مستحق اليوم</span>
                    <div className="text-lg font-black">{buckets.today?.length || 0} فواتير</div>
                </button>

                <button
                    onClick={() => setSelectedBucket('days1To7')}
                    className={`p-3 rounded-2xl border text-right transition-all shadow-2xs ${selectedBucket === 'days1To7' ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
                >
                    <span className="text-[10px] block opacity-75">1 - 7 أيام تأخير</span>
                    <div className="text-lg font-black">{buckets.days1To7?.length || 0} فواتير</div>
                </button>

                <button
                    onClick={() => setSelectedBucket('days8To30')}
                    className={`p-3 rounded-2xl border text-right transition-all shadow-2xs ${selectedBucket === 'days8To30' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
                >
                    <span className="text-[10px] block opacity-75">8 - 30 يوم تأخير</span>
                    <div className="text-lg font-black">{buckets.days8To30?.length || 0} فواتير</div>
                </button>

                <button
                    onClick={() => setSelectedBucket('days31To60')}
                    className={`p-3 rounded-2xl border text-right transition-all shadow-2xs ${selectedBucket === 'days31To60' ? 'bg-rose-700 text-white border-rose-700' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
                >
                    <span className="text-[10px] block opacity-75">31 - 60 يوم تأخير</span>
                    <div className="text-lg font-black">{buckets.days31To60?.length || 0} فواتير</div>
                </button>

                <button
                    onClick={() => setSelectedBucket('days60Plus')}
                    className={`p-3 rounded-2xl border text-right transition-all shadow-2xs ${selectedBucket === 'days60Plus' ? 'bg-red-800 text-white border-red-800' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'}`}
                >
                    <span className="text-[10px] block opacity-75">أكثر من 60 يوم (حرج)</span>
                    <div className="text-lg font-black">{buckets.days60Plus?.length || 0} فواتير</div>
                </button>
            </div>

            {/* Overdue Items Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3">اسم العميل</th>
                                <th className="p-3">رقم الهاتف</th>
                                <th className="p-3">رقم الفاتورة</th>
                                <th className="p-3">تاريخ الفاتورة</th>
                                <th className="p-3">تاريخ الاستحقاق</th>
                                <th className="p-3">أيام التأخير</th>
                                <th className="p-3">المبلغ المتأخر</th>
                                <th className="p-3">إجمالي رصيد العميل</th>
                                <th className="p-3 text-center">إجراء</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {displayList.length === 0 ? (
                                <tr><td colSpan="9" className="p-8 text-center text-slate-400">لا توجد فواتير متأخرة في هذا التصنيف 👍</td></tr>
                            ) : (
                                displayList.map((item, idx) => (
                                    <tr key={idx} className="hover:bg-rose-50/40">
                                        <td className="p-3 font-extrabold text-slate-900">{item.customer_name}</td>
                                        <td className="p-3 font-mono text-slate-600">{item.customer_phone || '-'}</td>
                                        <td className="p-3 font-mono text-blue-700 font-bold">{item.invoice_number}</td>
                                        <td className="p-3 text-slate-500">{item.sale_date?.slice(0, 10)}</td>
                                        <td className="p-3 text-rose-600 font-bold">{item.due_date}</td>
                                        <td className="p-3">
                                            <span className={`px-2 py-0.5 rounded font-black text-[11px] ${item.days_overdue > 30 ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'}`}>
                                                {item.days_overdue > 0 ? `${item.days_overdue} يوم` : 'اليوم'}
                                            </span>
                                        </td>
                                        <td className="p-3 font-black text-rose-700 font-mono text-sm">
                                            {Number(item.remaining_amount).toFixed(2)} ج.م
                                        </td>
                                        <td className="p-3 font-bold text-slate-800 font-mono">
                                            {Number(item.current_balance).toFixed(2)} ج.م
                                        </td>
                                        <td className="p-3 text-center">
                                            <button
                                                onClick={() => setActiveTab('customers')}
                                                className="text-indigo-600 hover:text-indigo-800 font-bold text-[11px] underline"
                                            >
                                                فتح العميل
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
