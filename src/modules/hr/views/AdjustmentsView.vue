<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { usePayrollStore } from "@/modules/finance/stores/payrollStore";
import { useHrOperationsStore } from "@/modules/hr/stores/hrOperationsStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    Coins, ArrowLeft, Search, Trash2, RefreshCw, Gift, MinusCircle, Scale,
    Plus, Download, Printer, AlertTriangle, CheckCircle2, TrendingUp,
    FileText, Calendar, Building2, User, Clock, ArrowUpRight, Award, Check
} from "lucide-vue-next";

const { t, locale } = useI18n();
const payrollStore = usePayrollStore();
const hrStore = useHrOperationsStore();
const toastStore = useToastStore();

// ── Commission Engine State ──
const showCommissionDialog = ref(false);
const handleRunCommissions = async () => {
    try {
        await hrStore.runCommissionCalculation({
            month: slipsMonth.value,
            year: slipsYear.value,
            autoInjectIntoSalaryAdjustments: true
        });
        loadAdjustments();
    } catch { }
};

// ── Filters & Search ──
const searchQuery = ref("");
const typeFilter = ref("all"); // "all", "Advance", "Bonus", "Deduction"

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

const loadAdjustments = () => {
    payrollStore.fetchAdjustments({ month: slipsMonth.value, year: slipsYear.value });
};

// ── Reason Presets ──
const reasonPresets = {
    Bonus: [
        "مكافأة أداء متميز", "بونص تحقيق التارجت", "بدل عمل إضافي (Overtime)", "مكافأة موسمية / أعياد"
    ],
    Deduction: [
        "خصم تأخير عن الشيفت", "خصم غياب بدون إذن", "عجز في تسليم الكاش", "تلفيات أو كسر مستلزمات"
    ],
    Advance: [
        "سلفة شخصية طارئة", "سلفة مقسطة لشراء مستلزمات", "سلفة علاجية", "سلفة مخصومة من الراتب القادم"
    ]
};

// ── Adjustment Form & Dialog ──
const showAdjustmentDialog = ref(false);
const adjustmentForm = ref({
    employeeId: null,
    type: "Advance",
    amount: 0,
    month: slipsMonth.value,
    year: slipsYear.value,
    isInstallment: false,
    installmentMonths: 6,
    reason: ""
});

const adjustmentTypeOptions = computed(() => [
    { label: locale.value === 'ar' ? "سُلفة (Advance)" : "Advance", value: "Advance" },
    { label: locale.value === 'ar' ? "خصم / جزاء (Deduction)" : "Deduction", value: "Deduction" },
    { label: locale.value === 'ar' ? "مكافأة / بونص (Bonus)" : "Bonus", value: "Bonus" }
]);

const employeeDropdownOptions = computed(() => {
    if (!payrollStore.employees || !payrollStore.employees.length) return [];
    return payrollStore.employees
        .filter(emp => emp.isActive !== false)
        .map(emp => ({
            label: `${emp.fullName}${emp.position ? ` (${emp.position})` : ''}`,
            value: emp.id
        }));
});

const openNewAdjustment = (type = "Advance", employeeId = null) => {
    adjustmentForm.value = {
        employeeId: employeeId,
        type: type,
        amount: 0,
        month: slipsMonth.value || (new Date().getMonth() + 1),
        year: slipsYear.value || new Date().getFullYear(),
        isInstallment: false,
        installmentMonths: 6,
        reason: ""
    };
    showAdjustmentDialog.value = true;
};

const submitAdjustment = async () => {
    if (!adjustmentForm.value.employeeId) {
        toastStore.addWarningToast("يرجى اختيار الموظف");
        return;
    }
    if (!adjustmentForm.value.amount || adjustmentForm.value.amount <= 0) {
        toastStore.addWarningToast("يرجى إدخال مبلغ صحيح");
        return;
    }
    if (adjustmentForm.value.isInstallment && (!adjustmentForm.value.installmentMonths || adjustmentForm.value.installmentMonths < 2)) {
        toastStore.addWarningToast("يرجى إدخال عدد أشهر التقسيط (شهرين على الأقل)");
        return;
    }
    try {
        const payload = {
            employeeId: Number(adjustmentForm.value.employeeId),
            type: adjustmentForm.value.type,
            amount: Number(adjustmentForm.value.amount),
            month: Number(adjustmentForm.value.month),
            year: Number(adjustmentForm.value.year),
            isInstallment: adjustmentForm.value.isInstallment && adjustmentForm.value.type === "Advance",
            installmentMonths: Number(adjustmentForm.value.installmentMonths || 1),
            reason: adjustmentForm.value.reason || null
        };
        await payrollStore.addAdjustment(payload);
        showAdjustmentDialog.value = false;
        loadAdjustments();
    } catch { }
};

