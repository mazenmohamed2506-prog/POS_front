<script setup>
import { ref, computed, onMounted, nextTick, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePayrollStore } from "@/modules/finance/stores/payrollStore";
import { useReportStore } from "@/modules/analytics/stores/reportStore";
import { useToastStore } from "@/stores/base/toastStore";
import { validateDateRange } from "@/utilities/functions";
import {
    TrendingUp, ArrowLeft, Search, RefreshCw, Download, Printer, DollarSign,
    Users, FileText, Calendar, CreditCard, Landmark, Wallet, CheckCircle2,
    Building2, User, Clock, ArrowUpRight, Filter, PieChart, Layers
} from "lucide-vue-next";

const { t, locale } = useI18n();
const payrollStore = usePayrollStore();
const reportStore = useReportStore();
const toastStore = useToastStore();

// ── Search & Filter State ──
const searchQuery = ref("");
const methodFilter = ref("all"); // "all", "Cash", "Card", "Transfer"
const activeTab = ref("transactions"); // "transactions" or "employeeSummary"

// ── Date Range & Presets ──
const datePreset = ref("thisMonth");
const paymentLogStartDate = ref(
    new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]
);
const paymentLogEndDate = ref(new Date().toISOString().split('T')[0]);

watch([paymentLogStartDate, paymentLogEndDate], ([start, end], [oldStart, oldEnd]) => {
    if (start && end && !validateDateRange(start, end)) {
        if (start !== oldStart) {
            paymentLogStartDate.value = oldStart || end;
        } else if (end !== oldEnd) {
            paymentLogEndDate.value = oldEnd || start;
        }
    }
});

const applyDatePreset = (preset) => {
    datePreset.value = preset;
    const now = new Date();
    if (preset === "thisMonth") {
        paymentLogStartDate.value = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
        paymentLogEndDate.value = now.toISOString().split('T')[0];
    } else if (preset === "lastMonth") {
        paymentLogStartDate.value = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().split('T')[0];
        paymentLogEndDate.value = new Date(now.getFullYear(), now.getMonth(), 0).toISOString().split('T')[0];
    } else if (preset === "last3Months") {
        paymentLogStartDate.value = new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString().split('T')[0];
        paymentLogEndDate.value = now.toISOString().split('T')[0];
    } else if (preset === "thisYear") {
        paymentLogStartDate.value = new Date(now.getFullYear(), 0, 1).toISOString().split('T')[0];
        paymentLogEndDate.value = now.toISOString().split('T')[0];
    } else if (preset === "all") {
        paymentLogStartDate.value = "";
        paymentLogEndDate.value = "";
    }
    loadPaymentsLog();
};

const loadPaymentsLog = () => {
    if (paymentLogStartDate.value && paymentLogEndDate.value) {
        if (!validateDateRange(paymentLogStartDate.value, paymentLogEndDate.value)) {
            return;
        }
    }
    const params = {};
    if (paymentLogStartDate.value) {
        params.startDate = new Date(paymentLogStartDate.value).toISOString();
    }
    if (paymentLogEndDate.value) {
        params.endDate = new Date(paymentLogEndDate.value + 'T23:59:59').toISOString();
    }
    payrollStore.fetchPayments(params);
};

// ── Single Payment Receipt Voucher Dialog ──
const showPrintReceiptDialog = ref(false);
const printingPayment = ref(null);

const openPrintReceipt = (payment) => {
    printingPayment.value = payment;
    showPrintReceiptDialog.value = true;
};

const triggerPrint = () => {
    window.print();
};

// ── Financial KPI Overview ──
const paymentsSummary = computed(() => {
    const list = payrollStore.payments || [];
    const totalPaid = list.reduce((s, p) => s + (p.amount || 0), 0);
    const count = list.length;
    const avgPayment = count > 0 ? Math.round(totalPaid / count) : 0;
    const uniqueEmployees = new Set(list.map(p => p.employeeName || p.employeeId)).size;
    const cashTotal = list.filter(p => (p.paymentMethod || 'Cash') === 'Cash').reduce((s, p) => s + (p.amount || 0), 0);
    const cardTotal = list.filter(p => p.paymentMethod === 'Card').reduce((s, p) => s + (p.amount || 0), 0);
    const transferTotal = list.filter(p => p.paymentMethod === 'Transfer').reduce((s, p) => s + (p.amount || 0), 0);

    return {
        totalPaid, count, avgPayment, uniqueEmployees,
        cashTotal, cardTotal, transferTotal
    };
});

