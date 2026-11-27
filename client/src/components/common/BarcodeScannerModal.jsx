import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Camera, X, Loader2, ScanLine, Keyboard, AlertTriangle, RefreshCw, ZoomIn } from 'lucide-react';

// ─── Beep on success ────────────────────────────────────────────────────────
function beep() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.frequency.value = 1800;
        g.gain.setValueAtTime(0.35, ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.18);
        o.start(); o.stop(ctx.currentTime + 0.18);
    } catch {}
}

// ─── Image pre-processing variants (helps with difficult carton barcodes) ───
function processImage(imageElement, variant = 'original') {
    const canvas = document.createElement('canvas');
    let w = imageElement.naturalWidth || imageElement.width;
    let h = imageElement.naturalHeight || imageElement.height;

    // Scale up small images (minimum 1600px on longest side for cartons)
    const minPx = 1800;
    if (Math.max(w, h) < minPx) {
        const scale = minPx / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
    }

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    switch (variant) {
        case 'original':
            ctx.drawImage(imageElement, 0, 0, w, h);
            break;
        case 'contrast':
            ctx.filter = 'contrast(1.8)';
            ctx.drawImage(imageElement, 0, 0, w, h);
            break;
        case 'grayscale':
            ctx.filter = 'grayscale(100%) contrast(2.0)';
            ctx.drawImage(imageElement, 0, 0, w, h);
            break;
        case 'high-contrast':
            ctx.filter = 'grayscale(100%) contrast(3.0) brightness(1.1)';
            ctx.drawImage(imageElement, 0, 0, w, h);
            break;
        case 'invert':
            ctx.filter = 'grayscale(100%) invert(100%) contrast(2.5)';
            ctx.drawImage(imageElement, 0, 0, w, h);
            break;
        case '4x':
            // 4x upscale — helps with small/distant barcodes on cartons
            canvas.width = w * 2;
            canvas.height = h * 2;
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(imageElement, 0, 0, w * 2, h * 2);
            break;
        default:
            ctx.drawImage(imageElement, 0, 0, w, h);
    }
    return canvas;
}

// ─── Convert canvas to blob ──────────────────────────────────────────────────
function canvasToBlob(canvas, quality = 0.95) {
    return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
}

// ─── Load image from File ────────────────────────────────────────────────────
function loadImage(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
        img.onerror = reject;
        img.src = url;
    });
}

// ─── ZXing decoder (strongest for linear barcodes on cartons) ───────────────
async function tryZXing(canvas) {
    try {
        const { BrowserMultiFormatReader, DecodeHintType, BarcodeFormat } = await import('@zxing/library');
        const hints = new Map();
        hints.set(DecodeHintType.TRY_HARDER, true);
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [
            BarcodeFormat.EAN_13, BarcodeFormat.EAN_8,
            BarcodeFormat.CODE_128, BarcodeFormat.CODE_39,
            BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
            BarcodeFormat.ITF, BarcodeFormat.CODABAR,
            BarcodeFormat.DATA_MATRIX, BarcodeFormat.QR_CODE,
        ]);
        const reader = new BrowserMultiFormatReader(hints);
        const result = await reader.decodeFromCanvas(canvas);
        return result?.text || null;
    } catch { return null; }
}

// ─── html5-qrcode decoder ───────────────────────────────────────────────────
async function tryHtml5Qrcode(file) {
    try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
        const fmts = [
            Html5QrcodeSupportedFormats.EAN_13, Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.CODE_128, Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.UPC_A, Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.QR_CODE, Html5QrcodeSupportedFormats.ITF,
        ];
        let el = document.getElementById('__h5q_scanner__');
        if (!el) {
            el = document.createElement('div');
            el.id = '__h5q_scanner__';
            el.style.display = 'none';
            document.body.appendChild(el);
        }
        const sc = new Html5Qrcode('__h5q_scanner__', { formatsToSupport: fmts, verbose: false });
        const result = await sc.scanFile(file, false);
        return result || null;
    } catch { return null; }
}

