<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useHrOperationsStore } from "@/modules/hr/stores/hrOperationsStore";
import { usePayrollStore } from "@/modules/finance/stores/payrollStore";
import { useBaseStore } from "@/stores/base/baseStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    CalendarDays, FileText, ShieldAlert, CheckCircle2, XCircle, Clock,
    Plus, Search, RefreshCw, Filter, AlertTriangle, UserCheck, Eye,
    Building2, Award, Briefcase, FileCheck, AlertCircle, Bell
} from "lucide-vue-next";

const { t, locale } = useI18n();
const hrStore = useHrOperationsStore();
const payrollStore = usePayrollStore();
const baseStore = useBaseStore();
const toastStore = useToastStore();

const activeTab = ref("leaves"); // "leaves", "contracts", "documents"

// ── Search & Filter State ──
const searchQuery = ref("");
const statusFilter = ref("all");
const selectedEmployeeFilter = ref(null);

// ── Leave Request Form State ──
const showLeaveDialog = ref(false);
const leaveForm = ref({
    employeeId: null,
    leaveTypeId: null,
    startDate: new Date().toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
    reason: ""
});

// ── Leave Balances Drawer / Modal ──
const showBalancesDialog = ref(false);
const balanceEmployeeId = ref(null);

// ── Approval Dialog State ──
const showApprovalDialog = ref(false);
const selectedRequest = ref(null);
const approvalForm = ref({
    status: "Approved",
    notes: ""
});

// ── Contract Form State ──
const showContractDialog = ref(false);
const editingContract = ref(null);
const contractForm = ref({
    employeeId: null,
    contractNumber: "",
    contractType: "FullTime",
    jobTitle: "",
    startDate: new Date().toISOString().split("T")[0],
    endDate: null,
    probationEndDate: null,
    baseSalary: 0,
    housingAllowance: 0,
    transportationAllowance: 0,
    otherAllowances: 0,
    status: "Active",
    notes: ""
});

// ── Document Form State ──
const showDocDialog = ref(false);
const editingDoc = ref(null);
const docForm = ref({
    employeeId: null,
    documentType: "NationalId",
    title: "",
    documentNumber: "",
    issueDate: null,
    expiryDate: null,
    notes: ""
});

// ── Options ──
const employeeOptions = computed(() => {
    return (payrollStore.employees || []).map(e => ({
        label: `${e.fullName} (${e.position || '—'})`,
        value: e.id
    }));
});

const leaveTypeOptions = computed(() => {
    return (hrStore.leaveTypes || []).map(t => ({
        label: `${t.name} (${t.defaultDaysPerYear} ${locale.value === 'ar' ? 'يوم' : 'days'})`,
        value: t.id
    }));
});

const contractTypeOptions = computed(() => [
    { label: locale.value === "ar" ? "دوام كامل (محدد المدة)" : "Full Time (Fixed)", value: "FullTime" },
    { label: locale.value === "ar" ? "دوام كامل (غير محدد المدة)" : "Full Time (Indefinite)", value: "IndefinitePeriod" },
    { label: locale.value === "ar" ? "دوام جزئي" : "Part Time", value: "PartTime" },
    { label: locale.value === "ar" ? "فترة تدريب" : "Internship", value: "Internship" }
]);

const docTypeOptions = computed(() => [
    { label: locale.value === "ar" ? "بطاقة الرقم القومي" : "National ID", value: "NationalId" },
    { label: locale.value === "ar" ? "جواز السفر" : "Passport", value: "Passport" },
    { label: locale.value === "ar" ? "رخصة قيادة مهنية" : "Driving License", value: "DrivingLicense" },
    { label: locale.value === "ar" ? "شهادة صحية" : "Health Certificate", value: "HealthCertificate" },
    { label: locale.value === "ar" ? "شهادة المؤهل الدراسي" : "Education Certificate", value: "EducationCertificate" },
    { label: locale.value === "ar" ? "الموقف التجنيدي" : "Military Certificate", value: "MilitaryService" },
    { label: locale.value === "ar" ? "عقد العمل الورقي" : "Work Contract", value: "WorkContract" },
    { label: locale.value === "ar" ? "أخرى" : "Other", value: "Other" }
]);

// ── Computed Filtered Lists ──
const filteredLeaves = computed(() => {
    let list = hrStore.leaveRequests || [];
    if (selectedEmployeeFilter.value) {
        list = list.filter(r => r.employeeId === selectedEmployeeFilter.value);
    }
    if (statusFilter.value !== "all") {
        list = list.filter(r => r.status === statusFilter.value);
    }
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        list = list.filter(r => r.employeeName && r.employeeName.toLowerCase().includes(q));
    }
    return list;
});

const filteredContracts = computed(() => {
    let list = hrStore.contracts || [];
    if (selectedEmployeeFilter.value) {
        list = list.filter(c => c.employeeId === selectedEmployeeFilter.value);
    }
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        list = list.filter(c => 
            (c.employeeName && c.employeeName.toLowerCase().includes(q)) ||
            (c.contractNumber && c.contractNumber.toLowerCase().includes(q)) ||
            (c.jobTitle && c.jobTitle.toLowerCase().includes(q))
        );
    }
    return list;
});

const filteredDocuments = computed(() => {
    let list = hrStore.documents || [];
    if (selectedEmployeeFilter.value) {
        list = list.filter(d => d.employeeId === selectedEmployeeFilter.value);
    }
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        list = list.filter(d => 
            (d.employeeName && d.employeeName.toLowerCase().includes(q)) ||
            (d.title && d.title.toLowerCase().includes(q)) ||
            (d.documentNumber && d.documentNumber.toLowerCase().includes(q))
        );
    }
    return list;
});

// ── KPIs ──
const pendingLeavesCount = computed(() => (hrStore.leaveRequests || []).filter(r => r.status === "Pending").length);
const activeContractsCount = computed(() => (hrStore.contracts || []).filter(c => c.status === "Active").length);
const expiringDocsCount = computed(() => (hrStore.documents || []).filter(d => d.isExpired || (d.daysUntilExpiry !== null && d.daysUntilExpiry <= 30)).length);
const settlementsCount = computed(() => (hrStore.settlements || []).length);