// ── Filtered Payments ──
const filteredPayments = computed(() => {
    let list = payrollStore.payments || [];

    if (methodFilter.value !== "all") {
        list = list.filter(p => (p.paymentMethod || 'Cash') === methodFilter.value);
    }

    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        list = list.filter(p =>
            (p.employeeName && p.employeeName.toLowerCase().includes(q)) ||
            (p.payPeriod && p.payPeriod.toLowerCase().includes(q)) ||
            (p.notes && p.notes.toLowerCase().includes(q)) ||
            (p.createdBy && p.createdBy.toLowerCase().includes(q))
        );
    }

    return list;
});

// ── Grouped by Employee Summary ──
const employeeGroupedSummary = computed(() => {
    const list = filteredPayments.value;
    const map = {};

    list.forEach(p => {
        const key = p.employeeName || "Unknown";
        if (!map[key]) {
            map[key] = {
                employeeName: key,
                totalPaid: 0,
                transactionCount: 0,
                lastPaymentDate: p.paymentDate,
                methods: new Set()
            };
        }
        map[key].totalPaid += (p.amount || 0);
        map[key].transactionCount += 1;
        if (p.paymentMethod) map[key].methods.add(p.paymentMethod);
        if (new Date(p.paymentDate) > new Date(map[key].lastPaymentDate)) {
            map[key].lastPaymentDate = p.paymentDate;
        }
    });

    return Object.values(map).sort((a, b) => b.totalPaid - a.totalPaid);
});

