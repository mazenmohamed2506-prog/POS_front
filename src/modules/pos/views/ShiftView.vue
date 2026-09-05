<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useShiftStore } from "@/modules/pos/stores/shiftStore";
import {
    Clock,
    DoorOpen,
    DoorClosed,
    Banknote,
    AlertTriangle,
    CheckCircle,
    History,
    Eye,
    Search,
    HelpCircle,
    User,
    Calendar,
    ArrowUpRight,
    ArrowDownRight,
    Filter,
    FileText,
    TrendingUp,
    Lock
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const posStore = usePosStore();
const shiftStore = useShiftStore();

// ── Help Drawer State ──
const showHelp = ref(false);

const startingCash = ref(0);
const actualCash = ref(0);
const lastClosedShift = ref(null);
const getShiftDuration = (shift) => {
    if (!shift?.openedAt) return "—";
    const start = new Date(shift.openedAt);
    const end = shift.closedAt ? new Date(shift.closedAt) : new Date();
    const diff = Math.max(0, Math.floor((end - start) / 1000));
    const hours = Math.floor(diff / 3600);
    const minutes = Math.floor((diff % 3600) / 60);
    return `${hours} ساعة ${minutes} دقيقة`;
};

const handleOpenShift = async () => {
    if (startingCash.value < 0) return;
    try {
        await shiftStore.openShift(startingCash.value);
        startingCash.value = 0;
    } catch (err) {
        console.error("Failed to open shift", err);
    }
};

const handleCloseShift = async () => {
    try {
        const closed = await shiftStore.closeShift(actualCash.value);
        if (closed) {
            lastClosedShift.value = closed;
            actualCash.value = 0;
        }
    } catch (err) {
        console.error("Failed to close shift", err);
    }
};

const setQuickCash = (amount, target = 'start') => {
    if (target === 'start') {
        startingCash.value = (startingCash.value || 0) + amount;
    } else {
        actualCash.value = (actualCash.value || 0) + amount;
    }
};

const { t, locale } = useI18n();

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: posStore.settings.currency || "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric",
        hour: "2-digit", minute: "2-digit",
    });
};

const formatTimeOnly = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleTimeString(locale.value === "ar" ? "ar-EG" : "en-US", {
        hour: "2-digit", minute: "2-digit"
    });
};

onMounted(() => {
    shiftStore.fetchCurrentShift();
});

// ── Shift Help Guide Content ──
const shiftHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'إدارة الوردية والدرج النقدي' : 'Cash Drawer & Shift Management',
            icon: Clock,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'فتح الوردية والعهدة الافتتاحية' : 'Opening Shift & Starting Float',
                    desc: isAr ? 'أدخل المبلغ الافتتاحي الموجود في الدرج النقدي عند استلام الوردية.' : 'Enter the opening cash float available in the cash drawer at the start of your shift.'
                },
                {
                    title: isAr ? 'تتبع المبيعات النقدية والإلكترونية' : 'Live Tracking of Cash & Digital Sales',
                    desc: isAr ? 'يتم احتساب المبيعات النقدية تلقائياً وتحديث إجمالي النقد المتوقع في الدرج.' : 'Cash and electronic sales are automatically tracked to calculate expected drawer cash.'
                },
                {
                    title: isAr ? 'تقفيل الوردية وحساب الفروقات' : 'Closing Shift & Variance Calculation',
                    desc: isAr ? 'عند نهاية العمل، قم بعد النقد الفعلي وإدخاله لحساب الفارق (عجز / زيادة / مطابق).' : 'Count the actual cash at shift end to record variances (Shortage / Surplus / Balanced).'
                }
            ]
        }
    ];
});

const shiftHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'لا يمكن إجراء عمليات البيع في شاشة POS دون وجود وردية مفتوحة للكاشير.',
        'يتم حفظ تقرير الوردية مفصلاً ومشاركته مع الإدارة في شاشة سجل كل الورديات.'
    ] : [
        'POS transactions require an active open cashier shift.',
        'Detailed shift closing reports are archived for managerial review in All Shifts.'
    ];
});
</script>

