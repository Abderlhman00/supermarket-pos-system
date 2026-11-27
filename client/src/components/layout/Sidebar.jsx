import React from 'react';
import { useAuth } from '../../context/AuthContext';
import {
    LayoutDashboard, ShoppingCart, Package, Truck, Boxes,
    Users, AlertTriangle, Building2, Undo2, Trash2, Receipt,
    Wallet, BarChart3, ShieldCheck, UserCheck, X, Globe, Sparkles, Download
} from 'lucide-react';
import { api } from '../../services/api';

export default function Sidebar({ isOpen, onClose, activeTab, setActiveTab }) {
    const { hasPermission } = useAuth();

    // Grouped Menu Navigation for Clarity
    const menuGroups = [
        {
            groupTitle: 'البيع المباشر والواجهة',
            items: [
                { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
                { id: 'pos', label: 'شاشة البيع (POS)', icon: ShoppingCart, highlight: true },
                { id: 'sales', label: 'فواتير المبيعات (إلغاء / طباعة)', icon: Receipt },
                { id: 'store-cms', label: 'إدارة واجهة المتجر (CMS)', icon: Sparkles },
                { id: 'landing', label: 'معاينة المتجر للعملاء 🌐', icon: Globe },
            ]
        },
        {
            groupTitle: 'إدارة البضاعة والمخزن',
            items: [
                { id: 'products', label: 'المنتجات والباركود', icon: Package },
                { id: 'purchases', label: 'فواتير المشتريات', icon: Truck },
                { id: 'inventory', label: 'المخزون والجرد', icon: Boxes },
                { id: 'waste', label: 'الهدر والتالف', icon: Trash2 },
                { id: 'returns', label: 'المرتجعات', icon: Undo2 },
            ]
        },
        {
            groupTitle: 'الديون والحسابات المالية',
            items: [
                { id: 'customers', label: 'العملاء والآجل', icon: Users },
                { id: 'overdue', label: 'الديون المتأخرة', icon: AlertTriangle, badge: true },
                { id: 'suppliers', label: 'الموردين والمستحقات', icon: Building2 },
                { id: 'cash', label: 'الخزينة النقدية', icon: Wallet },
                { id: 'expenses', label: 'المصروفات التشغيلية', icon: Receipt },
            ]
        },
        {
            groupTitle: 'الإدارة والتقارير',
            items: [
                { id: 'reports', label: 'تقارير الأرباح (P&L)', icon: BarChart3, perm: 'view_reports' },
                { id: 'audit', label: 'سجل الرقابة والتدقيق', icon: ShieldCheck, perm: 'manage_users' },
                { id: 'users', label: 'المستخدمين والصلاحيات', icon: UserCheck, perm: 'manage_users' }
            ]
        }
    ];

    const handleSelect = (id) => {
        setActiveTab(id);
        if (window.innerWidth < 1024) {
            onClose();
        }
    };

    return (
        <>
            {/* Mobile backdrop */}
            {isOpen && (
                <div
                    onClick={onClose}
                    className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-xs"
                />
            )}

            {/* Solid Fixed Sidebar */}
            <aside className={`
                fixed lg:sticky top-0 right-0 h-screen w-64 bg-[#0B0F19] text-slate-200 z-40
                flex flex-col border-l border-slate-800/80 transition-transform duration-200 ease-in-out shrink-0 no-print
                ${isOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full lg:translate-x-0'}
            `}>
                {/* Mobile Header with Close Button */}
                <div className="p-4 flex items-center justify-between border-b border-slate-800/80 lg:hidden bg-[#070A11]">
                    <div className="flex items-center gap-2">
                        <div className="bg-emerald-600 text-white p-1.5 rounded-xl shadow-xs">
                            <ShoppingCart className="w-4 h-4" />
                        </div>
                        <span className="font-black text-white text-sm">أقسام السوبر ماركت</span>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-xl transition-colors"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Desktop Top Brand (Only when sticky) */}
                <div className="hidden lg:flex items-center gap-2.5 p-4 border-b border-slate-800/80 bg-[#070A11]">
                    <div className="bg-gradient-to-tr from-emerald-600 to-teal-500 text-white p-2 rounded-xl shadow-md shadow-emerald-900/30">
                        <ShoppingCart className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="font-black text-white text-sm leading-tight">سوبر ماركت إلي أحمد</div>
                        <div className="text-[10px] text-emerald-400 font-bold">النظام السحابي الذكي 2026</div>
                    </div>
                </div>

                {/* Navigation Items Grouped */}
                <nav className="flex-1 overflow-y-auto p-3 space-y-4">
                    {menuGroups.map((group, groupIdx) => {
                        // Filter items by permission
                        const visibleItems = group.items.filter(item => !item.perm || hasPermission(item.perm));
                        if (visibleItems.length === 0) return null;

                        return (
                            <div key={groupIdx} className="space-y-1">
                                <div className="px-3 text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">
                                    {group.groupTitle}
                                </div>
                                {visibleItems.map(item => {
                                    const Icon = item.icon;
                                    const isActive = activeTab === item.id;

                                    return (
                                        <button
                                            key={item.id}
                                            onClick={() => handleSelect(item.id)}
                                            className={`
                                                w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all text-right
                                                ${item.highlight && !isActive ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40 hover:bg-emerald-900' : ''}
                                                ${isActive
                                                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40'
                                                    : !item.highlight ? 'text-slate-300 hover:bg-slate-800 hover:text-white' : ''}
                                            `}
                                        >
                                            <div className="flex items-center gap-2.5">
                                                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.highlight ? 'text-emerald-400' : 'text-slate-400'}`} />
                                                <span className="truncate">{item.label}</span>
                                            </div>
                                            {item.highlight && (
                                                <span className="bg-emerald-500 text-white text-[9px] px-1.5 py-0.5 rounded-full font-black">
                                                    بيع سريع
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        );
                    })}
                </nav>

                {/* Quick Backup Action in Sidebar */}
                <div className="p-3 border-t border-slate-800/80 bg-slate-900/60">
                    <button
                        type="button"
                        onClick={() => api.triggerBackupDownload()}
                        className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all text-center"
                        title="حفظ نسخة احتياطية من قاعدة البيانات فوراً"
                    >
                        <Download className="w-4 h-4" />
                        <span>نسخ احتياطي للبيانات 💾</span>
                    </button>
                </div>

                {/* Footer status */}
                <div className="p-3 border-t border-slate-800 text-[11px] text-slate-400 bg-slate-950/40 flex items-center justify-between">
                    <span>قاعدة البيانات:</span>
                    <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        متصلة ومستقرة
                    </span>
                </div>
            </aside>
        </>
    );
}