// ─── Native BarcodeDetector ──────────────────────────────────────────────────
async function tryNative(canvas) {
    if (!('BarcodeDetector' in window)) return null;
    try {
        const supported = await window.BarcodeDetector.getSupportedFormats();
        const wanted = ['ean_13','ean_8','code_128','code_39','upc_a','upc_e','qr_code','itf','codabar'];
        const fmts = wanted.filter(f => supported.includes(f));
        if (fmts.length === 0) return null;
        const det = new window.BarcodeDetector({ formats: fmts });
        const res = await det.detect(canvas);
        return res.length > 0 ? res[0].rawValue : null;
    } catch { return null; }
}

// ─── Master scan function: tries all engines × all image variants ────────────
async function scanWithAllEngines(file) {
    const img = await loadImage(file);
    const variants = ['original', 'contrast', 'grayscale', 'high-contrast', '4x', 'invert'];

    for (const variant of variants) {
        const canvas = processImage(img, variant);

        // 1. ZXing (best for carton linear barcodes)
        const zxingResult = await tryZXing(canvas);
        if (zxingResult) return zxingResult;

        // 2. Native BarcodeDetector
        const nativeResult = await tryNative(canvas);
        if (nativeResult) return nativeResult;

        // 3. html5-qrcode (needs a File, so convert canvas back)
        if (variant === 'original' || variant === 'grayscale') {
            const blob = await canvasToBlob(canvas, 0.95);
            const variantFile = new File([blob], `${variant}.jpg`, { type: 'image/jpeg' });
            const h5Result = await tryHtml5Qrcode(variantFile);
            if (h5Result) return h5Result;
        }
    }
    return null;
}

// ─── Secure context check ────────────────────────────────────────────────────
const isSecureContext = window.isSecureContext ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