<template>
    <div class="shift-page-container">
        <!-- Header -->
        <header class="shift-header">
            <div class="header-main">
                <div class="header-icon-box">
                    <Clock :size="24" class="text-primary-600 dark:text-primary-400" />
                </div>
                <div>
                    <h1 class="shift-title">{{ $t('shifts.myShift') }}</h1>
                    <p class="shift-subtitle">{{ $t('shifts.title') }}</p>
                </div>
            </div>
            <button class="help-btn" @click="showHelp = true" :title="$t('common.info')">
                <HelpCircle :size="18" />
                <span>{{ $t('common.info') }}</span>
            </button>
        </header>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'الوردية الحالية' : 'Current Shift'"
            :page-subtitle="locale === 'ar' ? 'متابعة الصندوق والعهدة وإغلاق الوردية الحالية' : 'Cash drawer balance, shift tracking, and closing'"
            :page-icon="Clock"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="shiftHelpSections"
            :tips="shiftHelpTips"
        />

        <!-- Layout Wrapper -->
        <div class="shift-grid">
            <!-- Sidebar: Action Panel -->
            <aside class="shift-sidebar">
                <!-- ═══ OPEN SHIFT FORM ═══ -->
                <div v-if="!shiftStore.currentShift" class="shift-card open-card">
                    <div class="card-header border-emerald-100 dark:border-emerald-950 bg-emerald-50/50 dark:bg-emerald-950/20">
                        <div class="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
                            <DoorOpen :size="20" />
                            <span class="font-bold text-base">{{ $t('shifts.openShift') }}</span>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="shift-field">
                            <label class="field-label">{{ $t('shifts.startingCash') }}</label>
                            <InputNumber
                                v-model="startingCash"
                                :min="0"
                                :minFractionDigits="2"
                                :maxFractionDigits="2"
                                fluid
                                placeholder="0.00"
                                class="modern-input"
                            />
                        </div>
                        
                        <!-- Quick Cash Pills -->
                        <div class="quick-cash-row">
                            <button type="button" class="quick-chip" @click="setQuickCash(100, 'start')">+100</button>
                            <button type="button" class="quick-chip" @click="setQuickCash(200, 'start')">+200</button>
                            <button type="button" class="quick-chip" @click="setQuickCash(500, 'start')">+500</button>
                            <button type="button" class="quick-chip danger" @click="startingCash = 0">{{ $t('common.delete') }}</button>
                        </div>

                        <Button
                            :label="$t('shifts.openShift')"
                            icon="pi pi-check"
                            class="w-full mt-4 open-shift-btn"
                            @click="handleOpenShift"
                            :loading="shiftStore.loading"
                        />
                    </div>
                </div>

                <!-- ═══ ACTIVE SHIFT CARD ═══ -->
                <div v-if="shiftStore.currentShift" class="shift-card active-card">
                    <div class="card-header border-green-200 dark:border-green-900 bg-green-50/80 dark:bg-green-950/40 justify-between">
                        <div class="flex items-center gap-2 text-green-700 dark:text-green-400">
                            <Clock :size="18" />
                            <span class="font-bold">{{ $t('shifts.currentShift') }}</span>
                        </div>
                        <div class="active-badge">
                            <span class="pulse-dot"></span>
                            <span>{{ $t('shifts.open') }}</span>
                        </div>
                    </div>
                    <div class="card-body">
                        <div class="active-shift-details">
                            <div class="info-row">
                                <span class="info-label">{{ $t('shifts.cashier') }}:</span>
                                <span class="info-val font-bold text-surface-900 dark:text-surface-50 flex items-center gap-1.5">
                                    <User :size="14" class="text-primary-500" />
                                    {{ shiftStore.currentShift?.cashier }}
                                </span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">وقت الفتح:</span>
                                <span class="info-val dir-ltr font-mono text-xs">
                                    {{ formatTimeOnly(shiftStore.currentShift?.openedAt) }}
                                </span>
                            </div>
                            <div class="info-row">
                                <span class="info-label">مدة الوردية:</span>
                                <span class="info-val font-bold text-primary-600 dark:text-primary-400">
                                    {{ getShiftDuration(shiftStore.currentShift) }}
                                </span>
                            </div>
                            <div class="info-row highlight-box">
                                <span class="info-label">المبلغ الافتتاحي:</span>
                                <span class="info-val font-black text-primary-700 dark:text-primary-300">
                                    {{ formatCurrency(shiftStore.currentShift?.startingCash) }}
                                </span>
                            </div>
                        </div>

                        <div class="shift-close-form">
                            <div class="shift-field">
                                <label class="field-label text-rose-700 dark:text-rose-400">المبلغ الفعلي بالدرج للإغلاق</label>
                                <InputNumber
                                    v-model="actualCash"
                                    :min="0"
                                    :minFractionDigits="2"
                                    :maxFractionDigits="2"
                                    fluid
                                    placeholder="0.00"
                                    class="modern-input"
                                />
                            </div>

                            <div class="quick-cash-row">
                                <button type="button" class="quick-chip" @click="setQuickCash(100, 'actual')">+100</button>
                                <button type="button" class="quick-chip" @click="setQuickCash(500, 'actual')">+500</button>
                                <button type="button" class="quick-chip" @click="setQuickCash(1000, 'actual')">+1000</button>
                                <button type="button" class="quick-chip danger" @click="actualCash = 0">تصفير</button>
                            </div>

                            <Button
                                label="إغلاق الوردية"
                                severity="danger"
                                icon="pi pi-power-off"
                                class="w-full mt-4 close-shift-btn"
                                @click="handleCloseShift"
                                :loading="shiftStore.loading"
                            />
                        </div>
                    </div>
                </div>

                <!-- ═══ LAST CLOSED SUMMARY ═══ -->
                <div v-if="lastClosedShift" class="shift-card summary-card">
                    <div class="card-header border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30">
                        <div class="flex items-center gap-2 text-amber-800 dark:text-amber-300">
                            <Banknote :size="18" />
                            <span class="font-bold">ملخص آخر وردية تم إغلاقها</span>
                        </div>
                    </div>
                    <div class="card-body text-sm space-y-2.5">
                        <div class="flex justify-between items-center">
                            <span class="text-surface-500">المبيعات النقدية:</span>
                            <span class="font-bold text-surface-900 dark:text-surface-100">{{ formatCurrency(lastClosedShift.totalSales) }}</span>
                        </div>
                        <div class="flex justify-between items-center">
                            <span class="text-surface-500">النقد الفعلي:</span>
                            <span class="font-bold text-surface-900 dark:text-surface-100">{{ formatCurrency(lastClosedShift.actualCash) }}</span>
                        </div>
                        <div class="flex justify-between items-center pt-2 border-t border-surface-200 dark:border-surface-800">
                            <span class="font-bold text-surface-700 dark:text-surface-300">الفارق / العجز:</span>
                            <span
                                class="font-black"
                                :class="lastClosedShift.variance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'"
                            >
                                {{ formatCurrency(lastClosedShift.variance) }}
                            </span>
                        </div>
                    </div>
                </div>
            </aside>
        </div>
    </div>
