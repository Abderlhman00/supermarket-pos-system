import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { Receipt, Plus, DollarSign, Calendar, Filter, X, Check } from 'lucide-react';

export default function Expenses() {
    const [expenses, setExpenses] = useState([]);
    const [byCategory, setByCategory] = useState([]);
    const [totalExpense, setTotalExpense] = useState(0);
    const [loading, setLoading] = useState(true);

    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [category, setCategory] = useState('إيجار');
    const [amount, setAmount] = useState('');
    const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);
    const [paymentMethod, setPaymentMethod] = useState('cash');
    const [notes, setNotes] = useState('');

    useEffect(() => {
        loadExpenses();
    }, []);

    const loadExpenses = async () => {
        setLoading(true);
        try {
            const res = await api.getExpenses();
            if (res.success) {
                setExpenses(res.expenses);
                setByCategory(res.byCategory);
                setTotalExpense(res.totalExpense);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateExpense = async (e) => {
        e.preventDefault();
        if (!amount || Number(amount) <= 0) return;

        try {
            const res = await api.createExpense({
                category,
                amount: Number(amount),
                expenseDate,
                paymentMethod,
                notes
            });

            if (res.success) {
                alert(`تم تسجيل المصروف بقيمة ${amount} ج.م وخصمه من الخزينة بنجاح`);
                setIsCreateOpen(false);
                setAmount('');
                setNotes('');
                loadExpenses();
            }
        } catch (err) {
            alert('فشل تسجيل المصروف: ' + err.message);
        }
    };

    const categoriesList = [
        'إيجار المحل',
        'كهرباء وإنارة',
        'مياه ومرافق',
        'مرتبات الموظفين',
        'نقل وشحن بضائع',
        'صيانة وأجهزة وتبريد',
        'أكياس وتغليف ومطبوعات',
        'ضيافة ونظافة',
        'مصروفات أخرى'
    ];

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-amber-600" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">المصروفات التشغيلية والنثرية</h2>
                        <p className="text-[11px] text-slate-500 font-medium">تسجيل كافة المصروفات اليومية والشهرية مع الخصم التلقائي من الخزينة</p>
                    </div>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs"
                >
                    <Plus className="w-4 h-4" />
                    <span>تسجيل مصروف جديد</span>
                </button>
            </div>

            {/* Total and Category Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                    <span className="text-xs font-bold text-slate-500 block mb-1">إجمالي المصروفات التشغيلية</span>
                    <div className="text-2xl font-black text-slate-900 font-mono">
                        {Number(totalExpense).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                    </div>
                    <span className="text-[10px] text-slate-400">{expenses.length} عملية صرف مسجلة</span>
                </div>

                <div className="sm:col-span-2 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                    <span className="text-xs font-bold text-slate-500 block mb-2">توزيع المصروفات حسب البند</span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {byCategory.map((cat, idx) => (
                            <div key={idx} className="bg-slate-50 p-2 rounded-xl border border-slate-100 text-xs">
                                <span className="font-semibold text-slate-700 block truncate">{cat.category}</span>
                                <span className="font-black text-amber-700 font-mono">{Number(cat.total).toFixed(0)} ج.م</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Expenses Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3">التاريخ</th>
                                <th className="p-3">بند المصروف</th>
                                <th className="p-3">المبلغ</th>
                                <th className="p-3">طريقة الدفع</th>
                                <th className="p-3">البيان والملاحظات</th>
                                <th className="p-3">المسؤول</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="6" className="p-8 text-center text-slate-400">جاري التحميل...</td></tr>
                            ) : expenses.length === 0 ? (
                                <tr><td colSpan="6" className="p-8 text-center text-slate-400">لا توجد مصروفات مسجلة</td></tr>
                            ) : (
                                expenses.map(e => (
                                    <tr key={e.id} className="hover:bg-slate-50">
                                        <td className="p-3 text-slate-500">{e.expense_date}</td>
                                        <td className="p-3 font-bold text-slate-900">{e.category}</td>
                                        <td className="p-3 font-black text-rose-700 font-mono text-sm">{Number(e.amount).toFixed(2)} ج.م</td>
                                        <td className="p-3 text-slate-600">{e.payment_method === 'cash' ? 'نقدي (من الدرج)' : 'بنكي'}</td>
                                        <td className="p-3 text-slate-600">{e.notes || '-'}</td>
                                        <td className="p-3 text-slate-500">{e.user_name || 'مدير'}</td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Record Expense Modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-amber-600 text-white flex items-center justify-between">
                            <h3 className="font-bold text-sm">تسجيل مصروف تشغيلي جديد</h3>
                            <button onClick={() => setIsCreateOpen(false)} className="text-amber-200 hover:text-white"><X className="w-5 h-5" /></button>
                        </div>

                        <form onSubmit={handleCreateExpense} className="p-5 space-y-3.5">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">بند المصروف:</label>
                                <select
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                >
                                    {categoriesList.map((cat, idx) => (
                                        <option key={idx} value={cat}>{cat}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">المبلغ المصروف (ج.م):</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    autoFocus
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-lg font-black text-slate-900 focus:ring-2 focus:ring-amber-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">طريقة الصرف:</label>
                                    <select
                                        value={paymentMethod}
                                        onChange={(e) => setPaymentMethod(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold"
                                    >
                                        <option value="cash">نقدي (خصم من الخزينة)</option>
                                        <option value="bank">تحويل بنكي خارجي</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">تاريخ المصروف:</label>
                                    <input
                                        type="date"
                                        value={expenseDate}
                                        onChange={(e) => setExpenseDate(e.target.value)}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">بيان تفصيلي:</label>
                                <input
                                    type="text"
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="فاتورة كهرباء شهر سبتمبر، شراء لمبات..."
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs"
                                />
                            </div>

                            <div className="flex gap-2 pt-2">
                                <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2 text-xs font-bold bg-slate-100 rounded-xl">إلغاء</button>
                                <button type="submit" className="flex-1 py-2 text-xs font-black text-white bg-amber-600 rounded-xl shadow">تأكيد الصرف</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
