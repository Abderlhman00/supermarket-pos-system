import React, { useState, useEffect, useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';
import {
    Search,
    ShoppingCart,
    Plus,
    Minus,
    Trash2,
    Check,
    Star,
    Truck,
    Clock,
    Phone,
    MapPin,
    MessageCircle,
    ChevronLeft,
    ChevronRight,
    X,
    ShieldCheck,
    Flame,
    Tag,
    ArrowRight,
    ArrowLeft,
    Percent,
    Sparkles,
    SlidersHorizontal,
    Store,
    RotateCcw,
    Zap,
    Lock,
    ExternalLink,
    CheckCircle2,
    Sun,
    Moon
} from 'lucide-react';

// Arabic search normalization helper (removes alef variations, taa marbouta, yaa, and diacritics)
const normalizeArabic = (text) => {
    if (!text) return '';
    return text
        .toString()
        .toLowerCase()
        .replace(/[إأآا]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/[يى]/g, 'ي')
        .replace(/[\u064B-\u065F]/g, '') // remove tashkeel
        .trim();
};

export default function LandingPage({ onEnterApp }) {
    const { isDark, toggleDarkMode } = useTheme();

    // ----------------------------------------------------
    // State: Store Settings & Backend Products
    // ----------------------------------------------------
    const [cms, setCms] = useState({
        store_name: 'سوبر ماركت إلي أحمد',
        store_subtitle: 'أسعار الجملة • جودة طازجة يومياً',
        whatsapp_number: '201000000000',
        phone_number: '01000000000',
        top_ticker_text: '🔥 أقوى عروض التوفير الأسبوعية سارية الآن! • توصيل فوري وسريع لجميع المناطق المجاورة 🛵 • خصومات حصرية على باقات التموين الشهري • خضار ولحوم وألبان طازجة يومياً',
        hero_banner_1_title: 'عروض التوفير الكبرى على أساسيات المطبخ والبيت',
        hero_banner_1_tag: 'عروض حصرية • وفر حتى 40%',
        hero_banner_1_btn: 'تسوق العروض الآن',
        hero_banner_2_title: 'مهرجان الألبان والعصائر',
        hero_banner_2_desc: 'طازجة يومياً بأسعار الجملة المباشرة',
        hero_banner_3_title: 'قسم السناكس والشوكولاتة',
        hero_banner_3_tag: 'أكبر تشكيلة بأسعار خاصة',
        hero_banner_4_title: 'توصيل مجاني وسريع',
        hero_banner_4_desc: 'للطلبات فوق 200 ج.م لباب بيتك'
    });

    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loadingProducts, setLoadingProducts] = useState(true);

    // Filter & Search Controls
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [sortBy, setSortBy] = useState('featured'); // 'featured', 'price-asc', 'price-desc', 'discount'
    
    // UI Experience States
    const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
    const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
    const [quickViewProduct, setQuickViewProduct] = useState(null);

    // Cart state (stored in localStorage for persistence)
    const [cart, setCart] = useState(() => {
        try {
            const saved = localStorage.getItem('noon_amazon_cart');
            return saved ? JSON.parse(saved) : [];
        } catch {
            return [];
        }
    });
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [toastMessage, setToastMessage] = useState('');

    // Customer checkout details
    const [customerName, setCustomerName] = useState('');
    const [customerPhone, setCustomerPhone] = useState('');
    const [customerAddress, setCustomerAddress] = useState('');
    const [customerNotes, setCustomerNotes] = useState('');
    const [orderPlaced, setOrderPlaced] = useState(false);

    // Hero Carousel active slide
    const [currentSlide, setCurrentSlide] = useState(0);

    // Flash sale countdown timer state (hours:minutes:seconds)
    const [timeLeft, setTimeLeft] = useState({ hours: 4, minutes: 28, seconds: 45 });

    // Sync cart to localStorage
    useEffect(() => {
        try {
            localStorage.setItem('noon_amazon_cart', JSON.stringify(cart));
        } catch (e) {
            console.error(e);
        }
    }, [cart]);

    // Countdown Timer logic
    useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft(prev => {
                if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
                if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
                if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
                return { hours: 6, minutes: 0, seconds: 0 };
            });
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    // Load CMS settings and products from API
    useEffect(() => {
        let isMounted = true;

        fetch('/api/store/settings')
            .then(res => res.json())
            .then(data => {
                if (data.success && data.settings && isMounted) {
                    setCms(prev => ({ ...prev, ...data.settings }));
                }
            })
            .catch(() => {});

        fetch('/api/store/featured-products')
            .then(res => res.json())
            .then(data => {
                if (data.success && isMounted) {
                    if (data.products && data.products.length > 0) {
                        setProducts(data.products);
                    }
                    if (data.categories && data.categories.length > 0) {
                        setCategories(data.categories);
                    }
                }
            })
            .catch(err => console.error(err))
            .finally(() => {
                if (isMounted) setLoadingProducts(false);
            });

        return () => { isMounted = false; };
    }, []);

    // Toast notification helper
    const showToast = (msg) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(''), 3000);
    };

    // ----------------------------------------------------
    // Cart operations
    // ----------------------------------------------------
    const addToCart = (product) => {
        setCart(prev => {
            const existing = prev.find(item => item.id === product.id);
            if (existing) {
                return prev.map(item =>
                    item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
                );
            }
            return [...prev, {
                id: product.id,
                name: product.name,
                price: Number(product.price),
                oldPrice: product.oldPrice ? Number(product.oldPrice) : null,
                unit: product.unit || 'قطعة',
                imageUrl: product.imageUrl || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&auto=format&fit=crop&q=80',
                quantity: 1
            }];
        });
        showToast(`تمت إضافة "${product.name}" إلى سلة المشتريات 🛒`);
    };

    const updateQuantity = (productId, delta) => {
        setCart(prev => {
            return prev
                .map(item => {
                    if (item.id === productId) {
                        const newQ = item.quantity + delta;
                        return newQ > 0 ? { ...item, quantity: newQ } : null;
                    }
                    return item;
                })
                .filter(Boolean);
        });
    };

    const removeFromCart = (productId) => {
        setCart(prev => prev.filter(item => item.id !== productId));
    };

    const cartTotalCount = useMemo(() => {
        return cart.reduce((sum, item) => sum + item.quantity, 0);
    }, [cart]);

    const cartSubtotal = useMemo(() => {
        return cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    }, [cart]);

    const deliveryFee = cartSubtotal >= 200 || cartSubtotal === 0 ? 0 : 15;
    const finalCartTotal = cartSubtotal + deliveryFee;

    // Send order via WhatsApp
    const handleSendWhatsAppOrder = (e) => {
        e.preventDefault();
        if (cart.length === 0) {
            alert('سلة التسوق فارغة');
            return;
        }
        if (!customerName.trim() || !customerPhone.trim()) {
            alert('يرجى كتابة الاسم ورقم الهاتف لإتمام الطلب');
            return;
        }

        const cleanPhone = (cms.whatsapp_number || '201000000000').replace(/[^0-9]/g, '');
        
        let msg = `🛍️ *طلب شراء جديد من متجر ${cms.store_name}*\n`;
        msg += `--------------------------------------\n`;
        msg += `👤 *العميل:* ${customerName.trim()}\n`;
        msg += `📞 *الهاتف:* ${customerPhone.trim()}\n`;
        if (customerAddress.trim()) {
            msg += `📍 *العنوان:* ${customerAddress.trim()}\n`;
        }
        if (customerNotes.trim()) {
            msg += `📝 *ملاحظات:* ${customerNotes.trim()}\n`;
        }
        msg += `--------------------------------------\n`;
        msg += `📋 *المنتجات المطلوبة:*\n`;

        cart.forEach((item, index) => {
            msg += `${index + 1}. ${item.name} (${item.quantity} ${item.unit}) × ${item.price} ج.م = ${item.quantity * item.price} ج.م\n`;
        });

        msg += `--------------------------------------\n`;
        msg += `💵 *المجموع الفرعي:* ${cartSubtotal.toFixed(2)} ج.م\n`;
        msg += `🛵 *خدمة التوصيل:* ${deliveryFee === 0 ? 'مجاناً ⚡' : deliveryFee + ' ج.م'}\n`;
        msg += `💰 *الإجمالي المستحق:* ${finalCartTotal.toFixed(2)} ج.م\n`;
        msg += `--------------------------------------\n`;
        msg += `⏰ تم إرسال الطلب عبر متجر الويب 2026. يرجى التأكيد والتوصيل بأسرع وقت!`;

        const encoded = encodeURIComponent(msg);
        const url = `https://wa.me/${cleanPhone}?text=${encoded}`;
        window.open(url, '_blank');

        setOrderPlaced(true);
        setTimeout(() => {
            setOrderPlaced(false);
            setCart([]);
            setIsCartOpen(false);
        }, 2000);
    };

    // Helper to scroll smoothly to product catalog
    const scrollToCatalog = () => {
        const el = document.getElementById('catalog-grid');
        if (el) {
            el.scrollIntoView({ behavior: 'smooth' });
        }
    };

    // Execute search action and scroll to results
    const handleExecuteSearch = (term = searchTerm) => {
        setSearchTerm(term);
        setSelectedCategory('all');
        setIsSearchDropdownOpen(false);
        setIsMobileSearchOpen(false);
        scrollToCatalog();
    };

    // Live search results for auto-complete dropdown (top 6 matches with Arabic Normalization)
    const liveSearchResults = useMemo(() => {
        if (!searchTerm.trim()) return [];
        const normTerm = normalizeArabic(searchTerm);
        return products.filter(p => {
            const normName = normalizeArabic(p.name);
            const normAlt = normalizeArabic(p.altName || '');
            const normCat = normalizeArabic(p.category || '');
            const bar = (p.barcode || '').toLowerCase();
            return normName.includes(normTerm) ||
                   normAlt.includes(normTerm) ||
                   normCat.includes(normTerm) ||
                   bar.includes(normTerm);
        }).slice(0, 6);
    }, [products, searchTerm]);

    // ----------------------------------------------------
    // Product Filtering & Sorting
    // ----------------------------------------------------
    const filteredProducts = useMemo(() => {
        let list = [...products];

        // Search filter with Arabic normalization
        if (searchTerm.trim()) {
            const normTerm = normalizeArabic(searchTerm);
            list = list.filter(p => {
                const normName = normalizeArabic(p.name);
                const normAlt = normalizeArabic(p.altName || '');
                const normCat = normalizeArabic(p.category || '');
                const bar = (p.barcode || '').toLowerCase();
                return normName.includes(normTerm) ||
                       normAlt.includes(normTerm) ||
                       normCat.includes(normTerm) ||
                       bar.includes(normTerm);
            });
        }

        // Category filter
        if (selectedCategory !== 'all') {
            list = list.filter(p => String(p.categoryId) === String(selectedCategory) || p.category === selectedCategory);
        }

        // Sort filter
        if (sortBy === 'price-asc') {
            list.sort((a, b) => a.price - b.price);
        } else if (sortBy === 'price-desc') {
            list.sort((a, b) => b.price - a.price);
        } else if (sortBy === 'discount') {
            list.sort((a, b) => (b.discountPct || 0) - (a.discountPct || 0));
        } else {
            // Default: featured first, then id desc
            list.sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0));
        }

        return list;
    }, [products, searchTerm, selectedCategory, sortBy]);

    // Flash deals products (products with discount or isFeatured)
    const flashDeals = useMemo(() => {
        return products.filter(p => (p.discountPct && p.discountPct > 0) || p.isFeatured).slice(0, 10);
    }, [products]);

    // Hero banners list
    const heroBanners = [
        {
            title: cms.hero_banner_1_title || 'عروض التوفير الكبرى على أساسيات المطبخ والبيت',
            tag: cms.hero_banner_1_tag || 'عروض حصرية • وفر حتى 40%',
            btn: cms.hero_banner_1_btn || 'تسوق العروض الآن',
            bg: 'from-amber-600 via-orange-600 to-rose-700',
            img: cms.hero_banner_1_img || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200&auto=format&fit=crop&q=80'
        },
        {
            title: cms.hero_banner_2_title || 'مهرجان الألبان والعصائر الطازجة',
            tag: 'طازجة يومياً • أسعار الجملة',
            btn: 'تصفح الآن',
            bg: 'from-blue-700 via-indigo-800 to-slate-900',
            img: cms.hero_banner_2_img || 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=1200&auto=format&fit=crop&q=80'
        },
        {
            title: cms.hero_banner_3_title || 'قسم السناكس والشوكولاتة والبسكويت',
            tag: cms.hero_banner_3_tag || 'أكبر تشكيلة بأسعار خاصة',
            btn: 'وفر اليوم',
            bg: 'from-emerald-700 via-teal-800 to-slate-950',
            img: cms.hero_banner_3_img || 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=1200&auto=format&fit=crop&q=80'
        }
    ];

    // Carousel auto-slide
    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentSlide(prev => (prev + 1) % heroBanners.length);
        }, 5000);
        return () => clearInterval(interval);
    }, [heroBanners.length]);

    // Visual Category circles
    const categoryCircles = [
        { id: 'all', name: 'كل الأصناف', icon: '🛒', color: 'from-amber-400 to-amber-500 text-slate-950' },
        { id: '1', name: 'بسكوت وشيبس', icon: '🍪', color: 'from-orange-400 to-orange-500 text-white' },
        { id: '2', name: 'مياه وغازيات', icon: '🥤', color: 'from-blue-500 to-cyan-500 text-white' },
        { id: '3', name: 'ألبان وأجبان', icon: '🧀', color: 'from-yellow-400 to-amber-500 text-slate-950' },
        { id: '4', name: 'شوكولاتة وسكاكر', icon: '🍫', color: 'from-purple-500 to-pink-500 text-white' },
        { id: '5', name: 'أرز ومكرونة', icon: '🍚', color: 'from-emerald-500 to-teal-500 text-white' },
        { id: '6', name: 'زيوت وصلصات', icon: '🛢️', color: 'from-rose-500 to-red-500 text-white' },
        { id: '7', name: 'منظفات وعناية', icon: '🧼', color: 'from-teal-400 to-cyan-600 text-white' }
    ];

    return (
        <div className="min-h-screen bg-[#F6F8FA] dark:bg-[#0B0F19] text-slate-800 dark:text-slate-200 font-cairo antialiased transition-colors duration-200 selection:bg-amber-400 selection:text-slate-950" dir="rtl">
            
            {/* ==================================================== */}
            {/* 1. TOP MARQUEE TICKER (Amazon / Noon Flash Bar)     */}
            {/* ==================================================== */}
            <div className="bg-[#0B0F19] text-amber-400 text-[11px] sm:text-xs font-bold py-1.5 px-3 sm:px-6 overflow-hidden border-b border-slate-800 flex items-center justify-between shadow-xs">
                <div className="flex items-center gap-2 shrink-0 z-10 bg-[#0B0F19] pl-3 font-black text-white">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                    <span className="bg-amber-400 text-slate-950 text-[10px] px-2 py-0.5 rounded font-black tracking-wide">
                        عروض 2026
                    </span>
                </div>
                <div className="overflow-hidden whitespace-nowrap flex-1">
                    <div className="inline-block animate-marquee font-medium text-slate-200">
                        {cms.top_ticker_text}
                    </div>
                </div>
                <div className="hidden lg:flex items-center gap-4 shrink-0 text-slate-300 text-[11px] z-10 bg-[#0B0F19] pr-3 font-semibold">
                    <span className="flex items-center gap-1.5 text-emerald-400">
                        <Truck className="w-3.5 h-3.5 text-emerald-400 animate-bounce" />
                        <span>توصيل فوري خلال 30 دقيقة 🛵</span>
                    </span>
                    <span className="text-slate-600">|</span>
                    <a href={`tel:${cms.phone_number}`} className="hover:text-amber-400 transition flex items-center gap-1">
                        <Phone className="w-3 h-3 text-amber-400" />
                        <span>{cms.phone_number}</span>
                    </a>
                </div>
            </div>

            {/* ==================================================== */}
            {/* 2. MAIN HEADER (Amazon / Noon Luxury 2026 Nav)      */}
            {/* ==================================================== */}
            <header className="sticky top-0 z-40 bg-[#0F172A] text-white shadow-xl border-b border-slate-800/90 backdrop-blur-md bg-opacity-95">
                <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-6">
                    
                    {/* Brand Logo & Title */}
                    <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                        <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-2xl bg-gradient-to-tr from-amber-500 via-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center font-black text-xl shadow-lg shadow-amber-500/25 ring-2 ring-amber-400/30">
                            <Store className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div>
                            <div className="flex items-center gap-1.5">
                                <h1 className="font-black text-sm sm:text-lg text-white tracking-tight">
                                    {cms.store_name}
                                </h1>
                                <span className="bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 text-[9px] font-black px-1.5 py-0.5 rounded font-mono uppercase shadow-xs">
                                    Express
                                </span>
                            </div>
                            <p className="text-[10px] text-slate-400 hidden sm:block font-medium">
                                {cms.store_subtitle}
                            </p>
                        </div>
                    </div>

                    {/* Delivery Location Pin (Amazon Style) */}
                    <div className="hidden xl:flex items-center gap-2 text-slate-300 hover:text-white cursor-pointer px-2.5 py-1.5 rounded-xl border border-slate-800 hover:border-slate-700 bg-slate-800/40 transition shrink-0">
                        <MapPin className="w-4 h-4 text-amber-400 shrink-0" />
                        <div className="text-right leading-tight">
                            <div className="text-[9px] text-slate-400">التوصيل إلى</div>
                            <div className="text-xs font-black text-white">منطقتك السكنية 📍</div>
                        </div>
                    </div>

                    {/* Central Mega Search Bar (Desktop: Amazon / Noon Style) */}
                    <div className="hidden md:block flex-1 max-w-2xl relative">
                        <div className="flex items-stretch rounded-2xl overflow-hidden shadow-lg border-2 border-slate-700 focus-within:border-amber-400 transition-all bg-white dark:bg-[#131B2E]">
                            
                            {/* Category Selector Dropdown */}
                            <select
                                value={selectedCategory}
                                onChange={(e) => {
                                    setSelectedCategory(e.target.value);
                                    scrollToCatalog();
                                }}
                                className="bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold px-3 border-l border-slate-300 dark:border-slate-700 outline-none cursor-pointer shrink-0 transition"
                            >
                                <option value="all">كل الأقسام</option>
                                {categories.map(c => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>

                            {/* Search Input */}
                            <input
                                type="text"
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setIsSearchDropdownOpen(true);
                                }}
                                onFocus={() => setIsSearchDropdownOpen(true)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleExecuteSearch();
                                    if (e.key === 'Escape') setIsSearchDropdownOpen(false);
                                }}
                                placeholder="ابحث في آلاف المنتجات، البقالة، الشيبس، الألبان، العروض..."
                                className="w-full px-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-slate-100 dark:bg-[#131B2E] placeholder-slate-400 outline-none font-semibold"
                            />

                            {/* Search Clear Button */}
                            {searchTerm && (
                                <button
                                    onClick={() => {
                                        setSearchTerm('');
                                        setIsSearchDropdownOpen(false);
                                    }}
                                    className="px-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}

                            {/* Search Action Button */}
                            <button
                                onClick={() => handleExecuteSearch()}
                                className="bg-amber-400 hover:bg-amber-500 text-slate-950 px-5 flex items-center justify-center transition font-black"
                                title="بحث"
                            >
                                <Search className="w-4 h-4 sm:w-5 sm:h-5" />
                            </button>
                        </div>

                        {/* Live Autocomplete Dropdown */}
                        {isSearchDropdownOpen && searchTerm.trim() && (
                            <div className="absolute top-full mt-2 left-0 right-0 bg-white dark:bg-[#131B2E] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden z-50 text-slate-900 dark:text-slate-100 animate-slideUp">
                                <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                                    <span>نتائج البحث المباشرة ({liveSearchResults.length}):</span>
                                    <button
                                        onClick={() => setIsSearchDropdownOpen(false)}
                                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>

                                {liveSearchResults.length === 0 ? (
                                    <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400 font-bold">
                                        لا توجد نتائج مطابقة لـ "{searchTerm}"
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                                        {liveSearchResults.map(product => (
                                            <div
                                                key={product.id}
                                                className="p-3 hover:bg-amber-50/70 dark:hover:bg-slate-800 transition flex items-center justify-between gap-3 cursor-pointer"
                                                onClick={() => {
                                                    setQuickViewProduct(product);
                                                    setIsSearchDropdownOpen(false);
                                                }}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <img
                                                        src={product.imageUrl || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=100&auto=format&fit=crop&q=80'}
                                                        alt={product.name}
                                                        className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white shadow-xs"
                                                    />
                                                    <div className="min-w-0">
                                                        <h5 className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                                                            {product.name}
                                                        </h5>
                                                        <div className="text-[10px] text-slate-400 font-medium">
                                                            {product.category}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2.5 shrink-0">
                                                    <span className="font-black text-xs text-emerald-600 dark:text-emerald-400 font-mono">
                                                        {Number(product.price).toFixed(2)} ج.م
                                                    </span>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            addToCart(product);
                                                        }}
                                                        className="px-3 py-1.5 bg-amber-400 hover:bg-amber-500 text-slate-950 rounded-xl text-[11px] font-black transition shadow-xs flex items-center gap-1"
                                                    >
                                                        <Plus className="w-3 h-3" />
                                                        <span>أضف</span>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-100 dark:border-slate-700 text-center">
                                    <button
                                        onClick={() => handleExecuteSearch()}
                                        className="text-xs font-black text-amber-500 hover:text-amber-400 transition inline-flex items-center gap-1"
                                    >
                                        <span>عرض جميع النتائج في المتجر ({filteredProducts.length} منتج) ⬇</span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Right Action Buttons */}
                    <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
                        
                        {/* Mobile Search Button */}
                        <button
                            onClick={() => setIsMobileSearchOpen(true)}
                            className="md:hidden p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 transition flex items-center justify-center shadow-xs"
                            title="ابحث في المتجر"
                        >
                            <Search className="w-5 h-5" />
                        </button>

                        {/* Dark Mode Toggle Button */}
                        <button
                            onClick={toggleDarkMode}
                            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 transition flex items-center justify-center shadow-xs"
                            title={isDark ? 'الوضع النهاري المريح' : 'الوضع الليلي الهادئ'}
                        >
                            {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-300" />}
                        </button>

                        {/* Direct POS / Dashboard Access Button */}
                        <button
                            onClick={onEnterApp}
                            className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl font-black text-xs shadow-md shadow-emerald-900/30 border border-emerald-400/30 transition transform hover:scale-105"
                            title="الدخول إلى لوحة التحكم ونظام الكاشير"
                        >
                            <Lock className="w-3.5 h-3.5 text-amber-300" />
                            <span className="hidden sm:inline">لوحة التحكم ⚙️</span>
                            <span className="sm:hidden text-[11px]">دخول 🔐</span>
                        </button>

                        {/* Cart Button */}
                        <button
                            onClick={() => setIsCartOpen(true)}
                            className="relative flex items-center gap-2 bg-slate-800 hover:bg-slate-750 border border-slate-700 hover:border-amber-400 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl transition group shadow-sm"
                        >
                            <div className="relative">
                                <ShoppingCart className="w-5 h-5 text-amber-400 group-hover:scale-110 transition" />
                                {cartTotalCount > 0 && (
                                    <span className="absolute -top-2.5 -right-2.5 bg-rose-600 text-white font-black text-[10px] w-5 h-5 rounded-full flex items-center justify-center shadow-md animate-bounce ring-2 ring-slate-900">
                                        {cartTotalCount}
                                    </span>
                                )}
                            </div>
                            <div className="hidden sm:block text-right leading-none">
                                <div className="text-[9px] text-slate-400">عربة التسوق</div>
                                <div className="text-xs font-black text-amber-400 font-mono mt-0.5">
                                    {cartSubtotal.toFixed(0)} ج.م
                                </div>
                            </div>
                        </button>

                    </div>

                </div>

                {/* Sub-Nav Bar */}
                <div className="bg-[#1E293B] text-slate-200 text-xs font-bold border-t border-slate-800 overflow-x-auto no-scrollbar shadow-inner">
                    <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between gap-6">
                        
                        {/* Quick category links */}
                        <div className="flex items-center gap-4 sm:gap-6 shrink-0">
                            <button
                                onClick={() => {
                                    setSelectedCategory('all');
                                    setSearchTerm('');
                                    scrollToCatalog();
                                }}
                                className={`flex items-center gap-1.5 hover:text-amber-400 transition ${
                                    selectedCategory === 'all' && !searchTerm ? 'text-amber-400 font-black' : ''
                                }`}
                            >
                                <span>☰</span>
                                <span>جميع الأقسام</span>
                            </button>

                            <button
                                onClick={() => {
                                    setSelectedCategory('all');
                                    setSortBy('discount');
                                    scrollToCatalog();
                                }}
                                className="flex items-center gap-1 text-rose-400 hover:text-rose-300 transition font-black"
                            >
                                <Flame className="w-3.5 h-3.5 fill-rose-500 text-rose-500 animate-pulse" />
                                <span>عروض اليوم الساخنة 🔥</span>
                            </button>

                            {categories.slice(0, 6).map(cat => (
                                <button
                                    key={cat.id}
                                    onClick={() => {
                                        setSelectedCategory(String(cat.id));
                                        scrollToCatalog();
                                    }}
                                    className={`hover:text-amber-400 transition whitespace-nowrap ${
                                        String(selectedCategory) === String(cat.id) ? 'text-amber-400 font-black' : 'text-slate-300'
                                    }`}
                                >
                                    {cat.name}
                                </button>
                            ))}
                        </div>

                        {/* Guarantee pill */}
                        <div className="hidden md:flex items-center gap-2 text-[11px] text-amber-300 font-bold shrink-0">
                            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                            <span>توصيل مجاني للطلبات فوق 200 ج.م لباب بيتك 🛵</span>
                        </div>

                    </div>
                </div>
            </header>

            {/* ==================================================== */}
            {/* 3. HERO SECTION (Mega Slider & Side Bento Grid)     */}
            {/* ==================================================== */}
            <section className="max-w-7xl mx-auto px-3 sm:px-6 pt-5 pb-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    
                    {/* Main Mega Carousel Slider */}
                    <div className="lg:col-span-8 relative rounded-3xl overflow-hidden shadow-xl min-h-[280px] sm:min-h-[360px] flex items-center bg-slate-900 group border border-slate-800">
                        {heroBanners.map((banner, idx) => (
                            <div
                                key={idx}
                                className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                                    idx === currentSlide ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                                }`}
                            >
                                <img
                                    src={banner.img}
                                    alt={banner.title}
                                    className="w-full h-full object-cover object-center transform scale-105 transition duration-1000 group-hover:scale-100"
                                />
                                <div className={`absolute inset-0 bg-gradient-to-r ${banner.bg} opacity-90 mix-blend-multiply`}></div>
                                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent"></div>

                                <div className="absolute inset-0 p-6 sm:p-10 flex flex-col justify-end text-white max-w-xl">
                                    <span className="inline-block bg-amber-400 text-slate-950 font-black text-xs px-3.5 py-1 rounded-full uppercase tracking-wider mb-2.5 self-start shadow-md">
                                        {banner.tag}
                                    </span>
                                    <h2 className="text-xl sm:text-3xl md:text-4xl font-black leading-tight mb-2.5 drop-shadow-md">
                                        {banner.title}
                                    </h2>
                                    <p className="text-xs sm:text-sm text-slate-200 mb-5 line-clamp-2 font-medium">
                                        تسوق الآن من أفضل تشكيلة بقالة وسوبر ماركت بأسعار الجملة المباشرة وتوصيل فوري لمنزلك.
                                    </p>
                                    <div className="flex items-center gap-3">
                                        <button
                                            onClick={scrollToCatalog}
                                            className="px-6 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-black text-xs sm:text-sm shadow-xl transition transform hover:scale-105 flex items-center gap-2"
                                        >
                                            <span>{banner.btn}</span>
                                            <ArrowLeft className="w-4 h-4" />
                                        </button>
                                        <div className="text-xs text-amber-300 font-bold flex items-center gap-1.5 bg-black/40 backdrop-blur-xs px-3 py-1.5 rounded-xl">
                                            <ShieldCheck className="w-4 h-4 text-emerald-400" />
                                            <span>جودة معتمدة 100%</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        ))}

                        {/* Slider Controls */}
                        <button
                            onClick={() => setCurrentSlide((currentSlide - 1 + heroBanners.length) % heroBanners.length)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition backdrop-blur-xs opacity-0 group-hover:opacity-100 shadow-lg"
                        >
                            <ChevronRight className="w-5 h-5" />
                        </button>
                        <button
                            onClick={() => setCurrentSlide((currentSlide + 1) % heroBanners.length)}
                            className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center transition backdrop-blur-xs opacity-0 group-hover:opacity-100 shadow-lg"
                        >
                            <ChevronLeft className="w-5 h-5" />
                        </button>

                        {/* Slider Dots */}
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex gap-2">
                            {heroBanners.map((_, i) => (
                                <button
                                    key={i}
                                    onClick={() => setCurrentSlide(i)}
                                    className={`h-2.5 rounded-full transition-all ${
                                        i === currentSlide ? 'w-8 bg-amber-400' : 'w-2.5 bg-white/50'
                                    }`}
                                />
                            ))}
                        </div>
                    </div>

                    {/* Side Promotional Deal Boxes */}
                    <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
                        
                        {/* Box 1: Flash Deal Countdown Box */}
                        <div className="bg-gradient-to-br from-rose-600 via-rose-700 to-red-800 rounded-3xl p-5 text-white relative overflow-hidden shadow-lg flex flex-col justify-between border border-rose-500/30">
                            <div className="flex items-center justify-between mb-3">
                                <span className="bg-white/20 backdrop-blur-xs text-white text-[10px] font-black px-3 py-1 rounded-full uppercase flex items-center gap-1.5 shadow-2xs">
                                    <Flame className="w-3.5 h-3.5 fill-amber-300 text-amber-300 animate-pulse" />
                                    <span>صفقة فلاش اليوم ⚡</span>
                                </span>
                                <div className="text-[11px] font-mono font-black bg-black/40 px-2.5 py-1 rounded-xl shadow-xs">
                                    ⏳ {String(timeLeft.hours).padStart(2, '0')}:{String(timeLeft.minutes).padStart(2, '0')}:{String(timeLeft.seconds).padStart(2, '0')}
                                </div>
                            </div>
                            <div>
                                <h3 className="font-black text-lg sm:text-xl text-white mb-1 leading-snug">
                                    {cms.hero_banner_2_title}
                                </h3>
                                <p className="text-xs text-rose-100 font-medium mb-3">
                                    {cms.hero_banner_2_desc}
                                </p>
                            </div>
                            <div className="flex items-center justify-between pt-3 border-t border-rose-400/40">
                                <span className="text-xs font-black text-amber-300">خصومات تصل 30% 🔥</span>
                                <button
                                    onClick={() => {
                                        setSortBy('discount');
                                        scrollToCatalog();
                                    }}
                                    className="px-4 py-1.5 bg-white text-rose-700 hover:bg-rose-50 font-black text-xs rounded-xl transition shadow-md"
                                >
                                    تسوق الآن
                                </button>
                            </div>
                        </div>

                        {/* Box 2: Express 30-min Delivery Box */}
                        <div className="bg-gradient-to-br from-slate-900 via-slate-950 to-[#0B0F19] rounded-3xl p-5 text-white shadow-lg flex flex-col justify-between border border-slate-800">
                            <div className="flex items-center justify-between mb-2">
                                <span className="bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-1 rounded-full flex items-center gap-1 shadow-xs">
                                    <Truck className="w-3.5 h-3.5" />
                                    <span>سوبر ماركت إكسبريس</span>
                                </span>
                                <span className="text-xs text-emerald-400 font-black">25 - 35 دقيقة ⚡</span>
                            </div>
                            <div>
                                <h3 className="font-black text-base sm:text-lg text-white mb-1">
                                    طلبك يوصلك طازج ومغلف لباب بيتك
                                </h3>
                                <p className="text-xs text-slate-400 mb-3">
                                    {cms.hero_banner_4_desc}
                                </p>
                            </div>
                            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                                <a
                                    href={`https://wa.me/${(cms.whatsapp_number || '201000000000').replace(/[^0-9]/g, '')}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl transition text-center flex items-center justify-center gap-2 shadow-md"
                                >
                                    <MessageCircle className="w-4 h-4" />
                                    <span>اطلب عبر واتساب مباشرة</span>
                                </a>
                            </div>
                        </div>

                    </div>

                </div>
            </section>

            {/* ==================================================== */}
            {/* 4. VISUAL CIRCULAR CATEGORIES (Noon Style)           */}
            {/* ==================================================== */}
            <section className="max-w-7xl mx-auto px-3 sm:px-6 mb-8">
                <div className="bg-white dark:bg-[#131B2E] rounded-3xl p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)] border border-slate-200/80 dark:border-slate-800/80 transition-colors">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <span className="text-xl">🛒</span>
                            <h3 className="font-black text-base sm:text-lg text-slate-900 dark:text-slate-100">تسوق حسب الأقسام</h3>
                        </div>
                        <span className="text-xs text-slate-400 font-semibold">اضغط للتصفية الفورية</span>
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-8 gap-3 sm:gap-4">
                        {categoryCircles.map(c => (
                            <button
                                key={c.id}
                                onClick={() => {
                                    setSelectedCategory(c.id);
                                    scrollToCatalog();
                                }}
                                className={`flex flex-col items-center gap-2 p-2.5 rounded-2xl transition-all group ${
                                    String(selectedCategory) === String(c.id)
                                        ? 'bg-amber-50 dark:bg-amber-950/40 ring-2 ring-amber-400 transform -translate-y-1 shadow-xs'
                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:-translate-y-1'
                                }`}
                            >
                                <div className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr ${c.color} flex items-center justify-center text-2xl sm:text-3xl shadow-sm transition group-hover:scale-110`}>
                                    {c.icon}
                                </div>
                                <span className={`text-[11px] sm:text-xs text-center font-bold truncate max-w-[85px] ${
                                    String(selectedCategory) === String(c.id)
                                        ? 'text-slate-950 dark:text-white font-black'
                                        : 'text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                                }`}>
                                    {c.name}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            </section>

            {/* ==================================================== */}
            {/* 5. FLASH DEALS SECTION (Amazon / Noon Flash Offers)  */}
            {/* ==================================================== */}
            {flashDeals.length > 0 && (
                <section className="max-w-7xl mx-auto px-3 sm:px-6 mb-8">
                    <div className="bg-white dark:bg-[#131B2E] rounded-3xl p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)] border border-rose-200/80 dark:border-rose-950/60 transition-colors">
                        
                        {/* Section Header with Countdown Timer */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-3">
                                <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center font-black shadow-xs">
                                    <Flame className="w-6 h-6 fill-rose-600 dark:fill-rose-400" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="font-black text-lg text-slate-900 dark:text-white">عروض الفلاش والصفقات الساخنة ⚡</h3>
                                        <span className="bg-rose-600 text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                                            خصم حتى 35%
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">كميات محدودة تنتهي بانتهاء الوقت أو نفاد الكمية</p>
                                </div>
                            </div>

                            {/* Timer Block */}
                            <div className="flex items-center gap-1.5 self-start sm:self-auto bg-slate-900 text-white px-3.5 py-1.5 rounded-2xl text-xs font-mono font-black shadow-md">
                                <span className="text-amber-400">ينتهي خلال:</span>
                                <span className="bg-slate-800 px-2 py-0.5 rounded text-amber-300">{String(timeLeft.hours).padStart(2, '0')}</span>
                                <span>:</span>
                                <span className="bg-slate-800 px-2 py-0.5 rounded text-amber-300">{String(timeLeft.minutes).padStart(2, '0')}</span>
                                <span>:</span>
                                <span className="bg-slate-800 px-2 py-0.5 rounded text-amber-300">{String(timeLeft.seconds).padStart(2, '0')}</span>
                            </div>
                        </div>

                        {/* Deals Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                            {flashDeals.map(product => {
                                const inCartItem = cart.find(c => c.id === product.id);
                                return (
                                    <div
                                        key={product.id}
                                        className="bg-white dark:bg-[#182238] rounded-2xl p-3 border border-slate-200/70 dark:border-slate-800 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.04)] hover:border-amber-400 hover:shadow-xl transition-all flex flex-col justify-between group"
                                    >
                                        <div>
                                            {/* Image with discount badge */}
                                            <div
                                                onClick={() => setQuickViewProduct(product)}
                                                className="relative aspect-square rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-900 mb-2.5 cursor-pointer"
                                            >
                                                <img
                                                    src={product.imageUrl || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80'}
                                                    alt={product.name}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                                    onError={(e) => {
                                                        e.target.src = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80';
                                                    }}
                                                />
                                                {product.discountPct > 0 && (
                                                    <span className="absolute top-2 right-2 bg-rose-600 text-white font-black text-[10px] px-2 py-0.5 rounded-md shadow-md">
                                                        وفر {product.discountPct}%
                                                    </span>
                                                )}
                                                <span className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                                    إكسبريس ⚡
                                                </span>
                                            </div>

                                            {/* Category & Title */}
                                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold mb-0.5 truncate">
                                                {product.category}
                                            </div>
                                            <h4
                                                onClick={() => setQuickViewProduct(product)}
                                                className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug mb-1 cursor-pointer hover:text-amber-500 transition-colors"
                                            >
                                                {product.name}
                                            </h4>

                                            {/* Rating */}
                                            <div className="flex items-center gap-1 text-amber-500 text-[11px] font-bold mb-2">
                                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                                <span>4.9</span>
                                                <span className="text-slate-400 dark:text-slate-500 font-normal text-[10px]">(+65 تقييم)</span>
                                            </div>
                                        </div>

                                        {/* Price & Add to Cart button */}
                                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                                            <div className="flex items-baseline gap-1.5 mb-2">
                                                <span className="font-black text-sm sm:text-base text-emerald-600 dark:text-emerald-400 font-mono">
                                                    {Number(product.price).toFixed(2)}
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-500">ج.م</span>
                                                {product.oldPrice && (
                                                    <span className="text-[10px] text-slate-400 dark:text-slate-500 line-through font-mono">
                                                        {Number(product.oldPrice).toFixed(2)}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Cart Button or Quantity Controls */}
                                            {inCartItem ? (
                                                <div className="flex items-center justify-between bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 rounded-xl p-1">
                                                    <button
                                                        onClick={() => updateQuantity(product.id, -1)}
                                                        className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 flex items-center justify-center font-black shadow-2xs"
                                                    >
                                                        <Minus className="w-3.5 h-3.5" />
                                                    </button>
                                                    <span className="font-black text-xs font-mono text-slate-900 dark:text-slate-100">
                                                        {inCartItem.quantity}
                                                    </span>
                                                    <button
                                                        onClick={() => updateQuantity(product.id, 1)}
                                                        className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-500 flex items-center justify-center font-black shadow-2xs"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => addToCart(product)}
                                                    className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs transition shadow-xs flex items-center justify-center gap-1.5"
                                                >
                                                    <ShoppingCart className="w-3.5 h-3.5" />
                                                    <span>أضف للعربة</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                    </div>
                </section>
            )}

            {/* ==================================================== */}
            {/* 6. MAIN E-COMMERCE PRODUCTS CATALOG                  */}
            {/* ==================================================== */}
            <section id="catalog-grid" className="max-w-7xl mx-auto px-3 sm:px-6 mb-12 scroll-mt-24">
                <div className="bg-white dark:bg-[#131B2E] rounded-3xl p-5 sm:p-6 shadow-[0_2px_12px_rgba(15,23,42,0.04)] border border-slate-200/80 dark:border-slate-800/80 transition-colors">
                    
                    {/* Catalog Header & Filters */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
                        <div>
                            <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                                <span>🛒</span>
                                <span>جميع منتجات السوبر ماركت</span>
                            </h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400 font-semibold mt-0.5">
                                إجمالي {filteredProducts.length} صنف متوفر للتوصيل الفوري الآن
                            </p>
                        </div>

                        {/* Controls Toolbar: Categories and Sorting */}
                        <div className="flex flex-wrap items-center gap-2.5">
                            
                            {/* Sort Dropdown */}
                            <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold">
                                <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                <span className="text-slate-500 dark:text-slate-400">الترتيب:</span>
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value)}
                                    className="bg-transparent text-slate-900 dark:text-slate-100 font-black outline-none cursor-pointer"
                                >
                                    <option value="featured">المميز والأكثر طلباً</option>
                                    <option value="discount">أعلى نسبة خصم 🔥</option>
                                    <option value="price-asc">السعر: من الأقل للأعلى</option>
                                    <option value="price-desc">السعر: من الأعلى للأقل</option>
                                </select>
                            </div>

                            {/* Reset filters button */}
                            {(selectedCategory !== 'all' || searchTerm || sortBy !== 'featured') && (
                                <button
                                    onClick={() => {
                                        setSelectedCategory('all');
                                        setSearchTerm('');
                                        setSortBy('featured');
                                    }}
                                    className="flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 bg-rose-50 dark:bg-rose-950/40 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 transition"
                                >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>إلغاء التصفية</span>
                                </button>
                            )}

                        </div>
                    </div>

                    {/* Products Grid */}
                    {loadingProducts ? (
                        <div className="py-20 text-center">
                            <div className="w-12 h-12 border-4 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
                            <p className="text-sm font-bold text-slate-600 dark:text-slate-400">جاري تحميل تشكيلة السوبر ماركت...</p>
                        </div>
                    ) : filteredProducts.length === 0 ? (
                        <div className="py-16 text-center bg-slate-50 dark:bg-slate-800/40 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800">
                            <div className="text-4xl mb-2">🔍</div>
                            <h4 className="font-black text-slate-800 dark:text-slate-200 text-base mb-1">لا توجد منتجات مطابقة للبحث</h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">جرب البحث بكلمات أخرى أو اختر قسماً مختلفاً</p>
                            <button
                                onClick={() => { setSearchTerm(''); setSelectedCategory('all'); }}
                                className="px-4 py-2 bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs rounded-xl transition"
                            >
                                عرض كل المنتجات
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4">
                            {filteredProducts.map(product => {
                                const inCartItem = cart.find(c => c.id === product.id);
                                return (
                                    <div
                                        key={product.id}
                                        className="bg-white dark:bg-[#182238] rounded-2xl p-3 border border-slate-200/70 dark:border-slate-800 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.04)] hover:border-amber-400 hover:shadow-xl transition-all flex flex-col justify-between group"
                                    >
                                        <div>
                                            {/* Product Image */}
                                            <div
                                                onClick={() => setQuickViewProduct(product)}
                                                className="relative aspect-square rounded-xl overflow-hidden bg-slate-50 dark:bg-slate-900 mb-2.5 cursor-pointer"
                                            >
                                                <img
                                                    src={product.imageUrl || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80'}
                                                    alt={product.name}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                                    onError={(e) => {
                                                        e.target.src = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80';
                                                    }}
                                                />
                                                {product.discountPct > 0 && (
                                                    <span className="absolute top-2 right-2 bg-rose-600 text-white font-black text-[10px] px-2 py-0.5 rounded-md shadow-xs">
                                                        وفر {product.discountPct}%
                                                    </span>
                                                )}
                                                {product.dealBadge && !product.discountPct && (
                                                    <span className="absolute top-2 right-2 bg-amber-500 text-white font-black text-[9px] px-1.5 py-0.5 rounded-md shadow-xs">
                                                        {product.dealBadge}
                                                    </span>
                                                )}
                                                <span className="absolute bottom-2 left-2 bg-black/60 backdrop-blur-xs text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                                                    إكسبريس ⚡
                                                </span>
                                            </div>

                                            {/* Category & Title */}
                                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-semibold mb-0.5 truncate">
                                                {product.category || 'بقالة عامة'}
                                            </div>
                                            <h4
                                                onClick={() => setQuickViewProduct(product)}
                                                className="font-bold text-xs sm:text-sm text-slate-800 dark:text-slate-100 line-clamp-2 leading-snug mb-1 cursor-pointer hover:text-amber-500 transition-colors"
                                            >
                                                {product.name}
                                            </h4>

                                            {/* Rating Stars */}
                                            <div className="flex items-center gap-1 text-amber-500 text-[10px] font-bold mb-2">
                                                <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                                                <span>4.9</span>
                                                <span className="text-slate-400 dark:text-slate-500 font-normal">({Math.floor(product.id * 3 + 12)})</span>
                                            </div>
                                        </div>

                                        {/* Price & Action */}
                                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                                            <div className="flex items-baseline gap-1.5 mb-2">
                                                <span className="font-black text-sm sm:text-base text-emerald-600 dark:text-emerald-400 font-mono">
                                                    {Number(product.price).toFixed(2)}
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-500">ج.م</span>
                                                {product.oldPrice && (
                                                    <span className="text-[10px] text-slate-400 dark:text-slate-500 line-through font-mono">
                                                        {Number(product.oldPrice).toFixed(2)}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Quantity or Add Button */}
                                            {inCartItem ? (
                                                <div className="flex items-center justify-between bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/60 rounded-xl p-1">
                                                    <button
                                                        onClick={() => updateQuantity(product.id, -1)}
                                                        className="w-7 h-7 rounded-lg bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-100 flex items-center justify-center font-black shadow-2xs"
                                                    >
                                                        <Minus className="w-3.5 h-3.5" />
                                                    </button>
                                                    <span className="font-black text-xs font-mono text-slate-900 dark:text-slate-100">
                                                        {inCartItem.quantity}
                                                    </span>
                                                    <button
                                                        onClick={() => updateQuantity(product.id, 1)}
                                                        className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-500 flex items-center justify-center font-black shadow-2xs"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => addToCart(product)}
                                                    className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs transition shadow-xs flex items-center justify-center gap-1.5"
                                                >
                                                    <ShoppingCart className="w-3.5 h-3.5" />
                                                    <span>أضف للعربة</span>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                </div>
            </section>

            {/* ==================================================== */}
            {/* 7. TRUST BADGES ROW                                  */}
            {/* ==================================================== */}
            <section className="max-w-7xl mx-auto px-3 sm:px-6 mb-12">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white dark:bg-[#131B2E] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-3 shadow-xs">
                        <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                            <Truck className="w-6 h-6" />
                        </div>
                        <div>
                            <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-white">توصيل فوري وسريع</h4>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">خلال 30 دقيقة لباب بيتك</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-[#131B2E] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-3 shadow-xs">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        <div>
                            <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-white">منتجات أصلية 100%</h4>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">جودة مضمونة وصلاحيات حديثة</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-[#131B2E] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-3 shadow-xs">
                        <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <Percent className="w-6 h-6" />
                        </div>
                        <div>
                            <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-white">أسعار الجملة والتوفير</h4>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">خصومات يومية مستمرة</p>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-[#131B2E] p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-3 shadow-xs">
                        <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 flex items-center justify-center shrink-0">
                            <MessageCircle className="w-6 h-6" />
                        </div>
                        <div>
                            <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-white">دعم وطلب فوري</h4>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold">تواصل مباشر عبر واتساب</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* ==================================================== */}
            {/* 8. PROFESSIONAL MULTI-COLUMN FOOTER                  */}
            {/* ==================================================== */}
            <footer className="bg-[#0B0F19] text-white pt-10 pb-6 border-t border-slate-800/90">
                <div className="max-w-7xl mx-auto px-4 sm:px-6">
                    
                    {/* Back to top button */}
                    <div className="text-center pb-8 border-b border-slate-800/80 mb-8">
                        <button
                            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                            className="text-xs font-bold text-slate-400 hover:text-amber-400 transition inline-flex items-center gap-1.5"
                        >
                            <span>العودة إلى أعلى الصفحة ⬆</span>
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
                        
                        {/* Col 1: Brand Info */}
                        <div>
                            <div className="flex items-center gap-2 mb-3">
                                <div className="w-8 h-8 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center font-black">
                                    <Store className="w-5 h-5" />
                                </div>
                                <h3 className="font-black text-base text-white">{cms.store_name}</h3>
                            </div>
                            <p className="text-xs text-slate-400 leading-relaxed mb-4">
                                متجرك الإلكتروني المتكامل للبقالة والمواد الغذائية والتموين المنزلي. جودة عالية وأسعار جملة وتوصيل فوري لباب البيت.
                            </p>
                            <div className="text-xs text-slate-300 space-y-1.5">
                                <div>📞 هاتف: <span className="font-mono text-amber-400 font-bold">{cms.phone_number}</span></div>
                                <div>💬 واتساب: <span className="font-mono text-emerald-400 font-bold">{cms.whatsapp_number}</span></div>
                            </div>
                        </div>

                        {/* Col 2: Categories */}
                        <div>
                            <h4 className="font-black text-sm text-white mb-3 border-b border-slate-800/80 pb-2">
                                الأقسام الرئيسية
                            </h4>
                            <ul className="text-xs text-slate-400 space-y-2 font-medium">
                                <li>• ألبان وأجبان وبيض طازج</li>
                                <li>• مياه وغازيات وعصائر مثلجة</li>
                                <li>• بسكوت وشيبس وسناكس</li>
                                <li>• مكرونة وأرز وبقوليات تموينية</li>
                                <li>• منظفات وعناية بالمنزل</li>
                            </ul>
                        </div>

                        {/* Col 3: Customer Care & Delivery */}
                        <div>
                            <h4 className="font-black text-sm text-white mb-3 border-b border-slate-800/80 pb-2">
                                خدمات التوصيل
                            </h4>
                            <ul className="text-xs text-slate-400 space-y-2 font-medium">
                                <li>• توصيل فوري خلال 25-30 دقيقة 🛵</li>
                                <li>• شحن مجاني للطلبات فوق 200 ج.م ⚡</li>
                                <li>• الدفع نقدياً عند الاستلام 💵</li>
                                <li>• تغليف آمن ومعقم للسلع الطازجة 📦</li>
                            </ul>
                        </div>

                        {/* Col 4: Staff & Admin Access */}
                        <div>
                            <h4 className="font-black text-sm text-white mb-3 border-b border-slate-800/80 pb-2">
                                إدارة النظام
                            </h4>
                            <p className="text-xs text-slate-400 mb-4">
                                مخصص للموظفين والكاشير والإدارة لتسجيل المبيعات وضبط المخزون وإدارة العروض.
                            </p>
                            <button
                                onClick={onEnterApp}
                                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs transition border border-emerald-400/30 flex items-center justify-center gap-2 shadow-md shadow-emerald-900/40"
                            >
                                <Lock className="w-4 h-4 text-amber-300" />
                                <span>دخول الموظفين والإدارة 🔐</span>
                            </button>
                        </div>

                    </div>

                    {/* Bottom Copyright */}
                    <div className="pt-6 border-t border-slate-800/80 text-center text-xs text-slate-500 font-bold flex flex-col sm:flex-row items-center justify-between gap-2">
                        <span>جميع الحقوق محفوظة © {new Date().getFullYear()} {cms.store_name}</span>
                        <span className="text-[11px] text-slate-500">نظام إدارة السوبر ماركت والمتجر الإلكتروني 2026</span>
                    </div>

                </div>
            </footer>

            {/* ==================================================== */}
            {/* 9. AMAZON / NOON CART SLIDE-OVER DRAWER             */}
            {/* ==================================================== */}
            {isCartOpen && (
                <div className="fixed inset-0 z-50 overflow-hidden">
                    <div
                        onClick={() => setIsCartOpen(false)}
                        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
                    />

                    <div className="fixed inset-y-0 left-0 max-w-full flex pl-0 sm:pl-10">
                        <div className="w-screen max-w-md bg-white dark:bg-[#131B2E] shadow-2xl flex flex-col justify-between">
                            
                            {/* Drawer Header */}
                            <div className="p-4 sm:p-5 bg-[#0F172A] text-white flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <ShoppingCart className="w-5 h-5 text-amber-400" />
                                    <h3 className="font-black text-base">عربة التسوق ({cartTotalCount} صنف)</h3>
                                </div>
                                <button
                                    onClick={() => setIsCartOpen(false)}
                                    className="p-1 rounded-lg text-slate-400 hover:text-white transition"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Drawer Body: Items list */}
                            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                {orderPlaced ? (
                                    <div className="py-20 text-center">
                                        <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-full flex items-center justify-center text-3xl mx-auto mb-3">
                                            ✓
                                        </div>
                                        <h4 className="font-black text-lg text-slate-900 dark:text-white mb-1">تم إرسال طلبك بنجاح!</h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">تم توجيه طلبك إلى الواتساب، سنتواصل معك للتأكيد والتوصيل فوراً.</p>
                                    </div>
                                ) : cart.length === 0 ? (
                                    <div className="py-20 text-center">
                                        <div className="text-5xl mb-3">🛒</div>
                                        <h4 className="font-black text-base text-slate-800 dark:text-slate-200 mb-1">سلة التسوق فارغة</h4>
                                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">أضف بعض المنتجات من السوبر ماركت للبدء</p>
                                        <button
                                            onClick={() => setIsCartOpen(false)}
                                            className="px-5 py-2 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs transition"
                                        >
                                            تصفح المنتجات
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        {/* Items */}
                                        <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {cart.map(item => (
                                                <div key={item.id} className="py-3 flex items-center gap-3">
                                                    <img
                                                        src={item.imageUrl}
                                                        alt={item.name}
                                                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-50 dark:bg-slate-900"
                                                    />
                                                    <div className="flex-1 min-w-0">
                                                        <h5 className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                                                            {item.name}
                                                        </h5>
                                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                                                            {item.price.toFixed(2)} ج.م / {item.unit}
                                                        </div>
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <div className="flex items-center border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-800">
                                                                <button
                                                                    onClick={() => updateQuantity(item.id, -1)}
                                                                    className="px-2 py-0.5 text-xs hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold"
                                                                >
                                                                    -
                                                                </button>
                                                                <span className="px-2 text-xs font-black font-mono text-slate-900 dark:text-slate-100">
                                                                    {item.quantity}
                                                                </span>
                                                                <button
                                                                    onClick={() => updateQuantity(item.id, 1)}
                                                                    className="px-2 py-0.5 text-xs hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold"
                                                                >
                                                                    +
                                                                </button>
                                                            </div>
                                                            <button
                                                                onClick={() => removeFromCart(item.id)}
                                                                className="text-slate-400 hover:text-rose-600 transition"
                                                                title="حذف"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                    <div className="text-left font-black text-sm text-emerald-600 dark:text-emerald-400 font-mono">
                                                        {(item.price * item.quantity).toFixed(2)} ج.م
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Checkout Customer Details Form */}
                                        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                                            <h4 className="font-black text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                                                <span>📍</span>
                                                <span>بيانات التوصيل للطلب:</span>
                                            </h4>
                                            <div>
                                                <input
                                                    type="text"
                                                    required
                                                    value={customerName}
                                                    onChange={(e) => setCustomerName(e.target.value)}
                                                    placeholder="الاسم بالكامل *"
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-amber-400"
                                                />
                                            </div>
                                            <div>
                                                <input
                                                    type="tel"
                                                    required
                                                    value={customerPhone}
                                                    onChange={(e) => setCustomerPhone(e.target.value)}
                                                    placeholder="رقم الهاتف للتواصل *"
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-amber-400 font-mono"
                                                />
                                            </div>
                                            <div>
                                                <input
                                                    type="text"
                                                    value={customerAddress}
                                                    onChange={(e) => setCustomerAddress(e.target.value)}
                                                    placeholder="العنوان بالتفصيل (الشارع، العمارة، الشقة)"
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-amber-400"
                                                />
                                            </div>
                                            <div>
                                                <input
                                                    type="text"
                                                    value={customerNotes}
                                                    onChange={(e) => setCustomerNotes(e.target.value)}
                                                    placeholder="ملاحظات إضافية (اختياري)"
                                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold outline-none focus:border-amber-400"
                                                />
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>

                            {/* Drawer Footer: Totals and Checkout CTA */}
                            {cart.length > 0 && !orderPlaced && (
                                <div className="p-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-3">
                                    <div className="space-y-1 text-xs">
                                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                            <span>المجموع الفرعي:</span>
                                            <span className="font-mono font-bold">{cartSubtotal.toFixed(2)} ج.م</span>
                                        </div>
                                        <div className="flex justify-between text-slate-600 dark:text-slate-400">
                                            <span>رسوم التوصيل:</span>
                                            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                                {deliveryFee === 0 ? 'مجاناً ⚡' : `${deliveryFee} ج.م`}
                                            </span>
                                        </div>
                                        {deliveryFee > 0 && (
                                            <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 p-1.5 rounded-xl text-center font-bold">
                                                أضف بـ {(200 - cartSubtotal).toFixed(0)} ج.م إضافية لتحصل على شحن مجاني! 🛵
                                            </div>
                                        )}
                                        <div className="flex justify-between text-slate-950 dark:text-white font-black text-sm pt-1 border-t border-slate-200 dark:border-slate-800">
                                            <span>الإجمالي النهائي:</span>
                                            <span className="font-mono text-base text-emerald-600 dark:text-emerald-400 font-black">{finalCartTotal.toFixed(2)} ج.م</span>
                                        </div>
                                    </div>

                                    {/* Instant WhatsApp Order Button */}
                                    <button
                                        onClick={handleSendWhatsAppOrder}
                                        className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-lg shadow-emerald-600/30 transition flex items-center justify-center gap-2"
                                    >
                                        <MessageCircle className="w-5 h-5" />
                                        <span>إرسال الطلب فوراً عبر واتساب 💬</span>
                                    </button>
                                </div>
                            )}

                        </div>
                    </div>
                </div>
            )}

            {/* ==================================================== */}
            {/* 10. DEDICATED FULL-SCREEN MOBILE SEARCH MODAL        */}
            {/* ==================================================== */}
            {isMobileSearchOpen && (
                <div className="fixed inset-0 z-50 bg-[#0F172A] text-white flex flex-col animate-fadeIn md:hidden">
                    <div className="p-3.5 border-b border-slate-800 flex items-center gap-2.5 bg-[#0B0F19]">
                        <button
                            onClick={() => setIsMobileSearchOpen(false)}
                            className="p-2 text-slate-300 hover:text-white rounded-xl bg-slate-800"
                        >
                            <ArrowRight className="w-5 h-5" />
                        </button>
                        <div className="flex-1 relative">
                            <input
                                autoFocus
                                type="text"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleExecuteSearch();
                                }}
                                placeholder="ابحث عن منتج، ماركة، شيبس، عصير..."
                                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-slate-400 outline-none font-semibold focus:border-amber-400"
                            />
                            {searchTerm && (
                                <button
                                    onClick={() => setSearchTerm('')}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                        <button
                            onClick={() => handleExecuteSearch()}
                            className="p-2.5 bg-amber-400 text-slate-950 rounded-xl font-black shadow-xs"
                        >
                            <Search className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="p-3 border-b border-slate-800 overflow-x-auto no-scrollbar flex items-center gap-2 bg-[#131926]">
                        <span className="text-[11px] text-slate-400 shrink-0 font-bold">اقتراحات:</span>
                        {['عروض اليوم', 'بسكوت', 'شيبس', 'ألبان', 'مياه', 'مكرونة', 'زيوت'].map(tag => (
                            <button
                                key={tag}
                                onClick={() => handleExecuteSearch(tag === 'عروض اليوم' ? '' : tag)}
                                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-full shrink-0 border border-slate-700"
                            >
                                {tag}
                            </button>
                        ))}
                    </div>

                    <div className="flex-1 overflow-y-auto p-3 divide-y divide-slate-800">
                        {searchTerm.trim() ? (
                            liveSearchResults.length === 0 ? (
                                <div className="py-16 text-center text-slate-400 text-xs font-bold">
                                    لا توجد منتجات مطابقة لـ "{searchTerm}"
                                </div>
                            ) : (
                                liveSearchResults.map(product => (
                                    <div
                                        key={product.id}
                                        onClick={() => {
                                            setQuickViewProduct(product);
                                            setIsMobileSearchOpen(false);
                                        }}
                                        className="py-3 flex items-center justify-between gap-3 cursor-pointer"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <img
                                                src={product.imageUrl || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=100&auto=format&fit=crop&q=80'}
                                                alt={product.name}
                                                className="w-12 h-12 rounded-xl object-cover border border-slate-700 bg-slate-800 shrink-0"
                                            />
                                            <div className="min-w-0">
                                                <h5 className="font-bold text-xs text-white truncate">{product.name}</h5>
                                                <span className="text-[10px] text-slate-400 font-medium">{product.category}</span>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <span className="font-black text-xs text-emerald-400 font-mono">
                                                {Number(product.price).toFixed(2)} ج.م
                                            </span>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    addToCart(product);
                                                }}
                                                className="px-3 py-1.5 bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-xs"
                                            >
                                                + أضف
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )
                        ) : (
                            <div className="py-12 text-center text-slate-400 text-xs font-bold">
                                ابدأ بكتابة اسم المنتج للبحث السريع في السوبر ماركت 🔍
                            </div>
                        )}
                    </div>

                    {searchTerm.trim() && (
                        <div className="p-3 bg-slate-900 border-t border-slate-800 text-center">
                            <button
                                onClick={() => handleExecuteSearch()}
                                className="w-full py-2.5 rounded-xl bg-amber-400 text-slate-950 font-black text-xs"
                            >
                                عرض جميع النتائج في المتجر ⬇
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* ==================================================== */}
            {/* 11. QUICK VIEW PRODUCT MODAL                         */}
            {/* ==================================================== */}
            {quickViewProduct && (
                <div className="fixed inset-0 z-50 overflow-hidden flex items-center justify-center p-4">
                    <div
                        onClick={() => setQuickViewProduct(null)}
                        className="absolute inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
                    />
                    <div className="relative bg-white dark:bg-[#131B2E] rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl z-10 animate-slideUp text-slate-900 dark:text-white overflow-hidden border border-slate-200 dark:border-slate-700">
                        <button
                            onClick={() => setQuickViewProduct(null)}
                            className="absolute top-4 left-4 p-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 transition"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 items-center pt-2">
                            <div className="relative aspect-square rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                <img
                                    src={quickViewProduct.imageUrl || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&auto=format&fit=crop&q=80'}
                                    alt={quickViewProduct.name}
                                    className="w-full h-full object-cover"
                                />
                                {quickViewProduct.discountPct > 0 && (
                                    <span className="absolute top-2 right-2 bg-rose-600 text-white font-black text-xs px-2.5 py-1 rounded-md shadow-md">
                                        خصم {quickViewProduct.discountPct}%
                                    </span>
                                )}
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-0.5 rounded-md">
                                        {quickViewProduct.category || 'بقالة عامة'}
                                    </span>
                                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1">
                                        {quickViewProduct.name}
                                    </h3>
                                    {quickViewProduct.barcode && (
                                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                            الباركود: {quickViewProduct.barcode}
                                        </div>
                                    )}
                                </div>

                                <div className="flex items-baseline gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                                    <span className="font-black text-2xl text-emerald-600 dark:text-emerald-400 font-mono">
                                        {Number(quickViewProduct.price).toFixed(2)}
                                    </span>
                                    <span className="text-xs font-bold text-slate-500">ج.م</span>
                                    {quickViewProduct.oldPrice && (
                                        <span className="text-xs text-slate-400 dark:text-slate-500 line-through font-mono">
                                            {Number(quickViewProduct.oldPrice).toFixed(2)} ج.م
                                        </span>
                                    )}
                                </div>

                                <div className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 rounded-xl font-bold flex items-center gap-1.5 border border-emerald-200 dark:border-emerald-800/60">
                                    <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                    <span>متوفر للتوصيل الفوري السريع خلال 30 دقيقة 🛵</span>
                                </div>

                                <div className="pt-2">
                                    <button
                                        onClick={() => {
                                            addToCart(quickViewProduct);
                                            setQuickViewProduct(null);
                                        }}
                                        className="w-full py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-sm shadow-md transition flex items-center justify-center gap-2"
                                    >
                                        <ShoppingCart className="w-4 h-4" />
                                        <span>إضافة إلى سلة التسوق 🛒</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ==================================================== */}
            {/* 12. MOBILE FLOATING CART BAR                         */}
            {/* ==================================================== */}
            {cart.length > 0 && !isCartOpen && (
                <div className="md:hidden fixed bottom-3 left-3 right-3 z-40 animate-slideUp">
                    <button
                        onClick={() => setIsCartOpen(true)}
                        className="w-full bg-[#0F172A] hover:bg-slate-900 border-2 border-amber-400 text-white p-3.5 rounded-2xl shadow-2xl flex items-center justify-between transition"
                    >
                        <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-xs shadow-sm">
                                {cartTotalCount}
                            </div>
                            <div className="text-right leading-tight">
                                <div className="text-xs font-black text-white">سلة التسوق</div>
                                <div className="text-[10px] text-slate-300">
                                    {cartTotalCount} أصناف في السلة
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-amber-400 font-mono">
                                {finalCartTotal.toFixed(0)} ج.م
                            </span>
                            <span className="bg-amber-400 text-slate-950 text-xs font-black px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1">
                                <span>إتمام</span>
                                <ArrowLeft className="w-3.5 h-3.5" />
                            </span>
                        </div>
                    </button>
                </div>
            )}

            {/* ==================================================== */}
            {/* 13. FLOATING TOAST NOTIFICATION                      */}
            {/* ==================================================== */}
            {toastMessage && (
                <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-black animate-slideUp border border-slate-700">
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>{toastMessage}</span>
                </div>
            )}

        </div>
    );
}
