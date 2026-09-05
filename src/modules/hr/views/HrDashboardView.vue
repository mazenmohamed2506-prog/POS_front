<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { usePayrollStore } from "@/modules/finance/stores/payrollStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    Users, UserPlus, DollarSign, TrendingUp, Layers, Coins, ArrowRight,
    Briefcase, UserCheck, Clock, CheckCircle, CircleDot, AlertTriangle, Building2
} from "lucide-vue-next";

const { t, locale } = useI18n();
const payrollStore = usePayrollStore();
const toastStore = useToastStore();

// ── Current month info ──
const currentMonth = new Date().getMonth() + 1;
const currentYear = new Date().getFullYear();

// ── Dashboard KPIs ──
const totalEmployees = computed(() => payrollStore.employees?.length || 0);
const activeEmployees = computed(() => payrollStore.employees?.filter(e => e.isActive !== false)?.length || 0);
const inactiveEmployees = computed(() => totalEmployees.value - activeEmployees.value);
const totalMonthlySalaries = computed(() => {
    return payrollStore.employees
        ?.filter(e => e.isActive !== false)
        ?.reduce((sum, e) => sum + (e.monthlySalary || 0), 0) || 0;
});

const pendingSlips = computed(() => {
    return payrollStore.slips?.filter(s => s.status !== 'Paid')?.length || 0;
});

const paidSlips = computed(() => {
    return payrollStore.slips?.filter(s => s.status === 'Paid')?.length || 0;
});

const totalSlips = computed(() => payrollStore.slips?.length || 0);

const payrollProgress = computed(() => {
    if (totalSlips.value === 0) return 0;
    return Math.round((paidSlips.value / totalSlips.value) * 100);
});

// ── Recent Employees ──
const recentEmployees = computed(() => {
    if (!payrollStore.employees?.length) return [];
    return [...payrollStore.employees]
        .sort((a, b) => new Date(b.hireDate || 0) - new Date(a.hireDate || 0))
        .slice(0, 5);
});

// ── Formatting Helpers ──
const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("ar-EG", {
        year: "numeric", month: "short", day: "numeric"
    });
};

const getMonthName = (m) => {
    const months = locale.value === 'ar'
        ? ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"]
        : ["January","February","March","April","May","June","July","August","September","October","November","December"];
    return months[(m || 1) - 1] || '';
};

// ── Lifecycle ──
onMounted(async () => {
    await payrollStore.fetchEmployees();
    payrollStore.fetchSlips(currentMonth, currentYear);
});
</script>

