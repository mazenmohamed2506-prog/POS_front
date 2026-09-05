<script setup>
import { ref, computed, onMounted, nextTick } from "vue";
import { useI18n } from "vue-i18n";
import { usePayrollStore } from "@/modules/finance/stores/payrollStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    Layers, DollarSign, RefreshCw, ArrowLeft, CheckCircle2, CircleDot,
    Clock, Search, Download, Printer, Plus, Coins, ShieldCheck,
    CheckCircle, AlertTriangle, FileText, X, Check, Building2, User,
    Calendar, ArrowUpRight, TrendingUp, Filter
} from "lucide-vue-next";

const { t, locale } = useI18n();
const payrollStore = usePayrollStore();
const toastStore = useToastStore();

// ── Search & Filter State ──
const searchQuery = ref("");
const statusFilter = ref("all"); // "all", "Paid", "PartiallyPaid", "Pending"

// ── Period Selection ──
const slipsMonth = ref(new Date().getMonth() + 1);
const slipsYear = ref(new Date().getFullYear());

const monthOptions = computed(() => [
    { label: locale.value === 'ar' ? "يناير" : "January", value: 1 },
    { label: locale.value === 'ar' ? "فبراير" : "February", value: 2 },
    { label: locale.value === 'ar' ? "مارس" : "March", value: 3 },
    { label: locale.value === 'ar' ? "أبريل" : "April", value: 4 },
    { label: locale.value === 'ar' ? "مايو" : "May", value: 5 },
    { label: locale.value === 'ar' ? "يونيو" : "June", value: 6 },
    { label: locale.value === 'ar' ? "يوليو" : "July", value: 7 },
    { label: locale.value === 'ar' ? "أغسطس" : "August", value: 8 },
    { label: locale.value === 'ar' ? "سبتمبر" : "September", value: 9 },
    { label: locale.value === 'ar' ? "أكتوبر" : "October", value: 10 },
    { label: locale.value === 'ar' ? "نوفمبر" : "November", value: 11 },
    { label: locale.value === 'ar' ? "ديسمبر" : "December", value: 12 }
]);

const yearOptions = computed(() => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let y = currentYear - 2; y <= currentYear + 1; y++) {
        years.push({ label: String(y), value: y });
    }
    return years;
});

const loadSlips = () => {
    payrollStore.fetchSlips(slipsMonth.value, slipsYear.value);
};

// ── Generate Obligations Confirmation ──
const showGenerateConfirm = ref(false);

const handleGenerateObligations = async () => {
    showGenerateConfirm.value = false;
    try {
        await payrollStore.generateObligations(slipsMonth.value, slipsYear.value);
        loadSlips();
    } catch { }
};

// ── Slip Status Helpers ──
const getSlipStatusLabel = (status) => {
    switch (status) {
        case "Paid": return locale.value === 'ar' ? "مدفوع بالكامل" : "Fully Paid";
        case "PartiallyPaid": return locale.value === 'ar' ? "مدفوع جزئياً" : "Partially Paid";
        case "Pending": return locale.value === 'ar' ? "معلّق" : "Pending";
        default: return status || (locale.value === 'ar' ? "معلّق" : "Pending");
    }
};

const getSlipStatusSeverity = (status) => {
    switch (status) {
        case "Paid": return "success";
        case "PartiallyPaid": return "warn";
        case "Pending": return "danger";
        default: return "secondary";
    }
};

const getSlipStatusIcon = (status) => {
    switch (status) {
        case "Paid": return CheckCircle2;
        case "PartiallyPaid": return CircleDot;
        case "Pending": return Clock;
        default: return Clock;
    }
};

const getMonthLabel = (m) => {
    const found = monthOptions.value.find(opt => opt.value === m);
    return found ? found.label : String(m);
};

// ── Slip Payment Dialog ──
const showSlipPaymentDialog = ref(false);
const selectedSlip = ref(null);
const slipPaymentForm = ref({
    amount: 0,
    paymentMethod: "Cash",
    notes: ""
});

const paymentMethodOptions = computed(() => [
    { label: locale.value === 'ar' ? "كاش (Cash)" : "Cash", value: "Cash" },
    { label: locale.value === 'ar' ? "بطاقة (Card)" : "Card", value: "Card" },
    { label: locale.value === 'ar' ? "تحويل بنكي (Transfer)" : "Bank Transfer", value: "Transfer" }
]);

