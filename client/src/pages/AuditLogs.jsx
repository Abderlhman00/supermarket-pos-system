import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ShieldCheck, Search, Filter, Calendar, RefreshCw, Eye, EyeOff } from 'lucide-react';

export default function AuditLogs() {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedAction, setSelectedAction] = useState('ALL');
    const [showRawJson, setShowRawJson] = useState(false);

    useEffect(() => {
        loadLogs();
    }, []);

    const loadLogs = async () => {
        setLoading(true);
        try {
            const res = await api.getAuditLogs();
            if (res.success) setLogs(res.logs);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const actionMeta = {
        USER_LOGIN: { label: 'تسجيل دخول', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
        CREATE_USER: { label: 'إضافة مستخدم', color: 'bg-blue-100 text-blue-800 border-blue-300' },
        UPDATE_USER: { label: 'تعديل مستخدم', color: 'bg-indigo-100 text-indigo-800 border-indigo-300' },
        DELETE_USER: { label: 'حذف مستخدم', color: 'bg-rose-100 text-rose-800 border-rose-300' },
        CANCEL_SALE: { label: 'إلغاء فاتورة بيع', color: 'bg-amber-100 text-amber-800 border-amber-300' },
        DELETE_SALE_PERMANENT: { label: 'حذف نهائي لفاتورة', color: 'bg-rose-100 text-rose-800 border-rose-300' },
        OVERRIDE_CREDIT_LIMIT: { label: 'تجاوز حد الائتمان (PIN)', color: 'bg-purple-100 text-purple-800 border-purple-300' },
        STOCK_ADJUSTMENT: { label: 'تسوية جرد مخزني', color: 'bg-cyan-100 text-cyan-800 border-cyan-300' },
        RECORD_WASTE: { label: 'تسجيل هدر وتالف', color: 'bg-red-100 text-red-800 border-red-300' },
        UPDATE_PRODUCT: { label: 'تعديل منتج', color: 'bg-sky-100 text-sky-800 border-sky-300' },
        CREATE_PRODUCT: { label: 'إضافة منتج', color: 'bg-teal-100 text-teal-800 border-teal-300' },
        DELETE_PRODUCT: { label: 'حذف منتج', color: 'bg-rose-100 text-rose-800 border-rose-300' }
    };

    const entityArabic = {
        USERS: 'المستخدمين',
        SALES: 'فواتير المبيعات',
        PRODUCTS: 'المنتجات والأصناف',
        INVENTORY: 'المخزون والجرد',
        WASTE: 'الهدر والتالف',
        PURCHASES: 'المشتريات',
        CUSTOMERS: 'العملاء',
        SUPPLIERS: 'الموردين'
    };

    const formatDetails = (log) => {
        let details = log.details;
        if (typeof details === 'string') {
            try {
                details = JSON.parse(details);
            } catch {
                return <span>{details}</span>;
            }
        }

        if (!details || typeof details !== 'object') {
            return <span className="text-slate-400">-</span>;
        }

        // Specific tailored summaries for known actions
        if (log.action === 'USER_LOGIN') {
            return (
                <div className="flex items-center gap-1 text-slate-700">
                    <span>تسجيل دخول الحساب:</span>
                    <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded text-[11px]" dir="ltr">
                        {details.username || '-'}
                    </span>
                </div>
            );
        }

        if (log.action === 'DELETE_SALE_PERMANENT') {
            return (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-rose-700">حذف نهائي للفاتورة:</span>
                    <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded" dir="ltr">
                        {details.invoiceNumber}
                    </span>
                    {details.totalAmount !== undefined && (
                        <span className="bg-emerald-50 text-emerald-800 font-bold px-1.5 py-0.5 rounded border border-emerald-200">
                            القيمة: {details.totalAmount} ج.م
                        </span>
                    )}
                    {details.reason && (
                        <span className="text-slate-500">السبب: {details.reason}</span>
                    )}
                </div>
            );
        }

        if (log.action === 'CANCEL_SALE') {
            return (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-amber-700">إلغاء واسترجاع الفاتورة:</span>
                    <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded" dir="ltr">
                        {details.invoiceNumber}
                    </span>
                    {details.totalAmount !== undefined && (
                        <span className="bg-emerald-50 text-emerald-800 font-bold px-1.5 py-0.5 rounded border border-emerald-200">
                            القيمة: {details.totalAmount} ج.م
                        </span>
                    )}
                    {details.reason && (
                        <span className="text-slate-500">السبب: {details.reason}</span>
                    )}
                </div>
            );
        }

        if (log.action === 'DELETE_USER') {
            return (
                <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-rose-700">تم حذف المستخدم:</span>
                    <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded" dir="ltr">
                        {details.deletedUsername}
                    </span>
                    {details.deletedRole && (
                        <span className="text-slate-500">({details.deletedRole})</span>
                    )}
                </div>
            );
        }

        if (log.action === 'CREATE_USER') {
            return (
                <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="font-bold text-blue-700">إضافة مستخدم جديد:</span>
                    <span className="font-mono font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded" dir="ltr">
                        {details.username}
                    </span>
                    {details.fullName && <span>({details.fullName})</span>}
                    {details.role && <span className="text-slate-500">الدور: {details.role}</span>}
                </div>
            );
        }

        // Generic pretty renderer for other details
        return (
            <div className="flex flex-wrap gap-1.5 items-center text-[11px]">
                {Object.entries(details).map(([key, val]) => {
                    const displayVal = typeof val === 'object' ? JSON.stringify(val) : String(val);
                    return (
                        <span key={key} className="bg-slate-100 border border-slate-200 text-slate-700 px-2 py-0.5 rounded-lg flex items-center gap-1">
                            <span className="text-slate-500 font-medium">{key}:</span>
                            <span className="font-mono font-bold" dir="ltr">{displayVal}</span>
                        </span>
                    );
                })}
            </div>
        );
    };

    // Filtering
    const filteredLogs = logs.filter(l => {
        const matchesAction = selectedAction === 'ALL' || l.action === selectedAction;
        const searchLower = searchTerm.toLowerCase();
        const matchesSearch = !searchTerm ||
            (l.user_name && l.user_name.toLowerCase().includes(searchLower)) ||
            (l.action && l.action.toLowerCase().includes(searchLower)) ||
            (l.entity && l.entity.toLowerCase().includes(searchLower)) ||
            (JSON.stringify(l.details || '').toLowerCase().includes(searchLower));
        return matchesAction && matchesSearch;
    });

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                        <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-slate-900">سجل الرقابة والتدقيق الأمني (Audit Logs)</h2>
                        <p className="text-[11px] text-slate-500 font-medium">تسجيل آلي موثق لكل العمليات الحساسة (تسجيل الدخول، حذف الفواتير، تعديل المستخدمين، إلخ)</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setShowRawJson(!showRawJson)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition"
                        title="تبديل طريقة العرض بين التفاصيل التوضيحية والبيانات البرمجية"
                    >
                        {showRawJson ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{showRawJson ? 'إخفاء كود JSON' : 'عرض كود JSON'}</span>
                    </button>
                    <button
                        onClick={loadLogs}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-xl transition shadow-xs"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>تحديث السجل</span>
                    </button>
                </div>
            </div>

            {/* Filters Bar */}
            <div className="bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center gap-3 text-xs">
                <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="بحث بالموظف أو الفاتورة أو نوع الحدث..."
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-3 py-2 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                </div>

                <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-600 text-xs">نوع الحدث:</span>
                    <select
                        value={selectedAction}
                        onChange={(e) => setSelectedAction(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                        <option value="ALL">جميع الأحداث</option>
                        <option value="USER_LOGIN">تسجيل دخول</option>
                        <option value="DELETE_SALE_PERMANENT">حذف نهائي لفاتورة</option>
                        <option value="CANCEL_SALE">إلغاء فاتورة بيع</option>
                        <option value="CREATE_USER">إضافة مستخدم</option>
                        <option value="UPDATE_USER">تعديل مستخدم</option>
                        <option value="DELETE_USER">حذف مستخدم</option>
                        <option value="OVERRIDE_CREDIT_LIMIT">تجاوز الائتمان</option>
                        <option value="STOCK_ADJUSTMENT">تسوية جرد</option>
                        <option value="RECORD_WASTE">هدر وتالف</option>
                    </select>
                </div>

                <div className="text-[11px] text-slate-500 font-bold">
                    إجمالي السجلات: {filteredLogs.length}
                </div>
            </div>

            {/* Logs Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3 w-40">التاريخ والوقت</th>
                                <th className="p-3 w-36">المستخدم المنفذ</th>
                                <th className="p-3 w-28">الدور</th>
                                <th className="p-3 w-44">نوع العملية (الحدث)</th>
                                <th className="p-3 w-32">القسم / الكيان</th>
                                <th className="p-3">تفاصيل العملية</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium">
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="p-8 text-center text-slate-400">جاري تحميل سجل التدقيق الأمني...</td>
                                </tr>
                            ) : filteredLogs.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="p-8 text-center text-slate-400 font-medium">
                                        لا توجد سجلات تطابق معايير البحث
                                    </td>
                                </tr>
                            ) : (
                                filteredLogs.map(l => {
                                    const meta = actionMeta[l.action] || { label: l.action, color: 'bg-slate-100 text-slate-700 border-slate-200' };
                                    return (
                                        <tr key={l.id} className="hover:bg-slate-50/80 transition">
                                            <td className="p-3 text-slate-500 font-mono text-[11px] whitespace-nowrap" dir="ltr">
                                                {l.created_at}
                                            </td>
                                            <td className="p-3 font-bold text-slate-900">
                                                {l.user_name || 'مدير النظام'}
                                            </td>
                                            <td className="p-3">
                                                <span className="text-[11px] font-mono font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                                    {l.user_role || 'admin'}
                                                </span>
                                            </td>
                                            <td className="p-3">
                                                <span className={`inline-block px-2.5 py-1 rounded-lg font-black text-[10px] border ${meta.color}`}>
                                                    {meta.label}
                                                </span>
                                            </td>
                                            <td className="p-3 font-bold text-slate-700">
                                                {entityArabic[l.entity] || l.entity}
                                            </td>
                                            <td className="p-3">
                                                {showRawJson ? (
                                                    <pre className="bg-slate-900 text-emerald-400 p-2 rounded-xl text-[10px] font-mono overflow-x-auto max-w-md" dir="ltr">
                                                        {typeof l.details === 'string' ? l.details : JSON.stringify(l.details, null, 2)}
                                                    </pre>
                                                ) : (
                                                    formatDetails(l)
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
