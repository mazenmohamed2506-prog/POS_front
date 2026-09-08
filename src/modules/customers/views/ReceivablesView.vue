<script setup>
import { ref, onMounted, computed, nextTick, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useReceivableStore } from "@/modules/customers/stores/receivableStore";
import { validateDateRange } from "@/utilities/functions";

const { t, locale } = useI18n();
import { useReportStore } from "@/modules/analytics/stores/reportStore";
import { usePaymentMethodStore } from "@/modules/pos/stores/paymentMethodStore";
import { useOrderStore } from "@/modules/pos/stores/orderStore";
import {
    CreditCard, Search, HelpCircle, Eye, DollarSign, ArrowRight, Wallet,
    User as UserIcon, FileText, List, Printer, Download, RefreshCw, Phone, Users, Filter, ChevronDown,
    Pill, Sparkles, Copy, Check, Receipt, Calendar, Package, Plus, Edit, Trash2, MapPin, Bike, ShieldCheck,
    AlertCircle, MessageCircle, UserCheck, Compass, ExternalLink, FileSpreadsheet, Home, Building, Hash, PhoneCall, Mail
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { useBusinessContext } from "@/composables/useBusinessContext";
import { useDeliveryStore } from "@/modules/pos/stores/deliveryStore";
import { useToastStore } from "@/stores/base/toastStore";

const { isPharmacy } = useBusinessContext();
const receivableStore = useReceivableStore();
const deliveryStore = useDeliveryStore();
const toastStore = useToastStore();
const reportStore = useReportStore();
const paymentMethodStore = usePaymentMethodStore();
const orderStore = useOrderStore();

const reportForm = ref({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
});

watch(() => [reportForm.value.startDate, reportForm.value.endDate], ([start, end], [oldStart, oldEnd]) => {
    if (start && end && !validateDateRange(start, end)) {
        if (start !== oldStart) {
            reportForm.value.startDate = oldStart || end;
        } else if (end !== oldEnd) {
            reportForm.value.endDate = oldEnd || start;
        }
    }
});

const generateReport = () => {
    if (!validateDateRange(reportForm.value.startDate, reportForm.value.endDate)) {
        return;
    }
    reportStore.fetchAccountsReceivableReport({
        startDate: new Date(reportForm.value.startDate).toISOString(),
        endDate: new Date(reportForm.value.endDate + 'T23:59:59').toISOString()
    });
};

// ── Receivables Report Helpers ──
const isPrintingReport = ref(false);
const reportSearchQuery = ref("");

const reportItems = computed(() => {
    const data = reportStore.accountsReceivableData;
    if (!data) return [];
    if (Array.isArray(data)) return data;
    return data.items || data.receivables || data.clients || data.records || [];
});

const filteredReportItems = computed(() => {
    const q = reportSearchQuery.value.trim().toLowerCase();
    if (!q) return reportItems.value;
    return reportItems.value.filter(item =>
        (item.customerName && item.customerName.toLowerCase().includes(q)) ||
        (item.clientName && item.clientName.toLowerCase().includes(q)) ||
        (item.phone && item.phone.toLowerCase().includes(q))
    );
});

const reportSummary = computed(() => {
    const data = reportStore.accountsReceivableData;
    const items = reportItems.value;

    const totalBalance = (data && !Array.isArray(data) && (data.totalOutstandingAmount !== undefined || data.totalBalance !== undefined))
        ? Number(data.totalOutstandingAmount ?? data.totalBalance ?? 0)
        : items.reduce((s, i) => s + (i.outstandingBalance ?? i.balance ?? i.totalDue ?? i.amount ?? 0), 0);

    const totalClients = items.length || (data && (data.totalClients ?? data.items?.length)) || 0;

    return { totalBalance, totalClients };
});

const printReport = async () => {
    isPrintingReport.value = true;
    await nextTick();
    setTimeout(() => {
        window.print();
        setTimeout(() => {
            isPrintingReport.value = false;
        }, 500);
    }, 150);
};

const exportReportCsv = () => {
    const items = filteredReportItems.value;
    if (items.length === 0) return;

    let csvContent = "\uFEFFالعميل,الهاتف,المبلغ المستحق / الرصيد\n";
    items.forEach(item => {
        const name = `"${(item.customerName || item.clientName || '').replace(/"/g, '""')}"`;
        const phone = `"${(item.phone || '').replace(/"/g, '""')}"`;
        const bal = item.outstandingBalance ?? item.balance ?? item.totalDue ?? item.amount ?? 0;
        csvContent += `${name},${phone},${bal}\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `تقرير_الذمم_المدينة_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

const showHelp = ref(false);


const filters = ref({ global: { value: "", matchMode: "contains" } });

const totalOutstanding = computed(() => {
    return receivableStore.receivables.reduce((sum, item) => sum + (item.outstandingBalance || 0), 0);
});

// Main View State
const currentView = ref('list'); // 'list' | 'detail'

// Details & Expandable Invoices & Filtering
const expandedRows = ref({});
const isPrintingClient = ref(false);
const showPaymentDialog = ref(false);
const invoiceStatusFilter = ref('ALL'); // 'ALL' | 'UNPAID' | 'PAID'
const showInvoiceDialog = ref(false);
const selectedInvoice = ref(null);
const loadingClientId = ref(null);

const paymentForm = ref({
    clientId: null,
    saleInvoiceId: null,
    amount: 0,
    paymentMethod: "Cash",
    notes: ""
});

const filteredClientInvoices = computed(() => {
    const invoices = receivableStore.clientDetails?.invoices || [];
    if (invoiceStatusFilter.value === 'UNPAID') {
        return invoices.filter(inv => inv.remainingAmount > 0 || inv.paymentStatus === 'UNPAID' || inv.paymentStatus === 'PARTIALLY_PAID');
    }
    if (invoiceStatusFilter.value === 'PAID') {
        return invoices.filter(inv => inv.remainingAmount <= 0 && inv.paymentStatus === 'PAID');
    }
    return invoices;
});

const toggleRowExpansion = (target) => {
    if (!target) return;
    const invId = (typeof target === 'object' && target !== null) ? (target.id ?? target.invoiceNo) : target;

    if (invId === undefined || invId === null) return;

    const current = { ...(expandedRows.value || {}) };
    const strKey = String(invId);
    const numKey = typeof invId === 'number' ? invId : Number(invId);

    if (current[strKey] || (!isNaN(numKey) && current[numKey])) {
        delete current[strKey];
        if (!isNaN(numKey)) delete current[numKey];
    } else {
        current[strKey] = true;
        if (!isNaN(numKey)) current[numKey] = true;
    }
    expandedRows.value = current;
};

const openInvoiceDetailsDialog = (invoice) => {
    if (!invoice) return;
    selectedInvoice.value = invoice;
    showInvoiceDialog.value = true;
};

const printSingleInvoice = () => {
    window.print();
};

const printClientStatement = async () => {
    isPrintingClient.value = true;
    // Auto-expand all invoices for print view so all items are visible on print output
    if (filteredClientInvoices.value) {
        const expanded = {};
        filteredClientInvoices.value.forEach(inv => {
            const key = inv.id ?? inv.invoiceNo;
            if (key) expanded[key] = true;
        });
        expandedRows.value = expanded;
    }
    await nextTick();
    setTimeout(() => {
        window.print();
        setTimeout(() => {
            isPrintingClient.value = false;
        }, 500);
    }, 150);
};

// Backend-driven payment methods for debt repayment (strictly excludes 'Credit' / 'On Account')
const paymentMethodOptions = computed(() => {
    const methods = paymentMethodStore.getMethodsForContext('debt_repayment') || [];
    return methods.map(m => ({
        label: m.name || m.label,
        value: m.code || m.value
    }));
});

// ── Customer Profile Details Modal State ──
const showCustomerProfileModal = ref(false);
const selectedCustomerForProfile = ref(null);

const openCustomerProfileModal = (customer) => {
    selectedCustomerForProfile.value = customer;
    showCustomerProfileModal.value = true;
};

// ── Customer Create / Edit / Delete Modal State ──
const showCustomerModal = ref(false);
const isEditingCustomer = ref(false);
const isSavingCustomer = ref(false);
const isDeletingCustomer = ref(false);

const customerForm = ref({
    id: null,
    name: "",
    phone: "",
    email: "",
    nationalId: "",
    creditLimit: 0,
    isDebtAllowed: true,
    streetAddress: "",
    buildingNumber: "",
    floor: "",
    apartmentNumber: "",
    landmark: "",
    deliveryZoneId: null,
    deliveryNotes: "",
    notes: ""
});

const openAddCustomerModal = () => {
    isEditingCustomer.value = false;
    customerForm.value = {
        id: null,
        name: "",
        phone: "",
        email: "",
        nationalId: "",
        creditLimit: 0,
        isDebtAllowed: true,
        streetAddress: "",
        buildingNumber: "",
        floor: "",
        apartmentNumber: "",
        landmark: "",
        deliveryZoneId: null,
        deliveryNotes: "",
        notes: ""
    };
    deliveryStore.fetchZones();
    showCustomerModal.value = true;
};

const openEditCustomerModal = (customer) => {
    isEditingCustomer.value = true;
    customerForm.value = {
        id: customer.id || customer.clientId,
        name: customer.name || customer.clientName || "",
        phone: customer.phone || customer.clientPhone || "",
        email: customer.email || customer.clientEmail || "",
        nationalId: customer.nationalId || "",
        creditLimit: Number(customer.creditLimit || 0),
        isDebtAllowed: customer.isDebtAllowed !== false,
        streetAddress: customer.streetAddress || customer.address || customer.clientAddress || "",
        buildingNumber: customer.buildingNumber || "",
        floor: customer.floor || "",
        apartmentNumber: customer.apartmentNumber || "",
        landmark: customer.landmark || "",
        deliveryZoneId: customer.deliveryZoneId || null,
        deliveryNotes: customer.deliveryNotes || "",
        notes: customer.notes || customer.clientNotes || ""
    };
    deliveryStore.fetchZones();
    showCustomerModal.value = true;
};

const saveCustomer = async () => {
    if (!customerForm.value.name.trim()) {
        toastStore.addWarningToast("اسم العميل مطلوب");
        return;
    }
    isSavingCustomer.value = true;
    try {
        const payload = {
            name: customerForm.value.name.trim(),
            phone: customerForm.value.phone?.trim() || null,
            email: customerForm.value.email?.trim() || null,
            nationalId: customerForm.value.nationalId?.trim() || null,
            address: customerForm.value.streetAddress?.trim() || null,
            streetAddress: customerForm.value.streetAddress?.trim() || null,
            buildingNumber: customerForm.value.buildingNumber?.trim() || null,
            floor: customerForm.value.floor?.trim() || null,
            apartmentNumber: customerForm.value.apartmentNumber?.trim() || null,
            landmark: customerForm.value.landmark?.trim() || null,
            deliveryZoneId: customerForm.value.deliveryZoneId || null,
            deliveryNotes: customerForm.value.deliveryNotes?.trim() || null,
            creditLimit: Number(customerForm.value.creditLimit) || 0,
            isDebtAllowed: customerForm.value.isDebtAllowed,
            notes: customerForm.value.notes?.trim() || null
        };

        if (isEditingCustomer.value && customerForm.value.id) {
            await receivableStore.updateCustomer(customerForm.value.id, payload);
        } else {
            await receivableStore.createCustomer(payload);
        }
        showCustomerModal.value = false;
    } catch (err) {
        console.error("Save customer error:", err);
    } finally {
        isSavingCustomer.value = false;
    }
};

const deleteCustomerConfirm = async (customer) => {
    const custId = customer.id || customer.clientId;
    const custName = customer.name || customer.clientName || "العميل";
    if (!confirm(locale.value === 'ar' ? `هل أنت متأكد من رغبتك في حذف العميل (${custName})؟` : `Are you sure you want to delete (${custName})?`)) return;

    isDeletingCustomer.value = true;
    try {
        await receivableStore.deleteCustomer(custId);
    } catch (err) {
        console.error("Delete customer error:", err);
    } finally {
        isDeletingCustomer.value = false;
    }
};

onMounted(() => {
    receivableStore.fetchReceivables();
    paymentMethodStore.fetchPaymentMethods('debt_repayment');
    deliveryStore.fetchZones();
    generateReport();
});

const openClientDetails = async (target) => {
    const clientId = (typeof target === 'object' && target !== null)
        ? (target.clientId ?? target.id ?? target.customerId ?? target.Id)
        : target;

    if (clientId === undefined || clientId === null) {
        console.warn("openClientDetails: Could not determine clientId from target", target);
        return;
    }
    try {
        loadingClientId.value = clientId;
        await receivableStore.getClientReceivables(clientId);
        currentView.value = 'detail';
    } catch (err) {
        console.error("Failed to open client details:", err);
    } finally {
        loadingClientId.value = null;
    }
};

const backToList = () => {
    currentView.value = 'list';
    receivableStore.clientDetails = null;
    receivableStore.fetchReceivables();
};

const openPaymentDialog = () => {
    if (!receivableStore.clientDetails) return;
    paymentMethodStore.fetchPaymentMethods('debt_repayment');
    const firstMethod = paymentMethodOptions.value[0]?.value || "Cash";
    paymentForm.value = {
        clientId: receivableStore.clientDetails.clientId,
        saleInvoiceId: null,
        amount: receivableStore.clientDetails.outstandingBalance || 0,
        paymentMethod: firstMethod,
        notes: ""
    };
    showPaymentDialog.value = true;
};

const savePayment = async () => {
    try {
        await receivableStore.recordPayment({ ...paymentForm.value });
        showPaymentDialog.value = false;
    } catch {
        // Handled in store
    }
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });
};

const getPaymentStatusConfig = (status) => {
    if (status === 'PAID') return { label: t('purchases.paid'), class: 'status-success' };
    if (status === 'PARTIALLY_PAID') return { label: t('purchases.partial'), class: 'status-warning' };
    if (status === 'UNPAID') return { label: t('purchases.unpaid'), class: 'status-danger' };
    return { label: status || '—', class: 'status-info' };
};

// ── Receivables Help Guide Content ──
const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'إدارة الذمم المدينة والمبيعات الآجلة' : 'Accounts Receivable & Credit Sales',
            icon: CreditCard,
            color: 'rgba(236, 72, 153, 0.12)',
            iconColor: '#ec4899',
            steps: [
                {
                    title: isAr ? 'تتبع مديونيات العملاء' : 'Customer Outstanding Balances',
                    desc: isAr ? 'متابعة إجمالي المبيعات الآجلة، الدفعات المسددة، والرصيد المتبقي على كل عميل.' : 'Monitor total credit sales, settled installments, and pending balance per customer.'
                },
                {
                    title: isAr ? 'تسجيل سندات التحصيل والدفعات' : 'Collection Vouchers & Payments',
                    desc: isAr ? 'تسجيل دفعات سداد المديونية نقدياً أو عبر المحافظ الإلكترونية وطباعة إيصال استلام.' : 'Record cash or electronic debt payments and issue official payment receipts.'
                },
                {
                    title: isAr ? 'كشف الحساب التفصيلي للعميل' : 'Detailed Customer Statement',
                    desc: isAr ? 'عرض وتصدير كشف حساب كامل يوضح تواريخ الفواتير والمدفوعات والرصيد التراكمي.' : 'View and export complete transaction history with invoice dates, payments, and running balance.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك تعيين حد ائتماني لكل عميل لتنبيه الكاشير عند تجاوز السقف المسموح به في الـ POS.',
        'يمكنك طباعة كشف حساب العميل التفصيلي وإرساله إليه للمطابقة الدورية.'
    ] : [
        'Set credit limits per customer to alert cashiers during POS checkout.',
        'Print or export customer statements to facilitate periodic ledger reconciliation.'
    ];
});
</script>

<template>
    <div class="receivables-page">
        <!-- List View -->
        <div v-if="currentView === 'list'">
            <div class="page-header">
                <div class="flex items-center gap-3">
                    <div class="header-icon-wrap bg-pink-50 border-pink-100">
                        <CreditCard :size="28" class="text-pink-500" />
                    </div>
                    <div>
                        <h1 class="page-title">{{ $t('receivables.title') }}</h1>
                        <p class="page-subtitle">{{ $t('receivables.subtitle') }}</p>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <button class="help-icon-btn cursor-pointer" @click="showHelp = true" :title="$t('common.info')">
                        <HelpCircle :size="18" />
                    </button>
                </div>
            </div>

            <HelpDrawer
                v-model="showHelp"
                :page-title="locale === 'ar' ? 'حسابات الذمم والآجل' : 'Accounts Receivable & Credit Ledger'"
                :page-subtitle="locale === 'ar' ? 'متابعة ديون ومستحقات العملاء، سندات التحصيل وسداد الأرصدة' : 'Customer credit balances, payment collections, and ledger statements'"
                :page-icon="CreditCard"
                header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
                :sections="helpSections"
                :tips="helpTips"
            />

            <Tabs value="data">
                <TabList>
                    <Tab value="data"><List class="inline-block me-2" :size="16" />{{ $t('receivables.title') }}</Tab>
                    <Tab value="report"><FileText class="inline-block me-2" :size="16" />{{ $t('reports.title') }}</Tab>
                </TabList>
                
                <TabPanels>
                    <TabPanel value="data" class="px-0 py-4">
            <!-- KPI Summary Bar -->
            <div class="kpi-grid">
                <div class="kpi-card bg-surface-50 dark:bg-surface-800 border-surface-200 dark:border-surface-700">
                    <div class="kpi-icon-wrap bg-white dark:bg-surface-700 text-surface-600 dark:text-surface-300 shadow-sm">
                        <Users :size="22" />
                    </div>
                    <div class="kpi-info">
                        <span class="kpi-label">{{ locale === 'ar' ? 'إجمالي العملاء المدينين' : 'Total Debtors' }}</span>
                        <span class="kpi-value text-surface-900 dark:text-surface-100 font-mono">{{ receivableStore.receivables.length }}</span>
                    </div>
                </div>
                <div class="kpi-card bg-pink-50 dark:bg-pink-900/10 border-pink-100 dark:border-pink-900/30">
                    <div class="kpi-icon-wrap bg-white dark:bg-pink-800 text-pink-600 dark:text-pink-100 shadow-sm">
                        <DollarSign :size="22" />
                    </div>
                    <div class="kpi-info">
                        <span class="kpi-label text-pink-700 dark:text-pink-300">{{ locale === 'ar' ? 'إجمالي المبالغ المستحقة لنا' : 'Total Outstanding Receivables' }}</span>
                        <span class="kpi-value text-pink-600 dark:text-pink-400 font-mono">{{ formatCurrency(receivableStore.totalOutstandingAmount) }}</span>
                    </div>
                </div>
            </div>

            <!-- Table Container Card -->
            <div class="content-card">
                <div class="filter-bar flex flex-wrap items-center justify-between gap-3">
                    <div class="relative w-full max-w-xs">
                        <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                        <InputText
                            v-model="filters.global.value"
                            :placeholder="locale === 'ar' ? 'بحث بالاسم، الهاتف، الرقم القومي، العنوان...' : 'Search customers, phone, address...'"
                            class="ps-9 w-full"
                            size="small"
                        />
                    </div>
                    <div class="flex items-center gap-2">
                        <Button
                            :label="locale === 'ar' ? 'إضافة عميل جديد' : 'Add Customer'"
                            severity="primary"
                            size="small"
                            @click="openAddCustomerModal"
                        >
                            <template #icon><Plus :size="15" class="me-1.5" /></template>
                        </Button>
                    </div>
                </div>

                <DataTable
                    :value="receivableStore.receivables"
                    :loading="receivableStore.loading"
                    paginator
                    :rows="15"
                    v-model:filters="filters"
                    :globalFilterFields="['name', 'clientName', 'phone', 'clientPhone', 'nationalId', 'streetAddress', 'deliveryZoneName', 'address']"
                    :emptyMessage="$t('common.noResults')"
                    stripedRows
                    removableSort
                    class="main-table"
                >
                    <!-- Customer Name & Info -->
                    <Column field="name" :header="locale === 'ar' ? 'العميل' : 'Customer'" sortable>
                        <template #body="{ data }">
                            <div class="flex flex-col gap-0.5">
                                <span
                                    class="font-bold text-surface-900 dark:text-surface-100 hover:text-pink-600 cursor-pointer transition-colors"
                                    @click.stop="openClientDetails(data)"
                                >
                                    {{ data.name || data.clientName || 'عميل نقدي' }}
                                </span>
                                <div class="flex items-center gap-1.5 flex-wrap">
                                    <span v-if="data.nationalId" class="text-[10px] bg-surface-100 dark:bg-surface-800 text-surface-600 px-1.5 py-0.5 rounded font-mono">
                                        {{ data.nationalId }}
                                    </span>
                                    <span v-if="data.email" class="text-[10px] text-surface-400 font-mono">
                                        {{ data.email }}
                                    </span>
                                </div>
                            </div>
                        </template>
                    </Column>

                    <!-- Phone & Contact -->
                    <Column field="phone" :header="$t('suppliers.phone')">
                        <template #body="{ data }">
                            <div v-if="data.phone || data.clientPhone" class="flex items-center gap-1.5">
                                <span class="font-mono text-xs font-bold">{{ data.phone || data.clientPhone }}</span>
                                <a
                                    :href="`https://wa.me/20${(data.phone || data.clientPhone).replace(/^0+/, '')}`"
                                    target="_blank"
                                    class="p-1 text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                                    title="WhatsApp"
                                    @click.stop
                                >
                                    <MessageCircle :size="14" />
                                </a>
                            </div>
                            <span v-else class="text-surface-400 text-xs">—</span>
                        </template>
                    </Column>

                    <!-- Delivery Zone & Detailed Address -->
                    <Column :header="locale === 'ar' ? 'العنوان ومنطقة التوصيل' : 'Delivery & Address'">
                        <template #body="{ data }">
                            <div class="flex flex-col gap-0.5 max-w-xs">
                                <div v-if="data.deliveryZoneName" class="flex items-center gap-1">
                                    <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50">
                                        <MapPin :size="10" />
                                        {{ data.deliveryZoneName }}
                                        <span v-if="data.deliveryFee" class="text-[9px] opacity-80 font-mono">({{ data.deliveryFee }} ج.م)</span>
                                    </span>
                                </div>
                                <span v-if="data.streetAddress || data.address || data.clientAddress" class="text-xs text-surface-600 dark:text-surface-300 truncate" :title="data.streetAddress || data.address || data.clientAddress">
                                    {{ data.streetAddress || data.address || data.clientAddress }}
                                    <template v-if="data.buildingNumber || data.floor || data.apartmentNumber">
                                        ({{ data.buildingNumber ? 'عمارة ' + data.buildingNumber : '' }} {{ data.floor ? 'دور ' + data.floor : '' }} {{ data.apartmentNumber ? 'شقة ' + data.apartmentNumber : '' }})
                                    </template>
                                </span>
                                <span v-else class="text-[11px] text-surface-400">—</span>
                            </div>
                        </template>
                    </Column>

                    <!-- Credit Limit & Debt Allowed -->
                    <Column field="creditLimit" :header="locale === 'ar' ? 'الائتمان / الآجل' : 'Credit Limit'" sortable>
                        <template #body="{ data }">
                            <div class="flex flex-col gap-0.5">
                                <div class="flex items-center gap-1">
                                    <span
                                        class="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold"
                                        :class="data.isDebtAllowed ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 border border-emerald-200/60' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 border border-rose-200/60'"
                                    >
                                        {{ data.isDebtAllowed ? (locale === 'ar' ? 'مسموح بالآجل' : 'Credit Allowed') : (locale === 'ar' ? 'ممنوع الآجل' : 'Cash Only') }}
                                    </span>
                                </div>
                                <span v-if="data.creditLimit > 0" class="text-[11px] font-mono text-surface-500">
                                    سقف: {{ formatCurrency(data.creditLimit) }}
                                </span>
                            </div>
                        </template>
                    </Column>

                    <!-- Outstanding Balance -->
                    <Column field="outstandingBalance" :header="locale === 'ar' ? 'الرصيد المستحق (لنا)' : 'Outstanding Balance'" sortable>
                        <template #body="{ data }">
                            <span class="font-bold font-mono text-sm" :class="data.outstandingBalance > 0 ? 'text-red-500' : 'text-surface-500'">
                                {{ formatCurrency(data.outstandingBalance) }}
                            </span>
                        </template>
                    </Column>

                    <!-- Actions -->
                    <Column :header="$t('common.actions')" style="min-width: 180px; text-align: center">
                        <template #body="{ data }">
                            <div class="flex items-center justify-center gap-1">
                                <Button
                                    severity="success"
                                    outlined
                                    size="small"
                                    class="cursor-pointer p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                    @click.stop="openCustomerProfileModal(data)"
                                    :title="locale === 'ar' ? 'عرض بطاقة وتفاصيل العميل' : 'Customer Profile Details'"
                                >
                                    <template #icon><UserCheck :size="14" /></template>
                                </Button>
                                <Button
                                    severity="info"
                                    outlined
                                    size="small"
                                    class="cursor-pointer p-1.5 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                    :loading="loadingClientId === (data.clientId || data.id)"
                                    @click.stop="openClientDetails(data)"
                                    :title="locale === 'ar' ? 'كشف الحساب والفواتير' : 'Account Statement'"
                                >
                                    <template #icon><FileText :size="14" /></template>
                                </Button>
                                <Button
                                    severity="secondary"
                                    outlined
                                    size="small"
                                    class="cursor-pointer p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                                    @click.stop="openEditCustomerModal(data)"
                                    :title="locale === 'ar' ? 'تعديل بيانات العميل' : 'Edit Customer'"
                                >
                                    <template #icon><Edit :size="14" /></template>
                                </Button>
                                <Button
                                    severity="danger"
                                    outlined
                                    size="small"
                                    class="cursor-pointer p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                                    @click.stop="deleteCustomerConfirm(data)"
                                    :title="locale === 'ar' ? 'حذف العميل' : 'Delete Customer'"
                                >
                                    <template #icon><Trash2 :size="14" /></template>
                                </Button>
                            </div>
                        </template>
                    </Column>
                </DataTable>
            </div>
                    </TabPanel>

                    <TabPanel value="report" class="px-0 py-2">
                        <!-- Clean Executive Report Toolbar -->
                        <div class="report-toolbar-card no-print mb-4">
                            <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                                <!-- Left: Date Filters -->
                                <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                                    <div class="flex items-center gap-2">
                                        <span class="text-xs font-bold text-surface-500">الفترة:</span>
                                        <InputText type="date" v-model="reportForm.startDate" class="report-date-input" size="small" />
                                        <span class="text-surface-400 text-xs">إلى</span>
                                        <InputText type="date" v-model="reportForm.endDate" class="report-date-input" size="small" />
                                    </div>
                                    <Button label="تحديث" @click="generateReport" :loading="reportStore.isLoading" size="small" severity="primary">
                                        <template #icon><RefreshCw :size="14" class="me-1.5" /></template>
                                    </Button>
                                </div>

                                <!-- Right: Search & Actions -->
                                <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                                    <div class="relative w-full sm:w-64">
                                        <Search :size="15" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                        <InputText v-model="reportSearchQuery" placeholder="بحث باسم العميل أو الهاتف..." class="ps-9 pe-3 w-full" size="small" />
                                    </div>
                                    <Button v-if="reportStore.accountsReceivableData" label="طباعة" severity="secondary" outlined size="small" @click="printReport">
                                        <template #icon><Printer :size="14" class="me-1.5" /></template>
                                    </Button>
                                    <Button v-if="reportStore.accountsReceivableData" label="تصدير Excel" severity="secondary" outlined size="small" @click="exportReportCsv">
                                        <template #icon><Download :size="14" class="me-1.5" /></template>
                                    </Button>
                                </div>
                            </div>
                        </div>

                        <div v-if="reportStore.accountsReceivableData" class="report-document-container">
                            <!-- Official Clean Printable Header -->
                            <div class="print-official-header">
                                <div class="print-header-content">
                                    <div class="print-header-brand">
                                        <h2>تقرير حسابات وتراكمات العملاء (الذمم المدينة)</h2>
                                        <p>نظام إدارة نقاط البيع والمستودعات</p>
                                    </div>
                                    <div class="print-header-meta">
                                        <p><span>الفترة:</span> {{ reportForm.startDate }} إلى {{ reportForm.endDate }}</p>
                                        <p><span>تاريخ الاستخراج:</span> {{ new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) }}</p>
                                    </div>
                                </div>
                            </div>

                            <!-- Sleek Metric Strip -->
                            <div class="report-kpi-grid mb-4">
                                <div class="report-kpi-card highlight-card">
                                    <div class="kpi-header">
                                        <span class="kpi-title">إجمالي الديون والذمم المستحقة</span>
                                        <div class="kpi-icon-pill amber">
                                            <Wallet :size="16" />
                                        </div>
                                    </div>
                                    <div class="kpi-value-lg text-rose-600 dark:text-rose-400">
                                        {{ formatCurrency(reportSummary.totalBalance) }}
                                    </div>
                                    <div class="kpi-subtext">مستحقات آجلة طرف العملاء</div>
                                </div>

                                <div class="report-kpi-card">
                                    <div class="kpi-header">
                                        <span class="kpi-title">عدد العملاء المدينين</span>
                                        <div class="kpi-icon-pill blue">
                                            <Users :size="16" />
                                        </div>
                                    </div>
                                    <div class="kpi-value-lg text-surface-900 dark:text-surface-100">
                                        {{ filteredReportItems.length }} <span class="text-xs font-normal text-surface-500">عميل</span>
                                    </div>
                                    <div class="kpi-subtext">العملاء الذين عليهم مبالغ مستحقة</div>
                                </div>
                            </div>

                            <!-- Report Data Sheet Table -->
                            <div class="report-sheet-card">
                                <div class="report-sheet-header no-print">
                                    <div class="flex items-center gap-2">
                                        <FileText :size="18" class="text-primary-600" />
                                        <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">كشف ذمم ومستحقات العملاء</span>
                                    </div>
                                    <span class="text-xs text-surface-500">عدد النتائج: {{ filteredReportItems.length }} عميل</span>
                                </div>

                                <DataTable
                                    :value="filteredReportItems"
                                    :paginator="!isPrintingReport"
                                    :rows="isPrintingReport ? 999999 : 15"
                                    :rowsPerPageOptions="[15, 30, 50, 100]"
                                    stripedRows
                                    removableSort
                                    class="clean-report-datatable"
                                >
                                    <Column field="customerName" :header="locale === 'ar' ? 'اسم العميل' : 'Customer Name'" sortable style="width: 30%">
                                        <template #body="{ data }">
                                            <div class="flex flex-col">
                                                <span class="font-bold text-surface-900 dark:text-surface-100 text-sm">
                                                    {{ data.customerName || data.clientName || (locale === 'ar' ? 'عميل غير مسمى' : 'Unnamed Customer') }}
                                                </span>
                                                <span class="text-[11px] text-surface-400 font-mono mt-0.5" v-if="data.phone">
                                                    {{ data.phone }}
                                                </span>
                                            </div>
                                        </template>
                                    </Column>

                                    <Column field="totalSales" :header="locale === 'ar' ? 'إجمالي المبيعات' : 'Total Sales'" sortable style="width: 23%; text-align: end" v-if="filteredReportItems.some(i => i.totalSales)">
                                        <template #body="{ data }">
                                            <span class="text-sm font-medium text-surface-700 dark:text-surface-300 font-mono">
                                                {{ formatCurrency(data.totalSales || 0) }}
                                            </span>
                                        </template>
                                    </Column>

                                    <Column field="totalPaid" :header="locale === 'ar' ? 'المدفوع' : 'Paid'" sortable style="width: 22%; text-align: end" v-if="filteredReportItems.some(i => i.totalPaid)">
                                        <template #body="{ data }">
                                            <span class="text-sm font-medium text-emerald-600 dark:text-emerald-400 font-mono">
                                                {{ formatCurrency(data.totalPaid || 0) }}
                                            </span>
                                        </template>
                                    </Column>

                                    <Column field="outstandingBalance" :header="locale === 'ar' ? 'الرصيد المتبقي (الدين)' : 'Outstanding Balance'" sortable style="width: 25%; text-align: end">
                                        <template #body="{ data }">
                                            <span class="font-bold text-rose-600 dark:text-rose-400 text-sm font-mono">
                                                {{ formatCurrency(data.outstandingBalance ?? data.balance ?? data.totalDue ?? data.amount ?? 0) }}
                                            </span>
                                        </template>
                                    </Column>

                                    <!-- Summary Footer Row -->
                                    <template #footer>
                                        <div class="report-table-footer">
                                            <div class="footer-stat">
                                                <span class="footer-label">{{ locale === 'ar' ? 'إجمالي العملاء:' : 'Total Clients:' }}</span>
                                                <span class="footer-value font-mono">{{ filteredReportItems.length }}</span>
                                            </div>
                                            <div class="footer-stat highlight">
                                                <span class="footer-label">{{ locale === 'ar' ? 'إجمالي الديون المستحقة:' : 'Total Outstanding Receivables:' }}</span>
                                                <span class="footer-value-highlight text-rose-600 font-mono">{{ formatCurrency(reportSummary.totalBalance) }}</span>
                                            </div>
                                        </div>
                                    </template>
                                </DataTable>
                            </div>
                        </div>
                        <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                            <FileText :size="48" class="text-surface-300 mx-auto mb-4" />
                            <p class="text-surface-500">{{ locale === 'ar' ? 'قم بتحديد الفترة الزمنية واضغط على توليد التقرير لعرض النتائج.' : 'Select date range and click Generate Report to view accounts receivable.' }}</p>
                        </div>
                    </TabPanel>
                </TabPanels>
            </Tabs>
        </div>

        <!-- Detail View -->
        <div v-else-if="currentView === 'detail' && receivableStore.clientDetails">
            <div class="page-header no-print">
                <div class="flex items-center gap-3">
                    <Button rounded text severity="secondary" @click="backToList" :title="locale === 'ar' ? 'العودة للقائمة' : 'Back to List'">
                        <template #icon>
                            <ArrowRight :size="20" />
                        </template>
                    </Button>
                    <div>
                        <h1 class="page-title">{{ receivableStore.clientDetails.clientName || (locale === 'ar' ? 'عميل' : 'Customer') }}</h1>
                        <p class="page-subtitle">{{ locale === 'ar' ? 'تفاصيل الحساب المالي للعميل والمستحقات الآجلة' : 'Customer account details and outstanding balances' }}</p>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <Button :label="locale === 'ar' ? 'طباعة كشف حساب' : 'Print Statement'" severity="secondary" outlined @click="printClientStatement">
                        <template #icon>
                            <Printer :size="16" class="me-1" />
                        </template>
                    </Button>
                    <Button :label="locale === 'ar' ? 'تسجيل دفعة مستلمة' : 'Record Payment'" severity="success" @click="openPaymentDialog">
                        <template #icon>
                            <DollarSign :size="18" class="me-1" />
                        </template>
                    </Button>
                </div>
            </div>

            <!-- Printable Official Client Header -->
            <div class="print-official-header">
                <div class="print-header-content">
                    <div class="print-header-brand">
                        <h2>{{ locale === 'ar' ? 'كشف حساب تفصيلي للعميل (الذمم المدينة)' : 'Detailed Customer Account Statement (Receivables)' }}</h2>
                        <p>{{ locale === 'ar' ? 'نظام إدارة المبيعات والمخازن (POS System)' : 'Sales & Inventory Management System' }}</p>
                    </div>
                    <div class="print-header-meta">
                        <p><span>{{ locale === 'ar' ? 'العميل:' : 'Customer:' }}</span> {{ receivableStore.clientDetails.clientName || '—' }}</p>
                        <p v-if="receivableStore.clientDetails.clientPhone"><span>{{ locale === 'ar' ? 'الهاتف:' : 'Phone:' }}</span> {{ receivableStore.clientDetails.clientPhone }}</p>
                        <p><span>{{ locale === 'ar' ? 'تاريخ كشف الحساب:' : 'Statement Date:' }}</span> {{ formatDate(new Date()) }}</p>
                    </div>
                </div>
            </div>

            <!-- ═══════════════════════════════════════════════════ -->
            <!--  CUSTOMER PROFILE SUMMARY CARD (No-print)          -->
            <!-- ═══════════════════════════════════════════════════ -->
            <div class="content-card mb-6 p-4 md:p-5 bg-linear-to-r from-surface-50 via-white to-surface-50 dark:from-surface-900 dark:via-surface-850 dark:to-surface-900 border border-surface-200/80 dark:border-surface-700/80 shadow-xs no-print">
                <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 pb-4 border-b border-surface-200/70 dark:border-surface-750">
                    <div class="flex items-center gap-3.5">
                        <div class="w-14 h-14 rounded-2xl bg-linear-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center text-xl font-black shadow-md shadow-indigo-500/20 shrink-0">
                            {{ (receivableStore.clientDetails.clientName || 'ع')[0] }}
                        </div>
                        <div class="flex flex-col">
                            <div class="flex items-center gap-2 flex-wrap">
                                <h2 class="text-lg md:text-xl font-black text-surface-900 dark:text-surface-50">
                                    {{ receivableStore.clientDetails.clientName }}
                                </h2>
                                <span
                                    class="px-2 py-0.5 rounded-md text-xs font-bold"
                                    :class="receivableStore.clientDetails.isDebtAllowed ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800'"
                                >
                                    {{ receivableStore.clientDetails.isDebtAllowed ? 'مسموح بالآجل' : 'نقدي فقط / ممنوع الآجل' }}
                                </span>
                                <span v-if="receivableStore.clientDetails.creditLimit > 0" class="px-2 py-0.5 rounded-md text-xs font-mono font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                    سقف الائتمان: {{ formatCurrency(receivableStore.clientDetails.creditLimit) }}
                                </span>
                            </div>
                            <div class="flex items-center gap-3 text-xs text-surface-500 dark:text-surface-400 mt-1 flex-wrap">
                                <span v-if="receivableStore.clientDetails.clientPhone" class="flex items-center gap-1 font-mono font-bold text-surface-700 dark:text-surface-300">
                                    <Phone :size="13" class="text-primary-500" />
                                    {{ receivableStore.clientDetails.clientPhone }}
                                </span>
                                <a
                                    v-if="receivableStore.clientDetails.clientPhone"
                                    :href="`https://wa.me/20${receivableStore.clientDetails.clientPhone.replace(/^0+/, '')}`"
                                    target="_blank"
                                    class="text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-bold"
                                    title="WhatsApp Direct"
                                >
                                    <MessageCircle :size="13" />
                                    <span>واتساب</span>
                                </a>
                                <span v-if="receivableStore.clientDetails.nationalId" class="flex items-center gap-1 font-mono">
                                    <ShieldCheck :size="13" class="text-blue-500" />
                                    الرقم القومي: {{ receivableStore.clientDetails.nationalId }}
                                </span>
                                <span v-if="receivableStore.clientDetails.clientEmail" class="flex items-center gap-1 font-mono">
                                    <Mail :size="13" class="text-amber-500" />
                                    {{ receivableStore.clientDetails.clientEmail }}
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Quick Actions -->
                    <div class="flex items-center gap-2 flex-wrap">
                        <Button
                            :label="locale === 'ar' ? 'تعديل البيانات' : 'Edit Info'"
                            severity="secondary"
                            outlined
                            size="small"
                            @click="openEditCustomerModal(receivableStore.clientDetails)"
                        >
                            <template #icon><Edit :size="14" class="me-1" /></template>
                        </Button>
                    </div>
                </div>

                <!-- Delivery Address & Logistics Breakdown -->
                <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 mt-4 text-xs">
                    <!-- Address -->
                    <div class="p-3 bg-surface-100/70 dark:bg-surface-800/60 rounded-xl space-y-1">
                        <span class="font-bold text-surface-600 dark:text-surface-300 flex items-center gap-1.5">
                            <MapPin :size="14" class="text-rose-500" />
                            <span>العنوان بالتفصيل:</span>
                        </span>
                        <div class="text-surface-800 dark:text-surface-200 font-medium">
                            {{ receivableStore.clientDetails.streetAddress || receivableStore.clientDetails.clientAddress || 'لم يتم تسجيل عنوان مفصل' }}
                            <span v-if="receivableStore.clientDetails.buildingNumber || receivableStore.clientDetails.floor || receivableStore.clientDetails.apartmentNumber" class="text-surface-500 font-bold block mt-0.5">
                                [ {{ receivableStore.clientDetails.buildingNumber ? `عمارة ${receivableStore.clientDetails.buildingNumber}` : '' }} {{ receivableStore.clientDetails.floor ? `دور ${receivableStore.clientDetails.floor}` : '' }} {{ receivableStore.clientDetails.apartmentNumber ? `شقة ${receivableStore.clientDetails.apartmentNumber}` : '' }} ]
                            </span>
                        </div>
                        <div v-if="receivableStore.clientDetails.landmark" class="text-[11px] text-surface-500">
                            علامة مميزة: {{ receivableStore.clientDetails.landmark }}
                        </div>
                    </div>

                    <!-- Delivery Zone -->
                    <div class="p-3 bg-surface-100/70 dark:bg-surface-800/60 rounded-xl space-y-1">
                        <span class="font-bold text-surface-600 dark:text-surface-300 flex items-center gap-1.5">
                            <Bike :size="14" class="text-amber-500" />
                            <span>منطقة ورسوم التوصيل:</span>
                        </span>
                        <div class="text-surface-800 dark:text-surface-200 font-medium flex items-center gap-2">
                            <span v-if="receivableStore.clientDetails.deliveryZoneName" class="font-bold text-indigo-600 dark:text-indigo-400">
                                {{ receivableStore.clientDetails.deliveryZoneName }}
                            </span>
                            <span v-else class="text-surface-400">غير محددة</span>
                            <span v-if="receivableStore.clientDetails.deliveryFee" class="font-mono text-emerald-600 font-bold text-[11px]">
                                ({{ receivableStore.clientDetails.deliveryFee }} ج.م)
                            </span>
                        </div>
                        <div v-if="receivableStore.clientDetails.deliveryNotes" class="text-[11px] text-surface-500">
                            ملاحظات الطيار: {{ receivableStore.clientDetails.deliveryNotes }}
                        </div>
                    </div>

                    <!-- Financial Balance Pill -->
                    <div class="p-3 bg-surface-100/70 dark:bg-surface-800/60 rounded-xl space-y-1">
                        <span class="font-bold text-surface-600 dark:text-surface-300 flex items-center gap-1.5">
                            <DollarSign :size="14" class="text-emerald-500" />
                            <span>الموقف المالي الإجمالي:</span>
                        </span>
                        <div class="flex items-center justify-between">
                            <span class="text-surface-500">إجمالي المبيعات:</span>
                            <span class="font-mono font-bold text-surface-800 dark:text-surface-200">{{ formatCurrency(receivableStore.clientDetails.totalSales || 0) }}</span>
                        </div>
                        <div class="flex items-center justify-between">
                            <span class="text-surface-500">الرصيد المتبقي (الدين):</span>
                            <span class="font-mono font-black" :class="receivableStore.clientDetails.outstandingBalance > 0 ? 'text-rose-600 dark:text-rose-400 text-sm' : 'text-emerald-600'">
                                {{ formatCurrency(receivableStore.clientDetails.outstandingBalance || 0) }}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Financial Summary Cards -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div class="kpi-card bg-surface-50 dark:bg-surface-800">
                    <div class="kpi-icon-wrap text-blue-500 bg-blue-100 dark:bg-blue-900/30">
                        <Wallet :size="22"/>
                    </div>
                    <div class="kpi-info">
                        <span class="kpi-label">{{ locale === 'ar' ? 'إجمالي المدفوعات المستلمة' : 'Total Payments Received' }}</span>
                        <span class="kpi-value text-blue-600 dark:text-blue-400 font-mono">{{ formatCurrency(receivableStore.clientDetails.totalPaid || 0) }}</span>
                    </div>
                </div>
                <div class="kpi-card bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-900/30">
                    <div class="kpi-icon-wrap text-red-500 bg-red-100 dark:bg-red-900/30">
                        <CreditCard :size="22"/>
                    </div>
                    <div class="kpi-info">
                        <span class="kpi-label text-red-700 dark:text-red-300">{{ locale === 'ar' ? 'الرصيد المستحق (غير مدفوع)' : 'Outstanding Balance (Unpaid)' }}</span>
                        <span class="kpi-value text-red-600 dark:text-red-400 font-mono">{{ formatCurrency(receivableStore.clientDetails.outstandingBalance || 0) }}</span>
                    </div>
                </div>
            </div>

            <div class="content-card mb-6">
                <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border-b border-surface-200 dark:border-surface-700 bg-surface-50/50 dark:bg-surface-900/30 no-print">
                    <div class="flex items-center gap-2">
                        <h2 class="font-bold text-lg">{{ locale === 'ar' ? 'سجل فواتير المبيعات (الآجلة) وتفاصيل الأصناف' : 'Sales Invoices Log & Items Details' }}</h2>
                        <span class="text-xs font-semibold text-surface-500 font-mono">({{ filteredClientInvoices.length }} {{ locale === 'ar' ? 'فاتورة' : 'invoices' }})</span>
                    </div>
                    <div class="flex items-center gap-2 w-full sm:w-auto">
                        <label class="text-xs font-bold text-surface-600 dark:text-surface-400 select-none flex items-center gap-1">
                            <Filter :size="14" /> {{ locale === 'ar' ? 'تصفية الفواتير:' : 'Filter:' }}
                        </label>
                        <Select
                            v-model="invoiceStatusFilter"
                            :options="[
                                { label: locale === 'ar' ? 'جميع الفواتير' : 'All Invoices', value: 'ALL' },
                                { label: locale === 'ar' ? 'الفواتير غير المدفوعة فقط (المستحقات)' : 'Unpaid Invoices Only', value: 'UNPAID' },
                                { label: locale === 'ar' ? 'الفواتير المدفوعة بالكامل فقط' : 'Fully Paid Only', value: 'PAID' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            size="small"
                            class="w-full sm:w-64"
                        />
                    </div>
                </div>
                <DataTable
                    :value="filteredClientInvoices"
                    :loading="receivableStore.loading"
                    :paginator="!isPrintingClient"
                    :rows="isPrintingClient ? 999999 : 10"
                    v-model:expandedRows="expandedRows"
                    dataKey="id"
                    :emptyMessage="locale === 'ar' ? 'لا يوجد فواتير مطابقة لخيارات التصفية' : 'No matching invoices found'"
                    stripedRows
                    class="main-table"
                >
                    <Column style="width: 3.5rem; text-align: center" class="no-print">
                        <template #body="{ data }">
                            <Button
                                type="button"
                                rounded
                                text
                                severity="secondary"
                                size="small"
                                @click.stop="toggleRowExpansion(data)"
                                :title="expandedRows[data.id] ? (locale === 'ar' ? 'إغلاق أصناف الفاتورة' : 'Collapse') : (locale === 'ar' ? 'عرض أصناف الفاتورة' : 'Expand Items')"
                            >
                                <template #icon>
                                    <ChevronDown
                                        :size="18"
                                        class="transition-transform duration-200"
                                        :class="{ 'rotate-180 text-pink-600 font-bold': expandedRows[data.id], 'text-surface-500': !expandedRows[data.id] }"
                                    />
                                </template>
                            </Button>
                        </template>
                    </Column>
                    <Column field="invoiceNo" :header="locale === 'ar' ? 'رقم الفاتورة' : 'Invoice #'" sortable></Column>
                    <Column field="invoiceDate" :header="locale === 'ar' ? 'التاريخ' : 'Date'">
                        <template #body="{ data }"><span class="font-mono">{{ formatDate(data.invoiceDate) }}</span></template>
                    </Column>
                    <Column field="totalAmount" :header="locale === 'ar' ? 'إجمالي الفاتورة' : 'Invoice Total'">
                        <template #body="{ data }"><span class="font-mono">{{ formatCurrency(data.totalAmount) }}</span></template>
                    </Column>
                    <Column field="paidAmount" :header="locale === 'ar' ? 'المدفوع' : 'Paid'">
                        <template #body="{ data }"><span class="font-mono text-emerald-600 font-semibold">{{ formatCurrency(data.paidAmount) }}</span></template>
                    </Column>
                    <Column field="remainingAmount" :header="locale === 'ar' ? 'المتبقي المستحق' : 'Remaining Due'">
                        <template #body="{ data }">
                            <span class="font-bold text-base font-mono" :class="data.remainingAmount > 0 ? 'text-red-500' : 'text-green-500'">
                                {{ formatCurrency(data.remainingAmount) }}
                            </span>
                        </template>
                    </Column>
                    <Column field="paymentStatus" :header="locale === 'ar' ? 'الحالة' : 'Status'">
                        <template #body="{ data }">
                            <span class="status-chip" :class="getPaymentStatusConfig(data.paymentStatus).class">
                                {{ getPaymentStatusConfig(data.paymentStatus).label }}
                            </span>
                        </template>
                    </Column>
                    <Column :header="locale === 'ar' ? 'عرض وطباعة' : 'View & Print'" style="min-width: 150px; text-align: center" class="no-print">
                        <template #body="{ data }">
                            <div class="flex items-center justify-center gap-1">
                                <Button
                                    :label="locale === 'ar' ? 'عرض الأصناف' : 'View Items'"
                                    size="small"
                                    severity="info"
                                    :loading="loadingInvoiceId === data.id"
                                    @click.stop="openInvoiceDetailsDialog(data)"
                                    :title="locale === 'ar' ? 'عرض الأصناف ومحتويات الفاتورة' : 'View invoice items'"
                                >
                                    <template #icon>
                                        <Eye :size="14" class="me-1" />
                                    </template>
                                </Button>
                                <Button
                                    icon="pi pi-print"
                                    size="small"
                                    severity="secondary"
                                    outlined
                                    @click="openInvoiceDetailsDialog(data)"
                                    :title="locale === 'ar' ? 'فتح ومعاينة الفاتورة منفردة' : 'Preview invoice'"
                                >
                                    <template #icon>
                                        <Printer :size="14" />
                                    </template>
                                </Button>
                            </div>
                        </template>
                    </Column>
                    <template #rowexpansion="{ data }">
                        <div class="p-3 bg-surface-50 dark:bg-surface-900/50 rounded-lg my-1">
                            <div class="flex items-center justify-between mb-2">
                                <h4 class="font-bold text-xs text-surface-700 dark:text-surface-300">{{ locale === 'ar' ? `تفاصيل الأصناف والمنتجات المشتراة في الفاتورة (${data.invoiceNo}):` : `Purchased items for invoice (${data.invoiceNo}):` }}</h4>
                                <Button :label="locale === 'ar' ? 'معاينة وطباعة الفاتورة' : 'Preview & Print'" size="small" text severity="primary" @click="openInvoiceDetailsDialog(data)" class="no-print">
                                    <template #icon><Printer :size="14" class="me-1" /></template>
                                </Button>
                            </div>
                            <DataTable :value="data.items" size="small" stripedRows v-if="data.items && data.items.length">
                                <Column field="productName" :header="locale === 'ar' ? 'اسم المنتج' : 'Product Name'"></Column>
                                <Column field="quantity" :header="locale === 'ar' ? 'الكمية والوحدة' : 'Qty & Unit'">
                                    <template #body="{ data: item }">
                                        <span class="font-semibold font-mono">{{ item.quantity }}</span> {{ item.unitName || '' }}
                                    </template>
                                </Column>
                                <Column field="unitPrice" :header="locale === 'ar' ? 'سعر الوحدة' : 'Unit Price'">
                                    <template #body="{ data: item }"><span class="font-mono">{{ formatCurrency(item.unitPrice) }}</span></template>
                                </Column>
                                <Column field="totalPrice" :header="locale === 'ar' ? 'الإجمالي' : 'Total'">
                                    <template #body="{ data: item }">
                                        <span class="font-bold text-surface-900 dark:text-surface-100 font-mono">{{ formatCurrency(item.totalPrice) }}</span>
                                    </template>
                                </Column>
                            </DataTable>
                            <div v-else class="text-xs text-surface-400 p-2">{{ locale === 'ar' ? 'لا توجد تفاصيل أصناف لهذه الفاتورة' : 'No item details for this invoice' }}</div>
                        </div>
                    </template>
                </DataTable>
            </div>

            <!-- Payment History -->
            <div class="content-card mt-4" v-if="receivableStore.clientDetails.paymentHistory && receivableStore.clientDetails.paymentHistory.length > 0">
                <h2 class="font-bold text-lg p-4 border-b border-surface-200 dark:border-surface-700">{{ locale === 'ar' ? 'سجل المدفوعات المستلمة' : 'Received Payments History' }}</h2>
                <DataTable
                    :value="receivableStore.clientDetails.paymentHistory"
                    :loading="receivableStore.loading"
                    paginator
                    :rows="10"
                    :emptyMessage="locale === 'ar' ? 'لا يوجد مدفوعات' : 'No payments found'"
                    stripedRows
                    class="main-table"
                >
                    <Column field="paymentDate" :header="locale === 'ar' ? 'تاريخ الدفع' : 'Payment Date'" sortable>
                        <template #body="{ data }"><span class="font-mono">{{ formatDate(data.paymentDate) }}</span></template>
                    </Column>
                    <Column field="amount" :header="locale === 'ar' ? 'المبلغ' : 'Amount'">
                        <template #body="{ data }">
                            <span class="font-bold text-green-600 font-mono">{{ formatCurrency(data.amount) }}</span>
                        </template>
                    </Column>
                    <Column field="paymentMethod" :header="locale === 'ar' ? 'طريقة الدفع' : 'Payment Method'">
                        <template #body="{ data }">
                            <span class="status-chip status-info">{{ data.paymentMethod }}</span>
                        </template>
                    </Column>
                    <Column field="notes" :header="locale === 'ar' ? 'ملاحظات' : 'Notes'">
                        <template #body="{ data }">{{ data.notes || '—' }}</template>
                    </Column>
                    <Column field="createdBy" :header="locale === 'ar' ? 'بواسطة' : 'Created By'">
                        <template #body="{ data }">{{ data.createdBy || '—' }}</template>
                    </Column>
                </DataTable>
            </div>
        </div>

        <!-- Record Payment Dialog -->
        <Dialog
            v-model:visible="showPaymentDialog"
            :header="locale === 'ar' ? 'تسجيل دفعة مستلمة من عميل' : 'Record Customer Payment'"
            :style="{ width: '450px' }"
            modal
        >
            <div class="flex flex-col gap-4 py-4">
                <div class="flex flex-col gap-2">
                    <label>{{ locale === 'ar' ? 'تخصيص لفاتورة مبيعات معينة (اختياري)' : 'Allocate to specific invoice (Optional)' }}</label>
                    <Select
                        v-model="paymentForm.saleInvoiceId"
                        :options="receivableStore.clientDetails?.invoices?.filter(i => i.remainingAmount > 0) || []"
                        optionLabel="invoiceNo"
                        optionValue="id"
                        :placeholder="locale === 'ar' ? 'تسديد عام (أقدم فواتير أولاً)' : 'General settlement (Oldest first)'"
                        showClear
                        fluid
                    />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">{{ locale === 'ar' ? 'المبلغ المستلم' : 'Received Amount' }}</label>
                    <div class="relative w-full">
                        <InputNumber
                            v-model="paymentForm.amount"
                            :min="0"
                            :minFractionDigits="2"
                            placeholder="0.00"
                            :inputStyle="{ paddingInlineEnd: '2.5rem' }"
                            class="font-mono"
                            fluid
                        />
                        <span class="absolute end-3 top-1/2 -translate-y-1/2 text-surface-400 text-sm pointer-events-none font-semibold select-none">EGP</span>
                    </div>
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">{{ locale === 'ar' ? 'طريقة الدفع' : 'Payment Method' }}</label>
                    <Select
                        v-model="paymentForm.paymentMethod"
                        :options="paymentMethodOptions"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                    />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold">{{ locale === 'ar' ? 'ملاحظات' : 'Notes' }}</label>
                    <Textarea v-model="paymentForm.notes" rows="3" fluid :placeholder="locale === 'ar' ? 'أي ملاحظات إضافية...' : 'Any payment notes...'" />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showPaymentDialog = false" />
                    <Button :label="locale === 'ar' ? 'تأكيد الاستلام' : 'Confirm Receipt'" severity="success" @click="savePayment" :loading="receivableStore.loading" :disabled="!paymentForm.amount" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ Single Invoice Details & Print Dialog (Ultra-Modern) ═══ -->
        <Dialog
            v-model:visible="showInvoiceDialog"
            :header="isPharmacy ? (locale === 'ar' ? 'تفاصيل فاتورة صرف أدوية ومحتوياتها' : 'Prescription & Medicine Invoice Details') : (locale === 'ar' ? 'تفاصيل فاتورة المبيعات وأصنافها' : 'Sales Invoice & Items Details')"
            :style="{ width: '720px', maxWidth: '95vw' }"
            modal
            dismissableMask
            class="premium-detail-dialog"
        >
            <div v-if="selectedInvoice" class="dialog-body">
                <!-- Printable Official Single Invoice Header -->
                <div class="detail-header-card">
                    <div class="detail-header-top">
                        <div class="detail-invoice-icon" :class="{ 'pharmacy-theme': isPharmacy }" style="background: linear-gradient(135deg, #ec4899, #db2777); box-shadow: 0 6px 14px -3px rgba(236, 72, 153, 0.35);">
                            <component :is="isPharmacy ? Pill : Receipt" :size="24" />
                        </div>
                        <div class="detail-invoice-info">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="detail-invoice-no font-mono font-bold">{{ selectedInvoice.invoiceNo }}</span>
                                <span v-if="isPharmacy" class="pharmacy-badge-tag">
                                    <Sparkles :size="12" />
                                    <span>{{ locale === 'ar' ? 'صيدلية' : 'Pharmacy' }}</span>
                                </span>
                            </div>
                            <div class="detail-invoice-meta">
                                <span class="meta-pill">
                                    <UserIcon :size="13" />
                                    <span>{{ isPharmacy ? (locale === 'ar' ? 'المريض / العميل:' : 'Patient / Customer:') : (locale === 'ar' ? 'العميل:' : 'Customer:') }} <strong>{{ receivableStore.clientDetails?.clientName || (locale === 'ar' ? 'عميل عام' : 'General Customer') }}</strong></span>
                                </span>
                                <span class="meta-pill">
                                    <Calendar :size="13" />
                                    <span class="font-mono">{{ formatDate(selectedInvoice.invoiceDate) }}</span>
                                </span>
                            </div>
                        </div>
                        <span class="status-chip" :class="getPaymentStatusConfig(selectedInvoice.paymentStatus).class" style="margin-inline-start: auto;">
                            {{ getPaymentStatusConfig(selectedInvoice.paymentStatus).label }}
                        </span>
                    </div>
                </div>

                <!-- Financial Quick Ribbon -->
                <div class="grid grid-cols-3 gap-2.5">
                    <div class="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 flex flex-col gap-0.5">
                        <span class="text-[11px] font-semibold text-blue-600 dark:text-blue-400">{{ locale === 'ar' ? 'إجمالي الفاتورة' : 'Invoice Total' }}</span>
                        <span class="font-mono font-black text-sm text-blue-900 dark:text-blue-100">{{ formatCurrency(selectedInvoice.totalAmount) }}</span>
                    </div>
                    <div class="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col gap-0.5">
                        <span class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{{ locale === 'ar' ? 'المبلغ المدفوع' : 'Paid Amount' }}</span>
                        <span class="font-mono font-black text-sm text-emerald-900 dark:text-emerald-100">{{ formatCurrency(selectedInvoice.paidAmount) }}</span>
                    </div>
                    <div
                        class="p-3 rounded-xl border flex flex-col gap-0.5"
                        :class="selectedInvoice.remainingAmount > 0 ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-800/60' : 'bg-surface-50 dark:bg-surface-850 border-surface-200 dark:border-surface-750'"
                    >
                        <span class="text-[11px] font-semibold" :class="selectedInvoice.remainingAmount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-surface-500'">{{ locale === 'ar' ? 'المتبقي المستحق' : 'Remaining Due' }}</span>
                        <span class="font-mono font-black text-sm" :class="selectedInvoice.remainingAmount > 0 ? 'text-rose-700 dark:text-rose-300' : 'text-surface-600 dark:text-surface-400'">
                            {{ formatCurrency(selectedInvoice.remainingAmount) }}
                        </span>
                    </div>
                </div>

                <!-- Items Table -->
                <div class="items-section-wrap">
                    <div class="detail-section-title">
                        <Package :size="16" class="text-primary-500" />
                        <span>{{ isPharmacy ? (locale === 'ar' ? 'الأدوية والمستلزمات المباعة' : 'Dispensed Medication & Items') : (locale === 'ar' ? 'أصناف ومحتويات الفاتورة' : 'Invoice Items') }}</span>
                    </div>
                    <DataTable :value="selectedInvoice.items" stripedRows size="small" :emptyMessage="locale === 'ar' ? 'لا توجد تفاصيل أصناف لهذه الفاتورة' : 'No items found for this invoice'" class="rounded-xl border border-surface-200 dark:border-surface-800 overflow-hidden">
                        <Column field="productName" :header="isPharmacy ? (locale === 'ar' ? 'اسم الدواء / المستحضر' : 'Medicine Name') : (locale === 'ar' ? 'اسم المنتج' : 'Product Name')">
                            <template #body="{ data: item }">
                                <span class="font-bold text-surface-900 dark:text-surface-100">{{ item.productName }}</span>
                            </template>
                        </Column>
                        <Column field="quantity" :header="locale === 'ar' ? 'الكمية والوحدة' : 'Qty & Unit'">
                            <template #body="{ data: item }">
                                <span class="font-bold font-mono">{{ item.quantity }}</span> <span class="text-xs text-surface-500">{{ item.unitName || '' }}</span>
                            </template>
                        </Column>
                        <Column field="unitPrice" :header="locale === 'ar' ? 'سعر الوحدة' : 'Unit Price'">
                            <template #body="{ data: item }">
                                <span class="font-mono">{{ formatCurrency(item.unitPrice) }}</span>
                            </template>
                        </Column>
                        <Column field="totalPrice" :header="locale === 'ar' ? 'الإجمالي' : 'Total'">
                            <template #body="{ data: item }">
                                <span class="font-bold font-mono text-surface-900 dark:text-surface-100">{{ formatCurrency(item.totalPrice) }}</span>
                            </template>
                        </Column>
                    </DataTable>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer-custom no-print">
                    <Button :label="locale === 'ar' ? 'طباعة الفاتورة' : 'Print Invoice'" severity="primary" @click="printSingleInvoice">
                        <template #icon><Printer :size="15" class="me-1.5" /></template>
                    </Button>
                    <Button :label="$t('common.close')" outlined severity="secondary" @click="showInvoiceDialog = false" class="ms-auto" />
                </div>
            </template>
        </Dialog>

        <!-- ══════════════════════════════════════════════
             ADD / EDIT CUSTOMER DIALOG (COMPREHENSIVE)
             ══════════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showCustomerModal"
            :header="isEditingCustomer ? (locale === 'ar' ? 'تعديل بيانات العميل والتوصيل' : 'Edit Customer & Delivery Details') : (locale === 'ar' ? 'إضافة عميل جديد شامل (كاش / آجل / دليفري)' : 'Add Comprehensive Customer')"
            :style="{ width: '95vw', maxWidth: '640px' }"
            modal
            dismissableMask
        >
            <div class="flex flex-col gap-3.5 py-1">
                <!-- Section 1: Basic Info -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'اسم العميل' : 'Customer Name' }} <span class="text-red-500">*</span></label>
                        <InputText v-model="customerForm.name" :placeholder="locale === 'ar' ? 'أدخل اسم العميل' : 'Customer name'" fluid size="small" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'رقم الهاتف' : 'Phone Number' }}</label>
                        <InputText v-model="customerForm.phone" placeholder="01xxxxxxxxx" fluid size="small" class="font-mono" />
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'الرقم القومي / الهوية' : 'National ID' }}</label>
                        <InputText v-model="customerForm.nationalId" placeholder="14 رقم" fluid size="small" class="font-mono" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'البريد الإلكتروني (اختياري)' : 'Email' }}</label>
                        <InputText v-model="customerForm.email" placeholder="customer@example.com" fluid size="small" />
                    </div>
                </div>

                <!-- Section 2: Credit & Debt Settings -->
                <div class="p-3 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl space-y-2.5">
                    <div class="text-xs font-bold text-pink-600 dark:text-pink-400 flex items-center gap-1.5">
                        <CreditCard :size="14" />
                        <span>{{ locale === 'ar' ? 'إعدادات الحساب الآجل والائتمان' : 'Credit & Receivable Controls' }}</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                        <div class="flex items-center justify-between p-2.5 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg">
                            <div class="text-xs">
                                <span class="font-bold block">{{ locale === 'ar' ? 'السماح بالبيع الآجل' : 'Allow Debt' }}</span>
                                <span class="text-[10px] text-surface-500">{{ locale === 'ar' ? 'تسجيل مديونيات على الحساب' : 'Permit credit transactions' }}</span>
                            </div>
                            <input type="checkbox" v-model="customerForm.isDebtAllowed" class="w-4 h-4 rounded text-primary cursor-pointer" />
                        </div>
                        <div class="flex flex-col gap-1">
                            <label class="font-bold text-xs">{{ locale === 'ar' ? 'سقف الائتمان (ج.م)' : 'Credit Limit' }}</label>
                            <InputText v-model.number="customerForm.creditLimit" type="number" min="0" placeholder="0.00" fluid size="small" class="font-mono" />
                        </div>
                    </div>
                </div>

                <!-- Section 3: Delivery Address Details -->
                <div class="p-3 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl space-y-2.5">
                    <div class="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                        <Bike :size="14" />
                        <span>{{ locale === 'ar' ? 'بيانات العنوان ومنطقة التوصيل (خاص بالدليفري)' : 'Delivery Address & Zone' }}</span>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300 block mb-0.5">{{ locale === 'ar' ? 'منطقة التوصيل' : 'Delivery Zone' }}</label>
                            <select
                                v-model="customerForm.deliveryZoneId"
                                class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-bold"
                            >
                                <option :value="null">-- بدون تحديد منطقة --</option>
                                <option v-for="z in deliveryStore.zones" :key="z.id" :value="z.id">
                                    {{ z.name }} ({{ z.deliveryFee }} ج.م - ~{{ z.estimatedTimeMinutes }} د)
                                </option>
                            </select>
                        </div>
                        <div>
                            <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300 block mb-0.5">{{ locale === 'ar' ? 'الشارع / العنوان التفصيلي' : 'Street Address' }}</label>
                            <InputText v-model="customerForm.streetAddress" placeholder="اسم الشارع، رقم العقار..." fluid size="small" />
                        </div>
                    </div>

                    <div class="grid grid-cols-3 gap-2">
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">{{ locale === 'ar' ? 'رقم / اسم العمارة' : 'Building' }}</label>
                            <InputText v-model="customerForm.buildingNumber" placeholder="عمارة..." fluid size="small" />
                        </div>
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">{{ locale === 'ar' ? 'الدور / الطابق' : 'Floor' }}</label>
                            <InputText v-model="customerForm.floor" placeholder="الدور..." fluid size="small" />
                        </div>
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">{{ locale === 'ar' ? 'رقم الشقة' : 'Apartment' }}</label>
                            <InputText v-model="customerForm.apartmentNumber" placeholder="شقة..." fluid size="small" />
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">{{ locale === 'ar' ? 'علامة مميزة قريبة' : 'Landmark' }}</label>
                            <InputText v-model="customerForm.landmark" placeholder="بجوار مدرسة، مسجد..." fluid size="small" />
                        </div>
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">{{ locale === 'ar' ? 'تعليمات خاصة للطيار' : 'Delivery Notes' }}</label>
                            <InputText v-model="customerForm.deliveryNotes" placeholder="رن الجرس، لا تستخدم الباب الخلفي..." fluid size="small" />
                        </div>
                    </div>
                </div>

                <!-- Section 4: General Notes -->
                <div class="flex flex-col gap-1">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'ملاحظات عامة' : 'General Notes' }}</label>
                    <InputText v-model="customerForm.notes" :placeholder="locale === 'ar' ? 'أي ملاحظات إضافية عن العميل...' : 'Any additional notes'" fluid size="small" />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2 w-full">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showCustomerModal = false" />
                    <Button
                        :label="isEditingCustomer ? (locale === 'ar' ? 'حفظ التعديلات' : 'Save Changes') : (locale === 'ar' ? 'إضافة العميل' : 'Add Customer')"
                        severity="primary"
                        @click="saveCustomer"
                        :loading="isSavingCustomer"
                        :disabled="!customerForm.name.trim()"
                    />
                </div>
            </template>
        </Dialog>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  CUSTOMER PROFILE DETAILS MODAL                    -->
        <!-- ═══════════════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showCustomerProfileModal"
            modal
            :header="locale === 'ar' ? 'بطاقة وتفاصيل العميل' : 'Customer Profile Details'"
            :style="{ width: '650px', maxWidth: '95vw' }"
            class="customer-profile-dialog"
        >
            <div v-if="selectedCustomerForProfile" class="space-y-4 pt-1">
                <!-- Top Profile Banner -->
                <div class="p-4 rounded-2xl bg-linear-to-br from-surface-100 via-white to-surface-50 dark:from-surface-850 dark:via-surface-900 dark:to-surface-850 border border-surface-200 dark:border-surface-700/80 shadow-xs flex items-center justify-between gap-4">
                    <div class="flex items-center gap-3">
                        <div class="w-14 h-14 rounded-2xl bg-linear-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center text-xl font-black shadow-md shadow-indigo-500/20 shrink-0">
                            {{ (selectedCustomerForProfile.name || selectedCustomerForProfile.clientName || 'ع')[0] }}
                        </div>
                        <div class="flex flex-col">
                            <h3 class="text-base font-black text-surface-900 dark:text-surface-50">
                                {{ selectedCustomerForProfile.name || selectedCustomerForProfile.clientName }}
                            </h3>
                            <div class="flex items-center gap-2 mt-1 flex-wrap">
                                <span
                                    class="px-2 py-0.5 rounded text-[11px] font-bold"
                                    :class="selectedCustomerForProfile.isDebtAllowed !== false ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800'"
                                >
                                    {{ selectedCustomerForProfile.isDebtAllowed !== false ? 'مسموح بالآجل' : 'نقدي فقط / ممنوع الآجل' }}
                                </span>
                                <span v-if="selectedCustomerForProfile.creditLimit > 0" class="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                    سقف الائتمان: {{ formatCurrency(selectedCustomerForProfile.creditLimit) }}
                                </span>
                            </div>
                        </div>
                    </div>
                    <div class="flex flex-col items-end">
                        <span class="text-[10px] text-surface-400">الرصيد المستحق (لنا)</span>
                        <span class="text-lg font-black font-mono" :class="selectedCustomerForProfile.outstandingBalance > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-surface-500'">
                            {{ formatCurrency(selectedCustomerForProfile.outstandingBalance || 0) }}
                        </span>
                    </div>
                </div>

                <!-- Contact & Identifiers Card -->
                <div class="p-3.5 bg-white dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700/80 space-y-2">
                    <div class="text-xs font-bold text-surface-700 dark:text-surface-300 flex items-center gap-1.5 border-b border-surface-100 dark:border-surface-800 pb-1.5">
                        <Phone :size="14" class="text-primary-500" />
                        <span>بيانات الاتصال والهوية:</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div class="flex items-center justify-between p-2 rounded-lg bg-surface-50 dark:bg-surface-900/60">
                            <span class="text-surface-500">رقم الهاتف:</span>
                            <div class="flex items-center gap-1.5">
                                <span class="font-mono font-bold">{{ selectedCustomerForProfile.phone || selectedCustomerForProfile.clientPhone || '—' }}</span>
                                <a
                                    v-if="selectedCustomerForProfile.phone || selectedCustomerForProfile.clientPhone"
                                    :href="`https://wa.me/20${(selectedCustomerForProfile.phone || selectedCustomerForProfile.clientPhone).replace(/^0+/, '')}`"
                                    target="_blank"
                                    class="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                    title="WhatsApp"
                                >
                                    <MessageCircle :size="13" />
                                </a>
                            </div>
                        </div>
                        <div class="flex items-center justify-between p-2 rounded-lg bg-surface-50 dark:bg-surface-900/60">
                            <span class="text-surface-500">الرقم القومي:</span>
                            <span class="font-mono font-bold">{{ selectedCustomerForProfile.nationalId || '—' }}</span>
                        </div>
                        <div class="flex items-center justify-between p-2 rounded-lg bg-surface-50 dark:bg-surface-900/60 sm:col-span-2">
                            <span class="text-surface-500">البريد الإلكتروني:</span>
                            <span class="font-mono">{{ selectedCustomerForProfile.email || selectedCustomerForProfile.clientEmail || '—' }}</span>
                        </div>
                    </div>
                </div>

                <!-- Delivery & Detailed Address Card -->
                <div class="p-3.5 bg-white dark:bg-surface-850 rounded-xl border border-surface-200 dark:border-surface-700/80 space-y-2">
                    <div class="text-xs font-bold text-surface-700 dark:text-surface-300 flex items-center gap-1.5 border-b border-surface-100 dark:border-surface-800 pb-1.5">
                        <MapPin :size="14" class="text-rose-500" />
                        <span>بيانات العنوان والتوصيل الدليفري:</span>
                    </div>
                    <div class="space-y-1.5 text-xs">
                        <div class="flex items-start justify-between gap-2 p-2 rounded-lg bg-surface-50 dark:bg-surface-900/60">
                            <span class="text-surface-500 shrink-0">منطقة التوصيل:</span>
                            <div class="flex items-center gap-1.5">
                                <span v-if="selectedCustomerForProfile.deliveryZoneName" class="font-bold text-indigo-600 dark:text-indigo-400">
                                    {{ selectedCustomerForProfile.deliveryZoneName }}
                                </span>
                                <span v-else class="text-surface-400">غير محددة</span>
                                <span v-if="selectedCustomerForProfile.deliveryFee" class="font-mono text-emerald-600 font-bold text-[11px]">
                                    ({{ selectedCustomerForProfile.deliveryFee }} ج.م)
                                </span>
                            </div>
                        </div>

                        <div class="p-2 rounded-lg bg-surface-50 dark:bg-surface-900/60 space-y-1">
                            <div class="flex items-start justify-between gap-2">
                                <span class="text-surface-500 shrink-0">الشارع / العنوان:</span>
                                <span class="font-medium text-surface-800 dark:text-surface-200 text-end">
                                    {{ selectedCustomerForProfile.streetAddress || selectedCustomerForProfile.address || selectedCustomerForProfile.clientAddress || '—' }}
                                </span>
                            </div>
                            <div v-if="selectedCustomerForProfile.buildingNumber || selectedCustomerForProfile.floor || selectedCustomerForProfile.apartmentNumber" class="flex items-center gap-2 pt-1 border-t border-surface-200/50 dark:border-surface-750 text-[11px] text-surface-600 dark:text-surface-400">
                                <span v-if="selectedCustomerForProfile.buildingNumber">عمارة: {{ selectedCustomerForProfile.buildingNumber }}</span>
                                <span v-if="selectedCustomerForProfile.floor">| دور: {{ selectedCustomerForProfile.floor }}</span>
                                <span v-if="selectedCustomerForProfile.apartmentNumber">| شقة: {{ selectedCustomerForProfile.apartmentNumber }}</span>
                            </div>
                        </div>

                        <div v-if="selectedCustomerForProfile.landmark" class="flex items-center justify-between p-2 rounded-lg bg-surface-50 dark:bg-surface-900/60 text-[11px]">
                            <span class="text-surface-500">علامة مميزة:</span>
                            <span class="text-surface-700 dark:text-surface-300 font-medium">{{ selectedCustomerForProfile.landmark }}</span>
                        </div>

                        <div v-if="selectedCustomerForProfile.deliveryNotes" class="flex items-center justify-between p-2 rounded-lg bg-surface-50 dark:bg-surface-900/60 text-[11px]">
                            <span class="text-surface-500">تعليمات الطيار:</span>
                            <span class="text-surface-700 dark:text-surface-300 font-medium">{{ selectedCustomerForProfile.deliveryNotes }}</span>
                        </div>
                    </div>
                </div>

                <!-- Notes if any -->
                <div v-if="selectedCustomerForProfile.notes || selectedCustomerForProfile.clientNotes" class="p-2.5 bg-amber-50/70 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800 text-xs">
                    <span class="font-bold text-amber-900 dark:text-amber-200 block mb-0.5">ملاحظات:</span>
                    <p class="text-amber-800 dark:text-amber-300">{{ selectedCustomerForProfile.notes || selectedCustomerForProfile.clientNotes }}</p>
                </div>
            </div>

            <template #footer>
                <div class="flex flex-wrap items-center justify-between gap-2 w-full pt-2 border-t border-surface-100 dark:border-surface-800">
                    <Button
                        :label="locale === 'ar' ? 'إغلاق' : 'Close'"
                        severity="secondary"
                        outlined
                        size="small"
                        @click="showCustomerProfileModal = false"
                    />
                    <div class="flex items-center gap-2">
                        <Button
                            :label="locale === 'ar' ? 'تعديل البيانات' : 'Edit'"
                            severity="secondary"
                            size="small"
                            @click="showCustomerProfileModal = false; openEditCustomerModal(selectedCustomerForProfile)"
                        >
                            <template #icon><Edit :size="14" class="me-1" /></template>
                        </Button>
                        <Button
                            :label="locale === 'ar' ? 'كشف الحساب والفواتير' : 'Statement'"
                            severity="primary"
                            size="small"
                            @click="showCustomerProfileModal = false; openClientDetails(selectedCustomerForProfile)"
                        >
                            <template #icon><FileText :size="14" class="me-1" /></template>
                        </Button>
                    </div>
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.receivables-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

