<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAttendanceStore } from "@/modules/hr/stores/attendanceStore";
import { usePayrollStore } from "@/modules/finance/stores/payrollStore";
import { useBaseStore } from "@/stores/base/baseStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    Clock, Calendar, Users, Plus, Search, RefreshCw, CheckCircle2,
    AlertTriangle, XCircle, ArrowRight, ArrowLeft, Download, Filter,
    Layers, Play, Square, Settings, ShieldCheck, Sun, Moon, CalendarDays,
    FileText, UserCheck, Timer, AlertCircle
} from "lucide-vue-next";

const { t, locale } = useI18n();
const attendanceStore = useAttendanceStore();
const payrollStore = usePayrollStore();
const baseStore = useBaseStore();
const toastStore = useToastStore();

const activeTab = ref("attendance"); // "attendance", "shifts", "monthly"

// ── Date and Branch State ──
const selectedDate = ref(new Date().toISOString().split("T")[0]);
const selectedBranch = ref(null);
const statusFilter = ref("all");
const searchQuery = ref("");

// ── Work Shift Dialog State ──
const showShiftDialog = ref(false);
const editingShift = ref(null);
const shiftForm = ref({
    name: "",
    startTime: "08:00:00",
    endTime: "16:00:00",
    gracePeriodMinutes: 15,
    earlyLeaveGraceMinutes: 10,
    totalHours: 8.0,
    branchId: null,
    isActive: true
});

// ── Manual Attendance Dialog State ──
const showManualDialog = ref(false);
const manualForm = ref({
    employeeId: null,
    workShiftId: null,
    date: new Date().toISOString().split("T")[0],
    checkInTime: null,
    checkOutTime: null,
    status: "Present",
    notes: ""
});

// ── Quick Clock In / Out Bar ──
const quickClockEmployeeId = ref(null);
const quickClockMethod = ref("Manual");

// ── Monthly Summary Calculation State ──
const monthlySelectedEmployeeId = ref(null);
const monthlyMonth = ref(new Date().getMonth() + 1);
const monthlyYear = ref(new Date().getFullYear());

// ── Options ──
const branchOptions = computed(() => {
    const list = [{ label: locale.value === "ar" ? "كل الفروع" : "All Branches", value: null }];
    (baseStore.branches || []).forEach(b => {
        list.push({ label: b.name, value: b.id });
    });
    return list;
});

const employeeOptions = computed(() => {
    return (payrollStore.employees || [])
        .filter(e => e.isActive !== false)
        .map(e => ({
            label: `${e.fullName} (${e.position || '—'})`,
            value: e.id,
            defaultWorkShiftId: e.defaultWorkShiftId
        }));
});

const shiftOptions = computed(() => {
    const list = [{ label: locale.value === "ar" ? "الوردية الافتراضية للموظف" : "Employee Default Shift", value: null }];
    (attendanceStore.workShifts || []).forEach(s => {
        list.push({ label: `${s.name} (${s.startTime?.substring(0, 5)} - ${s.endTime?.substring(0, 5)})`, value: s.id });
    });
    return list;
});

const statusOptions = computed(() => [
    { label: locale.value === "ar" ? "الكل" : "All", value: "all" },
    { label: locale.value === "ar" ? "حاضر" : "Present", value: "Present" },
    { label: locale.value === "ar" ? "متأخر" : "Late", value: "Late" },
    { label: locale.value === "ar" ? "غائب" : "Absent", value: "Absent" },
    { label: locale.value === "ar" ? "إجازة / عذر" : "On Leave", value: "OnLeave" }
]);

// ── Filtered Records ──
const filteredRecords = computed(() => {
    let list = attendanceStore.attendanceRecords || [];
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        list = list.filter(r =>
            (r.employeeName && r.employeeName.toLowerCase().includes(q)) ||
            (r.employeeCode && r.employeeCode.toLowerCase().includes(q)) ||
            (r.department && r.department.toLowerCase().includes(q))
        );
    }
    return list;
});

// ── Data Loaders ──
const loadAttendanceData = async () => {
    await Promise.all([
        attendanceStore.fetchDailySummary(selectedDate.value, selectedBranch.value),
        attendanceStore.fetchAttendanceHistory({
            startDate: selectedDate.value,
            endDate: selectedDate.value,
            branchId: selectedBranch.value,
            status: statusFilter.value !== "all" ? statusFilter.value : null
        })
    ]);
};