// ── Settlement State & Handlers ──
const showSettlementDialog = ref(false);
const settlementPreview = ref(null);
const isPreviewingSettlement = ref(false);
const settlementForm = ref({
    employeeId: null,
    terminationDate: new Date().toISOString().split("T")[0],
    reason: "Resignation",
    otherAdditions: 0,
    otherDeductions: 0,
    assetsReturned: true,
    assetChecklistNotes: "تم استلام أجهزة العمل والمفاتيح وإخلاء الطرف بالكامل",
    paymentMethod: "Cash",
    treasuryAccountCode: "110101",
    notes: ""
});

const openNewSettlement = () => {
    settlementPreview.value = null;
    settlementForm.value = {
        employeeId: null,
        terminationDate: new Date().toISOString().split("T")[0],
        reason: "Resignation",
        otherAdditions: 0,
        otherDeductions: 0,
        assetsReturned: true,
        assetChecklistNotes: "تم استلام أجهزة العمل والمفاتيح وإخلاء الطرف بالكامل",
        paymentMethod: "Cash",
        treasuryAccountCode: "110101",
        notes: ""
    };
    showSettlementDialog.value = true;
};

const handlePreviewSettlement = async () => {
    if (!settlementForm.value.employeeId) return;
    isPreviewingSettlement.value = true;
    try {
        settlementPreview.value = await hrStore.previewSettlement({
            employeeId: Number(settlementForm.value.employeeId),
            terminationDate: settlementForm.value.terminationDate,
            reason: settlementForm.value.reason,
            otherAdditions: Number(settlementForm.value.otherAdditions || 0),
            otherDeductions: Number(settlementForm.value.otherDeductions || 0)
        });
    } catch { }
    finally {
        isPreviewingSettlement.value = false;
    }
};

const handleSaveAndDisburseSettlement = async () => {
    if (!settlementForm.value.employeeId) {
        toastStore.addWarningToast(locale.value === 'ar' ? "يرجى اختيار الموظف أولاً" : "Please select an employee");
        return;
    }
    try {
        const created = await hrStore.createSettlement({
            ...settlementForm.value,
            employeeId: Number(settlementForm.value.employeeId),
            otherAdditions: Number(settlementForm.value.otherAdditions || 0),
            otherDeductions: Number(settlementForm.value.otherDeductions || 0)
        });
        await hrStore.approveAndDisburseSettlement(created.id, {
            paymentMethod: settlementForm.value.paymentMethod,
            treasuryAccountCode: settlementForm.value.treasuryAccountCode,
            notes: settlementForm.value.notes
        });
        showSettlementDialog.value = false;
        await hrStore.fetchSettlements();
    } catch { }
};

// ── Loaders ──
const loadAllData = async () => {
    await Promise.all([
        hrStore.fetchLeaveTypes(),
        hrStore.fetchLeaveRequests(),
        hrStore.fetchContracts(),
        hrStore.fetchDocuments(),
        hrStore.fetchSettlements()
    ]);
};

onMounted(async () => {
    if (!payrollStore.employees.length) {
        payrollStore.fetchEmployees();
    }
    await loadAllData();
});

// ── Leave Actions ──
const openNewLeave = () => {
    leaveForm.value = {
        employeeId: null,
        leaveTypeId: hrStore.leaveTypes[0]?.id || null,
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date().toISOString().split("T")[0],
        reason: ""
    };
    showLeaveDialog.value = true;
};

const saveLeaveRequest = async () => {
    if (!leaveForm.value.employeeId || !leaveForm.value.leaveTypeId) {
        toastStore.addWarningToast("يرجى اختيار الموظف ونوع الإجازة");
        return;
    }
    try {
        await hrStore.submitLeaveRequest({
            employeeId: Number(leaveForm.value.employeeId),
            leaveTypeId: Number(leaveForm.value.leaveTypeId),
            startDate: `${leaveForm.value.startDate}T00:00:00`,
            endDate: `${leaveForm.value.endDate}T00:00:00`,
            reason: leaveForm.value.reason
        });
        showLeaveDialog.value = false;
    } catch { }
};

const openApproval = (req) => {
    selectedRequest.value = req;
    approvalForm.value = {
        status: "Approved",
        notes: ""
    };
    showApprovalDialog.value = true;
};

const processApproval = async () => {
    if (!selectedRequest.value) return;
    try {
        await hrStore.approveLeaveRequest(selectedRequest.value.id, approvalForm.value);
        showApprovalDialog.value = false;
    } catch { }
};

const viewEmployeeBalances = async (employeeId) => {
    balanceEmployeeId.value = employeeId;
    await hrStore.fetchLeaveBalances(employeeId);
    showBalancesDialog.value = true;
};

// ── Contract Actions ──
const openNewContract = () => {
    editingContract.value = null;
    contractForm.value = {
        employeeId: null,
        contractNumber: "",
        contractType: "FullTime",
        jobTitle: "",
        startDate: new Date().toISOString().split("T")[0],
        endDate: null,
        probationEndDate: null,
        baseSalary: 0,
        housingAllowance: 0,
        transportationAllowance: 0,
        otherAllowances: 0,
        status: "Active",
        notes: ""
    };
    showContractDialog.value = true;
};

const saveContract = async () => {
    if (!contractForm.value.employeeId || !contractForm.value.jobTitle) {
        toastStore.addWarningToast("يرجى اختيار الموظف والمسمى الوظيفي");
        return;
    }
    try {
        const payload = {
            ...contractForm.value,
            employeeId: Number(contractForm.value.employeeId),
            startDate: `${contractForm.value.startDate}T00:00:00`,
            endDate: contractForm.value.endDate ? `${contractForm.value.endDate}T00:00:00` : null,
            probationEndDate: contractForm.value.probationEndDate ? `${contractForm.value.probationEndDate}T00:00:00` : null
        };
        if (editingContract.value) {
            await hrStore.updateContract(editingContract.value.id, payload);
        } else {
            await hrStore.createContract(payload);
        }
        showContractDialog.value = false;
    } catch { }
};

const terminateContractPrompt = async (id) => {
    const reason = prompt(locale.value === "ar" ? "يرجى كتابة سبب إنهاء العقد:" : "Reason for termination:");
    if (reason !== null) {
        await hrStore.terminateContract(id, reason);
    }
};

