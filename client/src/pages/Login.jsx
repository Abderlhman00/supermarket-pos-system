import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ShoppingCart, Lock, User, AlertCircle, ArrowLeft } from 'lucide-react';

export default function Login({ onBackToLanding }) {
    const { login } = useAuth();
    const [username, setUsername] = useState('admin');
    const [password, setPassword] = useState('admin123');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await login(username, password);
            // After successful login, navigate to dashboard
            window.location.hash = 'dashboard';
        } catch (err) {
            setError(err.message || 'فشل تسجيل الدخول');
        } finally {
            setLoading(false);
        }
    };

    const quickFill = (u, p) => {
        setUsername(u);
        setPassword(p);
    };

    return (
        <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl -ml-20 -mb-20 pointer-events-none"></div>

            <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl p-8 border border-slate-200 relative z-10">
                {/* Brand Header */}
                <div className="flex flex-col items-center text-center mb-8">
                    <div className="bg-emerald-600 text-white p-4 rounded-2xl shadow-lg shadow-emerald-600/30 mb-4">
                        <ShoppingCart className="w-8 h-8" />
                    </div>
                    <h2 className="text-2xl font-black text-slate-900">سوبر ماركت إلي أحمد</h2>
                    <p className="text-xs text-slate-500 mt-1 font-medium">نظام الإدارة ونقاط البيع المتكامل (ERP & POS)</p>
                </div>

                {error && (
                    <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-rose-700 text-xs font-bold">
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">اسم المستخدم:</label>
                        <div className="relative">
                            <input
                                type="text"
                                required
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 pr-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all font-semibold"
                                placeholder="admin / cashier / manager"
                            />
                            <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">كلمة المرور:</label>
                        <div className="relative">
                            <input
                                type="password"
                                required
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 pr-10 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all font-semibold"
                                placeholder="••••••••"
                            />
                            <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-emerald-600/30 transition-all text-sm disabled:opacity-50 mt-2 flex items-center justify-center gap-2"
                    >
                        <span>{loading ? 'جاري التحقق...' : 'تسجيل الدخول'}</span>
                        <ArrowLeft className="w-4 h-4" />
                    </button>
                </form>

                {/* Quick Fill for Fast Testing */}
                <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                    <p className="text-[11px] font-bold text-slate-400 mb-2.5">حسابات تجريبية سريعة:</p>
                    <div className="grid grid-cols-3 gap-2">
                        <button
                            type="button"
                            onClick={() => quickFill('admin', 'admin123')}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold py-1.5 px-2 rounded-lg transition-colors"
                        >
                            مدير (Admin)
                        </button>
                        <button
                            type="button"
                            onClick={() => quickFill('cashier', 'cashier123')}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold py-1.5 px-2 rounded-lg transition-colors"
                        >
                            كاشير (Cashier)
                        </button>
                        <button
                            type="button"
                            onClick={() => quickFill('inventory', 'inv123')}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold py-1.5 px-2 rounded-lg transition-colors"
                        >
                            مخزن (Inv)
                        </button>
                    </div>

                    {onBackToLanding && (
                        <div className="mt-4 pt-4 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={onBackToLanding}
                                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 inline-flex items-center gap-1.5 transition-colors"
                            >
                                <span>الرجوع إلى صفحة المحل للعملاء</span>
                                <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
