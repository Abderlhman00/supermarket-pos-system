#!/usr/bin/env node

/**
 * أداة توليد تراخيص البيع التجاري - خاصة بالمطور (عبد الرحمن)
 * Commercial License Key Generator Tool for Abdelrahman
 * 
 * طريقة الاستخدام:
 * node tools/keygen.js [اسم_المحل] [كود_الجهاز]
 * 
 * مثال:
 * node tools/keygen.js "سوبر ماركت الفهد" "AGY-84F2-99B1-E37C"
 */

const { generateLicenseKey, getMachineId } = require('../server/utils/licensing');

const args = process.argv.slice(2);
const storeName = args[0] || 'سوبر ماركت إلي أحمد';
const targetMachineId = args[1] || getMachineId();

console.log('\n========================================================');
console.log('🔑 أداة توليد تراخيص نظام السوبر ماركت التجاري (رخصة دائمة)');
console.log('========================================================');
console.log(`🏪 اسم المحل / العميل:   ${storeName}`);
console.log(`💻 كود جهاز العميل:      ${targetMachineId}`);
console.log('--------------------------------------------------------');

// 1. Generate store-specific key
const storeKey = generateLicenseKey(storeName, targetMachineId);
// 2. Generate universal machine key (works regardless of store name)
const universalKey = generateLicenseKey('UNIVERSAL', targetMachineId);

console.log(`✅ مفتاح الترخيص المخصص للمحل:\n👉  ${storeKey}\n`);
console.log(`🌐 مفتاح الترخيص العام للجهاز (شامل أي اسم محل):\n👉  ${universalKey}`);
console.log('--------------------------------------------------------');
console.log('💡 انسخ المفتاح أعلاه وأعطه للعميل لإدخاله في شاشة التفعيل.');
console.log('========================================================\n');