</template>

<style scoped>
/* ═══ Container Layout ═══ */
.shift-page-container {
    padding: 1.75rem;
    display: flex;
    flex-direction: column;
    gap: 1.75rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
    overflow-x: hidden; /* Strict no horizontal scroll on main viewport */
}

@media (max-width: 768px) {
    .shift-page-container {
        padding: 1rem;
        gap: 1.25rem;
    }
}

/* ═══ Header ═══ */
.shift-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    border-bottom: 1px solid var(--p-surface-200);
    padding-bottom: 1.25rem;
}

.dark .shift-header {
    border-color: var(--p-surface-800);
}

.header-main {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.header-icon-box {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3rem;
    height: 3rem;
    border-radius: 1rem;
    background: var(--p-primary-50);
    border: 1px solid var(--p-primary-200);
}

.dark .header-icon-box {
    background: rgba(99, 102, 241, 0.15);
    border-color: rgba(99, 102, 241, 0.3);
}

.shift-title {
    font-size: 1.5rem;
    font-weight: 900;
    color: var(--p-surface-900);
    margin: 0;
    line-height: 1.2;
}

.dark .shift-title {
    color: var(--p-surface-0);
}

.shift-subtitle {
    font-size: 0.85rem;
    color: var(--p-surface-500);
    margin-top: 0.25rem;
}

.help-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.875rem;
    border-radius: 0.75rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    color: var(--p-surface-700);
    font-size: 0.85rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s ease;
}