<template>
    <div class="hr-dashboard-page">
        <!-- Hero Header -->
        <div class="hr-hero">
            <div class="hr-hero-content">
                <div class="hr-hero-text">
                    <div class="hr-hero-icon-wrap">
                        <Building2 :size="32" />
                    </div>
                    <div>
                        <h1 class="hr-hero-title">{{ locale === 'ar' ? 'إدارة الموارد البشرية' : 'Human Resources Management' }}</h1>
                        <p class="hr-hero-subtitle">{{ locale === 'ar' ? 'لوحة متابعة شؤون الموظفين والرواتب والمستحقات' : 'Employee management, payroll tracking & salary obligations' }}</p>
                    </div>
                </div>
                <div class="hr-hero-date">
                    <span class="hr-hero-date-label">{{ getMonthName(currentMonth) }} {{ currentYear }}</span>
                </div>
            </div>
            <div class="hr-hero-pattern"></div>
        </div>

        <!-- KPI Cards -->
        <div class="kpi-grid">
            <!-- Total Employees -->
            <router-link to="/hr/employees" class="kpi-card kpi-card-blue">
                <div class="kpi-icon-wrap kpi-icon-blue">
                    <Users :size="22" />
                </div>
                <div class="kpi-info">
                    <span class="kpi-label">{{ locale === 'ar' ? 'إجمالي الموظفين' : 'Total Employees' }}</span>
                    <span class="kpi-value">{{ totalEmployees }}</span>
                    <span class="kpi-sub">{{ locale === 'ar' ? `${activeEmployees} نشط` : `${activeEmployees} active` }}
                        <span v-if="inactiveEmployees > 0" class="kpi-inactive"> · {{ inactiveEmployees }} {{ locale === 'ar' ? 'غير نشط' : 'inactive' }}</span>
                    </span>
                </div>
                <ArrowRight :size="16" class="kpi-arrow" />
            </router-link>

            <!-- Monthly Payroll -->
            <router-link to="/hr/payslips" class="kpi-card kpi-card-emerald">
                <div class="kpi-icon-wrap kpi-icon-emerald">
                    <DollarSign :size="22" />
                </div>
                <div class="kpi-info">
                    <span class="kpi-label">{{ locale === 'ar' ? 'مسير الرواتب الشهري' : 'Monthly Payroll' }}</span>
                    <span class="kpi-value kpi-value-currency">{{ formatCurrency(totalMonthlySalaries) }}</span>
                    <span class="kpi-sub">{{ locale === 'ar' ? 'إجمالي الرواتب الأساسية' : 'Total base salaries' }}</span>
                </div>
                <ArrowRight :size="16" class="kpi-arrow" />
            </router-link>

            <!-- Payroll Progress -->
            <router-link to="/hr/payslips" class="kpi-card kpi-card-amber">
                <div class="kpi-icon-wrap kpi-icon-amber">
                    <Layers :size="22" />
                </div>
                <div class="kpi-info">
                    <span class="kpi-label">{{ locale === 'ar' ? 'تقدم الرواتب هذا الشهر' : 'Payroll Progress' }}</span>
                    <div class="kpi-progress-wrap">
                        <div class="kpi-progress-bar">
                            <div class="kpi-progress-fill" :style="{ width: payrollProgress + '%' }"></div>
                        </div>
                        <span class="kpi-progress-text">{{ paidSlips }}/{{ totalSlips }} {{ locale === 'ar' ? 'مدفوع' : 'paid' }}</span>
                    </div>
                    <span class="kpi-sub" v-if="pendingSlips > 0">
                        <AlertTriangle :size="12" class="inline-block me-1" />
                        {{ pendingSlips }} {{ locale === 'ar' ? 'قسيمة معلقة' : 'pending slips' }}
                    </span>
                    <span class="kpi-sub kpi-sub-ok" v-else-if="totalSlips > 0">
                        <CheckCircle :size="12" class="inline-block me-1" />
                        {{ locale === 'ar' ? 'جميع الرواتب مدفوعة' : 'All salaries paid' }}
                    </span>
                </div>
                <ArrowRight :size="16" class="kpi-arrow" />
            </router-link>

            <!-- Adjustments -->
            <router-link to="/hr/adjustments" class="kpi-card kpi-card-violet">
                <div class="kpi-icon-wrap kpi-icon-violet">
                    <Coins :size="22" />
                </div>
                <div class="kpi-info">
                    <span class="kpi-label">{{ locale === 'ar' ? 'السلف والخصومات' : 'Adjustments' }}</span>
                    <span class="kpi-value">{{ payrollStore.adjustments?.length || 0 }}</span>
                    <span class="kpi-sub">{{ locale === 'ar' ? 'سلف ومكافآت وخصومات' : 'Advances, bonuses & deductions' }}</span>
                </div>
                <ArrowRight :size="16" class="kpi-arrow" />
            </router-link>
        </div>

        <!-- Quick Actions -->
        <div class="quick-actions-bar">
            <h3 class="section-title">{{ locale === 'ar' ? 'إجراءات سريعة' : 'Quick Actions' }}</h3>
            <div class="quick-actions-grid">
                <router-link to="/hr/employees" class="quick-action-btn qa-blue">
                    <UserPlus :size="20" />
                    <span>{{ locale === 'ar' ? 'إدارة الموظفين' : 'Manage Employees' }}</span>
                </router-link>
                <router-link to="/hr/attendance" class="quick-action-btn qa-purple">
                    <Clock :size="20" />
                    <span>{{ locale === 'ar' ? 'الحضور والانصراف' : 'Time & Attendance' }}</span>
                </router-link>
                <router-link to="/hr/leaves" class="quick-action-btn qa-indigo">
                    <Briefcase :size="20" />
                    <span>{{ locale === 'ar' ? 'الإجازات والعقود' : 'Leaves & Contracts' }}</span>
                </router-link>
                <router-link to="/hr/payslips" class="quick-action-btn qa-emerald">
                    <Layers :size="20" />
                    <span>{{ locale === 'ar' ? 'قسائم الرواتب' : 'Salary Slips' }}</span>
                </router-link>
                <router-link to="/hr/adjustments" class="quick-action-btn qa-amber">
                    <Coins :size="20" />
                    <span>{{ locale === 'ar' ? 'السلف والتعديلات' : 'Adjustments' }}</span>
                </router-link>
                <router-link to="/hr/payments" class="quick-action-btn qa-indigo">
                    <TrendingUp :size="20" />
                    <span>{{ locale === 'ar' ? 'سجل المدفوعات' : 'Payment History' }}</span>
                </router-link>
            </div>
        </div>

        <!-- Recent Employees -->
        <div class="recent-section" v-if="recentEmployees.length">
            <div class="section-header">
                <h3 class="section-title">{{ locale === 'ar' ? 'آخر الموظفين المسجلين' : 'Recent Employees' }}</h3>
                <router-link to="/hr/employees" class="section-link">
                    {{ locale === 'ar' ? 'عرض الكل' : 'View All' }}
                    <ArrowRight :size="14" class="inline-block ms-1" />
                </router-link>
            </div>
            <div class="recent-employees-grid">
                <div v-for="emp in recentEmployees" :key="emp.id" class="employee-mini-card">
                    <div class="emp-avatar">{{ (emp.fullName || 'E').charAt(0) }}</div>
                    <div class="emp-info">
                        <span class="emp-name">{{ emp.fullName }}</span>
                        <span class="emp-position">{{ emp.position || '—' }}</span>
                    </div>
                    <div class="emp-salary">
                        <span class="emp-salary-val">{{ formatCurrency(emp.monthlySalary) }}</span>
                        <Tag
                            :value="emp.isActive !== false ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'غير نشط' : 'Inactive')"
                            :severity="emp.isActive !== false ? 'success' : 'danger'"
                            class="text-xs"
                        />
                    </div>
                </div>
            </div>
        </div>

        <!-- Empty State -->
        <div v-if="!payrollStore.isLoading && totalEmployees === 0" class="empty-state">
            <div class="empty-icon-wrap">
                <Users :size="48" />
            </div>
            <h3>{{ locale === 'ar' ? 'لا يوجد موظفين مسجلين بعد' : 'No employees registered yet' }}</h3>
            <p>{{ locale === 'ar' ? 'ابدأ بإضافة أول موظف لتفعيل نظام الموارد البشرية' : 'Start by adding your first employee to activate the HR system' }}</p>
            <router-link to="/hr/employees" class="empty-action-btn">
                <UserPlus :size="18" class="me-2" />
                {{ locale === 'ar' ? 'إضافة أول موظف' : 'Add First Employee' }}
            </router-link>
        </div>
    </div>
