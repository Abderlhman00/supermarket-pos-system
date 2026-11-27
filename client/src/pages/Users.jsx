import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { UserCheck, Plus, Shield, Phone, Lock, X, Check, Edit2, Trash2, Power, AlertTriangle, Key } from 'lucide-react';

export default function Users() {
    const { user: currentUser } = useAuth();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);

    // Create Modal
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [createForm, setCreateForm] = useState({
        username: '',
        password: '',
        fullName: '',
        role: 'cashier',
        pinCode: '',
        phone: ''
    });

    // Edit Modal
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editUser, setEditUser] = useState(null);
    const [editForm, setEditForm] = useState({
        fullName: '',
        role: 'cashier',
        phone: '',
        pinCode: '',
        isActive: true,
        password: '' // Optional new password
    });

    // Delete Confirmation Modal
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    useEffect(() => {
        loadUsers();
    }, []);

    const loadUsers = async () => {
        setLoading(true);
        try {
            const res = await api.getUsers();
            if (res.success) setUsers(res.users);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const showNotification = (msg, isError = false) => {
        if (isError) {
            setErrorMsg(msg);
            setTimeout(() => setErrorMsg(''), 4000);
        } else {
            setSuccessMsg(msg);
            setTimeout(() => setSuccessMsg(''), 4000);
        }
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        try {
            setActionLoading(true);
            await api.createUser(createForm);
            setIsCreateOpen(false);
            setCreateForm({ username: '', password: '', fullName: '', role: 'cashier', pinCode: '', phone: '' });
            showNotification('تمت إضافة المستخدم بنجاح');
            loadUsers();
        } catch (err) {
            showNotification(err.message || 'فشل إضافة المستخدم', true);
        } finally {
            setActionLoading(false);
        }
    };

    const openEditModal = (u) => {
        setEditUser(u);
        setEditForm({
            fullName: u.full_name || '',
            role: u.role || 'cashier',
            phone: u.phone || '',
            pinCode: '',
            isActive: Boolean(u.is_active),
            password: ''
        });
        setIsEditOpen(true);
    };

    const handleUpdateUser = async (e) => {
        e.preventDefault();
        if (!editUser) return;
        try {
            setActionLoading(true);
            const payload = {
                fullName: editForm.fullName,
                role: editForm.role,
                phone: editForm.phone,
                isActive: editForm.isActive
            };
            if (editForm.pinCode) payload.pinCode = editForm.pinCode;
            if (editForm.password) payload.password = editForm.password;

            const res = await api.updateUser(editUser.id, payload);
            if (res.success) {
                setIsEditOpen(false);
                setEditUser(null);
                showNotification('تم تحديث بيانات المستخدم بنجاح');
                loadUsers();
            }
        } catch (err) {
            showNotification(err.message || 'فشل تحديث المستخدم', true);
        } finally {
            setActionLoading(false);
        }
    };

    const handleToggleActive = async (u) => {
        if (currentUser && currentUser.id === u.id) {
            showNotification('لا يمكنك تعطيل حسابك الحالي المسجل به الدخول!', true);
            return;
        }
        try {
            await api.updateUser(u.id, {
                fullName: u.full_name,
                role: u.role,
                phone: u.phone,
                isActive: !u.is_active
            });
            showNotification(u.is_active ? 'تم تعطيل الحساب' : 'تم تفعيل الحساب');
            loadUsers();
        } catch (err) {
            showNotification(err.message || 'فشل تغيير حالة المستخدم', true);
        }
    };

    const handleDeleteUser = async () => {
        if (!deleteTarget) return;
        try {
            setActionLoading(true);
            const res = await api.deleteUser(deleteTarget.id);
            if (res.success) {
                setDeleteTarget(null);
                showNotification(res.message || 'تم حذف المستخدم بنجاح');
                loadUsers();
            }
        } catch (err) {
            showNotification(err.message || 'فشل حذف المستخدم', true);
        } finally {
            setActionLoading(false);
        }
    };

    const roleBadges = {
        admin: 'bg-rose-100 text-rose-800 border-rose-200',
        manager: 'bg-amber-100 text-amber-800 border-amber-200',
        cashier: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        inventory: 'bg-purple-100 text-purple-800 border-purple-200'
    };

    const roleArabic = {
        admin: 'مدير النظام (Admin)',
        manager: 'مدير الفرع (Manager)',
        cashier: 'كاشير مبيعات (Cashier)',
        inventory: 'أمين مخزن (Inventory)'
    };

    return (
        <div className="space-y-4 pb-12">
            {/* Header Notifications */}
            {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-800 text-xs font-bold animate-fade-in">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{errorMsg}</span>
                </div>
            )}
            {successMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-emerald-800 text-xs font-bold animate-fade-in">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{successMsg}</span>
                </div>
            )}

            {/* Top Bar */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                        <UserCheck className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-slate-900">إدارة المستخدمين والصلاحيات (RBAC)</h2>
                        <p className="text-[11px] text-slate-500 font-medium">التحكم الكامل: إضافة وتعديل وحذف مستخدمين، وتعيين الأدوار ورمز PIN</p>
                    </div>
                </div>

                <button
                    onClick={() => setIsCreateOpen(true)}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition"
                >
                    <Plus className="w-4 h-4" />
                    <span>إضافة مستخدم جديد</span>
                </button>
            </div>

            {/* Users Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                            <tr>
                                <th className="p-3">اسم المستخدم</th>
                                <th className="p-3">الاسم بالكامل</th>
                                <th className="p-3">الدور / الصلاحية</th>
                                <th className="p-3">الهاتف</th>
                                <th className="p-3">الحالة</th>
                                <th className="p-3">تاريخ الإنشاء</th>
                                <th className="p-3 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="p-8 text-center text-slate-400 font-medium">جاري تحميل بيانات المستخدمين...</td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="p-8 text-center text-slate-400 font-medium">لا يوجد مستخدمين مسجلين</td>
                                </tr>
                            ) : (
                                users.map(u => {
                                    const isSelf = currentUser && currentUser.id === u.id;
                                    return (
                                        <tr key={u.id} className="hover:bg-slate-50/80 transition">
                                            <td className="p-3">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-mono font-bold text-slate-900">{u.username}</span>
                                                    {isSelf && (
                                                        <span className="px-1.5 py-0.5 rounded-md text-[9px] font-black bg-blue-100 text-blue-800 border border-blue-200">
                                                            حسابك الحالي
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-3 font-bold text-slate-800">{u.full_name}</td>
                                            <td className="p-3">
                                                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black border ${roleBadges[u.role] || 'bg-slate-100 text-slate-700'}`}>
                                                    {roleArabic[u.role] || u.role}
                                                </span>
                                            </td>
                                            <td className="p-3 font-mono text-slate-600">{u.phone || '-'}</td>
                                            <td className="p-3">
                                                <button
                                                    onClick={() => handleToggleActive(u)}
                                                    title={isSelf ? 'لا يمكنك تعطيل حسابك الحالي' : (u.is_active ? 'اضغط للتعطيل' : 'اضغط للتفعيل')}
                                                    disabled={isSelf}
                                                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black border transition flex items-center gap-1 ${
                                                        u.is_active
                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200'
                                                            : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200'
                                                    } ${isSelf ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
                                                >
                                                    <Power className="w-3 h-3" />
                                                    <span>{u.is_active ? 'نشط' : 'معطل'}</span>
                                                </button>
                                            </td>
                                            <td className="p-3 text-slate-500 font-mono text-[11px]">{u.created_at?.slice(0, 10)}</td>
                                            <td className="p-3">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    {/* Edit Button */}
                                                    <button
                                                        onClick={() => openEditModal(u)}
                                                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold transition"
                                                        title="تعديل بيانات المستخدم وكلمة المرور"
                                                    >
                                                        <Edit2 className="w-3.5 h-3.5 text-blue-600" />
                                                        <span>تعديل</span>
                                                    </button>

                                                    {/* Delete Button */}
                                                    <button
                                                        onClick={() => setDeleteTarget(u)}
                                                        disabled={isSelf}
                                                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                                                            isSelf
                                                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                                                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                                                        }`}
                                                        title={isSelf ? 'لا يمكنك حذف حسابك الحالي' : 'حذف المستخدم نهائياً'}
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                                                        <span>حذف</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create User Modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Plus className="w-4 h-4 text-emerald-400" />
                                <h3 className="font-bold text-sm">إضافة مستخدم جديد للنظام</h3>
                            </div>
                            <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleCreateUser} className="p-5 space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">اسم المستخدم للدخول (Username):</label>
                                <input
                                    type="text"
                                    required
                                    value={createForm.username}
                                    onChange={(e) => setCreateForm({ ...createForm, username: e.target.value.trim() })}
                                    placeholder="مثال: ahmed_pos"
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور:</label>
                                <input
                                    type="password"
                                    required
                                    value={createForm.password}
                                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                                    placeholder="••••••••"
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">الاسم بالكامل (يظهر بالفواتير):</label>
                                <input
                                    type="text"
                                    required
                                    value={createForm.fullName}
                                    onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
                                    placeholder="مثال: أحمد محمد علي"
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">الدور والصلاحيات:</label>
                                    <select
                                        value={createForm.role}
                                        onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                    >
                                        <option value="cashier">كاشير (بيع وتحصيل)</option>
                                        <option value="inventory">أمين مخزن</option>
                                        <option value="manager">مدير فرع</option>
                                        <option value="admin">مدير نظام كامل</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">رمز PIN (للمدير):</label>
                                    <input
                                        type="password"
                                        maxLength="4"
                                        value={createForm.pinCode}
                                        onChange={(e) => setCreateForm({ ...createForm, pinCode: e.target.value })}
                                        placeholder="4 أرقام"
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-center font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف:</label>
                                <input
                                    type="text"
                                    value={createForm.phone}
                                    onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                                    placeholder="01xxxxxxxxx"
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                />
                            </div>
                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsCreateOpen(false)}
                                    className="flex-1 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    disabled={actionLoading}
                                    className="flex-1 py-2 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow transition disabled:opacity-50"
                                >
                                    {actionLoading ? 'جاري الحفظ...' : 'حفظ المستخدم'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit User Modal */}
            {isEditOpen && editUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
                        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Edit2 className="w-4 h-4 text-blue-400" />
                                <h3 className="font-bold text-sm">تعديل بيانات: {editUser.username}</h3>
                            </div>
                            <button onClick={() => setIsEditOpen(false)} className="text-slate-400 hover:text-white">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleUpdateUser} className="p-5 space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">الاسم بالكامل:</label>
                                <input
                                    type="text"
                                    required
                                    value={editForm.fullName}
                                    onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">الدور والصلاحيات:</label>
                                    <select
                                        value={editForm.role}
                                        onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2 py-2 text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    >
                                        <option value="cashier">كاشير (بيع وتحصيل)</option>
                                        <option value="inventory">أمين مخزن</option>
                                        <option value="manager">مدير فرع</option>
                                        <option value="admin">مدير نظام كامل</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 mb-1">رمز PIN جديد (اختياري):</label>
                                    <input
                                        type="password"
                                        maxLength="4"
                                        value={editForm.pinCode}
                                        onChange={(e) => setEditForm({ ...editForm, pinCode: e.target.value })}
                                        placeholder="اتركه فارغاً للإبقاء عليه"
                                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-center font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">كلمة مرور جديدة (اتركها فارغة إذا لا ترغب بالتغيير):</label>
                                <input
                                    type="password"
                                    value={editForm.password}
                                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                                    placeholder="•••••••• (اختياري)"
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف:</label>
                                <input
                                    type="text"
                                    value={editForm.phone}
                                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                />
                            </div>

                            <div className="pt-1">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={editForm.isActive}
                                        onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                                        disabled={currentUser && currentUser.id === editUser.id}
                                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                                    />
                                    <span className="text-xs font-bold text-slate-800">الحساب نشط ويستطيع الدخول للنظام</span>
                                </label>
                            </div>

                            <div className="flex gap-2 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setIsEditOpen(false)}
                                    className="flex-1 py-2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    disabled={actionLoading}
                                    className="flex-1 py-2 text-xs font-black text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow transition disabled:opacity-50"
                                >
                                    {actionLoading ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-sm w-full overflow-hidden border border-slate-200 p-6 text-center space-y-4">
                        <div className="w-14 h-14 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center text-rose-600 mx-auto">
                            <Trash2 className="w-7 h-7" />
                        </div>
                        <div>
                            <h3 className="text-base font-black text-slate-900">تأكيد حذف المستخدم</h3>
                            <p className="text-xs text-slate-500 mt-1 font-medium">
                                هل أنت متأكد من رغبتك في حذف حساب المستخدم:
                            </p>
                            <p className="text-sm font-black text-rose-700 mt-1 font-mono">
                                {deleteTarget.username} ({deleteTarget.full_name})
                            </p>
                            <p className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded-xl border border-amber-200 mt-2 font-medium">
                                تنبيه: لن يتمكن هذا الموظف من تسجيل الدخول بعد الآن وسيتم توثيق الحذف في سجل التدقيق الأمني.
                            </p>
                        </div>
                        <div className="flex gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(null)}
                                className="flex-1 py-2.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition"
                            >
                                تراجع
                            </button>
                            <button
                                type="button"
                                onClick={handleDeleteUser}
                                disabled={actionLoading}
                                className="flex-1 py-2.5 text-xs font-black text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow transition disabled:opacity-50"
                            >
                                {actionLoading ? 'جاري الحذف...' : 'نعم، حذف المستخدم'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