// ── Delete Confirmation ──
const showDeleteConfirm = ref(false);
const deletingId = ref(null);

const confirmDelete = (id) => {
    deletingId.value = id;
    showDeleteConfirm.value = true;
};

const executeDelete = async () => {
    if (!deletingId.value) return;
    try {
        await payrollStore.deleteAdjustment(deletingId.value);
        showDeleteConfirm.value = false;
        loadAdjustments();
    } catch { }
};

// ── Printable Voucher Dialog ──
const showPrintVoucherDialog = ref(false);
const printingAdj = ref(null);

const openPrintVoucher = (adj) => {
    printingAdj.value = adj;
    showPrintVoucherDialog.value = true;
};

const triggerPrint = () => {
    window.print();
};

// ── KPI Calculations ──
const adjSummary = computed(() => {
    const items = payrollStore.adjustments || [];
    const totalAdvances = items.filter(i => i.type === "Advance").reduce((s, i) => s + (i.amount || 0), 0);
    const totalBonuses = items.filter(i => i.type === "Bonus").reduce((s, i) => s + (i.amount || 0), 0);
    const totalDeductions = items.filter(i => i.type === "Deduction").reduce((s, i) => s + (i.amount || 0), 0);
    const netImpact = totalBonuses - totalDeductions - totalAdvances;
    return {
        totalAdvances, totalBonuses, totalDeductions, netImpact,
        count: items.length,
        advanceCount: items.filter(i => i.type === "Advance").length,
        bonusCount: items.filter(i => i.type === "Bonus").length,
        deductionCount: items.filter(i => i.type === "Deduction").length
    };
});

// ── Filtered Adjustments List ──
const filteredAdjustments = computed(() => {
    let list = payrollStore.adjustments || [];

    if (typeFilter.value !== "all") {
        list = list.filter(a => a.type === typeFilter.value);
    }

    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        list = list.filter(a =>
            (a.employeeName && a.employeeName.toLowerCase().includes(q)) ||
            (a.reason && a.reason.toLowerCase().includes(q)) ||
            (a.type && a.type.toLowerCase().includes(q))
        );
    }

    return list;
});

// ── Export CSV ──
const exportAdjustmentsCsv = () => {
    const items = filteredAdjustments.value;
    if (items.length === 0) return;
    let csvContent = "\uFEFFالموظف,نوع التعديل,المبلغ,الشهر المستهدف,السبب,تاريخ التسجيل\n";
    items.forEach(item => {
        const emp = `"${(item.employeeName || '').replace(/"/g, '""')}"`;
        const type = getAdjustmentTypeLabel(item.type);
        const amt = item.amount || 0;
        const period = `"${getMonthLabel(item.month)} ${item.year}"`;
        const reason = `"${(item.reason || '').replace(/"/g, '""')}"`;
        const date = item.date ? new Date(item.date).toLocaleDateString('ar-EG') : '';
        csvContent += `${emp},${type},${amt},${period},${reason},${date}\n`;
    });
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `سجل_التعديلات_والسلف_${getMonthLabel(slipsMonth.value)}_${slipsYear.value}.csv`;
    link.click();
};

// ── Helpers ──
const getAdjustmentTypeLabel = (type) => {
    switch (type) {
        case "Bonus": return locale.value === 'ar' ? "مكافأة / بونص" : "Bonus";
        case "Deduction": return locale.value === 'ar' ? "خصم / جزاء" : "Deduction";
        case "Advance": return locale.value === 'ar' ? "سُلفة" : "Advance";
        default: return type || (locale.value === 'ar' ? "سُلفة" : "Advance");
    }
};

const getAdjustmentTypeSeverity = (type) => {
    switch (type) {
        case "Bonus": return "success";
        case "Deduction": return "danger";
        case "Advance": return "warn";
        default: return "info";
    }
};

const getMonthLabel = (m) => {
    const found = monthOptions.value.find(opt => opt.value === m);
    return found ? found.label : String(m);
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency", currency: "EGP", minimumFractionDigits: 2
    }).format(val || 0);
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === 'ar' ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric"
    });
};

