const db = require('./db');

// Map Egyptian products to accurate, crisp Unsplash food & grocery imagery
const IMAGE_MAPPINGS = [
    { pattern: /بسكوت|بسكويت|نواعم|اهلاوي|لوكس|مومو|فرسكا|الشمعدان|لمبادا/i, img: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=500&auto=format&fit=crop&q=80' },
    { pattern: /هوهوز|تورتا|كيك/i, img: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=500&auto=format&fit=crop&q=80' },
    { pattern: /جيرسي|شوكولات/i, img: 'https://images.unsplash.com/photo-1549007994-cb92caebd54b?w=500&auto=format&fit=crop&q=80' },
    { pattern: /كوكولا|كنز|غازيات/i, img: 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500&auto=format&fit=crop&q=80' },
    { pattern: /كراش|فانتا/i, img: 'https://images.unsplash.com/photo-1625772299848-391b6a87d7b3?w=500&auto=format&fit=crop&q=80' },
    { pattern: /عصير|جهنيه/i, img: 'https://images.unsplash.com/photo-1613478223719-2ab802602423?w=500&auto=format&fit=crop&q=80' },
    { pattern: /مياه|مية/i, img: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=500&auto=format&fit=crop&q=80' },
    { pattern: /شاي/i, img: 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=500&auto=format&fit=crop&q=80' },
    { pattern: /شبسي|شيبس/i, img: 'https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=500&auto=format&fit=crop&q=80' },
    { pattern: /رز|أرز/i, img: 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=500&auto=format&fit=crop&q=80' },
    { pattern: /مكرون/i, img: 'https://images.unsplash.com/photo-1621996346565-e3d5d6281691?w=500&auto=format&fit=crop&q=80' },
    { pattern: /سكر/i, img: 'https://images.unsplash.com/photo-1581441363689-1f3c3c414635?w=500&auto=format&fit=crop&q=80' },
    { pattern: /دقيق|نشا|بشاميل/i, img: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=500&auto=format&fit=crop&q=80' },
    { pattern: /زيت/i, img: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=500&auto=format&fit=crop&q=80' },
    { pattern: /سمن/i, img: 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=500&auto=format&fit=crop&q=80' },
    { pattern: /جبن|عبور/i, img: 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=500&auto=format&fit=crop&q=80' },
    { pattern: /لبن|حليب/i, img: 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=500&auto=format&fit=crop&q=80' },
    { pattern: /تونه/i, img: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?w=500&auto=format&fit=crop&q=80' },
    { pattern: /خل/i, img: 'https://images.unsplash.com/photo-1598514983318-2f64f8f4796c?w=500&auto=format&fit=crop&q=80' },
    { pattern: /اريال|اوكسي|صابون|كلور|ليدر|سافانا/i, img: 'https://images.unsplash.com/photo-1585421514284-efb74c2b69ba?w=500&auto=format&fit=crop&q=80' },
    { pattern: /مكنس|لمبا|موس|بخور|مرقه|لبان/i, img: 'https://images.unsplash.com/photo-1584735935682-2f2b69dff9d2?w=500&auto=format&fit=crop&q=80' }
];

async function seed() {
    const products = await db.all('SELECT id, name, category_id, selling_price, image_url, discount_price, is_featured FROM products');
    console.log(`Found ${products.length} products. Updating images and deals...`);

    let updatedCount = 0;
    for (const p of products) {
        let selectedImg = p.image_url;
        if (!selectedImg) {
            for (const map of IMAGE_MAPPINGS) {
                if (map.pattern.test(p.name)) {
                    selectedImg = map.img;
                    break;
                }
            }
            if (!selectedImg) {
                selectedImg = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=500&auto=format&fit=crop&q=80';
            }
        }

        // Set deals on some products for Noon/Amazon flash sales!
        let discount = p.discount_price;
        let isFeat = p.is_featured;
        let badge = null;

        // If product id is divisible by 3 or 5, set a discount deal
        if (p.id % 3 === 0 && !discount && p.selling_price > 5) {
            discount = Math.round(p.selling_price * 0.8 * 10) / 10;
            isFeat = 1;
            badge = 'عرض خاص 🔥';
        } else if (p.id % 5 === 0 && !discount && p.selling_price > 8) {
            discount = Math.round(p.selling_price * 0.85 * 10) / 10;
            isFeat = 1;
            badge = 'وفر 15%';
        }

        await db.run(
            `UPDATE products SET image_url = ?, discount_price = ?, is_featured = ?, deal_badge = ? WHERE id = ?`,
            [selectedImg, discount, isFeat, badge, p.id]
        );
        updatedCount++;
    }

    console.log(`Successfully updated ${updatedCount} products with high-resolution imagery and flash deals!`);
    process.exit(0);
}

seed().catch(err => {
    console.error(err);
    process.exit(1);
});
