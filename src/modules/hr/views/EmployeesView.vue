<script setup>
import CustomInputs from "@/shared/CustomInputs.vue";
import OpenAdvances from "@/modules/kaya/OpenAdvances.vue";
import CustomValues from "@/shared/CustomValues.vue";
import { ref, computed, onMounted, watch, nextTick } from "vue";
import { useI18n } from "vue-i18n";
import { usePayrollStore } from "@/modules/finance/stores/payrollStore";
import { useUserStore } from "@/modules/identity/stores/userStore";
import { roleLabel as roleLabelFor } from "@/modules/identity/permissionCatalog";
import { useToastStore } from "@/stores/base/toastStore";
import { isValidEmail, isValidEgyptianPhone } from "@/utilities/validations";
import {
    Users, UserPlus, Search, Pencil, UserCheck, DollarSign, ArrowLeft,
    Phone, Mail, CalendarDays, Building2, LayoutGrid, ListFilter,
    FileText, Coins, Download, Printer, RefreshCw, Eye, MessageSquare,
    CheckCircle2, XCircle, Clock, TrendingUp, ShieldCheck, BadgeCheck,
    Layers, Plus, Trash2, ChevronRight, AlertCircle, ArrowUpRight
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { t, locale } = useI18n();
const payrollStore = usePayrollStore();
const userStore = useUserStore();
const toastStore = useToastStore();

// ── View Mode: "grid" (Cards) vs "table" (DataTable) ──
const viewMode = ref("grid");

// ── Filters ──
const searchQuery = ref("");
const statusFilter = ref("all"); // "all", "active", "inactive"
const salaryTypeFilter = ref("all"); // "all", "Monthly", "Daily", "Hourly"
const employeeTableFilters = ref({ global: { value: "", matchMode: "contains" } });

// ── Position Presets for Form ──
const positionPresets = [
    "منسق فعاليات", "مدير مشروعات", "مسؤول مشتريات", "مشرف موقع", "فني إضاءة وصوت", "مصمم", "محاسب", "مندوب مبيعات"
];

// ── Employee Form & Dialog ──
const showEmployeeDialog = ref(false);
const editingEmployee = ref(null);
const showDeactivateConfirm = ref(false);
const employeeForm = ref({
    employeeCode: "",
    fullName: "",
    nationalId: "",
    position: "",
    department: "",
    phone: "",
    email: "",
    gender: "Male",
    dateOfBirth: null,
    address: "",
    emergencyContactName: "",
    emergencyPhone: "",
    hireDate: new Date().toISOString().split('T')[0],
    probationEndDate: null,
    monthlySalary: 0,
    salaryType: "Monthly",
    paymentMethod: "Cash",
    bankName: "",
    bankAccountNumber: "",
    iban: "",
    userId: null,
    managerId: null,
    isActive: true
});

const employeeTab = ref("basic"); // "basic", "contact", "financial", "organization"

const genderOptions = computed(() => [
    { label: locale.value === 'ar' ? "ذكر" : "Male", value: "Male" },
    { label: locale.value === 'ar' ? "أنثى" : "Female", value: "Female" }
]);

const employeePaymentMethodOptions = computed(() => [
    { label: locale.value === 'ar' ? "نقداً (Cash)" : "Cash", value: "Cash" },
    { label: locale.value === 'ar' ? "تحويل بنكي (Bank Transfer)" : "Bank Transfer", value: "BankTransfer" },
    { label: locale.value === 'ar' ? "شيك (Cheque)" : "Cheque", value: "Cheque" }
]);

const managerOptions = computed(() => {
    const list = [{ label: locale.value === 'ar' ? "بدون مدير مباشر" : "No Direct Manager", value: null }];
    (payrollStore.employees || []).forEach(e => {
        if (!editingEmployee.value || e.id !== editingEmployee.value.id) {
            list.push({ label: `${e.fullName} (${e.position || '—'})`, value: e.id });
        }
    });
    return list;
});

const salaryTypeOptions = computed(() => [
    { label: locale.value === 'ar' ? "شهري (Monthly)" : "Monthly", value: "Monthly" },
    { label: locale.value === 'ar' ? "يومي (Daily)" : "Daily", value: "Daily" },
    { label: locale.value === 'ar' ? "بالساعة (Hourly)" : "Hourly", value: "Hourly" }
]);

const userOptions = computed(() => {
    const list = [
        { label: locale.value === 'ar' ? "غير مرتبط / لا يوجد حساب مستخدم" : "Not Linked / No User Account", value: null }
    ];
    if (userStore.users && userStore.users.length) {
        userStore.users.forEach(u => {
            const roleLabel = roleLabelFor(u.role, locale.value);
            list.push({
                label: `${u.username}${roleLabel ? ` (${roleLabel})` : ''}`,
                value: u.id
            });
        });
    }
    return list;
});

// ── KPI Summary Calculations ──
const totalCount = computed(() => payrollStore.employees?.length || 0);
const activeCount = computed(() => payrollStore.employees?.filter(e => e.isActive !== false)?.length || 0);
const inactiveCount = computed(() => totalCount.value - activeCount.value);
const totalPayrollCost = computed(() => {
    return payrollStore.employees
        ?.filter(e => e.isActive !== false)
        ?.reduce((sum, e) => sum + (e.monthlySalary || 0), 0) || 0;
});
const averageSalary = computed(() => {
    if (activeCount.value === 0) return 0;
    return Math.round(totalPayrollCost.value / activeCount.value);
});

// ── Filtered Employees ──
const filteredEmployees = computed(() => {
    let list = payrollStore.employees || [];

    // Filter by Status
    if (statusFilter.value === "active") {
        list = list.filter(e => e.isActive !== false);
    } else if (statusFilter.value === "inactive") {
        list = list.filter(e => e.isActive === false);
    }

    // Filter by Salary Type
    if (salaryTypeFilter.value !== "all") {
        list = list.filter(e => (e.salaryType || "Monthly") === salaryTypeFilter.value);
    }

    // Filter by Search Query
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        list = list.filter(e =>
            (e.fullName && e.fullName.toLowerCase().includes(q)) ||
            (e.employeeCode && e.employeeCode.toLowerCase().includes(q)) ||
            (e.nationalId && e.nationalId.includes(q)) ||
            (e.department && e.department.toLowerCase().includes(q)) ||
            (e.position && e.position.toLowerCase().includes(q)) ||
            (e.phone && e.phone.includes(q)) ||
            (e.email && e.email.toLowerCase().includes(q)) ||
            (e.username && e.username.toLowerCase().includes(q))
        );
    }

    return list;
});

// ── Employee Profile / Details Drawer ──
const showProfileDialog = ref(false);
const selectedEmployee = ref(null);
const profileActiveTab = ref("overview");
const employeeSlipsLoading = ref(false);

const openEmployeeProfile = async (emp) => {
    selectedEmployee.value = emp;
    profileActiveTab.value = "overview";
    showProfileDialog.value = true;

    // Fetch this employee's salary slip ledger
    employeeSlipsLoading.value = true;
    try {
        await payrollStore.fetchEmployeeSlips(emp.id);
    } catch {
    } finally {
        employeeSlipsLoading.value = false;
    }
};

// ── Direct Salary Payment Dialog ──
const showSalaryDialog = ref(false);
const salaryForm = ref({
    paymentDate: new Date().toISOString().split('T')[0],
    employeeId: null,
    amount: 0,
    paymentMethod: "Cash",
    payPeriod: "",
    notes: ""
});

const paymentMethodOptions = computed(() => [
    { label: locale.value === 'ar' ? "كاش (Cash)" : "Cash", value: "Cash" },
    { label: locale.value === 'ar' ? "بطاقة (Card)" : "Card", value: "Card" },
    { label: locale.value === 'ar' ? "تحويل بنكي (Transfer)" : "Bank Transfer", value: "Transfer" }
]);

const openNewSalary = (emp = null) => {
    const currentMonth = new Date().toLocaleDateString(locale.value === 'ar' ? "ar-EG" : "en-US", { month: "long", year: "numeric" });
    salaryForm.value = {
        paymentDate: new Date().toISOString().split('T')[0],
        employeeId: emp ? emp.id : null,
        amount: emp ? emp.monthlySalary : 0,
        paymentMethod: "Cash",
        payPeriod: currentMonth,
        notes: ""
    };
    showSalaryDialog.value = true;
};

