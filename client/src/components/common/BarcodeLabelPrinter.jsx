import React, { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Printer, X, Tag } from 'lucide-react';

export default function BarcodeLabelPrinter({ isOpen, onClose, product }) {
    const [copies, setCopies] = useState(1);
    const [showPrice, setShowPrice] = useState(true);
    const barcodeSvgRef = useRef(null);

    useEffect(() => {
        if (isOpen && product && barcodeSvgRef.current) {
            try {
                const codeToRender = product.barcode || product.internal_code || '20000001';
                JsBarcode(barcodeSvgRef.current, codeToRender, {
                    format: 'CODE128',
                    width: 1.8,
                    height: 45,
                    displayValue: true,
                    fontSize: 12,
                    font: 'Cairo',
                    margin: 4
                });
            } catch (err) {
                console.error('Barcode rendering error:', err);
            }
        }
    }, [isOpen, product]);

    if (!isOpen || !product) return null;

    const handlePrint = () => {
        window.print();
    };

    const codeToRender = product.barcode || product.internal_code;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col border border-slate-200">
                {/* Header (No print) */}
                <div className="flex items-center justify-between p-4 bg-slate-900 text-white no-print">
                    <div className="flex items-center gap-2">
                        <Tag className="w-5 h-5 text-emerald-400" />
                        <h3 className="font-bold text-base">طباعة ملصق الباركود (Sticker Label)</h3>
                    </div>
                    <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Print Options (No print) */}
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-700 no-print">
                    <div className="flex items-center gap-2">
                        <span>عدد الملصقات:</span>
                        <input
                            type="number"
                            min="1"
                            max="100"
                            value={copies}
                            onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-16 bg-white border border-slate-300 rounded px-2 py-1 text-center font-bold"
                        />
                    </div>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={showPrice}
                            onChange={(e) => setShowPrice(e.target.checked)}
                            className="rounded text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>إظهار سعر البيع</span>
                    </label>
                </div>

                {/* Printable Label Area */}
                <div className="p-6 flex flex-col items-center justify-center bg-slate-100 overflow-y-auto max-h-[350px]">
                    <div className="printable-area grid grid-cols-1 gap-4">
                        {Array.from({ length: copies }).map((_, idx) => (
                            <div
                                key={idx}
                                className="bg-white border-2 border-dashed border-slate-300 p-3 rounded-lg flex flex-col items-center justify-center w-64 text-center shadow-sm"
                                style={{ pageBreakInside: 'avoid' }}
                            >
                                <span className="font-extrabold text-sm text-slate-900 line-clamp-1">{product.name}</span>
                                {showPrice && (
                                    <span className="text-emerald-700 font-black text-lg my-0.5">
                                        {Number(product.selling_price).toFixed(2)} ج.م
                                    </span>
                                )}
                                <svg
                                    ref={idx === 0 ? barcodeSvgRef : (node) => {
                                        if (node) {
                                            try {
                                                JsBarcode(node, codeToRender, {
                                                    format: 'CODE128',
                                                    width: 1.8,
                                                    height: 45,
                                                    displayValue: true,
                                                    fontSize: 12,
                                                    font: 'Cairo',
                                                    margin: 4
                                                });
                                            } catch (e) {}
                                        }
                                    }}
                                    className="max-w-full"
                                ></svg>
                                <span className="text-[10px] text-slate-500">سوبر ماركت الهدى | صنع محلي</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Actions (No print) */}
                <div className="p-4 bg-white border-t border-slate-100 flex justify-end gap-3 no-print">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                    >
                        إلغاء
                    </button>
                    <button
                        onClick={handlePrint}
                        className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-xl text-sm font-bold shadow-md hover:shadow-lg transition-all"
                    >
                        <Printer className="w-4 h-4" />
                        <span>طباعة الآن ({copies})</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