const openSlipPayment = (slip) => {
    selectedSlip.value = slip;
    const calcNet = Math.max(0, (slip.baseSalary || 0) + (slip.bonusAmount || 0) - (slip.deductionsAmount || 0) - (slip.advanceAmount || 0));
    const net = (slip.bonusAmount || slip.deductionsAmount || slip.advanceAmount || calcNet) ? calcNet : (slip.baseSalary || 0);
    const rem = Math.max(0, slip.remainingAmount !== undefined && slip.remainingAmount !== null ? slip.remainingAmount : (net - (slip.paidAmount || 0)));
    slipPaymentForm.value = {
        amount: rem > 0 ? rem : (slip.baseSalary || 0),
        paymentMethod: "Cash",
        notes: ""
    };
    showSlipPaymentDialog.value = true;
};

const submitSlipPayment = async () => {
    if (!selectedSlip.value) return;
    const amountVal = Number(slipPaymentForm.value.amount || 0);
    if (amountVal <= 0) {
        toastStore.addWarningToast("يرجى إدخال مبلغ صحيح أكبر من الصفر");
        return;
    }
    try {
        const payload = {
            salarySlipId: Number(selectedSlip.value.id),
            amount: amountVal,
            paymentMethod: slipPaymentForm.value.paymentMethod || "Cash",
            notes: slipPaymentForm.value.notes || null
        };
        await payrollStore.recordSlipPayment(payload);
        showSlipPaymentDialog.value = false;
        loadSlips();
    } catch (err) {
        console.error("Failed to submit slip payment:", err);
        const errMsg = err?.response?.data?.detail || err?.response?.data?.message || (typeof err?.response?.data === "string" ? err.response.data : "") || err?.message || "حدث خطأ أثناء تسجيل الدفعة";
        toastStore.addErrorToast(errMsg);
    }
};

// ── Single Official Printable Payslip Dialog ──
const showPrintPayslipDialog = ref(false);
const printingSlip = ref(null);

const openPrintPayslip = (slip) => {
    printingSlip.value = slip;
    showPrintPayslipDialog.value = true;
};

const triggerPrintPayslip = () => {
    window.print();
};

// ── Summary Stats ──
const slipsSummary = computed(() => {
    const slips = payrollStore.slips || [];
    const totalBase = slips.reduce((s, sl) => s + (sl.baseSalary || 0), 0);
    const totalBonuses = slips.reduce((s, sl) => s + (sl.bonusAmount || 0), 0);
    const totalDeductions = slips.reduce((s, sl) => s + (sl.deductionsAmount || 0), 0);
    const totalAdvances = slips.reduce((s, sl) => s + (sl.advanceAmount || 0), 0);
    const totalNet = slips.reduce((s, sl) => s + (sl.netSalary || (sl.baseSalary + (sl.bonusAmount || 0) - (sl.deductionsAmount || 0) - (sl.advanceAmount || 0))), 0);
    const totalPaid = slips.reduce((s, sl) => s + (sl.paidAmount || 0), 0);
    const totalRemaining = slips.reduce((s, sl) => s + (sl.remainingAmount || 0), 0);
    const paidCount = slips.filter(sl => sl.status === 'Paid').length;
    const progress = totalNet > 0 ? Math.round((totalPaid / totalNet) * 100) : (totalPaid > 0 ? 100 : 0);

    return {
        totalBase, totalBonuses, totalDeductions, totalAdvances,
        totalNet, totalPaid, totalRemaining,
        count: slips.length,
        paidCount,
        progress: Math.min(100, progress)
    };
});

// ── Filtered Slips ──
const filteredSlips = computed(() => {
    let list = payrollStore.slips || [];

    if (statusFilter.value !== "all") {
        list = list.filter(s => s.status === statusFilter.value);
    }

    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        list = list.filter(s => s.employeeName && s.employeeName.toLowerCase().includes(q));
    }

    return list;
});

// ── Export Full Month Register CSV ──
const exportPayrollRegisterCsv = () => {
    const items = filteredSlips.value;
    if (items.length === 0) return;
    let csvContent = "\uFEFFالموظف,الفترة,الراتب الأساسي,مكافآت,خصومات,سلف,الصافي المستحق,المدفوع,المتبقي,الحالة\n";
    items.forEach(item => {
        const emp = `"${(item.employeeName || '').replace(/"/g, '""')}"`;
        const period = `"${getMonthLabel(item.month)} ${item.year}"`;
        const base = item.baseSalary || 0;
        const bonus = item.bonusAmount || 0;
        const ded = item.deductionsAmount || 0;
        const adv = item.advanceAmount || 0;
        const net = item.netSalary || (base + bonus - ded - adv);
        const paid = item.paidAmount || 0;
        const rem = item.remainingAmount || 0;
        const status = getSlipStatusLabel(item.status);
        csvContent += `${emp},${period},${base},${bonus},${ded},${adv},${net},${paid},${rem},${status}\n`;
    });
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `مسير_رواتب_${getMonthLabel(slipsMonth.value)}_${slipsYear.value}.csv`;
    link.click();
};