onMounted(() => {
    payrollStore.fetchEmployees();
    loadAdjustments();
});
</script>

<template>
    <div class="hr-adjustments-page">
        <!-- Page Header -->
        <div class="page-header no-print">
            <div class="flex items-center gap-3">
                <router-link to="/hr" class="back-btn" :title="locale === 'ar' ? 'رجوع للوحة HR' : 'Back to HR Dashboard'">
                    <ArrowLeft :size="18" />
                </router-link>
                <div class="header-icon-wrap header-icon-amber">
                    <Coins :size="28" />
                </div>
                <div>
                    <div class="flex items-center gap-2">
                        <h1 class="page-title">{{ locale === 'ar' ? 'السلف والخصومات والمكافآت' : 'Advances & Adjustments' }}</h1>
                        <span class="period-badge">{{ getMonthLabel(slipsMonth) }} {{ slipsYear }}</span>
                    </div>
                    <p class="page-subtitle">{{ locale === 'ar' ? 'إدارة السلف النقدية والمقسطة، مكافآت التميز، والخصومات والجزاءات' : 'Manage cash advances, installments, sales bonuses, and shift deductions' }}</p>
                </div>
            </div>

            <!-- Header Quick Actions -->
            <div class="flex items-center gap-2 flex-wrap">
                <Button :label="locale === 'ar' ? 'تصدير (CSV)' : 'Export CSV'" severity="secondary" outlined size="small" @click="exportAdjustmentsCsv" :disabled="filteredAdjustments.length === 0">
                    <template #icon><Download :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'احتساب العمولات والتارجت' : 'Sales Commissions'" severity="help" outlined size="small" @click="showCommissionDialog = true">
                    <template #icon><Award :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'تسجيل سُلفة' : 'Add Advance'" severity="warn" size="small" @click="() => openNewAdjustment('Advance')">
                    <template #icon><Coins :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'مكافأة / بونص' : 'Add Bonus'" severity="success" size="small" @click="() => openNewAdjustment('Bonus')">
                    <template #icon><Plus :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'تسجيل خصم' : 'Add Deduction'" severity="danger" outlined size="small" @click="() => openNewAdjustment('Deduction')">
                    <template #icon><MinusCircle :size="15" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- Period Selector Card -->
        <div class="period-card no-print">
            <div class="flex items-center gap-3 flex-wrap">
                <div class="flex items-center gap-2">
                    <label class="text-xs font-bold text-surface-600 dark:text-surface-300 uppercase tracking-wide">{{ locale === 'ar' ? 'الشهر المستهدف:' : 'Target Month:' }}</label>
                    <Select v-model="slipsMonth" :options="monthOptions" optionLabel="label" optionValue="value" size="small" class="w-36" @change="loadAdjustments" />
                </div>
                <div class="flex items-center gap-2">
                    <label class="text-xs font-bold text-surface-600 dark:text-surface-300 uppercase tracking-wide">{{ locale === 'ar' ? 'السنة:' : 'Year:' }}</label>
                    <Select v-model="slipsYear" :options="yearOptions" optionLabel="label" optionValue="value" size="small" class="w-28" @change="loadAdjustments" />
                </div>
                <Button :label="locale === 'ar' ? 'تحديث' : 'Refresh'" size="small" outlined @click="loadAdjustments">
                    <template #icon><RefreshCw :size="14" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- KPI Summary Cards -->
        <div class="summary-grid no-print">
            <div class="summary-card card-amber">
                <div class="icon-box bg-amber-50 dark:bg-amber-950/40 text-amber-600"><Coins :size="20" /></div>
                <div>
                    <span class="summary-lbl">{{ locale === 'ar' ? 'إجمالي السُلف' : 'Total Advances' }}</span>
                    <span class="summary-val text-amber-600 dark:text-amber-400 font-mono">{{ formatCurrency(adjSummary.totalAdvances) }}
                        <span class="text-xs font-normal text-surface-400">({{ adjSummary.advanceCount }})</span>
                    </span>
                </div>
            </div>

            <div class="summary-card card-emerald">
                <div class="icon-box bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"><Gift :size="20" /></div>
                <div>
                    <span class="summary-lbl">{{ locale === 'ar' ? 'إجمالي المكافآت (+)' : 'Total Bonuses (+)' }}</span>
                    <span class="summary-val text-emerald-600 dark:text-emerald-400 font-mono">+{{ formatCurrency(adjSummary.totalBonuses) }}
                        <span class="text-xs font-normal text-surface-400">({{ adjSummary.bonusCount }})</span>
                    </span>
                </div>
            </div>

            <div class="summary-card card-red">
                <div class="icon-box bg-red-50 dark:bg-red-950/40 text-red-500"><MinusCircle :size="20" /></div>
                <div>
                    <span class="summary-lbl">{{ locale === 'ar' ? 'إجمالي الخصومات (-)' : 'Total Deductions (-)' }}</span>
                    <span class="summary-val text-red-500 font-mono">-{{ formatCurrency(adjSummary.totalDeductions) }}
                        <span class="text-xs font-normal text-surface-400">({{ adjSummary.deductionCount }})</span>
                    </span>
                </div>
            </div>

            <div class="summary-card card-indigo">
                <div class="icon-box bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600"><Scale :size="20" /></div>
                <div>
                    <span class="summary-lbl">{{ locale === 'ar' ? 'صافي تأثير التعديلات' : 'Net Adjustment' }}</span>
                    <span :class="['summary-val font-mono', adjSummary.netImpact >= 0 ? 'text-emerald-600' : 'text-red-500']">
                        {{ adjSummary.netImpact >= 0 ? '+' : '' }}{{ formatCurrency(adjSummary.netImpact) }}
                    </span>
                </div>
            </div>
        </div>

        <!-- Filter Pills & Search Controls -->
        <div class="controls-strip no-print">
            <div class="relative w-full max-w-sm">
                <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                <InputText
                    v-model="searchQuery"
                    :placeholder="locale === 'ar' ? 'بحث بالموظف، السبب، أو النوع...' : 'Search employee or reason...'"
                    class="ps-9 w-full"
                    size="small"
                />
            </div>

            <div class="filter-pills">
                <button
                    :class="['filter-pill', { active: typeFilter === 'all' }]"
                    @click="typeFilter = 'all'"
                >
                    {{ locale === 'ar' ? 'الكل' : 'All' }} ({{ adjSummary.count }})
                </button>
                <button
                    :class="['filter-pill', { active: typeFilter === 'Advance' }]"
                    @click="typeFilter = 'Advance'"
                >
                    <span class="dot dot-amber"></span>
                    {{ locale === 'ar' ? 'السُلف' : 'Advances' }} ({{ adjSummary.advanceCount }})
                </button>
                <button
                    :class="['filter-pill', { active: typeFilter === 'Bonus' }]"
                    @click="typeFilter = 'Bonus'"
                >
                    <span class="dot dot-green"></span>
                    {{ locale === 'ar' ? 'المكافآت' : 'Bonuses' }} ({{ adjSummary.bonusCount }})
                </button>
                <button
                    :class="['filter-pill', { active: typeFilter === 'Deduction' }]"
                    @click="typeFilter = 'Deduction'"
                >
                    <span class="dot dot-red"></span>
                    {{ locale === 'ar' ? 'الخصومات' : 'Deductions' }} ({{ adjSummary.deductionCount }})
                </button>
            </div>
        </div>

        <!-- Adjustments Table Card -->
        <div class="content-card">
            <DataTable
                :value="filteredAdjustments"
                :loading="payrollStore.isLoading"
                paginator
                :rows="15"
                :rowsPerPageOptions="[10, 15, 25, 50]"
                stripedRows
                removableSort
                class="main-table"
                :emptyMessage="locale === 'ar' ? 'لا توجد سُلف أو خصومات أو مكافآت مسجلة لهذا الشهر' : 'No adjustments recorded for this month'"
            >
                <Column field="id" header="#" sortable>
                    <template #body="{ data }">
                        <span class="font-mono text-surface-400 text-xs">#{{ data.id }}</span>
                    </template>
                </Column>

                <Column field="employeeName" :header="locale === 'ar' ? 'اسم الموظف' : 'Employee'" sortable>
                    <template #body="{ data }">
                        <span class="font-bold text-surface-900 dark:text-surface-0 whitespace-nowrap">{{ data.employeeName }}</span>
                    </template>
                </Column>

                <Column field="type" :header="locale === 'ar' ? 'نوع الحركة' : 'Type'" sortable>
                    <template #body="{ data }">
                        <Tag :value="getAdjustmentTypeLabel(data.type)" :severity="getAdjustmentTypeSeverity(data.type)" class="text-xs font-bold whitespace-nowrap" />
                    </template>
                </Column>

                <Column field="amount" :header="locale === 'ar' ? 'المبلغ' : 'Amount'" sortable>
                    <template #body="{ data }">
                        <span :class="['font-bold text-sm font-mono whitespace-nowrap', data.type === 'Bonus' ? 'text-emerald-600 dark:text-emerald-400' : data.type === 'Deduction' ? 'text-red-500' : 'text-amber-600 dark:text-amber-400']">
                            {{ data.type === 'Bonus' ? '+' : '-' }}{{ formatCurrency(data.amount) }}
                        </span>
                    </template>
                </Column>

                <Column field="reason" :header="locale === 'ar' ? 'السبب / الملاحظات' : 'Reason'">
                    <template #body="{ data }">
                        <span class="text-xs text-surface-700 dark:text-surface-300">{{ data.reason || '—' }}</span>
                    </template>
                </Column>

                <Column field="date" :header="locale === 'ar' ? 'تاريخ الحركة' : 'Date'" sortable>
                    <template #body="{ data }">
                        <span class="text-xs text-surface-500 font-mono whitespace-nowrap">{{ formatDate(data.date) }}</span>
                    </template>
                </Column>

                <Column :header="locale === 'ar' ? 'الإجراءات' : 'Actions'" style="text-align: center" class="no-print">
                    <template #body="{ data }">
                        <div class="flex gap-1.5 justify-center items-center">
                            <!-- Print Voucher Button -->
                            <button class="action-btn action-print-btn" @click="openPrintVoucher(data)" :title="locale === 'ar' ? 'طباعة إيصال' : 'Print Voucher'">
                                <Printer :size="14" />
                            </button>

                            <!-- Delete Button -->
                            <button class="action-btn action-delete-btn" :title="locale === 'ar' ? 'حذف التعديل' : 'Delete'" @click="confirmDelete(data.id)">
                                <Trash2 :size="14" />
                            </button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══════════════════════════════════════════ -->
        <!-- MODAL: ADD ADJUSTMENT (ADVANCE/BONUS/DEDUCTION) -->
        <!-- ═══════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showAdjustmentDialog"
            :header="adjustmentForm.type === 'Advance' ? (locale === 'ar' ? 'تسجيل سُلفة نقدية' : 'Add Cash Advance') : adjustmentForm.type === 'Bonus' ? (locale === 'ar' ? 'صرف مكافأة / بونص' : 'Add Bonus') : (locale === 'ar' ? 'تسجيل خصم / جزاء' : 'Add Deduction')"
            modal
            :style="{ width: '540px' }"
            :breakpoints="{ '640px': '95vw' }"
        >
            <div class="flex flex-col gap-4 py-2">
                <!-- Employee -->
                <div class="flex flex-col gap-2">
                    <label class="font-bold text-sm">{{ locale === 'ar' ? 'الموظف المستهدف *' : 'Employee *' }}</label>
                    <Select v-model="adjustmentForm.employeeId" :options="employeeDropdownOptions" optionLabel="label" optionValue="value" :placeholder="locale === 'ar' ? 'اختر الموظف' : 'Select Employee'" fluid />
                </div>

                <!-- Type & Amount -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'نوع الحركة *' : 'Type *' }}</label>
                        <Select v-model="adjustmentForm.type" :options="adjustmentTypeOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'المبلغ (ج.م) *' : 'Amount (EGP) *' }}</label>
                        <InputNumber v-model="adjustmentForm.amount" mode="currency" currency="EGP" :locale="locale === 'ar' ? 'ar-EG' : 'en-US'" :min="0" fluid />
                    </div>
                </div>

                <!-- Target Period -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'الشهر المستهدف بالمسير' : 'Target Month' }}</label>
                        <Select v-model="adjustmentForm.month" :options="monthOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'السنة' : 'Year' }}</label>
                        <Select v-model="adjustmentForm.year" :options="yearOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                </div>

                <!-- Installment Switch for Advances -->
                <div v-if="adjustmentForm.type === 'Advance'" class="installment-panel">
                    <div class="flex items-center gap-3 justify-between">
                        <div class="flex items-center gap-2">
                            <ToggleSwitch v-model="adjustmentForm.isInstallment" />
                            <label class="text-sm font-bold text-amber-800 dark:text-amber-300">{{ locale === 'ar' ? 'تقسيط السلفة على عدة أشهر' : 'Installment Advance' }}</label>
                        </div>
                        <div v-if="adjustmentForm.isInstallment" class="flex items-center gap-2">
                            <label class="text-xs font-bold text-amber-700 whitespace-nowrap">{{ locale === 'ar' ? 'الأشهر:' : 'Months:' }}</label>
                            <InputNumber v-model="adjustmentForm.installmentMonths" :min="2" :max="24" size="small" class="w-20" />
                        </div>
                    </div>
                    <div v-if="adjustmentForm.isInstallment && adjustmentForm.amount > 0 && adjustmentForm.installmentMonths >= 2" class="installment-calc-preview">
                        <span class="text-xs">{{ locale === 'ar' ? 'قيمة القسط المستقطع شهرياً:' : 'Monthly deduction:' }}</span>
                        <span class="font-bold text-sm font-mono text-amber-700 dark:text-amber-300">{{ formatCurrency(adjustmentForm.amount / adjustmentForm.installmentMonths) }} / شهر</span>
                    </div>
                </div>

                <!-- Reason & Presets -->
                <div class="flex flex-col gap-2">
                    <label class="font-bold text-sm">{{ locale === 'ar' ? 'السبب / الملاحظات' : 'Reason / Notes' }}</label>
                    <Textarea v-model="adjustmentForm.reason" rows="2" :placeholder="locale === 'ar' ? 'اكتب تفاصيل أو اختر من الاقتراحات أدناه' : 'Reason'" fluid />

                    <!-- Quick Preset Chips -->
                    <div class="flex items-center gap-1.5 flex-wrap mt-1" v-if="reasonPresets[adjustmentForm.type]">
                        <span class="text-xs text-surface-400">{{ locale === 'ar' ? 'اقتراحات سريعة:' : 'Suggestions:' }}</span>
                        <button
                            v-for="preset in reasonPresets[adjustmentForm.type]"
                            :key="preset"
                            type="button"
                            class="preset-chip"
                            @click="adjustmentForm.reason = preset"
                        >
                            {{ preset }}
                        </button>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showAdjustmentDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ الحركة' : 'Save'" severity="warn" @click="submitAdjustment" :loading="payrollStore.isLoading" :disabled="!adjustmentForm.employeeId || !adjustmentForm.amount" />
                </div>
            </template>
        </Dialog>

        <!-- ═══════════════════════════════════════════ -->
        <!-- MODAL: PRINTABLE ADJUSTMENT VOUCHER -->
        <!-- ═══════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showPrintVoucherDialog"
            modal
            :header="locale === 'ar' ? 'إيصال اعتماد حركة مالية' : 'Adjustment Voucher'"
            :style="{ width: '480px' }"
            :breakpoints="{ '640px': '95vw' }"
        >
            <div v-if="printingAdj" class="voucher-ticket">
                <div class="ticket-head">
                    <Building2 :size="24" class="text-blue-600" />
                    <h3>{{ locale === 'ar' ? 'سند حركة مالية على الراتب' : 'Salary Adjustment Voucher' }}</h3>
                    <span class="voucher-type-badge">{{ getAdjustmentTypeLabel(printingAdj.type) }}</span>
                </div>

                <div class="voucher-body">
                    <div class="v-row">
                        <span>{{ locale === 'ar' ? 'اسم الموظف:' : 'Employee Name:' }}</span>
                        <strong class="text-surface-900">{{ printingAdj.employeeName }}</strong>
                    </div>
                    <div class="v-row">
                        <span>{{ locale === 'ar' ? 'المبلغ المعتمد:' : 'Amount:' }}</span>
                        <strong class="text-lg font-mono text-blue-600">{{ formatCurrency(printingAdj.amount) }}</strong>
                    </div>
                    <div class="v-row">
                        <span>{{ locale === 'ar' ? 'فترة المسير:' : 'Period:' }}</span>
                        <span class="font-mono">{{ getMonthLabel(printingAdj.month) }} {{ printingAdj.year }}</span>
                    </div>
                    <div class="v-row">
                        <span>{{ locale === 'ar' ? 'السبب / البيان:' : 'Reason:' }}</span>
                        <span>{{ printingAdj.reason || '—' }}</span>
                    </div>
                    <div class="v-row">
                        <span>{{ locale === 'ar' ? 'تاريخ التسجيل:' : 'Date:' }}</span>
                        <span class="font-mono">{{ formatDate(printingAdj.date) }}</span>
                    </div>
                </div>

                <div class="voucher-signatures">
                    <div class="v-sig">
                        <span>{{ locale === 'ar' ? 'توقيع الموظف' : 'Employee Signature' }}</span>
                        <div class="v-line"></div>
                    </div>
                    <div class="v-sig">
                        <span>{{ locale === 'ar' ? 'اعتماد الإدارة' : 'Manager Signature' }}</span>
                        <div class="v-line"></div>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2 no-print">
                    <Button :label="$t('common.close')" severity="secondary" outlined @click="showPrintVoucherDialog = false" />
                    <Button :label="locale === 'ar' ? 'طباعة السند' : 'Print Voucher'" @click="triggerPrint">
                        <template #icon><Printer :size="15" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- Commission Engine Dialog -->
        <Dialog v-model:visible="showCommissionDialog" :header="locale === 'ar' ? 'محرك احتساب عمولات المبيعات والتارجت' : 'Sales Commission Engine'" modal :style="{ width: '750px' }">
            <div class="flex flex-col gap-4 py-2">
                <div class="p-3 bg-purple-50 dark:bg-purple-950/30 rounded-xl border border-purple-200 dark:border-purple-800 text-xs flex flex-col md:flex-row items-center justify-between gap-3">
                    <div>
                        <span class="font-bold text-purple-900 dark:text-purple-200 block mb-0.5">{{ locale === 'ar' ? 'فترة الحساب المستهدفة:' : 'Calculation Period:' }}</span>
                        <span class="text-surface-600 dark:text-surface-300 font-mono">{{ getMonthLabel(slipsMonth) }} {{ slipsYear }}</span>
                    </div>
                    <Button :label="locale === 'ar' ? 'تشغيل واحتساب وحقن العمولات' : 'Calculate & Inject'" severity="help" size="small" @click="handleRunCommissions" :loading="hrStore.isLoading">
                        <template #icon><Award :size="16" class="me-1" /></template>
                    </Button>
                </div>

                <!-- Results Table -->
                <div v-if="hrStore.lastCommissionResults.length" class="flex flex-col gap-2">
                    <span class="font-bold text-xs">{{ locale === 'ar' ? 'نتائج احتساب العمولات:' : 'Calculation Results:' }}</span>
                    <DataTable :value="hrStore.lastCommissionResults" class="text-xs border rounded-lg overflow-hidden">
                        <Column field="employeeName" :header="locale === 'ar' ? 'الموظف' : 'Employee'" />
                        <Column field="totalActualSales" :header="locale === 'ar' ? 'المبيعات الفعلية' : 'Actual Sales'">
                            <template #body="{ data }">
                                <span class="font-mono font-bold">{{ formatCurrency(data.totalActualSales) }}</span>
                            </template>
                        </Column>
                        <Column field="targetAmount" :header="locale === 'ar' ? 'التارجت' : 'Target'">
                            <template #body="{ data }">
                                <span class="font-mono text-surface-500">{{ formatCurrency(data.targetAmount) }}</span>
                            </template>
                        </Column>
                        <Column field="targetAchieved" :header="locale === 'ar' ? 'التحقيق' : 'Achieved'">
                            <template #body="{ data }">
                                <Tag :value="data.targetAchieved ? (locale === 'ar' ? 'تم التحقيق' : 'Achieved') : (locale === 'ar' ? 'لم يتحقق' : 'Missed')" :severity="data.targetAchieved ? 'success' : 'danger'" class="text-xs" />
                            </template>
                        </Column>
                        <Column field="totalCommissionEarned" :header="locale === 'ar' ? 'العمولة المستحقة' : 'Commission'">
                            <template #body="{ data }">
                                <span class="font-mono font-bold text-emerald-600">+{{ formatCurrency(data.totalCommissionEarned) }}</span>
                            </template>
                        </Column>
                    </DataTable>
                </div>
            </div>
            <template #footer>
                <Button :label="$t('common.close')" severity="secondary" @click="showCommissionDialog = false" />
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.hr-adjustments-page {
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
.header-icon-amber { background: rgba(245, 158, 11, 0.08); color: #f59e0b; }
.dark .header-icon-amber { background: rgba(245, 158, 11, 0.15); }

.page-title { font-size: 1.5rem; font-weight: 800; color: var(--p-surface-900); margin: 0; }
.dark .page-title { color: var(--p-surface-0); }
.page-subtitle { font-size: 0.85rem; color: var(--p-surface-500); margin: 0.125rem 0 0; }

.period-badge {
    display: inline-flex;
    align-items: center;
    padding: 0.125rem 0.625rem;
    border-radius: 9999px;
    background: rgba(245, 158, 11, 0.1);
    color: #f59e0b;
    font-size: 0.75rem;
    font-weight: 700;
}

/* ── Period Card ── */
.period-card {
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
.dark .period-card { background: var(--p-surface-900); border-color: var(--p-surface-800); }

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
.card-amber { border-top-color: #f59e0b; }
.card-emerald { border-top-color: #10b981; }
.card-red { border-top-color: #ef4444; }
.card-indigo { border-top-color: #6366f1; }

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
.dark .content-card { background: var(--p-surface-900); border-color: var(--p-surface-800); }

.action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.375rem;
    cursor: pointer;
    transition: all 0.15s;
}
.action-print-btn {
    border: 1px solid var(--p-surface-300);
    background: var(--p-surface-0);
    color: var(--p-surface-600);
}
.dark .action-print-btn { background: var(--p-surface-800); border-color: var(--p-surface-700); color: var(--p-surface-300); }
.action-print-btn:hover { background: var(--p-primary-50); border-color: var(--p-primary-300); color: var(--p-primary-600); }

.action-delete-btn {
    border: 1px solid #fecaca;
    background: #fef2f2;
    color: #ef4444;
}
.dark .action-delete-btn { background: rgba(239, 68, 68, 0.1); border-color: rgba(239, 68, 68, 0.3); color: #f87171; }
.action-delete-btn:hover { background: #fee2e2; }

/* ── Installment Panel ── */
.installment-panel {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding: 0.875rem 1rem;
    border-radius: 0.625rem;
    background: rgba(245, 158, 11, 0.08);
    border: 1px solid rgba(245, 158, 11, 0.2);
}
.installment-calc-preview {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 0.5rem;
    border-top: 1px dashed rgba(245, 158, 11, 0.3);
}

.preset-chip {
    padding: 0.2rem 0.5rem;
    border-radius: 0.375rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-100);
    color: var(--p-surface-700);
    font-size: 0.7rem;
    cursor: pointer;
    transition: all 0.15s;
}
.dark .preset-chip { background: var(--p-surface-800); border-color: var(--p-surface-700); color: var(--p-surface-300); }
.preset-chip:hover { border-color: #f59e0b; color: #f59e0b; }

/* ── Voucher Ticket ── */
.voucher-ticket {
    padding: 1.5rem;
    border: 1px dashed var(--p-surface-300);
    border-radius: 0.875rem;
    background: var(--p-surface-50);
}
.dark .voucher-ticket { background: var(--p-surface-900); border-color: var(--p-surface-700); }

.ticket-head {
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding-bottom: 1rem;
    border-bottom: 2px solid var(--p-surface-200);
    margin-bottom: 1rem;
}
.dark .ticket-head { border-color: var(--p-surface-700); }

.voucher-type-badge {
    display: inline-block;
    padding: 0.15rem 0.5rem;
    border-radius: 9999px;
    background: rgba(59, 130, 246, 0.1);
    color: #3b82f6;
    font-size: 0.75rem;
    font-weight: 700;
}

.voucher-body {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    background: var(--p-surface-0);
    padding: 1rem;
    border-radius: 0.5rem;
    border: 1px solid var(--p-surface-200);
}
.dark .voucher-body { background: var(--p-surface-800); border-color: var(--p-surface-700); }

.v-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.85rem;
}

.voucher-signatures {
    display: flex;
    justify-content: space-between;
    margin-top: 2rem;
    gap: 2rem;
}

.v-sig {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: 0.75rem;
    color: var(--p-surface-500);
}

.v-line {
    width: 100%;
    height: 1px;
    background: var(--p-surface-300);
    margin-top: 2rem;
}
.dark .v-line { background: var(--p-surface-700); }

@media (max-width: 768px) {
    .hr-adjustments-page { padding: 1rem; }
    .summary-grid { grid-template-columns: 1fr; }
}
</style>