// ─── Main Component ──────────────────────────────────────────────────────────
export default function BarcodeScannerModal({ isOpen, onClose, onScanSuccess }) {
    const [mode, setMode] = useState('live');
    const [isProcessing, setIsProcessing] = useState(false);
    const [scanError, setScanError] = useState(null);
    const [manualCode, setManualCode] = useState('');
    const [cameraStarted, setCameraStarted] = useState(false);
    const [attemptCount, setAttemptCount] = useState(0);
    const [previewUrl, setPreviewUrl] = useState(null);

    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const animFrameRef = useRef(null);
    const detectorRef = useRef(null);
    const canvasRef = useRef(null);

    // ── Live camera ──────────────────────────────────────────────────────────
    const startLiveCamera = async () => {
        setScanError(null);
        setCameraStarted(false);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: 'environment',
                    width: { ideal: 1920, min: 1280 },
                    height: { ideal: 1080, min: 720 },
                    // Ask for autofocus if available
                    focusMode: { ideal: 'continuous' },
                    advanced: [{ torch: false }]
                }
            });
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
                setCameraStarted(true);
                startFrameScanning();
            }
        } catch (err) {
            console.error('Camera error:', err);
            setScanError('تعذّر فتح الكاميرا — جرّب وضع "تصوير"');
            setMode('photo');
        }
    };

    const stopLiveCamera = useCallback(() => {
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
        setCameraStarted(false);
    }, []);

    // ── Frame scanning (live mode) ────────────────────────────────────────────
    const startFrameScanning = async () => {
        // Build ZXing reader once for live frames
        try {
            const { BrowserMultiFormatReader, DecodeHintType, BarcodeFormat } = await import('@zxing/library');
            const hints = new Map();
            hints.set(DecodeHintType.TRY_HARDER, true);
            hints.set(DecodeHintType.POSSIBLE_FORMATS, [
                BarcodeFormat.EAN_13, BarcodeFormat.EAN_8,
                BarcodeFormat.CODE_128, BarcodeFormat.CODE_39,
                BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
                BarcodeFormat.ITF, BarcodeFormat.CODABAR,
                BarcodeFormat.QR_CODE,
            ]);
            detectorRef.current = new BrowserMultiFormatReader(hints);
        } catch {
            // fallback to native
            if ('BarcodeDetector' in window) {
                const supported = await window.BarcodeDetector.getSupportedFormats();
                const fmts = ['ean_13','ean_8','code_128','code_39','upc_a','upc_e','qr_code','itf']
                    .filter(f => supported.includes(f));
                detectorRef.current = { _native: true, _det: new window.BarcodeDetector({ formats: fmts }) };
            }
        }

        const scan = async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) {
                animFrameRef.current = requestAnimationFrame(scan);
                return;
            }
            try {
                let code = null;

                if (detectorRef.current?._native) {
                    const results = await detectorRef.current._det.detect(videoRef.current);
                    if (results.length > 0) code = results[0].rawValue;
                } else if (detectorRef.current) {
                    // ZXing live — draw frame to canvas
                    if (canvasRef.current) {
                        const c = canvasRef.current;
                        c.width = videoRef.current.videoWidth;
                        c.height = videoRef.current.videoHeight;
                        c.getContext('2d').drawImage(videoRef.current, 0, 0);
                        try {
                            const res = await detectorRef.current.decodeFromCanvas(c);
                            if (res?.text) code = res.text;
                        } catch {}
                    }
                }

                if (code) { handleSuccess(code); return; }
            } catch {}
            animFrameRef.current = requestAnimationFrame(scan);
        };
        animFrameRef.current = requestAnimationFrame(scan);
    };

    const handleSuccess = (code) => {
        stopLiveCamera();
        beep();
        if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
        setPreviewUrl(null);
        onScanSuccess(code.trim());
        onClose();
    };

    // ── Photo capture ─────────────────────────────────────────────────────────
    const handlePhoto = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        setIsProcessing(true);
        setScanError(null);

        // Show preview
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);

        try {
            const code = await scanWithAllEngines(file);
            if (code) {
                handleSuccess(code);
            } else {
                setAttemptCount(n => n + 1);
                setScanError('لم يُعثر على باركود — جرّب التصوير من زاوية مختلفة أو أقرب للباركود');
            }
        } catch {
            setScanError('خطأ في معالجة الصورة');
        } finally {
            setIsProcessing(false);
        }
    };

    // ── Effects ───────────────────────────────────────────────────────────────
    useEffect(() => {
        if (!isOpen) { stopLiveCamera(); setPreviewUrl(null); setScanError(null); return; }
        if (mode === 'live' && isSecureContext) startLiveCamera();
        return () => stopLiveCamera();
    }, [isOpen, mode]);

    if (!isOpen) return null;

    return (
        <div style={{position:'fixed',inset:0,zIndex:9999,display:'flex',alignItems:'flex-end',justifyContent:'center',background:'rgba(0,0,0,0.85)'}}>
            <div style={{background:'#fff',borderRadius:'24px 24px 0 0',width:'100%',maxWidth:520,display:'flex',flexDirection:'column',maxHeight:'92vh',overflow:'auto'}}>

                {/* Header */}
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'14px 20px',background:'#0f172a',color:'#fff',flexShrink:0,borderRadius:'24px 24px 0 0'}}>
                    <div style={{display:'flex',alignItems:'center',gap:10}}>
                        <ScanLine style={{width:20,height:20,color:'#34d399'}} />
                        <div>
                            <div style={{fontWeight:900,fontSize:14}}>مسح باركود المنتج</div>
                            <div style={{fontSize:11,color:'#94a3b8'}}>يدعم كرتونات الجملة وبارات الأسواق</div>
                        </div>
                    </div>
                    <button onClick={() => { stopLiveCamera(); setPreviewUrl(null); onClose(); }} style={{background:'none',border:'none',color:'#94a3b8',cursor:'pointer',padding:8}}>
                        <X style={{width:20,height:20}} />
                    </button>
                </div>

                {/* Mode Tabs */}
                {isSecureContext && (
                    <div style={{display:'flex',borderBottom:'1px solid #e2e8f0',background:'#f8fafc',flexShrink:0}}>
                        {[['live','📹 كاميرا مباشرة'],['photo','📸 تصوير وقراءة']].map(([m, label]) => (
                            <button key={m} onClick={() => { setScanError(null); setPreviewUrl(null); setMode(m); }}
                                style={{flex:1,padding:'11px 0',fontSize:13,fontWeight:700,border:'none',cursor:'pointer',
                                    borderBottom: mode===m ? '3px solid #10b981' : '3px solid transparent',
                                    color: mode===m ? '#065f46' : '#64748b',
                                    background: mode===m ? '#f0fdf4' : 'transparent'}}>
                                {label}
                            </button>
                        ))}
                    </div>
                )}

                <div style={{padding:16,display:'flex',flexDirection:'column',gap:14,overflowY:'auto'}}>

                    {/* ── LIVE MODE ── */}
                    {mode === 'live' && isSecureContext && (
                        <div>
                            <div style={{position:'relative',background:'#000',borderRadius:16,overflow:'hidden',minHeight:240,display:'flex',alignItems:'center',justifyContent:'center'}}>
                                <video ref={videoRef} autoPlay playsInline muted style={{width:'100%',borderRadius:16,display:cameraStarted?'block':'none'}} />
                                <canvas ref={canvasRef} style={{display:'none'}} />
                                {!cameraStarted && !scanError && (
                                    <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:10,color:'#94a3b8'}}>
                                        <Loader2 style={{width:36,height:36,animation:'spin 1s linear infinite'}} />
                                        <span style={{fontSize:13}}>جاري تشغيل الكاميرا...</span>
                                    </div>
                                )}
                                {/* Scan guide overlay */}
                                {cameraStarted && (
                                    <div style={{position:'absolute',inset:0,display:'flex',alignItems:'center',justifyContent:'center',pointerEvents:'none'}}>
                                        <div style={{position:'relative',width:'75%',height:'40%'}}>
                                            <div style={{position:'absolute',inset:0,border:'2px solid #34d399',borderRadius:10,boxShadow:'0 0 0 2000px rgba(0,0,0,0.45)'}} />
                                            {/* Animated scan line */}
                                            <div style={{position:'absolute',left:4,right:4,top:'50%',height:2,background:'rgba(52,211,153,0.8)',animation:'scanline 1.5s ease-in-out infinite'}} />
                                        </div>
                                    </div>
                                )}
                            </div>
                            {cameraStarted && (
                                <p style={{textAlign:'center',fontSize:12,color:'#6b7280',marginTop:8}}>
                                    📦 وجّه الكاميرا على باركود الكرتونة — سيُقرأ تلقائياً
                                </p>
                            )}
                        </div>
                    )}

                    {/* ── PHOTO MODE ── */}
                    {(mode === 'photo' || !isSecureContext) && (
                        <div style={{display:'flex',flexDirection:'column',gap:10}}>

                            {/* Preview of taken photo */}
                            {previewUrl && !isProcessing && (
                                <div style={{borderRadius:12,overflow:'hidden',border:'2px solid #e2e8f0',position:'relative'}}>
                                    <img src={previewUrl} alt="preview" style={{width:'100%',display:'block',maxHeight:200,objectFit:'cover'}} />
                                    <div style={{position:'absolute',top:8,right:8,background:'rgba(0,0,0,0.6)',color:'#fff',fontSize:11,padding:'3px 8px',borderRadius:8,fontWeight:700}}>
                                        آخر صورة
                                    </div>
                                </div>
                            )}

                            <input
                                id="barcode-photo-input"
                                type="file"
                                accept="image/*"
                                capture="environment"
                                onChange={handlePhoto}
                                disabled={isProcessing}
                                style={{display:'none'}}
                            />
                            <label htmlFor="barcode-photo-input" style={{
                                display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',
                                gap:12,minHeight:150,borderRadius:16,border:'2px dashed',
                                borderColor: isProcessing ? '#cbd5e1' : '#6ee7b7',
                                background: isProcessing ? '#f1f5f9' : '#ecfdf5',
                                cursor: isProcessing ? 'wait' : 'pointer',padding:16,textAlign:'center',userSelect:'none'
                            }}>
                                {isProcessing ? (
                                    <>
                                        <Loader2 style={{width:40,height:40,color:'#10b981',animation:'spin 1s linear infinite'}} />
                                        <div>
                                            <div style={{fontWeight:900,color:'#374151',fontSize:15}}>جاري تحليل الباركود...</div>
                                            <div style={{fontSize:11,color:'#6b7280',marginTop:4}}>يجرب أكثر من طريقة للقراءة</div>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div style={{width:60,height:60,background:attemptCount > 0 ? '#f59e0b' : '#10b981',borderRadius:16,display:'flex',alignItems:'center',justifyContent:'center',transition:'background 0.3s'}}>
                                            {attemptCount > 0 ? <RefreshCw style={{width:28,height:28,color:'#fff'}} /> : <Camera style={{width:30,height:30,color:'#fff'}} />}
                                        </div>
                                        <div>
                                            <div style={{fontWeight:900,fontSize:16,color: attemptCount > 0 ? '#92400e' : '#065f46'}}>
                                                {attemptCount > 0 ? '📸 صوّر مرة ثانية (من أقرب)' : 'اضغط لتصوير الباركود 📸'}
                                            </div>
                                            <div style={{fontSize:12,color:'#6b7280',marginTop:6}}>صوّر خطوط الباركود على الكرتونة أو العبوة</div>
                                        </div>
                                    </>
                                )}
                            </label>

                            {/* Tips for carton barcodes */}
                            <div style={{background:'#fffbeb',border:'1px solid #fde68a',borderRadius:12,padding:12,fontSize:12,color:'#78350f',lineHeight:1.8}}>
                                <div style={{fontWeight:700,marginBottom:4}}>💡 نصائح لقراءة باركود الكرتونات:</div>
                                <div>• اقترب أكثر — الباركود يملأ كل الشاشة تقريباً</div>
                                <div>• تأكد من الإضاءة الجيدة — ابتعد عن الظل</div>
                                <div>• صوّر الباركود مستقيم (مش بزاوية)</div>
                                <div>• لو السطح لامع، صوّر من جانب قليلاً</div>
                            </div>
                        </div>
                    )}

                    {/* Error */}
                    {scanError && (
                        <div style={{background:'#fef2f2',border:'1px solid #fecaca',borderRadius:12,padding:12,display:'flex',gap:8,alignItems:'flex-start'}}>
                            <AlertTriangle style={{width:16,height:16,color:'#dc2626',flexShrink:0,marginTop:2}} />
                            <span style={{fontSize:12,color:'#b91c1c',lineHeight:1.6}}>{scanError}</span>
                        </div>
                    )}

                    {/* Divider */}
                    <div style={{display:'flex',alignItems:'center',gap:10}}>
                        <div style={{flex:1,height:1,background:'#e2e8f0'}} />
                        <span style={{fontSize:11,color:'#94a3b8',display:'flex',alignItems:'center',gap:4}}>
                            <Keyboard style={{width:11,height:11}} /> أو اكتب يدوياً
                        </span>
                        <div style={{flex:1,height:1,background:'#e2e8f0'}} />
                    </div>

                    {/* Manual Input */}
                    <form onSubmit={e => { e.preventDefault(); if(manualCode.trim()){ beep(); onScanSuccess(manualCode.trim()); setManualCode(''); onClose(); }}} style={{display:'flex',gap:8}}>
                        <input
                            type="text"
                            inputMode="numeric"
                            placeholder="اكتب رقم الباركود هنا..."
                            value={manualCode}
                            onChange={e => setManualCode(e.target.value)}
                            style={{flex:1,border:'1px solid #cbd5e1',borderRadius:12,padding:'10px 14px',fontSize:14,fontWeight:700,direction:'ltr',outline:'none',background:'#fff'}}
                            dir="ltr"
                        />
                        <button type="submit" disabled={!manualCode.trim()}
                            style={{background:manualCode.trim()?'#059669':'#cbd5e1',color:'#fff',border:'none',borderRadius:12,padding:'10px 18px',fontSize:14,fontWeight:700,cursor:manualCode.trim()?'pointer':'default'}}>
                            تأكيد
                        </button>
                    </form>
                    <div style={{height:4}} />
                </div>
            </div>

            <style>{`
                @keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
                @keyframes scanline {
                    0%   { transform: translateY(-30px); opacity: 0.4; }
                    50%  { opacity: 1; }
                    100% { transform: translateY(30px); opacity: 0.4; }
                }
            `}</style>
        </div>
    );
}
