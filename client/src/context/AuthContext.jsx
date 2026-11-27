import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, setToken, setCurrentUser, getCurrentUser } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(getCurrentUser());
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Safety timeout: never stay on black loading screen > 4 seconds
        const timeout = setTimeout(() => setLoading(false), 4000);

        async function checkAuth() {
            const token = localStorage.getItem('token');
            if (token) {
                try {
                    const res = await api.getMe();
                    if (res.success && res.user) {
                        setUser(res.user);
                        setCurrentUser(res.user);
                    }
                } catch (err) {
                    console.error('Session expired:', err);
                    setUser(null);
                    setToken(null);
                    setCurrentUser(null);
                }
            }
            clearTimeout(timeout);
            setLoading(false);
        }
        checkAuth();
        return () => clearTimeout(timeout);
    }, []);

    const login = async (username, password) => {
        const res = await api.login(username, password);
        if (res.success) {
            setToken(res.token);
            setCurrentUser(res.user);
            setUser(res.user);
            return res.user;
        }
        throw new Error(res.message || 'فشل تسجيل الدخول');
    };

    const logout = () => {
        setToken(null);
        setCurrentUser(null);
        setUser(null);
        // Use hash routing (consistent with SPA), don't do a full page redirect
        window.location.hash = 'login';
    };

    const hasPermission = (permission) => {
        if (!user) return false;
        if (user.role === 'admin') return true;
        return user.permissions && user.permissions.includes(permission);
    };

    return (
        <AuthContext.Provider value={{ user, loading, login, logout, hasPermission }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    return useContext(AuthContext);
}
