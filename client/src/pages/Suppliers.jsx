import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
    Building2, Plus, Search, DollarSign, FileText,
    Truck, Phone, MapPin, Printer, X, Check, Trash2
} from 'lucide-react';

export default function Suppliers() {
    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [hasBalanceOnly, setHasBalanceOnly] = useState(false);

    // Modals
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [isStatementOpen, setIsStatementOpen] = useState(false);
    const [selectedSupplier, setSelectedSupplier] = useState(null);
    const [supplierStatement, setSupplierStatement] = useState(null);

    // Forms
    const [supplierForm, setSupplierForm] = useState({
        name: '',
        phone: '',
        companyName: '',
        address: '',
        openingBalance: '0',
        paymentTermsDays: '30',
        notes: ''
    });

    const [paymentForm, setPaymentForm] = useState({
        amount: '',
        paymentMethod: 'cash',
        notes: ''
    });

    useEffect(() => {
        loadSuppliers();
    }, [hasBalanceOnly]);

    const loadSuppliers = async () => {
        setLoading(true);
        try {
            const params = {};
            if (search) params.search = search;
            if (hasBalanceOnly) params.hasBalance = 'true';
            const res = await api.getSuppliers(params);
            if (res.success) setSuppliers(res.suppliers);
        } catch (err) {
            console.error('Failed to load suppliers:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateSupplier = async (e) => {
        e.preventDefault();
        try {
            await api.createSupplier(supplierForm);
            setIsCreateOpen(false);
            setSupplierForm({ name: '', phone: '', companyName: '', address: '', openingBalance: '0', paymentTermsDays: '30', notes: '' });
            loadSuppliers();
        } catch (err) {
            alert('فشل إضافة المورد: ' + err.message);
        }
    };

    const handleOpenPayment = (supplier) => {
        setSelectedSupplier(supplier);
        setPaymentForm({
            amount: supplier.balance.toString(),
            paymentMethod: 'cash',
            notes: 'سداد نقدي للمورد'
        });
        setIsPaymentOpen(true);
    };

    const handleSubmitPayment = async (e) => {
        e.preventDefault();
        if (!selectedSupplier || !paymentForm.amount || Number(paymentForm.amount) <= 0) return;

        try {
            const res = await api.recordSupplierPayment({
                supplierId: selectedSupplier.id,
                amount: Number(paymentForm.amount),
                paymentMethod: paymentForm.paymentMethod,
                notes: paymentForm.notes
            });

            if (res.success) {
                alert(`تم سداد مبلغ ${paymentForm.amount} ج.م وخصمها من الخزينة بنجاح`);
                setIsPaymentOpen(false);
                loadSuppliers();
            }
        } catch (err) {
            alert('فشل سداد المورد: ' + err.message);
        }
    };

    const handleOpenStatement = async (supplier) => {
        setSelectedSupplier(supplier);
        try {
            const res = await api.getSupplierStatement(supplier.id);
            if (res.success) {
                setSupplierStatement(res);
                setIsStatementOpen(true);
            }
        } catch (err) {
            alert(err.message);
        }
    };

    const handleDeleteSupplier = async (supplier) => {
        if (!window.confirm(`هل أنت متأكد من حذف / تعطيل المورد "${supplier.name}"؟`)) return;
        try {
            const res = await api.deleteSupplier(supplier.id);
            if (res.success) {
                alert(res.message || 'تم حذف المورد بنجاح');
                loadSuppliers();
            }
        } catch (err) {
            alert('فشل حذف المورد: ' + err.message);
        }
    };

    const totalPayables = suppliers.reduce((sum, s) => sum + s.balance, 0);

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-slate-800" />
                    <div>
                        <h2 className="text-base font-black text-slate-900">إدارة الموردين وحسابات الدفع (Payables)</h2>
                        <p className="text-[11px] text-slate-500 font-medium">متابعة حسابات الموردين، سداد الفواتير، وحركة التوريدات</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <div className="bg-slate-100 border border-slate-200 text-slate-900 px-3 py-1.5 rounded-xl text-xs font-bold">
                        إجمالي مستحقات الموردين: <span className="font-mono text-sm">{totalPayables.toFixed(2)} ج.م</span>
                    </div>

                    <button
                        onClick={() => setIsCreateOpen(true)}
                        className="flex items-center gap-1.5 bg-slate-900 hover:bg-black text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs"
                    >
                        <Plus className="w-4 h-4" />
                        <span>إضافة مورد جديد</span>
                    </button>
                </div>
            </div>

            {/* Suppliers Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3">اسم المورد</th>
                                <th className="p-3">اسم الشركة / المصنع</th>
                                <th className="p-3">الهاتف</th>
                                <th className="p-3">العنوان</th>
                                <th className="p-3">المستحق له (الرصيد)</th>
                                <th className="p-3">فترة السداد</th>
                                <th className="p-3 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400">جاري التحميل...</td></tr>
                            ) : suppliers.length === 0 ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400">لا يوجد موردين مسجلين</td></tr>
                            ) : (
                                suppliers.map(s => (
                                    <tr key={s.id} className="hover:bg-slate-50">
                                        <td className="p-3 font-extrabold text-slate-900">{s.name}</td>
                                        <td className="p-3 font-semibold text-slate-600">{s.company_name || '-'}</td>
                                        <td className="p-3 font-mono text-slate-600">{s.phone || '-'}</td>
                                        <td className="p-3 text-slate-500">{s.address || '-'}</td>
                                        <td className="p-3">
                                            <span className={`font-black text-sm px-2 py-0.5 rounded-md ${s.balance > 0 ? 'bg-rose-100 text-rose-800' : 'text-slate-700'}`}>
                                                {Number(s.balance).toFixed(2)} ج.م
                                            </span>
                                        </td>
                                        <td className="p-3 text-slate-600">{s.payment_terms_days} يوم</td>
                                        <td className="p-3 text-center">
                                            <div className="flex items-center justify-center gap-1.5">
                                                {s.balance > 0 && (
                                                    <button
                                                        onClick={() => handleOpenPayment(s)}
                                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold shadow-2xs"
                                                    >
                                                        سداد دفعة
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleOpenStatement(s)}
                                                    className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-lg text-[11px] font-bold"
                                                >
                                                    كشف الحساب
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteSupplier(s)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                                                    title="حذف / تعطيل المورد"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create Supplier Modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="font-bold text-sm">إضافة مورد جديد</h3>
                            <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleCreateSupplier} className="p-5 space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">اسم المورد (مطلوب):</label>
                                <input
                                    type="text"
                                    required
                                    value={supplierForm.name}
                                    onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">اسم الشركة:</label>
                                    <input
                                        type="text"
                                        value={supplierForm.companyName}
                                        onChange={(e) => setSupplierForm({ ...supplierForm, companyName: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف:</label>
                                    <input
                                        type="text"
                                        value={supplierForm.phone}
                                        onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-mono"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">فترة السداد (أيام):</label>
                                    <input
                                        type="number"
                                        value={supplierForm.paymentTermsDays}
                                        onChange={(e) => setSupplierForm({ ...supplierForm, paymentTermsDays: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">رصيد افتتاحي سابق:</label>
                                    <input
                                        type="number"
                                        value={supplierForm.openingBalance}
                                        onChange={(e) => setSupplierForm({ ...supplierForm, openingBalance: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs font-bold"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">العنوان:</label>
                                <input
                                    type="text"
                                    value={supplierForm.address}
                                    onChange={(e) => setSupplierForm({ ...supplierForm, address: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs"
                                />
                            </div>
                            <div className="flex gap-2 pt-2">
                                <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2 text-xs font-bold bg-slate-100 rounded-xl">إلغاء</button>
                                <button type="submit" className="flex-1 py-2 text-xs font-black text-white bg-slate-900 rounded-xl shadow">حفظ المورد</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Payment Modal */}
            {isPaymentOpen && selectedSupplier && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="font-bold text-sm">سداد دفعة للمورد: {selectedSupplier.name}</h3>
                            <button onClick={() => setIsPaymentOpen(false)} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
                        </div>
                        <form onSubmit={handleSubmitPayment} className="p-5 space-y-3">
                            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center text-xs">
                                <span className="text-slate-500">المبلغ المستحق للمورد:</span>
                                <span className="text-base font-black text-rose-700">{Number(selectedSupplier.balance).toFixed(2)} ج.م</span>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">المبلغ المسدد (يصرف من الخزينة):</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    autoFocus
                                    value={paymentForm.amount}
                                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2 text-lg font-black text-slate-900 focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>
                            <div className="flex gap-2 pt-2">
                                <button type="button" onClick={() => setIsPaymentOpen(false)} className="flex-1 py-2 text-xs font-bold bg-slate-100 rounded-xl">إلغاء</button>
                                <button type="submit" className="flex-1 py-2 text-xs font-black text-white bg-emerald-600 rounded-xl shadow">تأكيد الصرف والسداد</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Statement Modal (Printable) */}
            {isStatementOpen && supplierStatement && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between no-print">
                            <h3 className="font-bold text-sm">كشف حساب المورد: {supplierStatement.supplier.name}</h3>
                            <div className="flex items-center gap-2">
                                <button onClick={() => window.print()} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1">
                                    <Printer className="w-3.5 h-3.5" />
                                    <span>طباعة</span>
                                </button>
                                <button onClick={() => setIsStatementOpen(false)} className="text-slate-400 hover:text-white p-1"><X className="w-5 h-5" /></button>
                            </div>
                        </div>

                        <div className="p-6 overflow-y-auto printable-area space-y-4 text-xs font-cairo">
                            <div className="border-b pb-3 flex justify-between items-start">
                                <div>
                                    <h2 className="text-base font-black text-slate-900">سوبر ماركت إلي أحمد</h2>
                                    <p className="text-slate-500 text-[11px]">كشف حساب مالي رسمي للمورد</p>
                                </div>
                                <div className="text-left">
                                    <span className="font-bold text-slate-800">المورد: {supplierStatement.supplier.name}</span>
                                    <span className="block text-slate-500">{supplierStatement.supplier.company_name}</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 font-bold">
                                <div>إجمالي التوريدات (دائن): <span className="font-mono text-slate-900">{Number(supplierStatement.summary.totalPurchases).toFixed(2)} ج.م</span></div>
                                <div>إجمالي المسدد (مدين): <span className="font-mono text-emerald-700">{Number(supplierStatement.summary.totalPaid).toFixed(2)} ج.م</span></div>
                                <div>الرصيد المستحق النهائي: <span className="font-mono text-rose-700">{Number(supplierStatement.summary.closingBalance).toFixed(2)} ج.م</span></div>
                            </div>

                            <table className="w-full text-right border border-slate-200 rounded-lg overflow-hidden">
                                <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                                    <tr>
                                        <th className="p-2.5">التاريخ</th>
                                        <th className="p-2.5">نوع الحركة</th>
                                        <th className="p-2.5">رقم السند</th>
                                        <th className="p-2.5">توريد (+)</th>
                                        <th className="p-2.5">سداد (-)</th>
                                        <th className="p-2.5">الرصيد بعد الحركة</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {supplierStatement.ledger.map((row, idx) => (
                                        <tr key={idx} className="hover:bg-slate-50">
                                            <td className="p-2.5 text-slate-600">{row.tx_date?.slice(0, 10)}</td>
                                            <td className="p-2.5 font-bold text-slate-800">{row.tx_type}</td>
                                            <td className="p-2.5 font-mono text-slate-600">{row.ref_no}</td>
                                            <td className="p-2.5 font-bold text-slate-900">{row.credit > 0 ? Number(row.credit).toFixed(2) : '-'}</td>
                                            <td className="p-2.5 font-bold text-emerald-700">{row.debit > 0 ? Number(row.debit).toFixed(2) : '-'}</td>
                                            <td className="p-2.5 font-black text-slate-900 font-mono">{Number(row.balanceAfter).toFixed(2)} ج.م</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