// ── Export Full CSV ──
const exportReportCsv = () => {
    const items = filteredPayments.value;
    if (items.length === 0) return;
    let csvContent = "\uFEFFرقم العملية,الموظف,تاريخ الدفع,فترة الراتب,المبلغ المدفوع,طريقة الدفع,ملاحظات,بواسطة\n";
    items.forEach(item => {
        const id = item.id || '';
        const emp = `"${(item.employeeName || '').replace(/"/g, '""')}"`;
        const date = item.paymentDate ? new Date(item.paymentDate).toLocaleDateString('ar-EG') : '';
        const period = `"${(item.payPeriod || '').replace(/"/g, '""')}"`;
        const amt = item.amount || 0;
        const method = getPaymentMethodLabel(item.paymentMethod);
        const notes = `"${(item.notes || '').replace(/"/g, '""')}"`;
        const user = `"${(item.createdBy || '').replace(/"/g, '""')}"`;
        csvContent += `${id},${emp},${date},${period},${amt},${method},${notes},${user}\n`;
    });
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `سجل_مدفوعات_الرواتب_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

// ── Helpers ──
const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === 'ar' ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric"
    });
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency", currency: "EGP", minimumFractionDigits: 2
    }).format(val || 0);
};

const getPaymentMethodLabel = (method) => {
    switch (method) {
        case "Cash": return locale.value === 'ar' ? "كاش (Cash)" : "Cash";
        case "Card": return locale.value === 'ar' ? "بطاقة (Card)" : "Card";
        case "Transfer": return locale.value === 'ar' ? "تحويل بنكي (Transfer)" : "Bank Transfer";
        default: return method || (locale.value === 'ar' ? "كاش" : "Cash");
    }
};

const getPaymentMethodSeverity = (method) => {
    switch (method) {
        case "Cash": return "success";
        case "Card": return "info";
        case "Transfer": return "warn";
        default: return "secondary";
    }
};

const getAvatarGradient = (name = "") => {
    const gradients = [
        "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
        "linear-gradient(135deg, #10b981 0%, #059669 100%)",
        "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
        "linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)",
        "linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)",
    ];
    let sum = 0;
    for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
    return gradients[sum % gradients.length];
};

onMounted(() => {
    loadPaymentsLog();
});
</script>

<template>
    <div class="hr-payments-page">
        <!-- Page Header -->
        <div class="page-header no-print">
            <div class="flex items-center gap-3">
                <router-link to="/hr" class="back-btn" :title="locale === 'ar' ? 'رجوع للوحة HR' : 'Back to HR Dashboard'">
                    <ArrowLeft :size="18" />
                </router-link>
                <div class="header-icon-wrap header-icon-indigo">
                    <TrendingUp :size="28" />
                </div>
                <div>
                    <div class="flex items-center gap-2">
                        <h1 class="page-title">{{ locale === 'ar' ? 'سجل المدفوعات والتقارير المالية' : 'Payments & Financial Reports' }}</h1>
                        <span class="count-badge">{{ paymentsSummary.count }} {{ locale === 'ar' ? 'حركة' : 'tx' }}</span>
                    </div>
                    <p class="page-subtitle">{{ locale === 'ar' ? 'متابعة شاملة لكافة عمليات الصرف النقدية والتحويلات مع التقارير والطباعة' : 'Audit log of all salary payouts, payment methods, receipts, and summaries' }}</p>
                </div>
            </div>

            <!-- Actions Bar -->
            <div class="flex items-center gap-2 flex-wrap">
                <Button :label="locale === 'ar' ? 'تصدير الكشف (CSV)' : 'Export CSV'" severity="secondary" outlined size="small" @click="exportReportCsv" :disabled="filteredPayments.length === 0">
                    <template #icon><Download :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'طباعة التقرير' : 'Print Report'" severity="secondary" outlined size="small" @click="triggerPrint" :disabled="filteredPayments.length === 0">
                    <template #icon><Printer :size="15" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- Date Range Filter & Presets Card -->
        <div class="date-filter-card no-print">
            <div class="flex items-center gap-3 flex-wrap flex-1">
                <!-- Date Presets -->
                <div class="preset-buttons-wrap">
                    <button :class="['preset-btn', { active: datePreset === 'thisMonth' }]" @click="applyDatePreset('thisMonth')">
                        {{ locale === 'ar' ? 'هذا الشهر' : 'This Month' }}
                    </button>
                    <button :class="['preset-btn', { active: datePreset === 'lastMonth' }]" @click="applyDatePreset('lastMonth')">
                        {{ locale === 'ar' ? 'الشهر الماضي' : 'Last Month' }}
                    </button>
                    <button :class="['preset-btn', { active: datePreset === 'last3Months' }]" @click="applyDatePreset('last3Months')">
                        {{ locale === 'ar' ? 'آخر 3 أشهر' : 'Last 3 Months' }}
                    </button>
                    <button :class="['preset-btn', { active: datePreset === 'thisYear' }]" @click="applyDatePreset('thisYear')">
                        {{ locale === 'ar' ? 'هذه السنة' : 'This Year' }}
                    </button>
                    <button :class="['preset-btn', { active: datePreset === 'all' }]" @click="applyDatePreset('all')">
                        {{ locale === 'ar' ? 'الكل' : 'All Time' }}
                    </button>
                </div>

                <!-- Custom Range -->
                <div class="flex items-center gap-2">
                    <label class="text-xs font-bold text-surface-500 whitespace-nowrap">{{ locale === 'ar' ? 'من:' : 'From:' }}</label>
                    <InputText type="date" v-model="paymentLogStartDate" size="small" class="w-36 font-mono" @change="datePreset = 'custom'" />
                </div>
                <div class="flex items-center gap-2">
                    <label class="text-xs font-bold text-surface-500 whitespace-nowrap">{{ locale === 'ar' ? 'إلى:' : 'To:' }}</label>
                    <InputText type="date" v-model="paymentLogEndDate" size="small" class="w-36 font-mono" @change="datePreset = 'custom'" />
                </div>
                <Button :label="locale === 'ar' ? 'تطبيق الفلتر' : 'Filter'" size="small" outlined @click="loadPaymentsLog">
                    <template #icon><RefreshCw :size="14" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- KPI Financial Summary Cards -->
        <div class="summary-grid no-print">
            <div class="summary-card card-indigo">
                <div class="icon-box bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600"><DollarSign :size="20" /></div>
                <div>
                    <span class="summary-lbl">{{ locale === 'ar' ? 'إجمالي المبالغ المصروفة' : 'Total Disbursed' }}</span>
                    <span class="summary-val font-mono text-indigo-600 dark:text-indigo-400">{{ formatCurrency(paymentsSummary.totalPaid) }}</span>
                </div>
            </div>

            <div class="summary-card card-blue">
                <div class="icon-box bg-blue-50 dark:bg-blue-950/40 text-blue-600"><FileText :size="20" /></div>
                <div>
                    <span class="summary-lbl">{{ locale === 'ar' ? 'عدد عمليات الصرف' : 'Total Transactions' }}</span>
                    <span class="summary-val font-mono">{{ paymentsSummary.count }}
                        <span class="text-xs font-normal text-surface-400">({{ locale === 'ar' ? 'دفعة مسجلة' : 'payouts' }})</span>
                    </span>
                </div>
            </div>

            <div class="summary-card card-emerald">
                <div class="icon-box bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"><Users :size="20" /></div>
                <div>
                    <span class="summary-lbl">{{ locale === 'ar' ? 'الموظفون المستفيدون' : 'Beneficiaries' }}</span>
                    <span class="summary-val font-mono text-emerald-600 dark:text-emerald-400">{{ paymentsSummary.uniqueEmployees }}
                        <span class="text-xs font-normal text-surface-400">({{ locale === 'ar' ? 'موظف' : 'staff' }})</span>
                    </span>
                </div>
            </div>

            <div class="summary-card card-amber">
                <div class="icon-box bg-amber-50 dark:bg-amber-950/40 text-amber-600"><TrendingUp :size="20" /></div>
                <div>
                    <span class="summary-lbl">{{ locale === 'ar' ? 'متوسط قيمة الدفعة' : 'Average Payout' }}</span>
                    <span class="summary-val font-mono text-amber-600 dark:text-amber-400">{{ formatCurrency(paymentsSummary.avgPayment) }}</span>
                </div>
            </div>
        </div>

        <!-- Controls & View Mode Strip -->
        <div class="controls-strip no-print">
            <div class="flex items-center gap-3 flex-wrap flex-1">
                <!-- Search -->
                <div class="relative w-full max-w-sm">
                    <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <InputText
                        v-model="searchQuery"
                        :placeholder="locale === 'ar' ? 'بحث بالموظف، الفترة، المستخدم، أو البيان...' : 'Search transactions...'"
                        class="ps-9 w-full"
                        size="small"
                    />
                </div>

                <!-- Method Filter Pills -->
                <div class="filter-pills">
                    <button :class="['filter-pill', { active: methodFilter === 'all' }]" @click="methodFilter = 'all'">
                        {{ locale === 'ar' ? 'كل الطرق' : 'All' }}
                    </button>
                    <button :class="['filter-pill', { active: methodFilter === 'Cash' }]" @click="methodFilter = 'Cash'">
                        <span class="dot dot-green"></span>
                        {{ locale === 'ar' ? 'كاش' : 'Cash' }}
                    </button>
                    <button :class="['filter-pill', { active: methodFilter === 'Card' }]" @click="methodFilter = 'Card'">
                        <span class="dot dot-blue"></span>
                        {{ locale === 'ar' ? 'بطاقة' : 'Card' }}
                    </button>
                    <button :class="['filter-pill', { active: methodFilter === 'Transfer' }]" @click="methodFilter = 'Transfer'">
                        <span class="dot dot-amber"></span>
                        {{ locale === 'ar' ? 'تحويل بنكي' : 'Transfer' }}
                    </button>
                </div>
            </div>

            <!-- Tab Switcher (Transactions vs Grouped by Employee) -->
            <div class="tab-toggle-wrap">
                <button
                    :class="['tab-toggle-btn', { active: activeTab === 'transactions' }]"
                    @click="activeTab = 'transactions'"
                >
                    <FileText :size="14" class="me-1" />
                    {{ locale === 'ar' ? 'سجل الحركات' : 'Transactions' }}
                </button>
                <button
                    :class="['tab-toggle-btn', { active: activeTab === 'employeeSummary' }]"
                    @click="activeTab = 'employeeSummary'"
                >
                    <Users :size="14" class="me-1" />
                    {{ locale === 'ar' ? 'ملخص حسب الموظف' : 'By Employee' }}
                </button>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════ -->
        <!-- TAB 1: DETAILED TRANSACTIONS LEDGER -->
        <!-- ═══════════════════════════════════════════ -->
        <div v-if="activeTab === 'transactions'" class="content-card">
            <DataTable
                :value="filteredPayments"
                :loading="payrollStore.isLoading"
                paginator
                :rows="15"
                :rowsPerPageOptions="[10, 15, 25, 50]"
                stripedRows
                removableSort
                class="main-table"
                :emptyMessage="locale === 'ar' ? 'لا توجد رواتب مسجلة في هذه الفترة' : 'No payments found for the selected period'"
            >
                <Column field="id" header="#" sortable>
                    <template #body="{ data }">
                        <span class="font-mono text-surface-400 text-xs">#{{ data.id }}</span>
                    </template>
                </Column>

                <Column field="paymentDate" :header="locale === 'ar' ? 'تاريخ الصرف' : 'Date'" sortable>
                    <template #body="{ data }">
                        <span class="font-mono text-xs">{{ formatDate(data.paymentDate) }}</span>
                    </template>
                </Column>

                <Column field="employeeName" :header="locale === 'ar' ? 'اسم الموظف' : 'Employee'" sortable>
                    <template #body="{ data }">
                        <div class="flex items-center gap-2">
                            <div class="emp-avatar" :style="{ background: getAvatarGradient(data.employeeName) }">
                                {{ (data.employeeName || 'E').charAt(0) }}
                            </div>
                            <span class="font-bold text-surface-900 dark:text-surface-0 whitespace-nowrap">{{ data.employeeName }}</span>
                        </div>
                    </template>
                </Column>

                <Column field="payPeriod" :header="locale === 'ar' ? 'فترة الراتب' : 'Period'" sortable>
                    <template #body="{ data }">
                        <span class="text-xs font-semibold whitespace-nowrap">{{ data.payPeriod || '—' }}</span>
                    </template>
                </Column>

                <Column field="amount" :header="locale === 'ar' ? 'المبلغ المصروف' : 'Amount'" sortable>
                    <template #body="{ data }">
                        <span class="font-bold text-emerald-600 dark:text-emerald-400 font-mono whitespace-nowrap">{{ formatCurrency(data.amount) }}</span>
                    </template>
                </Column>

                <Column field="paymentMethod" :header="locale === 'ar' ? 'طريقة الدفع' : 'Method'" sortable>
                    <template #body="{ data }">
                        <Tag :value="getPaymentMethodLabel(data.paymentMethod)" :severity="getPaymentMethodSeverity(data.paymentMethod)" class="text-xs whitespace-nowrap" />
                    </template>
                </Column>

                <Column field="notes" :header="locale === 'ar' ? 'البيان / الملاحظات' : 'Notes'">
                    <template #body="{ data }">
                        <span class="text-xs text-surface-700 dark:text-surface-300">{{ data.notes || '—' }}</span>
                    </template>
                </Column>

                <Column field="createdBy" :header="locale === 'ar' ? 'بواسطة' : 'User'" sortable>
                    <template #body="{ data }">
                        <span class="text-xs text-surface-500 font-mono whitespace-nowrap">{{ data.createdBy || '—' }}</span>
                    </template>
                </Column>

                <Column :header="locale === 'ar' ? 'إيصال' : 'Receipt'" style="text-align: center" class="no-print">
                    <template #body="{ data }">
                        <button class="action-btn action-print-btn" @click="openPrintReceipt(data)" :title="locale === 'ar' ? 'طباعة سند الصرف' : 'Print Receipt'">
                            <Printer :size="14" />
                        </button>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══════════════════════════════════════════ -->
        <!-- TAB 2: GROUPED BY EMPLOYEE SUMMARY -->
        <!-- ═══════════════════════════════════════════ -->
        <div v-else class="content-card">
            <DataTable
                :value="employeeGroupedSummary"
                :loading="payrollStore.isLoading"
                paginator
                :rows="15"
                stripedRows
                removableSort
                class="main-table"
                :emptyMessage="locale === 'ar' ? 'لا توجد بيانات متاحة' : 'No data available'"
            >
                <Column field="employeeName" :header="locale === 'ar' ? 'اسم الموظف' : 'Employee'" sortable>
                    <template #body="{ data }">
                        <div class="flex items-center gap-2">
                            <div class="emp-avatar" :style="{ background: getAvatarGradient(data.employeeName) }">
                                {{ (data.employeeName || 'E').charAt(0) }}
                            </div>
                            <span class="font-bold text-surface-900 dark:text-surface-0 whitespace-nowrap">{{ data.employeeName }}</span>
                        </div>
                    </template>
                </Column>

                <Column field="totalPaid" :header="locale === 'ar' ? 'إجمالي المدفوع للموظف' : 'Total Paid'" sortable>
                    <template #body="{ data }">
                        <span class="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-base whitespace-nowrap">{{ formatCurrency(data.totalPaid) }}</span>
                    </template>
                </Column>

                <Column field="transactionCount" :header="locale === 'ar' ? 'عدد الدفعات' : 'Payout Count'" sortable>
                    <template #body="{ data }">
                        <span class="text-xs font-mono font-bold whitespace-nowrap">{{ data.transactionCount }} {{ locale === 'ar' ? 'دفعات' : 'times' }}</span>
                    </template>
                </Column>

                <Column field="lastPaymentDate" :header="locale === 'ar' ? 'آخر دفعة مسجلة' : 'Last Payout'" sortable>
                    <template #body="{ data }">
                        <span class="text-xs text-surface-500 font-mono whitespace-nowrap">{{ formatDate(data.lastPaymentDate) }}</span>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══════════════════════════════════════════ -->
        <!-- MODAL: PRINTABLE PAYMENT RECEIPT VOUCHER -->
        <!-- ═══════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showPrintReceiptDialog"
            modal
            :header="locale === 'ar' ? 'سند صرف راتب نقدي' : 'Salary Payment Voucher'"
            :style="{ width: '480px' }"
            :breakpoints="{ '640px': '95vw' }"
        >
            <div v-if="printingPayment" class="receipt-ticket">
                <div class="receipt-head">
                    <Building2 :size="26" class="text-blue-600" />
                    <h3>{{ locale === 'ar' ? 'سند صرف راتب' : 'Salary Payment Voucher' }}</h3>
                    <span class="receipt-badge">#{{ printingPayment.id }}</span>
                </div>

                <div class="receipt-body">
                    <div class="r-row">
                        <span>{{ locale === 'ar' ? 'المستلم (الموظف):' : 'Employee:' }}</span>
                        <strong class="text-surface-900 font-bold">{{ printingPayment.employeeName }}</strong>
                    </div>
                    <div class="r-row">
                        <span>{{ locale === 'ar' ? 'المبلغ المصروف:' : 'Amount Paid:' }}</span>
                        <strong class="text-lg font-mono text-emerald-600">{{ formatCurrency(printingPayment.amount) }}</strong>
                    </div>
                    <div class="r-row">
                        <span>{{ locale === 'ar' ? 'فترة الاستحقاق:' : 'Pay Period:' }}</span>
                        <span class="font-semibold">{{ printingPayment.payPeriod || '—' }}</span>
                    </div>
                    <div class="r-row">
                        <span>{{ locale === 'ar' ? 'طريقة الصرف:' : 'Payment Method:' }}</span>
                        <Tag :value="getPaymentMethodLabel(printingPayment.paymentMethod)" :severity="getPaymentMethodSeverity(printingPayment.paymentMethod)" class="text-xs" />
                    </div>
                    <div class="r-row">
                        <span>{{ locale === 'ar' ? 'البيان / الملاحظات:' : 'Notes:' }}</span>
                        <span>{{ printingPayment.notes || '—' }}</span>
                    </div>
                    <div class="r-row">
                        <span>{{ locale === 'ar' ? 'المسؤول عن الصرف:' : 'Issued By:' }}</span>
                        <span class="font-mono">{{ printingPayment.createdBy || 'System' }}</span>
                    </div>
                    <div class="r-row">
                        <span>{{ locale === 'ar' ? 'تاريخ المعاملة:' : 'Transaction Date:' }}</span>
                        <span class="font-mono">{{ formatDate(printingPayment.paymentDate) }}</span>
                    </div>
                </div>

                <div class="receipt-signatures">
                    <div class="r-sig">
                        <span>{{ locale === 'ar' ? 'توقيع المستلم (الموظف)' : 'Employee Signature' }}</span>
                        <div class="r-line"></div>
                    </div>
                    <div class="r-sig">
                        <span>{{ locale === 'ar' ? 'اعتماد الصندوق / الإدارة' : 'Cashier / Admin Signature' }}</span>
                        <div class="r-line"></div>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="flex justify-end gap-2 no-print">
                    <Button :label="$t('common.close')" severity="secondary" outlined @click="showPrintReceiptDialog = false" />
                    <Button :label="locale === 'ar' ? 'طباعة السند' : 'Print Voucher'" @click="triggerPrint">
                        <template #icon><Printer :size="15" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.hr-payments-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

/* ── Header ── */
.page-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
}

.back-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.625rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    color: var(--p-surface-600);
    text-decoration: none;
    transition: all 0.15s;
}
.dark .back-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}
.back-btn:hover {
    background: var(--p-primary-50);
    border-color: var(--p-primary-300);
    color: var(--p-primary-600);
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
.dark .header-icon-wrap { border-color: var(--p-surface-700); }
.header-icon-indigo { background: rgba(99, 102, 241, 0.08); color: #6366f1; }
.dark .header-icon-indigo { background: rgba(99, 102, 241, 0.15); }

.page-title { font-size: 1.5rem; font-weight: 800; color: var(--p-surface-900); margin: 0; }
.dark .page-title { color: var(--p-surface-0); }
.page-subtitle { font-size: 0.85rem; color: var(--p-surface-500); margin: 0.125rem 0 0; }

.count-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.125rem 0.625rem;
    border-radius: 9999px;
    background: rgba(99, 102, 241, 0.1);
    color: #6366f1;
    font-size: 0.75rem;
    font-weight: 700;
}

/* ── Date Filter Card ── */
.date-filter-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    flex-wrap: wrap;
    gap: 1rem;
}
.dark .date-filter-card { background: var(--p-surface-900); border-color: var(--p-surface-800); }

.preset-buttons-wrap {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--p-surface-100);
    padding: 0.25rem;
    border-radius: 0.625rem;
    flex-wrap: wrap;
}
.dark .preset-buttons-wrap { background: var(--p-surface-800); }

.preset-btn {
    padding: 0.35rem 0.75rem;
    border-radius: 0.5rem;
    border: none;
    background: transparent;
    color: var(--p-surface-600);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}
.dark .preset-btn { color: var(--p-surface-400); }
.preset-btn.active {
    background: var(--p-surface-0);
    color: #6366f1;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.dark .preset-btn.active { background: var(--p-surface-700); color: #818cf8; }

/* ── Summary Grid ── */
.summary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.75rem;
}

.summary-card {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem 1.25rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    border-top: 3px solid;
    transition: all 0.2s;
}
.dark .summary-card { background: var(--p-surface-900); border-color: var(--p-surface-800); }
.card-indigo { border-top-color: #6366f1; }
.card-blue { border-top-color: #3b82f6; }
.card-emerald { border-top-color: #10b981; }
.card-amber { border-top-color: #f59e0b; }

.icon-box {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.summary-lbl {
    display: block;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.02em;
}
.summary-val {
    font-size: 1.2rem;
    font-weight: 800;
    color: var(--p-surface-900);
    font-variant-numeric: tabular-nums;
}
.dark .summary-val { color: var(--p-surface-50); }

/* ── Controls Strip ── */
.controls-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.875rem 1.25rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    flex-wrap: wrap;
}
.dark .controls-strip { background: var(--p-surface-900); border-color: var(--p-surface-800); }

.filter-pills {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--p-surface-100);
    padding: 0.25rem;
    border-radius: 0.625rem;
}
.dark .filter-pills { background: var(--p-surface-800); }

.filter-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.75rem;
    border-radius: 0.5rem;
    border: none;
    background: transparent;
    color: var(--p-surface-600);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}
.dark .filter-pill { color: var(--p-surface-400); }
.filter-pill.active {
    background: var(--p-surface-0);
    color: var(--p-surface-900);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.dark .filter-pill.active { background: var(--p-surface-700); color: var(--p-surface-50); }

.dot { width: 6px; height: 6px; border-radius: 50%; }
.dot-green { background: #10b981; }
.dot-blue { background: #3b82f6; }
.dot-amber { background: #f59e0b; }

.tab-toggle-wrap {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--p-surface-100);
    padding: 0.25rem;
    border-radius: 0.625rem;
}
.dark .tab-toggle-wrap { background: var(--p-surface-800); }

.tab-toggle-btn {
    display: inline-flex;
    align-items: center;
    padding: 0.35rem 0.75rem;
    border-radius: 0.5rem;
    border: none;
    background: transparent;
    color: var(--p-surface-600);
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}
.dark .tab-toggle-btn { color: var(--p-surface-400); }
.tab-toggle-btn.active {
    background: var(--p-surface-0);
    color: #6366f1;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.dark .tab-toggle-btn.active { background: var(--p-surface-700); color: #818cf8; }

/* ── Content Card ── */
.content-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    overflow: hidden;
}
.dark .content-card { background: var(--p-surface-900); border-color: var(--p-surface-800); }

.emp-avatar {
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
    color: #fff;
    font-weight: 700;
    font-size: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.375rem;
    cursor: pointer;
    transition: all 0.15s;
    border: 1px solid var(--p-surface-300);
    background: var(--p-surface-0);
    color: var(--p-surface-600);
}
.dark .action-btn { background: var(--p-surface-800); border-color: var(--p-surface-700); color: var(--p-surface-300); }
.action-btn:hover { background: var(--p-primary-50); border-color: var(--p-primary-300); color: var(--p-primary-600); }

/* ── Receipt Ticket ── */
.receipt-ticket {
    padding: 1.5rem;
    border: 1px dashed var(--p-surface-300);
    border-radius: 0.875rem;
    background: var(--p-surface-50);
}
.dark .receipt-ticket { background: var(--p-surface-900); border-color: var(--p-surface-700); }

.receipt-head {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding-bottom: 1rem;
    border-bottom: 2px solid var(--p-surface-200);
    margin-bottom: 1rem;
}
.dark .receipt-head { border-color: var(--p-surface-700); }

.receipt-badge {
    font-size: 0.75rem;
    font-weight: 700;
    color: #6366f1;
    font-family: monospace;
}

.receipt-body {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    background: var(--p-surface-0);
    padding: 1rem;
    border-radius: 0.5rem;
    border: 1px solid var(--p-surface-200);
}
.dark .receipt-body { background: var(--p-surface-800); border-color: var(--p-surface-700); }

.r-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.85rem;
}

.receipt-signatures {
    display: flex;
    justify-content: space-between;
    margin-top: 2rem;
    gap: 2rem;
}

.r-sig {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: 0.75rem;
    color: var(--p-surface-500);
}

.r-line {
    width: 100%;
    height: 1px;
    background: var(--p-surface-300);
    margin-top: 2rem;
}
.dark .r-line { background: var(--p-surface-700); }

@media (max-width: 768px) {
    .hr-payments-page { padding: 1rem; }
    .summary-grid { grid-template-columns: 1fr; }
}
</style>