.page-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    flex-wrap: wrap;
    gap: 1rem;
    margin-bottom: 1.5rem;
}

.header-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
}

.page-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}
.dark .page-title { color: var(--p-surface-0); }

.page-subtitle {
    font-size: 0.875rem;
    color: var(--p-surface-500);
    margin: 0.125rem 0 0;
}

.content-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    overflow: hidden;
}
.dark .content-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.filter-bar {
    display: flex;
    align-items: center;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
}
.dark .filter-bar {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

.kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1.25rem;
}

.kpi-card {
    border-radius: 1rem;
    padding: 1.25rem;
    display: flex;
    align-items: center;
    gap: 1rem;
    transition: transform 0.2s;
    border: 1px solid var(--p-surface-200);
}
.dark .kpi-card {
    border-color: var(--p-surface-800);
}

.kpi-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.5rem;
    height: 3.5rem;
    border-radius: 1rem;
}

.kpi-info {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.kpi-label {
    font-size: 0.875rem;
    font-weight: 700;
}

.kpi-value {
    font-size: 1.5rem;
    font-weight: 900;
}

/* ─── Detail Dialog Styles in ReceivablesView ─── */
.detail-header-card {
    padding: 1.25rem;
    border-radius: 1rem;
    background: linear-gradient(135deg, rgba(248, 250, 252, 0.9) 0%, rgba(241, 245, 249, 0.6) 100%);
    border: 1px solid rgba(226, 232, 240, 0.9);
    display: flex;
    flex-direction: column;
    gap: 1rem;
    box-shadow: 0 4px 16px -4px rgba(0, 0, 0, 0.04);
}
.dark .detail-header-card {
    background: linear-gradient(135deg, rgba(15, 23, 42, 0.7) 0%, rgba(30, 41, 59, 0.5) 100%);
    border-color: rgba(51, 65, 85, 0.7);
    box-shadow: 0 4px 16px -4px rgba(0, 0, 0, 0.3);
}

.detail-header-top {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.detail-invoice-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 0.875rem;
    color: white;
    flex-shrink: 0;
}

.detail-invoice-info {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    flex: 1;
    min-width: 0;
}

.detail-invoice-no {
    font-size: 1.15rem;
    font-weight: 800;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-surface-900);
}
.dark .detail-invoice-no { color: var(--p-surface-50); }

