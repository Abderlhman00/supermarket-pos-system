const { run, all } = require('./db');

async function migrate() {
    console.log('--- Running Migration: Units & Supermarket Categories ---');

    // 1. Check existing columns in products
    const cols = await all('PRAGMA table_info(products)');
    const colNames = cols.map(c => c.name);

    if (!colNames.includes('packaging_type')) {
        await run("ALTER TABLE products ADD COLUMN packaging_type TEXT DEFAULT 'علبة'");
        console.log('Added column: packaging_type');
    }
    if (!colNames.includes('units_per_box')) {
        await run("ALTER TABLE products ADD COLUMN units_per_box INTEGER DEFAULT 1");
        console.log('Added column: units_per_box');
    }
    if (!colNames.includes('box_cost_price')) {
        await run("ALTER TABLE products ADD COLUMN box_cost_price REAL DEFAULT 0.0");
        console.log('Added column: box_cost_price');
    }

    // 2. Update and insert modern Supermarket Categories
    // Check if we already have categories, update them or recreate
    const currentCats = await all('SELECT * FROM categories');
    console.log('Current categories count:', currentCats.length);

    const modernCategories = [
        { id: 1, name: 'بسكوتات وشيبسيات ومقرمشات', icon: 'Cookie', display_order: 1 },
        { id: 2, name: 'مياه وغازيات وعصائر', icon: 'CupSoda', display_order: 2 },
        { id: 3, name: 'ألبان وأجبان وبيض', icon: 'Milk', display_order: 3 },
        { id: 4, name: 'شوكولاتات وحلويات ومسليات', icon: 'Candy', display_order: 4 },
        { id: 5, name: 'مكرونة وأرز وبقوليات', icon: 'Wheat', display_order: 5 },
        { id: 6, name: 'معلبات وزيوت وصلصات', icon: 'Soup', display_order: 6 },
        { id: 7, name: 'منظفات ومناديل وعناية بالمنزل', icon: 'Sparkles', display_order: 7 },
        { id: 8, name: 'مخبوزات وسلع طازجة', icon: 'Apple', display_order: 8 }
    ];

    for (const cat of modernCategories) {
        const existing = await all('SELECT id FROM categories WHERE id = ?', [cat.id]);
        if (existing.length > 0) {
            await run('UPDATE categories SET name = ?, icon = ?, display_order = ? WHERE id = ?', [
                cat.name, cat.icon, cat.display_order, cat.id
            ]);
        } else {
            await run('INSERT INTO categories (id, name, icon, display_order) VALUES (?, ?, ?, ?)', [
                cat.id, cat.name, cat.icon, cat.display_order
            ]);
        }
    }
    console.log('Categories updated successfully with supermarket names!');
}

migrate()
    .then(() => {
        console.log('Migration finished successfully.');
        process.exit(0);
    })
    .catch(err => {
        console.error('Migration failed:', err);
        process.exit(1);
    });
