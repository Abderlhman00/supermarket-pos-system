import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Wallet, ArrowDownLeft, ArrowUpRight, Plus, Minus, DollarSign, X, RefreshCw } from 'lucide-react';

export default function CashVault() {
    const [cashData, setCashData] = useState(null);
    const [loading, setLoading] = useState(true);

    // Manual Modal
    const [isManualOpen, setIsManualOpen] = useState(false);
    const [type, setType] = useState('IN'); // 'IN' or 'OUT'
    const [amount, setAmount] = useState('');
    const [notes, setNotes] = useState('');

    useEffect(() => {
        loadCash();
    }, []);

    const loadCash = async () => {
        setLoading(true);
        try {
            const res = await api.getCashSummary();
            if (res.success) setCashData(res);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleManualSubmit = async (e) => {
        e.preventDefault();
        if (!amount || Number(amount) <= 0) return;

        try {
            const res = await api.recordManualCash({
                type,
                amount: Number(amount),
                notes
            });

            if (res.success) {
                alert(`تم تسجيل حركة النقدية بنجاح. الرصيد الجديد: ${Number(res.balanceAfter).toFixed(2)} ج.م`);
                setIsManualOpen(false);
                setAmount('');
                setNotes('');
                loadCash();
            }
        } catch (err) {
            alert('فشل تسجيل الحركة: ' + err.message);
        }
    };

    const sourceNames = {
        SALE_CASH: 'مبيعات نقدية (POS)',
        CUSTOMER_PAYMENT: 'تحصيل من عميل',
        PURCHASE_CASH: 'سداد مشتريات بضاعة',
        SUPPLIER_PAYMENT: 'سداد دفعة لمورد',
        EXPENSE: 'مصروف تشغيلي',
        MANUAL_IN: 'إيداع نقدي يدوي / رصيد افتتاحي',
        MANUAL_OUT: 'سحب نقدي / توريد',
        REFUND: 'استرداد نقدي (إلغاء فاتورة بيع)'
    };

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-teal-600" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">إدارة حركة النقدية والخزينة (Cash Drawer)</h2>
                        <p className="text-[11px] text-slate-500 font-medium">متابعة السيولة النقدية اليومية، المبيعات والتحصيلات والمصروفات</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => { setType('IN'); setIsManualOpen(true); }}
                        className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs"
                    >
                        <Plus className="w-4 h-4" />
                        <span>إيداع نقدي / رصيد افتتاحي</span>
                    </button>
                    <button
                        onClick={() => { setType('OUT'); setIsManualOpen(true); }}
                        className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs"
                    >
                        <Minus className="w-4 h-4" />
                        <span>سحب نقدي / عهدة</span>
                    </button>
                </div>
            </div>

            {/* Zero Balance Info Alert */}
            {cashData && Number(cashData.currentBalance) === 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 text-blue-900 text-xs font-bold flex items-center justify-between">
                    <span>💡 رصيد الخزينة حالياً هو 0.00 ج.م — يمكنك الضغط على <strong>"إيداع نقدي / رصيد افتتاحي"</strong> إذا كان لديك فكة أو عهدة في الدرج لبدء الوردية.</span>
                </div>
            )}

            {/* Current Balance & Flows */}
            {cashData && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="bg-white p-4 rounded-2xl border border-teal-200 shadow-2xs bg-teal-50/20">
                        <span className="text-xs font-bold text-teal-800 block mb-1">الرصيد الفعلي الحالي بالخزينة</span>
                        <div className="text-3xl font-black text-teal-900 font-mono">
                            {Number(cashData.currentBalance).toFixed(2)} <span className="text-sm font-normal">ج.م</span>
                        </div>
                        <span className="text-[10px] text-teal-700 font-semibold">تحديث لحظي مع كل حركة بيع أو سداد</span>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-emerald-200 shadow-2xs">
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                            <span className="font-bold">الوارد النقدي اليوم</span>
                            <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
                        </div>
                        <div className="text-2xl font-black text-emerald-700 font-mono">
                            +{Number(cashData.today.cashIn).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                        </div>
                        <span className="text-[10px] text-slate-400">مبيعات نقدية وتحصيلات ديون</span>
                    </div>

                    <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-2xs">
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                            <span className="font-bold">المنصرف النقدي اليوم</span>
                            <ArrowUpRight className="w-4 h-4 text-rose-600" />
                        </div>
                        <div className="text-2xl font-black text-rose-700 font-mono">
                            -{Number(cashData.today.cashOut).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                        </div>
                        <span className="text-[10px] text-slate-400">سداد موردين ومصروفات نقدية</span>
                    </div>
                </div>
            )}

            {/* Cash Transactions Ledger */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="p-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-700 flex justify-between items-center">
                    <span>حركات النقدية الأخيرة (Cash Ledger)</span>
                    <button onClick={loadCash} className="text-slate-500 hover:text-slate-800"><RefreshCw className="w-4 h-4" /></button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="text-slate-600 font-bold border-b border-slate-200 bg-slate-50/50">
                            <tr>
                                <th className="p-3">التاريخ والوقت</th>
                                <th className="p-3">نوع الحركة</th>
                                <th className="p-3">المصدر / السبب</th>
                                <th className="p-3">المبلغ</th>
                                <th className="p-3">الرصيد بعد العملية</th>
                                <th className="p-3">البيان والملاحظات</th>
                                <th className="p-3">المسؤول</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {cashData?.transactions?.map(tx => (
                                <tr key={tx.id} className="hover:bg-slate-50">
                                    <td className="p-3 text-slate-500">{tx.created_at}</td>
                                    <td className="p-3">
                                        <span className={`px-2 py-0.5 rounded font-black text-[10px] ${tx.transaction_type === 'IN' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                                            {tx.transaction_type === 'IN' ? 'وارد (+)' : 'صادر (-)'}
                                        </span>
                                    </td>
                                    <td className="p-3 font-bold text-slate-800">
                                        {sourceNames[tx.source] || tx.source}
                                    </td>
                                    <td className="p-3 font-black font-mono text-sm">
                                        <span className={tx.transaction_type === 'IN' ? 'text-emerald-700' : 'text-rose-700'}>
                                            {tx.transaction_type === 'IN' ? '+' : '-'}{Number(tx.amount).toFixed(2)} ج.م
                                        </span>
                                    </td>
                                    <td className="p-3 font-black text-slate-900 font-mono text-sm">
                                        {Number(tx.balance_after).toFixed(2)} ج.م
                                    </td>
                                    <td className="p-3 text-slate-600">{tx.notes || '-'}</td>
                                    <td className="p-3 text-slate-500">{tx.user_name || 'النظام'}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Manual Cash In/Out Modal */}
            {isManualOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        <div className={`p-4 text-white flex items-center justify-between ${type === 'IN' ? 'bg-emerald-600' : 'bg-rose-600'}`}>
                            <h3 className="font-bold text-sm">
                                {type === 'IN' ? 'إيداع نقدي بالخزينة (وارد)' : 'سحب نقدي من الخزينة (صادر)'}
                            </h3>
                            <button onClick={() => setIsManualOpen(false)} className="text-white/80 hover:text-white"><X className="w-5 h-5" /></button>
                        </div>

                        <form onSubmit={handleManualSubmit} className="p-5 space-y-3.5">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">المبلغ (ج.م):</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    autoFocus
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-xl font-black text-slate-900"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">السبب / الملاحظات:</label>
                                <input
                                    type="text"
                                    required
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder={type === 'IN' ? 'زيادة رأس مال، فكة للدرج...' : 'توريد للبنك، سحب شخصي...'}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                />
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button type="button" onClick={() => setIsManualOpen(false)} className="flex-1 py-2 text-xs font-bold bg-slate-100 rounded-xl">إلغاء</button>
                                <button type="submit" className={`flex-1 py-2 text-xs font-black text-white rounded-xl shadow ${type === 'IN' ? 'bg-emerald-600' : 'bg-rose-600'}`}>
                                    تأكيد العملية
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
