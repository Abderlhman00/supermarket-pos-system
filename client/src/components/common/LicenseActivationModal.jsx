import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';

export default function LicenseActivationModal({ isOpen = false, onClose = () => {} }) {
    const [licenseInfo, setLicenseInfo] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [copied, setCopied] = useState(false);
    
    const [storeName, setStoreName] = useState('');
    const [licenseKey, setLicenseKey] = useState('');
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    const checkLicense = async () => {
        try {
            setLoading(true);
            const res = await api.getLicenseStatus();
            setLicenseInfo(res);
            if (res.storeName) {
                setStoreName(res.storeName);
            }
        } catch (err) {
            console.error('Failed to load license status:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        checkLicense();
    }, []);

    const handleCopy = () => {
        if (!licenseInfo?.machineId) return;
        navigator.clipboard.writeText(licenseInfo.machineId);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    const handleActivate = async (e) => {
        e.preventDefault();
        setErrorMsg('');
        setSuccessMsg('');

        if (!licenseKey.trim()) {
            setErrorMsg('يرجى إدخال مفتاح الترخيص');
            return;
        }

        try {
            setSubmitting(true);
            const res = await api.activateLicense(licenseKey.trim(), storeName.trim());
            if (res.success) {
                setSuccessMsg('🎉 تم تفعيل النسخة الدائمة بنجاح! يتم تحديث النظام الآن...');
                setTimeout(() => {
                    window.location.reload();
                }, 1800);
            } else {
                setErrorMsg(res.message || 'فشل التفعيل. تأكد من صحة المفتاح وكود الجهاز');
            }
        } catch (err) {
            setErrorMsg(err.message || 'حدث خطأ أثناء الاتصال بالخادم للتفعيل');
        } finally {
            setSubmitting(false);
        }
    };

    // If loading initial state, do not block screen prematurely
    if (loading) return null;

    // Determine if modal should be shown:
    // If system is NOT licensed, it is a forced blocking modal.
    // If system IS licensed, show only when requested by user (e.g. from settings).
    const isLocked = !licenseInfo?.isLicensed && !licenseInfo?.licensed;
    if (!isLocked && !isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
            <div className="relative w-full max-w-xl bg-white dark:bg-[#131B2E] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 md:p-8 text-right font-cairo animate-fadeIn">
                
                {/* Close button only allowed if system is already licensed */}
                {!isLocked && (
                    <button
                        onClick={onClose}
                        className="absolute top-4 left-4 p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="إغلاق"
                    >
                        ✕
                    </button>
                )}

                {/* Header Badge */}
                <div className="flex flex-col items-center text-center mb-6">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white text-3xl shadow-lg shadow-emerald-500/20 mb-3">
                        {isLocked ? '🔐' : '🛡️'}
                    </div>
                    <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                        {isLocked ? 'تفعيل رخصة النظام الدائمة' : 'بيانات ترخيص النظام'}
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                        {isLocked 
                            ? 'نظام السوبر ماركت محمي ومرتبط بعتاد هذا الجهاز لضمان ملكيتك الدائمة للنسخة.'
                            : `النسخة مفعلة بشكل دائم وموثق لـ: ${licenseInfo?.storeName || 'سوبر ماركت'}`}
                    </p>
                </div>

                {/* Machine ID Box */}
                <div className="mb-6 bg-slate-50 dark:bg-[#0B0F19] p-4 rounded-xl border border-slate-200 dark:border-slate-800/80">
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                            كود عتاد الجهاز الفريد (Hardware Machine ID):
                        </span>
                        <button
                            type="button"
                            onClick={handleCopy}
                            className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-semibold"
                        >
                            {copied ? '✅ تم النسخ!' : '📋 نسخ الكود'}
                        </button>
                    </div>
                    <div className="font-mono text-base font-bold text-center tracking-wider text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-900 py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-800 select-all">
                        {licenseInfo?.machineId || 'جاري التحميل...'}
                    </div>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-2 text-center">
                        💡 أرسل هذا الكود للمطور لاستلام مفتاح الترخيص الدائم غير القابل للانتهاء.
                    </p>
                </div>

                {/* Success Message */}
                {successMsg && (
                    <div className="mb-4 p-3.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 rounded-xl text-sm font-bold text-center">
                        {successMsg}
                    </div>
                )}

                {/* Error Message */}
                {errorMsg && (
                    <div className="mb-4 p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 rounded-xl text-sm font-bold text-center">
                        ⚠️ {errorMsg}
                    </div>
                )}

                {/* Activation Form (if locked or editing) */}
                {isLocked ? (
                    <form onSubmit={handleActivate} className="space-y-4">
                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                اسم السوبر ماركت أو المتجر
                            </label>
                            <input
                                type="text"
                                value={storeName}
                                onChange={(e) => setStoreName(e.target.value)}
                                placeholder="مثال: سوبر ماركت البركة"
                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                مفتاح الترخيص الدائم (License Key)
                            </label>
                            <input
                                type="text"
                                value={licenseKey}
                                onChange={(e) => setLicenseKey(e.target.value)}
                                placeholder="LIC-LIFE-XXXXXX-XXXX-XXXXXXXX"
                                className="w-full px-3.5 py-2.5 font-mono text-center tracking-wider rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="w-full mt-2 py-3 px-4 rounded-xl font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 shadow-lg shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {submitting ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                    <span>جاري التحقق من المفتاح...</span>
                                </>
                            ) : (
                                <>
                                    <span>🚀</span>
                                    <span>تفعيل النسخة الدائمة مدى الحياة</span>
                                </>
                            )}
                        </button>
                    </form>
                ) : (
                    /* Licensed Status Card */
                    <div className="space-y-3">
                        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 flex items-center justify-between">
                            <div>
                                <span className="block text-xs text-emerald-800 dark:text-emerald-300 font-bold">حالة الترخيص:</span>
                                <span className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">مفعل دائمًا (مدى الحياة - Lifetime)</span>
                            </div>
                            <span className="text-2xl">✅</span>
                        </div>
                        {licenseInfo?.activatedAt && (
                            <div className="text-xs text-slate-400 text-center">
                                تاريخ التفعيل: {new Date(licenseInfo.activatedAt).toLocaleDateString('ar-EG')}
                            </div>
                        )}
                    </div>
                )}

                {/* Developer / Commercial Support Footer */}
                <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 dark:text-slate-400 gap-3">
                    <div className="flex items-center gap-2">
                        <span className="font-bold">المطور:</span>
                        <span>م/ عبد الرحمن أحمد</span>
                    </div>
                    <a
                        href="https://wa.me/201018617835"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 font-bold transition-colors"
                    >
                        <span>💬 تواصل واتساب للدعم والتفعيل</span>
                    </a>
                </div>
            </div>
        </div>
    );
}