.pharmacy-badge-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.2rem 0.55rem;
    border-radius: 0.5rem;
    font-size: 0.725rem;
    font-weight: 700;
    background: rgba(16, 185, 129, 0.12);
    border: 1px solid rgba(16, 185, 129, 0.25);
    color: #059669;
}
.dark .pharmacy-badge-tag {
    background: rgba(16, 185, 129, 0.2);
    border-color: rgba(16, 185, 129, 0.4);
    color: #34d399;
}

.detail-invoice-meta {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
}

.meta-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--p-surface-500);
}
.dark .meta-pill { color: var(--p-surface-400); }

.items-section-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
}

.detail-section-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
    font-weight: 800;
    color: var(--p-surface-700);
}
.dark .detail-section-title { color: var(--p-surface-200); }

.dialog-footer-custom {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    gap: 0.75rem;
}

.status-chip {
    padding: 0.25rem 0.5rem;
    border-radius: 0.25rem;
    font-size: 0.75rem;
    font-weight: 700;
}
.status-success { background: rgba(16, 185, 129, 0.15); color: #059669; }
.status-warning { background: rgba(245, 158, 11, 0.15); color: #d97706; }
.status-danger { background: rgba(239, 68, 68, 0.15); color: #ef4444; }
.status-info { background: rgba(59, 130, 246, 0.15); color: #2563eb; }
.dark .status-success { color: #6ee7b7; }
.dark .status-warning { color: #fcd34d; }
.dark .status-danger { color: #fca5a5; }
.dark .status-info { color: #93c5fd; }
</style>
