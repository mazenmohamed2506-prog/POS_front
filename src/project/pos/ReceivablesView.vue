<script setup>
import { ref, onMounted, computed, nextTick } from "vue";
import { useReceivableStore } from "@/stores/pos/receivableStore";
import { useReportStore } from "@/stores/pos/reportStore";
import { usePaymentMethodStore } from "@/stores/pos/paymentMethodStore";
import { useOrderStore } from "@/stores/pos/orderStore";
import {
    CreditCard, Search, HelpCircle, Eye, DollarSign, ArrowRight, Wallet,
    User as UserIcon, FileText, List, Printer, Download, RefreshCw, Phone, Users, Filter, ChevronDown
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const receivableStore = useReceivableStore();
const reportStore = useReportStore();
const paymentMethodStore = usePaymentMethodStore();
const orderStore = useOrderStore();

const reportForm = ref({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
});

const generateReport = () => {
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
const helpSections = [
    {
        title: 'متابعة تحصيلات الذمم المدينة',
        icon: CreditCard,
        color: '#fce7f3',
        iconColor: '#db2777',
        steps: [
            { title: 'كشف مديونيات العملاء', desc: 'عرض أسماء العملاء والمبالغ المستحقة على فواتير المبيعات الآجلة.' },
            { title: 'تسجيل سندات القبض', desc: 'إدخال الدفعات المسددة من العملاء وتحديث رصيد المديونية فوراً.' },
        ]
    }
];
const helpTips = [
    'سجل الدفعات المحصلة فور استلامها لتحديث حساب العميل وتجنب المطالبات المكررة.',
    'طباعة سند القبض يوفر إثباتاً مالياً موجهاً للعميل.'
];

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

onMounted(() => {
    receivableStore.fetchReceivables();
    paymentMethodStore.fetchPaymentMethods('debt_repayment');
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
    return new Intl.NumberFormat("ar-EG", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("ar-EG", {
        year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
    });
};

const getPaymentStatusConfig = (status) => {
    if (status === 'PAID') return { label: 'مدفوع', class: 'status-success' };
    if (status === 'PARTIALLY_PAID') return { label: 'مدفوع جزئياً', class: 'status-warning' };
    if (status === 'UNPAID') return { label: 'غير مدفوع', class: 'status-danger' };
    return { label: status || '—', class: 'status-info' };
};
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
                    <button class="help-icon-btn" @click="showHelp = true" :title="$t('common.info')">
                        <HelpCircle :size="18" />
                    </button>
                </div>
            </div>

            <HelpDrawer
                v-model="showHelp"
                page-title="الذمم المدينة والديون"
                page-subtitle="متابعة ديون العملاء وتسجيل التحصيلات المالية"
                :page-icon="CreditCard"
                header-gradient="linear-gradient(135deg, #ec4899 0%, #db2777 100%)"
                :sections="helpSections"
                :tips="helpTips"
            />

            <Tabs value="data">
                <TabList>
                    <Tab value="data"><List class="inline-block me-2" :size="16" />{{ $t('receivables.customers') }}</Tab>
                    <Tab value="report"><FileText class="inline-block me-2" :size="16" />{{ $t('reports.title') }}</Tab>
                </TabList>
                
                <TabPanels>
                    <TabPanel value="data" class="px-0 py-4">
            <!-- Summary Card -->
            <div class="kpi-grid mb-6">
                <div class="kpi-card bg-pink-50 dark:bg-pink-900/10 border-pink-100 dark:border-pink-900/30">
                    <div class="kpi-icon-wrap bg-white dark:bg-pink-800 text-pink-600 dark:text-pink-100 shadow-sm">
                        <DollarSign :size="22" />
                    </div>
                    <div class="kpi-info">
                        <span class="kpi-label text-pink-700 dark:text-pink-300">إجمالي المبالغ المستحقة لنا (من الـ Backend)</span>
                        <span class="kpi-value text-pink-600 dark:text-pink-400">{{ formatCurrency(receivableStore.totalOutstandingAmount) }}</span>
                    </div>
                </div>
            </div>

            <!-- Table Container Card -->
            <div class="content-card">
                <div class="filter-bar">
                    <div class="relative w-full max-w-xs">
                        <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                        <InputText
                            v-model="filters.global.value"
                            placeholder="بحث باسم العميل..."
                            class="ps-9 w-full"
                            size="small"
                        />
                    </div>
                </div>

                <DataTable
                    :value="receivableStore.receivables"
                    :loading="receivableStore.loading"
                    paginator
                    :rows="15"
                    v-model:filters="filters"
                    :globalFilterFields="['clientName', 'clientPhone']"
                    emptyMessage="لا يوجد عملاء لديهم مبالغ مستحقة"
                    stripedRows
                    removableSort
                    class="main-table"
                >
                    <Column field="clientName" header="العميل" sortable>
                        <template #body="{ data }">
                            <span
                                class="font-bold text-surface-900 dark:text-surface-100 hover:text-pink-600 cursor-pointer transition-colors"
                                @click.stop="openClientDetails(data)"
                            >
                                {{ data.clientName || 'عميل نقدي' }}
                            </span>
                        </template>
                    </Column>
                    <Column field="clientPhone" header="رقم الهاتف">
                        <template #body="{ data }">{{ data.clientPhone || '—' }}</template>
                    </Column>
                    <Column field="outstandingBalance" header="الرصيد المستحق (لنا)" sortable>
                        <template #body="{ data }">
                            <span class="font-bold text-red-500">{{ formatCurrency(data.outstandingBalance) }}</span>
                        </template>
                    </Column>
                    <Column header="إجراءات" style="min-width: 140px; text-align: center">
                        <template #body="{ data }">
                            <Button
                                label="عرض الحساب"
                                severity="info"
                                outlined
                                size="small"
                                :loading="loadingClientId === (data.clientId || data.id)"
                                @click.stop="openClientDetails(data)"
                                title="عرض كشف حساب العميل والتفاصيل"
                            >
                                <template #icon>
                                    <Eye :size="15" class="me-1" />
                                </template>
                            </Button>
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
                                    responsiveLayout="scroll"
                                    class="clean-report-datatable"
                                >
                                    <Column field="customerName" header="اسم العميل" sortable style="min-width: 200px">
                                        <template #body="{ data }">
                                            <div class="flex flex-col">
                                                <span class="font-bold text-surface-900 dark:text-surface-100 text-sm">
                                                    {{ data.customerName || data.clientName || 'عميل غير مسمى' }}
                                                </span>
                                            </div>
                                        </template>
                                    </Column>

                                    <Column field="phone" header="رقم الهاتف" style="min-width: 140px">
                                        <template #body="{ data }">
                                            <span class="font-mono text-xs text-surface-600 dark:text-surface-400" v-if="data.phone">
                                                {{ data.phone }}
                                            </span>
                                            <span v-else class="text-xs text-surface-400">—</span>
                                        </template>
                                    </Column>

                                    <Column field="totalSales" header="إجمالي المبيعات" sortable style="min-width: 130px; text-align: end" v-if="filteredReportItems.some(i => i.totalSales)">
                                        <template #body="{ data }">
                                            <span class="text-sm font-medium text-surface-700 dark:text-surface-300">
                                                {{ formatCurrency(data.totalSales || 0) }}
                                            </span>
                                        </template>
                                    </Column>

                                    <Column field="totalPaid" header="المدفوع" sortable style="min-width: 120px; text-align: end" v-if="filteredReportItems.some(i => i.totalPaid)">
                                        <template #body="{ data }">
                                            <span class="text-sm font-medium text-emerald-600 dark:text-emerald-400">
                                                {{ formatCurrency(data.totalPaid || 0) }}
                                            </span>
                                        </template>
                                    </Column>

                                    <Column field="outstandingBalance" header="الرصيد المتبقي (الدين)" sortable style="min-width: 160px; text-align: end">
                                        <template #body="{ data }">
                                            <span class="font-bold text-rose-600 dark:text-rose-400 text-sm">
                                                {{ formatCurrency(data.outstandingBalance ?? data.balance ?? data.totalDue ?? data.amount ?? 0) }}
                                            </span>
                                        </template>
                                    </Column>

                                    <!-- Summary Footer Row -->
                                    <template #footer>
                                        <div class="report-table-footer">
                                            <div class="footer-stat">
                                                <span class="footer-label">إجمالي العملاء:</span>
                                                <span class="footer-value">{{ filteredReportItems.length }}</span>
                                            </div>
                                            <div class="footer-stat highlight">
                                                <span class="footer-label">إجمالي الديون المستحقة:</span>
                                                <span class="footer-value-highlight text-rose-600">{{ formatCurrency(reportSummary.totalBalance) }}</span>
                                            </div>
                                        </div>
                                    </template>
                                </DataTable>
                            </div>
                        </div>
                        <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                            <FileText :size="48" class="text-surface-300 mx-auto mb-4" />
                            <p class="text-surface-500">قم بتحديد الفترة الزمنية واضغط على توليد التقرير لعرض النتائج.</p>
                        </div>
                    </TabPanel>
                </TabPanels>
            </Tabs>
        </div>

        <!-- Detail View -->
        <div v-else-if="currentView === 'detail' && receivableStore.clientDetails">
            <div class="page-header no-print">
                <div class="flex items-center gap-3">
                    <Button rounded text severity="secondary" @click="backToList" title="العودة للقائمة">
                        <template #icon>
                            <ArrowRight :size="20" />
                        </template>
                    </Button>
                    <div>
                        <h1 class="page-title">{{ receivableStore.clientDetails.clientName || 'عميل' }}</h1>
                        <p class="page-subtitle">تفاصيل الحساب المالي للعميل والمستحقات الآجلة</p>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <Button label="طباعة كشف حساب" severity="secondary" outlined @click="printClientStatement">
                        <template #icon>
                            <Printer :size="16" class="me-1" />
                        </template>
                    </Button>
                    <Button label="تسجيل دفعة مستلمة" severity="success" @click="openPaymentDialog">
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
                        <h2>كشف حساب تفصيلي للعميل (الذمم المدينة)</h2>
                        <p>نظام إدارة المبيعات والمخازن (POS System)</p>
                    </div>
                    <div class="print-header-meta">
                        <p><span>العميل:</span> {{ receivableStore.clientDetails.clientName || '—' }}</p>
                        <p v-if="receivableStore.clientDetails.clientPhone"><span>الهاتف:</span> {{ receivableStore.clientDetails.clientPhone }}</p>
                        <p><span>تاريخ كشف الحساب:</span> {{ new Date().toLocaleDateString('ar-EG') }}</p>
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
                        <span class="kpi-label">إجمالي المدفوعات المستلمة</span>
                        <span class="kpi-value text-blue-600 dark:text-blue-400">{{ formatCurrency(receivableStore.clientDetails.totalPaid || 0) }}</span>
                    </div>
                </div>
                <div class="kpi-card bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-900/30">
                    <div class="kpi-icon-wrap text-red-500 bg-red-100 dark:bg-red-900/30">
                        <CreditCard :size="22"/>
                    </div>
                    <div class="kpi-info">
                        <span class="kpi-label text-red-700 dark:text-red-300">الرصيد المستحق (غير مدفوع)</span>
                        <span class="kpi-value text-red-600 dark:text-red-400">{{ formatCurrency(receivableStore.clientDetails.outstandingBalance || 0) }}</span>
                    </div>
                </div>
            </div>

            <div class="content-card mb-6">
                <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border-b border-surface-200 dark:border-surface-700 bg-surface-50/50 dark:bg-surface-900/30 no-print">
                    <div class="flex items-center gap-2">
                        <h2 class="font-bold text-lg">سجل فواتير المبيعات (الآجلة) وتفاصيل الأصناف</h2>
                        <span class="text-xs font-semibold text-surface-500">({{ filteredClientInvoices.length }} فاتورة)</span>
                    </div>
                    <div class="flex items-center gap-2 w-full sm:w-auto">
                        <label class="text-xs font-bold text-surface-600 dark:text-surface-400 select-none flex items-center gap-1">
                            <Filter :size="14" /> تصفية الفواتير:
                        </label>
                        <Select
                            v-model="invoiceStatusFilter"
                            :options="[
                                { label: 'جميع الفواتير', value: 'ALL' },
                                { label: 'الفواتير غير المدفوعة فقط (المستحقات)', value: 'UNPAID' },
                                { label: 'الفواتير المدفوعة بالكامل فقط', value: 'PAID' }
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
                    emptyMessage="لا يوجد فواتير مطابقة لخيارات التصفية"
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
                                :title="expandedRows[data.id] ? 'إغلاق أصناف الفاتورة' : 'عرض أصناف الفاتورة'"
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
                    <Column field="invoiceNo" header="رقم الفاتورة" sortable></Column>
                    <Column field="invoiceDate" header="التاريخ">
                        <template #body="{ data }">{{ formatDate(data.invoiceDate) }}</template>
                    </Column>
                    <Column field="totalAmount" header="إجمالي الفاتورة">
                        <template #body="{ data }">{{ formatCurrency(data.totalAmount) }}</template>
                    </Column>
                    <Column field="paidAmount" header="المدفوع">
                        <template #body="{ data }">{{ formatCurrency(data.paidAmount) }}</template>
                    </Column>
                    <Column field="remainingAmount" header="المتبقي المستحق">
                        <template #body="{ data }">
                            <span class="font-bold text-base" :class="data.remainingAmount > 0 ? 'text-red-500' : 'text-green-500'">
                                {{ formatCurrency(data.remainingAmount) }}
                            </span>
                        </template>
                    </Column>
                    <Column field="paymentStatus" header="الحالة">
                        <template #body="{ data }">
                            <span class="status-chip" :class="getPaymentStatusConfig(data.paymentStatus).class">
                                {{ getPaymentStatusConfig(data.paymentStatus).label }}
                            </span>
                        </template>
                    </Column>
                    <Column header="عرض وطباعة" style="min-width: 150px; text-align: center" class="no-print">
                        <template #body="{ data }">
                            <div class="flex items-center justify-center gap-1">
                                <Button
                                    label="عرض الأصناف"
                                    size="small"
                                    severity="info"
                                    :loading="loadingInvoiceId === data.id"
                                    @click.stop="openInvoiceDetailsDialog(data)"
                                    title="عرض الأصناف ومحتويات الفاتورة"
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
                                    title="فتح ومعاينة الفاتورة منفردة"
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
                                <h4 class="font-bold text-xs text-surface-700 dark:text-surface-300">تفاصيل الأصناف والمنتجات المشتراة في الفاتورة ({{ data.invoiceNo }}):</h4>
                                <Button label="معاينة وطباعة الفاتورة" size="small" text severity="primary" @click="openInvoiceDetailsDialog(data)" class="no-print">
                                    <template #icon><Printer :size="14" class="me-1" /></template>
                                </Button>
                            </div>
                            <DataTable :value="data.items" size="small" stripedRows responsiveLayout="scroll" v-if="data.items && data.items.length">
                                <Column field="productName" header="اسم المنتج"></Column>
                                <Column field="quantity" header="الكمية والوحدة">
                                    <template #body="{ data: item }">
                                        <span class="font-semibold">{{ item.quantity }}</span> {{ item.unitName || '' }}
                                    </template>
                                </Column>
                                <Column field="unitPrice" header="سعر الوحدة">
                                    <template #body="{ data: item }">{{ formatCurrency(item.unitPrice) }}</template>
                                </Column>
                                <Column field="totalPrice" header="الإجمالي">
                                    <template #body="{ data: item }">
                                        <span class="font-bold text-surface-900 dark:text-surface-100">{{ formatCurrency(item.totalPrice) }}</span>
                                    </template>
                                </Column>
                            </DataTable>
                            <div v-else class="text-xs text-surface-400 p-2">لا توجد تفاصيل أصناف لهذه الفاتورة</div>
                        </div>
                    </template>
                </DataTable>
            </div>

            <!-- Payment History -->
            <div class="content-card mt-4" v-if="receivableStore.clientDetails.paymentHistory && receivableStore.clientDetails.paymentHistory.length > 0">
                <h2 class="font-bold text-lg p-4 border-b border-surface-200 dark:border-surface-700">سجل المدفوعات المستلمة</h2>
                <DataTable
                    :value="receivableStore.clientDetails.paymentHistory"
                    :loading="receivableStore.loading"
                    paginator
                    :rows="10"
                    emptyMessage="لا يوجد مدفوعات"
                    stripedRows
                    class="main-table"
                >
                    <Column field="paymentDate" header="تاريخ الدفع" sortable>
                        <template #body="{ data }">{{ formatDate(data.paymentDate) }}</template>
                    </Column>
                    <Column field="amount" header="المبلغ">
                        <template #body="{ data }">
                            <span class="font-bold text-green-600">{{ formatCurrency(data.amount) }}</span>
                        </template>
                    </Column>
                    <Column field="paymentMethod" header="طريقة الدفع">
                        <template #body="{ data }">
                            <span class="status-chip status-info">{{ data.paymentMethod }}</span>
                        </template>
                    </Column>
                    <Column field="notes" header="ملاحظات">
                        <template #body="{ data }">{{ data.notes || '—' }}</template>
                    </Column>
                    <Column field="createdBy" header="بواسطة">
                        <template #body="{ data }">{{ data.createdBy || '—' }}</template>
                    </Column>
                </DataTable>
            </div>
        </div>

        <!-- Record Payment Dialog -->
        <Dialog
            v-model:visible="showPaymentDialog"
            header="تسجيل دفعة مستلمة من عميل"
            :style="{ width: '450px' }"
            modal
        >
            <div class="flex flex-col gap-4 py-4">
                <div class="flex flex-col gap-2">
                    <label>تخصيص لفاتورة مبيعات معينة (اختياري)</label>
                    <Select
                        v-model="paymentForm.saleInvoiceId"
                        :options="receivableStore.clientDetails?.invoices?.filter(i => i.remainingAmount > 0) || []"
                        optionLabel="invoiceNo"
                        optionValue="id"
                        placeholder="تسديد عام (أقدم فواتير أولاً)"
                        showClear
                        fluid
                    />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">المبلغ المستلم</label>
                    <div class="relative w-full">
                        <InputNumber
                            v-model="paymentForm.amount"
                            :min="0"
                            :minFractionDigits="2"
                            placeholder="0.00"
                            :inputStyle="{ paddingInlineEnd: '2.5rem' }"
                            fluid
                        />
                        <span class="absolute end-3 top-1/2 -translate-y-1/2 text-surface-400 text-sm pointer-events-none font-semibold select-none">ج.م</span>
                    </div>
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">طريقة الدفع</label>
                    <Select
                        v-model="paymentForm.paymentMethod"
                        :options="paymentMethodOptions"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                    />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold">ملاحظات</label>
                    <Textarea v-model="paymentForm.notes" rows="3" fluid />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button label="إلغاء" outlined severity="secondary" @click="showPaymentDialog = false" />
                    <Button label="تأكيد الاستلام" severity="success" @click="savePayment" :loading="receivableStore.loading" :disabled="!paymentForm.amount" />
                </div>
            </template>
        </Dialog>

        <!-- Single Invoice Details & Print Dialog -->
        <Dialog
            v-model:visible="showInvoiceDialog"
            header="تفاصيل الفاتورة وأصنافها"
            :style="{ width: '650px' }"
            modal
        >
            <div v-if="selectedInvoice" class="p-2 flex flex-col gap-4">
                <!-- Printable Official Single Invoice Header -->
                <div class="print-official-header">
                    <div class="print-header-content">
                        <div class="print-header-brand">
                            <h2>فاتورة مبيعات تفصيلية</h2>
                            <p>نظام إدارة المبيعات والمخازن (POS System)</p>
                        </div>
                        <div class="print-header-meta">
                            <p><span>العميل:</span> {{ receivableStore.clientDetails?.clientName || '—' }}</p>
                            <p><span>رقم الفاتورة:</span> {{ selectedInvoice.invoiceNo }}</p>
                            <p><span>تاريخ الفاتورة:</span> {{ formatDate(selectedInvoice.invoiceDate) }}</p>
                        </div>
                    </div>
                </div>

                <!-- Invoice Details Box -->
                <div class="grid grid-cols-3 gap-3 bg-surface-50 dark:bg-surface-800 p-4 rounded-xl border border-surface-200 dark:border-surface-700">
                    <div>
                        <span class="text-xs text-surface-500 block">رقم الفاتورة</span>
                        <span class="font-bold text-base text-pink-600">{{ selectedInvoice.invoiceNo }}</span>
                    </div>
                    <div>
                        <span class="text-xs text-surface-500 block">تاريخ الفاتورة</span>
                        <span class="font-medium text-sm">{{ formatDate(selectedInvoice.invoiceDate) }}</span>
                    </div>
                    <div>
                        <span class="text-xs text-surface-500 block">حالة الدفع</span>
                        <span class="status-chip" :class="getPaymentStatusConfig(selectedInvoice.paymentStatus).class">
                            {{ getPaymentStatusConfig(selectedInvoice.paymentStatus).label }}
                        </span>
                    </div>
                </div>

                <!-- Items Table -->
                <div>
                    <h4 class="font-bold text-sm mb-2 text-surface-700 dark:text-surface-300">أصناف ومحتويات الفاتورة:</h4>
                    <DataTable :value="selectedInvoice.items" stripedRows size="small" emptyMessage="لا توجد تفاصيل أصناف لهذه الفاتورة">
                        <Column field="productName" header="اسم المنتج"></Column>
                        <Column field="quantity" header="الكمية والوحدة">
                            <template #body="{ data: item }">
                                <span class="font-bold">{{ item.quantity }}</span> {{ item.unitName || '' }}
                            </template>
                        </Column>
                        <Column field="unitPrice" header="سعر الوحدة">
                            <template #body="{ data: item }">{{ formatCurrency(item.unitPrice) }}</template>
                        </Column>
                        <Column field="totalPrice" header="الإجمالي">
                            <template #body="{ data: item }">
                                <span class="font-bold text-surface-900 dark:text-surface-100">{{ formatCurrency(item.totalPrice) }}</span>
                            </template>
                        </Column>
                    </DataTable>
                </div>

                <!-- Summary Breakdown -->
                <div class="flex flex-col gap-1.5 border-t border-surface-200 dark:border-surface-700 pt-3 text-sm">
                    <div class="flex justify-between">
                        <span class="text-surface-600">إجمالي الفاتورة:</span>
                        <span class="font-bold">{{ formatCurrency(selectedInvoice.totalAmount) }}</span>
                    </div>
                    <div class="flex justify-between text-blue-600">
                        <span>المبلغ المدفوع:</span>
                        <span class="font-bold">{{ formatCurrency(selectedInvoice.paidAmount) }}</span>
                    </div>
                    <div class="flex justify-between text-red-600 font-bold text-base border-t border-dashed pt-1">
                        <span>المتبقي المستحق:</span>
                        <span>{{ formatCurrency(selectedInvoice.remainingAmount) }}</span>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-between items-center w-full no-print">
                    <Button label="طباعة الفاتورة" severity="primary" @click="printSingleInvoice">
                        <template #icon><Printer :size="16" class="me-1" /></template>
                    </Button>
                    <Button label="إغلاق" outlined severity="secondary" @click="showInvoiceDialog = false" />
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