const submitSalary = async () => {
    if (!salaryForm.value.employeeId) {
        toastStore.addWarningToast("يرجى اختيار الموظف");
        return;
    }
    if (!salaryForm.value.amount || salaryForm.value.amount <= 0) {
        toastStore.addWarningToast("يرجى إدخال مبلغ صحيح");
        return;
    }
    try {
        const payload = {
            employeeId: Number(salaryForm.value.employeeId),
            amount: Number(salaryForm.value.amount),
            paymentMethod: salaryForm.value.paymentMethod || "Cash",
            notes: salaryForm.value.notes || null
        };
        await payrollStore.processPayment(payload);
        showSalaryDialog.value = false;
        if (selectedEmployee.value) {
            await payrollStore.fetchEmployeeSlips(selectedEmployee.value.id);
        }
    } catch { }
};

// ── Quick Adjustment (Advance / Bonus / Deduction) Dialog ──
const showAdjustmentDialog = ref(false);
const adjustmentForm = ref({
    employeeId: null,
    type: "Advance",
    amount: 0,
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    isInstallment: false,
    installmentMonths: 6,
    reason: ""
});

const openNewAdjustment = (type = "Advance", emp = null) => {
    adjustmentForm.value = {
        employeeId: emp ? emp.id : null,
        type: type,
        amount: 0,
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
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
    } catch { }
};

// ── Employee CRUD Actions ──
const openNewEmployee = () => {
    editingEmployee.value = null;
    employeeTab.value = "basic";
    employeeForm.value = {
        employeeCode: "",
        fullName: "",
        nationalId: "",
        position: "",
        department: "",
        phone: "",
        email: "",
        gender: "Male",
        dateOfBirth: null,
        address: "",
        emergencyContactName: "",
        emergencyPhone: "",
        hireDate: new Date().toISOString().split('T')[0],
        probationEndDate: null,
        monthlySalary: 0,
        salaryType: "Monthly",
        paymentMethod: "Cash",
        bankName: "",
        bankAccountNumber: "",
        iban: "",
        userId: null,
        managerId: null,
        isActive: true,
        customFields: {}
    };
    userStore.fetchUsers();
    showEmployeeDialog.value = true;
};

const openEditEmployee = (emp) => {
    editingEmployee.value = emp;
    employeeTab.value = "basic";
    let formattedHireDate = new Date().toISOString().split('T')[0];
    if (emp.hireDate) {
        try { formattedHireDate = new Date(emp.hireDate).toISOString().split('T')[0]; } catch { }
    }
    let formattedDob = null;
    if (emp.dateOfBirth) {
        try { formattedDob = new Date(emp.dateOfBirth).toISOString().split('T')[0]; } catch { }
    }
    let formattedProbation = null;
    if (emp.probationEndDate) {
        try { formattedProbation = new Date(emp.probationEndDate).toISOString().split('T')[0]; } catch { }
    }

    employeeForm.value = {
        employeeCode: emp.employeeCode || "",
        fullName: emp.fullName || "",
        nationalId: emp.nationalId || "",
        position: emp.position || "",
        department: emp.department || "",
        phone: emp.phone || "",
        email: emp.email || "",
        gender: emp.gender || "Male",
        dateOfBirth: formattedDob,
        address: emp.address || "",
        emergencyContactName: emp.emergencyContactName || "",
        emergencyPhone: emp.emergencyPhone || "",
        hireDate: formattedHireDate,
        probationEndDate: formattedProbation,
        monthlySalary: emp.monthlySalary ?? 0,
        salaryType: emp.salaryType || "Monthly",
        paymentMethod: emp.paymentMethod || "Cash",
        bankName: emp.bankName || "",
        bankAccountNumber: emp.bankAccountNumber || "",
        iban: emp.iban || "",
        userId: emp.userId ?? null,
        managerId: emp.managerId ?? null,
        isActive: emp.isActive ?? true,
        customFields: { ...emp.customFields }
    };
    userStore.fetchUsers();
    showEmployeeDialog.value = true;
};

const originalIsActive = ref(true);
watch(showEmployeeDialog, (newVal) => {
    if (newVal && editingEmployee.value) {
        originalIsActive.value = editingEmployee.value.isActive ?? true;
    }
});

const onIsActiveToggle = (newVal) => {
    if (editingEmployee.value && originalIsActive.value === true && newVal === false) {
        showDeactivateConfirm.value = true;
    }
};

const confirmDeactivate = () => { showDeactivateConfirm.value = false; employeeForm.value.isActive = false; };
const cancelDeactivate = () => { showDeactivateConfirm.value = false; employeeForm.value.isActive = true; };

const saveEmployee = async () => {
    if (!employeeForm.value.fullName || employeeForm.value.fullName.trim() === '') {
        toastStore.addWarningToast("يرجى إدخال اسم الموظف");
        return;
    }
    if (!employeeForm.value.position || employeeForm.value.position.trim() === '') {
        toastStore.addWarningToast("يرجى إدخال المسمى الوظيفي");
        return;
    }
    if (employeeForm.value.email && !isValidEmail(employeeForm.value.email)) {
        toastStore.addErrorToast("البريد الإلكتروني غير صحيح (مثال: mail@example.com)");
        return;
    }
    if (employeeForm.value.phone && !isValidEgyptianPhone(employeeForm.value.phone)) {
        toastStore.addErrorToast("رقم الهاتف غير صحيح (يجب إدخال رقم هاتف مصري صحيح)");
        return;
    }
    try {
        let parsedHireDate;
        if (employeeForm.value.hireDate) {
            const d = new Date(employeeForm.value.hireDate);
            parsedHireDate = isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
        } else {
            parsedHireDate = new Date().toISOString();
        }

        let parsedDob = null;
        if (employeeForm.value.dateOfBirth) {
            const d = new Date(employeeForm.value.dateOfBirth);
            parsedDob = isNaN(d.getTime()) ? null : d.toISOString();
        }

        let parsedProbation = null;
        if (employeeForm.value.probationEndDate) {
            const d = new Date(employeeForm.value.probationEndDate);
            parsedProbation = isNaN(d.getTime()) ? null : d.toISOString();
        }

        const payload = {
            customFields: employeeForm.value.customFields,
            employeeCode: employeeForm.value.employeeCode?.trim() || null,
            fullName: employeeForm.value.fullName.trim(),
            nationalId: employeeForm.value.nationalId?.trim() || null,
            position: employeeForm.value.position.trim(),
            department: employeeForm.value.department?.trim() || null,
            phone: employeeForm.value.phone?.trim() || null,
            email: employeeForm.value.email?.trim() || null,
            gender: employeeForm.value.gender || "Male",
            dateOfBirth: parsedDob,
            address: employeeForm.value.address?.trim() || null,
            emergencyContactName: employeeForm.value.emergencyContactName?.trim() || null,
            emergencyPhone: employeeForm.value.emergencyPhone?.trim() || null,
            hireDate: parsedHireDate,
            probationEndDate: parsedProbation,
            monthlySalary: Number(employeeForm.value.monthlySalary || 0),
            salaryType: employeeForm.value.salaryType || "Monthly",
            paymentMethod: employeeForm.value.paymentMethod || "Cash",
            bankName: employeeForm.value.bankName?.trim() || null,
            bankAccountNumber: employeeForm.value.bankAccountNumber?.trim() || null,
            iban: employeeForm.value.iban?.trim() || null,
            userId: employeeForm.value.userId ? Number(employeeForm.value.userId) : null,
            managerId: employeeForm.value.managerId ? Number(employeeForm.value.managerId) : null
        };
        if (editingEmployee.value) {
            payload.isActive = employeeForm.value.isActive ?? true;
            await payrollStore.updateEmployee(editingEmployee.value.id, payload);
        } else {
            await payrollStore.addEmployee(payload);
        }
        showEmployeeDialog.value = false;
    } catch (err) {
        console.error("Failed to save employee:", err);
        if (!(err?.response)) {
            toastStore.addErrorToast("حدث خطأ غير متوقع: " + (err.message || ""));
        }
    }
};