const loadShifts = async () => {
    await attendanceStore.fetchWorkShifts(selectedBranch.value);
};

const loadMonthlySummary = async () => {
    if (!monthlySelectedEmployeeId.value) return;
    await attendanceStore.fetchMonthlySummary(
        monthlySelectedEmployeeId.value,
        monthlyMonth.value,
        monthlyYear.value
    );
};

onMounted(async () => {
    if (!payrollStore.employees.length) {
        payrollStore.fetchEmployees();
    }
    await Promise.all([
        loadAttendanceData(),
        loadShifts()
    ]);
});

watch([selectedDate, selectedBranch, statusFilter], () => {
    loadAttendanceData();
});

// ── Actions ──

const handleQuickCheckIn = async () => {
    if (!quickClockEmployeeId.value) {
        toastStore.addWarningToast("يرجى اختيار الموظف أولاً");
        return;
    }
    try {
        await attendanceStore.checkIn({
            employeeId: quickClockEmployeeId.value,
            method: quickClockMethod.value,
            checkInTime: new Date().toISOString()
        });
        quickClockEmployeeId.value = null;
        await loadAttendanceData();
    } catch { }
};

const handleQuickCheckOut = async () => {
    if (!quickClockEmployeeId.value) {
        toastStore.addWarningToast("يرجى اختيار الموظف أولاً");
        return;
    }
    try {
        await attendanceStore.checkOut({
            employeeId: quickClockEmployeeId.value,
            checkOutTime: new Date().toISOString()
        });
        quickClockEmployeeId.value = null;
        await loadAttendanceData();
    } catch { }
};

const handleProcessAutoAbsence = async () => {
    try {
        await attendanceStore.processAutoAbsence(selectedDate.value);
        await loadAttendanceData();
    } catch { }
};

// ── Shift Form Actions ──
const openNewShift = () => {
    editingShift.value = null;
    shiftForm.value = {
        name: "",
        startTime: "08:00:00",
        endTime: "16:00:00",
        gracePeriodMinutes: 15,
        earlyLeaveGraceMinutes: 10,
        totalHours: 8.0,
        branchId: null,
        isActive: true
    };
    showShiftDialog.value = true;
};

const openEditShift = (shift) => {
    editingShift.value = shift;
    shiftForm.value = {
        name: shift.name,
        startTime: shift.startTime,
        endTime: shift.endTime,
        gracePeriodMinutes: shift.gracePeriodMinutes,
        earlyLeaveGraceMinutes: shift.earlyLeaveGraceMinutes,
        totalHours: shift.totalHours,
        branchId: shift.branchId,
        isActive: shift.isActive
    };
    showShiftDialog.value = true;
};

const saveShift = async () => {
    if (!shiftForm.value.name.trim()) {
        toastStore.addWarningToast("يرجى إدخال اسم الوردية");
        return;
    }
    try {
        if (editingShift.value) {
            await attendanceStore.updateWorkShift(editingShift.value.id, shiftForm.value);
        } else {
            await attendanceStore.createWorkShift(shiftForm.value);
        }
        showShiftDialog.value = false;
    } catch { }
};

const deleteShift = async (id) => {
    if (confirm(locale.value === "ar" ? "هل أنت متأكد من حذف أو إيقاف هذه الوردية؟" : "Are you sure you want to delete this shift?")) {
        await attendanceStore.deleteWorkShift(id);
    }
};

// ── Manual Attendance Actions ──
const openManualAttendance = (record = null) => {
    if (record) {
        manualForm.value = {
            employeeId: record.employeeId,
            workShiftId: record.workShiftId,
            date: record.date ? record.date.split("T")[0] : selectedDate.value,
            checkInTime: record.checkInTime ? new Date(record.checkInTime).toISOString().slice(11, 16) : null,
            checkOutTime: record.checkOutTime ? new Date(record.checkOutTime).toISOString().slice(11, 16) : null,
            status: record.status || "Present",
            notes: record.notes || ""
        };
    } else {
        manualForm.value = {
            employeeId: null,
            workShiftId: null,
            date: selectedDate.value,
            checkInTime: "08:00",
            checkOutTime: "16:00",
            status: "Present",
            notes: ""
        };
    }
    showManualDialog.value = true;
};

