import React, { useState } from 'react';
import { ShieldAlert, X, Check, Lock } from 'lucide-react';
import { api } from '../../services/api';

export default function ManagerPinModal({ isOpen, onClose, onSuccess, title = 'تصريح المدير مطلوب', message }) {
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!pin) {
            setError('يرجى إدخال رمز PIN');
            return;
        }

        setLoading(true);
        setError('');
        try {
            const res = await api.verifyPin(pin);
            if (res.success) {
                onSuccess(pin, res.authorizedBy);
                onClose();
            } else {
                setError(res.message || 'رمز PIN غير صالح');
            }
        } catch (err) {
            setError(err.message || 'رمز PIN غير صحيح');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between p-4 bg-amber-500 text-white">
                    <div className="flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-white" />
                        <h3 className="font-bold text-base">{title}</h3>
                    </div>
                    <button onClick={onClose} className="text-amber-100 hover:text-white p-1 rounded-lg">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
                    {message && (
                        <p className="text-xs text-slate-600 bg-amber-50 border border-amber-200 p-3 rounded-xl leading-relaxed">
                            {message}
                        </p>
                    )}

                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-bold text-slate-700">رمز PIN للمدير (4 أرقام):</label>
                        <div className="relative">
                            <input
                                type="password"
                                maxLength="6"
                                autoFocus
                                value={pin}
                                onChange={(e) => setPin(e.target.value)}
                                placeholder="••••"
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-center text-xl font-bold tracking-widest text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
                            />
                            <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3.5" />
                        </div>
                        {error && <span className="text-xs text-rose-600 font-semibold">{error}</span>}
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                        >
                            إلغاء
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-white px-5 py-2 rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50"
                        >
                            <Check className="w-4 h-4" />
                            <span>{loading ? 'جاري التحقق...' : 'تأكيد الصلاحية'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
