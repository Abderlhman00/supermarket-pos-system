import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/layout/Navbar';
import Sidebar from './components/layout/Sidebar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import POS from './pages/POS';
import Products from './pages/Products';
import Purchases from './pages/Purchases';
import Inventory from './pages/Inventory';
import Customers from './pages/Customers';
import OverdueCustomers from './pages/OverdueCustomers';
import Suppliers from './pages/Suppliers';
import Returns from './pages/Returns';
import Waste from './pages/Waste';
import Expenses from './pages/Expenses';
import CashVault from './pages/CashVault';
import Reports from './pages/Reports';
import AuditLogs from './pages/AuditLogs';
import Users from './pages/Users';
import SalesInvoices from './pages/SalesInvoices';
import LandingPage from './pages/LandingPage';
import StoreCMS from './pages/StoreCMS';
import LicenseActivationModal from './components/common/LicenseActivationModal';
import FirstTimeSetupWizard from './components/common/FirstTimeSetupWizard';

function MainApp() {
    const { user, loading } = useAuth();
    const [isLicenseModalOpen, setIsLicenseModalOpen] = useState(false);
    const [isSetupWizardOpen, setIsSetupWizardOpen] = useState(false);
    
    // Hash-based routing with support for public landing page
    const [currentRoute, setCurrentRoute] = useState(() => {
        const hash = window.location.hash.replace('#', '').trim().replace(/\s+/g, '-');
        if (hash) return hash;
        return 'landing';
    });

    const [activeTab, setActiveTab] = useState(() => {
        const hash = window.location.hash.replace('#', '').trim().replace(/\s+/g, '-');
        const validTabs = ['dashboard', 'pos', 'sales', 'products', 'purchases', 'inventory', 'customers', 'overdue', 'suppliers', 'returns', 'waste', 'expenses', 'cash', 'reports', 'audit', 'users', 'landing', 'store-cms'];
        if (hash && validTabs.includes(hash)) return hash;
        const saved = localStorage.getItem('activeTab');
        if (saved && validTabs.includes(saved)) return saved;
        return 'dashboard';
    });

    const [isSidebarOpen, setIsSidebarOpen] = useState(false);

    // Sync browser hash changes
    useEffect(() => {
        const handleHashChange = () => {
            const hash = window.location.hash.replace('#', '').trim().replace(/\s+/g, '-');
            if (hash) {
                setCurrentRoute(hash);
                const validTabs = ['dashboard', 'pos', 'sales', 'products', 'purchases', 'inventory', 'customers', 'overdue', 'suppliers', 'returns', 'waste', 'expenses', 'cash', 'reports', 'audit', 'users', 'landing', 'store-cms'];
                if (validTabs.includes(hash)) {
                    setActiveTab(hash);
                }
            } else {
                setCurrentRoute('landing');
            }
        };

        window.addEventListener('hashchange', handleHashChange);
        return () => window.removeEventListener('hashchange', handleHashChange);
    }, []);

    // Sync active tab to hash and localStorage
    useEffect(() => {
        if (user && activeTab) {
            localStorage.setItem('activeTab', activeTab);
            if (currentRoute !== 'landing') {
                window.location.hash = activeTab;
            }
        }
    }, [activeTab, user, currentRoute]);

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center text-white gap-3">
                <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                <span className="font-bold text-sm">جاري تهيئة نظام سوبر ماركت إلي أحمد...</span>
            </div>
        );
    }

    // Handlers to toggle between Landing Page and App
    const handleEnterApp = () => {
        if (user) {
            setCurrentRoute('dashboard');
            setActiveTab('dashboard');
            window.location.hash = 'dashboard';
        } else {
            setCurrentRoute('login');
            window.location.hash = 'login';
        }
    };

    const handleBackToLanding = () => {
        setCurrentRoute('landing');
        window.location.hash = '';
    };

    // If user is not logged in:
    if (!user) {
        const internalTabs = ['dashboard','pos','sales','products','purchases','inventory','customers','overdue','suppliers','returns','waste','expenses','cash','reports','audit','users','store-cms'];
        if (currentRoute === 'login' || internalTabs.includes(currentRoute)) {
            return (
                <>
                    <Login onBackToLanding={handleBackToLanding} />
                    <LicenseActivationModal />
                </>
            );
        }
        return (
            <>
                <LandingPage onEnterApp={handleEnterApp} />
                <LicenseActivationModal />
            </>
        );
    }

    // If logged in, but still on 'login' route → redirect to dashboard
    if (currentRoute === 'login') {
        window.location.hash = 'dashboard';
        return null;
    }

    // If logged in, but user specifically navigates to landing:
    if (activeTab === 'landing' || currentRoute === 'landing') {
        return (
            <>
                <LandingPage onEnterApp={() => {
                    setCurrentRoute('dashboard');
                    setActiveTab('dashboard');
                    window.location.hash = 'dashboard';
                }} />
                <LicenseActivationModal />
            </>
        );
    }

    const renderActivePage = () => {
        switch (activeTab) {
            case 'dashboard':
                return <Dashboard setActiveTab={setActiveTab} />;
            case 'pos':
                return <POS setActiveTab={setActiveTab} />;
            case 'sales':
                return <SalesInvoices setActiveTab={setActiveTab} />;
            case 'products':
                return <Products />;
            case 'purchases':
                return <Purchases />;
            case 'inventory':
                return <Inventory />;
            case 'customers':
                return <Customers />;
            case 'overdue':
                return <OverdueCustomers setActiveTab={setActiveTab} />;
            case 'suppliers':
                return <Suppliers />;
            case 'returns':
                return <Returns />;
            case 'waste':
                return <Waste />;
            case 'expenses':
                return <Expenses />;
            case 'cash':
                return <CashVault />;
            case 'reports':
                return <Reports />;
            case 'audit':
                return <AuditLogs />;
            case 'users':
                return <Users />;
            case 'store-cms':
                return <StoreCMS />;
            default:
                return <Dashboard setActiveTab={setActiveTab} />;
        }
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F19] text-slate-800 dark:text-slate-200 flex font-cairo transition-colors duration-200" dir="rtl">
            {/* Rock-solid, stationary sidebar */}
            <Sidebar
                isOpen={isSidebarOpen}
                onClose={() => setIsSidebarOpen(false)}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
            />

            {/* Main scrollable body */}
            <div className="flex-1 flex flex-col min-w-0">
                <Navbar
                    onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
                    activeTab={activeTab}
                    onOpenLanding={handleBackToLanding}
                    onOpenLicenseModal={() => setIsLicenseModalOpen(true)}
                    onOpenSetupWizard={() => setIsSetupWizardOpen(true)}
                />

                <main className="flex-1 p-3 sm:p-4 md:p-6 pb-20 lg:pb-6 bg-[#F8FAFC] dark:bg-[#0B0F19] transition-colors duration-200">
                    <div className="max-w-7xl mx-auto">
                        {renderActivePage()}
                    </div>
                </main>
            </div>

            {/* Global Enterprise Licensing & Setup Modals */}
            <LicenseActivationModal
                isOpen={isLicenseModalOpen}
                onClose={() => setIsLicenseModalOpen(false)}
            />
            <FirstTimeSetupWizard
                isOpen={isSetupWizardOpen}
                onClose={() => setIsSetupWizardOpen(false)}
            />

            {/* Mobile Bottom Navigation Bar (Fixed for quick supermarket operations) */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-800 z-30 px-2 py-1.5 flex items-center justify-around text-slate-300 shadow-2xl no-print">
                <button
                    onClick={() => setActiveTab('dashboard')}
                    className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-colors ${
                        activeTab === 'dashboard' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                    }`}
                >
                    <span className="text-base">📊</span>
                    <span className="text-[10px]">الرئيسية</span>
                </button>
                <button
                    onClick={() => setActiveTab('pos')}
                    className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-colors ${
                        activeTab === 'pos' ? 'text-emerald-400 font-bold bg-slate-800' : 'text-emerald-500 font-extrabold'
                    }`}
                >
                    <span className="text-lg">🛒</span>
                    <span className="text-[10px]">البيع POS</span>
                </button>
                <button
                    onClick={() => setActiveTab('products')}
                    className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-colors ${
                        activeTab === 'products' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                    }`}
                >
                    <span className="text-base">📦</span>
                    <span className="text-[10px]">الأصناف</span>
                </button>
                <button
                    onClick={() => setActiveTab('purchases')}
                    className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-colors ${
                        activeTab === 'purchases' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                    }`}
                >
                    <span className="text-base">🚚</span>
                    <span className="text-[10px]">المشتريات</span>
                </button>
                <button
                    onClick={() => setActiveTab('customers')}
                    className={`flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl transition-colors ${
                        activeTab === 'customers' ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                    }`}
                >
                    <span className="text-base">👥</span>
                    <span className="text-[10px]">العملاء</span>
                </button>
            </div>
        </div>
    );
}

export default function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <MainApp />
            </AuthProvider>
        </ThemeProvider>
    );
}
