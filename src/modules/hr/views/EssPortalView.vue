<script setup>
import OpenAdvances from "@/modules/kaya/OpenAdvances.vue";
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useEssStore } from "@/modules/hr/stores/essStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    User, Calendar, Clock, DollarSign, FileText, CheckCircle2,
    Clock3, XCircle, AlertCircle, Plus, Send, RefreshCw, Printer,
    FileCheck, Shield, ChevronRight, Briefcase, Phone,
    Mail, MapPin, CreditCard, Sparkles, TrendingUp
} from "lucide-vue-next";

const { t, locale } = useI18n();
const essStore = useEssStore();
const toastStore = useToastStore();

const activeTab = ref("payslips");
const isSubmittingLeave = ref(false);
const showLeaveDialog = ref(false);

const leaveForm = ref({
    leaveTypeId: null,
    startDate: "",
    endDate: "",
    reason: ""
});

onMounted(async () => {
    await essStore.fetchDashboardSummary();
});

const formatCurrency = (amount) => {
    return new Intl.NumberFormat(locale.value === 'ar' ? 'ar-EG' : 'en-US', {
        style: 'currency',
        currency: 'EGP',
        maximumFractionDigits: 0
    }).format(amount || 0);
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === 'ar' ? 'ar-EG' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
    });
};

const openLeaveModal = () => {
    leaveForm.value = {
        leaveTypeId: essStore.leaveBalances?.[0]?.leaveTypeId || 1,
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date().toISOString().split("T")[0],
        reason: ""
    };
    showLeaveDialog.value = true;
};

const submitLeave = async () => {
    if (!leaveForm.value.leaveTypeId || !leaveForm.value.startDate || !leaveForm.value.endDate) {
        toastStore.addWarningToast(locale.value === 'ar' ? "يرجى ملء جميع الحقول الإلزامية" : "Please fill required fields");
        return;
    }
    isSubmittingLeave.value = true;
    try {
        await essStore.submitLeaveRequest({
            leaveTypeId: Number(leaveForm.value.leaveTypeId),
            startDate: leaveForm.value.startDate,
            endDate: leaveForm.value.endDate,
            reason: leaveForm.value.reason
        });
        showLeaveDialog.value = false;
    } catch { }
    finally {
        isSubmittingLeave.value = false;
    }
};

const selectedPayslip = ref(null);
const showSlipModal = ref(false);

const viewSlipDetails = (slip) => {
    selectedPayslip.value = slip;
    showSlipModal.value = true;
};
</script>