</template>

<style scoped>
.hr-dashboard-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.75rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

/* ── Hero Header ── */
.hr-hero {
    position: relative;
    border-radius: 1.25rem;
    background: linear-gradient(135deg, #0f172a 0%, #1e3a5f 50%, #0d9488 100%);
    padding: 2rem 2.25rem;
    overflow: hidden;
    min-height: 120px;
}

.hr-hero-content {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
}

.hr-hero-text {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.hr-hero-icon-wrap {
    width: 3.5rem;
    height: 3.5rem;
    border-radius: 1rem;
    background: rgba(255, 255, 255, 0.15);
    backdrop-filter: blur(8px);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    flex-shrink: 0;
}

.hr-hero-title {
    font-size: 1.75rem;
    font-weight: 800;
    color: #fff;
    margin: 0;
    letter-spacing: -0.02em;
}

.hr-hero-subtitle {
    font-size: 0.875rem;
    color: rgba(255, 255, 255, 0.7);
    margin: 0.25rem 0 0;
}

.hr-hero-date {
    background: rgba(255, 255, 255, 0.12);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.15);
    border-radius: 0.75rem;
    padding: 0.5rem 1rem;
}

.hr-hero-date-label {
    color: #fff;
    font-weight: 600;
    font-size: 0.875rem;
}

.hr-hero-pattern {
    position: absolute;
    top: -40%;
    right: -10%;
    width: 350px;
    height: 350px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 70%);
    pointer-events: none;
}

