import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
    Receipt, Search, Calendar, Filter, Eye, Printer,
    Trash2, AlertTriangle, CheckCircle, XCircle, Clock,
    DollarSign, User, ShieldAlert, ArrowLeft, RefreshCw
} from 'lucide-react';
import ReceiptModal from '../components/common/ReceiptModal';
import ManagerPinModal from '../components/common/ManagerPinModal';

export default function SalesInvoices({ setActiveTab }) {
    const { user } = useAuth();
    const [sales, setSales] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [dateRange, setDateRange] = useState('today'); // 'today', 'week', 'month', 'all'

    // Selected sale for receipt printing
    const [selectedSale, setSelectedSale] = useState(null);
    const [selectedItems, setSelectedItems] = useState([]);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);

    // Cancel modal state
    const [saleToCancel, setSaleToCancel] = useState(null);
    const [cancelReason, setCancelReason] = useState('');
    const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
    const [isPinModalOpen, setIsPinModalOpen] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [statusMessage, setStatusMessage] = useState({ text: '', type: '' });

    useEffect(() => {
        loadSales();
    }, [statusFilter, dateRange]);

    const getDateFilterParams = () => {
        const today = new Date().toISOString().split('T')[0];
        if (dateRange === 'today') {
            return { startDate: today, endDate: today };
        } else if (dateRange === 'week') {
            const lastWeek = new Date();
            lastWeek.setDate(lastWeek.getDate() - 7);
            return { startDate: lastWeek.toISOString().split('T')[0], endDate: today };
        } else if (dateRange === 'month') {
            const firstOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
            return { startDate: firstOfMonth, endDate: today };
        }
        return {};
    };

    const loadSales = async () => {
        setLoading(true);
        try {
            const dateParams = getDateFilterParams();
            const params = {
                ...dateParams,
                ...(statusFilter ? { status: statusFilter } : {})
            };
            const res = await api.getSales(params);
            if (res.success) {
                setSales(res.sales);
            }
        } catch (err) {
            console.error('Error loading sales:', err);
        } finally {
            setLoading(false);
        }
    };

    // Open Receipt Modal
    const handleViewReceipt = async (sale) => {
        try {
            const res = await api.getSaleDetails(sale.id);
            if (res.success) {
                setSelectedSale(res.sale);
                setSelectedItems(res.items);
                setIsReceiptOpen(true);
            }
        } catch (err) {
            alert('فشل جلب تفاصيل الفاتورة: ' + err.message);
        }
    };

    // Prompt Cancel Sale
    const promptCancelSale = (sale) => {
        setSaleToCancel(sale);
        setCancelReason('');
        setIsCancelModalOpen(true);
    };

    // Execute Cancel Sale
    const handleConfirmCancel = async (overridePin = null) => {
        if (!saleToCancel) return;
        setActionLoading(true);

        try {
            const payload = {
                reason: cancelReason || 'إلغاء بناءً على طلب المستخدم',
                ...(overridePin ? { managerPin: overridePin } : {})
            };

            const res = await api.cancelSale(saleToCancel.id, payload);
            if (res.success) {
                setStatusMessage({ text: res.message, type: 'success' });
                setIsCancelModalOpen(false);
                setIsPinModalOpen(false);
                setSaleToCancel(null);
                await loadSales();
            }
        } catch (err) {
            // Check if PIN required
            if (err.message && err.message.includes('PIN')) {
                setIsCancelModalOpen(false);
                setIsPinModalOpen(true);
            } else {
                setStatusMessage({ text: err.message || 'فشل إلغاء الفاتورة', type: 'error' });
            }
        } finally {
            setActionLoading(false);
        }
    };

    // Permanent Delete (For Admin/Manager)
    const handleDeletePermanent = async (sale) => {
        if (!window.confirm(`هل أنت متأكد من حذف الفاتورة رقم ${sale.invoice_number} نهائياً من النظام؟\nسيتم تصحيح المخزون والخزينة تلقائياً.`)) {
            return;
        }

        try {
            const res = await api.deleteSale(sale.id, { reason: 'حذف نهائي بواسطة الإدارة' });
            if (res.success) {
                setStatusMessage({ text: res.message, type: 'success' });
                await loadSales();
            }
        } catch (err) {
            alert('فشل حذف الفاتورة: ' + err.message);
        }
    };

    // Filter sales by search query
    const filteredSales = sales.filter(s => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
            (s.invoice_number && s.invoice_number.toLowerCase().includes(q)) ||
            (s.customer_name && s.customer_name.toLowerCase().includes(q)) ||
            (s.cashier_name && s.cashier_name.toLowerCase().includes(q))
        );
    });

    // Stats calculations
    const activeSales = sales.filter(s => s.status !== 'cancelled');
    const totalAmountActive = activeSales.reduce((acc, s) => acc + Number(s.total_amount || 0), 0);
    const cancelledCount = sales.filter(s => s.status === 'cancelled').length;

    return (
        <div className="space-y-6 pb-12">
            {/* Header */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="bg-emerald-50 text-emerald-600 p-2.5 rounded-xl">
                        <Receipt className="w-6 h-6" />
                    </div>
                    <div>
                        <h1 className="text-xl font-black text-slate-900">سجل وفواتير المبيعات</h1>
                        <p className="text-xs text-slate-500 font-semibold">مراجعة الفواتير الصادرة، إعادة الطباعة، وحذف أو إلغاء أي فاتورة خاطئة</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={loadSales}
                        className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        <span>تحديث</span>
                    </button>
                    {setActiveTab && (
                        <button
                            onClick={() => setActiveTab('pos')}
                            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                        >
                            <span>الانتقال لنقطة البيع (POS)</span>
                            <ArrowLeft className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Notification alert */}
            {statusMessage.text && (
                <div className={`p-4 rounded-xl text-xs font-bold flex items-center justify-between ${statusMessage.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                    <span>{statusMessage.text}</span>
                    <button onClick={() => setStatusMessage({ text: '', type: '' })} className="text-slate-400 hover:text-slate-700">✕</button>
                </div>
            )}

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <div>
                        <div className="text-xs font-bold text-slate-500 mb-1">إجمالي مبيعات الفترة</div>
                        <div className="text-xl font-black text-emerald-700">{totalAmountActive.toFixed(2)} <span className="text-xs font-normal">ج.م</span></div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{activeSales.length} فاتورة نشطة</div>
                    </div>
                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
                        <DollarSign className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <div>
                        <div className="text-xs font-bold text-slate-500 mb-1">إجمالي الفواتير الصادرة</div>
                        <div className="text-xl font-black text-slate-900">{sales.length} <span className="text-xs font-normal">فاتورة</span></div>
                        <div className="text-[11px] text-blue-600 font-semibold mt-0.5">{activeSales.length} مكتملة وسليمة</div>
                    </div>
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                        <Receipt className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between">
                    <div>
                        <div className="text-xs font-bold text-slate-500 mb-1">الفواتير الملغاة / المحذوفة</div>
                        <div className="text-xl font-black text-rose-600">{cancelledCount} <span className="text-xs font-normal">فاتورة</span></div>
                        <div className="text-[11px] text-slate-400 mt-0.5">تم استرداد بضاعتها للمخزن</div>
                    </div>
                    <div className="p-3 bg-rose-50 text-rose-600 rounded-xl">
                        <XCircle className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
                {/* Search */}
                <div className="relative w-full md:w-80">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                    <input
                        type="text"
                        placeholder="ابحث برقم الفاتورة أو العميل أو الكاشير..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-4 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800"
                    />
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                    {/* Date Presets */}
                    <div className="flex bg-slate-100 p-1 rounded-xl text-xs font-bold text-slate-600">
                        <button
                            onClick={() => setDateRange('today')}
                            className={`px-3 py-1 rounded-lg transition-colors ${dateRange === 'today' ? 'bg-white text-emerald-700 shadow-2xs' : 'hover:text-slate-900'}`}
                        >
                            اليوم
                        </button>
                        <button
                            onClick={() => setDateRange('week')}
                            className={`px-3 py-1 rounded-lg transition-colors ${dateRange === 'week' ? 'bg-white text-emerald-700 shadow-2xs' : 'hover:text-slate-900'}`}
                        >
                            آخر 7 أيام
                        </button>
                        <button
                            onClick={() => setDateRange('month')}
                            className={`px-3 py-1 rounded-lg transition-colors ${dateRange === 'month' ? 'bg-white text-emerald-700 shadow-2xs' : 'hover:text-slate-900'}`}
                        >
                            هذا الشهر
                        </button>
                        <button
                            onClick={() => setDateRange('all')}
                            className={`px-3 py-1 rounded-lg transition-colors ${dateRange === 'all' ? 'bg-white text-emerald-700 shadow-2xs' : 'hover:text-slate-900'}`}
                        >
                            الكل
                        </button>
                    </div>

                    {/* Status Filter */}
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                        <option value="">جميع الحالات</option>
                        <option value="paid">مدفوعة نقداً</option>
                        <option value="credit">آجل بالدين</option>
                        <option value="partial">دفع جزئي</option>
                        <option value="cancelled">ملغاة ومستردة</option>
                    </select>
                </div>
            </div>

            {/* Invoices Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 font-bold">
                            <tr>
                                <th className="p-3.5">رقم الفاتورة</th>
                                <th className="p-3.5">التاريخ والوقت</th>
                                <th className="p-3.5">العميل</th>
                                <th className="p-3.5">المبلغ الإجمالي</th>
                                <th className="p-3.5">المدفوع / المتبقي</th>
                                <th className="p-3.5">طريقة الدفع</th>
                                <th className="p-3.5">الكاشير</th>
                                <th className="p-3.5">الحالة</th>
                                <th className="p-3.5 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-semibold text-slate-700">
                            {loading ? (
                                <tr>
                                    <td colSpan="9" className="text-center py-10 text-slate-400">
                                        <div className="inline-block w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mb-2"></div>
                                        <div>جاري تحميل الفواتير...</div>
                                    </td>
                                </tr>
                            ) : filteredSales.length === 0 ? (
                                <tr>
                                    <td colSpan="9" className="text-center py-12 text-slate-400">
                                        <Receipt className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                                        <p className="font-bold text-slate-600">لا توجد فواتير مبيعات مسجلة</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">النظام فارغ تماماً وجاهز لإصدار أول فاتورة بيع</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredSales.map((sale) => {
                                    const isCancelled = sale.status === 'cancelled';
                                    return (
                                        <tr key={sale.id} className={`hover:bg-slate-50/80 transition-colors ${isCancelled ? 'bg-rose-50/40 text-slate-400' : ''}`}>
                                            <td className="p-3.5">
                                                <div className="font-black text-slate-900 flex items-center gap-1.5">
                                                    <Receipt className={`w-3.5 h-3.5 ${isCancelled ? 'text-rose-400' : 'text-emerald-600'}`} />
                                                    <span className={isCancelled ? 'line-through text-slate-400' : ''}>{sale.invoice_number}</span>
                                                </div>
                                            </td>
                                            <td className="p-3.5 text-slate-500 text-[11px]">
                                                {new Date(sale.sale_date).toLocaleDateString('ar-EG')} - {new Date(sale.sale_date).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                                            </td>
                                            <td className="p-3.5">
                                                <span className="font-bold text-slate-800">{sale.customer_name || 'عميل نقدي عام'}</span>
                                            </td>
                                            <td className="p-3.5">
                                                <span className={`font-black text-sm ${isCancelled ? 'text-slate-400 line-through' : 'text-slate-900'}`}>
                                                    {Number(sale.total_amount).toFixed(2)} ج.م
                                                </span>
                                            </td>
                                            <td className="p-3.5 text-[11px]">
                                                <span className="text-emerald-700 font-bold">{Number(sale.paid_amount).toFixed(2)}</span>
                                                {Number(sale.remaining_amount) > 0 && (
                                                    <span className="text-rose-600 font-bold mr-1.5">/ متبقي: {Number(sale.remaining_amount).toFixed(2)}</span>
                                                )}
                                            </td>
                                            <td className="p-3.5">
                                                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                                                    {sale.payment_method === 'cash' ? 'نقدي' : sale.payment_method === 'credit' ? 'آجل' : 'مختلط'}
                                                </span>
                                            </td>
                                            <td className="p-3.5 text-[11px] text-slate-600">
                                                {sale.cashier_name || 'كاشير'}
                                            </td>
                                            <td className="p-3.5">
                                                {isCancelled ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-rose-100 text-rose-700">
                                                        <XCircle className="w-3 h-3" />
                                                        <span>ملغاة ومستردة</span>
                                                    </span>
                                                ) : sale.status === 'paid' ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                                                        <CheckCircle className="w-3 h-3" />
                                                        <span>مدفوعة بالكامل</span>
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black bg-blue-100 text-blue-800">
                                                        <Clock className="w-3 h-3" />
                                                        <span>آجل / ذمم</span>
                                                    </span>
                                                )}
                                            </td>
                                            <td className="p-3.5">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    {/* Print / View Receipt */}
                                                    <button
                                                        onClick={() => handleViewReceipt(sale)}
                                                        title="عرض وإعادة طباعة الإيصال"
                                                        className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                                                    >
                                                        <Printer className="w-4 h-4" />
                                                    </button>

                                                    {/* Cancel Invoice Button */}
                                                    {!isCancelled && (
                                                        <button
                                                            onClick={() => promptCancelSale(sale)}
                                                            title="إلغاء الفاتورة واسترجاع البضاعة وتعديل الخزينة"
                                                            className="flex items-center gap-1 px-2 py-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg text-[11px] font-bold transition-colors border border-rose-200"
                                                        >
                                                            <XCircle className="w-3.5 h-3.5" />
                                                            <span>إلغاء</span>
                                                        </button>
                                                    )}

                                                    {/* Permanent Delete (Manager / Admin) */}
                                                    {(user?.role === 'admin' || user?.role === 'manager') && (
                                                        <button
                                                            onClick={() => handleDeletePermanent(sale)}
                                                            title="حذف الفاتورة نهائياً من قاعدة البيانات"
                                                            className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Cancel Confirmation Modal */}
            {isCancelModalOpen && saleToCancel && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 border border-slate-200">
                        <div className="flex items-center gap-3 text-rose-600 mb-3">
                            <div className="p-2.5 bg-rose-50 rounded-xl">
                                <AlertTriangle className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="text-base font-black text-slate-900">إلغاء فاتورة البيع</h3>
                                <p className="text-xs text-slate-500 font-semibold">رقم الفاتورة: {saleToCancel.invoice_number}</p>
                            </div>
                        </div>

                        <div className="bg-amber-50 p-3.5 rounded-xl border border-amber-200 text-amber-900 text-xs leading-relaxed mb-4">
                            <p className="font-bold">⚠️ ماذا يحدث عند إلغاء الفاتورة؟</p>
                            <ul className="list-disc list-inside mt-1.5 space-y-1 text-[11px] text-amber-800 font-medium">
                                <li>يتم <strong>إرجاع كميات جميع الأصناف</strong> تلقائياً إلى رصيد المخزن.</li>
                                <li>يتم <strong>خصم المبلغ النقدي</strong> ({Number(saleToCancel.paid_amount).toFixed(2)} ج.م) من رصيد الخزينة.</li>
                                {Number(saleToCancel.remaining_amount) > 0 && (
                                    <li>يتم <strong>إلغاء الدين</strong> المتبقي على العميل تلقائياً.</li>
                                )}
                                <li>يتم تسجيل العملية في سجل التدقيق والرقابة.</li>
                            </ul>
                        </div>

                        <div className="space-y-1.5 mb-4">
                            <label className="text-xs font-bold text-slate-700">سبب الإلغاء (اختياري):</label>
                            <input
                                type="text"
                                placeholder="مثلاً: خطأ في الباركود، زبون تراجع عن الشراء..."
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
                            />
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                            <button
                                onClick={() => setIsCancelModalOpen(false)}
                                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                            >
                                تراجع
                            </button>
                            <button
                                onClick={() => handleConfirmCancel()}
                                disabled={actionLoading}
                                className="flex items-center gap-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-black shadow-sm disabled:opacity-50"
                            >
                                {actionLoading ? 'جاري الإلغاء...' : 'تأكيد إلغاء الفاتورة'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Manager PIN Modal if Cashier needs authorization */}
            <ManagerPinModal
                isOpen={isPinModalOpen}
                onClose={() => setIsPinModalOpen(false)}
                onSuccess={(pin) => handleConfirmCancel(pin)}
                message={`مطلوب موافقة المدير لإلغاء الفاتورة ${saleToCancel?.invoice_number}`}
            />

            {/* Receipt Modal for Thermal Printing */}
            <ReceiptModal
                isOpen={isReceiptOpen}
                onClose={() => setIsReceiptOpen(false)}
                sale={selectedSale}
                items={selectedItems}
            />
        </div>
    );
}