.dark .help-btn {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    color: var(--p-surface-200);
}

.help-btn:hover {
    background: var(--p-surface-100);
    color: var(--p-primary-600);
}

/* ═══ Main Grid ═══ */
.shift-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1.75rem;
    width: 100%;
}

@media (min-width: 1024px) {
    .shift-grid {
        grid-template-columns: 1fr;
        max-width: 600px;
        margin: 0 auto;
    }
}

.shift-sidebar {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

.shift-main {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    min-width: 0; /* Prevents flex/grid children from causing overflow */
}

/* ═══ Cards General ═══ */
.shift-card {
    border-radius: 1.25rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    box-shadow: 0 4px 20px -5px rgba(0, 0, 0, 0.05);
    overflow: hidden;
    transition: all 0.2s ease;
}

.dark .shift-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: 0 4px 20px -5px rgba(0, 0, 0, 0.3);
}

.card-header {
    display: flex;
    align-items: center;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-200);
}

.dark .card-header {
    border-color: var(--p-surface-800);
}

.card-body {
    padding: 1.25rem;
}

/* ═══ Active Shift Specifics ═══ */
.active-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: #dcfce7;
    color: #15803d;
    padding: 0.25rem 0.625rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 800;
}

.dark .active-badge {
    background: rgba(34, 197, 94, 0.2);
    color: #4ade80;
}

.pulse-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background-color: #22c55e;
    animation: active-pulse 1.8s infinite ease-in-out;
}

@keyframes active-pulse {
    0%, 100% { transform: scale(0.85); opacity: 0.6; }
    50% { transform: scale(1.2); opacity: 1; }
}

.active-shift-details {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.875rem;
}

.info-label {
    color: var(--p-surface-500);
    font-weight: 600;
}

.highlight-box {
    background: var(--p-surface-50);
    padding: 0.75rem 1rem;
    border-radius: 0.75rem;
    border: 1px solid var(--p-surface-200);
    margin-top: 0.25rem;
}

.dark .highlight-box {
    background: var(--p-surface-950);
    border-color: var(--p-surface-800);
}

.shift-close-form {
    margin-top: 1.25rem;
    padding-top: 1.25rem;
    border-top: 1px dashed var(--p-surface-200);
}

.dark .shift-close-form {
    border-color: var(--p-surface-800);
}

/* Quick Cash Pills */
.quick-cash-row {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.75rem;
}

.quick-chip {
    flex: 1;
    padding: 0.35rem 0.5rem;
    border-radius: 0.5rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--p-surface-700);
    cursor: pointer;
    transition: all 0.15s ease;
}

.dark .quick-chip {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-200);
}

.quick-chip:hover {
    background: var(--p-primary-500);
    color: #ffffff;
    border-color: var(--p-primary-500);
}

.quick-chip.danger:hover {
    background: var(--p-red-500, #ef4444);
    color: #ffffff;
    border-color: var(--p-red-500, #ef4444);
}

/* ═══ Metrics Grid ═══ */
.metrics-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 1.25rem;
}

.metric-card {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: 1.25rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    box-shadow: 0 4px 15px -5px rgba(0, 0, 0, 0.03);
}

.dark .metric-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.metric-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.875rem;
    flex-shrink: 0;
}

.metric-icon.purple {
    background: #f3e8ff;
    color: #9333ea;
}
.dark .metric-icon.purple {
    background: rgba(147, 51, 234, 0.2);
    color: #c084fc;
}

.metric-icon.green {
    background: #dcfce7;
    color: #16a34a;
}
.dark .metric-icon.green {
    background: rgba(22, 163, 74, 0.2);
    color: #4ade80;
}