// ── Document Actions ──
const openNewDoc = () => {
    editingDoc.value = null;
    docForm.value = {
        employeeId: null,
        documentType: "NationalId",
        title: "",
        documentNumber: "",
        issueDate: null,
        expiryDate: null,
        notes: ""
    };
    showDocDialog.value = true;
};

const saveDoc = async () => {
    if (!docForm.value.employeeId || !docForm.value.title) {
        toastStore.addWarningToast("يرجى اختيار الموظف وعنوان الوثيقة");
        return;
    }
    try {
        const payload = {
            ...docForm.value,
            employeeId: Number(docForm.value.employeeId),
            issueDate: docForm.value.issueDate ? `${docForm.value.issueDate}T00:00:00` : null,
            expiryDate: docForm.value.expiryDate ? `${docForm.value.expiryDate}T00:00:00` : null
        };
        if (editingDoc.value) {
            await hrStore.updateDocument(editingDoc.value.id, payload);
        } else {
            await hrStore.addDocument(payload);
        }
        showDocDialog.value = false;
    } catch { }
};

const deleteDoc = async (id) => {
    if (confirm(locale.value === "ar" ? "هل أنت متأكد من حذف هذه الوثيقة؟" : "Are you sure?")) {
        await hrStore.deleteDocument(id);
    }
};

const handleScanAlerts = async () => {
    await hrStore.scanDocumentAlerts(30);
    await hrStore.fetchDocuments();
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency", currency: "EGP", minimumFractionDigits: 2
    }).format(val || 0);
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric"
    });
};
</script>