const saveManualAttendance = async () => {
    if (!manualForm.value.employeeId) {
        toastStore.addWarningToast("يرجى اختيار الموظف");
        return;
    }
    try {
        let fullCheckIn = null;
        if (manualForm.value.checkInTime) {
            fullCheckIn = `${manualForm.value.date}T${manualForm.value.checkInTime}:00`;
        }
        let fullCheckOut = null;
        if (manualForm.value.checkOutTime) {
            fullCheckOut = `${manualForm.value.date}T${manualForm.value.checkOutTime}:00`;
        }

        await attendanceStore.recordManualAttendance({
            employeeId: Number(manualForm.value.employeeId),
            workShiftId: manualForm.value.workShiftId ? Number(manualForm.value.workShiftId) : null,
            date: `${manualForm.value.date}T00:00:00`,
            checkInTime: fullCheckIn,
            checkOutTime: fullCheckOut,
            status: manualForm.value.status,
            method: "Manual",
            notes: manualForm.value.notes
        });
        showManualDialog.value = false;
        await loadAttendanceData();
    } catch { }
};

// ── Helpers ──
const formatTime = (timeStr) => {
    if (!timeStr) return "—";
    try {
        return new Date(timeStr).toLocaleTimeString(locale.value === "ar" ? "ar-EG" : "en-US", {
            hour: "2-digit", minute: "2-digit", hour12: true
        });
    } catch {
        return timeStr;
    }
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency", currency: "EGP", minimumFractionDigits: 2
    }).format(val || 0);
};

const getStatusBadgeSeverity = (status) => {
    switch (status) {
        case "Present": return "success";
        case "Late": return "warn";
        case "Absent": return "danger";
        case "OnLeave":
        case "Excused": return "info";
        default: return "secondary";
    }
};

const getStatusBadgeLabel = (status) => {
    switch (status) {
        case "Present": return locale.value === "ar" ? "حاضر" : "Present";
        case "Late": return locale.value === "ar" ? "متأخر" : "Late";
        case "Absent": return locale.value === "ar" ? "غائب" : "Absent";
        case "OnLeave": return locale.value === "ar" ? "إجازة" : "On Leave";
        case "Excused": return locale.value === "ar" ? "عذر رسمي" : "Excused";
        default: return status;
    }
};
</script>