// ── Print Full Sheet ──
const isPrintingFullSheet = ref(false);
const printFullPayrollSheet = async () => {
    isPrintingFullSheet.value = true;
    await nextTick();
    setTimeout(() => {
        window.print();
        setTimeout(() => { isPrintingFullSheet.value = false; }, 500);
    }, 150);
};

// ── Formatting ──
const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency", currency: "EGP", minimumFractionDigits: 2
    }).format(val || 0);
};

onMounted(() => {
    loadSlips();
});
</script>

<template>
    <div class="hr-payslips-page">
        <!-- Page Header -->
        <div class="page-header no-print">
            <div class="flex items-center gap-3">
                <router-link to="/hr" class="back-btn" :title="locale === 'ar' ? 'رجوع للوحة HR' : 'Back to HR Dashboard'">
                    <ArrowLeft :size="18" />
                </router-link>
                <div class="header-icon-wrap header-icon-emerald">
                    <Layers :size="28" />
                </div>
                <div>
                    <div class="flex items-center gap-2">
                        <h1 class="page-title">{{ locale === 'ar' ? 'مسير وقسائم الرواتب الشهرية' : 'Monthly Salary Slips' }}</h1>
                        <span class="period-badge">{{ getMonthLabel(slipsMonth) }} {{ slipsYear }}</span>
                    </div>
                    <p class="page-subtitle">{{ locale === 'ar' ? 'توليد مسير الرواتب، احتساب الصافي والخصومات، وتسجيل الدفعات وطباعة القسائم' : 'Generate monthly payroll, calculate net due, disburse payments & print payslips' }}</p>
                </div>
            </div>

            <!-- Actions Bar -->
            <div class="flex items-center gap-2 flex-wrap">
                <Button :label="locale === 'ar' ? 'تصدير الكشف (CSV)' : 'Export CSV'" severity="secondary" outlined size="small" @click="exportPayrollRegisterCsv" :disabled="filteredSlips.length === 0">
                    <template #icon><Download :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'طباعة المسير' : 'Print Register'" severity="secondary" outlined size="small" @click="printFullPayrollSheet" :disabled="filteredSlips.length === 0">
                    <template #icon><Printer :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'توليد التزامات الشهر' : 'Generate Month Slips'" severity="warn" size="small" @click="showGenerateConfirm = true" :loading="payrollStore.isLoading">
                    <template #icon><Layers :size="15" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- Month / Year Selector Bar -->
        <div class="period-selector-card no-print">
            <div class="flex items-center gap-3 flex-wrap flex-1">
                <div class="flex items-center gap-2">
                    <label class="text-xs font-bold text-surface-600 dark:text-surface-300 uppercase tracking-wide">{{ locale === 'ar' ? 'الشهر المستهدف:' : 'Target Month:' }}</label>
                    <Select v-model="slipsMonth" :options="monthOptions" optionLabel="label" optionValue="value" size="small" class="w-36" @change="loadSlips" />
                </div>
                <div class="flex items-center gap-2">
                    <label class="text-xs font-bold text-surface-600 dark:text-surface-300 uppercase tracking-wide">{{ locale === 'ar' ? 'السنة:' : 'Year:' }}</label>
                    <Select v-model="slipsYear" :options="yearOptions" optionLabel="label" optionValue="value" size="small" class="w-28" @change="loadSlips" />
                </div>
                <Button :label="locale === 'ar' ? 'تحديث البيانات' : 'Refresh'" size="small" outlined @click="loadSlips">
                    <template #icon><RefreshCw :size="14" class="me-1" /></template>
                </Button>
            </div>

            <!-- Progress Bar inside Period Card -->
            <div v-if="slipsSummary.count > 0" class="period-progress-wrap">
                <div class="flex items-center justify-between text-xs font-bold mb-1">
                    <span class="text-surface-600 dark:text-surface-300">{{ locale === 'ar' ? 'نسبة اكتمال الصرف' : 'Disbursement Rate' }}</span>
                    <span class="text-emerald-600 dark:text-emerald-400 font-mono">{{ slipsSummary.progress }}% ({{ slipsSummary.paidCount }}/{{ slipsSummary.count }})</span>
                </div>
                <div class="progress-track">
                    <div class="progress-fill" :style="{ width: slipsSummary.progress + '%' }"></div>
                </div>
            </div>
        </div>

        <!-- KPI Financial Summary Cards -->
        <div v-if="slipsSummary.count > 0" class="summary-grid no-print">
            <div class="summary-card summary-blue">
                <div class="summary-icon-box icon-blue"><DollarSign :size="20" /></div>
                <div>
                    <span class="summary-label">{{ locale === 'ar' ? 'إجمالي الرواتب الأساسية' : 'Gross Base' }}</span>
                    <span class="summary-value font-mono">{{ formatCurrency(slipsSummary.totalBase) }}</span>
                </div>
            </div>

            <div class="summary-card summary-indigo">
                <div class="summary-icon-box icon-indigo"><FileText :size="20" /></div>
                <div>
                    <span class="summary-label">{{ locale === 'ar' ? 'الصافي المستحق (بعد التسويات)' : 'Total Net Due' }}</span>
                    <span class="summary-value font-mono text-blue-600 dark:text-blue-400">{{ formatCurrency(slipsSummary.totalNet) }}</span>
                </div>
            </div>

            <div class="summary-card summary-green">
                <div class="summary-icon-box icon-green"><CheckCircle2 :size="20" /></div>
                <div>
                    <span class="summary-label">{{ locale === 'ar' ? 'إجمالي المدفوع' : 'Total Paid' }}</span>
                    <span class="summary-value font-mono text-emerald-600 dark:text-emerald-400">{{ formatCurrency(slipsSummary.totalPaid) }}</span>
                </div>
            </div>

            <div class="summary-card summary-red">
                <div class="summary-icon-box icon-red"><AlertTriangle :size="20" /></div>
                <div>
                    <span class="summary-label">{{ locale === 'ar' ? 'إجمالي المتبقي للصرف' : 'Remaining Due' }}</span>
                    <span class="summary-value font-mono text-red-500">{{ formatCurrency(slipsSummary.totalRemaining) }}</span>
                </div>
            </div>
        </div>

        <!-- Filter & Search Controls -->
        <div v-if="slipsSummary.count > 0" class="controls-strip no-print">
            <div class="relative w-full max-w-sm">
                <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                <InputText
                    v-model="searchQuery"
                    :placeholder="locale === 'ar' ? 'بحث باسم الموظف في مسير هذا الشهر...' : 'Search employee...'"
                    class="ps-9 w-full"
                    size="small"
                />
            </div>

            <div class="filter-pills">
                <button
                    :class="['filter-pill', { active: statusFilter === 'all' }]"
                    @click="statusFilter = 'all'"
                >
                    {{ locale === 'ar' ? 'الكل' : 'All' }} ({{ slipsSummary.count }})
                </button>
                <button
                    :class="['filter-pill', { active: statusFilter === 'Paid' }]"
                    @click="statusFilter = 'Paid'"
                >
                    <span class="dot dot-green"></span>
                    {{ locale === 'ar' ? 'مدفوع بالكامل' : 'Paid' }}
                </button>
                <button
                    :class="['filter-pill', { active: statusFilter === 'PartiallyPaid' }]"
                    @click="statusFilter = 'PartiallyPaid'"
                >
                    <span class="dot dot-amber"></span>
                    {{ locale === 'ar' ? 'مدفوع جزئياً' : 'Partial' }}
                </button>
                <button
                    :class="['filter-pill', { active: statusFilter === 'Pending' }]"
                    @click="statusFilter = 'Pending'"
                >
                    <span class="dot dot-red"></span>
                    {{ locale === 'ar' ? 'معلّق' : 'Pending' }}
                </button>
            </div>
        </div>

        <!-- Printable Official Report Header -->
        <div class="print-official-header">
            <div class="print-brand-wrap">
                <h2>{{ locale === 'ar' ? 'كشف مسير الرواتب والأجور الشهرية' : 'Monthly Payroll Register' }}</h2>
                <p>{{ locale === 'ar' ? 'شهر:' : 'Period:' }} {{ getMonthLabel(slipsMonth) }} {{ slipsYear }}</p>
            </div>
            <div class="print-meta font-mono">
                <p>{{ locale === 'ar' ? 'تاريخ الطباعة:' : 'Date:' }} {{ new Date().toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}</p>
                <p>{{ locale === 'ar' ? 'إجمالي الصافي:' : 'Total Net:' }} {{ formatCurrency(slipsSummary.totalNet) }}</p>
            </div>
        </div>

        <!-- Payslips Table Card -->
        <div class="content-card">
            <DataTable
                :value="filteredSlips"
                :loading="payrollStore.isLoading"
                :paginator="!isPrintingFullSheet"
                :rows="isPrintingFullSheet ? 9999 : 15"
                :rowsPerPageOptions="[10, 15, 25, 50]"
                stripedRows
                removableSort
                class="main-table"
                :emptyMessage="locale === 'ar' ? 'لا توجد قسائم رواتب لهذا الشهر — اضغط \'توليد التزامات الشهر\' لإنشائها' : 'No slips found for this month — click \'Generate Month Slips\''"
            >
                <Column field="employeeName" :header="locale === 'ar' ? 'اسم الموظف' : 'Employee'" sortable>
                    <template #body="{ data }">
                        <div class="flex items-center gap-2">
                            <div class="emp-dot"></div>
                            <span class="font-bold text-surface-900 dark:text-surface-0 whitespace-nowrap">{{ data.employeeName }}</span>
                        </div>
                    </template>
                </Column>

                <Column field="baseSalary" :header="locale === 'ar' ? 'الأساسي' : 'Base'" sortable>
                    <template #body="{ data }">
                        <span class="text-surface-700 dark:text-surface-200 font-mono whitespace-nowrap">{{ formatCurrency(data.baseSalary) }}</span>
                    </template>
                </Column>

                <Column :header="locale === 'ar' ? 'التسويات (+/-)' : 'Adjustments'">
                    <template #body="{ data }">
                        <div class="flex items-center gap-1.5 flex-wrap text-xs font-mono">
                            <span v-if="data.bonusAmount > 0" class="text-emerald-600 font-bold bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded" :title="locale === 'ar' ? 'مكافأة' : 'Bonus'">
                                +{{ formatCurrency(data.bonusAmount) }}
                            </span>
                            <span v-if="data.deductionsAmount > 0" class="text-red-500 font-bold bg-red-50 dark:bg-red-950/40 px-1.5 py-0.5 rounded" :title="locale === 'ar' ? 'خصم' : 'Deduction'">
                                -{{ formatCurrency(data.deductionsAmount) }}
                            </span>
                            <span v-if="data.advanceAmount > 0" class="text-amber-600 font-bold bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded" :title="locale === 'ar' ? 'سلفة' : 'Advance'">
                                -{{ formatCurrency(data.advanceAmount) }}
                            </span>
                            <span v-if="!data.bonusAmount && !data.deductionsAmount && !data.advanceAmount" class="text-surface-400">
                                —
                            </span>
                        </div>
                    </template>
                </Column>

                <Column field="netSalary" :header="locale === 'ar' ? 'الصافي المستحق' : 'Net Due'" sortable>
                    <template #body="{ data }">
                        <span class="font-bold text-blue-600 dark:text-blue-400 text-sm font-mono whitespace-nowrap">
                            {{ formatCurrency(data.netSalary || (data.baseSalary + (data.bonusAmount || 0) - (data.deductionsAmount || 0) - (data.advanceAmount || 0))) }}
                        </span>
                    </template>
                </Column>

                <Column field="paidAmount" :header="locale === 'ar' ? 'المدفوع / المتبقي' : 'Paid / Balance'" sortable>
                    <template #body="{ data }">
                        <div class="flex flex-col text-xs font-mono">
                            <span class="font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">{{ formatCurrency(data.paidAmount) }}</span>
                            <span v-if="data.remainingAmount > 0" class="text-red-500 font-bold whitespace-nowrap">{{ locale === 'ar' ? 'متبقي:' : 'Rem:' }} {{ formatCurrency(data.remainingAmount) }}</span>
                        </div>
                    </template>
                </Column>

                <Column field="status" :header="locale === 'ar' ? 'الحالة' : 'Status'" sortable>
                    <template #body="{ data }">
                        <Tag :value="getSlipStatusLabel(data.status)" :severity="getSlipStatusSeverity(data.status)" class="text-xs font-semibold whitespace-nowrap" />
                    </template>
                </Column>

                <Column :header="locale === 'ar' ? 'الإجراءات' : 'Actions'" style="text-align: center" class="no-print">
                    <template #body="{ data }">
                        <div class="flex gap-1 justify-center items-center">
                            <!-- Pay Slip Button -->
                            <Button
                                v-if="data.status !== 'Paid'"
                                :label="locale === 'ar' ? 'صرف' : 'Pay'"
                                size="small"
                                severity="success"
                                @click="openSlipPayment(data)"
                                class="p-button-sm"
                            >
                                <template #icon><DollarSign :size="13" class="me-1" /></template>
                            </Button>
                            <span v-else class="text-xs text-emerald-600 font-bold whitespace-nowrap px-1">✓ {{ locale === 'ar' ? 'مكتمل' : 'Paid' }}</span>

                            <!-- Print Single Payslip Button -->
                            <button
                                class="action-print-btn cursor-pointer"
                                @click="openPrintPayslip(data)"
                                :title="locale === 'ar' ? 'طباعة قسيمة الراتب' : 'Print Payslip'"
                            >
                                <Printer :size="14" />
                            </button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══════════════════════════════════════════ -->
        <!-- MODAL: OFFICIAL PRINTABLE PAYSLIP -->
        <!-- ═══════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showPrintPayslipDialog"
            modal
            :header="locale === 'ar' ? 'قسيمة راتب الموظف (Payslip)' : 'Employee Payslip'"
            :style="{ width: '560px' }"
            :breakpoints="{ '640px': '95vw' }"
        >
            <div v-if="printingSlip" id="printable-payslip" class="payslip-ticket">
                <!-- Header -->
                <div class="ticket-header">
                    <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                            <Building2 :size="24" class="text-blue-600" />
                            <span class="ticket-company-title">{{ $t('common.appName') }}</span>
                        </div>
                        <span class="ticket-badge">{{ getSlipStatusLabel(printingSlip.status) }}</span>
                    </div>
                    <h3 class="ticket-main-title">{{ locale === 'ar' ? 'قسيمة صرف راتب شهرية' : 'Monthly Salary Payslip' }}</h3>
                    <p class="ticket-period font-mono">{{ getMonthLabel(printingSlip.month) }} {{ printingSlip.year }}</p>
                </div>

                <!-- Employee Info -->
                <div class="ticket-emp-info">
                    <div class="ticket-row">
                        <span class="ticket-lbl">{{ locale === 'ar' ? 'اسم الموظف:' : 'Employee Name:' }}</span>
                        <span class="ticket-val font-bold">{{ printingSlip.employeeName }}</span>
                    </div>
                    <div class="ticket-row">
                        <span class="ticket-lbl">{{ locale === 'ar' ? 'رقم القسيمة:' : 'Slip ID:' }}</span>
                        <span class="ticket-val font-mono">#{{ printingSlip.id }}</span>
                    </div>
                    <div class="ticket-row">
                        <span class="ticket-lbl">{{ locale === 'ar' ? 'تاريخ الإصدار:' : 'Issue Date:' }}</span>
                        <span class="ticket-val font-mono">{{ new Date().toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}</span>
                    </div>
                </div>

                <!-- Financial Table -->
                <div class="ticket-calc-table">
                    <div class="calc-row">
                        <span>{{ locale === 'ar' ? 'الراتب الأساسي' : 'Base Salary' }}</span>
                        <span class="font-mono">{{ formatCurrency(printingSlip.baseSalary) }}</span>
                    </div>
                    <div v-if="printingSlip.bonusAmount > 0" class="calc-row text-emerald-600">
                        <span>{{ locale === 'ar' ? '(+) المكافآت والبونص' : '(+) Bonuses' }}</span>
                        <span class="font-mono">+{{ formatCurrency(printingSlip.bonusAmount) }}</span>
                    </div>
                    <div v-if="printingSlip.deductionsAmount > 0" class="calc-row text-red-500">
                        <span>{{ locale === 'ar' ? '(-) الخصومات والجزاءات' : '(-) Deductions' }}</span>
                        <span class="font-mono">-{{ formatCurrency(printingSlip.deductionsAmount) }}</span>
                    </div>
                    <div v-if="printingSlip.advanceAmount > 0" class="calc-row text-amber-600">
                        <span>{{ locale === 'ar' ? '(-) السلف المستقطعة' : '(-) Advances Settled' }}</span>
                        <span class="font-mono">-{{ formatCurrency(printingSlip.advanceAmount) }}</span>
                    </div>

                    <div class="calc-divider"></div>

                    <div class="calc-row calc-net">
                        <span class="font-bold">{{ locale === 'ar' ? 'الصافي المستحق' : 'Net Payable' }}</span>
                        <span class="font-bold font-mono text-blue-600 text-base">
                            {{ formatCurrency(printingSlip.netSalary || (printingSlip.baseSalary + (printingSlip.bonusAmount || 0) - (printingSlip.deductionsAmount || 0) - (printingSlip.advanceAmount || 0))) }}
                        </span>
                    </div>

                    <div class="calc-row text-emerald-600">
                        <span>{{ locale === 'ar' ? 'المبلغ المصروف والمدفوع' : 'Paid Amount' }}</span>
                        <span class="font-mono font-bold">{{ formatCurrency(printingSlip.paidAmount) }}</span>
                    </div>

                    <div v-if="printingSlip.remainingAmount > 0" class="calc-row text-red-500">
                        <span>{{ locale === 'ar' ? 'المتبقي للصرف' : 'Remaining Due' }}</span>
                        <span class="font-mono font-bold">{{ formatCurrency(printingSlip.remainingAmount) }}</span>
                    </div>
                </div>

                <!-- Signatures -->
                <div class="ticket-signatures">
                    <div class="sig-box">
                        <span>{{ locale === 'ar' ? 'توقيع المستلم (الموظف)' : 'Employee Signature' }}</span>
                        <div class="sig-line"></div>
                    </div>
                    <div class="sig-box">
                        <span>{{ locale === 'ar' ? 'اعتماد الإدارة / الحسابات' : 'Authorized Signature' }}</span>
                        <div class="sig-line"></div>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="flex justify-end gap-2 no-print">
                    <Button :label="$t('common.close')" severity="secondary" outlined @click="showPrintPayslipDialog = false" />
                    <Button :label="locale === 'ar' ? 'طباعة القسيمة' : 'Print Slip'" @click="triggerPrintPayslip">
                        <template #icon><Printer :size="15" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- ═══════════════════════════════════════════ -->
        <!-- MODAL: RECORD SLIP PAYMENT -->
        <!-- ═══════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showSlipPaymentDialog"
            :header="locale === 'ar' ? 'تسجيل صرف دفعة على القسيمة' : 'Record Slip Payment'"
            modal
            :style="{ width: '480px' }"
            :breakpoints="{ '640px': '95vw' }"
        >
            <div v-if="selectedSlip" class="flex flex-col gap-4 py-2">
                <div class="slip-payment-summary-box">
                    <div class="flex items-center justify-between mb-1">
                        <span class="font-bold text-base text-surface-900 dark:text-surface-0">{{ selectedSlip.employeeName }}</span>
                        <span class="text-xs text-surface-500 font-mono">{{ getMonthLabel(selectedSlip.month) }} {{ selectedSlip.year }}</span>
                    </div>
                    <div class="flex items-center justify-between text-xs text-surface-600 dark:text-surface-300">
                        <span>{{ locale === 'ar' ? 'المتبقي للصرف:' : 'Remaining:' }}</span>
                        <span class="font-bold text-red-500 font-mono text-sm">{{ formatCurrency(selectedSlip.remainingAmount) }}</span>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'المبلغ المراد صرفه (ج.م) *' : 'Amount (EGP) *' }}</label>
                        <InputNumber v-model="slipPaymentForm.amount" mode="currency" currency="EGP" :locale="locale === 'ar' ? 'ar-EG' : 'en-US'" :min="0" fluid />
                    </div>
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'طريقة الصرف' : 'Payment Method' }}</label>
                        <Select v-model="slipPaymentForm.paymentMethod" :options="paymentMethodOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                </div>

                <div class="flex flex-col gap-2">
                    <label class="font-bold text-sm">{{ locale === 'ar' ? 'ملاحظات الصرف' : 'Payment Notes' }}</label>
                    <Textarea v-model="slipPaymentForm.notes" rows="2" :placeholder="locale === 'ar' ? 'مثال: تسليم كاش باليد / تحويل فودافون كاش' : 'Notes'" fluid />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showSlipPaymentDialog = false" />
                    <Button :label="locale === 'ar' ? 'تأكيد الصرف' : 'Confirm Payment'" severity="success" @click="submitSlipPayment" :loading="payrollStore.isLoading" />
                </div>
            </template>
        </Dialog>

        <!-- Confirm Generate Obligations -->
        <Dialog v-model:visible="showGenerateConfirm" :header="locale === 'ar' ? 'تأكيد توليد التزامات الرواتب' : 'Confirm Payroll Generation'" modal :style="{ width: '440px' }">
            <div class="flex items-start gap-3 py-2">
                <AlertTriangle :size="28" class="text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                    <p class="font-bold mb-1">{{ locale === 'ar' ? 'توليد مسير الرواتب لشهر' : 'Generate slips for' }} {{ getMonthLabel(slipsMonth) }} {{ slipsYear }}؟</p>
                    <p class="text-xs text-surface-500">{{ locale === 'ar' ? 'سيتم احتساب الرواتب الأساسية لجميع الموظفين النشطين مع تطبيق السلف والمكافآت والخصومات المسجلة لهذا الشهر.' : 'Base salaries for all active staff will be calculated along with recorded bonuses, deductions, and advances.' }}</p>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showGenerateConfirm = false" />
                    <Button :label="locale === 'ar' ? 'توليد المسير الآن' : 'Generate Now'" severity="warn" @click="handleGenerateObligations" />
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.hr-payslips-page {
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

.header-icon-emerald { background: rgba(16, 185, 129, 0.08); color: #10b981; }
.dark .header-icon-emerald { background: rgba(16, 185, 129, 0.15); }

.page-title { font-size: 1.5rem; font-weight: 800; color: var(--p-surface-900); margin: 0; }
.dark .page-title { color: var(--p-surface-0); }
.page-subtitle { font-size: 0.85rem; color: var(--p-surface-500); margin: 0.125rem 0 0; }

.period-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.125rem 0.625rem;
    border-radius: 9999px;
    background: rgba(16, 185, 129, 0.1);
    color: #10b981;
    font-size: 0.75rem;
    font-weight: 700;
}

/* ── Period Selector Card ── */
.period-selector-card {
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
.dark .period-selector-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.period-progress-wrap {
    min-width: 240px;
    display: flex;
    flex-direction: column;
}

.progress-track {
    height: 8px;
    background: var(--p-surface-200);
    border-radius: 9999px;
    overflow: hidden;
}
.dark .progress-track { background: var(--p-surface-700); }

.progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #10b981, #059669);
    border-radius: 9999px;
    transition: width 0.4s ease;
}

/* ── Summary Cards ── */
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
.summary-blue { border-top-color: #3b82f6; }
.summary-indigo { border-top-color: #6366f1; }
.summary-green { border-top-color: #10b981; }
.summary-red { border-top-color: #ef4444; }

.summary-icon-box {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.icon-blue { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
.icon-indigo { background: rgba(99, 102, 241, 0.1); color: #6366f1; }
.icon-green { background: rgba(16, 185, 129, 0.1); color: #10b981; }
.icon-red { background: rgba(239, 68, 68, 0.1); color: #ef4444; }

.summary-label {
    display: block;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.02em;
}
.summary-value {
    font-size: 1.2rem;
    font-weight: 800;
    color: var(--p-surface-900);
    font-variant-numeric: tabular-nums;
}
.dark .summary-value { color: var(--p-surface-50); }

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
.dark .filter-pill.active {
    background: var(--p-surface-700);
    color: var(--p-surface-50);
}

.dot { width: 6px; height: 6px; border-radius: 50%; }
.dot-green { background: #10b981; }
.dot-amber { background: #f59e0b; }
.dot-red { background: #ef4444; }

/* ── Content Card ── */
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

.emp-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #10b981;
}

.action-print-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.375rem;
    border: 1px solid var(--p-surface-300);
    background: var(--p-surface-0);
    color: var(--p-surface-600);
    transition: all 0.15s;
}
.dark .action-print-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}
.action-print-btn:hover {
    background: var(--p-primary-50);
    border-color: var(--p-primary-300);
    color: var(--p-primary-600);
}

/* ── Printable Payslip Ticket ── */
.payslip-ticket {
    padding: 1.5rem;
    border: 1px dashed var(--p-surface-300);
    border-radius: 0.875rem;
    background: var(--p-surface-50);
    color: var(--p-surface-900);
}
.dark .payslip-ticket {
    background: var(--p-surface-900);
    border-color: var(--p-surface-700);
    color: var(--p-surface-50);
}

.ticket-header {
    text-align: center;
    padding-bottom: 1rem;
    border-bottom: 2px solid var(--p-surface-200);
    margin-bottom: 1rem;
}
.dark .ticket-header { border-color: var(--p-surface-700); }

.ticket-company-title { font-weight: 800; font-size: 0.95rem; }
.ticket-badge {
    font-size: 0.7rem;
    font-weight: 700;
    padding: 0.15rem 0.5rem;
    border-radius: 9999px;
    background: rgba(16, 185, 129, 0.1);
    color: #10b981;
}

.ticket-main-title {
    font-size: 1.15rem;
    font-weight: 800;
    margin: 0.75rem 0 0.25rem;
}
.ticket-period { font-size: 0.8rem; color: var(--p-surface-500); margin: 0; }

.ticket-emp-info {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    padding: 0.75rem 1rem;
    background: var(--p-surface-0);
    border-radius: 0.5rem;
    border: 1px solid var(--p-surface-200);
    margin-bottom: 1rem;
}
.dark .ticket-emp-info { background: var(--p-surface-800); border-color: var(--p-surface-700); }

.ticket-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.8rem;
}
.ticket-lbl { color: var(--p-surface-500); }

.ticket-calc-table {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.75rem 1rem;
    background: var(--p-surface-0);
    border-radius: 0.5rem;
    border: 1px solid var(--p-surface-200);
}
.dark .ticket-calc-table { background: var(--p-surface-800); border-color: var(--p-surface-700); }

.calc-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.85rem;
}

.calc-divider {
    height: 1px;
    background: var(--p-surface-200);
    margin: 0.25rem 0;
}
.dark .calc-divider { background: var(--p-surface-700); }

.calc-net {
    font-size: 0.95rem;
    padding: 0.25rem 0;
}

.ticket-signatures {
    display: flex;
    justify-content: space-between;
    margin-top: 2rem;
    gap: 2rem;
}

.sig-box {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: 0.75rem;
    color: var(--p-surface-500);
}

.sig-line {
    width: 100%;
    height: 1px;
    background: var(--p-surface-300);
    margin-top: 2rem;
}
.dark .sig-line { background: var(--p-surface-700); }

.slip-payment-summary-box {
    padding: 0.75rem 1rem;
    border-radius: 0.5rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-200);
}
.dark .slip-payment-summary-box { background: var(--p-surface-800); border-color: var(--p-surface-700); }

/* Print Official Header */
.print-official-header { display: none; }

@media print {
    .no-print { display: none !important; }
    .print-official-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 2px solid #000;
        padding-bottom: 1rem;
        margin-bottom: 1.5rem;
    }
}

@media (max-width: 768px) {
    .hr-payslips-page { padding: 1rem; }
    .summary-grid { grid-template-columns: 1fr; }
}
</style>