/* ── KPI Cards Grid ── */
.kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1rem;
}

.kpi-card {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1.25rem 1.5rem;
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    text-decoration: none;
    color: inherit;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    position: relative;
    overflow: hidden;
}

.dark .kpi-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.kpi-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 25px rgba(0, 0, 0, 0.08);
}

.dark .kpi-card:hover {
    box-shadow: 0 8px 25px rgba(0, 0, 0, 0.3);
}

.kpi-card::before {
    content: '';
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 3px;
}

.kpi-card-blue::before { background: linear-gradient(90deg, #3b82f6, #60a5fa); }
.kpi-card-emerald::before { background: linear-gradient(90deg, #10b981, #34d399); }
.kpi-card-amber::before { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
.kpi-card-violet::before { background: linear-gradient(90deg, #8b5cf6, #a78bfa); }

.kpi-icon-wrap {
    width: 3rem;
    height: 3rem;
    border-radius: 0.875rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.kpi-icon-blue { background: rgba(59, 130, 246, 0.1); color: #3b82f6; }
.kpi-icon-emerald { background: rgba(16, 185, 129, 0.1); color: #10b981; }
.kpi-icon-amber { background: rgba(245, 158, 11, 0.1); color: #f59e0b; }
.kpi-icon-violet { background: rgba(139, 92, 246, 0.1); color: #8b5cf6; }

.dark .kpi-icon-blue { background: rgba(59, 130, 246, 0.15); }
.dark .kpi-icon-emerald { background: rgba(16, 185, 129, 0.15); }
.dark .kpi-icon-amber { background: rgba(245, 158, 11, 0.15); }
.dark .kpi-icon-violet { background: rgba(139, 92, 246, 0.15); }

.kpi-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
}

.kpi-label {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.03em;
}

.kpi-value {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--p-surface-900);
    font-variant-numeric: tabular-nums;
}

.dark .kpi-value { color: var(--p-surface-50); }

.kpi-value-currency {
    font-size: 1.25rem;
    font-family: 'Courier New', monospace;
}

.kpi-sub {
    font-size: 0.7rem;
    color: var(--p-surface-400);
    display: flex;
    align-items: center;
}

.kpi-sub-ok {
    color: #10b981;
}

.kpi-inactive {
    color: var(--p-surface-400);
}

.kpi-arrow {
    color: var(--p-surface-300);
    flex-shrink: 0;
    transition: transform 0.2s;
}

.kpi-card:hover .kpi-arrow {
    transform: translateX(4px);
}

[dir="rtl"] .kpi-card:hover .kpi-arrow {
    transform: translateX(-4px);
}

/* ── Progress Bar ── */
.kpi-progress-wrap {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0.25rem 0;
}

.kpi-progress-bar {
    flex: 1;
    height: 6px;
    background: var(--p-surface-200);
    border-radius: 3px;
    overflow: hidden;
}

.dark .kpi-progress-bar {
    background: var(--p-surface-700);
}

.kpi-progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #f59e0b, #10b981);
    border-radius: 3px;
    transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.kpi-progress-text {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--p-surface-600);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.dark .kpi-progress-text { color: var(--p-surface-400); }

/* ── Quick Actions ── */
.quick-actions-bar {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.quick-actions-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 0.75rem;
}

.quick-action-btn {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 1rem 1.25rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    text-decoration: none;
    color: var(--p-surface-700);
    font-weight: 600;
    font-size: 0.875rem;
    transition: all 0.2s;
    cursor: pointer;
}

.dark .quick-action-btn {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    color: var(--p-surface-200);
}

.quick-action-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.qa-blue:hover { border-color: #3b82f6; color: #3b82f6; }
.qa-emerald:hover { border-color: #10b981; color: #10b981; }
.qa-amber:hover { border-color: #f59e0b; color: #f59e0b; }
.qa-indigo:hover { border-color: #6366f1; color: #6366f1; }

/* ── Section Layout ── */
.section-title {
    font-size: 1rem;
    font-weight: 700;
    color: var(--p-surface-800);
    margin: 0;
}

.dark .section-title { color: var(--p-surface-100); }

.section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.75rem;
}

.section-link {
    font-size: 0.8rem;
    color: #3b82f6;
    text-decoration: none;
    font-weight: 600;
    display: flex;
    align-items: center;
    transition: color 0.2s;
}

.section-link:hover { color: #2563eb; }

/* ── Recent Employees ── */
.recent-section {
    display: flex;
    flex-direction: column;
}

.recent-employees-grid {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.employee-mini-card {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.875rem 1.25rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    transition: all 0.15s;
}

.dark .employee-mini-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.employee-mini-card:hover {
    border-color: var(--p-surface-300);
    background: var(--p-surface-50);
}

.dark .employee-mini-card:hover {
    border-color: var(--p-surface-700);
    background: var(--p-surface-800);
}

.emp-avatar {
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 0.75rem;
    background: linear-gradient(135deg, #3b82f6, #6366f1);
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 1rem;
    flex-shrink: 0;
}

.emp-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.emp-name {
    font-weight: 700;
    font-size: 0.875rem;
    color: var(--p-surface-900);
}

.dark .emp-name { color: var(--p-surface-50); }

.emp-position {
    font-size: 0.75rem;
    color: var(--p-surface-500);
}

.emp-salary {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-shrink: 0;
}

.emp-salary-val {
    font-weight: 700;
    font-size: 0.875rem;
    color: #10b981;
    font-variant-numeric: tabular-nums;
    font-family: 'Courier New', monospace;
}

/* ── Empty State ── */
.empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 3rem 2rem;
    text-align: center;
    border: 2px dashed var(--p-surface-200);
    border-radius: 1.25rem;
    background: var(--p-surface-50);
}

.dark .empty-state {
    border-color: var(--p-surface-700);
    background: var(--p-surface-900);
}

.empty-icon-wrap {
    width: 5rem;
    height: 5rem;
    border-radius: 1.25rem;
    background: rgba(59, 130, 246, 0.1);
    color: #3b82f6;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 1rem;
}

.empty-state h3 {
    font-size: 1.125rem;
    font-weight: 700;
    color: var(--p-surface-800);
    margin: 0 0 0.5rem;
}

.dark .empty-state h3 { color: var(--p-surface-100); }

.empty-state p {
    font-size: 0.875rem;
    color: var(--p-surface-500);
    margin: 0 0 1.5rem;
    max-width: 400px;
}

.empty-action-btn {
    display: inline-flex;
    align-items: center;
    padding: 0.625rem 1.5rem;
    border-radius: 0.75rem;
    background: linear-gradient(135deg, #3b82f6, #6366f1);
    color: #fff;
    font-weight: 600;
    font-size: 0.875rem;
    text-decoration: none;
    transition: all 0.2s;
    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

.empty-action-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(59, 130, 246, 0.4);
}

/* ── Responsive ── */
@media (max-width: 768px) {
    .hr-dashboard-page { padding: 1rem; }
    .hr-hero { padding: 1.5rem; }
    .hr-hero-title { font-size: 1.25rem; }
    .kpi-grid { grid-template-columns: 1fr; }
    .quick-actions-grid { grid-template-columns: 1fr 1fr; }
}
</style>
