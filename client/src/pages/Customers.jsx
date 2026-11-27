import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import {
    Users, Plus, Search, DollarSign, FileText,
    CreditCard, AlertCircle, Phone, MapPin, Printer, X, Check, Package, Trash2, Calendar, RefreshCw,
    BookOpen, Edit3, ShoppingCart, Receipt, Share2, CheckCircle2, Clock, ChevronDown, Filter, CalendarDays, ArrowLeftRight
} from 'lucide-react';

const ARABIC_MONTHS = [
    { num: 1, name: 'يناير', short: 'يناير' },
    { num: 2, name: 'فبراير', short: 'فبراير' },
    { num: 3, name: 'مارس', short: 'مارس' },
    { num: 4, name: 'إبريل', short: 'إبريل' },
    { num: 5, name: 'مايو', short: 'مايو' },
    { num: 6, name: 'يونيو', short: 'يونيو' },
    { num: 7, name: 'يوليو', short: 'يوليو' },
    { num: 8, name: 'أغسطس', short: 'أغسطس' },
    { num: 9, name: 'سبتمبر', short: 'سبتمبر' },
    { num: 10, name: 'أكتوبر', short: 'أكتوبر' },
    { num: 11, name: 'نوفمبر', short: 'نوفمبر' },
    { num: 12, name: 'ديسمبر', short: 'ديسمبر' },
];