<template>
    <div class="ess-container p-4 md:p-6 space-y-6">
        <!-- Hero Profile Banner -->
        <div class="hero-card relative overflow-hidden rounded-3xl p-6 md:p-8 bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 text-white shadow-xl">
            <div class="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div class="flex items-center gap-5">
                    <div class="w-20 h-20 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center text-3xl font-bold shadow-inner">
                        {{ essStore.profile?.fullName?.charAt(0) || '👤' }}
                    </div>
                    <div>
                        <div class="flex items-center gap-2">
                            <h1 class="text-2xl md:text-3xl font-black">{{ essStore.profile?.fullName || 'بوابة الموظف' }}</h1>
                            <span class="px-3 py-0.5 rounded-full text-xs font-semibold bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
                                {{ locale === 'ar' ? 'موظف نشط' : 'Active Employee' }}
                            </span>
                        </div>
                        <p class="text-white/80 text-sm mt-1 flex items-center gap-4 flex-wrap">
                            <span class="flex items-center gap-1"><Briefcase :size="14" /> {{ essStore.profile?.position || '—' }}</span>
                            <span class="flex items-center gap-1"><Calendar :size="14" /> {{ formatDate(essStore.profile?.hireDate) }}</span>
                        </p>
                    </div>
                </div>

                <div class="flex items-center gap-3">
                    <Button :label="locale === 'ar' ? 'طلب إجازة جديد' : 'New Leave Request'" severity="warning" size="small" class="font-bold shadow-lg" @click="openLeaveModal">
                        <template #icon><Plus :size="16" class="me-1" /></template>
                    </Button>
                    <Button :label="locale === 'ar' ? 'تحديث' : 'Refresh'" severity="secondary" outlined size="small" class="text-white border-white/30 hover:bg-white/10" @click="essStore.fetchDashboardSummary">
                        <template #icon><RefreshCw :size="14" class="me-1" /></template>
                    </Button>
                </div>
            </div>
        </div>

        <!-- Quick KPI Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div class="kpi-card bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-2xl p-5 shadow-sm flex items-center gap-4">
                <div class="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600"><Calendar :size="24" /></div>
                <div>
                    <span class="text-xs text-surface-500 font-bold block mb-0.5">{{ locale === 'ar' ? 'رصيد الإجازات المتبقي' : 'Leave Balance' }}</span>
                    <span class="text-2xl font-black font-mono text-surface-900 dark:text-surface-0">
                        {{ essStore.leaveBalances?.[0]?.remainingDays ?? '—' }} <span class="text-xs font-normal text-surface-400">{{ locale === 'ar' ? 'يوم' : 'Days' }}</span>
                    </span>
                </div>
            </div>

            <div class="kpi-card bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-2xl p-5 shadow-sm flex items-center gap-4">
                <div class="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600"><DollarSign :size="24" /></div>
                <div>
                    <span class="text-xs text-surface-500 font-bold block mb-0.5">{{ locale === 'ar' ? 'الراتب الأساسي' : 'Base Salary' }}</span>
                    <span class="text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                        {{ formatCurrency(essStore.profile?.monthlySalary) }}
                    </span>
                </div>
            </div>

            <div class="kpi-card bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-2xl p-5 shadow-sm flex items-center gap-4">
                <div class="p-3.5 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600"><Clock :size="24" /></div>
                <div>
                    <span class="text-xs text-surface-500 font-bold block mb-0.5">{{ locale === 'ar' ? 'الوردية الافتراضية' : 'Default Shift' }}</span>
                    <span class="text-sm font-bold text-surface-800 dark:text-surface-100">
                        {{ essStore.profile?.defaultShiftName || (locale === 'ar' ? 'وردية عامة' : 'General Shift') }}
                    </span>
                </div>
            </div>

            <div class="kpi-card bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-2xl p-5 shadow-sm flex items-center gap-4">
                <div class="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600"><FileText :size="24" /></div>
                <div>
                    <span class="text-xs text-surface-500 font-bold block mb-0.5">{{ locale === 'ar' ? 'الوثائق المسجلة' : 'My Documents' }}</span>
                    <span class="text-2xl font-black font-mono text-surface-900 dark:text-surface-0">
                        {{ essStore.documents?.length || 0 }} <span class="text-xs font-normal text-surface-400">{{ locale === 'ar' ? 'وثيقة' : 'Docs' }}</span>
                    </span>
                </div>
            </div>
        </div>

        <!-- Navigation Tabs -->
        <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-800 rounded-2xl p-4 shadow-sm">
            <div class="flex items-center gap-2 border-b border-surface-200 dark:border-surface-800 pb-3 mb-4 overflow-x-auto">
                <button
                    :class="['px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2', activeTab === 'payslips' ? 'bg-blue-600 text-white shadow-md' : 'text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800']"
                    @click="activeTab = 'payslips'"
                >
                    <DollarSign :size="16" /> {{ locale === 'ar' ? 'قسائم الرواتب' : 'My Payslips' }}
                </button>
                <button
                    :class="['px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2', activeTab === 'leaves' ? 'bg-blue-600 text-white shadow-md' : 'text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800']"
                    @click="activeTab = 'leaves'"
                >
                    <Calendar :size="16" /> {{ locale === 'ar' ? 'الإجازات والطلبات' : 'My Leaves' }}
                </button>
                <button
                    :class="['px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2', activeTab === 'attendance' ? 'bg-blue-600 text-white shadow-md' : 'text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800']"
                    @click="activeTab = 'attendance'"
                >
                    <Clock :size="16" /> {{ locale === 'ar' ? 'سجل الحضور' : 'My Attendance' }}
                </button>
                <button
                    :class="['px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2', activeTab === 'documents' ? 'bg-blue-600 text-white shadow-md' : 'text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800']"
                    @click="activeTab = 'documents'"
                >
                    <FileText :size="16" /> {{ locale === 'ar' ? 'وثائقي ومستنداتي' : 'My Documents' }}
                </button>
                <button
                    :class="['px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2', activeTab === 'custody' ? 'bg-blue-600 text-white shadow-md' : 'text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800']"
                    @click="activeTab = 'custody'"
                >
                    <Briefcase :size="16" /> {{ locale === 'ar' ? 'عهدي' : 'My Advances' }}
                </button>
            </div>

            <OpenAdvances v-if="activeTab === 'custody'" />

            <!-- Tab 1: Payslips -->
            <div v-if="activeTab === 'payslips'" class="space-y-4">
                <DataTable :value="essStore.payslips" class="text-sm">
                    <Column field="period" :header="locale === 'ar' ? 'فترة المسير' : 'Period'">
                        <template #body="{ data }">
                            <span class="font-bold font-mono">{{ data.month }}/{{ data.year }}</span>
                        </template>
                    </Column>
                    <Column field="baseSalary" :header="locale === 'ar' ? 'الأساسي' : 'Base'">
                        <template #body="{ data }">
                            <span class="font-mono">{{ formatCurrency(data.baseSalary) }}</span>
                        </template>
                    </Column>
                    <Column field="bonusAmount" :header="locale === 'ar' ? 'المكافآت والبدلات' : 'Bonuses'">
                        <template #body="{ data }">
                            <span class="font-mono text-emerald-600">+{{ formatCurrency(data.bonusAmount + (data.overtimeAmount || 0) + (data.salesCommissionAmount || 0)) }}</span>
                        </template>
                    </Column>
                    <Column field="deductionsAmount" :header="locale === 'ar' ? 'الخصومات' : 'Deductions'">
                        <template #body="{ data }">
                            <span class="font-mono text-red-500">-{{ formatCurrency(data.deductionsAmount + (data.lateDeductionAmount || 0) + (data.absenceDeductionAmount || 0) + (data.advanceAmount || 0)) }}</span>
                        </template>
                    </Column>
                    <Column field="netSalary" :header="locale === 'ar' ? 'صافي الراتب' : 'Net Salary'">
                        <template #body="{ data }">
                            <span class="font-mono font-bold text-blue-600 dark:text-blue-400">{{ formatCurrency(data.netSalary) }}</span>
                        </template>
                    </Column>
                    <Column field="status" :header="locale === 'ar' ? 'حالة القسيمة' : 'Status'">
                        <template #body="{ data }">
                            <Tag :value="data.status" severity="success" class="text-xs" />
                        </template>
                    </Column>
                    <Column :header="locale === 'ar' ? 'معاينة' : 'Action'">
                        <template #body="{ data }">
                            <Button :label="locale === 'ar' ? 'التفاصيل' : 'Details'" size="small" outlined @click="viewSlipDetails(data)">
                                <template #icon><FileCheck :size="14" class="me-1" /></template>
                            </Button>
                        </template>
                    </Column>
                </DataTable>
            </div>

            <!-- Tab 2: Leaves -->
            <div v-if="activeTab === 'leaves'" class="space-y-4">
                <div class="flex justify-between items-center">
                    <h3 class="font-bold text-sm">{{ locale === 'ar' ? 'طلبات الإجازة السابقة' : 'Past Leave Requests' }}</h3>
                    <Button :label="locale === 'ar' ? 'تقديم طلب جديد' : 'Submit Request'" size="small" severity="primary" @click="openLeaveModal">
                        <template #icon><Plus :size="14" class="me-1" /></template>
                    </Button>
                </div>

                <DataTable :value="essStore.leaveRequests" class="text-sm">
                    <Column field="leaveTypeName" :header="locale === 'ar' ? 'نوع الإجازة' : 'Type'" />
                    <Column field="startDate" :header="locale === 'ar' ? 'من تاريخ' : 'Start Date'">
                        <template #body="{ data }">{{ formatDate(data.startDate) }}</template>
                    </Column>
                    <Column field="endDate" :header="locale === 'ar' ? 'إلى تاريخ' : 'End Date'">
                        <template #body="{ data }">{{ formatDate(data.endDate) }}</template>
                    </Column>
                    <Column field="totalDays" :header="locale === 'ar' ? 'الأيام' : 'Days'">
                        <template #body="{ data }"><span class="font-bold font-mono">{{ data.totalDays }}</span></template>
                    </Column>
                    <Column field="reason" :header="locale === 'ar' ? 'السبب' : 'Reason'" />
                    <Column field="status" :header="locale === 'ar' ? 'الحالة' : 'Status'">
                        <template #body="{ data }">
                            <Tag :value="data.status" :severity="data.status === 'Approved' ? 'success' : data.status === 'Rejected' ? 'danger' : 'warn'" class="text-xs" />
                        </template>
                    </Column>
                </DataTable>
            </div>

            <!-- Tab 3: Attendance -->
            <div v-if="activeTab === 'attendance'" class="space-y-4">
                <DataTable :value="essStore.attendance" class="text-sm">
                    <Column field="date" :header="locale === 'ar' ? 'التاريخ' : 'Date'">
                        <template #body="{ data }">{{ formatDate(data.date) }}</template>
                    </Column>
                    <Column field="checkInTime" :header="locale === 'ar' ? 'حضور' : 'Check In'">
                        <template #body="{ data }"><span class="font-mono text-emerald-600">{{ data.checkInTime ? data.checkInTime.substring(11, 16) : '—' }}</span></template>
                    </Column>
                    <Column field="checkOutTime" :header="locale === 'ar' ? 'انصراف' : 'Check Out'">
                        <template #body="{ data }"><span class="font-mono text-red-500">{{ data.checkOutTime ? data.checkOutTime.substring(11, 16) : '—' }}</span></template>
                    </Column>
                    <Column field="actualWorkedMinutes" :header="locale === 'ar' ? 'ساعات العمل' : 'Worked'">
                        <template #body="{ data }"><span class="font-mono font-bold">{{ Math.round((data.actualWorkedMinutes || 0) / 60 * 10) / 10 }} س</span></template>
                    </Column>
                    <Column field="status" :header="locale === 'ar' ? 'الحالة' : 'Status'">
                        <template #body="{ data }">
                            <Tag :value="data.status" :severity="data.status === 'Present' ? 'success' : data.status === 'Late' ? 'warn' : 'danger'" class="text-xs" />
                        </template>
                    </Column>
                </DataTable>
            </div>

            <!-- Tab 4: Documents -->
            <div v-if="activeTab === 'documents'" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div v-for="doc in essStore.documents" :key="doc.id" class="p-4 rounded-2xl border border-surface-200 dark:border-surface-800 bg-surface-50 dark:bg-surface-950/30 flex flex-col justify-between gap-3">
                    <div class="flex items-start justify-between gap-2">
                        <div>
                            <span class="text-xs px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-600 font-bold mb-1 inline-block">{{ doc.documentType }}</span>
                            <h4 class="font-bold text-sm text-surface-900 dark:text-surface-100">{{ doc.title }}</h4>
                            <span class="text-xs text-surface-400 font-mono">{{ doc.documentNumber || '—' }}</span>
                        </div>
                        <FileText :size="24" class="text-surface-400" />
                    </div>
                    <div class="pt-2 border-t border-surface-200 dark:border-surface-800 text-xs flex justify-between items-center text-surface-500">
                        <span>{{ locale === 'ar' ? 'تاريخ الانتهاء:' : 'Expiry:' }} <strong class="font-mono text-surface-700 dark:text-surface-300">{{ formatDate(doc.expiryDate) }}</strong></span>
                        <Tag v-if="doc.isExpired" :value="locale === 'ar' ? 'منتهية' : 'Expired'" severity="danger" class="text-[10px]" />
                        <Tag v-else-if="doc.daysUntilExpiry <= 30" :value="locale === 'ar' ? 'شارفت' : 'Expiring'" severity="warn" class="text-[10px]" />
                        <Tag v-else :value="locale === 'ar' ? 'سارية' : 'Valid'" severity="success" class="text-[10px]" />
                    </div>
                </div>
            </div>
        </div>

        <!-- Leave Request Modal -->
        <Dialog v-model:visible="showLeaveDialog" :header="locale === 'ar' ? 'تقديم طلب إجازة' : 'Submit Leave Request'" modal :style="{ width: '450px' }">
            <div class="flex flex-col gap-4 py-2">
                <div>
                    <label class="text-xs font-bold block mb-1">{{ locale === 'ar' ? 'نوع الإجازة' : 'Leave Type' }}</label>
                    <Select v-model="leaveForm.leaveTypeId" :options="essStore.leaveBalances" optionLabel="leaveTypeName" optionValue="leaveTypeId" class="w-full" size="small" />
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <div>
                        <label class="text-xs font-bold block mb-1">{{ locale === 'ar' ? 'من تاريخ' : 'Start Date' }}</label>
                        <InputText v-model="leaveForm.startDate" type="date" class="w-full text-xs" size="small" />
                    </div>
                    <div>
                        <label class="text-xs font-bold block mb-1">{{ locale === 'ar' ? 'إلى تاريخ' : 'End Date' }}</label>
                        <InputText v-model="leaveForm.endDate" type="date" class="w-full text-xs" size="small" />
                    </div>
                </div>
                <div>
                    <label class="text-xs font-bold block mb-1">{{ locale === 'ar' ? 'سبب الإجازة' : 'Reason' }}</label>
                    <Textarea v-model="leaveForm.reason" rows="3" class="w-full text-xs" :placeholder="locale === 'ar' ? 'اكتب سبب الإجازة...' : 'Reason for leave...'" />
                </div>
            </div>
            <template #footer>
                <Button :label="$t('common.cancel')" severity="secondary" outlined @click="showLeaveDialog = false" />
                <Button :label="locale === 'ar' ? 'إرسال الطلب' : 'Submit'" severity="primary" @click="submitLeave" :loading="isSubmittingLeave">
                    <template #icon><Send :size="14" class="me-1" /></template>
                </Button>
            </template>
        </Dialog>

        <!-- Payslip Modal -->
        <Dialog v-model:visible="showSlipModal" :header="locale === 'ar' ? 'تفاصيل قسيمة الراتب' : 'Payslip Details'" modal :style="{ width: '500px' }">
            <div v-if="selectedPayslip" class="p-3 bg-surface-50 dark:bg-surface-950/40 rounded-xl space-y-3 text-xs">
                <div class="flex justify-between border-b pb-2">
                    <span class="text-surface-500">{{ locale === 'ar' ? 'فترة الراتب:' : 'Period:' }}</span>
                    <strong class="font-mono">{{ selectedPayslip.month }}/{{ selectedPayslip.year }}</strong>
                </div>
                <div class="flex justify-between">
                    <span class="text-surface-500">{{ locale === 'ar' ? 'الراتب الأساسي:' : 'Base Salary:' }}</span>
                    <span class="font-mono">{{ formatCurrency(selectedPayslip.baseSalary) }}</span>
                </div>
                <div class="flex justify-between text-emerald-600">
                    <span>{{ locale === 'ar' ? 'المكافآت والبدلات:' : 'Total Bonuses:' }}</span>
                    <span class="font-mono">+{{ formatCurrency(selectedPayslip.bonusAmount) }}</span>
                </div>
                <div class="flex justify-between text-red-500">
                    <span>{{ locale === 'ar' ? 'إجمالي الخصومات والسلف:' : 'Total Deductions:' }}</span>
                    <span class="font-mono">-{{ formatCurrency(selectedPayslip.deductionsAmount + selectedPayslip.advanceAmount) }}</span>
                </div>
                <div class="flex justify-between pt-2 border-t text-base font-bold text-blue-600 dark:text-blue-400">
                    <span>{{ locale === 'ar' ? 'صافي الراتب المستحق:' : 'Net Salary:' }}</span>
                    <span class="font-mono">{{ formatCurrency(selectedPayslip.netSalary) }}</span>
                </div>
            </div>
            <template #footer>
                <Button :label="$t('common.close')" severity="secondary" @click="showSlipModal = false" />
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.hero-card {
    box-shadow: 0 10px 30px -10px rgba(59, 130, 246, 0.4);
}
</style>
