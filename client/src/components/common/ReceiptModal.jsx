import React, { useState } from 'react';
import { Printer, X, CheckCircle2, MessageCircle, Share2, Smartphone } from 'lucide-react';

export default function ReceiptModal({ isOpen, onClose, sale, items = [] }) {
    if (!isOpen || !sale) return null;

    const [customPhone, setCustomPhone] = useState(sale.customer_phone || '');
    const [showPhonePrompt, setShowPhonePrompt] = useState(false);

    const handlePrint = () => {
        window.print();
    };

    const handleSendWhatsApp = (targetPhone = '') => {
        const phone = (targetPhone || customPhone || sale.customer_phone || '').replace(/[^0-9]/g, '');
        
        let msg = `🧾 *إيصال شراء إلكتروني - سوبر ماركت إلي أحمد*\n`;
        msg += `--------------------------------------\n`;
        msg += `📄 *رقم الفاتورة:* ${sale.invoice_number || sale.invoiceNumber || '---'}\n`;
        msg += `📅 *التاريخ:* ${new Date(sale.sale_date || Date.now()).toLocaleDateString('ar-EG')} - ${new Date(sale.sale_date || Date.now()).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}\n`;
        if (sale.cashier_name) {
            msg += `👤 *الكاشير:* ${sale.cashier_name}\n`;
        }
        if (sale.customer_name) {
            msg += `👥 *العميل:* ${sale.customer_name}\n`;
        }
        msg += `--------------------------------------\n`;
        msg += `🛒 *الأصناف:*\n`;

        items.forEach((item, idx) => {
            const name = item.name || item.product_name || 'صنف';
            const qty = item.qty || item.quantity || 1;
            const price = Number(item.unitPrice || item.unit_price || 0).toFixed(2);
            const total = Number(item.lineTotal || item.subtotal || 0).toFixed(2);
            msg += `${idx + 1}. ${name} × ${qty} = ${total} ج.م\n`;
        });

        msg += `--------------------------------------\n`;
        msg += `💵 *المجموع:* ${Number(sale.subtotal || sale.totalAmount || 0).toFixed(2)} ج.م\n`;
        if (sale.discount > 0) {
            msg += `🎁 *الخصم:* -${Number(sale.discount).toFixed(2)} ج.م\n`;
        }
        msg += `💰 *الصافي المطلوب:* ${Number(sale.total_amount || sale.totalAmount || 0).toFixed(2)} ج.م\n`;
        msg += `✅ *المدفوع:* ${Number(sale.paid_amount !== undefined ? sale.paid_amount : sale.paid || 0).toFixed(2)} ج.م\n`;
        
        const remaining = Number(sale.remaining_amount !== undefined ? sale.remaining_amount : sale.remaining || 0);
        if (remaining > 0) {
            msg += `⏳ *المتبقي (آجل):* ${remaining.toFixed(2)} ج.م\n`;
        }
        msg += `--------------------------------------\n`;
        msg += `🙏 *شكرًا لتسوقكم معنا من سوبر ماركت إلي أحمد!*\n`;
        msg += `📞 خدمة العملاء: 01011112222`;

        const encoded = encodeURIComponent(msg);
        const url = phone ? `https://wa.me/${phone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
        window.open(url, '_blank');
        setShowPhonePrompt(false);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden flex flex-col border border-slate-200">
                {/* Header (No print) */}
                <div className="flex items-center justify-between p-4 bg-slate-900 text-white no-print">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                        <h3 className="font-bold text-base">فاتورة البيع - تم بنجاح</h3>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Receipt Thermal Area */}
                <div className="p-4 bg-slate-50 overflow-y-auto max-h-[480px] flex justify-center">
                    <div
                        className="printable-area bg-white p-4 w-72 rounded-lg border border-slate-200 shadow-sm text-slate-900 font-mono text-xs leading-relaxed"
                        style={{ fontFamily: 'monospace, "Cairo"' }}
                    >
                        {/* Store Brand */}
                        <div className="text-center pb-2 border-b border-dashed border-slate-400">
                            <h2 className="font-black text-base tracking-wider">سوبر ماركت إلي أحمد</h2>
                            <p className="text-[11px] text-slate-600">خدمة عملاء: 01011112222</p>
                            <p className="text-[10px] text-slate-500">القاهرة - شارع الجمهورية</p>
                        </div>

                        {/* Meta */}
                        <div className="py-2 border-b border-dashed border-slate-400 text-[11px] space-y-0.5">
                            <div className="flex justify-between">
                                <span>رقم الفاتورة:</span>
                                <span className="font-bold">{sale.invoice_number || sale.invoiceNumber}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>التاريخ:</span>
                                <span>{new Date(sale.sale_date || Date.now()).toLocaleDateString('ar-EG')} {new Date(sale.sale_date || Date.now()).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            {sale.cashier_name && (
                                <div className="flex justify-between">
                                    <span>الكاشير:</span>
                                    <span>{sale.cashier_name}</span>
                                </div>
                            )}
                            {sale.customer_name && (
                                <div className="flex justify-between font-bold text-slate-800">
                                    <span>العميل:</span>
                                    <span>{sale.customer_name}</span>
                                </div>
                            )}
                        </div>

                        {/* Items Table */}
                        <div className="py-2 border-b border-dashed border-slate-400">
                            <table className="w-full text-right text-[11px]">
                                <thead>
                                    <tr className="border-b border-slate-300 text-slate-600">
                                        <th className="py-1">الصنف</th>
                                        <th className="py-1 text-center">الكمية</th>
                                        <th className="py-1 text-left">السعر</th>
                                        <th className="py-1 text-left">الإجمالي</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((item, idx) => (
                                        <tr key={idx} className="border-b border-slate-100">
                                            <td className="py-1 font-semibold">{item.name || item.product_name}</td>
                                            <td className="py-1 text-center font-bold">{item.qty || item.quantity}</td>
                                            <td className="py-1 text-left">{Number(item.unitPrice || item.unit_price).toFixed(2)}</td>
                                            <td className="py-1 text-left font-bold">{Number(item.lineTotal || item.subtotal).toFixed(2)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {/* Totals */}
                        <div className="py-2 border-b border-dashed border-slate-400 space-y-1 text-[11px]">
                            <div className="flex justify-between">
                                <span>المجموع:</span>
                                <span>{Number(sale.subtotal || sale.totalAmount).toFixed(2)} ج.م</span>
                            </div>
                            {sale.discount > 0 && (
                                <div className="flex justify-between text-rose-600">
                                    <span>الخصم:</span>
                                    <span>-{Number(sale.discount).toFixed(2)} ج.م</span>
                                </div>
                            )}
                            <div className="flex justify-between font-black text-sm border-t border-slate-300 pt-1 text-slate-900">
                                <span>الصافي المطلوب:</span>
                                <span>{Number(sale.total_amount || sale.totalAmount).toFixed(2)} ج.م</span>
                            </div>
                            <div className="flex justify-between text-slate-700">
                                <span>المدفوع:</span>
                                <span>{Number(sale.paid_amount !== undefined ? sale.paid_amount : sale.paid).toFixed(2)} ج.م</span>
                            </div>
                            {(sale.remaining_amount > 0 || sale.remaining > 0) && (
                                <div className="flex justify-between text-rose-700 font-bold bg-rose-50 p-1 rounded">
                                    <span>المتبقي (آجل):</span>
                                    <span>{Number(sale.remaining_amount !== undefined ? sale.remaining_amount : sale.remaining).toFixed(2)} ج.م</span>
                                </div>
                            )}
                            {sale.due_date && (
                                <div className="flex justify-between text-amber-700 text-[10px]">
                                    <span>تاريخ الاستحقاق:</span>
                                    <span>{sale.due_date}</span>
                                </div>
                            )}
                        </div>

                        {/* Footer Note */}
                        <div className="text-center pt-3 text-[10px] text-slate-500">
                            <p>شكرًا لزيارتكم! نسعد بخدمتكم دائمًا</p>
                            <p>البضاعة المباعة ترد وتستبدل خلال 14 يوماً بالفاتورة</p>
                        </div>
                    </div>
                </div>

                {/* Actions (No print) */}
                <div className="p-4 bg-white border-t border-slate-100 flex flex-col gap-2.5 no-print">
                    {showPhonePrompt ? (
                        <div className="flex items-center gap-2 p-2 bg-slate-50 border border-slate-200 rounded-xl">
                            <input
                                type="tel"
                                placeholder="رقم واتساب العميل (مثال: 01012345678)"
                                value={customPhone}
                                onChange={(e) => setCustomPhone(e.target.value)}
                                className="flex-1 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-mono outline-none focus:border-emerald-500"
                                autoFocus
                            />
                            <button
                                onClick={() => handleSendWhatsApp(customPhone)}
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-black"
                            >
                                إرسال
                            </button>
                            <button
                                onClick={() => setShowPhonePrompt(false)}
                                className="px-2 py-1.5 text-slate-400 hover:text-slate-600 text-xs"
                            >
                                إلغاء
                            </button>
                        </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2">
                        <button
                            onClick={() => {
                                if (sale.customer_phone) {
                                    handleSendWhatsApp(sale.customer_phone);
                                } else {
                                    setShowPhonePrompt(true);
                                }
                            }}
                            className="flex-1 flex items-center justify-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 px-3 py-2 rounded-xl text-xs font-black transition-all shadow-2xs"
                            title="إرسال فاتورة إلكترونية بصيغة 2026 عبر واتساب"
                        >
                            <MessageCircle className="w-4 h-4 text-emerald-600" />
                            <span>فاتورة واتساب 💬</span>
                        </button>

                        <button
                            onClick={handlePrint}
                            className="flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-black shadow-md hover:shadow-lg transition-all"
                        >
                            <Printer className="w-4 h-4 text-amber-400" />
                            <span>طباعة إيصال</span>
                        </button>

                        <button
                            onClick={onClose}
                            className="px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-xl"
                        >
                            إغلاق
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