export default function Customers() {
    const [customers, setCustomers] = useState([]);
    const [financialSummary, setFinancialSummary] = useState(null);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [hasBalanceOnly, setHasBalanceOnly] = useState(false);

    // Modals
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
    const [isStatementOpen, setIsStatementOpen] = useState(false);
    const [isCreditSaleOpen, setIsCreditSaleOpen] = useState(false);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [customerStatement, setCustomerStatement] = useState(null);
    const [statementLoading, setStatementLoading] = useState(false);
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [statementTab, setStatementTab] = useState('orders'); // 'orders' | 'ledger'
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [selectedMonth, setSelectedMonth] = useState('all'); // 'all' | 1..12
    const [invoiceSearch, setInvoiceSearch] = useState('');
    const [invoiceStatusFilter, setInvoiceStatusFilter] = useState('all'); // 'all' | 'paid' | 'partial' | 'unpaid'
    const [viewMode, setViewMode] = useState('grouped'); // 'grouped' (by invoice) | 'table' (flat items)

    // Products list for autocomplete
    const [productsList, setProductsList] = useState([]);

    // Forms
    const [customerForm, setCustomerForm] = useState({
        name: '',
        phone: '',
        address: '',
        creditLimit: '0',
        paymentTermsDays: '30',
        openingBalance: '0',
        notes: ''
    });

    const [paymentForm, setPaymentForm] = useState({
        amount: '',
        paymentMethod: 'cash',
        notes: ''
    });

    const [creditSaleForm, setCreditSaleForm] = useState({
        customerId: '',
        items: [{ name: '', productId: null, quantity: 1, unitPrice: '', subtotal: 0 }],
        paidAmount: '0',
        notes: ''
    });

    useEffect(() => {
        loadCustomers();
        loadProducts();
    }, [hasBalanceOnly]);

    const loadProducts = async () => {
        try {
            const res = await api.getProducts({ limit: 500 });
            if (res.success && res.products) setProductsList(res.products);
        } catch (err) {
            // silent
        }
    };

    const loadCustomers = async () => {
        setLoading(true);
        try {
            const params = {};
            if (search) params.search = search;
            if (hasBalanceOnly) params.hasBalance = 'true';
            const res = await api.getCustomers(params);
            if (res.success) {
                setCustomers(res.customers || []);
                if (res.summary) setFinancialSummary(res.summary);
            }
        } catch (err) {
            console.error('Failed to load customers:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        loadCustomers();
    };

    const handleCreateCustomer = async (e) => {
        e.preventDefault();
        try {
            await api.createCustomer(customerForm);
            setIsCreateOpen(false);
            setCustomerForm({ name: '', phone: '', address: '', creditLimit: '0', paymentTermsDays: '30', openingBalance: '0', notes: '' });
            loadCustomers();
        } catch (err) {
            alert('فشل إضافة العميل: ' + err.message);
        }
    };

    const handleCreateCustomerAndOpenSale = async (e) => {
        e.preventDefault();
        if (!customerForm.name) {
            alert('يرجى كتابة اسم العميل أولاً');
            return;
        }
        try {
            const res = await api.createCustomer(customerForm);
            if (res.success) {
                const newCustId = res.customerId;
                const newCustName = customerForm.name;
                const newOpening = Number(customerForm.openingBalance) || 0;
                setIsCreateOpen(false);
                setCustomerForm({ name: '', phone: '', address: '', creditLimit: '0', paymentTermsDays: '30', openingBalance: '0', notes: '' });
                await loadCustomers();
                handleOpenCreditSale({ id: newCustId, name: newCustName, current_balance: newOpening });
            }
        } catch (err) {
            alert('فشل إضافة العميل: ' + err.message);
        }
    };

    const handleOpenPayment = (customer) => {
        setSelectedCustomer(customer);
        setPaymentForm({
            amount: customer.current_balance.toString(),
            paymentMethod: 'cash',
            notes: 'سداد نقدي'
        });
        setIsPaymentOpen(true);
    };

    const handleSubmitPayment = async (e) => {
        e.preventDefault();
        if (!selectedCustomer || !paymentForm.amount || Number(paymentForm.amount) <= 0) return;

        try {
            const res = await api.recordCustomerPayment({
                customerId: selectedCustomer.id,
                amount: Number(paymentForm.amount),
                paymentMethod: paymentForm.paymentMethod,
                notes: paymentForm.notes
            });

            if (res.success) {
                alert(`تم تسجيل دفعة بقيمة ${paymentForm.amount} ج.م وتحديث رصيد العميل والخزينة بنجاح`);
                setIsPaymentOpen(false);
                loadCustomers();
            }
        } catch (err) {
            alert('فشل تسجيل الدفعة: ' + err.message);
        }
    };

    const handleOpenCreditSale = (customer = null) => {
        loadProducts();
        setSelectedCustomer(customer);
        setCreditSaleForm({
            customerId: customer ? customer.id : (customers[0]?.id || ''),
            items: [{ name: '', productId: null, quantity: 1, unitPrice: '', subtotal: 0 }],
            paidAmount: '0',
            notes: ''
        });
        setIsCreditSaleOpen(true);
    };

    const handleAddItemRow = () => {
        setCreditSaleForm(prev => ({
            ...prev,
            items: [...prev.items, { name: '', productId: null, quantity: 1, unitPrice: '', subtotal: 0 }]
        }));
    };

    const handleRemoveItemRow = (index) => {
        if (creditSaleForm.items.length <= 1) return;
        setCreditSaleForm(prev => ({
            ...prev,
            items: prev.items.filter((_, i) => i !== index)
        }));
    };

    const handleItemChange = (index, field, value) => {
        setCreditSaleForm(prev => {
            const updatedItems = [...prev.items];
            const item = { ...updatedItems[index], [field]: value };

            if (field === 'name') {
                const matched = productsList.find(p => p.name.trim().toLowerCase() === String(value).trim().toLowerCase());
                if (matched) {
                    item.productId = matched.id;
                    item.unitPrice = matched.selling_price;
                    item.unitsPerBox = matched.units_per_box || 1;
                    item.packagingType = matched.packaging_type || 'علبة';
                    item.unit = matched.unit || 'قطعة';
                }
            }

            const qty = Number(item.quantity) || 0;
            const price = Number(item.unitPrice) || 0;
            item.subtotal = parseFloat((qty * price).toFixed(2));

            updatedItems[index] = item;
            return { ...prev, items: updatedItems };
        });
    };

    const handleAddBoxCreditItem = (index) => {
        setCreditSaleForm(prev => {
            const updatedItems = [...prev.items];
            const item = { ...updatedItems[index] };
            const u = item.unitsPerBox || 1;
            const currentQ = Number(item.quantity) || 0;
            const newQ = currentQ + u;
            item.quantity = newQ;
            item.subtotal = parseFloat((newQ * (Number(item.unitPrice) || 0)).toFixed(2));
            updatedItems[index] = item;
            return { ...prev, items: updatedItems };
        });
    };

    const handleSelectProduct = (index, product) => {
        setCreditSaleForm(prev => {
            const updatedItems = [...prev.items];
            const qty = Number(updatedItems[index]?.quantity) || 1;
            const item = {
                ...updatedItems[index],
                name: product.name,
                productId: product.id,
                unitPrice: product.selling_price,
                unitsPerBox: product.units_per_box || 1,
                packagingType: product.packaging_type || 'علبة',
                unit: product.unit || 'قطعة',
                subtotal: parseFloat((qty * product.selling_price).toFixed(2))
            };
            updatedItems[index] = item;
            return { ...prev, items: updatedItems };
        });
    };

    const handleSubmitCreditSale = async (e) => {
        e.preventDefault();
        const custId = creditSaleForm.customerId || selectedCustomer?.id;
        if (!custId) {
            alert('يرجى تحديد العميل');
            return;
        }

        const validItems = creditSaleForm.items.filter(it => it.name && it.name.trim() && Number(it.unitPrice) >= 0);
        if (validItems.length === 0) {
            alert('يرجى كتابة أو اختيار صنف واحد على الأقل مع تحديد سعره');
            return;
        }

        try {
            const res = await api.recordCreditSale(custId, {
                items: validItems,
                paidAmount: Number(creditSaleForm.paidAmount) || 0,
                notes: creditSaleForm.notes
            });

            if (res.success) {
                alert(`✅ تم قيد المشتريات بنجاح في حساب العميل!\nرقم الفاتورة: ${res.sale.invoiceNumber}\nالمبلغ المقيد: ${res.sale.totalAmount.toFixed(2)} ج.م`);
                setIsCreditSaleOpen(false);
                loadCustomers();
                const cust = customers.find(c => c.id === Number(custId));
                if (cust) {
                    handleOpenStatement({ ...cust, current_balance: res.sale.newBalance });
                }
            }
        } catch (err) {
            alert('فشل قيد المشتريات: ' + err.message);
        }
    };

    const handleOpenStatement = async (customer, year = new Date().getFullYear(), month = 'all') => {
        setSelectedCustomer(customer);
        setDateFrom('');
        setDateTo('');
        setInvoiceSearch('');
        setInvoiceStatusFilter('all');
        setSelectedYear(year);
        setSelectedMonth(month);
        setStatementLoading(true);
        setIsStatementOpen(true);
        try {
            const params = { year };
            if (month && month !== 'all') params.month = month;
            const res = await api.getCustomerStatement(customer.id, params);
            if (res.success) {
                setCustomerStatement(res);
                if (res.selectedYear) setSelectedYear(res.selectedYear);
            }
        } catch (err) {
            alert(err.message);
        } finally {
            setStatementLoading(false);
        }
    };

    const handleSelectMonth = async (m) => {
        setSelectedMonth(m);
        setDateFrom('');
        setDateTo('');
        if (!selectedCustomer) return;
        setStatementLoading(true);
        try {
            const params = { year: selectedYear };
            if (m !== 'all') params.month = m;
            const res = await api.getCustomerStatement(selectedCustomer.id, params);
            if (res.success) setCustomerStatement(res);
        } catch (err) {
            alert(err.message);
        } finally {
            setStatementLoading(false);
        }
    };

    const handleSelectYear = async (y) => {
        setSelectedYear(y);
        setDateFrom('');
        setDateTo('');
        if (!selectedCustomer) return;
        setStatementLoading(true);
        try {
            const params = { year: y };
            if (selectedMonth !== 'all') params.month = selectedMonth;
            const res = await api.getCustomerStatement(selectedCustomer.id, params);
            if (res.success) setCustomerStatement(res);
        } catch (err) {
            alert(err.message);
        } finally {
            setStatementLoading(false);
        }
    };

    const refreshStatement = async () => {
        if (!selectedCustomer) return;
        setStatementLoading(true);
        try {
            const params = {};
            if (dateFrom) params.startDate = dateFrom;
            if (dateTo) params.endDate = dateTo;
            if (!dateFrom && !dateTo) {
                params.year = selectedYear;
                if (selectedMonth !== 'all') params.month = selectedMonth;
            }
            const res = await api.getCustomerStatement(selectedCustomer.id, params);
            if (res.success) setCustomerStatement(res);
        } catch (err) {
            alert(err.message);
        } finally {
            setStatementLoading(false);
        }
    };

    // WhatsApp sharing
    const shareViaWhatsApp = () => {
        if (!customerStatement || !selectedCustomer) return;
        const c = customerStatement.customer;
        if (!c.phone) {
            alert('لا يوجد رقم هاتف مسجل لهذا العميل لإرسال كشف الحساب عبر واتساب');
            return;
        }
        const cleanPhone = c.phone.replace(/[^0-9]/g, '');
        const fullPhone = cleanPhone.startsWith('0') ? '2' + cleanPhone : cleanPhone;

        const summary = customerStatement.summary;
        const monthObj = ARABIC_MONTHS.find(m => m.num === selectedMonth);
        const periodTitle = selectedMonth === 'all'
            ? `كامل سنة ${selectedYear}`
            : `شهر ${monthObj?.name || selectedMonth} ${selectedYear}`;

        let itemsText = '';
        const salesInPeriod = customerStatement.ledger.filter(l => l.tx_type === 'فاتورة مبيعات');
        if (salesInPeriod.length > 0) {
            itemsText = '\n\n📦 *تفاصيل البضاعة المسحوبة:*';
            let count = 0;
            salesInPeriod.forEach(s => {
                if (s.items && s.items.length > 0) {
                    s.items.forEach(it => {
                        if (count < 10) {
                            itemsText += `\n• ${it.product_name} (${it.quantity} ${it.unit || 'قطعة'}) = ${Number(it.total_price || it.subtotal).toFixed(2)} ج.م [${s.payment_status === 'paid' ? 'مسددة ✅' : 'آجل ⏳'}]`;
                            count++;
                        }
                    });
                }
            });
            if (count >= 10) itemsText += '\n... وباقي الحركات مسجلة بالدفتر.';
        }

        const msg = `السلام عليكم أ/ *${c.name}*\nتحية طيبة من إدارة سوبر ماركت إلي أحمد 🛒\n\n📄 *كشف حساب (${periodTitle})*\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `▫️ *رصيد سابق مرحل:* ${Number(summary.openingBalance).toFixed(2)} ج.م\n` +
            `▫️ *إجمالي مشتريات وبضاعة الفترة:* ${Number(summary.totalDebit).toFixed(2)} ج.م\n` +
            `▫️ *إجمالي ما تم سداده:* ${Number(summary.totalCredit).toFixed(2)} ج.م\n` +
            `━━━━━━━━━━━━━━━━━━━━\n` +
            `🎯 *صافي الرصيد المستحق المطلوب سداده:* *${Number(summary.closingBalance).toFixed(2)} ج.م*\n` +
            `(${tafqeet(summary.closingBalance)})` +
            itemsText + `\n\nشاكرين دائماً لتعاملكم الكريم معنا! 🙏`;

        window.open(`https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`, '_blank');
    };

    // Tafqeet helper for Arabic words
    const tafqeet = (amount) => {
        if (!amount || isNaN(amount) || Number(amount) <= 0) return 'صفر جنيه مصري';
        const units = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
        const tens = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
        const hundreds = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

        const num = Math.floor(Number(amount));
        if (num === 0) return 'صفر جنيه مصري';

        function convertGroup(n) {
            let res = '';
            const h = Math.floor(n / 100);
            const rem = n % 100;
            if (h > 0) res += hundreds[h];
            if (rem > 0) {
                if (res) res += ' و';
                if (rem < 20) {
                    res += units[rem];
                } else {
                    const u = rem % 10;
                    const t = Math.floor(rem / 10);
                    if (u > 0) res += units[u] + ' و';
                    res += tens[t];
                }
            }
            return res;
        }

        let result = '';
        const th = Math.floor(num / 1000);
        const rest = num % 1000;

        if (th > 0) {
            if (th === 1) result += 'ألف';
            else if (th === 2) result += 'ألفان';
            else if (th >= 3 && th <= 10) result += convertGroup(th) + ' آلاف';
            else result += convertGroup(th) + ' ألف';
        }

        if (rest > 0) {
            if (result) result += ' و';
            result += convertGroup(rest);
        }

        return `فقط ${result} جنيهاً مصرياً لا غير`;
    };

    // Print A4 Full Customer Statement & Invoices
    const printStatement = () => {
        if (!customerStatement) return;
        const c = customerStatement.customer;
        const ledger = customerStatement.ledger;
        const summary = customerStatement.summary;
        const monthObj = ARABIC_MONTHS.find(m => m.num === selectedMonth);
        const periodTitle = selectedMonth === 'all'
            ? `كامل سنة ${selectedYear}`
            : `شهر ${monthObj?.name || selectedMonth} ${selectedYear}`;
        const printDate = new Date().toLocaleDateString('ar-EG', {
            year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        // Collect all individual items
        const allItems = [];
        ledger.forEach(row => {
            if (row.tx_type === 'فاتورة مبيعات' && row.items && row.items.length > 0) {
                row.items.forEach(it => {
                    allItems.push({
                        ...it,
                        tx_date: row.tx_date?.slice(0, 10) || '',
                        ref_no: row.ref_no || '',
                        payment_status_text: row.payment_status_text || 'آجلة'
                    });
                });
            }
        });

        const payments = ledger.filter(r => r.tx_type === 'سداد دفعة');

        const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8"/>
    <title>فاتورة كشف حساب (${periodTitle}) - ${c.name}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif; font-size: 13px; color: #0f172a; background: #fff; padding: 25px; direction: rtl; }
        
        .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 18px; }
        .store-title { font-size: 22px; font-weight: 900; color: #0f172a; display: flex; align-items: center; gap: 8px; }
        .store-sub { font-size: 12px; color: #475569; margin-top: 4px; font-weight: 600; }
        .period-badge { display: inline-block; background: #0f172a; color: #fff; padding: 3px 10px; border-radius: 6px; font-weight: 800; font-size: 12px; margin-top: 6px; }
        .print-date { font-size: 11px; color: #64748b; margin-top: 3px; font-family: monospace; }
        
        .customer-card { border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 12px 18px; background: #f8fafc; min-width: 260px; text-align: right; }
        .cust-name { font-size: 17px; font-weight: 900; color: #0f172a; }
        .cust-info { font-size: 12px; color: #475569; margin-top: 4px; font-weight: 600; }
        
        .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 20px; }
        .summary-card { border: 1.5px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; background: #f8fafc; text-align: center; }
        .summary-card.highlight { background: #fff7ed; border-color: #f97316; border-width: 2px; }
        .summary-label { font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 4px; }
        .summary-value { font-size: 17px; font-weight: 900; color: #0f172a; font-family: monospace; }
        .summary-value.green { color: #16a34a; }
        .summary-value.orange { color: #ea580c; }
        
        .section-title { font-size: 14px; font-weight: 900; color: #0f172a; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 6px; }
        
        table.items-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; }
        table.items-table thead { background: #0f172a; color: #fff; }
        table.items-table th { padding: 8px 10px; text-align: right; font-size: 12px; font-weight: 800; border: 1px solid #334155; }
        table.items-table td { padding: 7px 10px; text-align: right; font-size: 12px; border-bottom: 1px solid #e2e8f0; border-left: 1px solid #f1f5f9; color: #1e293b; }
        table.items-table tbody tr:nth-child(even) { background: #f8fafc; }
        table.items-table tfoot { background: #f1f5f9; font-weight: 900; }
        table.items-table tfoot td { padding: 9px 10px; font-size: 13px; border-top: 2px solid #cbd5e1; }
        
        .tafqeet-box { background: #fffbeb; border: 1.5px dashed #f59e0b; border-radius: 8px; padding: 10px 14px; margin-bottom: 22px; font-size: 12px; color: #78350f; }
        .tafqeet-box strong { font-size: 13px; color: #92400e; }
        
        .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 30px; padding-top: 20px; border-top: 1px dashed #cbd5e1; }
        .sign-col { text-align: center; }
        .sign-title { font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 40px; }
        .sign-line { border-bottom: 1.5px dotted #94a3b8; width: 80%; margin: 0 auto; }
        
        .footer-note { text-align: center; font-size: 11px; color: #94a3b8; margin-top: 24px; }
        
        @media print {
            body { padding: 0; background: #fff; font-size: 12px; }
            @page { margin: 12mm 10mm; size: A4 portrait; }
            .no-print { display: none !important; }
        }
    </style>
</head>
<body>
    <div class="header">
        <div>
            <div class="store-title">🛒 سوبر ماركت إلي أحمد</div>
            <div class="store-sub">كشف حساب ونوتة المشتريات الآجلة (الشكك)</div>
            <div class="period-badge">الفترة: ${periodTitle}</div>
            <div class="print-date">تاريخ الطباعة: ${printDate}</div>
        </div>
        <div class="customer-card">
            <div class="cust-name">${c.name}</div>
            <div class="cust-info">الهاتف: ${c.phone || 'غير مسجل'}</div>
            ${c.address ? `<div class="cust-info">العنوان: ${c.address}</div>` : ''}
            <div class="cust-info" style="color:#0f172a;font-weight:800;margin-top:4px;">إجمالي الفواتير بالفترة: ${ledger.filter(l => l.tx_type === 'فاتورة مبيعات').length} فاتورة</div>
        </div>
    </div>

    <div class="summary-grid">
        <div class="summary-card">
            <div class="summary-label">رصيد أول الفترة المرحل</div>
            <div class="summary-value">${Number(summary.openingBalance).toFixed(2)} ج.م</div>
        </div>
        <div class="summary-card">
            <div class="summary-label">إجمالي مشتريات الفترة</div>
            <div class="summary-value">${Number(summary.totalDebit).toFixed(2)} ج.م</div>
        </div>
        <div class="summary-card">
            <div class="summary-label">إجمالي المسدد بالفترة</div>
            <div class="summary-value green">${Number(summary.totalCredit).toFixed(2)} ج.م</div>
        </div>
        <div class="summary-card highlight">
            <div class="summary-label" style="color:#9a3412;">الرصيد المستحق النهائي</div>
            <div class="summary-value orange">${Number(summary.closingBalance).toFixed(2)} ج.م</div>
        </div>
    </div>

    <div class="section-title">
        <span>📋 تفاصيل الأصناف المشتراة خلال (${periodTitle})</span>
        <span style="font-size:12px;color:#64748b;font-weight:normal;">(${allItems.length} صنف مسجل)</span>
    </div>

    <table class="items-table">
        <thead>
            <tr>
                <th style="width:36px;text-align:center;">#</th>
                <th>اسم الصنف المأخوذ</th>
                <th style="width:110px;text-align:center;">الكمية والعبوة</th>
                <th style="width:100px;text-align:center;">سعر الوحدة</th>
                <th style="width:110px;text-align:left;">الإجمالي</th>
                <th style="width:95px;text-align:center;">التاريخ</th>
                <th style="width:120px;text-align:center;">رقم الفاتورة</th>
                <th style="width:110px;text-align:center;">حالة الفاتورة</th>
            </tr>
        </thead>
        <tbody>
            ${allItems.length === 0 ? `
                <tr><td colspan="8" style="text-align:center;padding:20px;color:#94a3b8;">لا توجد مشتريات مسجلة في هذه الفترة</td></tr>
            ` : allItems.map((it, idx) => `
                <tr>
                    <td style="text-align:center;font-weight:bold;color:#64748b;">${idx + 1}</td>
                    <td style="font-weight:800;color:#0f172a;font-size:13px;">${it.product_name}</td>
                    <td style="text-align:center;font-weight:900;color:#065f46;">
                        ${it.quantity} ${it.unit || 'قطعة'}
                        ${it.packaging_display && it.packaging_display !== `${it.quantity} ${it.unit || 'قطعة'}` ? `<div style="font-size:10px;color:#b45309;font-weight:normal;">(${it.packaging_display})</div>` : ''}
                    </td>
                    <td style="text-align:center;font-family:monospace;font-weight:700;">${Number(it.unit_price).toFixed(2)} ج.م</td>
                    <td style="text-align:left;font-family:monospace;font-weight:900;color:#0f172a;">${Number(it.total_price || it.subtotal).toFixed(2)} ج.م</td>
                    <td style="text-align:center;color:#64748b;font-size:11px;font-family:monospace;">${it.tx_date}</td>
                    <td style="text-align:center;color:#475569;font-size:11px;font-family:monospace;">${it.ref_no}</td>
                    <td style="text-align:center;font-size:11px;font-weight:bold;color:#0f172a;">${it.payment_status_text}</td>
                </tr>
            `).join('')}
        </tbody>
        <tfoot>
            <tr>
                <td colspan="4" style="text-align:right;">المجموع الإجمالي للمشتريات (${allItems.length} صنف):</td>
                <td style="text-align:left;font-family:monospace;color:#0f172a;font-size:15px;">${Number(summary.totalDebit).toFixed(2)} ج.م</td>
                <td colspan="3"></td>
            </tr>
        </tfoot>
    </table>

    ${payments.length > 0 ? `
        <div class="section-title" style="margin-top:16px;">
            <span>💰 سجل الدفعات المسددة خلال (${periodTitle})</span>
            <span style="font-size:12px;color:#15803d;">(تم سداد ${Number(summary.totalCredit).toFixed(2)} ج.م)</span>
        </div>
        <table class="items-table" style="margin-bottom:16px;">
            <thead>
                <tr>
                    <th style="width:36px;text-align:center;">#</th>
                    <th>رقم السند</th>
                    <th style="width:110px;text-align:center;">التاريخ</th>
                    <th style="width:100px;text-align:center;">طريقة السداد</th>
                    <th>ملاحظات</th>
                    <th style="width:120px;text-align:left;">المبلغ المسدد</th>
                </tr>
            </thead>
            <tbody>
                ${payments.map((p, idx) => `
                    <tr>
                        <td style="text-align:center;font-weight:bold;color:#64748b;">${idx + 1}</td>
                        <td style="font-family:monospace;font-weight:bold;">${p.ref_no}</td>
                        <td style="text-align:center;font-family:monospace;">${p.tx_date?.slice(0, 10)}</td>
                        <td style="text-align:center;font-weight:bold;color:#15803d;">${p.payment_method === 'cash' ? 'نقدي' : p.payment_method}</td>
                        <td>${p.notes || '—'}</td>
                        <td style="text-align:left;font-family:monospace;font-weight:900;color:#15803d;">${Number(p.credit).toFixed(2)} ج.م</td>
                    </tr>
                `).join('')}
            </tbody>
        </table>
    ` : ''}

    <div class="tafqeet-box">
        <strong>صافي المبلغ المستحق المطلوب سداده: </strong>
        <span style="font-size:15px;font-weight:900;color:#c2410c;font-family:monospace;">${Number(summary.closingBalance).toFixed(2)} ج.م</span>
        <span style="margin-right:8px;font-weight:bold;">(${tafqeet(summary.closingBalance)})</span>
    </div>

    <div class="signatures">
        <div class="sign-col">
            <div class="sign-title">توقيع المستلم (العميل)</div>
            <div class="sign-line"></div>
        </div>
        <div class="sign-col">
            <div class="sign-title">توقيع وإدارة السوبر ماركت</div>
            <div class="sign-line"></div>
        </div>
    </div>

    <div class="footer-note">
        سوبر ماركت إلي أحمد — تم استخراج هذا الكشف آلياً بواسطة نظام إدارة نقاط البيع والسوبرماركت
    </div>
</body>
</html>`;

        const win = window.open('', '_blank', 'width=950,height=750');
        win.document.write(html);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 500);
    };

    // Print Thermal 80mm Receipt (طابعة البونات الحرارية للكاشير)
    const printReceipt = () => {
        if (!customerStatement) return;
        const c = customerStatement.customer;
        const ledger = customerStatement.ledger;
        const summary = customerStatement.summary;
        const monthObj = ARABIC_MONTHS.find(m => m.num === selectedMonth);
        const periodTitle = selectedMonth === 'all'
            ? `كامل سنة ${selectedYear}`
            : `شهر ${monthObj?.name || selectedMonth} ${selectedYear}`;
        const printDate = new Date().toLocaleDateString('ar-EG', {
            year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });

        const allItems = [];
        ledger.forEach(row => {
            if (row.tx_type === 'فاتورة مبيعات' && row.items && row.items.length > 0) {
                row.items.forEach(it => allItems.push(it));
            }
        });

        const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8"/>
    <title>إيصال كشف حساب - ${c.name}</title>
    <style>
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { font-family: 'Courier New', Courier, monospace, Tahoma, sans-serif; font-size: 12px; color: #000; background: #fff; width: 80mm; margin: 0 auto; padding: 10px 6px; direction: rtl; }
        .center { text-align: center; }
        .store { font-size: 16px; font-weight: 900; }
        .divider { border-top: 1px dashed #000; margin: 8px 0; }
        .row { display: flex; justify-content: space-between; font-size: 11px; margin: 3px 0; }
        .item-row { margin: 5px 0; }
        .item-name { font-weight: 900; font-size: 12px; }
        .item-calc { display: flex; justify-content: space-between; font-size: 11px; color: #222; }
        .total-box { font-size: 13px; font-weight: 900; margin-top: 6px; }
        .due-box { font-size: 15px; font-weight: 900; text-align: center; padding: 6px; border: 1.5px solid #000; margin-top: 8px; }
        @media print {
            body { width: 100%; padding: 2px; }
            @page { margin: 0; size: 80mm auto; }
        }
    </style>
</head>
<body>
    <div class="center store">سوبر ماركت إلي أحمد</div>
    <div class="center" style="font-size:11px;">إيصال كشف حساب (${periodTitle})</div>
    <div class="center" style="font-size:10px;margin-top:2px;">${printDate}</div>
    <div class="divider"></div>
    <div class="row"><span>العميل:</span><strong>${c.name}</strong></div>
    ${c.phone ? `<div class="row"><span>الهاتف:</span><span>${c.phone}</span></div>` : ''}
    <div class="divider"></div>
    <div style="font-weight:900;font-size:11px;margin-bottom:4px;">الأصناف المأخوذة (${allItems.length}):</div>
    ${allItems.map(it => `
        <div class="item-row">
            <div class="item-name">• ${it.product_name}</div>
            <div class="item-calc">
                <span>${it.quantity} ${it.unit || 'ق'} × ${Number(it.unit_price).toFixed(2)}</span>
                <strong>${Number(it.total_price || it.subtotal).toFixed(2)} ج.م</strong>
            </div>
        </div>
    `).join('')}
    <div class="divider"></div>
    <div class="row total-box"><span>إجمالي المشتريات:</span><span>${Number(summary.totalDebit).toFixed(2)} ج.م</span></div>
    <div class="row" style="font-size:11px;"><span>إجمالي المسدد:</span><span>${Number(summary.totalCredit).toFixed(2)} ج.م</span></div>
    <div class="due-box">
        <div>المتبقي المطلوب سداده</div>
        <div style="font-size:18px;margin-top:2px;">${Number(summary.closingBalance).toFixed(2)} ج.م</div>
    </div>
    <div class="divider"></div>
    <div class="center" style="font-size:10px;margin-top:6px;">شكراً لتعاملكم معنا 🙏</div>
    <div class="center" style="font-size:9px;margin-top:4px;">توقيع العميل: ....................</div>
</body>
</html>`;

        const win = window.open('', '_blank', 'width=450,height=600');
        win.document.write(html);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 500);
    };

    const handleDeleteCustomer = async (customer) => {
        if (!window.confirm(`هل أنت متأكد من حذف/تعطيل العميل "${customer.name}"؟`)) return;
        try {
            const res = await api.deleteCustomer(customer.id);
            if (res.success) {
                alert(res.message || 'تم حذف العميل بنجاح');
                loadCustomers();
            }
        } catch (err) {
            alert('فشل حذف العميل: ' + err.message);
        }
    };

    const totalReceivables = customers.reduce((sum, c) => sum + (Number(c.current_balance) || 0), 0);

    return (
        <div className="space-y-4 pb-12">
            {/* Header */}
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors duration-200">
                <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <div>
                        <h2 className="text-base font-black text-slate-900 dark:text-white">إدارة العملاء والحسابات الآجلة (Receivables)</h2>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">متابعة الأرصدة، الحدود الائتمانية، نوتة المشتريات والشكك، وكشوفات الحساب</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <button
                        onClick={() => handleOpenCreditSale(null)}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-black shadow-xs transition-colors"
                        title="قيد مشتريات جديدة على حساب أي زبون في دفتر الشكك"
                    >
                        <Edit3 className="w-4 h-4 shrink-0" />
                        <span>➕ قيد مشتريات (نوتة الآجل)</span>
                    </button>

                    <button
                        onClick={() => setIsCreateOpen(true)}
                        className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold shadow-xs transition-colors"
                    >
                        <Plus className="w-4 h-4 shrink-0" />
                        <span>إضافة عميل جديد</span>
                    </button>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-indigo-200 dark:border-indigo-800/60 shadow-2xs bg-indigo-50/20">
                    <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-400 block mb-0.5">إجمالي الديون بالآجل (المستحقة) 📝</span>
                    <div className="text-xl font-black text-indigo-900 dark:text-indigo-300 font-mono">
                        {Number(financialSummary?.totalDebt ?? totalReceivables).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                    </div>
                    <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-bold">
                        {financialSummary?.debtorCustomersCount ?? customers.filter(c => c.current_balance > 0).length} عملاء عليهم مبالغ
                    </span>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-blue-200 dark:border-blue-800/60 shadow-2xs bg-blue-50/20">
                    <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400 block mb-0.5">إجمالي المشتريات بالآجل</span>
                    <div className="text-xl font-black text-blue-900 dark:text-blue-300 font-mono">
                        {Number(financialSummary?.totalCreditSales || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                    </div>
                    <span className="text-[11px] text-blue-600 dark:text-blue-400 font-bold">إجمالي ما تم قيده بالشكك</span>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 shadow-2xs bg-emerald-50/20">
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 block mb-0.5">إجمالي المسدد والمحصل 💰</span>
                    <div className="text-xl font-black text-emerald-900 dark:text-emerald-300 font-mono">
                        {Number(financialSummary?.totalCollected || 0).toFixed(2)} <span className="text-xs font-normal">ج.م</span>
                    </div>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">توريدات نقدية للخزينة</span>
                </div>

                <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-0.5">إجمالي عدد العملاء</span>
                    <div className="text-xl font-black text-slate-900 dark:text-white font-mono">
                        {financialSummary?.totalCustomers || customers.length} <span className="text-xs font-normal text-slate-500">عميل</span>
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">المسجلين في النظام</span>
                </div>
            </div>

            {/* Filter */}
            <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-3 transition-colors duration-200">
                <form onSubmit={handleSearch} className="flex items-center gap-2 flex-1 max-w-md">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="ابحث باسم العميل أو رقم الهاتف..."
                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-4 py-2 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                    <button type="submit" className="bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors">
                        بحث
                    </button>
                </form>

                <button
                    onClick={() => setHasBalanceOnly(!hasBalanceOnly)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors border ${
                        hasBalanceOnly
                            ? 'bg-orange-600 text-white border-orange-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                >
                    العملاء المدينون فقط (عليهم مبالغ)
                </button>
            </div>

            {/* Customers List (Responsive: Desktop Table / Mobile Cards) */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden transition-colors duration-200">
                {/* Desktop & Tablet Table */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-right text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                            <tr>
                                <th className="p-3">اسم العميل</th>
                                <th className="p-3">رقم الهاتف</th>
                                <th className="p-3">العنوان</th>
                                <th className="p-3">الرصيد الحالي (المستحق)</th>
                                <th className="p-3">الحد الائتماني</th>
                                <th className="p-3">فترة السداد</th>
                                <th className="p-3 text-center">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400">جاري التحميل...</td></tr>
                            ) : customers.length === 0 ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400">لا يوجد عملاء مطابقون</td></tr>
                            ) : (
                                customers.map(c => (
                                    <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="p-3 font-extrabold text-slate-900 dark:text-white">{c.name}</td>
                                        <td className="p-3 font-mono text-slate-600 dark:text-slate-400">{c.phone || '-'}</td>
                                        <td className="p-3 text-slate-500 dark:text-slate-400">{c.address || '-'}</td>
                                        <td className="p-3">
                                            <span className={`font-black text-sm px-2.5 py-1 rounded-lg border ${
                                                c.current_balance > 0
                                                    ? 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800/80'
                                                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                                            }`}>
                                                {Number(c.current_balance).toFixed(2)} ج.م
                                            </span>
                                        </td>
                                        <td className="p-3 font-bold text-slate-700 dark:text-slate-300">
                                            {c.credit_limit > 0 ? `${Number(c.credit_limit).toFixed(0)} ج.م` : 'بدون حد'}
                                        </td>
                                        <td className="p-3 text-slate-600 dark:text-slate-400">{c.payment_terms_days} يوم</td>
                                        <td className="p-3 text-center">
                                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                                <button
                                                    onClick={() => handleOpenCreditSale(c)}
                                                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1 rounded-lg text-xs font-black shadow-2xs transition-colors flex items-center gap-1"
                                                    title="قيد مشتريات جديدة لهذا الزبون في النوتة"
                                                >
                                                    <Edit3 className="w-3.5 h-3.5" />
                                                    <span>قيد مشتريات ✍️</span>
                                                </button>
                                                {c.current_balance > 0 && (
                                                    <button
                                                        onClick={() => handleOpenPayment(c)}
                                                        className="bg-amber-600 hover:bg-amber-700 text-white px-2.5 py-1 rounded-lg text-xs font-bold shadow-2xs transition-colors"
                                                    >
                                                        تحصيل دفعة 💵
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleOpenStatement(c)}
                                                    className="bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 px-3 py-1 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors"
                                                    title="عرض تفاصيل الأصناف المشتراة ونوتة الحساب"
                                                >
                                                    كشف الحساب والنوتة 📜
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteCustomer(c)}
                                                    className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                                                    title="حذف / تعطيل العميل"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        {customers.length > 0 && (
                            <tfoot className="bg-slate-100/90 dark:bg-slate-800/90 border-t-2 border-slate-300 dark:border-slate-700 font-black text-xs text-slate-900 dark:text-white">
                                <tr>
                                    <td className="p-3 font-black text-sm">المجموع الإجمالي ({customers.length} عميل):</td>
                                    <td className="p-3" colSpan="2"></td>
                                    <td className="p-3 font-mono text-sm text-orange-700 dark:text-orange-400 font-black">
                                        {totalReceivables.toFixed(2)} ج.م
                                    </td>
                                    <td className="p-3" colSpan="3"></td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>

                {/* Mobile View: High-Performance Clean Cards */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                        <div className="p-8 text-center text-slate-400 font-bold">جاري التحميل...</div>
                    ) : customers.length === 0 ? (
                        <div className="p-8 text-center text-slate-400 font-bold">لا يوجد عملاء مطابقون</div>
                    ) : (
                        customers.map(c => {
                            const hasDebt = c.current_balance > 0;
                            return (
                                <div key={c.id} className="p-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                    {/* Header: Name, Phone & Debt Badge */}
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1 min-w-0">
                                            <div className="font-extrabold text-slate-900 dark:text-white text-sm">
                                                {c.name}
                                            </div>
                                            <div className="flex items-center gap-2 mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                                                {c.phone ? (
                                                    <a
                                                        href={`tel:${c.phone}`}
                                                        className="font-mono text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 font-bold"
                                                    >
                                                        <span>📞 {c.phone}</span>
                                                    </a>
                                                ) : (
                                                    <span className="text-[11px] text-slate-400">بدون هاتف</span>
                                                )}
                                                {c.address && (
                                                    <span className="text-[11px] text-slate-400">• {c.address}</span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Debt Balance Badge */}
                                        <div className="text-left shrink-0">
                                            <span className={`inline-block font-black text-sm px-2.5 py-1 rounded-lg border ${
                                                hasDebt
                                                    ? 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-200 dark:border-orange-800/80'
                                                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                                            }`}>
                                                {Number(c.current_balance).toFixed(2)} ج.م
                                            </span>
                                            <div className="text-[10px] text-slate-400 mt-0.5 text-center font-medium">
                                                {hasDebt ? 'مطلوب سداده' : 'خالص الحساب'}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Terms info */}
                                    {(c.credit_limit > 0 || c.payment_terms_days) && (
                                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-400">
                                            {c.credit_limit > 0 && <span>حد الائتمان: {Number(c.credit_limit).toFixed(0)} ج.م</span>}
                                            {c.payment_terms_days && <span>سماح: {c.payment_terms_days} يوم</span>}
                                        </div>
                                    )}

                                    {/* Touch Action Buttons Row */}
                                    <div className="flex items-center gap-1.5 mt-3 pt-2.5 border-t border-dashed border-slate-100 dark:border-slate-800">
                                        <button
                                            onClick={() => handleOpenCreditSale(c)}
                                            className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-1.5 rounded-xl text-xs font-black shadow-2xs transition-colors flex items-center justify-center gap-1"
                                            title="قيد مشتريات"
                                        >
                                            <Edit3 className="w-3.5 h-3.5 shrink-0" />
                                            <span>قيد شكك</span>
                                        </button>

                                        {hasDebt && (
                                            <button
                                                onClick={() => handleOpenPayment(c)}
                                                className="flex-1 bg-amber-600 hover:bg-amber-700 text-white py-2 px-1.5 rounded-xl text-xs font-black shadow-2xs transition-colors flex items-center justify-center gap-1"
                                                title="تحصيل دفعة"
                                            >
                                                <span>تحصيل 💵</span>
                                            </button>
                                        )}

                                        <button
                                            onClick={() => handleOpenStatement(c)}
                                            className="flex-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 py-2 px-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors flex items-center justify-center gap-1"
                                            title="كشف الحساب"
                                        >
                                            <span>كشف الحساب 📜</span>
                                        </button>

                                        <button
                                            onClick={() => handleDeleteCustomer(c)}
                                            className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors shrink-0"
                                            title="حذف العميل"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                    {customers.length > 0 && (
                        <div className="p-3.5 bg-slate-50 dark:bg-slate-850 border-t-2 border-slate-200 dark:border-slate-700 flex justify-between items-center text-xs font-black">
                            <span className="text-slate-700 dark:text-slate-300">إجمالي ديون القائمة ({customers.length} عميل):</span>
                            <span className="font-mono text-sm text-orange-700 dark:text-orange-400 font-black">{totalReceivables.toFixed(2)} ج.م</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Create Customer Modal */}
            {isCreateOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 dark:border-slate-800 transition-colors">
                        <div className="p-4 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between border-b border-slate-800">
                            <div>
                                <h3 className="font-bold text-sm">إضافة عميل جديد في دفتر الآجل</h3>
                                <p className="text-[11px] text-slate-400">سجل بيانات العميل لفتح حساب وربط مشترياته ونوتة الشكك</p>
                            </div>
                            <button onClick={() => setIsCreateOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleCreateCustomer} className="p-5 space-y-3">
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">اسم العميل (مطلوب):</label>
                                <input
                                    type="text"
                                    required
                                    value={customerForm.name}
                                    onChange={(e) => setCustomerForm({ ...customerForm, name: e.target.value })}
                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">رقم الهاتف:</label>
                                    <input
                                        type="text"
                                        value={customerForm.phone}
                                        onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })}
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-xs font-mono outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">الحد الائتماني (ج.م):</label>
                                    <input
                                        type="number"
                                        value={customerForm.creditLimit}
                                        onChange={(e) => setCustomerForm({ ...customerForm, creditLimit: e.target.value })}
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">فترة السداد (أيام):</label>
                                    <input
                                        type="number"
                                        value={customerForm.paymentTermsDays}
                                        onChange={(e) => setCustomerForm({ ...customerForm, paymentTermsDays: e.target.value })}
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">رصيد سابق قديم (إن وجد):</label>
                                    <input
                                        type="number"
                                        value={customerForm.openingBalance}
                                        onChange={(e) => setCustomerForm({ ...customerForm, openingBalance: e.target.value })}
                                        placeholder="0"
                                        className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-indigo-500"
                                    />
                                    <span className="text-[10px] text-slate-400 block mt-0.5">ديون سابقة قبل استخدام النظام</span>
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">العنوان:</label>
                                <input
                                    type="text"
                                    value={customerForm.address}
                                    onChange={(e) => setCustomerForm({ ...customerForm, address: e.target.value })}
                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3.5 py-2 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                            <div className="flex flex-col gap-2 pt-2">
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => setIsCreateOpen(false)} className="flex-1 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700">إلغاء</button>
                                    <button type="submit" className="flex-1 py-2 text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow transition-colors">حفظ العميل</button>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleCreateCustomerAndOpenSale}
                                    className="w-full py-2.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow transition-colors flex items-center justify-center gap-1.5"
                                >
                                    <Edit3 className="w-4 h-4" />
                                    <span>حفظ العميل وقيد مشتريات له فوراً ✍️</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Payment Modal */}
            {isPaymentOpen && selectedCustomer && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200 dark:border-slate-800 transition-colors">
                        <div className="p-4 bg-emerald-700 dark:bg-emerald-800 text-white flex items-center justify-between border-b border-emerald-600/60">
                            <h3 className="font-bold text-sm">تحصيل دفعة من العميل: {selectedCustomer.name}</h3>
                            <button onClick={() => setIsPaymentOpen(false)} className="text-emerald-200 hover:text-white p-1 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmitPayment} className="p-5 space-y-3">
                            <div className="p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl flex justify-between items-center text-xs">
                                <span className="text-slate-500 dark:text-slate-400">الرصيد المستحق الحالي:</span>
                                <span className="text-base font-black text-orange-700 dark:text-orange-400">{Number(selectedCustomer.current_balance).toFixed(2)} ج.م</span>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">المبلغ المحصل (ج.م):</label>
                                <input
                                    type="number"
                                    step="0.01"
                                    required
                                    autoFocus
                                    value={paymentForm.amount}
                                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl px-4 py-2 text-lg font-black text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">طريقة الدفع:</label>
                                <select
                                    value={paymentForm.paymentMethod}
                                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentMethod: e.target.value })}
                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-semibold outline-none"
                                >
                                    <option value="cash">نقدي (إيداع فوري بالخزينة)</option>
                                    <option value="bank">تحويل بنكي / فودافون كاش / إنستاباي</option>
                                    <option value="check">شيك</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">ملاحظات:</label>
                                <input
                                    type="text"
                                    value={paymentForm.notes}
                                    onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                                    placeholder="سداد قسط، دفعة من الحساب..."
                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs outline-none"
                                />
                            </div>
                            <div className="flex gap-2 pt-2">
                                <button type="button" onClick={() => setIsPaymentOpen(false)} className="flex-1 py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700">إلغاء</button>
                                <button type="submit" className="flex-1 py-2 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow transition-colors">تأكيد التحصيل</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Quick Credit Sale / Debt Notebook Modal (نوتة الآجل والشكك) */}
            {isCreditSaleOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4 backdrop-blur-xs animate-fade-in">
                    <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[94vh] transition-colors">
                        
                        {/* Header */}
                        <div className="p-4 bg-emerald-700 dark:bg-emerald-800 text-white flex items-center justify-between border-b border-emerald-600/60">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 bg-emerald-800/80 rounded-xl">
                                    <Edit3 className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <h3 className="font-black text-sm sm:text-base">قيد مشتريات بالشكك (نوتة الآجل)</h3>
                                    <p className="text-[11px] text-emerald-100">سجل ما أخذه الزبون صنفاً بصنف وسيقيد في حسابه فوراً</p>
                                </div>
                            </div>
                            <button onClick={() => setIsCreditSaleOpen(false)} className="text-emerald-200 hover:text-white p-1 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitCreditSale} className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs font-cairo">
                            
                            {/* Customer Selector */}
                            <div className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex-1 min-w-[200px]">
                                    <label className="block text-xs font-black text-slate-700 dark:text-slate-300 mb-1">الزبون / العميل:</label>
                                    <select
                                        value={creditSaleForm.customerId}
                                        onChange={(e) => {
                                            const cust = customers.find(c => String(c.id) === e.target.value);
                                            setSelectedCustomer(cust || null);
                                            setCreditSaleForm({ ...creditSaleForm, customerId: e.target.value });
                                        }}
                                        required
                                        className="w-full bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                                    >
                                        <option value="">-- اختر الزبون من القائمة --</option>
                                        {customers.map(c => (
                                            <option key={c.id} value={c.id}>
                                                {c.name} {c.phone ? `(${c.phone})` : ''} - عليه حالياً: {Number(c.current_balance).toFixed(2)} ج.م
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                {selectedCustomer && (
                                    <div className="text-left bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700">
                                        <span className="text-[10px] text-slate-400 block">رصيد الزبون الحالي:</span>
                                        <span className="font-mono font-black text-sm text-orange-600 dark:text-orange-400">
                                            {Number(selectedCustomer.current_balance).toFixed(2)} ج.م
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Items Sheet (نوتة الأصناف المأخوذة) */}
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <label className="text-xs font-black text-slate-800 dark:text-white flex items-center gap-1.5">
                                        <Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                        <span>الأصناف المأخوذة (اكتب اسم الصنف أو اختره):</span>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={handleAddItemRow}
                                        className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-300 dark:border-emerald-800 px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>+ إضافة صنف آخر</span>
                                    </button>
                                </div>

                                <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-2xs">
                                    <table className="w-full text-right border-collapse text-xs">
                                        <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 text-[11px]">
                                            <tr>
                                                <th className="p-2.5">اسم الصنف (بسكوت، جبنة، عصير...)</th>
                                                <th className="p-2.5 w-20 text-center">الكمية</th>
                                                <th className="p-2.5 w-24 text-center">سعر القطعة</th>
                                                <th className="p-2.5 w-24 text-left">الإجمالي</th>
                                                <th className="p-2.5 w-10 text-center"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {creditSaleForm.items.map((it, idx) => (
                                                <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                                                    <td className="p-2">
                                                        <div className="relative">
                                                            <input
                                                                type="text"
                                                                list={`prod-list-${idx}`}
                                                                value={it.name}
                                                                onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                                                                placeholder="اكتب اسم الصنف (مثل: باكو بسكوت)"
                                                                required
                                                                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white rounded-lg px-2.5 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                                                            />
                                                            <datalist id={`prod-list-${idx}`}>
                                                                {productsList.slice(0, 50).map(p => (
                                                                    <option key={p.id} value={p.name}>
                                                                        {p.name} - {Number(p.selling_price).toFixed(2)} ج.م
                                                                    </option>
                                                                ))}
                                                            </datalist>
                                                        </div>
                                                    </td>
                                                    <td className="p-2 text-center">
                                                        <div className="flex flex-col items-center gap-1">
                                                            <input
                                                                type="number"
                                                                step="any"
                                                                min="0"
                                                                value={it.quantity}
                                                                onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                                                                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white text-center rounded-lg px-2 py-1.5 text-xs font-black outline-none focus:ring-2 focus:ring-emerald-500"
                                                            />
                                                            {it.unitsPerBox > 1 && (
                                                                <div className="flex items-center gap-1 flex-wrap justify-center">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleAddBoxCreditItem(idx)}
                                                                        className="bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 px-1.5 py-0.5 rounded text-[10px] font-black transition-colors"
                                                                        title={`إضافة 1 ${it.packagingType || 'علبة'} (+${it.unitsPerBox} قطعة)`}
                                                                    >
                                                                        + {it.packagingType || 'علبة'} ({it.unitsPerBox})
                                                                    </button>
                                                                    {Number(it.quantity) >= it.unitsPerBox && (
                                                                        <span className="text-[9px] text-amber-700 font-bold whitespace-nowrap">
                                                                            ({Math.floor(it.quantity / it.unitsPerBox)} علبة + {it.quantity % it.unitsPerBox} فرط)
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="p-2 text-center">
                                                        <input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            value={it.unitPrice}
                                                            onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                                                            placeholder="السعر"
                                                            required
                                                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white text-center font-mono rounded-lg px-2 py-1.5 text-xs font-black outline-none focus:ring-2 focus:ring-emerald-500"
                                                        />
                                                    </td>
                                                    <td className="p-2 text-left font-mono font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                                        {(Number(it.subtotal) || 0).toFixed(2)} ج.م
                                                    </td>
                                                    <td className="p-2 text-center">
                                                        {creditSaleForm.items.length > 1 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemoveItemRow(idx)}
                                                                className="text-slate-400 hover:text-rose-600 p-1 rounded-md"
                                                                title="حذف هذا الصنف"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Quick Common Items Suggestions */}
                            <div className="bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 flex-wrap text-[11px]">
                                <span className="font-bold text-slate-500 dark:text-slate-400">أصناف سريعة شائعة:</span>
                                {['باكو بسكوت شاي (5 ج)', 'علبة جبنة عبور لاند (25 ج)', 'كيس شيبسي (10 ج)', 'عصير جهينة (15 ج)', 'كيلو سكر (35 ج)', 'زجاجة زيت (65 ج)'].map((label, i) => {
                                    const parts = label.match(/(.+)\s\((\d+)\sج\)/);
                                    const pName = parts ? parts[1] : label;
                                    const pPrice = parts ? parts[2] : '10';
                                    return (
                                        <button
                                            key={i}
                                            type="button"
                                            onClick={() => {
                                                const emptyIdx = creditSaleForm.items.findIndex(it => !it.name);
                                                if (emptyIdx > -1) {
                                                    handleItemChange(emptyIdx, 'name', pName);
                                                    handleItemChange(emptyIdx, 'unitPrice', pPrice);
                                                } else {
                                                    setCreditSaleForm(prev => ({
                                                        ...prev,
                                                        items: [...prev.items, { name: pName, productId: null, quantity: 1, unitPrice: pPrice, subtotal: Number(pPrice) }]
                                                    }));
                                                }
                                            }}
                                            className="bg-white dark:bg-slate-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-600 px-2 py-0.5 rounded-md text-slate-700 dark:text-slate-200 font-bold transition-colors"
                                        >
                                            + {label}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Financial Totals */}
                            {(() => {
                                const totalItemsPrice = creditSaleForm.items.reduce((s, it) => s + (Number(it.subtotal) || 0), 0);
                                const paidCash = Math.max(0, Number(creditSaleForm.paidAmount) || 0);
                                const debtAmount = Math.max(0, totalItemsPrice - paidCash);
                                return (
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 font-bold">
                                        <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-100 dark:border-slate-750">
                                            <span className="text-slate-500 dark:text-slate-400 block text-[11px]">إجمالي الحساب:</span>
                                            <span className="font-mono text-base font-black text-slate-900 dark:text-white">{totalItemsPrice.toFixed(2)} ج.م</span>
                                        </div>
                                        <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-100 dark:border-slate-750">
                                            <label className="text-slate-500 dark:text-slate-400 block text-[11px] mb-0.5">دفع كاش الآن (اختياري):</label>
                                            <input
                                                type="number"
                                                step="any"
                                                min="0"
                                                max={totalItemsPrice}
                                                value={creditSaleForm.paidAmount}
                                                onChange={(e) => setCreditSaleForm({ ...creditSaleForm, paidAmount: e.target.value })}
                                                placeholder="0"
                                                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg px-2 py-1 text-sm font-mono font-black text-emerald-700 dark:text-emerald-400 outline-none"
                                            />
                                        </div>
                                        <div className="bg-orange-50 dark:bg-orange-950/40 p-2.5 rounded-xl border border-orange-200 dark:border-orange-800/80">
                                            <span className="text-orange-900 dark:text-orange-300 block text-[11px]">المبلغ الآجل المسجل في الشكك:</span>
                                            <span className="font-mono text-base font-black text-orange-700 dark:text-orange-400">{debtAmount.toFixed(2)} ج.م</span>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Notes */}
                            <div>
                                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">ملاحظات على الطلب (اختياري):</label>
                                <input
                                    type="text"
                                    value={creditSaleForm.notes}
                                    onChange={(e) => setCreditSaleForm({ ...creditSaleForm, notes: e.target.value })}
                                    placeholder="مثال: استلمتها ابنته، طلب تليفوني، إلخ..."
                                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                            </div>

                            {/* Buttons */}
                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsCreditSaleOpen(false)}
                                    className="flex-1 py-2.5 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700"
                                >
                                    إلغاء
                                </button>
                                <button
                                    type="submit"
                                    className="flex-2 py-2.5 text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition-colors flex items-center justify-center gap-1.5"
                                >
                                    <Check className="w-4 h-4" />
                                    <span>حفظ وقيد في حساب العميل ✍️</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Statement Modal (12-Month Navigation, Detailed Items, Invoices & Payments) */}
            {isStatementOpen && customerStatement && (() => {
                const c = customerStatement.customer;
                const ledger = customerStatement.ledger;
                const summary = customerStatement.summary;
                const activeMonthObj = ARABIC_MONTHS.find(m => m.num === selectedMonth);
                const periodTitle = selectedMonth === 'all'
                    ? `كامل سنة ${selectedYear}`
                    : `شهر ${activeMonthObj?.name || selectedMonth} ${selectedYear}`;

                // Separate sales (invoices), payments, and returns
                const salesInvoices = ledger.filter(row => row.tx_type === 'فاتورة مبيعات');
                const payments = ledger.filter(row => row.tx_type === 'سداد دفعة');
                const returns = ledger.filter(row => row.tx_type === 'مرتجع مبيعات');

                // Collect all individual items
                const allItems = [];
                salesInvoices.forEach(row => {
                    if (row.items && row.items.length > 0) {
                        row.items.forEach(it => {
                            allItems.push({
                                ...it,
                                tx_date: row.tx_date?.slice(0, 16)?.replace('T', ' ') || '',
                                ref_no: row.ref_no || '',
                                payment_status: row.payment_status || 'unpaid',
                                payment_status_text: row.payment_status_text || 'آجلة بالكامل ⏳',
                                sale_notes: row.notes || ''
                            });
                        });
                    }
                });

                // Filter items by search and status
                const filteredItems = allItems.filter(it => {
                    const matchesSearch = !invoiceSearch ||
                        (it.product_name && it.product_name.toLowerCase().includes(invoiceSearch.toLowerCase())) ||
                        (it.ref_no && it.ref_no.toLowerCase().includes(invoiceSearch.toLowerCase()));
                    const matchesStatus = invoiceStatusFilter === 'all' ||
                        (invoiceStatusFilter === 'paid' && it.payment_status === 'paid') ||
                        (invoiceStatusFilter === 'unpaid' && it.payment_status === 'unpaid') ||
                        (invoiceStatusFilter === 'partial' && it.payment_status === 'partial');
                    return matchesSearch && matchesStatus;
                });

                // Filter invoices by search and status
                const filteredInvoices = salesInvoices.filter(inv => {
                    const matchesSearch = !invoiceSearch ||
                        (inv.ref_no && inv.ref_no.toLowerCase().includes(invoiceSearch.toLowerCase())) ||
                        (inv.items && inv.items.some(it => it.product_name && it.product_name.toLowerCase().includes(invoiceSearch.toLowerCase())));
                    const matchesStatus = invoiceStatusFilter === 'all' ||
                        (invoiceStatusFilter === 'paid' && inv.payment_status === 'paid') ||
                        (invoiceStatusFilter === 'unpaid' && inv.payment_status === 'unpaid') ||
                        (invoiceStatusFilter === 'partial' && inv.payment_status === 'partial');
                    return matchesSearch && matchesStatus;
                });

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2 sm:p-4 backdrop-blur-xs animate-fade-in">
                        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl max-w-5xl w-full overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[96vh] transition-colors">

                            {/* Modal Header */}
                            <div className="p-4 bg-slate-900 text-white flex items-center justify-between no-print border-b border-slate-800 gap-2 flex-wrap">
                                <div className="flex items-center gap-2.5">
                                    <div className="p-2 bg-emerald-600/30 rounded-xl border border-emerald-500/30">
                                        <FileText className="w-5 h-5 text-emerald-400" />
                                    </div>
                                    <div>
                                        <h3 className="font-black text-sm sm:text-base flex items-center gap-2">
                                            <span>كشف حساب ونوتة:</span>
                                            <span className="text-emerald-300 font-extrabold">{c.name}</span>
                                            <span className="bg-emerald-800/60 text-emerald-200 border border-emerald-600/50 px-2 py-0.5 rounded-md text-xs font-mono font-bold">
                                                {periodTitle}
                                            </span>
                                        </h3>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {c.phone ? `هاتف: ${c.phone} • ` : ''}
                                            {ledger.length} حركة مسجلة بالفترة • صافي الرصيد المستحق: {Number(summary.closingBalance).toFixed(2)} ج.م
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <button
                                        onClick={shareViaWhatsApp}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs transition-colors"
                                        title="إرسال كشف الشهر مفصلاً للعميل عبر واتساب"
                                    >
                                        <Share2 className="w-4 h-4" />
                                        <span>إرسال واتساب 📲</span>
                                    </button>
                                    <button
                                        onClick={printStatement}
                                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                                        title="طباعة فاتورة كشف حساب A4 مفصلة وواضحة"
                                    >
                                        <Printer className="w-4 h-4" />
                                        <span>طباعة A4</span>
                                    </button>
                                    <button
                                        onClick={printReceipt}
                                        className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                                        title="طباعة إيصال كاشير رول حراري (80mm)"
                                    >
                                        <Receipt className="w-4 h-4" />
                                        <span>بون كاشير</span>
                                    </button>
                                    <button
                                        onClick={() => setIsStatementOpen(false)}
                                        className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Top Control Bar: 12 Months Selector & Year Switcher */}
                            <div className="p-3 bg-slate-100 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-2">
                                        <CalendarDays className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                        <span className="text-xs font-black text-slate-800 dark:text-slate-200">اختر الشهر من دفتر السنة:</span>
                                        <select
                                            value={selectedYear}
                                            onChange={e => handleSelectYear(Number(e.target.value))}
                                            className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-2.5 py-1 text-xs font-black outline-none cursor-pointer focus:ring-2 focus:ring-emerald-500 shadow-2xs"
                                        >
                                            {(customerStatement.availableYears || [new Date().getFullYear()]).map(yr => (
                                                <option key={yr} value={yr}>سنة {yr}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => handleSelectMonth('all')}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 ${
                                                selectedMonth === 'all'
                                                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'
                                            }`}
                                        >
                                            <span>📅 كامل السنة ({selectedYear})</span>
                                        </button>
                                    </div>
                                </div>

                                {/* 12-Month Button Bar */}
                                <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5">
                                    {ARABIC_MONTHS.map(m => {
                                        const mData = customerStatement.monthlyBreakdown?.find(b => b.month === m.num);
                                        const isSelected = selectedMonth === m.num;
                                        const hasData = mData && (mData.salesCount > 0 || mData.paymentsCount > 0 || mData.totalSales > 0);

                                        return (
                                            <button
                                                key={m.num}
                                                type="button"
                                                onClick={() => handleSelectMonth(m.num)}
                                                className={`relative flex flex-col items-center justify-center p-2 rounded-xl text-center transition-all ${
                                                    isSelected
                                                        ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-400 font-black'
                                                        : hasData
                                                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-2 border-emerald-500/60 dark:border-emerald-600/70 font-black shadow-2xs'
                                                        : 'bg-white/70 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-750 font-bold'
                                                }`}
                                            >
                                                <div className="flex items-center gap-0.5">
                                                    <span className="text-[10px] opacity-70 font-mono">#{m.num}</span>
                                                    <span className="text-xs">{m.name}</span>
                                                </div>
                                                {hasData ? (
                                                    <div className={`text-[10px] font-mono mt-0.5 truncate max-w-full font-black ${
                                                        isSelected ? 'text-emerald-100' : 'text-emerald-600 dark:text-emerald-400'
                                                    }`}>
                                                        {mData.totalSales > 0 ? `${Number(mData.totalSales).toFixed(0)} ج` : 'سداد 💵'}
                                                    </div>
                                                ) : (
                                                    <div className="text-[9px] opacity-40 mt-0.5">لا حركات</div>
                                                )}
                                                {hasData && (
                                                    <span className={`absolute top-1 left-1 w-2 h-2 rounded-full ${
                                                        isSelected ? 'bg-white' : 'bg-emerald-500 animate-pulse'
                                                    }`} />
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Monthly Summary KPI Cards */}
                            <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 space-y-3">
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                                    <div className="bg-white dark:bg-slate-850 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center justify-between">
                                        <div>
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold block truncate">
                                                {selectedMonth === 'all' ? `مشتريات سنة ${selectedYear}` : `مشتريات شهر ${activeMonthObj?.name || selectedMonth}`}
                                            </span>
                                            <span className="text-base sm:text-lg font-mono font-black text-slate-900 dark:text-white mt-0.5 block">
                                                {Number(summary.totalDebit).toFixed(2)} ج.م
                                            </span>
                                            <span className="text-[10px] text-slate-400 block mt-0.5 font-bold">
                                                ({allItems.length} صنف مأخوذ)
                                            </span>
                                        </div>
                                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
                                            <ShoppingCart className="w-5 h-5" />
                                        </div>
                                    </div>

                                    <div className="bg-white dark:bg-slate-850 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center justify-between">
                                        <div>
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold block truncate">
                                                {selectedMonth === 'all' ? `سدادات سنة ${selectedYear}` : `سدادات شهر ${activeMonthObj?.name || selectedMonth}`}
                                            </span>
                                            <span className="text-base sm:text-lg font-mono font-black text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                                                {Number(summary.totalCredit).toFixed(2)} ج.م
                                            </span>
                                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block mt-0.5 font-bold">
                                                ({payments.length} دفعات مسددة)
                                            </span>
                                        </div>
                                        <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                                            <DollarSign className="w-5 h-5" />
                                        </div>
                                    </div>

                                    <div className="bg-white dark:bg-slate-850 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center justify-between">
                                        <div>
                                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold block truncate">
                                                رصيد أول المدة المرحل
                                            </span>
                                            <span className="text-base sm:text-lg font-mono font-black text-slate-700 dark:text-slate-200 mt-0.5 block">
                                                {Number(summary.openingBalance).toFixed(2)} ج.م
                                            </span>
                                            <span className="text-[10px] text-slate-400 block mt-0.5 font-bold">
                                                منقول من الفترات السابقة
                                            </span>
                                        </div>
                                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 shrink-0">
                                            <ArrowLeftRight className="w-5 h-5" />
                                        </div>
                                    </div>

                                    <div className="bg-amber-50 dark:bg-amber-950/40 p-3 rounded-2xl border-2 border-amber-300 dark:border-amber-700 shadow-2xs flex items-center justify-between">
                                        <div>
                                            <span className="text-[11px] text-amber-900 dark:text-amber-300 font-black block truncate">
                                                {selectedMonth === 'all' ? `الرصيد المستحق النهائي` : `رصيد نهاية شهر ${activeMonthObj?.name || selectedMonth}`}
                                            </span>
                                            <span className="text-base sm:text-lg font-mono font-black text-amber-700 dark:text-amber-400 mt-0.5 block">
                                                {Number(summary.closingBalance).toFixed(2)} ج.م
                                            </span>
                                            <span className="text-[10px] text-amber-800/80 dark:text-amber-300/80 block mt-0.5 font-bold truncate max-w-[140px]">
                                                {tafqeet(summary.closingBalance)}
                                            </span>
                                        </div>
                                        <div className="w-9 h-9 rounded-xl bg-amber-200/70 dark:bg-amber-900/70 flex items-center justify-center text-amber-800 dark:text-amber-200 shrink-0">
                                            <AlertCircle className="w-5 h-5" />
                                        </div>
                                    </div>
                                </div>

                                {/* Tabs & Filters Header Row */}
                                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                                    <div className="flex items-center gap-1.5 bg-slate-200/80 dark:bg-slate-750 p-1 rounded-xl">
                                        <button
                                            type="button"
                                            onClick={() => setStatementTab('orders')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 ${
                                                statementTab === 'orders'
                                                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                                            }`}
                                        >
                                            <Package className="w-4 h-4" />
                                            <span>نوتة الأصناف والبضاعة ({allItems.length})</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setStatementTab('payments')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 ${
                                                statementTab === 'payments'
                                                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                                            }`}
                                        >
                                            <DollarSign className="w-4 h-4" />
                                            <span>سندات السداد ({payments.length})</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setStatementTab('ledger')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 ${
                                                statementTab === 'ledger'
                                                    ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                                                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                                            }`}
                                        >
                                            <FileText className="w-4 h-4" />
                                            <span>سجل الحساب المالي ({ledger.length})</span>
                                        </button>
                                    </div>

                                    {/* Sub-tools for orders tab (Search, view toggle, payment status filter) */}
                                    {statementTab === 'orders' && (
                                        <div className="flex items-center gap-2 flex-wrap">
                                            {/* Search input */}
                                            <div className="relative">
                                                <Search className="w-3.5 h-3.5 absolute right-2.5 top-2.5 text-slate-400" />
                                                <input
                                                    type="text"
                                                    value={invoiceSearch}
                                                    onChange={e => setInvoiceSearch(e.target.value)}
                                                    placeholder="بحث باسم الصنف أو الفاتورة..."
                                                    className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl pr-8 pl-3 py-1 text-xs outline-none focus:ring-2 focus:ring-emerald-500 w-44 sm:w-56"
                                                />
                                            </div>

                                            {/* Payment status filter */}
                                            <select
                                                value={invoiceStatusFilter}
                                                onChange={e => setInvoiceStatusFilter(e.target.value)}
                                                className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl px-2 py-1 text-xs font-bold outline-none"
                                            >
                                                <option value="all">كل الحالات</option>
                                                <option value="unpaid">الآجلة فقط ⏳</option>
                                                <option value="paid">المسددة فقط ✅</option>
                                                <option value="partial">سداد جزئي ⚠️</option>
                                            </select>

                                            {/* View mode toggle */}
                                            <div className="flex bg-slate-200 dark:bg-slate-700 p-0.5 rounded-lg text-xs font-bold">
                                                <button
                                                    onClick={() => setViewMode('grouped')}
                                                    className={`px-2 py-1 rounded-md transition ${viewMode === 'grouped' ? 'bg-white dark:bg-slate-800 shadow-2xs text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}
                                                    title="عرض مجمع بالفواتير"
                                                >
                                                    فواتير
                                                </button>
                                                <button
                                                    onClick={() => setViewMode('table')}
                                                    className={`px-2 py-1 rounded-md transition ${viewMode === 'table' ? 'bg-white dark:bg-slate-800 shadow-2xs text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}
                                                    title="عرض جدول الأصناف المباشر"
                                                >
                                                    جدول
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Modal Content Body */}
                            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs font-cairo bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 flex-1">

                                {/* TAB 1: DETAILED ORDERS & GOODS (خد إيه) */}
                                {statementTab === 'orders' && (
                                    <div className="space-y-4">
                                        {/* Notice banner clarifying that paid invoices are included */}
                                        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl p-2.5 flex items-center justify-between text-xs text-emerald-900 dark:text-emerald-200">
                                            <span className="font-bold flex items-center gap-1.5">
                                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                                <span>يتم عرض كافة الأصناف والبضاعة المأخوذة في هذا الشهر، بما فيها الفواتير المسددة بالكامل والآجلة.</span>
                                            </span>
                                            <span className="font-mono font-black text-emerald-700 dark:text-emerald-400">
                                                إجمالي مشتريات الشهر: {Number(summary.totalDebit).toFixed(2)} ج.م
                                            </span>
                                        </div>

                                        {filteredInvoices.length === 0 ? (
                                            <div className="text-center py-12 text-slate-400 dark:text-slate-500">
                                                <Package className="w-12 h-12 mx-auto mb-2 opacity-40" />
                                                <p className="font-black text-sm">لا توجد أصناف أو فواتير مسجلة في {periodTitle}</p>
                                                {selectedMonth !== 'all' && (
                                                    <button
                                                        onClick={() => handleSelectMonth('all')}
                                                        className="mt-3 text-xs text-emerald-600 dark:text-emerald-400 underline font-bold"
                                                    >
                                                        عرض كامل حركات السنة
                                                    </button>
                                                )}
                                            </div>
                                        ) : viewMode === 'grouped' ? (
                                            /* GROUPED VIEW: INVOICE CARDS WITH FULL ITEM BREAKDOWN */
                                            <div className="space-y-3">
                                                {filteredInvoices.map((inv, idx) => (
                                                    <div
                                                        key={inv.id || idx}
                                                        className={`border rounded-2xl overflow-hidden shadow-2xs transition-all ${
                                                            inv.payment_status === 'paid'
                                                                ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/20 dark:bg-emerald-950/10'
                                                                : inv.payment_status === 'partial'
                                                                ? 'border-amber-200 dark:border-amber-800/60 bg-amber-50/20 dark:bg-amber-950/10'
                                                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850'
                                                        }`}
                                                    >
                                                        {/* Invoice Header */}
                                                        <div className="p-3 bg-slate-100/90 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-mono font-black text-xs sm:text-sm text-slate-900 dark:text-white">
                                                                    فاتورة #{inv.ref_no}
                                                                </span>
                                                                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                                                    ({inv.tx_date?.slice(0, 16)?.replace('T', ' ')})
                                                                </span>
                                                                {/* Status badge */}
                                                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
                                                                    inv.payment_status === 'paid'
                                                                        ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                                                        : inv.payment_status === 'partial'
                                                                        ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                                                                        : 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border-rose-300 dark:border-rose-700'
                                                                }`}>
                                                                    {inv.payment_status_text}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center gap-3 text-xs font-bold">
                                                                <span>إجمالي الفاتورة: <strong className="font-mono text-slate-900 dark:text-white font-black">{Number(inv.debit).toFixed(2)} ج.م</strong></span>
                                                                {Number(inv.remaining_amount) > 0 && (
                                                                    <span className="text-amber-700 dark:text-amber-400">
                                                                        متبقي: <strong className="font-mono font-black">{Number(inv.remaining_amount).toFixed(2)} ج.م</strong>
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Items Table inside Invoice */}
                                                        <table className="w-full text-right border-collapse text-xs">
                                                            <thead className="bg-slate-50 dark:bg-slate-800/50 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                                                                <tr>
                                                                    <th className="p-2.5 w-10 text-center">#</th>
                                                                    <th className="p-2.5">اسم الصنف المأخوذ</th>
                                                                    <th className="p-2.5 text-center w-36">الكمية والتعبئة</th>
                                                                    <th className="p-2.5 text-center w-28">سعر الوحدة</th>
                                                                    <th className="p-2.5 text-left w-28">الإجمالي</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                                {(inv.items || []).map((it, itIdx) => (
                                                                    <tr key={itIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                                        <td className="p-2.5 text-center font-mono text-slate-400">{itIdx + 1}</td>
                                                                        <td className="p-2.5">
                                                                            <span className="font-black text-slate-900 dark:text-white text-xs">
                                                                                {it.product_name}
                                                                            </span>
                                                                        </td>
                                                                        <td className="p-2.5 text-center">
                                                                            <span className="inline-block bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-lg font-black text-xs">
                                                                                {it.quantity} {it.unit || 'قطعة'}
                                                                            </span>
                                                                            {it.packaging_display && it.packaging_display !== `${it.quantity} ${it.unit || 'قطعة'}` && (
                                                                                <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold block mt-0.5">
                                                                                    ({it.packaging_display})
                                                                                </span>
                                                                            )}
                                                                        </td>
                                                                        <td className="p-2.5 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                                                                            {Number(it.unit_price).toFixed(2)} ج.م
                                                                        </td>
                                                                        <td className="p-2.5 text-left font-mono font-black text-emerald-700 dark:text-emerald-400">
                                                                            {Number(it.total_price || it.subtotal).toFixed(2)} ج.م
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>

                                                        {inv.notes && (
                                                            <div className="p-2 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 font-bold">
                                                                ملاحظات: {inv.notes}
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            /* FLAT ITEMS TABLE VIEW */
                                            <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden shadow-2xs">
                                                <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
                                                    <span className="font-black text-xs sm:text-sm">
                                                        قائمة كافة الأصناف المأخوذة ({filteredItems.length} صنف)
                                                    </span>
                                                    <span className="font-mono text-emerald-400 font-black text-xs sm:text-sm">
                                                        إجمالي: {Number(summary.totalDebit).toFixed(2)} ج.م
                                                    </span>
                                                </div>

                                                <table className="w-full text-right border-collapse text-xs">
                                                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-extrabold border-b border-slate-200 dark:border-slate-700">
                                                        <tr>
                                                            <th className="p-3 w-10 text-center">#</th>
                                                            <th className="p-3">الصنف المأخوذ</th>
                                                            <th className="p-3 text-center w-36">الكمية والعبوة</th>
                                                            <th className="p-3 text-center w-28">سعر الوحدة</th>
                                                            <th className="p-3 text-left w-32">الإجمالي</th>
                                                            <th className="p-3 text-center w-32">التاريخ</th>
                                                            <th className="p-3 text-center w-32">رقم الفاتورة</th>
                                                            <th className="p-3 text-center w-28">حالة السداد</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                        {filteredItems.map((it, idx) => (
                                                            <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                                                <td className="p-3 text-center font-bold text-slate-400 font-mono text-[11px]">
                                                                    {idx + 1}
                                                                </td>
                                                                <td className="p-3">
                                                                    <div className="font-black text-slate-900 dark:text-white text-xs sm:text-sm flex items-center gap-2">
                                                                        <Package className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                                        <span>{it.product_name}</span>
                                                                    </div>
                                                                </td>
                                                                <td className="p-3 text-center">
                                                                    <span className="inline-block bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 px-2.5 py-1 rounded-lg font-black text-xs">
                                                                        {it.quantity} {it.unit || 'قطعة'}
                                                                    </span>
                                                                    {it.packaging_display && it.packaging_display !== `${it.quantity} ${it.unit || 'قطعة'}` && (
                                                                        <div className="text-[10px] text-amber-700 dark:text-amber-400 font-bold mt-0.5">
                                                                            ({it.packaging_display})
                                                                        </div>
                                                                    )}
                                                                </td>
                                                                <td className="p-3 text-center font-mono font-bold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                                    {Number(it.unit_price).toFixed(2)} ج.م
                                                                </td>
                                                                <td className="p-3 text-left font-mono font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap text-sm">
                                                                    {Number(it.total_price || it.subtotal).toFixed(2)} ج.م
                                                                </td>
                                                                <td className="p-3 text-center text-slate-500 dark:text-slate-400 font-mono text-[11px] whitespace-nowrap">
                                                                    {it.tx_date}
                                                                </td>
                                                                <td className="p-3 text-center text-slate-600 dark:text-slate-400 font-mono text-[11px] whitespace-nowrap font-bold">
                                                                    {it.ref_no}
                                                                </td>
                                                                <td className="p-3 text-center whitespace-nowrap">
                                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                                                        it.payment_status === 'paid'
                                                                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 border-emerald-300'
                                                                            : it.payment_status === 'partial'
                                                                            ? 'bg-amber-50 dark:bg-amber-950 text-amber-700 border-amber-300'
                                                                            : 'bg-rose-50 dark:bg-rose-950 text-rose-700 border-rose-300'
                                                                    }`}>
                                                                        {it.payment_status_text}
                                                                    </span>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                    <tfoot className="bg-slate-50 dark:bg-slate-800 font-extrabold border-t-2 border-slate-200 dark:border-slate-700">
                                                        <tr>
                                                            <td colSpan="4" className="p-3 text-right text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                                                                المجموع الإجمالي للمشتريات ({filteredItems.length} صنف):
                                                            </td>
                                                            <td className="p-3 text-left font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm sm:text-base whitespace-nowrap">
                                                                {Number(summary.totalDebit).toFixed(2)} ج.م
                                                            </td>
                                                            <td colSpan="3"></td>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* TAB 2: PAYMENTS (عمل إيه) */}
                                {statementTab === 'payments' && (
                                    <div className="space-y-4">
                                        {payments.length === 0 ? (
                                            <div className="text-center py-12 text-slate-400 dark:text-slate-500">
                                                <DollarSign className="w-12 h-12 mx-auto mb-2 opacity-40" />
                                                <p className="font-bold text-sm">لا توجد دفعات أو سدادات مسجلة في {periodTitle}</p>
                                            </div>
                                        ) : (
                                            <div className="border border-emerald-200 dark:border-emerald-800/60 rounded-2xl overflow-hidden shadow-2xs">
                                                <div className="bg-emerald-700 text-white px-4 py-2.5 font-black text-xs sm:text-sm flex justify-between items-center">
                                                    <span>💰 سجل الدفعات وسندات القبض المسددة في {periodTitle} ({payments.length} دفعات)</span>
                                                    <span className="font-mono font-black text-base">{Number(summary.totalCredit).toFixed(2)} ج.م</span>
                                                </div>
                                                <table className="w-full text-right border-collapse text-xs">
                                                    <thead className="bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-bold border-b border-emerald-200 dark:border-emerald-800">
                                                        <tr>
                                                            <th className="p-3 w-10 text-center">#</th>
                                                            <th className="p-3 w-36">رقم السند</th>
                                                            <th className="p-3 text-center w-36">التاريخ والوقت</th>
                                                            <th className="p-3 text-center w-32">طريقة السداد</th>
                                                            <th className="p-3">البيان والملاحظات</th>
                                                            <th className="p-3 text-left w-36">المبلغ المسدد</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-emerald-100 dark:divide-emerald-900/40">
                                                        {payments.map((p, idx) => (
                                                            <tr key={idx} className="hover:bg-emerald-50/40">
                                                                <td className="p-3 text-center font-mono text-slate-400">{idx + 1}</td>
                                                                <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">{p.ref_no}</td>
                                                                <td className="p-3 text-center font-mono text-slate-500">{p.tx_date?.slice(0, 16)?.replace('T', ' ')}</td>
                                                                <td className="p-3 text-center font-black text-emerald-700 dark:text-emerald-400">
                                                                    {p.payment_method === 'cash' ? 'نقدي (كاش)' : p.payment_method === 'bank' ? 'تحويل بنكي / محفظة' : p.payment_method}
                                                                </td>
                                                                <td className="p-3 text-slate-700 dark:text-slate-300 font-semibold">{p.notes || 'سداد من الحساب'}</td>
                                                                <td className="p-3 text-left font-mono font-black text-emerald-700 dark:text-emerald-400 text-sm">
                                                                    {Number(p.credit).toFixed(2)} ج.م
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                    <tfoot className="bg-emerald-50 dark:bg-emerald-950 font-black border-t-2 border-emerald-200 dark:border-emerald-800">
                                                        <tr>
                                                            <td colSpan="5" className="p-3 text-right">إجمالي المسدد في {periodTitle}:</td>
                                                            <td className="p-3 text-left font-mono font-black text-emerald-800 dark:text-emerald-300 text-base">
                                                                {Number(summary.totalCredit).toFixed(2)} ج.م
                                                            </td>
                                                        </tr>
                                                    </tfoot>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* TAB 3: FINANCIAL LEDGER (دفتر الأستاذ) */}
                                {statementTab === 'ledger' && (
                                    <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                                        <table className="w-full text-right border-collapse text-xs">
                                            <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-extrabold border-b border-slate-200 dark:border-slate-700">
                                                <tr>
                                                    <th className="p-3 w-32">التاريخ والوقت</th>
                                                    <th className="p-3 w-28">نوع العملية</th>
                                                    <th className="p-3 w-36">رقم السند</th>
                                                    <th className="p-3">البيان والتفاصيل</th>
                                                    <th className="p-3 w-28 text-left">مدين (+)</th>
                                                    <th className="p-3 w-28 text-left">دائن (-)</th>
                                                    <th className="p-3 w-32 text-left">الرصيد بعد الحركة</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {ledger.map((row, idx) => (
                                                    <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                                        <td className="p-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                                                            {row.tx_date?.slice(0, 16)?.replace('T', ' ')}
                                                        </td>
                                                        <td className="p-3 whitespace-nowrap">
                                                            <span className={`px-2.5 py-1 rounded-lg font-bold text-[11px] border ${
                                                                row.tx_type === 'فاتورة مبيعات'
                                                                    ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800/60'
                                                                    : row.tx_type === 'سداد دفعة'
                                                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                                                                    : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                                                            }`}>
                                                                {row.tx_type}
                                                            </span>
                                                        </td>
                                                        <td className="p-3 font-mono font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                                            {row.ref_no}
                                                        </td>
                                                        <td className="p-3 text-slate-700 dark:text-slate-300 font-medium">
                                                            {row.tx_type === 'فاتورة مبيعات' ? (
                                                                <span>
                                                                    فاتورة مشتريات ({row.items?.length || 0} صنف) - <strong className="text-slate-900 dark:text-white font-mono">{Number(row.debit).toFixed(2)} ج.م</strong>
                                                                    {row.items_summary && <span className="text-[11px] text-slate-500 block truncate max-w-md">{row.items_summary}</span>}
                                                                </span>
                                                            ) : row.tx_type === 'سداد دفعة' ? (
                                                                <span className="text-emerald-700 font-bold">✓ سداد دفعة {row.payment_method ? `[${row.payment_method}]` : ''} {row.notes ? `(${row.notes})` : ''}</span>
                                                            ) : (
                                                                <span className="text-rose-600 font-bold">↩ مرتجع بضاعة {row.notes ? `(${row.notes})` : ''}</span>
                                                            )}
                                                        </td>
                                                        <td className="p-3 text-left font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                                            {row.debit > 0 ? Number(row.debit).toFixed(2) + ' ج.م' : '—'}
                                                        </td>
                                                        <td className="p-3 text-left font-mono font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                                                            {row.credit > 0 ? Number(row.credit).toFixed(2) + ' ج.م' : '—'}
                                                        </td>
                                                        <td className="p-3 text-left font-mono font-black text-amber-700 dark:text-amber-400 whitespace-nowrap text-sm">
                                                            {Number(row.balanceAfter).toFixed(2)} ج.م
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>

                            {/* Modal Footer: Tafqeet and Quick Summary */}
                            <div className="p-3.5 bg-slate-100 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                                <div className="text-xs">
                                    <span className="font-bold text-slate-600 dark:text-slate-300">صافي الحساب المطلوب سداده عن ({periodTitle}): </span>
                                    <span className="font-black text-amber-800 dark:text-amber-400 font-mono text-sm ml-2">{Number(summary.closingBalance).toFixed(2)} ج.م</span>
                                    <span className="text-slate-400 text-[11px] block sm:inline mr-2">({tafqeet(summary.closingBalance)})</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setIsStatementOpen(false)}
                                        className="bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 px-4 py-1.5 rounded-xl text-xs font-bold transition"
                                    >
                                        إغلاق
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}