<template>
    <div class="attendance-view p-4 max-w-7xl mx-auto flex flex-col gap-5">
        <!-- Top Breadcrumb & Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
                <div class="flex items-center gap-2 text-xs text-surface-400 mb-1">
                    <span>{{ locale === 'ar' ? 'الموارد البشرية' : 'HR' }}</span>
                    <span>/</span>
                    <span class="text-primary font-bold">{{ locale === 'ar' ? 'الحضور والانصراف والمناوبات' : 'Time & Attendance' }}</span>
                </div>
                <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-50 flex items-center gap-2.5">
                    <Clock class="text-primary" :size="26" />
                    {{ locale === 'ar' ? 'سجل الحضور والانصراف ومناوبات العمل' : 'Time, Attendance & Work Shifts' }}
                </h1>
            </div>

            <!-- Quick Auto-Absence & Shift Buttons -->
            <div class="flex items-center gap-2 flex-wrap">
                <Button
                    :label="locale === 'ar' ? 'تسجيل يدوي' : 'Manual Record'"
                    severity="secondary"
                    outlined
                    size="small"
                    @click="openManualAttendance()"
                >
                    <template #icon><Plus :size="16" class="me-1" /></template>
                </Button>
                <Button
                    :label="locale === 'ar' ? 'فحص الغياب التلقائي' : 'Auto Absence'"
                    severity="warn"
                    outlined
                    size="small"
                    @click="handleProcessAutoAbsence"
                    :loading="attendanceStore.isLoading"
                >
                    <template #icon><UserCheck :size="16" class="me-1" /></template>
                </Button>
                <Button
                    :label="locale === 'ar' ? 'إضافة وردية' : 'Add Shift'"
                    severity="primary"
                    size="small"
                    @click="openNewShift"
                >
                    <template #icon><Plus :size="16" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- Quick Clock-In / Clock-Out Widget -->
        <div class="bg-gradient-to-r from-primary-900/10 via-primary-500/5 to-surface-100 dark:to-surface-800 p-4 rounded-xl border border-primary-500/20 flex flex-col md:flex-row items-center justify-between gap-4">
            <div class="flex items-center gap-3 w-full md:w-auto">
                <div class="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                    <Timer :size="22" />
                </div>
                <div>
                    <span class="text-xs font-bold text-surface-500 block">{{ locale === 'ar' ? 'تسجيل حضور / انصراف فوري' : 'Quick Clock Widget' }}</span>
                    <span class="text-sm font-semibold text-surface-800 dark:text-surface-200">{{ new Date().toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: true }) }}</span>
                </div>
            </div>

            <div class="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto flex-1 max-w-xl">
                <Select
                    v-model="quickClockEmployeeId"
                    :options="employeeOptions"
                    optionLabel="label"
                    optionValue="value"
                    :placeholder="locale === 'ar' ? 'اختر الموظف لتسجيل البصمة / الحضور...' : 'Select Employee...'"
                    class="w-full text-xs"
                    filter
                />
                <div class="flex items-center gap-2 w-full md:w-auto">
                    <Button
                        :label="locale === 'ar' ? 'تسجيل حضور' : 'Check In'"
                        severity="success"
                        size="small"
                        class="flex-1 md:flex-initial whitespace-nowrap"
                        @click="handleQuickCheckIn"
                        :loading="attendanceStore.isLoading"
                    >
                        <template #icon><Play :size="14" class="me-1" /></template>
                    </Button>
                    <Button
                        :label="locale === 'ar' ? 'تسجيل انصراف' : 'Check Out'"
                        severity="danger"
                        size="small"
                        class="flex-1 md:flex-initial whitespace-nowrap"
                        @click="handleQuickCheckOut"
                        :loading="attendanceStore.isLoading"
                    >
                        <template #icon><Square :size="14" class="me-1" /></template>
                    </Button>
                </div>
            </div>
        </div>

        <!-- Daily KPI Summary Cards -->
        <div v-if="attendanceStore.dailySummary" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
            <div class="kpi-box border-s-4 border-s-blue-500">
                <span class="kpi-label">{{ locale === 'ar' ? 'إجمالي الموظفين' : 'Total Employees' }}</span>
                <span class="kpi-val text-blue-600 font-mono">{{ attendanceStore.dailySummary.totalEmployees }}</span>
            </div>
            <div class="kpi-box border-s-4 border-s-emerald-500">
                <span class="kpi-label">{{ locale === 'ar' ? 'حضور اليوم' : 'Present' }}</span>
                <span class="kpi-val text-emerald-600 font-mono">{{ attendanceStore.dailySummary.presentCount }}</span>
            </div>
            <div class="kpi-box border-s-4 border-s-amber-500">
                <span class="kpi-label">{{ locale === 'ar' ? 'تأخيرات' : 'Late' }}</span>
                <span class="kpi-val text-amber-600 font-mono">{{ attendanceStore.dailySummary.lateCount }}</span>
            </div>
            <div class="kpi-box border-s-4 border-s-red-500">
                <span class="kpi-label">{{ locale === 'ar' ? 'غياب اليوم' : 'Absent' }}</span>
                <span class="kpi-val text-red-600 font-mono">{{ attendanceStore.dailySummary.absentCount }}</span>
            </div>
            <div class="kpi-box border-s-4 border-s-orange-500">
                <span class="kpi-label">{{ locale === 'ar' ? 'دقائق التأخير' : 'Late Minutes' }}</span>
                <span class="kpi-val text-orange-600 font-mono">{{ attendanceStore.dailySummary.totalLateMinutes }} د</span>
            </div>
            <div class="kpi-box border-s-4 border-s-purple-500">
                <span class="kpi-label">{{ locale === 'ar' ? 'دقائق الإضافي' : 'Overtime Mins' }}</span>
                <span class="kpi-val text-purple-600 font-mono">{{ attendanceStore.dailySummary.totalOvertimeMinutes }} د</span>
            </div>
        </div>

        <!-- Main Navigation Tabs -->
        <div class="flex border-b border-surface-200 dark:border-surface-700 gap-4 text-sm font-bold">
            <button
                type="button"
                :class="['pb-2.5 px-2 border-b-2 flex items-center gap-2 transition-colors', activeTab === 'attendance' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-900 dark:hover:text-surface-100']"
                @click="activeTab = 'attendance'"
            >
                <Clock :size="16" />
                {{ locale === 'ar' ? 'سجل الحضور اليومي' : 'Daily Attendance' }}
            </button>
            <button
                type="button"
                :class="['pb-2.5 px-2 border-b-2 flex items-center gap-2 transition-colors', activeTab === 'shifts' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-900 dark:hover:text-surface-100']"
                @click="activeTab = 'shifts'"
            >
                <Layers :size="16" />
                {{ locale === 'ar' ? 'مناوبات العمل (Shifts)' : 'Work Shifts' }}
            </button>
            <button
                type="button"
                :class="['pb-2.5 px-2 border-b-2 flex items-center gap-2 transition-colors', activeTab === 'monthly' ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-900 dark:hover:text-surface-100']"
                @click="activeTab = 'monthly'"
            >
                <FileText :size="16" />
                {{ locale === 'ar' ? 'الاحتساب الشهري والخصومات' : 'Monthly Payroll Sync' }}
            </button>
        </div>

        <!-- TAB 1: Daily Attendance Table -->
        <div v-if="activeTab === 'attendance'" class="flex flex-col gap-4">
            <!-- Filter Bar -->
            <div class="bg-surface-0 dark:bg-surface-900 p-3 rounded-xl border border-surface-200 dark:border-surface-700 flex flex-col md:flex-row items-center justify-between gap-3 flex-wrap">
                <div class="flex items-center gap-2 flex-wrap flex-1 w-full md:w-auto">
                    <div class="flex items-center gap-1.5">
                        <label class="text-xs font-bold text-surface-500">{{ locale === 'ar' ? 'التاريخ:' : 'Date:' }}</label>
                        <InputText type="date" v-model="selectedDate" class="text-xs font-mono w-36" />
                    </div>
                    <div class="flex items-center gap-1.5">
                        <label class="text-xs font-bold text-surface-500">{{ locale === 'ar' ? 'الفرع:' : 'Branch:' }}</label>
                        <Select v-model="selectedBranch" :options="branchOptions" optionLabel="label" optionValue="value" class="text-xs w-36" />
                    </div>
                    <div class="flex items-center gap-1.5">
                        <label class="text-xs font-bold text-surface-500">{{ locale === 'ar' ? 'الحالة:' : 'Status:' }}</label>
                        <Select v-model="statusFilter" :options="statusOptions" optionLabel="label" optionValue="value" class="text-xs w-32" />
                    </div>
                    <Button :label="locale === 'ar' ? 'تحديث' : 'Refresh'" severity="secondary" outlined size="small" @click="loadAttendanceData">
                        <template #icon><RefreshCw :size="14" class="me-1" /></template>
                    </Button>
                </div>

                <div class="relative w-full md:w-64">
                    <Search :size="14" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <InputText v-model="searchQuery" :placeholder="locale === 'ar' ? 'بحث بالاسم أو الكود...' : 'Search employee...'" class="ps-8 w-full text-xs" />
                </div>
            </div>

            <!-- Attendance DataTable -->
            <DataTable
                :value="filteredRecords"
                :loading="attendanceStore.isLoading"
                paginator
                :rows="15"
                stripedRows
                removableSort
                class="attendance-table text-xs rounded-xl border border-surface-200 dark:border-surface-700 overflow-hidden"
                :emptyMessage="locale === 'ar' ? 'لا توجد سجلات حضور مسجلة لهذا اليوم' : 'No attendance records found for this date'"
            >
                <Column field="employeeName" :header="locale === 'ar' ? 'الموظف' : 'Employee'" sortable style="min-width: 170px">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="font-bold text-surface-900 dark:text-surface-0">{{ data.employeeName }}</span>
                            <span class="text-[11px] text-surface-400 font-mono">{{ data.employeeCode ? `#${data.employeeCode}` : '' }} {{ data.department ? `• ${data.department}` : '' }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="workShiftName" :header="locale === 'ar' ? 'الوردية' : 'Shift'" sortable style="min-width: 120px">
                    <template #body="{ data }">
                        <span class="text-surface-700 dark:text-surface-200">{{ data.workShiftName || (locale === 'ar' ? 'افتراضي' : 'Default') }}</span>
                    </template>
                </Column>
                <Column field="checkInTime" :header="locale === 'ar' ? 'وقت الحضور' : 'Check-In'" sortable style="min-width: 110px">
                    <template #body="{ data }">
                        <span class="font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{{ formatTime(data.checkInTime) }}</span>
                    </template>
                </Column>
                <Column field="checkOutTime" :header="locale === 'ar' ? 'وقت الانصراف' : 'Check-Out'" sortable style="min-width: 110px">
                    <template #body="{ data }">
                        <span class="font-mono text-blue-600 dark:text-blue-400 font-semibold">{{ formatTime(data.checkOutTime) }}</span>
                    </template>
                </Column>
                <Column field="lateMinutes" :header="locale === 'ar' ? 'التأخير' : 'Late'" sortable style="min-width: 90px">
                    <template #body="{ data }">
                        <span :class="['font-mono font-bold', data.lateMinutes > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-surface-400']">
                            {{ data.lateMinutes > 0 ? `${data.lateMinutes} د` : '—' }}
                        </span>
                    </template>
                </Column>
                <Column field="overtimeMinutes" :header="locale === 'ar' ? 'الإضافي' : 'Overtime'" sortable style="min-width: 90px">
                    <template #body="{ data }">
                        <span :class="['font-mono font-bold', data.overtimeMinutes > 0 ? 'text-purple-600 dark:text-purple-400' : 'text-surface-400']">
                            {{ data.overtimeMinutes > 0 ? `+${data.overtimeMinutes} د` : '—' }}
                        </span>
                    </template>
                </Column>
                <Column field="status" :header="locale === 'ar' ? 'الحالة' : 'Status'" sortable style="min-width: 110px">
                    <template #body="{ data }">
                        <Tag
                            :value="getStatusBadgeLabel(data.status)"
                            :severity="getStatusBadgeSeverity(data.status)"
                            class="text-xs"
                        />
                    </template>
                </Column>
                <Column field="method" :header="locale === 'ar' ? 'طريقة التسجيل' : 'Method'" style="min-width: 100px">
                    <template #body="{ data }">
                        <span class="text-xs text-surface-500">{{ data.method || 'Manual' }}</span>
                    </template>
                </Column>
                <Column :header="locale === 'ar' ? 'إجراء' : 'Action'" style="min-width: 90px; text-align: center">
                    <template #body="{ data }">
                        <Button icon="pi pi-pencil" size="small" text rounded severity="secondary" @click="openManualAttendance(data)" :title="locale === 'ar' ? 'تعديل السجل' : 'Edit Record'" />
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- TAB 2: Work Shifts -->
        <div v-else-if="activeTab === 'shifts'" class="flex flex-col gap-4">
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div v-for="shift in attendanceStore.workShifts" :key="shift.id" class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700 flex flex-col justify-between gap-3 hover:border-primary/50 transition-colors shadow-sm">
                    <div>
                        <div class="flex items-center justify-between mb-2">
                            <h3 class="font-bold text-base text-surface-900 dark:text-surface-50">{{ shift.name }}</h3>
                            <Tag :value="shift.isActive ? (locale === 'ar' ? 'نشطة' : 'Active') : (locale === 'ar' ? 'متوقفة' : 'Inactive')" :severity="shift.isActive ? 'success' : 'danger'" class="text-xs" />
                        </div>
                        <div class="flex items-center gap-2 text-primary font-mono font-bold text-sm mb-3">
                            <Clock :size="16" />
                            <span>{{ shift.startTime?.substring(0, 5) }}</span>
                            <span>—</span>
                            <span>{{ shift.endTime?.substring(0, 5) }}</span>
                            <span class="text-xs text-surface-400 font-normal">({{ shift.totalHours }} {{ locale === 'ar' ? 'ساعات' : 'hrs' }})</span>
                        </div>

                        <div class="flex flex-col gap-1 text-xs text-surface-500 border-t border-surface-100 dark:border-surface-800 pt-2">
                            <div class="flex justify-between">
                                <span>{{ locale === 'ar' ? 'سماح التأخير:' : 'Late Grace:' }}</span>
                                <span class="font-mono font-bold text-surface-700 dark:text-surface-300">{{ shift.gracePeriodMinutes }} {{ locale === 'ar' ? 'دقيقة' : 'mins' }}</span>
                            </div>
                            <div class="flex justify-between">
                                <span>{{ locale === 'ar' ? 'سماح الانصراف المبكر:' : 'Early Leave Grace:' }}</span>
                                <span class="font-mono font-bold text-surface-700 dark:text-surface-300">{{ shift.earlyLeaveGraceMinutes }} {{ locale === 'ar' ? 'دقيقة' : 'mins' }}</span>
                            </div>
                            <div class="flex justify-between" v-if="shift.branchName">
                                <span>{{ locale === 'ar' ? 'الفرع:' : 'Branch:' }}</span>
                                <span class="font-semibold text-surface-700 dark:text-surface-300">{{ shift.branchName }}</span>
                            </div>
                        </div>
                    </div>

                    <div class="flex justify-end gap-2 pt-2 border-t border-surface-100 dark:border-surface-800">
                        <Button :label="locale === 'ar' ? 'تعديل' : 'Edit'" size="small" outlined severity="secondary" @click="openEditShift(shift)" />
                        <Button :label="locale === 'ar' ? 'حذف' : 'Delete'" size="small" outlined severity="danger" @click="deleteShift(shift.id)" />
                    </div>
                </div>
            </div>
        </div>

        <!-- TAB 3: Monthly Summary & Payroll Sync -->
        <div v-else-if="activeTab === 'monthly'" class="flex flex-col gap-4">
            <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700 flex flex-col md:flex-row items-end gap-4">
                <div class="flex-1 w-full">
                    <label class="font-bold text-xs block mb-1.5">{{ locale === 'ar' ? 'اختر الموظف' : 'Select Employee' }}</label>
                    <Select v-model="monthlySelectedEmployeeId" :options="employeeOptions" optionLabel="label" optionValue="value" :placeholder="locale === 'ar' ? 'اختر الموظف...' : 'Select Employee...'" class="w-full" filter />
                </div>
                <div class="w-full md:w-36">
                    <label class="font-bold text-xs block mb-1.5">{{ locale === 'ar' ? 'الشهر' : 'Month' }}</label>
                    <Select v-model="monthlyMonth" :options="[1,2,3,4,5,6,7,8,9,10,11,12].map(m => ({ label: String(m), value: m }))" optionLabel="label" optionValue="value" class="w-full" />
                </div>
                <div class="w-full md:w-36">
                    <label class="font-bold text-xs block mb-1.5">{{ locale === 'ar' ? 'السنة' : 'Year' }}</label>
                    <Select v-model="monthlyYear" :options="[2025, 2026, 2027].map(y => ({ label: String(y), value: y }))" optionLabel="label" optionValue="value" class="w-full" />
                </div>
                <Button :label="locale === 'ar' ? 'احتساب الخصومات والإضافي' : 'Calculate'" severity="primary" @click="loadMonthlySummary" :loading="attendanceStore.isLoading">
                    <template #icon><RefreshCw :size="16" class="me-1" /></template>
                </Button>
            </div>

            <!-- Calculation Result Cards -->
            <div v-if="attendanceStore.monthlySummary" class="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700">
                    <span class="text-xs font-bold text-surface-500 block mb-1">{{ locale === 'ar' ? 'أيام الحضور الفعلي' : 'Present Days' }}</span>
                    <span class="text-2xl font-bold font-mono text-emerald-600">{{ attendanceStore.monthlySummary.presentDays }} / {{ attendanceStore.monthlySummary.expectedWorkingDays }} {{ locale === 'ar' ? 'يوم' : 'days' }}</span>
                </div>
                <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700">
                    <span class="text-xs font-bold text-surface-500 block mb-1">{{ locale === 'ar' ? 'خصم الغياب المحتسب' : 'Absence Deduction' }}</span>
                    <span class="text-2xl font-bold font-mono text-red-500">-{{ formatCurrency(attendanceStore.monthlySummary.absenceDeductionAmount) }}</span>
                    <span class="text-xs text-surface-400 block mt-0.5">({{ attendanceStore.monthlySummary.absentDays }} {{ locale === 'ar' ? 'أيام غياب' : 'days absent' }})</span>
                </div>
                <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700">
                    <span class="text-xs font-bold text-surface-500 block mb-1">{{ locale === 'ar' ? 'خصم التأخيرات' : 'Late Deduction' }}</span>
                    <span class="text-2xl font-bold font-mono text-amber-600">-{{ formatCurrency(attendanceStore.monthlySummary.lateDeductionAmount) }}</span>
                    <span class="text-xs text-surface-400 block mt-0.5">({{ attendanceStore.monthlySummary.totalLateMinutes }} {{ locale === 'ar' ? 'دقيقة تأخير' : 'mins late' }})</span>
                </div>
                <div class="bg-surface-0 dark:bg-surface-900 p-4 rounded-xl border border-surface-200 dark:border-surface-700">
                    <span class="text-xs font-bold text-surface-500 block mb-1">{{ locale === 'ar' ? 'مكافأة الساعات الإضافية' : 'Overtime Bonus' }}</span>
                    <span class="text-2xl font-bold font-mono text-purple-600">+{{ formatCurrency(attendanceStore.monthlySummary.overtimeAmount) }}</span>
                    <span class="text-xs text-surface-400 block mt-0.5">({{ attendanceStore.monthlySummary.totalOvertimeMinutes }} {{ locale === 'ar' ? 'دقيقة إضافي' : 'mins overtime' }})</span>
                </div>
            </div>
        </div>

        <!-- MODAL: ADD / EDIT WORK SHIFT -->
        <Dialog
            v-model:visible="showShiftDialog"
            :header="editingShift ? (locale === 'ar' ? 'تعديل وردية العمل' : 'Edit Work Shift') : (locale === 'ar' ? 'إضافة وردية عمل جديدة' : 'Add Work Shift')"
            modal
            :style="{ width: '480px' }"
        >
            <div class="flex flex-col gap-3 py-2">
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'اسم الوردية *' : 'Shift Name *' }}</label>
                    <InputText v-model="shiftForm.name" :placeholder="locale === 'ar' ? 'الوردية الصباحية' : 'Morning Shift'" fluid />
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'وقت البدء' : 'Start Time' }}</label>
                        <InputText type="time" v-model="shiftForm.startTime" class="font-mono text-xs" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'وقت الانتهاء' : 'End Time' }}</label>
                        <InputText type="time" v-model="shiftForm.endTime" class="font-mono text-xs" fluid />
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'سماح التأخير (بالدقائق)' : 'Late Grace (Mins)' }}</label>
                        <InputNumber v-model="shiftForm.gracePeriodMinutes" :min="0" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'سماح الانصراف المبكر' : 'Early Grace (Mins)' }}</label>
                        <InputNumber v-model="shiftForm.earlyLeaveGraceMinutes" :min="0" fluid />
                    </div>
                </div>

                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'الفرع المخصص (اختياري)' : 'Branch' }}</label>
                    <Select v-model="shiftForm.branchId" :options="branchOptions" optionLabel="label" optionValue="value" fluid />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showShiftDialog = false" />
                    <Button :label="editingShift ? (locale === 'ar' ? 'حفظ التعديلات' : 'Save') : (locale === 'ar' ? 'إنشاء الوردية' : 'Create')" @click="saveShift" :loading="attendanceStore.isLoading" />
                </div>
            </template>
        </Dialog>

        <!-- MODAL: MANUAL ATTENDANCE RECORD -->
        <Dialog
            v-model:visible="showManualDialog"
            :header="locale === 'ar' ? 'تسجيل / تعديل سجل حضور يدوي' : 'Manual Attendance Record'"
            modal
            :style="{ width: '500px' }"
        >
            <div class="flex flex-col gap-3 py-2">
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'الموظف *' : 'Employee *' }}</label>
                    <Select v-model="manualForm.employeeId" :options="employeeOptions" optionLabel="label" optionValue="value" :placeholder="locale === 'ar' ? 'اختر الموظف...' : 'Select Employee...'" fluid filter />
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'التاريخ' : 'Date' }}</label>
                        <InputText type="date" v-model="manualForm.date" class="font-mono text-xs" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'الحالة' : 'Status' }}</label>
                        <Select v-model="manualForm.status" :options="statusOptions.filter(o => o.value !== 'all')" optionLabel="label" optionValue="value" fluid />
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'وقت الحضور' : 'Check-In' }}</label>
                        <InputText type="time" v-model="manualForm.checkInTime" class="font-mono text-xs" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'وقت الانصراف' : 'Check-Out' }}</label>
                        <InputText type="time" v-model="manualForm.checkOutTime" class="font-mono text-xs" fluid />
                    </div>
                </div>

                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'ملاحظات / سبب التعديل' : 'Notes / Reason' }}</label>
                    <Textarea v-model="manualForm.notes" rows="2" fluid />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showManualDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ السجل' : 'Save Record'" @click="saveManualAttendance" :loading="attendanceStore.isLoading" />
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.kpi-box {
    background-color: var(--p-surface-0);
    border-radius: 0.75rem;
    padding: 0.75rem;
    border: 1px solid var(--p-surface-200);
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}
:root.dark .kpi-box {
    background-color: var(--p-surface-900);
    border-color: var(--p-surface-700);
}
.kpi-label {
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--p-surface-500);
}
.kpi-val {
    font-size: 1.25rem;
    font-weight: 800;
}
</style>