// ── Export CSV ──
const exportEmployeesCsv = () => {
    const items = filteredEmployees.value;
    if (items.length === 0) return;
    let csvContent = "\uFEFFالاسم,المسمى الوظيفي,رقم الهاتف,البريد الإلكتروني,تاريخ التعيين,الراتب,نوع الراتب,الحالة,الحساب المرتبط\n";
    items.forEach(emp => {
        const name = `"${(emp.fullName || '').replace(/"/g, '""')}"`;
        const pos = `"${(emp.position || '').replace(/"/g, '""')}"`;
        const phone = `"${emp.phone || ''}"`;
        const email = `"${emp.email || ''}"`;
        const hireDate = emp.hireDate ? new Date(emp.hireDate).toLocaleDateString('ar-EG') : '';
        const salary = emp.monthlySalary || 0;
        const salaryType = getSalaryTypeLabel(emp.salaryType);
        const status = emp.isActive !== false ? "نشط" : "غير نشط";
        const user = `"${emp.username || ''}"`;
        csvContent += `${name},${pos},${phone},${email},${hireDate},${salary},${salaryType},${status},${user}\n`;
    });
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `دليل_الموظفين_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

// ── Formatting Helpers ──
const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === 'ar' ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric"
    });
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency", currency: "EGP", minimumFractionDigits: 2,
    }).format(val || 0);
};

const getSalaryTypeLabel = (type) => {
    switch (type) {
        case "Monthly": return locale.value === 'ar' ? "شهري" : "Monthly";
        case "Daily": return locale.value === 'ar' ? "يومي" : "Daily";
        case "Hourly": return locale.value === 'ar' ? "بالساعة" : "Hourly";
        default: return type || (locale.value === 'ar' ? "شهري" : "Monthly");
    }
};

const calculateTenure = (hireDateStr) => {
    if (!hireDateStr) return "—";
    const hire = new Date(hireDateStr);
    const now = new Date();
    const diffTime = Math.abs(now - hire);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const months = Math.floor(diffDays / 30.4375);
    const years = Math.floor(months / 12);
    const remMonths = months % 12;

    if (locale.value === 'ar') {
        if (years > 0 && remMonths > 0) return `${years} سنة و ${remMonths} شهر`;
        if (years > 0) return `${years} سنة`;
        if (months > 0) return `${months} شهر`;
        return `${diffDays} يوم`;
    } else {
        if (years > 0 && remMonths > 0) return `${years} yr ${remMonths} mo`;
        if (years > 0) return `${years} yr`;
        if (months > 0) return `${months} mo`;
        return `${diffDays} days`;
    }
};

const getAvatarGradient = (name = "") => {
    const gradients = [
        "linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)",
        "linear-gradient(135deg, #10b981 0%, #059669 100%)",
        "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)",
        "linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)",
        "linear-gradient(135deg, #ec4899 0%, #db2777 100%)",
        "linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)",
    ];
    let sum = 0;
    for (let i = 0; i < name.length; i++) sum += name.charCodeAt(i);
    return gradients[sum % gradients.length];
};

onMounted(() => {
    payrollStore.fetchEmployees();
    userStore.fetchUsers();
});
</script>

<template>
    <div class="hr-employees-page">
        <!-- Page Header -->
        <div class="page-header">
            <div class="flex items-center gap-3">
                <router-link to="/hr" class="back-btn" :title="locale === 'ar' ? 'رجوع للوحة HR' : 'Back to HR Dashboard'">
                    <ArrowLeft :size="18" />
                </router-link>
                <div class="header-icon-wrap">
                    <Users :size="28" />
                </div>
                <div>
                    <div class="flex items-center gap-2">
                        <h1 class="page-title">{{ locale === 'ar' ? 'سجل ودليل الموظفين' : 'Employees Directory' }}</h1>
                        <span class="count-badge">{{ totalCount }}</span>
                    </div>
                    <p class="page-subtitle">{{ locale === 'ar' ? 'إدارة شاملة لملفات الموظفين، الرواتب، العقود، والعمليات المالية' : 'Comprehensive staff roster, contracts, salaries, and HR actions' }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2 flex-wrap">
                <Button :label="locale === 'ar' ? 'تصدير إكسيل/CSV' : 'Export CSV'" severity="secondary" outlined size="small" @click="exportEmployeesCsv">
                    <template #icon><Download :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'صرف راتب مباشر' : 'Quick Pay'" severity="secondary" outlined size="small" @click="() => openNewSalary()">
                    <template #icon><DollarSign :size="15" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'إضافة موظف جديد' : 'Add Employee'" size="small" @click="openNewEmployee">
                    <template #icon><UserPlus :size="16" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- KPI Summary Cards -->
        <div class="kpi-banner">
            <div class="kpi-box">
                <div class="kpi-box-icon kpi-blue"><Users :size="20" /></div>
                <div>
                    <span class="kpi-box-label">{{ locale === 'ar' ? 'إجمالي الموظفين' : 'Total Staff' }}</span>
                    <span class="kpi-box-val">{{ totalCount }}</span>
                </div>
            </div>
            <div class="kpi-box">
                <div class="kpi-box-icon kpi-green"><CheckCircle2 :size="20" /></div>
                <div>
                    <span class="kpi-box-label">{{ locale === 'ar' ? 'موظفون نشطون' : 'Active Staff' }}</span>
                    <span class="kpi-box-val text-emerald-600 dark:text-emerald-400">{{ activeCount }}
                        <span v-if="inactiveCount > 0" class="text-xs font-normal text-surface-400"> ({{ inactiveCount }} {{ locale === 'ar' ? 'متوقف' : 'inactive' }})</span>
                    </span>
                </div>
            </div>
            <div class="kpi-box">
                <div class="kpi-box-icon kpi-emerald"><DollarSign :size="20" /></div>
                <div>
                    <span class="kpi-box-label">{{ locale === 'ar' ? 'إجمالي الرواتب الشهرية' : 'Monthly Payroll' }}</span>
                    <span class="kpi-box-val font-mono">{{ formatCurrency(totalPayrollCost) }}</span>
                </div>
            </div>
            <div class="kpi-box">
                <div class="kpi-box-icon kpi-indigo"><TrendingUp :size="20" /></div>
                <div>
                    <span class="kpi-box-label">{{ locale === 'ar' ? 'متوسط الراتب' : 'Average Salary' }}</span>
                    <span class="kpi-box-val font-mono text-indigo-600 dark:text-indigo-400">{{ formatCurrency(averageSalary) }}</span>
                </div>
            </div>
        </div>

        <!-- Filter & View Controls -->
        <div class="control-panel">
            <div class="flex items-center gap-3 flex-wrap flex-1">
                <!-- Search -->
                <div class="relative w-full max-w-sm">
                    <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <InputText
                        v-model="searchQuery"
                        :placeholder="locale === 'ar' ? 'بحث بالاسم، الوظيفة، الهاتف، الحساب...' : 'Search by name, role, phone, user...'"
                        class="ps-9 w-full"
                        size="small"
                    />
                </div>

                <!-- Status Filter Pills -->
                <div class="filter-pills">
                    <button
                        :class="['filter-pill', { active: statusFilter === 'all' }]"
                        @click="statusFilter = 'all'"
                    >
                        {{ locale === 'ar' ? 'الكل' : 'All' }} ({{ totalCount }})
                    </button>
                    <button
                        :class="['filter-pill', { active: statusFilter === 'active' }]"
                        @click="statusFilter = 'active'"
                    >
                        <span class="dot dot-green"></span>
                        {{ locale === 'ar' ? 'نشط' : 'Active' }} ({{ activeCount }})
                    </button>
                    <button
                        v-if="inactiveCount > 0"
                        :class="['filter-pill', { active: statusFilter === 'inactive' }]"
                        @click="statusFilter = 'inactive'"
                    >
                        <span class="dot dot-red"></span>
                        {{ locale === 'ar' ? 'غير نشط' : 'Inactive' }} ({{ inactiveCount }})
                    </button>
                </div>

                <!-- Salary Type Filter -->
                <div class="flex items-center gap-1.5">
                    <label class="text-xs font-semibold text-surface-500 whitespace-nowrap">{{ locale === 'ar' ? 'نوع الراتب:' : 'Type:' }}</label>
                    <Select
                        v-model="salaryTypeFilter"
                        :options="[
                            { label: locale === 'ar' ? 'الكل' : 'All', value: 'all' },
                            { label: locale === 'ar' ? 'شهري' : 'Monthly', value: 'Monthly' },
                            { label: locale === 'ar' ? 'يومي' : 'Daily', value: 'Daily' },
                            { label: locale === 'ar' ? 'بالساعة' : 'Hourly', value: 'Hourly' }
                        ]"
                        optionLabel="label"
                        optionValue="value"
                        size="small"
                        class="w-28"
                    />
                </div>
            </div>

            <!-- View Mode Switcher -->
            <div class="view-mode-toggle">
                <button
                    :class="['view-mode-btn', { active: viewMode === 'grid' }]"
                    @click="viewMode = 'grid'"
                    :title="locale === 'ar' ? 'عرض البطاقات' : 'Grid View'"
                >
                    <LayoutGrid :size="16" />
                </button>
                <button
                    :class="['view-mode-btn', { active: viewMode === 'table' }]"
                    @click="viewMode = 'table'"
                    :title="locale === 'ar' ? 'عرض الجدول' : 'Table View'"
                >
                    <ListFilter :size="16" />
                </button>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════ -->
        <!-- VIEW 1: CARDS / GRID VIEW -->
        <!-- ═══════════════════════════════════════════ -->
        <div v-if="viewMode === 'grid'" class="cards-container">
            <div v-if="filteredEmployees.length === 0" class="empty-state-box">
                <Users :size="48" class="text-surface-300 mb-2" />
                <p>{{ locale === 'ar' ? 'لم يتم العثور على موظفين مطابقين للبحث' : 'No employees matching your criteria' }}</p>
            </div>

            <div class="employee-cards-grid">
                <div
                    v-for="emp in filteredEmployees"
                    :key="emp.id"
                    class="employee-card"
                    :class="{ 'card-inactive': emp.isActive === false }"
                >
                    <!-- Card Header -->
                    <div class="card-top">
                        <div class="flex items-center gap-3">
                            <div class="card-avatar" :style="{ background: getAvatarGradient(emp.fullName) }">
                                {{ (emp.fullName || 'E').charAt(0) }}
                                <span :class="['avatar-status-dot', emp.isActive !== false ? 'dot-online' : 'dot-offline']"></span>
                            </div>
                            <div class="card-title-group">
                                <h3 class="card-name" @click="openEmployeeProfile(emp)">{{ emp.fullName }}</h3>
                                <span class="card-position">{{ emp.position || '—' }}</span>
                            </div>
                        </div>
                        <Tag
                            :value="emp.isActive !== false ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'متوقف' : 'Inactive')"
                            :severity="emp.isActive !== false ? 'success' : 'danger'"
                            class="text-xs font-semibold"
                        />
                    </div>

                    <!-- Card Body Info -->
                    <div class="card-body">
                        <!-- Salary Row -->
                        <div class="info-row highlight-row">
                            <span class="info-label">{{ locale === 'ar' ? 'الراتب الأساسي' : 'Base Salary' }}</span>
                            <div class="flex items-center gap-1.5 font-mono">
                                <span class="font-bold text-base text-emerald-600 dark:text-emerald-400">{{ formatCurrency(emp.monthlySalary) }}</span>
                                <span class="text-xs text-surface-400 font-sans">({{ getSalaryTypeLabel(emp.salaryType) }})</span>
                            </div>
                        </div>

                        <!-- Tenure / Hire Date -->
                        <div class="info-row">
                            <span class="info-label">{{ locale === 'ar' ? 'مدة الخدمة' : 'Tenure' }}</span>
                            <span class="info-val font-semibold">{{ calculateTenure(emp.hireDate) }}</span>
                        </div>

                        <!-- Linked User Account -->
                        <div class="info-row">
                            <span class="info-label">{{ locale === 'ar' ? 'حساب النظام' : 'User Account' }}</span>
                            <span v-if="emp.username" class="user-chip">
                                <UserCheck :size="12" />
                                {{ emp.username }}
                            </span>
                            <span v-else class="text-xs text-surface-400">{{ locale === 'ar' ? 'غير مرتبط' : 'Unlinked' }}</span>
                        </div>

                        <!-- Quick Contacts Bar -->
                        <div class="contact-actions-bar">
                            <a v-if="emp.phone" :href="`tel:${emp.phone}`" class="contact-btn" :title="locale === 'ar' ? 'اتصال هاتف' : 'Call'">
                                <Phone :size="14" />
                                <span>{{ emp.phone }}</span>
                            </a>
                            <a v-if="emp.phone" :href="`https://wa.me/${emp.phone.replace(/[^0-9]/g, '')}`" target="_blank" class="contact-btn contact-wa" :title="locale === 'ar' ? 'محادثة واتساب' : 'WhatsApp'">
                                <MessageSquare :size="14" />
                            </a>
                            <a v-if="emp.email" :href="`mailto:${emp.email}`" class="contact-btn" :title="emp.email">
                                <Mail :size="14" />
                            </a>
                        </div>
                    </div>

                    <!-- Card Actions Footer -->
                    <div class="card-footer">
                        <button class="footer-btn footer-btn-view" @click="openEmployeeProfile(emp)">
                            <Eye :size="14" />
                            {{ locale === 'ar' ? 'الملف الكامل' : 'Profile' }}
                        </button>
                        <button class="footer-btn footer-btn-pay" @click="openNewSalary(emp)">
                            <DollarSign :size="14" />
                            {{ locale === 'ar' ? 'صرف راتب' : 'Pay' }}
                        </button>
                        <button class="footer-btn footer-btn-edit" @click="openEditEmployee(emp)" :title="locale === 'ar' ? 'تعديل' : 'Edit'">
                            <Pencil :size="14" />
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════ -->
        <!-- VIEW 2: TABLE / LIST VIEW -->
        <!-- ═══════════════════════════════════════════ -->
        <div v-else class="content-card">
            <DataTable
                :value="filteredEmployees"
                :loading="payrollStore.isLoading"
                paginator
                :rows="12"
                :rowsPerPageOptions="[10, 15, 25, 50]"
                stripedRows
                removableSort
                class="main-table"
            >
                <Column field="id" header="#" sortable>
                    <template #body="{ data }">
                        <span class="font-mono text-surface-400 text-xs">#{{ data.id }}</span>
                    </template>
                </Column>

                <Column field="fullName" :header="locale === 'ar' ? 'اسم الموظف' : 'Employee Name'" sortable>
                    <template #body="{ data }">
                        <div class="flex items-center gap-2.5 cursor-pointer" @click="openEmployeeProfile(data)">
                            <div class="emp-table-avatar" :style="{ background: getAvatarGradient(data.fullName) }">
                                {{ (data.fullName || 'E').charAt(0) }}
                            </div>
                            <div class="flex flex-col">
                                <span class="font-bold text-surface-900 dark:text-surface-0 hover:text-blue-600 transition-colors whitespace-nowrap">{{ data.fullName }}</span>
                                <span class="text-xs text-surface-400 whitespace-nowrap">{{ data.position || '—' }}</span>
                            </div>
                        </div>
                    </template>
                </Column>

                <Column field="monthlySalary" :header="locale === 'ar' ? 'الراتب ونظامه' : 'Salary & Scheme'" sortable>
                    <template #body="{ data }">
                        <div class="flex items-center gap-2 font-mono whitespace-nowrap">
                            <span class="font-bold text-emerald-600 dark:text-emerald-400">{{ formatCurrency(data.monthlySalary) }}</span>
                            <Tag :value="getSalaryTypeLabel(data.salaryType)" severity="info" class="text-xs" />
                        </div>
                    </template>
                </Column>

                <Column field="hireDate" :header="locale === 'ar' ? 'الخدمة والتعيين' : 'Tenure'" sortable>
                    <template #body="{ data }">
                        <div class="flex flex-col text-xs whitespace-nowrap">
                            <span class="font-semibold text-surface-700 dark:text-surface-200">{{ calculateTenure(data.hireDate) }}</span>
                            <span class="text-surface-400 font-mono">{{ formatDate(data.hireDate) }}</span>
                        </div>
                    </template>
                </Column>

                <Column field="phone" :header="locale === 'ar' ? 'التواصل' : 'Contact'">
                    <template #body="{ data }">
                        <div class="flex items-center gap-2 whitespace-nowrap">
                            <span dir="ltr" class="text-xs font-mono text-surface-700 dark:text-surface-300">{{ data.phone || '—' }}</span>
                            <a v-if="data.phone" :href="`https://wa.me/${data.phone.replace(/[^0-9]/g, '')}`" target="_blank" class="text-emerald-500 hover:text-emerald-600" title="WhatsApp">
                                <MessageSquare :size="13" />
                            </a>
                        </div>
                    </template>
                </Column>

                <Column field="username" :header="locale === 'ar' ? 'حساب النظام' : 'Linked User'" sortable>
                    <template #body="{ data }">
                        <div v-if="data.username" class="user-chip whitespace-nowrap">
                            <UserCheck :size="12" />
                            <span>{{ data.username }}</span>
                        </div>
                        <span v-else class="text-xs text-surface-400 whitespace-nowrap">{{ locale === 'ar' ? 'غير مرتبط' : 'Unlinked' }}</span>
                    </template>
                </Column>

                <Column field="isActive" :header="locale === 'ar' ? 'الحالة' : 'Status'" sortable>
                    <template #body="{ data }">
                        <Tag
                            :value="data.isActive !== false ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'غير نشط' : 'Inactive')"
                            :severity="data.isActive !== false ? 'success' : 'danger'"
                            class="text-xs whitespace-nowrap"
                        />
                    </template>
                </Column>

                <Column :header="locale === 'ar' ? 'الإجراءات' : 'Actions'" style="text-align: center">
                    <template #body="{ data }">
                        <div class="flex gap-1.5 justify-center">
                            <button class="action-btn action-view-btn" @click="openEmployeeProfile(data)" :title="locale === 'ar' ? 'عرض الملف وسجل الرواتب' : 'View Profile'">
                                <Eye :size="14" />
                            </button>
                            <button class="action-btn action-pay-btn" @click="openNewSalary(data)" :title="locale === 'ar' ? 'صرف راتب' : 'Pay Salary'">
                                <DollarSign :size="14" />
                            </button>
                            <button class="action-btn action-edit-btn" @click="openEditEmployee(data)" :title="locale === 'ar' ? 'تعديل' : 'Edit'">
                                <Pencil :size="14" />
                            </button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══════════════════════════════════════════ -->
        <!-- MODAL: EMPLOYEE FULL PROFILE & LEDGER -->
        <!-- ═══════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showProfileDialog"
            modal
            :header="selectedEmployee ? selectedEmployee.fullName : ''"
            :style="{ width: '700px' }"
            :breakpoints="{ '768px': '95vw' }"
        >
            <div v-if="selectedEmployee" class="profile-modal-content">
                <!-- Profile Header Banner -->
                <div class="profile-banner">
                    <div class="flex items-center gap-4">
                        <div class="profile-avatar" :style="{ background: getAvatarGradient(selectedEmployee.fullName) }">
                            {{ (selectedEmployee.fullName || 'E').charAt(0) }}
                        </div>
                        <div class="flex flex-col">
                            <div class="flex items-center gap-2">
                                <h2 class="profile-header-name">{{ selectedEmployee.fullName }}</h2>
                                <Tag
                                    :value="selectedEmployee.isActive !== false ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'غير نشط' : 'Inactive')"
                                    :severity="selectedEmployee.isActive !== false ? 'success' : 'danger'"
                                    class="text-xs"
                                />
                            </div>
                            <span class="profile-header-role">{{ selectedEmployee.position || '—' }}</span>
                        </div>
                    </div>
                </div>

                <!-- Profile Tabs -->
                <div class="profile-tabs">
                    <button
                        :class="['profile-tab-btn', { active: profileActiveTab === 'overview' }]"
                        @click="profileActiveTab = 'overview'"
                    >
                        <Users :size="15" class="me-1.5" />
                        {{ locale === 'ar' ? 'البيانات الشخصية والتعاقد' : 'Personal & Contract' }}
                    </button>
                    <button
                        :class="['profile-tab-btn', { active: profileActiveTab === 'slips' }]"
                        @click="profileActiveTab = 'slips'"
                    >
                        <Layers :size="15" class="me-1.5" />
                        {{ locale === 'ar' ? 'سجل قسائم الرواتب' : 'Payslips Ledger' }}
                    </button>
                </div>

                <!-- Tab 1: Overview -->
                <div v-if="profileActiveTab === 'overview'" class="profile-tab-panel">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'كود الموظف' : 'Employee Code' }}</span>
                            <span class="field-box-val font-mono font-bold text-primary">{{ selectedEmployee.employeeCode || '—' }}</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'الرقم القومي / الإقامة' : 'National ID' }}</span>
                            <span class="field-box-val font-mono" dir="ltr">{{ selectedEmployee.nationalId || '—' }}</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'القسم الإداري' : 'Department' }}</span>
                            <span class="field-box-val">{{ selectedEmployee.department || '—' }}</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'المدير المباشر' : 'Manager' }}</span>
                            <span class="field-box-val">{{ selectedEmployee.managerName || '—' }}</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'الراتب الأساسي' : 'Base Salary' }}</span>
                            <span class="field-box-val font-mono text-emerald-600 font-bold">{{ formatCurrency(selectedEmployee.monthlySalary) }} ({{ getSalaryTypeLabel(selectedEmployee.salaryType) }})</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'طريقة الصرف' : 'Payment Method' }}</span>
                            <span class="field-box-val">{{ selectedEmployee.paymentMethod || 'Cash' }}</span>
                        </div>
                        <div class="profile-field-box" v-if="selectedEmployee.bankName || selectedEmployee.bankAccountNumber">
                            <span class="field-box-label">{{ locale === 'ar' ? 'الحساب البنكي' : 'Bank Account' }}</span>
                            <span class="field-box-val font-mono text-xs">{{ selectedEmployee.bankName || '' }} - {{ selectedEmployee.bankAccountNumber || '' }}</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'مدة الخدمة' : 'Service Tenure' }}</span>
                            <span class="field-box-val">{{ calculateTenure(selectedEmployee.hireDate) }} (منذ {{ formatDate(selectedEmployee.hireDate) }})</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'رقم الهاتف' : 'Phone' }}</span>
                            <span class="field-box-val" dir="ltr">{{ selectedEmployee.phone || '—' }}</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'البريد الإلكتروني' : 'Email' }}</span>
                            <span class="field-box-val font-mono">{{ selectedEmployee.email || '—' }}</span>
                        </div>
                        <div class="profile-field-box" v-if="selectedEmployee.emergencyContactName || selectedEmployee.emergencyPhone">
                            <span class="field-box-label">{{ locale === 'ar' ? 'جهة اتصال الطوارئ' : 'Emergency Contact' }}</span>
                            <span class="field-box-val">{{ selectedEmployee.emergencyContactName || '' }} ({{ selectedEmployee.emergencyPhone || '' }})</span>
                        </div>
                        <div class="profile-field-box">
                            <span class="field-box-label">{{ locale === 'ar' ? 'حساب النظام المرتبط' : 'Linked System User' }}</span>
                            <span class="field-box-val">{{ selectedEmployee.username ? `${selectedEmployee.username}` : (locale === 'ar' ? 'لا يوجد حساب مستخدم مرتبط' : 'No user account linked') }}</span>
                        </div>
                    </div>


                    <CustomValues entity="Employee" :values="selectedEmployee.customFields" />
                    <h4 class="font-bold text-sm mt-4 mb-2">{{ locale === 'ar' ? 'العهد المفتوحة' : 'Open custody advances' }}</h4>
                    <OpenAdvances :employeeId="selectedEmployee.id" />

                    <!-- Quick Financial Action Buttons -->
                    <div class="profile-actions-strip">
                        <Button :label="locale === 'ar' ? 'صرف راتب' : 'Pay Salary'" size="small" severity="success" @click="() => { showProfileDialog = false; openNewSalary(selectedEmployee); }">
                            <template #icon><DollarSign :size="15" class="me-1" /></template>
                        </Button>
                        <Button :label="locale === 'ar' ? 'تسجيل سُلفة' : 'Add Advance'" size="small" severity="warn" outlined @click="() => { showProfileDialog = false; openNewAdjustment('Advance', selectedEmployee); }">
                            <template #icon><Coins :size="15" class="me-1" /></template>
                        </Button>
                        <Button :label="locale === 'ar' ? 'مكافأة / بونص' : 'Add Bonus'" size="small" severity="info" outlined @click="() => { showProfileDialog = false; openNewAdjustment('Bonus', selectedEmployee); }">
                            <template #icon><Plus :size="15" class="me-1" /></template>
                        </Button>
                        <Button :label="locale === 'ar' ? 'تسجيل خصم' : 'Add Deduction'" size="small" severity="danger" outlined @click="() => { showProfileDialog = false; openNewAdjustment('Deduction', selectedEmployee); }">
                            <template #icon><Trash2 :size="15" class="me-1" /></template>
                        </Button>
                    </div>
                </div>

                <!-- Tab 2: Payslip Ledger -->
                <div v-else class="profile-tab-panel">
                    <div v-if="employeeSlipsLoading" class="py-6 text-center text-surface-400">
                        <RefreshCw :size="24" class="animate-spin mx-auto mb-2" />
                        <span>{{ locale === 'ar' ? 'جاري تحميل مسير الرواتب...' : 'Loading payslips...' }}</span>
                    </div>
                    <div v-else-if="payrollStore.employeeSlips.length === 0" class="py-8 text-center text-surface-400">
                        <FileText :size="36" class="mx-auto mb-2 opacity-50" />
                        <p>{{ locale === 'ar' ? 'لا توجد قسائم رواتب مسجلة لهذا الموظف حتى الآن' : 'No payslips found for this employee' }}</p>
                    </div>
                    <div v-else class="slips-table-wrap">
                        <table class="w-full text-xs text-start">
                            <thead>
                                <tr class="border-b border-surface-200 dark:border-surface-700 text-surface-500">
                                    <th class="py-2">{{ locale === 'ar' ? 'الشهر/السنة' : 'Period' }}</th>
                                    <th class="py-2">{{ locale === 'ar' ? 'الأساسي' : 'Base' }}</th>
                                    <th class="py-2">{{ locale === 'ar' ? 'الصافي' : 'Net' }}</th>
                                    <th class="py-2">{{ locale === 'ar' ? 'المدفوع' : 'Paid' }}</th>
                                    <th class="py-2">{{ locale === 'ar' ? 'المتبقي' : 'Remaining' }}</th>
                                    <th class="py-2">{{ locale === 'ar' ? 'الحالة' : 'Status' }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="slip in payrollStore.employeeSlips" :key="slip.id" class="border-b border-surface-100 dark:border-surface-800">
                                    <td class="py-2.5 font-bold">{{ slip.month }}/{{ slip.year }}</td>
                                    <td class="py-2.5 font-mono">{{ formatCurrency(slip.baseSalary) }}</td>
                                    <td class="py-2.5 font-bold font-mono text-blue-600">{{ formatCurrency(slip.netSalary) }}</td>
                                    <td class="py-2.5 font-mono text-emerald-600">{{ formatCurrency(slip.paidAmount) }}</td>
                                    <td class="py-2.5 font-mono text-red-500">{{ formatCurrency(slip.remainingAmount) }}</td>
                                    <td class="py-2.5">
                                        <Tag
                                            :value="slip.status === 'Paid' ? (locale === 'ar' ? 'مدفوع' : 'Paid') : (locale === 'ar' ? 'معلق' : 'Pending')"
                                            :severity="slip.status === 'Paid' ? 'success' : 'warn'"
                                            class="text-xs"
                                        />
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.close')" severity="secondary" outlined @click="showProfileDialog = false" />
                    <Button :label="locale === 'ar' ? 'تعديل البيانات' : 'Edit Profile'" @click="() => { showProfileDialog = false; openEditEmployee(selectedEmployee); }" />
                </div>
            </template>
        </Dialog>

        <!-- ═══════════════════════════════════════════ -->
        <!-- MODAL: ADD / EDIT EMPLOYEE -->
        <!-- ═══════════════════════════════════════════ -->
        <Dialog
            v-model:visible="showEmployeeDialog"
            :header="editingEmployee ? (locale === 'ar' ? 'تعديل ملف الموظف' : 'Edit Employee Profile') : (locale === 'ar' ? 'إضافة موظف جديد' : 'Add New Employee')"
            modal
            :style="{ width: '680px' }"
            :breakpoints="{ '640px': '95vw' }"
        >
            <!-- Sub Tabs for Clean Organization -->
            <div class="flex border-b border-surface-200 dark:border-surface-700 mb-4 gap-2 text-xs font-bold">
                <button
                    type="button"
                    :class="['pb-2 px-3 border-b-2 transition-colors', employeeTab === 'basic' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-800 dark:hover:text-surface-200']"
                    @click="employeeTab = 'basic'"
                >
                    {{ locale === 'ar' ? 'البيانات الأساسية' : 'Basic Info' }}
                </button>
                <button
                    type="button"
                    :class="['pb-2 px-3 border-b-2 transition-colors', employeeTab === 'contact' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-800 dark:hover:text-surface-200']"
                    @click="employeeTab = 'contact'"
                >
                    {{ locale === 'ar' ? 'الاتصال والعنوان' : 'Contact & Address' }}
                </button>
                <button
                    type="button"
                    :class="['pb-2 px-3 border-b-2 transition-colors', employeeTab === 'financial' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-800 dark:hover:text-surface-200']"
                    @click="employeeTab = 'financial'"
                >
                    {{ locale === 'ar' ? 'الراتب والبنك' : 'Payroll & Bank' }}
                </button>
                <button
                    type="button"
                    :class="['pb-2 px-3 border-b-2 transition-colors', employeeTab === 'organization' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-800 dark:hover:text-surface-200']"
                    @click="employeeTab = 'organization'"
                >
                    {{ locale === 'ar' ? 'الإدارة والربط' : 'Administration' }}
                </button>
            </div>

            <!-- Tab 1: Basic Info -->
            <div v-show="employeeTab === 'basic'" class="flex flex-col gap-3 py-1">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'اسم الموظف الرباعي *' : 'Full Name *' }}</label>
                        <InputText v-model="employeeForm.fullName" :placeholder="locale === 'ar' ? 'أحمد محمد علي' : 'John Doe'" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'كود الموظف / الرقم الوظيفي' : 'Employee Code' }}</label>
                        <InputText v-model="employeeForm.employeeCode" placeholder="EMP-001" fluid />
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'الرقم القومي / الإقامة' : 'National / Civil ID' }}</label>
                        <InputText v-model="employeeForm.nationalId" placeholder="29508151234567" dir="ltr" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'المسمى الوظيفي *' : 'Position *' }}</label>
                        <InputText v-model="employeeForm.position" :placeholder="locale === 'ar' ? 'منسق فعاليات / مدير مشروعات...' : 'Role'" fluid />
                    </div>
                </div>

                <!-- Position Quick Presets -->
                <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-xs text-surface-400">{{ locale === 'ar' ? 'اقتراحات سريعة:' : 'Quick Presets:' }}</span>
                    <button
                        v-for="p in positionPresets"
                        :key="p"
                        type="button"
                        class="preset-chip text-xs"
                        @click="employeeForm.position = p"
                    >
                        {{ p }}
                    </button>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'القسم الإداري' : 'Department' }}</label>
                        <InputText v-model="employeeForm.department" :placeholder="locale === 'ar' ? 'العمليات / المبيعات / المالية' : 'Department'" fluid />
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <div class="flex flex-col gap-1.5">
                            <label class="font-bold text-xs">{{ locale === 'ar' ? 'النوع' : 'Gender' }}</label>
                            <Select v-model="employeeForm.gender" :options="genderOptions" optionLabel="label" optionValue="value" fluid />
                        </div>
                        <div class="flex flex-col gap-1.5">
                            <label class="font-bold text-xs">{{ locale === 'ar' ? 'تاريخ الميلاد' : 'DOB' }}</label>
                            <InputText type="date" v-model="employeeForm.dateOfBirth" class="font-mono text-xs" fluid />
                        </div>
                    </div>
                </div>
            </div>

            <!-- Tab 2: Contact & Address -->
            <div v-show="employeeTab === 'contact'" class="flex flex-col gap-3 py-1">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'رقم الهاتف الأساسي' : 'Phone Number' }}</label>
                        <InputText v-model="employeeForm.phone" placeholder="01xxxxxxxxx" dir="ltr" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'البريد الإلكتروني' : 'Email' }}</label>
                        <InputText v-model="employeeForm.email" placeholder="employee@store.com" dir="ltr" fluid />
                    </div>
                </div>

                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'محل الإقامة / العنوان' : 'Residential Address' }}</label>
                    <InputText v-model="employeeForm.address" :placeholder="locale === 'ar' ? 'المدينة - الحي - الشارع' : 'Street address'" fluid />
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-surface-100 dark:border-surface-800">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'شخص للاتصال في الطوارئ' : 'Emergency Contact Name' }}</label>
                        <InputText v-model="employeeForm.emergencyContactName" :placeholder="locale === 'ar' ? 'الاسم وصفة القرابة' : 'Name & Relationship'" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'هاتف الطوارئ' : 'Emergency Phone' }}</label>
                        <InputText v-model="employeeForm.emergencyPhone" placeholder="01xxxxxxxxx" dir="ltr" fluid />
                    </div>
                </div>
            </div>

            <!-- Tab 3: Financial & Payroll -->
            <div v-show="employeeTab === 'financial'" class="flex flex-col gap-3 py-1">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'الراتب الأساسي (ج.م) *' : 'Base Salary (EGP) *' }}</label>
                        <InputNumber v-model="employeeForm.monthlySalary" mode="currency" currency="EGP" :locale="locale === 'ar' ? 'ar-EG' : 'en-US'" :min="0" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'نظام الراتب' : 'Salary Scheme' }}</label>
                        <Select v-model="employeeForm.salaryType" :options="salaryTypeOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'طريقة الصرف الافتراضية' : 'Payment Method' }}</label>
                        <Select v-model="employeeForm.paymentMethod" :options="employeePaymentMethodOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'تاريخ التعيين' : 'Hire Date' }}</label>
                        <InputText type="date" v-model="employeeForm.hireDate" class="font-mono text-xs" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'انتهاء فترة الاختبار (Probation)' : 'Probation End Date' }}</label>
                        <InputText type="date" v-model="employeeForm.probationEndDate" class="font-mono text-xs" fluid />
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-surface-100 dark:border-surface-800">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'اسم البنك' : 'Bank Name' }}</label>
                        <InputText v-model="employeeForm.bankName" :placeholder="locale === 'ar' ? 'البنك الأهلي / CIB' : 'Bank'" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'رقم الحساب البنكي' : 'Account Number' }}</label>
                        <InputText v-model="employeeForm.bankAccountNumber" placeholder="123456789" dir="ltr" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'رقم الآيبان IBAN' : 'IBAN' }}</label>
                        <InputText v-model="employeeForm.iban" placeholder="EG38000..." dir="ltr" fluid />
                    </div>
                </div>
            </div>

            <!-- Tab 4: Administration & Linking -->
            <div v-show="employeeTab === 'organization'" class="flex flex-col gap-3 py-1">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'المدير المباشر' : 'Direct Manager' }}</label>
                        <Select v-model="employeeForm.managerId" :options="managerOptions" optionLabel="label" optionValue="value" :placeholder="locale === 'ar' ? 'اختر المدير' : 'Select Manager'" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'حساب النظام المرتبط (User)' : 'Linked System User' }}</label>
                        <Select v-model="employeeForm.userId" :options="userOptions" optionLabel="label" optionValue="value" :placeholder="locale === 'ar' ? 'اختر الحساب' : 'Select user'" fluid />
                    </div>
                </div>

                <CustomInputs v-if="showEmployeeDialog" v-model="employeeForm.customFields" entity="Employee" />

                <div v-if="editingEmployee" class="flex items-center gap-3 pt-3 border-t border-surface-200 dark:border-surface-700">
                    <label class="font-bold flex-1 text-xs">{{ locale === 'ar' ? 'حالة الموظف (نشط / متوقف)' : 'Status (Active / Inactive)' }}</label>
                    <ToggleSwitch v-model="employeeForm.isActive" @update:modelValue="onIsActiveToggle" />
                </div>
            </div>

            <template #footer>
                <div class="flex justify-end gap-2 pt-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showEmployeeDialog = false" />
                    <Button :label="editingEmployee ? (locale === 'ar' ? 'حفظ التعديلات' : 'Save Changes') : (locale === 'ar' ? 'إضافة الموظف' : 'Add Employee')" @click="saveEmployee" :loading="payrollStore.isLoading" />
                </div>
            </template>
        </Dialog>


        <!-- Deactivate Confirm -->
        <Dialog v-model:visible="showDeactivateConfirm" :header="locale === 'ar' ? 'تأكيد إيقاف الموظف' : 'Confirm Deactivation'" modal :style="{ width: '420px' }">
            <p class="mb-4 text-sm text-surface-600 dark:text-surface-300">{{ locale === 'ar' ? 'هل أنت متأكد من إيقاف هذا الموظف؟ لن يتم إدراجه في مسير الرواتب القادم تلقائياً.' : 'Are you sure you want to deactivate this employee? They will be excluded from upcoming payroll generations.' }}</p>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="cancelDeactivate" />
                    <Button :label="locale === 'ar' ? 'تأكيد الإيقاف' : 'Confirm'" severity="danger" @click="confirmDeactivate" />
                </div>
            </template>
        </Dialog>

        <!-- Direct Salary Payment Dialog -->
        <Dialog
            v-model:visible="showSalaryDialog"
            :header="locale === 'ar' ? 'تسجيل صرف راتب' : 'Record Salary Payment'"
            modal
            :style="{ width: '500px' }"
            :breakpoints="{ '640px': '95vw' }"
        >
            <div class="flex flex-col gap-4 py-2">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'المبلغ (ج.م) *' : 'Amount (EGP) *' }}</label>
                        <InputNumber v-model="salaryForm.amount" mode="currency" currency="EGP" :locale="locale === 'ar' ? 'ar-EG' : 'en-US'" :min="0" fluid />
                    </div>
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'طريقة الدفع' : 'Payment Method' }}</label>
                        <Select v-model="salaryForm.paymentMethod" :options="paymentMethodOptions" optionLabel="label" optionValue="value" fluid />
                    </div>
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold text-sm">{{ locale === 'ar' ? 'ملاحظات' : 'Notes' }}</label>
                    <Textarea v-model="salaryForm.notes" rows="2" :placeholder="locale === 'ar' ? 'ملاحظات إضافية' : 'Notes'" fluid />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showSalaryDialog = false" />
                    <Button :label="locale === 'ar' ? 'تأكيد الصرف' : 'Confirm Payment'" severity="success" @click="submitSalary" :loading="payrollStore.isLoading" />
                </div>
            </template>
        </Dialog>

        <!-- Adjustment Dialog -->
        <Dialog
            v-model:visible="showAdjustmentDialog"
            :header="locale === 'ar' ? 'تسجيل سُلفة / خصم / مكافأة' : 'Add Adjustment'"
            modal
            :style="{ width: '500px' }"
            :breakpoints="{ '640px': '95vw' }"
        >
            <div class="flex flex-col gap-4 py-2">
                <div class="grid grid-cols-2 gap-4">
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'النوع *' : 'Type *' }}</label>
                        <Select
                            v-model="adjustmentForm.type"
                            :options="[
                                { label: locale === 'ar' ? 'سُلفة' : 'Advance', value: 'Advance' },
                                { label: locale === 'ar' ? 'مكافأة' : 'Bonus', value: 'Bonus' },
                                { label: locale === 'ar' ? 'خصم' : 'Deduction', value: 'Deduction' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                        />
                    </div>
                    <div class="flex flex-col gap-2">
                        <label class="font-bold text-sm">{{ locale === 'ar' ? 'المبلغ (ج.م) *' : 'Amount *' }}</label>
                        <InputNumber v-model="adjustmentForm.amount" mode="currency" currency="EGP" :locale="locale === 'ar' ? 'ar-EG' : 'en-US'" :min="0" fluid />
                    </div>
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold text-sm">{{ locale === 'ar' ? 'السبب' : 'Reason' }}</label>
                    <Textarea v-model="adjustmentForm.reason" rows="2" fluid />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showAdjustmentDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ' : 'Save'" severity="warn" @click="submitAdjustment" :loading="payrollStore.isLoading" />
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.hr-employees-page {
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
    width: 100%;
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
    background: rgba(59, 130, 246, 0.08);
    color: #3b82f6;
}
.dark .header-icon-wrap {
    background: rgba(59, 130, 246, 0.15);
    border-color: var(--p-surface-700);
}

.page-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}
.dark .page-title { color: var(--p-surface-0); }