.metric-icon.amber {
    background: #fef3c7;
    color: #d97706;
}
.dark .metric-icon.amber {
    background: rgba(217, 119, 6, 0.2);
    color: #fbbf24;
}

.metric-content {
    display: flex;
    flex-direction: column;
}

.metric-label {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--p-surface-500);
}

.metric-val {
    font-size: 1.25rem;
    font-weight: 900;
    color: var(--p-surface-900);
}

.dark .metric-val {
    color: var(--p-surface-0);
}

/* ═══ Table Card & Toolbar ═══ */
.history-card {
    display: flex;
    flex-direction: column;
}

.table-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
    padding: 1.25rem;
    border-bottom: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
}

.dark .table-toolbar {
    background: var(--p-surface-950);
    border-color: var(--p-surface-800);
}

.toolbar-title {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    font-weight: 800;
    font-size: 1.05rem;
    color: var(--p-surface-800);
}

.dark .toolbar-title {
    color: var(--p-surface-100);
}

.badge-count {
    background: var(--p-primary-100);
    color: var(--p-primary-700);
    padding: 0.15rem 0.5rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 800;
}

.dark .badge-count {
    background: rgba(99, 102, 241, 0.2);
    color: var(--p-primary-300);
}

.toolbar-actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
}

/* Status Filter Pills */
.status-filter-pills {
    display: flex;
    background: var(--p-surface-200);
    padding: 0.2rem;
    border-radius: 0.625rem;
}

.dark .status-filter-pills {
    background: var(--p-surface-800);
}

.pill-btn {
    padding: 0.35rem 0.75rem;
    border: none;
    background: transparent;
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--p-surface-600);
    border-radius: 0.5rem;
    cursor: pointer;
    transition: all 0.15s ease;
}

.dark .pill-btn {
    color: var(--p-surface-400);
}

.pill-btn.active {
    background: var(--p-surface-0);
    color: var(--p-surface-900);
    box-shadow: 0 2px 5px rgba(0, 0, 0, 0.1);
}

.dark .pill-btn.active {
    background: var(--p-surface-700);
    color: var(--p-surface-0);
}

.search-box {
    position: relative;
}

.search-box-icon {
    position: absolute;
    right: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--p-surface-400);
    pointer-events: none;
}

.search-box-input {
    padding: 0.4rem 2.25rem 0.4rem 0.75rem;
    border-radius: 0.625rem;
    border: 1px solid var(--p-surface-300);
    background: var(--p-surface-0);
    font-size: 0.85rem;
    color: var(--p-surface-800);
    outline: none;
    transition: all 0.15s ease;
    width: 170px;
}

.dark .search-box-input {
    background: var(--p-surface-900);
    border-color: var(--p-surface-700);
    color: var(--p-surface-100);
}

.search-box-input:focus {
    border-color: var(--p-primary-500);
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
}

/* ═══ Compact Table Styling (Strict No-Horizontal Scroll) ═══ */
.table-wrapper {
    width: 100%;
    overflow-x: auto; /* Fallback for extreme narrow viewports */
}

.compact-table {
    width: 100%;
    border-collapse: collapse;
    text-align: right;
    font-size: 0.875rem;
}

.compact-table th {
    padding: 0.875rem 1rem;
    background: var(--p-surface-100);
    color: var(--p-surface-600);
    font-weight: 700;
    font-size: 0.8rem;
    border-bottom: 1px solid var(--p-surface-200);
}

.dark .compact-table th {
    background: var(--p-surface-950);
    color: var(--p-surface-400);
    border-color: var(--p-surface-800);
}

.compact-table td {
    padding: 0.875rem 1rem;
    border-bottom: 1px solid var(--p-surface-150);
    vertical-align: middle;
}

.dark .compact-table td {
    border-color: var(--p-surface-850);
}

.table-row-hover:hover {
    background: var(--p-surface-50);
}

.dark .table-row-hover:hover {
    background: var(--p-surface-850);
}

/* Cashier Cell */
.cashier-cell {
    display: flex;
    align-items: center;
    gap: 0.625rem;
}

