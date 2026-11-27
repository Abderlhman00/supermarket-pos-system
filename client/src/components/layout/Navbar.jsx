import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { ShoppingCart, User, LogOut, Wallet, Menu, Bell, Shield, Moon, Sun, Globe, Download, Settings } from 'lucide-react';
import { api } from '../../services/api';

export default function Navbar({ onToggleSidebar, activeTab, onOpenLanding, onOpenLicenseModal, onOpenSetupWizard }) {
    const { user, logout } = useAuth();
    const { isDark, toggleDarkMode } = useTheme();
    const [cashBalance, setCashBalance] = useState(0);
    const [storeName, setStoreName] = useState('سوبر ماركت إلي أحمد');
    const [downloadingBackup, setDownloadingBackup] = useState(false);

    useEffect(() => {
        let isMounted = true;
        async function fetchInitialData() {
            try {
                const [cashRes, storeRes] = await Promise.all([
                    api.getCashSummary().catch(() => null),
                    api.getStoreSettings().catch(() => null)
                ]);
                if (isMounted) {
                    if (cashRes?.success) setCashBalance(cashRes.currentBalance);
                    if (storeRes?.success && storeRes.settings?.store_name) {
                        setStoreName(storeRes.settings.store_name);
                    }
                }
            } catch (err) {
                // silent
            }
        }
        fetchInitialData();
        const interval = setInterval(async () => {
            try {
                const res = await api.getCashSummary();
                if (res?.success && isMounted) setCashBalance(res.currentBalance);
            } catch (err) {}
        }, 15000);
        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, []);

    const handleQuickBackup = () => {
        setDownloadingBackup(true);
        api.triggerBackupDownload();
        setTimeout(() => setDownloadingBackup(false), 2000);
    };

    const roleNames = {
        admin: 'مدير النظام',
        manager: 'مدير الفرع',
        cashier: 'كاشير',
        inventory: 'أمين مخزن'
    };

    return (
        <header className="bg-white/95 dark:bg-[#111827]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80 sticky top-0 z-30 px-3 sm:px-5 py-2.5 flex items-center justify-between shadow-xs transition-colors duration-200 no-print">
            <div className="flex items-center gap-3">
                <button
                    onClick={onToggleSidebar}
                    className="p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl md:hidden transition-colors"
                    title="القائمة الجانبية"
                >
                    <Menu className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2.5">
                    <div className="bg-gradient-to-tr from-emerald-600 to-teal-500 text-white p-2 rounded-xl shadow-md shadow-emerald-600/20">
                        <ShoppingCart className="w-5 h-5" />
                    </div>
                    <div className="hidden sm:block">
                        <h1 className="font-black text-slate-900 dark:text-slate-100 text-sm sm:text-base leading-tight">
                            {storeName}
                        </h1>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">نظام الإدارة ونقاط البيع المتكامل 2026</p>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-2 md:gap-3">
                {/* Cash Drawer Badge */}
                <div className="flex items-center gap-2 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 rounded-xl text-xs font-bold shadow-2xs">
                    <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="hidden sm:inline">الخزينة النقدية:</span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400 font-black text-xs sm:text-sm">{Number(cashBalance).toFixed(2)} ج.م</span>
                </div>

                {/* Dark Mode Toggle Button */}
                <button
                    onClick={toggleDarkMode}
                    type="button"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-2xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-amber-300 border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700"
                    title={isDark ? 'تفعيل الوضع النهاري المريح (Light Mode)' : 'تفعيل الوضع الليلي الهادئ (Dark Mode)'}
                >
                    {isDark ? (
                        <>
                            <Sun className="w-4 h-4 text-amber-400" />
                            <span className="hidden md:inline text-[11px] font-extrabold text-amber-300">الوضع النهاري</span>
                        </>
                    ) : (
                        <>
                            <Moon className="w-4 h-4 text-slate-700" />
                            <span className="hidden md:inline text-[11px] font-extrabold text-slate-700">الوضع الليلي</span>
                        </>
                    )}
                </button>

                {/* 1-Click Fast Backup */}
                <button
                    onClick={handleQuickBackup}
                    type="button"
                    disabled={downloadingBackup}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-xs bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500"
                    title="حفظ نسخة احتياطية من قاعدة البيانات على جهازك فوراً"
                >
                    <Download className="w-4 h-4 text-white" />
                    <span className="text-xs font-black">{downloadingBackup ? 'جاري التحميل...' : 'نسخ احتياطي 💾'}</span>
                </button>

                {/* License Status & Key */}
                <button
                    onClick={onOpenLicenseModal}
                    type="button"
                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-2xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-emerald-400 border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700"
                    title="معلومات رخصة النظام الدائمة"
                >
                    <Shield className="w-4 h-4 text-emerald-500" />
                    <span className="hidden xl:inline text-[11px] font-black">الترخيص 🛡️</span>
                </button>

                {/* Open Landing Page for Customers */}
                <button
                    onClick={onOpenLanding}
                    type="button"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shadow-2xs bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/60"
                    title="معاينة صفحة المتجر للعملاء (Storefront)"
                >
                    <Globe className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span className="hidden md:inline text-[11px] font-black">واجهة المتجر 🛒</span>
                </button>

                {/* User Profile */}
                <div className="flex items-center gap-2 border-r border-slate-200 dark:border-slate-800 pr-2 md:pr-3">
                    <div className="hidden sm:flex flex-col text-left">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">{user?.fullName || user?.username}</span>
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">{roleNames[user?.role] || user?.role}</span>
                    </div>

                    <button
                        onClick={logout}
                        title="تسجيل الخروج"
                        className="flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 p-2 rounded-xl transition-colors text-xs font-semibold"
                    >
                        <LogOut className="w-4 h-4" />
                        <span className="hidden md:inline">خروج</span>
                    </button>
                </div>
            </div>
        </header>
    );
}
