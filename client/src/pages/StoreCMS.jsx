import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { 
    Store, 
    Save, 
    Sparkles, 
    CheckCircle, 
    AlertCircle, 
    Phone, 
    MessageCircle, 
    Truck, 
    Gift, 
    HelpCircle,
    Eye,
    RefreshCw
} from 'lucide-react';

export default function StoreCMS() {
    const [settings, setSettings] = useState({
        store_name: 'سوبر ماركت إلي أحمد',
        store_subtitle: 'أسعار الجملة • جودة طازجة يومياً',
        whatsapp_number: '201000000000',
        phone_number: '01000000000',
        top_ticker_text: '🔥 أقوى عروض التوفير الأسبوعية سارية الآن! • توصيل فوري وسريع لجميع المناطق المجاورة 🛵 • خصومات حصرية على باقات التموين الشهري • خضار ولحوم وألبان طازجة يومياً',
        hero_banner_1_title: 'سوبر ماركت إلي أحمد يوفر بضائع طازجة كل يوم لأهالي المنطقة',
        hero_banner_1_tag: 'عروض اليوم • خصومات تصل 30%',
        hero_banner_1_btn: 'تصفح العروض الآن',
        hero_banner_2_title: 'العرض الكبير!',
        hero_banner_2_desc: 'باقات تموين أسبوعية بأسعار الجملة',
        hero_banner_3_title: 'وجبتك أشهى مع لحوم ودواجن مضمونة 100%',
        hero_banner_3_tag: 'قسم اللحوم والمصنعات الطازجة',
        hero_banner_4_title: 'خصومات تصل 40%',
        hero_banner_4_desc: 'عروض الفواكه والألبان الطازجة بأسعار الجملة',
        delivery_title: 'نوصل طلبات البقالة والسوبر ماركت لجميع الشوارع والمناطق المجاورة!',
        delivery_desc: 'طلبك يتم تعبئته وتغليفه بعناية تامة في أكياس مخصصة ونصلك في أسرع وقت دون تأخير.',
        delivery_areas_count: '33+',
        delivery_orders_count: '1600+',
        delivery_speed_text: '25 دقيقة',
        cashback_title: 'وفّر 20% كاش باك وباقات خصومات مستمرة مع طلباتك الشهرية!',
        cashback_desc: 'اطلب تموين بيتك شهرياً من سوبر ماركت إلي أحمد واستفد من التوصيل المجاني وباقات الخصم الفورية.',
        hero_banner_1_img: '',
        hero_banner_2_img: '',
        hero_banner_3_img: '',
        hero_banner_4_img: ''
    });

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState({ message: '', type: '' });

    useEffect(() => {
        loadSettings();
    }, []);

    const loadSettings = async () => {
        setLoading(true);
        try {
            const res = await api.getStoreSettings();
            if (res.success && res.settings) {
                setSettings(prev => ({ ...prev, ...res.settings }));
            }
        } catch (err) {
            console.error('Failed to load store settings:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (key, value) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        setFeedback({ message: '', type: '' });
        try {
            const res = await api.updateStoreSettings(settings);
            if (res.success) {
                setFeedback({ message: 'تم حفظ ونشر جميع التعديلات فوراً على صفحة المتجر بنجاح! 🚀', type: 'success' });
            }
        } catch (err) {
            setFeedback({ message: 'فشل الحفظ: ' + err.message, type: 'error' });
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="p-8 text-center text-slate-500 font-bold">
                جاري تحميل إعدادات المتجر...
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-5xl mx-auto pb-12" dir="rtl">
            
            {/* Header */}
            <div className="bg-white p-5 rounded-3xl border-2 border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-900 text-white flex items-center justify-center shadow-md shadow-blue-900/20">
                        <Store className="w-7 h-7" />
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-slate-950">إدارة محتوى المتجر وصفحة الهبوط (Landing Page CMS)</h2>
                        <p className="text-xs text-slate-500 font-bold">تحكم في كل كلمة ورقم وبانر يظهر لزبائنك على صفحة المتجر الإلكتروني</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <a
                        href="/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-black transition flex items-center gap-1.5 border border-slate-300"
                    >
                        <Eye className="w-4 h-4 text-blue-700" />
                        <span>معاينة المتجر 🌐</span>
                    </a>
                </div>
            </div>

            {/* Feedback Alert */}
            {feedback.message && (
                <div className={`p-4 rounded-2xl text-xs sm:text-sm font-black flex items-center gap-3 border-2 shadow-sm ${
                    feedback.type === 'error'
                        ? 'bg-rose-50 border-rose-300 text-rose-800'
                        : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                }`}>
                    {feedback.type === 'error' ? <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" /> : <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" />}
                    <span>{feedback.message}</span>
                </div>
            )}

            <form onSubmit={handleSave} className="space-y-6">

                {/* 1. TOP TICKER MARQUEE (Animated banner going back and forth) */}
                <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                        <div className="flex items-center gap-2">
                            <span className="text-xl">📢</span>
                            <div>
                                <h3 className="font-black text-base text-slate-950">الشريط الإعلاني العلوي المتحرك (Marquee Ticker)</h3>
                                <p className="text-xs text-slate-500 font-bold">هذا الشريط يتحرك بسلاسة أعلى الموقع لجذب انتباه المتسوقين</p>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-black text-slate-800 mb-1.5">
                            نص الإعلان المتحرك (افصل بين الجمل بـ • أو إيموجي):
                        </label>
                        <textarea
                            rows="2"
                            value={settings.top_ticker_text}
                            onChange={(e) => handleChange('top_ticker_text', e.target.value)}
                            className="w-full bg-slate-50 border-2 border-slate-300 rounded-2xl p-3 text-sm font-black text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
                            placeholder="اكتب العروض التي تريدها أن تتحرك أمام الزبائن..."
                        />
                    </div>
                </div>

                {/* 2. BASIC STORE INFO */}
                <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm space-y-4">
                    <div className="pb-3 border-b border-slate-200">
                        <h3 className="font-black text-base text-slate-950">معلومات وهوية السوبر ماركت</h3>
                        <p className="text-xs text-slate-500 font-bold">اسم المحل وأرقام التواصل والواتساب المباشر</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">اسم المحل الرئيسي:</label>
                            <input
                                type="text"
                                value={settings.store_name}
                                onChange={(e) => handleChange('store_name', e.target.value)}
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-black text-slate-950 focus:border-blue-600 focus:bg-white focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">الشعار الفرعي (Subtitle):</label>
                            <input
                                type="text"
                                value={settings.store_subtitle}
                                onChange={(e) => handleChange('store_subtitle', e.target.value)}
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-950 focus:border-blue-600 focus:bg-white focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">رقم الواتساب لاستقبال الطلبات (مع كود الدولة مثل 201000000000):</label>
                            <input
                                type="text"
                                value={settings.whatsapp_number}
                                onChange={(e) => handleChange('whatsapp_number', e.target.value)}
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-black text-emerald-800 font-mono focus:border-blue-600 focus:bg-white focus:outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">رقم هاتف الاتصال المباشر:</label>
                            <input
                                type="text"
                                value={settings.phone_number}
                                onChange={(e) => handleChange('phone_number', e.target.value)}
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-black text-blue-900 font-mono focus:border-blue-600 focus:bg-white focus:outline-none"
                            />
                        </div>
                    </div>
                </div>

                {/* 3. 4-PROMO BANNERS CONTENT */}
                <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm space-y-6">
                    <div className="pb-3 border-b border-slate-200">
                        <h3 className="font-black text-base text-slate-950">نصوص البانرات الترويجية الأربعة (4 Promo Banners)</h3>
                        <p className="text-xs text-slate-500 font-bold">غير العناوين والشارات والأزرار بحرية كاملة</p>
                    </div>

                    {/* Banner 1 */}
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-300 space-y-3">
                        <span className="text-xs font-black text-blue-800 bg-blue-100 px-3 py-1 rounded-full">البانر 1 (الكبير الرئيسي)</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                                <label className="block text-xs font-black text-slate-700 mb-1">شارة العرض:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_1_tag}
                                    onChange={(e) => handleChange('hero_banner_1_tag', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-slate-700 mb-1">نص الزرار:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_1_btn}
                                    onChange={(e) => handleChange('hero_banner_1_btn', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-bold"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-black text-slate-700 mb-1">العنوان الرئيسي للبانر:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_1_title}
                                    onChange={(e) => handleChange('hero_banner_1_title', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-black"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-black text-slate-700 mb-1">رابط صورة البانر (Image URL):</label>
                                <input
                                    type="url"
                                    placeholder="https://images.unsplash.com/... أو رابط الصورة"
                                    value={settings.hero_banner_1_img || ''}
                                    onChange={(e) => handleChange('hero_banner_1_img', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-mono"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Banner 2 */}
                    <div className="p-4 bg-orange-50/50 rounded-2xl border border-orange-200 space-y-3">
                        <span className="text-xs font-black text-orange-900 bg-orange-200 px-3 py-1 rounded-full">البانر 2 (صندوق العرض الكبير)</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                                <label className="block text-xs font-black text-slate-700 mb-1">العنوان:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_2_title}
                                    onChange={(e) => handleChange('hero_banner_2_title', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-black"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-slate-700 mb-1">الوصف المختصر:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_2_desc}
                                    onChange={(e) => handleChange('hero_banner_2_desc', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-bold"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-black text-slate-700 mb-1">رابط صورة البانر (Image URL):</label>
                                <input
                                    type="url"
                                    placeholder="https://images.unsplash.com/... أو رابط الصورة"
                                    value={settings.hero_banner_2_img || ''}
                                    onChange={(e) => handleChange('hero_banner_2_img', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-mono"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Banner 3 */}
                    <div className="p-4 bg-rose-50/50 rounded-2xl border border-rose-200 space-y-3">
                        <span className="text-xs font-black text-rose-900 bg-rose-200 px-3 py-1 rounded-full">البانر 3 (قسم اللحوم والمصنعات)</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                                <label className="block text-xs font-black text-slate-700 mb-1">الشارة العلوية:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_3_tag}
                                    onChange={(e) => handleChange('hero_banner_3_tag', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-bold"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-slate-700 mb-1">العنوان البارز:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_3_title}
                                    onChange={(e) => handleChange('hero_banner_3_title', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-black"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-black text-slate-700 mb-1">رابط صورة البانر (Image URL):</label>
                                <input
                                    type="url"
                                    placeholder="https://images.unsplash.com/... أو رابط الصورة"
                                    value={settings.hero_banner_3_img || ''}
                                    onChange={(e) => handleChange('hero_banner_3_img', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-mono"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Banner 4 */}
                    <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-200 space-y-3">
                        <span className="text-xs font-black text-amber-950 bg-amber-200 px-3 py-1 rounded-full">البانر 4 (عروض الفواكه والألبان)</span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                                <label className="block text-xs font-black text-slate-700 mb-1">عنوان التخفيض الكبير:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_4_title}
                                    onChange={(e) => handleChange('hero_banner_4_title', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-black"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-black text-slate-700 mb-1">الوصف:</label>
                                <input
                                    type="text"
                                    value={settings.hero_banner_4_desc}
                                    onChange={(e) => handleChange('hero_banner_4_desc', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-bold"
                                />
                            </div>
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-black text-slate-700 mb-1">رابط صورة البانر (Image URL):</label>
                                <input
                                    type="url"
                                    placeholder="https://images.unsplash.com/... أو رابط الصورة"
                                    value={settings.hero_banner_4_img || ''}
                                    onChange={(e) => handleChange('hero_banner_4_img', e.target.value)}
                                    className="w-full bg-white border border-slate-300 rounded-xl p-2 text-xs font-mono"
                                />
                            </div>
                        </div>
                    </div>

                </div>

                {/* 4. DELIVERY & STATS NUMBERS */}
                <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm space-y-4">
                    <div className="pb-3 border-b border-slate-200">
                        <h3 className="font-black text-base text-slate-950">بيانات التوصيل وإحصائيات الثقة</h3>
                        <p className="text-xs text-slate-500 font-bold">الأرقام التي تظهر في سكشن التوصيل (المناطق، الطلبات، السرعة)</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">عدد مناطق التغطية:</label>
                            <input
                                type="text"
                                value={settings.delivery_areas_count}
                                onChange={(e) => handleChange('delivery_areas_count', e.target.value)}
                                placeholder="مثال: 33+"
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl p-2.5 text-sm font-black text-slate-900"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">عدد الطلبات الناجحة شهرياً:</label>
                            <input
                                type="text"
                                value={settings.delivery_orders_count}
                                onChange={(e) => handleChange('delivery_orders_count', e.target.value)}
                                placeholder="مثال: 1600+"
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl p-2.5 text-sm font-black text-slate-900"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">متوسط سرعة التوصيل:</label>
                            <input
                                type="text"
                                value={settings.delivery_speed_text}
                                onChange={(e) => handleChange('delivery_speed_text', e.target.value)}
                                placeholder="مثال: 25 دقيقة"
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl p-2.5 text-sm font-black text-slate-900"
                            />
                        </div>
                    </div>
                </div>

                {/* 5. CASHBACK & VALUE PROPOSITION */}
                <div className="bg-white p-6 rounded-3xl border-2 border-slate-200 shadow-sm space-y-4">
                    <div className="pb-3 border-b border-slate-200">
                        <h3 className="font-black text-base text-slate-950">بانر الكاش باك وباقات التوفير</h3>
                        <p className="text-xs text-slate-500 font-bold">العنوان والنص الذي يظهر في البانر البرتقالي الكبير</p>
                    </div>

                    <div className="space-y-3">
                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">العنوان البارز:</label>
                            <input
                                type="text"
                                value={settings.cashback_title}
                                onChange={(e) => handleChange('cashback_title', e.target.value)}
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl p-2.5 text-sm font-black text-slate-900"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-black text-slate-800 mb-1">الوصف:</label>
                            <textarea
                                rows="2"
                                value={settings.cashback_desc}
                                onChange={(e) => handleChange('cashback_desc', e.target.value)}
                                className="w-full bg-slate-50 border-2 border-slate-300 rounded-xl p-2.5 text-sm font-bold text-slate-900"
                            />
                        </div>
                    </div>
                </div>

                {/* Bottom Submit Action */}
                <div className="sticky bottom-4 z-30 bg-white/90 backdrop-blur-md p-4 rounded-3xl border-2 border-slate-300 shadow-2xl flex items-center justify-between">
                    <span className="text-xs font-black text-slate-600 hidden sm:inline">
                        أي تعديل تحفظه الآن سيظهر فوراً للزبائن على صفحة المتجر دون الحاجة لإعادة تشغيل النظام!
                    </span>

                    <button
                        type="submit"
                        disabled={saving}
                        className="w-full sm:w-auto px-8 py-3.5 bg-rose-600 hover:bg-rose-700 text-white font-black text-sm rounded-2xl shadow-xl shadow-rose-600/30 transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        <Save className="w-5 h-5" />
                        <span>{saving ? 'جاري الحفظ والنشر...' : 'حفظ ونشر التعديلات فوراً 🚀'}</span>
                    </button>
                </div>

            </form>
        </div>
    );
}
