import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { Store, Phone, MapPin, Receipt, CheckCircle, Sparkles, X } from 'lucide-react';

export default function FirstTimeSetupWizard({ isOpen, onClose, onComplete }) {
    const [step, setStep] = useState(1);
    const [saving, setSaving] = useState(false);
    const [formData, setFormData] = useState({
        store_name: '',
        store_subtitle: 'أسعار الجملة • جودة طازجة يومياً',
        phone_number: '',
        whatsapp_number: '',
        store_address: 'شارع الجمهورية - بجوار البنك الأهلي',
        receipt_footer: 'شكراً لزيارتكم! يرجى الاحتفاظ بالفاتورة للاستبدال والاسترجاع خلال 14 يوماً'
    });

    useEffect(() => {
        if (isOpen) {
            loadCurrentSettings();
        }
    }, [isOpen]);

    const loadCurrentSettings = async () => {
        try {
            const res = await api.getStoreSettings();
            if (res.success && res.settings) {
                setFormData(prev => ({
                    ...prev,
                    store_name: res.settings.store_name || '',
                    store_subtitle: res.settings.store_subtitle || prev.store_subtitle,
                    phone_number: res.settings.phone_number || '',
                    whatsapp_number: res.settings.whatsapp_number || '',
                    store_address: res.settings.store_address || prev.store_address,
                    receipt_footer: res.settings.receipt_footer || prev.receipt_footer
                }));
            }
        } catch (err) {
            console.error('Error loading settings for wizard:', err);
        }
    };

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            await api.updateStoreSettings(formData);
            if (onComplete) onComplete(formData);
            setStep(3); // success step
        } catch (err) {
            alert('حدث خطأ أثناء حفظ البيانات: ' + err.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm font-cairo" dir="rtl">
            <div className="relative w-full max-w-xl bg-white dark:bg-[#131B2E] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-fadeIn">
                
                {/* Header */}
                <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 p-6 text-white text-right relative">
                    <button
                        onClick={onClose}
                        className="absolute left-4 top-4 p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                        title="تخطي أو إغلاق"
                    >
                        <X className="w-5 h-5" />
                    </button>
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2.5 bg-white/20 backdrop-blur-md rounded-xl">
                            <Sparkles className="w-6 h-6 text-amber-300" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black">معالج تهيئة وتخصيص المتجر</h2>
                            <p className="text-xs text-emerald-100">خصص هوية المحل، الفواتير، ورسائل الواتساب بنقرة واحدة</p>
                        </div>
                    </div>

                    {/* Step indicator */}
                    <div className="flex items-center gap-2 mt-4 pt-3 border-t border-white/20 text-xs font-bold">
                        <span className={`px-2.5 py-1 rounded-lg ${step === 1 ? 'bg-white text-emerald-800 shadow-xs' : 'text-emerald-200'}`}>
                            1. الهوية والاتصال
                        </span>
                        <span>←</span>
                        <span className={`px-2.5 py-1 rounded-lg ${step === 2 ? 'bg-white text-emerald-800 shadow-xs' : 'text-emerald-200'}`}>
                            2. الفاتورة والعنوان
                        </span>
                        <span>←</span>
                        <span className={`px-2.5 py-1 rounded-lg ${step === 3 ? 'bg-white text-emerald-800 shadow-xs' : 'text-emerald-200'}`}>
                            3. جاهز للبيع!
                        </span>
                    </div>
                </div>

                {/* Form Body */}
                <div className="p-6">
                    {step === 1 && (
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                                    <Store className="w-4 h-4 text-emerald-500" />
                                    اسم السوبر ماركت / المحل الرسمي *
                                </label>
                                <input
                                    type="text"
                                    value={formData.store_name}
                                    onChange={(e) => setFormData({ ...formData, store_name: e.target.value })}
                                    placeholder="مثال: سوبر ماركت خير زمان"
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                                    required
                                />
                                <p className="text-[11px] text-slate-400 mt-1">يظهر على رأس الفاتورة وفي صفحة المتجر ولوحة التحكم.</p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                                    الشعار التجاري المكتوب (Slogan)
                                </label>
                                <input
                                    type="text"
                                    value={formData.store_subtitle}
                                    onChange={(e) => setFormData({ ...formData, store_subtitle: e.target.value })}
                                    placeholder="مثال: أسعار الجملة وجودة طازجة يومياً"
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                                        <Phone className="w-4 h-4 text-emerald-500" />
                                        رقم الهاتف للديليفري
                                    </label>
                                    <input
                                        type="tel"
                                        value={formData.phone_number}
                                        onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                                        placeholder="010XXXXXXXX"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                                        <span>💬</span>
                                        رقم الواتساب (للفاتورة الإلكترونية)
                                    </label>
                                    <input
                                        type="tel"
                                        value={formData.whatsapp_number}
                                        onChange={(e) => setFormData({ ...formData, whatsapp_number: e.target.value })}
                                        placeholder="2010XXXXXXXX"
                                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end pt-3">
                                <button
                                    type="button"
                                    onClick={() => setStep(2)}
                                    disabled={!formData.store_name.trim()}
                                    className="px-6 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-500 transition-colors shadow-md shadow-emerald-500/20 disabled:opacity-50"
                                >
                                    التالي: الفاتورة والعنوان →
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                                    <MapPin className="w-4 h-4 text-emerald-500" />
                                    عنوان المحل / الفرع
                                </label>
                                <input
                                    type="text"
                                    value={formData.store_address}
                                    onChange={(e) => setFormData({ ...formData, store_address: e.target.value })}
                                    placeholder="مثال: المنصورة - شارع المشاية السفلية"
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                                    <Receipt className="w-4 h-4 text-emerald-500" />
                                    رسالة تذييل فاتورة الكاشير (Receipt Footer)
                                </label>
                                <textarea
                                    rows="3"
                                    value={formData.receipt_footer}
                                    onChange={(e) => setFormData({ ...formData, receipt_footer: e.target.value })}
                                    placeholder="رسالة ختامية لطيفة تظهر أسفل الفاتورة الورقية والإلكترونية"
                                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>

                            <div className="flex items-center justify-between pt-3">
                                <button
                                    type="button"
                                    onClick={() => setStep(1)}
                                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                >
                                    ← السابق
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSubmit}
                                    disabled={saving}
                                    className="px-6 py-2.5 rounded-xl font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 transition-colors shadow-md shadow-emerald-500/25 flex items-center gap-2 disabled:opacity-50"
                                >
                                    {saving ? 'جاري الحفظ...' : '💾 حفظ وتطبيق الهوية فوراً'}
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="py-6 text-center space-y-4">
                            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 flex items-center justify-center text-3xl animate-bounce">
                                🌟
                            </div>
                            <h3 className="text-xl font-black text-slate-900 dark:text-white">
                                تم تهيئة نظام "{formData.store_name}" بنجاح!
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                                تم تحديث اسم المحل، الفواتير، ونقطة البيع (POS). يمكنك الآن بدء تسجيل الأصناف والمبيعات بكل سلاسة.
                            </p>
                            <div className="pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        onClose();
                                        window.location.reload();
                                    }}
                                    className="px-8 py-3 rounded-xl font-black text-white bg-emerald-600 hover:bg-emerald-500 shadow-lg shadow-emerald-500/30 transition-all"
                                >
                                    ابدأ البيع الآن 🛒
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