.avatar-mini {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: var(--p-primary-100);
    color: var(--p-primary-700);
    font-weight: 800;
    font-size: 0.8rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.dark .avatar-mini {
    background: rgba(99, 102, 241, 0.25);
    color: var(--p-primary-300);
}

.cashier-name {
    font-weight: 700;
    color: var(--p-surface-900);
}

.dark .cashier-name {
    color: var(--p-surface-100);
}

.date-cell {
    display: flex;
    flex-direction: column;
}

.main-date {
    font-weight: 600;
    color: var(--p-surface-800);
}

.dark .main-date {
    color: var(--p-surface-200);
}

/* Variance Tag */
.variance-tag {
    display: inline-block;
    padding: 0.2rem 0.6rem;
    border-radius: 0.5rem;
    font-weight: 800;
    font-size: 0.8rem;
}

.variance-tag.pos {
    background: #dcfce7;
    color: #15803d;
}

.dark .variance-tag.pos {
    background: rgba(34, 197, 94, 0.2);
    color: #4ade80;
}

.variance-tag.neg {
    background: #ffe4e6;
    color: #be123c;
}

.dark .variance-tag.neg {
    background: rgba(225, 29, 72, 0.2);
    color: #fb7185;
}

/* Status Chip */
.status-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.2rem 0.6rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 700;
}

.status-open {
    background: #dcfce7;
    color: #166534;
}

.dark .status-open {
    background: rgba(34, 197, 94, 0.15);
    color: #4ade80;
}

.status-closed {
    background: var(--p-surface-200);
    color: var(--p-surface-700);
}

.dark .status-closed {
    background: var(--p-surface-800);
    color: var(--p-surface-300);
}

.chip-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background-color: currentColor;
}

/* Detail Button */
.detail-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    color: var(--p-surface-600);
    cursor: pointer;
    transition: all 0.15s ease;
}

.dark .detail-icon-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}

.detail-icon-btn:hover {
    background: var(--p-primary-500);
    color: #ffffff;
    border-color: var(--p-primary-500);
}

/* ═══ Modal Details Styling ═══ */
.shift-detail-modal {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.modal-top-card {
    padding: 1rem 1.25rem;
    border-radius: 0.875rem;
    background: var(--p-surface-100);
    border: 1px solid var(--p-surface-200);
}

.dark .modal-top-card {
    background: var(--p-surface-950);
    border-color: var(--p-surface-800);
}

.cashier-avatar-large {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 50%;
    background: var(--p-primary-500);
    color: #ffffff;
    font-size: 1.25rem;
    font-weight: 900;
    display: flex;
    align-items: center;
    justify-content: center;
}

.detail-block {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.block-title {
    font-size: 0.875rem;
    font-weight: 800;
    color: var(--p-surface-700);
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin: 0;
}

.dark .block-title {
    color: var(--p-surface-300);
}

.detail-grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
}

.detail-box {
    padding: 0.75rem;
    border-radius: 0.75rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-200);
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.dark .detail-box {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.detail-box.highlight {
    background: var(--p-primary-50);
    border-color: var(--p-primary-200);
}

.dark .detail-box.highlight {
    background: rgba(99, 102, 241, 0.15);
    border-color: rgba(99, 102, 241, 0.3);
}

.box-label {
    font-size: 0.75rem;
    color: var(--p-surface-500);
    font-weight: 600;
}

.box-val {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--p-surface-900);
}

.dark .box-val {
    color: var(--p-surface-100);
}

/* Ledger List */
.ledger-list {
    display: flex;
    flex-direction: column;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    overflow: hidden;
}

.dark .ledger-list {
    border-color: var(--p-surface-800);
}

.ledger-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    font-size: 0.875rem;
    border-bottom: 1px solid var(--p-surface-150);
    background: var(--p-surface-0);
}

.dark .ledger-row {
    background: var(--p-surface-900);
    border-color: var(--p-surface-850);
}

.ledger-row:last-child {
    border-bottom: none;
}

.total-expected {
    background: var(--p-surface-100);
}

.dark .total-expected {
    background: var(--p-surface-950);
}
</style>