<template>
    <div class="leaves-contracts-view p-4 max-w-7xl mx-auto flex flex-col gap-5">
        <!-- Top Breadcrumb & Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
                <div class="flex items-center gap-2 text-xs text-surface-400 mb-1">
                    <span>{{ locale === 'ar' ? 'الموارد البشرية' : 'HR' }}</span>
                    <span>/</span>
                    <span class="text-primary font-bold">{{ locale === 'ar' ? 'الإجازات، العقود والوثائق' : 'Leaves, Contracts & Documents' }}</span>
                </div>
                <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-50 flex items-center gap-2.5">
                    <CalendarDays class="text-primary" :size="26" />
                    {{ locale === 'ar' ? 'إدارة الإجازات، عقود العمل ووثائق الموظفين' : 'Leaves, Contracts & Documents Hub' }}
                </h1>
            </div>

            <!-- Action Buttons -->
            <div class="flex items-center gap-2 flex-wrap">
                <Button
                    :label="locale === 'ar' ? 'فحص تنبيهات الوثائق' : 'Scan Document Alerts'"
                    severity="warn"
                    outlined
                    size="small"
                    @click="handleScanAlerts"
                    :loading="hrStore.isLoading"
                >
                    <template #icon><Bell :size="16" class="me-1" /></template>
                </Button>
                <Button
                    v-if="activeTab === 'leaves'"
                    :label="locale === 'ar' ? 'تقديم طلب إجازة' : 'New Leave Request'"
                    severity="primary"
                    size="small"
                    @click="openNewLeave"
                >
                    <template #icon><Plus :size="16" class="me-1" /></template>
                </Button>
                <Button
                    v-else-if="activeTab === 'contracts'"
                    :label="locale === 'ar' ? 'إنشاء عقد عمل' : 'New Contract'"
                    severity="primary"
                    size="small"
                    @click="openNewContract"
                >
                    <template #icon><Plus :size="16" class="me-1" /></template>
                </Button>
                <Button
                    v-else-if="activeTab === 'documents'"
                    :label="locale === 'ar' ? 'إضافة وثيقة' : 'Add Document'"
                    severity="primary"
                    size="small"
                    @click="openNewDoc"
                >
                    <template #icon><Plus :size="16" class="me-1" /></template>
                </Button>
                <Button
                    v-else-if="activeTab === 'settlements'"
                    :label="locale === 'ar' ? 'تسوية نهاية خدمة جديدة' : 'New Settlement'"
                    severity="danger"
                    size="small"
                    @click="openNewSettlement"
                >
                    <template #icon><Plus :size="16" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- KPI Summary Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700 flex items-center justify-between">
                <div>
                    <span class="text-xs font-bold text-surface-500 block mb-1">{{ locale === 'ar' ? 'طلبات الإجازة المعلقة' : 'Pending Leave Requests' }}</span>
                    <span class="text-2xl font-bold font-mono text-amber-600">{{ pendingLeavesCount }}</span>
                </div>
                <div class="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
                    <Clock :size="22" />
                </div>
            </div>
            <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700 flex items-center justify-between">
                <div>
                    <span class="text-xs font-bold text-surface-500 block mb-1">{{ locale === 'ar' ? 'عقود العمل السارية' : 'Active Contracts' }}</span>
                    <span class="text-2xl font-bold font-mono text-emerald-600">{{ activeContractsCount }}</span>
                </div>
                <div class="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                    <FileCheck :size="22" />
                </div>
            </div>
            <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700 flex items-center justify-between">
                <div>
                    <span class="text-xs font-bold text-surface-500 block mb-1">{{ locale === 'ar' ? 'وثائق قاربت على الانتهاء' : 'Expiring Docs' }}</span>
                    <span class="text-2xl font-bold font-mono text-red-500">{{ expiringDocsCount }}</span>
                </div>
                <div class="w-10 h-10 rounded-xl bg-red-500/10 text-red-500 flex items-center justify-center">
                    <ShieldAlert :size="22" />
                </div>
            </div>
            <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700 flex items-center justify-between">
                <div>
                    <span class="text-xs font-bold text-surface-500 block mb-1">{{ locale === 'ar' ? 'تسويات نهاية الخدمة' : 'Settlements' }}</span>
                    <span class="text-2xl font-bold font-mono text-purple-600">{{ settlementsCount }}</span>
                </div>
                <div class="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 flex items-center justify-center">
                    <Award :size="22" />
                </div>
            </div>
        </div>

        <!-- Main Navigation Tabs -->
        <div class="flex border-b border-surface-200 dark:border-surface-700 gap-4 text-sm font-bold overflow-x-auto">
            <button
                type="button"
                :class="['pb-2.5 px-2 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap', activeTab === 'leaves' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-900 dark:hover:text-surface-100']"
                @click="activeTab = 'leaves'"
            >
                <CalendarDays :size="16" />
                {{ locale === 'ar' ? 'طلبات وأرصدة الإجازات' : 'Leaves & Balances' }}
            </button>
            <button
                type="button"
                :class="['pb-2.5 px-2 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap', activeTab === 'contracts' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-900 dark:hover:text-surface-100']"
                @click="activeTab = 'contracts'"
            >
                <Briefcase :size="16" />
                {{ locale === 'ar' ? 'عقود العمل والرواتب التعاقدية' : 'Employee Contracts' }}
            </button>
            <button
                type="button"
                :class="['pb-2.5 px-2 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap', activeTab === 'documents' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-900 dark:hover:text-surface-100']"
                @click="activeTab = 'documents'"
            >
                <FileText :size="16" />
                {{ locale === 'ar' ? 'وثائق الموظفين وتنبيهات الصلاحية' : 'Documents & Alerts' }}
            </button>
            <button
                type="button"
                :class="['pb-2.5 px-2 border-b-2 flex items-center gap-2 transition-colors whitespace-nowrap', activeTab === 'settlements' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-900 dark:hover:text-surface-100']"
                @click="activeTab = 'settlements'"
            >
                <FileCheck :size="16" />
                {{ locale === 'ar' ? 'مستحقات نهاية الخدمة وتسليم العهد' : 'End of Service & Assets' }}
            </button>
        </div>

        <!-- Filter Bar -->
        <div class="bg-surface-0 dark:bg-surface-900 p-3 rounded-xl border border-surface-200 dark:border-surface-700 flex flex-col md:flex-row items-center justify-between gap-3 flex-wrap">
            <div class="flex items-center gap-2 flex-wrap flex-1 w-full md:w-auto">
                <div class="flex items-center gap-1.5">
                    <label class="text-xs font-bold text-surface-500">{{ locale === 'ar' ? 'الموظف:' : 'Employee:' }}</label>
                    <Select v-model="selectedEmployeeFilter" :options="[{ label: locale === 'ar' ? 'كل الموظفين' : 'All Employees', value: null }, ...employeeOptions]" optionLabel="label" optionValue="value" class="text-xs w-48" filter />
                </div>
                <div v-if="activeTab === 'leaves'" class="flex items-center gap-1.5">
                    <label class="text-xs font-bold text-surface-500">{{ locale === 'ar' ? 'الحالة:' : 'Status:' }}</label>
                    <Select v-model="statusFilter" :options="[{ label: locale === 'ar' ? 'الكل' : 'All', value: 'all' }, { label: 'Pending', value: 'Pending' }, { label: 'Approved', value: 'Approved' }, { label: 'Rejected', value: 'Rejected' }]" optionLabel="label" optionValue="value" class="text-xs w-32" />
                </div>
                <Button :label="locale === 'ar' ? 'تحديث' : 'Refresh'" severity="secondary" outlined size="small" @click="loadAllData">
                    <template #icon><RefreshCw :size="14" class="me-1" /></template>
                </Button>
            </div>

            <div class="relative w-full md:w-64">
                <Search :size="14" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                <InputText v-model="searchQuery" :placeholder="locale === 'ar' ? 'بحث...' : 'Search...'" class="ps-8 w-full text-xs" />
            </div>
        </div>

        <!-- TAB 1: LEAVE REQUESTS TABLE -->
        <div v-if="activeTab === 'leaves'" class="flex flex-col gap-4">
            <DataTable
                :value="filteredLeaves"
                :loading="hrStore.isLoading"
                paginator
                :rows="15"
                stripedRows
                class="text-xs rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden"
                :emptyMessage="locale === 'ar' ? 'لا توجد طلبات إجازة' : 'No leave requests found'"
            >
                <Column field="employeeName" :header="locale === 'ar' ? 'الموظف' : 'Employee'" sortable style="min-width: 170px">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="font-bold text-surface-900 dark:text-surface-0">{{ data.employeeName }}</span>
                            <span class="text-[11px] text-surface-400 font-mono">{{ data.employeeCode ? `#${data.employeeCode}` : '' }} {{ data.department ? `• ${data.department}` : '' }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="leaveTypeName" :header="locale === 'ar' ? 'نوع الإجازة' : 'Leave Type'" sortable style="min-width: 140px" />
                <Column field="startDate" :header="locale === 'ar' ? 'من تاريخ' : 'Start Date'" sortable style="min-width: 110px">
                    <template #body="{ data }">
                        <span class="font-mono">{{ formatDate(data.startDate) }}</span>
                    </template>
                </Column>
                <Column field="endDate" :header="locale === 'ar' ? 'إلى تاريخ' : 'End Date'" sortable style="min-width: 110px">
                    <template #body="{ data }">
                        <span class="font-mono">{{ formatDate(data.endDate) }}</span>
                    </template>
                </Column>
                <Column field="daysCount" :header="locale === 'ar' ? 'الأيام' : 'Days'" sortable style="min-width: 80px">
                    <template #body="{ data }">
                        <span class="font-bold font-mono text-primary">{{ data.daysCount }} {{ locale === 'ar' ? 'يوم' : 'days' }}</span>
                    </template>
                </Column>
                <Column field="reason" :header="locale === 'ar' ? 'السبب' : 'Reason'" style="min-width: 150px">
                    <template #body="{ data }">
                        <span class="text-surface-600 dark:text-surface-300">{{ data.reason || '—' }}</span>
                    </template>
                </Column>
                <Column field="status" :header="locale === 'ar' ? 'الحالة' : 'Status'" sortable style="min-width: 110px">
                    <template #body="{ data }">
                        <Tag
                            :value="data.status"
                            :severity="data.status === 'Approved' ? 'success' : data.status === 'Pending' ? 'warn' : 'danger'"
                            class="text-xs"
                        />
                    </template>
                </Column>
                <Column :header="locale === 'ar' ? 'إجراءات' : 'Actions'" style="min-width: 160px; text-align: center">
                    <template #body="{ data }">
                        <div class="flex items-center justify-center gap-1">
                            <Button
                                v-if="data.status === 'Pending'"
                                :label="locale === 'ar' ? 'اعتماد / رفض' : 'Approve'"
                                size="small"
                                severity="primary"
                                outlined
                                class="text-xs"
                                @click="openApproval(data)"
                            />
                            <Button
                                icon="pi pi-chart-pie"
                                size="small"
                                text
                                rounded
                                severity="secondary"
                                :title="locale === 'ar' ? 'عرض رصيد الإجازات' : 'View Balances'"
                                @click="viewEmployeeBalances(data.employeeId)"
                            />
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- TAB 2: CONTRACTS TABLE -->
        <div v-else-if="activeTab === 'contracts'" class="flex flex-col gap-4">
            <DataTable
                :value="filteredContracts"
                :loading="hrStore.isLoading"
                paginator
                :rows="15"
                stripedRows
                class="text-xs rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden"
                :emptyMessage="locale === 'ar' ? 'لا توجد عقود مسجلة' : 'No contracts found'"
            >
                <Column field="employeeName" :header="locale === 'ar' ? 'الموظف' : 'Employee'" sortable style="min-width: 160px">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="font-bold text-surface-900 dark:text-surface-0">{{ data.employeeName }}</span>
                            <span class="text-[11px] text-surface-400 font-mono">{{ data.contractNumber }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="jobTitle" :header="locale === 'ar' ? 'المسمى الوظيفي' : 'Job Title'" sortable style="min-width: 140px" />
                <Column field="contractType" :header="locale === 'ar' ? 'نوع العقد' : 'Type'" sortable style="min-width: 120px" />
                <Column field="startDate" :header="locale === 'ar' ? 'تاريخ البدء' : 'Start Date'" sortable style="min-width: 110px">
                    <template #body="{ data }">
                        <span class="font-mono">{{ formatDate(data.startDate) }}</span>
                    </template>
                </Column>
                <Column field="endDate" :header="locale === 'ar' ? 'تاريخ الانتهاء' : 'End Date'" sortable style="min-width: 110px">
                    <template #body="{ data }">
                        <span class="font-mono">{{ data.endDate ? formatDate(data.endDate) : (locale === 'ar' ? 'غير محدد' : 'Indefinite') }}</span>
                    </template>
                </Column>
                <Column field="totalPackage" :header="locale === 'ar' ? 'إجمالي الراتب' : 'Total Package'" sortable style="min-width: 130px">
                    <template #body="{ data }">
                        <span class="font-bold font-mono text-emerald-600">{{ formatCurrency(data.totalPackage) }}</span>
                    </template>
                </Column>
                <Column field="status" :header="locale === 'ar' ? 'الحالة' : 'Status'" sortable style="min-width: 100px">
                    <template #body="{ data }">
                        <Tag
                            :value="data.status"
                            :severity="data.status === 'Active' ? 'success' : 'danger'"
                            class="text-xs"
                        />
                    </template>
                </Column>
                <Column :header="locale === 'ar' ? 'إجراءات' : 'Actions'" style="min-width: 120px; text-align: center">
                    <template #body="{ data }">
                        <div class="flex items-center justify-center gap-1">
                            <Button
                                v-if="data.status === 'Active'"
                                :label="locale === 'ar' ? 'إنهاء' : 'Terminate'"
                                size="small"
                                severity="danger"
                                text
                                @click="terminateContractPrompt(data.id)"
                            />
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- TAB 3: DOCUMENTS & EXPIRY ALERTS TABLE -->
        <div v-else-if="activeTab === 'documents'" class="flex flex-col gap-4">
            <DataTable
                :value="filteredDocuments"
                :loading="hrStore.isLoading"
                paginator
                :rows="15"
                stripedRows
                class="text-xs rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden"
                :emptyMessage="locale === 'ar' ? 'لا توجد وثائق مسجلة' : 'No documents found'"
            >
                <Column field="employeeName" :header="locale === 'ar' ? 'الموظف' : 'Employee'" sortable style="min-width: 160px" />
                <Column field="title" :header="locale === 'ar' ? 'عنوان الوثيقة' : 'Title'" sortable style="min-width: 150px">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="font-bold text-surface-900 dark:text-surface-0">{{ data.title }}</span>
                            <span class="text-[11px] text-surface-400">{{ data.documentType }} {{ data.documentNumber ? `• ${data.documentNumber}` : '' }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="issueDate" :header="locale === 'ar' ? 'تاريخ الإصدار' : 'Issue Date'" style="min-width: 110px">
                    <template #body="{ data }">
                        <span class="font-mono text-surface-500">{{ formatDate(data.issueDate) }}</span>
                    </template>
                </Column>
                <Column field="expiryDate" :header="locale === 'ar' ? 'تاريخ الانتهاء' : 'Expiry Date'" sortable style="min-width: 120px">
                    <template #body="{ data }">
                        <span class="font-mono font-bold" :class="data.isExpired ? 'text-red-500' : data.daysUntilExpiry <= 30 ? 'text-amber-500' : 'text-surface-700 dark:text-surface-300'">
                            {{ formatDate(data.expiryDate) }}
                        </span>
                    </template>
                </Column>
                <Column field="daysUntilExpiry" :header="locale === 'ar' ? 'حالة الصلاحية' : 'Validity Status'" sortable style="min-width: 140px">
                    <template #body="{ data }">
                        <Tag
                            v-if="data.isExpired"
                            :value="locale === 'ar' ? 'منتهية الصلاحية' : 'Expired'"
                            severity="danger"
                            class="text-xs"
                        />
                        <Tag
                            v-else-if="data.daysUntilExpiry !== null && data.daysUntilExpiry <= 30"
                            :value="`${locale === 'ar' ? 'تنتهي بعد' : 'Expires in'} ${data.daysUntilExpiry} ${locale === 'ar' ? 'يوم' : 'days'}`"
                            severity="warn"
                            class="text-xs"
                        />
                        <Tag
                            v-else-if="data.expiryDate"
                            :value="locale === 'ar' ? 'سارية الصلاحية' : 'Valid'"
                            severity="success"
                            class="text-xs"
                        />
                        <span v-else class="text-surface-400">—</span>
                    </template>
                </Column>
                <Column field="isAlertSent" :header="locale === 'ar' ? 'تنبيه مُرسل' : 'Alert Sent'" style="min-width: 100px; text-align: center">
                    <template #body="{ data }">
                        <span v-if="data.isAlertSent" class="text-emerald-600 font-bold text-xs flex items-center justify-center gap-1">
                            <CheckCircle2 :size="14" /> {{ locale === 'ar' ? 'نعم' : 'Yes' }}
                        </span>
                        <span v-else class="text-surface-400 text-xs">—</span>
                    </template>
                </Column>
                <Column :header="locale === 'ar' ? 'إجراءات' : 'Actions'" style="min-width: 90px; text-align: center">
                    <template #body="{ data }">
                        <Button icon="pi pi-trash" size="small" text rounded severity="danger" @click="deleteDoc(data.id)" />
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- TAB 4: SETTLEMENTS & ASSETS -->
        <DataTable
            v-else-if="activeTab === 'settlements'"
            :value="hrStore.settlements"
            class="p-datatable-sm"
            stripedRows
            responsiveLayout="scroll"
        >
            <template #empty>
                <div class="p-8 text-center text-surface-400">
                    <Award class="mx-auto mb-2 opacity-40" :size="36" />
                    <p>{{ locale === 'ar' ? 'لا توجد تسويات نهاية خدمة مسجلة' : 'No settlements found' }}</p>
                </div>
            </template>
            <Column field="employeeName" :header="locale === 'ar' ? 'الموظف' : 'Employee'" sortable style="min-width: 150px">
                <template #body="{ data }">
                    <div class="flex flex-col">
                        <span class="font-bold text-surface-900 dark:text-surface-100">{{ data.employeeName }}</span>
                        <span class="text-[11px] text-surface-400 font-mono">{{ data.position || '—' }}</span>
                    </div>
                </template>
            </Column>
            <Column field="terminationDate" :header="locale === 'ar' ? 'تاريخ الإنهاء' : 'Termination Date'" sortable style="min-width: 110px">
                <template #body="{ data }">
                    <span class="font-mono">{{ formatDate(data.terminationDate) }}</span>
                </template>
            </Column>
            <Column field="reason" :header="locale === 'ar' ? 'السبب' : 'Reason'" style="min-width: 100px">
                <template #body="{ data }">
                    <Tag :value="data.reason" severity="info" class="text-xs" />
                </template>
            </Column>
            <Column field="yearsOfService" :header="locale === 'ar' ? 'سنوات الخدمة' : 'Years'" style="min-width: 90px">
                <template #body="{ data }">
                    <span class="font-mono font-bold">{{ data.yearsOfService }} س</span>
                </template>
            </Column>
            <Column field="gratuityAmount" :header="locale === 'ar' ? 'المكافأة' : 'Gratuity'" style="min-width: 110px">
                <template #body="{ data }">
                    <span class="font-mono text-emerald-600">+{{ formatCurrency(data.gratuityAmount) }}</span>
                </template>
            </Column>
            <Column field="unusedLeaveCompensation" :header="locale === 'ar' ? 'بدل الإجازات' : 'Leaves Comp'" style="min-width: 110px">
                <template #body="{ data }">
                    <span class="font-mono text-emerald-600">+{{ formatCurrency(data.unusedLeaveCompensation) }} ({{ data.unusedLeaveDays }}ي)</span>
                </template>
            </Column>
            <Column field="pendingAdvancesDeduction" :header="locale === 'ar' ? 'متبقي السلف (-)' : 'Advances (-)'" style="min-width: 110px">
                <template #body="{ data }">
                    <span class="font-mono text-red-500">-{{ formatCurrency(data.pendingAdvancesDeduction) }}</span>
                </template>
            </Column>
            <Column field="netSettlementAmount" :header="locale === 'ar' ? 'صافي التسوية' : 'Net Settlement'" sortable style="min-width: 120px">
                <template #body="{ data }">
                    <span class="font-mono font-bold text-blue-600 dark:text-blue-400 text-sm">{{ formatCurrency(data.netSettlementAmount) }}</span>
                </template>
            </Column>
            <Column field="assetsReturned" :header="locale === 'ar' ? 'تسليم العهد' : 'Assets Returned'" style="min-width: 110px; text-align: center">
                <template #body="{ data }">
                    <Tag :value="data.assetsReturned ? (locale === 'ar' ? 'تم استلام العهد' : 'Returned') : (locale === 'ar' ? 'معلقة' : 'Pending')" :severity="data.assetsReturned ? 'success' : 'warn'" class="text-[10px]" />
                </template>
            </Column>
            <Column field="status" :header="locale === 'ar' ? 'حالة الصرف' : 'Status'" style="min-width: 100px; text-align: center">
                <template #body="{ data }">
                    <Tag :value="data.status === 'Paid' ? (locale === 'ar' ? 'مصروفة وقيد مسجل' : 'Paid & Posted') : data.status" severity="success" class="text-xs" />
                </template>
            </Column>
        </DataTable>

        <!-- MODAL: SUBMIT LEAVE REQUEST -->
        <Dialog
            v-model:visible="showLeaveDialog"
            :header="locale === 'ar' ? 'تقديم طلب إجازة جديد' : 'Submit Leave Request'"
            modal
            :style="{ width: '480px' }"
        >
            <div class="flex flex-col gap-3 py-2">
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'الموظف *' : 'Employee *' }}</label>
                    <Select v-model="leaveForm.employeeId" :options="employeeOptions" optionLabel="label" optionValue="value" fluid filter />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'نوع الإجازة *' : 'Leave Type *' }}</label>
                    <Select v-model="leaveForm.leaveTypeId" :options="hrStore.leaveTypes" optionLabel="name" optionValue="id" fluid />
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'تاريخ البدء *' : 'Start Date *' }}</label>
                        <InputText type="date" v-model="leaveForm.startDate" class="font-mono text-xs" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'تاريخ الانتهاء *' : 'End Date *' }}</label>
                        <InputText type="date" v-model="leaveForm.endDate" class="font-mono text-xs" fluid />
                    </div>
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'سبب الإجازة' : 'Reason' }}</label>
                    <Textarea v-model="leaveForm.reason" rows="2" fluid />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showLeaveDialog = false" />
                    <Button :label="locale === 'ar' ? 'تقديم الطلب' : 'Submit'" @click="saveLeaveRequest" :loading="hrStore.isLoading" />
                </div>
            </template>
        </Dialog>

        <!-- MODAL: LEAVE APPROVAL -->
        <Dialog
            v-model:visible="showApprovalDialog"
            :header="locale === 'ar' ? 'اعتماد / رفض طلب الإجازة' : 'Leave Approval'"
            modal
            :style="{ width: '450px' }"
        >
            <div v-if="selectedRequest" class="flex flex-col gap-3 py-2">
                <div class="bg-surface-50 dark:bg-surface-800 p-3 rounded-lg text-xs flex flex-col gap-1">
                    <div><span class="font-bold">{{ locale === 'ar' ? 'الموظف:' : 'Employee:' }}</span> {{ selectedRequest.employeeName }}</div>
                    <div><span class="font-bold">{{ locale === 'ar' ? 'المدة:' : 'Duration:' }}</span> {{ selectedRequest.daysCount }} {{ locale === 'ar' ? 'يوم' : 'days' }} ({{ formatDate(selectedRequest.startDate) }} - {{ formatDate(selectedRequest.endDate) }})</div>
                    <div><span class="font-bold">{{ locale === 'ar' ? 'السبب:' : 'Reason:' }}</span> {{ selectedRequest.reason || '—' }}</div>
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'قرار الاعتماد' : 'Decision' }}</label>
                    <Select v-model="approvalForm.status" :options="[{ label: locale === 'ar' ? 'موافقة (Approved)' : 'Approved', value: 'Approved' }, { label: locale === 'ar' ? 'رفض (Rejected)' : 'Rejected', value: 'Rejected' }]" optionLabel="label" optionValue="value" fluid />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'ملاحظات الإدارة' : 'Notes' }}</label>
                    <Textarea v-model="approvalForm.notes" rows="2" fluid />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showApprovalDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ القرار' : 'Save Decision'" @click="processApproval" :loading="hrStore.isLoading" />
                </div>
            </template>
        </Dialog>

        <!-- MODAL: LEAVE BALANCES -->
        <Dialog
            v-model:visible="showBalancesDialog"
            :header="locale === 'ar' ? 'أرصدة إجازات الموظف' : 'Employee Leave Balances'"
            modal
            :style="{ width: '480px' }"
        >
            <div class="flex flex-col gap-3 py-2">
                <div v-for="b in hrStore.leaveBalances" :key="b.id" class="flex items-center justify-between p-3 rounded-lg border border-surface-200 dark:border-surface-700">
                    <div>
                        <span class="font-bold text-sm block">{{ b.leaveTypeName }}</span>
                        <span class="text-xs text-surface-400">{{ locale === 'ar' ? 'المستخدم:' : 'Used:' }} {{ b.usedDays }} / {{ b.totalDays }} {{ locale === 'ar' ? 'يوم' : 'days' }}</span>
                    </div>
                    <div class="text-end">
                        <span class="text-xl font-bold font-mono text-emerald-600 block">{{ b.remainingDays }}</span>
                        <span class="text-[10px] text-surface-400 uppercase font-bold">{{ locale === 'ar' ? 'متبقي' : 'Remaining' }}</span>
                    </div>
                </div>
            </div>
            <template #footer>
                <Button :label="$t('common.close')" severity="secondary" @click="showBalancesDialog = false" />
            </template>
        </Dialog>

        <!-- MODAL: CREATE CONTRACT -->
        <Dialog
            v-model:visible="showContractDialog"
            :header="locale === 'ar' ? 'إنشاء عقد عمل جديد' : 'New Employment Contract'"
            modal
            :style="{ width: '550px' }"
        >
            <div class="flex flex-col gap-3 py-2">
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'الموظف *' : 'Employee *' }}</label>
                    <Select v-model="contractForm.employeeId" :options="employeeOptions" optionLabel="label" optionValue="value" fluid filter />
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'المسمى الوظيفي *' : 'Job Title *' }}</label>
                        <InputText v-model="contractForm.jobTitle" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'نوع العقد' : 'Contract Type' }}</label>
                        <Select v-model="contractForm.contractType" :options="contractTypeOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'تاريخ البدء' : 'Start Date' }}</label>
                        <InputText type="date" v-model="contractForm.startDate" class="font-mono text-xs" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'تاريخ الانتهاء (اختياري)' : 'End Date' }}</label>
                        <InputText type="date" v-model="contractForm.endDate" class="font-mono text-xs" fluid />
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'الراتب الأساسي' : 'Base Salary' }}</label>
                        <InputNumber v-model="contractForm.baseSalary" :min="0" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'بدل سكن' : 'Housing' }}</label>
                        <InputNumber v-model="contractForm.housingAllowance" :min="0" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'بدل انتقال' : 'Transport' }}</label>
                        <InputNumber v-model="contractForm.transportationAllowance" :min="0" fluid />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showContractDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ العقد' : 'Save Contract'" @click="saveContract" :loading="hrStore.isLoading" />
                </div>
            </template>
        </Dialog>

        <!-- MODAL: ADD DOCUMENT -->
        <Dialog
            v-model:visible="showDocDialog"
            :header="locale === 'ar' ? 'إضافة وثيقة للموظف' : 'Add Employee Document'"
            modal
            :style="{ width: '480px' }"
        >
            <div class="flex flex-col gap-3 py-2">
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'الموظف *' : 'Employee *' }}</label>
                    <Select v-model="docForm.employeeId" :options="employeeOptions" optionLabel="label" optionValue="value" fluid filter />
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'نوع الوثيقة' : 'Doc Type' }}</label>
                        <Select v-model="docForm.documentType" :options="docTypeOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'عنوان الوثيقة *' : 'Title *' }}</label>
                        <InputText v-model="docForm.title" fluid />
                    </div>
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'رقم الوثيقة / الهوية' : 'Doc Number' }}</label>
                    <InputText v-model="docForm.documentNumber" fluid />
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'تاريخ الإصدار' : 'Issue Date' }}</label>
                        <InputText type="date" v-model="docForm.issueDate" class="font-mono text-xs" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'تاريخ الانتهاء' : 'Expiry Date' }}</label>
                        <InputText type="date" v-model="docForm.expiryDate" class="font-mono text-xs" fluid />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showDocDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ الوثيقة' : 'Save Document'" @click="saveDoc" :loading="hrStore.isLoading" />
                </div>
            </template>
        </Dialog>

        <!-- MODAL: END OF SERVICE SETTLEMENT & ASSET HANDOVER -->
        <Dialog
            v-model:visible="showSettlementDialog"
            :header="locale === 'ar' ? 'تسوية نهاية خدمة ومكافأة وإخلاء طرف وتسليم العهد' : 'End of Service Settlement & Asset Handover'"
            modal
            :style="{ width: '680px' }"
        >
            <div class="flex flex-col gap-4 py-2 text-xs">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold">{{ locale === 'ar' ? 'الموظف *' : 'Employee *' }}</label>
                        <Select v-model="settlementForm.employeeId" :options="employeeOptions" optionLabel="label" optionValue="value" fluid filter @change="handlePreviewSettlement" />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold">{{ locale === 'ar' ? 'سبب إنهاء الخدمة' : 'Reason' }}</label>
                        <Select v-model="settlementForm.reason" :options="[{ label: 'استقالة (Resignation)', value: 'Resignation' }, { label: 'إنهاء عقد من الشركة (Termination)', value: 'Termination' }, { label: 'انتهاء مدة العقد (Contract End)', value: 'ContractEnd' }, { label: 'تقاعد (Retirement)', value: 'Retirement' }]" optionLabel="label" optionValue="value" fluid @change="handlePreviewSettlement" />
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold">{{ locale === 'ar' ? 'تاريخ نهاية الخدمة *' : 'Termination Date *' }}</label>
                        <InputText type="date" v-model="settlementForm.terminationDate" class="font-mono text-xs" fluid @change="handlePreviewSettlement" />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold">{{ locale === 'ar' ? 'طريقة الصرف المالي' : 'Payment Method' }}</label>
                        <Select v-model="settlementForm.paymentMethod" :options="[{ label: 'خزينة رئيسية (نقدية 110101)', value: 'Cash' }, { label: 'حساب بنكي / تحويل (110201)', value: 'BankTransfer' }]" optionLabel="label" optionValue="value" fluid />
                    </div>
                </div>

                <!-- Live Preview Financial Summary Box -->
                <div v-if="settlementPreview" class="p-3.5 bg-blue-50 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-800 space-y-2">
                    <div class="flex justify-between font-bold text-blue-900 dark:text-blue-200">
                        <span>{{ locale === 'ar' ? 'مدة الخدمة المحتسبة:' : 'Service Duration:' }}</span>
                        <span class="font-mono">{{ settlementPreview.yearsOfService }} {{ locale === 'ar' ? 'سنوات' : 'Years' }}</span>
                    </div>
                    <div class="flex justify-between text-surface-700 dark:text-surface-300">
                        <span>{{ locale === 'ar' ? 'مكافأة نهاية الخدمة (قانون العمل):' : 'Gratuity Entitlement:' }}</span>
                        <strong class="font-mono text-emerald-600">+{{ formatCurrency(settlementPreview.gratuityAmount) }}</strong>
                    </div>
                    <div class="flex justify-between text-surface-700 dark:text-surface-300">
                        <span>{{ locale === 'ar' ? 'تعويض الإجازات غير المستهلكة:' : 'Unused Leaves Comp:' }}</span>
                        <strong class="font-mono text-emerald-600">+{{ formatCurrency(settlementPreview.unusedLeaveCompensation) }} ({{ settlementPreview.unusedLeaveDays }} {{ locale === 'ar' ? 'يوم' : 'd' }})</strong>
                    </div>
                    <div class="flex justify-between text-surface-700 dark:text-surface-300">
                        <span>{{ locale === 'ar' ? 'استقطاع متبقي السلف المؤقتة:' : 'Pending Advances Deduction:' }}</span>
                        <strong class="font-mono text-red-500">-{{ formatCurrency(settlementPreview.pendingAdvancesDeduction) }}</strong>
                    </div>
                    <div class="pt-2 border-t border-blue-200 dark:border-blue-800 flex justify-between text-sm font-bold text-blue-900 dark:text-blue-100">
                        <span>{{ locale === 'ar' ? 'صافي مستحقات نهاية الخدمة الصافية:' : 'Net Final Settlement:' }}</span>
                        <span class="font-mono text-lg text-emerald-600 dark:text-emerald-400">{{ formatCurrency(settlementPreview.netSettlementAmount) }}</span>
                    </div>
                </div>

                <!-- Asset Handover Checklist Box -->
                <div class="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl border border-amber-200 dark:border-amber-800 space-y-2">
                    <div class="flex items-center gap-2">
                        <input type="checkbox" id="assetsReturnedCheck" v-model="settlementForm.assetsReturned" class="rounded text-primary focus:ring-primary w-4 h-4" />
                        <label for="assetsReturnedCheck" class="font-bold text-amber-900 dark:text-amber-200 cursor-pointer">
                            {{ locale === 'ar' ? 'التحقق من تسليم واستلام جميع العهد وإخلاء الطرف (Asset Handover Checklist)' : 'Assets Returned & Handover Completed' }}
                        </label>
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="text-[11px] font-bold text-amber-800 dark:text-amber-300">{{ locale === 'ar' ? 'Checklist / بيان العهد المستلمة (أجهزة، سيارة، مفاتيح، عهدة نقدية):' : 'Asset Checklist Notes:' }}</label>
                        <InputText v-model="settlementForm.assetChecklistNotes" fluid class="text-xs" :placeholder="locale === 'ar' ? 'مثال: تم استلام اللابتوب، بطاقة العمل، وتصفية العهدة النقدية...' : 'e.g. Laptop, keys and petty cash cleared...'" />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showSettlementDialog = false" />
                    <Button :label="locale === 'ar' ? 'اعتماد وصرف وإنشاء القيد المحاسبي' : 'Approve & Disburse'" severity="success" @click="handleSaveAndDisburseSettlement" :loading="hrStore.isLoading">
                        <template #icon><CheckCircle2 :size="15" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>
    </div>
</template>
