const { run, get } = require('./db');

async function initStoreSettings() {
    try {
        await run(`
            CREATE TABLE IF NOT EXISTS store_settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('store_settings table created/verified.');

        const defaults = {
            'store_name': 'سوبر ماركت إلي أحمد',
            'store_subtitle': 'أسعار الجملة • جودة طازجة يومياً',
            'whatsapp_number': '201000000000',
            'phone_number': '01000000000',
            'top_ticker_text': '🔥 أقوى عروض التوفير الأسبوعية سارية الآن! • توصيل فوري وسريع لجميع المناطق المجاورة 🛵 • خصومات حصرية على باقات التموين الشهري • خضار ولحوم وألبان طازجة يومياً',
            'hero_banner_1_title': 'سوبر ماركت إلي أحمد يوفر بضائع طازجة كل يوم لأهالي المنطقة',
            'hero_banner_1_tag': 'عروض اليوم • خصومات تصل 30%',
            'hero_banner_1_btn': 'تصفح العروض الآن',
            'hero_banner_2_title': 'العرض الكبير!',
            'hero_banner_2_desc': 'باقات تموين أسبوعية بأسعار الجملة',
            'hero_banner_3_title': 'وجبتك أشهى مع لحوم ودواجن مضمونة 100%',
            'hero_banner_3_tag': 'قسم اللحوم والمصنعات الطازجة',
            'hero_banner_4_title': 'خصومات تصل 40%',
            'hero_banner_4_desc': 'عروض الفواكه والألبان الطازجة بأسعار الجملة',
            'delivery_title': 'نوصل طلبات البقالة والسوبر ماركت لجميع الشوارع والمناطق المجاورة!',
            'delivery_desc': 'طلبك يتم تعبئته وتغليفه بعناية تامة في أكياس مخصصة ونصلك في أسرع وقت دون تأخير.',
            'delivery_areas_count': '33+',
            'delivery_orders_count': '1600+',
            'delivery_speed_text': '25 دقيقة',
            'cashback_title': 'وفّر 20% كاش باك وباقات خصومات مستمرة مع طلباتك الشهرية!',
            'cashback_desc': 'اطلب تموين بيتك شهرياً من سوبر ماركت إلي أحمد واستفد من التوصيل المجاني وباقات الخصم الفورية.'
        };

        for (const [k, v] of Object.entries(defaults)) {
            const exists = await get('SELECT key FROM store_settings WHERE key = ?', [k]);
            if (!exists) {
                await run('INSERT INTO store_settings (key, value) VALUES (?, ?)', [k, v]);
            }
        }
        console.log('Default settings seeded successfully.');
        process.exit(0);
    } catch(e) {
        console.error(e);
        process.exit(1);
    }
}

initStoreSettings();