.count-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0.125rem 0.5rem;
    border-radius: 9999px;
    background: rgba(59, 130, 246, 0.1);
    color: #3b82f6;
    font-weight: 700;
    font-size: 0.75rem;
}

.page-subtitle {
    font-size: 0.85rem;
    color: var(--p-surface-500);
    margin: 0.125rem 0 0;
}

/* ── KPI Banner ── */
.kpi-banner {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.75rem;
}

.kpi-box {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem 1.25rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    transition: all 0.2s;
}
.dark .kpi-box {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.kpi-box-icon {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.kpi-blue { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
.kpi-green { background: rgba(16, 185, 129, 0.1); color: #10b981; }
.kpi-emerald { background: rgba(5, 150, 105, 0.1); color: #059669; }
.kpi-indigo { background: rgba(99, 102, 241, 0.1); color: #6366f1; }

.kpi-box-label {
    display: block;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.02em;
}

.kpi-box-val {
    font-size: 1.25rem;
    font-weight: 800;
    color: var(--p-surface-900);
}
.dark .kpi-box-val { color: var(--p-surface-50); }

/* ── Controls Panel ── */
.control-panel {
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
.dark .control-panel {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.filter-pills {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--p-surface-100);
    padding: 0.25rem;
    border-radius: 0.625rem;
}
.dark .filter-pills {
    background: var(--p-surface-800);
}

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

.dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
}
.dot-green { background: #10b981; }
.dot-red { background: #ef4444; }

.view-mode-toggle {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    background: var(--p-surface-100);
    padding: 0.25rem;
    border-radius: 0.625rem;
}
.dark .view-mode-toggle { background: var(--p-surface-800); }

.view-mode-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
    border: none;
    background: transparent;
    color: var(--p-surface-500);
    cursor: pointer;
    transition: all 0.15s;
}
.view-mode-btn.active {
    background: var(--p-surface-0);
    color: #3b82f6;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
.dark .view-mode-btn.active {
    background: var(--p-surface-700);
    color: #60a5fa;
}

/* ── Cards Grid ── */
.employee-cards-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 1rem;
}

.employee-card {
    display: flex;
    flex-direction: column;
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    overflow: hidden;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.dark .employee-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}
.employee-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(0, 0, 0, 0.06);
    border-color: var(--p-surface-300);
}
.dark .employee-card:hover {
    box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3);
    border-color: var(--p-surface-700);
}

.card-inactive {
    opacity: 0.75;
    border-style: dashed;
}

.card-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 1.25rem 1.25rem 0.75rem;
    gap: 0.75rem;
}

.card-avatar {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.875rem;
    color: #fff;
    font-weight: 800;
    font-size: 1.125rem;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    flex-shrink: 0;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
}

.avatar-status-dot {
    position: absolute;
    bottom: -2px;
    right: -2px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    border: 2px solid var(--p-surface-0);
}
.dark .avatar-status-dot { border-color: var(--p-surface-900); }
.dot-online { background: #10b981; }
.dot-offline { background: #94a3b8; }

.card-title-group {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.card-name {
    font-size: 0.95rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
    cursor: pointer;
    transition: color 0.15s;
}
.dark .card-name { color: var(--p-surface-50); }
.card-name:hover { color: #3b82f6; }

.card-position {
    font-size: 0.75rem;
    color: var(--p-surface-500);
}

.card-body {
    padding: 0.75rem 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    flex: 1;
}

.info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.8rem;
}

.highlight-row {
    background: var(--p-surface-50);
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    border: 1px solid var(--p-surface-150, var(--p-surface-200));
}
.dark .highlight-row {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
}

.info-label {
    color: var(--p-surface-500);
    font-size: 0.75rem;
}

.info-val {
    color: var(--p-surface-800);
}
.dark .info-val { color: var(--p-surface-100); }

.user-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.15rem 0.5rem;
    border-radius: 0.375rem;
    background: rgba(59, 130, 246, 0.08);
    color: #3b82f6;
    font-size: 0.7rem;
    font-weight: 600;
}

.contact-actions-bar {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin-top: 0.25rem;
}

.contact-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.6rem;
    border-radius: 0.5rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
    color: var(--p-surface-600);
    font-size: 0.7rem;
    text-decoration: none;
    transition: all 0.15s;
}
.dark .contact-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}
.contact-btn:hover {
    border-color: #3b82f6;
    color: #3b82f6;
    background: rgba(59, 130, 246, 0.05);
}

.contact-wa:hover {
    border-color: #10b981;
    color: #10b981;
    background: rgba(16, 185, 129, 0.05);
}

.card-footer {
    display: flex;
    align-items: center;
    border-top: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
}
.dark .card-footer {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

.footer-btn {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    padding: 0.625rem;
    border: none;
    background: transparent;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-surface-600);
    cursor: pointer;
    transition: all 0.15s;
}
.dark .footer-btn { color: var(--p-surface-400); }
.footer-btn:hover {
    background: var(--p-surface-100);
    color: var(--p-surface-900);
}
.dark .footer-btn:hover {
    background: var(--p-surface-800);
    color: var(--p-surface-100);
}

.footer-btn-view:hover { color: #3b82f6; }
.footer-btn-pay:hover { color: #10b981; }
.footer-btn-edit:hover { color: #f59e0b; }

/* ── Table Elements ── */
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

.emp-table-avatar {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.625rem;
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.875rem;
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
    color: var(--p-surface-650);
}
.dark .action-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}

.action-view-btn:hover { background: rgba(59, 130, 246, 0.1); border-color: #3b82f6; color: #3b82f6; }
.action-pay-btn:hover { background: rgba(16, 185, 129, 0.1); border-color: #10b981; color: #10b981; }
.action-edit-btn:hover { background: rgba(245, 158, 11, 0.1); border-color: #f59e0b; color: #f59e0b; }

/* ── Profile Modal ── */
.profile-banner {
    padding: 1.25rem;
    border-radius: 0.875rem;
    background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
    color: #fff;
    margin-bottom: 1rem;
}

.profile-avatar {
    width: 3.5rem;
    height: 3.5rem;
    border-radius: 1rem;
    color: #fff;
    font-weight: 800;
    font-size: 1.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.profile-header-name {
    font-size: 1.15rem;
    font-weight: 800;
    color: #fff;
    margin: 0;
}

.profile-header-role {
    font-size: 0.8rem;
    color: rgba(255, 255, 255, 0.7);
}

.profile-tabs {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    border-bottom: 1px solid var(--p-surface-200);
    margin-bottom: 1rem;
}
.dark .profile-tabs { border-color: var(--p-surface-700); }

.profile-tab-btn {
    display: inline-flex;
    align-items: center;
    padding: 0.625rem 1rem;
    border: none;
    background: transparent;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--p-surface-500);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    margin-bottom: -1px;
    transition: all 0.15s;
}
.profile-tab-btn.active {
    color: #3b82f6;
    border-bottom-color: #3b82f6;
}

.profile-field-box {
    padding: 0.75rem 1rem;
    border-radius: 0.625rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}
.dark .profile-field-box {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
}

.field-box-label {
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--p-surface-500);
    text-transform: uppercase;
}

.field-box-val {
    font-size: 0.875rem;
    color: var(--p-surface-900);
}
.dark .field-box-val { color: var(--p-surface-50); }

.profile-actions-strip {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-top: 1.25rem;
    padding-top: 1rem;
    border-top: 1px solid var(--p-surface-200);
    flex-wrap: wrap;
}
.dark .profile-actions-strip { border-color: var(--p-surface-700); }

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
.dark .preset-chip {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}
.preset-chip:hover {
    border-color: #3b82f6;
    color: #3b82f6;
}

.empty-state-box {
    text-align: center;
    padding: 3rem 1rem;
    color: var(--p-surface-400);
}

@media (max-width: 768px) {
    .hr-employees-page { padding: 1rem; }
    .employee-cards-grid { grid-template-columns: 1fr; }
}
</style>
