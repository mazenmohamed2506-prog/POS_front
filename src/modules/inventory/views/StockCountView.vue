<script setup>
import { ref, onMounted, computed, nextTick, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useStockCountStore } from "@/modules/inventory/stores/stockCountStore";
import { validateDateRange } from "@/utilities/functions";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useReportStore } from "@/modules/analytics/stores/reportStore";
import {
    ClipboardList, Plus, Search, Eye, CheckCircle, Save, X, ArrowLeft,
    ArrowRight, HelpCircle, FileText, List, Printer, Download, RefreshCw, Clock,
    Trash2, Copy, Filter, CheckCircle2, AlertTriangle, AlertCircle, Package
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { useToastStore } from "@/stores/base/toastStore";
import { useConfirmStore } from "@/stores/base/confirmStore";
import { useBusinessContext } from "@/composables/useBusinessContext";

const { stockCountLabels, isPharmacy } = useBusinessContext();

const stockCountStore = useStockCountStore();
const posStore = usePosStore();
const toastStore = useToastStore();
const confirmStore = useConfirmStore();
const reportStore = useReportStore();

const canManageStock = computed(() => {
    const hasWritePermission = posStore.pages?.includes("/stock-count/write");
    const r = (
        posStore.role || 
        posStore.user?.role || 
        localStorage.getItem("posRole") || 
        localStorage.getItem("role") || 
        ""
    ).toString().toLowerCase();

    return ["manager", "admin", "المدير"].includes(r) || hasWritePermission;
});

const reportForm = ref({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
});

watch(() => [reportForm.value.startDate, reportForm.value.endDate], ([start, end], [oldStart, oldEnd]) => {
    if (start && end && !validateDateRange(start, end)) {
        if (start !== oldStart) {
            reportForm.value.startDate = oldStart || end;
        } else if (end !== oldEnd) {
            reportForm.value.endDate = oldEnd || start;
        }
    }
});

const generateReport = () => {
    if (!validateDateRange(reportForm.value.startDate, reportForm.value.endDate)) {
        return;
    }
    reportStore.fetchStockCountsReport({
        startDate: new Date(reportForm.value.startDate).toISOString(),
        endDate: new Date(reportForm.value.endDate + 'T23:59:59').toISOString()
    });
};

// ── Stock Count Report Helpers ──
const isPrintingReport = ref(false);
const reportSearchQuery = ref("");

const reportItems = computed(() => {
    const data = reportStore.stockCountsData;
    if (!data) return [];
    if (Array.isArray(data)) return data;
    return data.items || data.stockCounts || data.sessions || data.records || [];
});

const filteredReportItems = computed(() => {
    const q = reportSearchQuery.value.trim().toLowerCase();
    if (!q) return reportItems.value;
    return reportItems.value.filter(item =>
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.notes && item.notes.toLowerCase().includes(q)) ||
        (item.status && item.status.toLowerCase().includes(q))
    );
});

const reportSummary = computed(() => {
    const data = reportStore.stockCountsData;
    const items = reportItems.value;

    const totalSessions = items.length || (data && data.totalSessions) || 0;
    const completedSessions = items.filter(i => (i.status === 'COMPLETED' || i.status === 'مكتمل')).length;
    const inProgressSessions = totalSessions - completedSessions;

    return { totalSessions, completedSessions, inProgressSessions };
});

const getStockCountStatusLabel = (status) => {
    switch (status) {
        case "COMPLETED": return "مكتمل ومطبق";
        case "IN_PROGRESS": return "قيد الإجراء";
        default: return status || "معلق";
    }
};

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

    let csvContent = "\uFEFFاسم جلسة الجرد,تاريخ الجلسة,الحالة,ملاحظات\n";
    items.forEach(item => {
        const name = `"${(item.name || '').replace(/"/g, '""')}"`;
        const date = item.countDate ? new Date(item.countDate).toLocaleDateString('ar-EG') : '';
        const status = `"${getStockCountStatusLabel(item.status)}"`;
        const notes = `"${(item.notes || '').replace(/"/g, '""')}"`;
        csvContent += `${name},${date},${status},${notes}\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `تقرير_جرد_المخزون_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

const showHelp = ref(false);

const filters = ref({ global: { value: "", matchMode: "contains" } });

// Main View State
const currentView = ref('list'); // 'list' | 'detail'

// Dialogs
const showNewSessionDialog = ref(false);
const sessionForm = ref({
    title: "",
    countDate: new Date().toISOString().split('T')[0],
    notes: ""
});

onMounted(() => {
    stockCountStore.fetchSessions();
    generateReport();
});

const openNewSession = () => {
    sessionForm.value = {
        title: `جرد دوري ${new Date().toLocaleDateString('ar-EG')}`,
        countDate: new Date().toISOString().split('T')[0],
        notes: ""
    };
    showNewSessionDialog.value = true;
};

const createSession = async () => {
    try {
        const payload = {
            ...sessionForm.value,
            countDate: new Date(sessionForm.value.countDate).toISOString()
        };
        const newSession = await stockCountStore.createSession(payload);
        showNewSessionDialog.value = false;
        openSessionDetails(newSession.id);
    } catch {
        // Handled in store
    }
};

const openSessionDetails = async (id) => {
    try {
        await stockCountStore.fetchSessionById(id);
        currentView.value = 'detail';
        // Initialize counted quantities if they exist
        countedItemsMap.value = {};
        countedFullUnitsMap.value = {};
        countedOpenedSubUnitsMap.value = {};
        if (stockCountStore.currentSession?.items) {
            stockCountStore.currentSession.items.forEach(item => {
                countedItemsMap.value[item.productId] = item.countedQuantity !== null ? item.countedQuantity : item.expectedQuantity;
                countedFullUnitsMap.value[item.productId] = item.countedFullUnits !== null ? item.countedFullUnits : (item.systemFullUnits ?? item.expectedQuantity);
                countedOpenedSubUnitsMap.value[item.productId] = item.countedOpenedSubUnits !== null ? item.countedOpenedSubUnits : (item.systemOpenedSubUnits ?? 0);
            });
        }
    } catch {
        // Handled in store
    }
};

const backToList = () => {
    currentView.value = 'list';
    stockCountStore.currentSession = null;
    stockCountStore.fetchSessions();
};

// Details view state
const countedItemsMap = ref({});
const countedFullUnitsMap = ref({});
const countedOpenedSubUnitsMap = ref({});
const detailFilters = ref({ global: { value: "", matchMode: "contains" } });
const sessionVarianceFilter = ref("all"); // "all" | "missing" | "extra" | "matched"
const isPrintingWorksheet = ref(false);
const isPrintingSessionDetail = ref(false);

const filteredSessionItems = computed(() => {
    const session = stockCountStore.currentSession;
    if (!session || !session.items) return [];

    const q = (detailFilters.value.global.value || "").trim().toLowerCase();
    const isOngoing = session.status === 'ONGOING';

    return session.items.filter(item => {
        const matchesQuery = !q ||
            (item.productName && item.productName.toLowerCase().includes(q)) ||
            (item.productSku && item.productSku.toLowerCase().includes(q));

        if (!matchesQuery) return false;

        const counted = isOngoing ? (countedItemsMap.value[item.productId] ?? item.expectedQuantity) : item.countedQuantity;
        const diff = isOngoing ? (counted - item.expectedQuantity) : item.variance;

        if (sessionVarianceFilter.value === 'missing') return diff < 0;
        if (sessionVarianceFilter.value === 'extra') return diff > 0;
        if (sessionVarianceFilter.value === 'matched') return diff === 0;
        return true;
    });
});

const currentSessionSummary = computed(() => {
    const session = stockCountStore.currentSession;
    if (!session || !session.items) {
        return { totalItems: 0, matched: 0, missing: 0, extra: 0, totalMissingQty: 0, totalExtraQty: 0 };
    }

    const isOngoing = session.status === 'ONGOING';
    let matched = 0, missing = 0, extra = 0, totalMissingQty = 0, totalExtraQty = 0;

    session.items.forEach(item => {
        const counted = isOngoing ? (countedItemsMap.value[item.productId] ?? item.expectedQuantity) : item.countedQuantity;
        const diff = isOngoing ? (counted - item.expectedQuantity) : item.variance;

        if (diff === 0) matched++;
        else if (diff < 0) {
            missing++;
            totalMissingQty += Math.abs(diff);
        } else {
            extra++;
            totalExtraQty += diff;
        }
    });

    return {
        totalItems: session.items.length,
        matched,
        missing,
        extra,
        totalMissingQty,
        totalExtraQty
    };
});

const copyExpectedToCounted = () => {
    if (!stockCountStore.currentSession?.items) return;
    stockCountStore.currentSession.items.forEach(item => {
        countedItemsMap.value[item.productId] = item.expectedQuantity;
    });
    toastStore.addSuccessToast("تم نسخ الكميات الدفترية إلى الجرد الفعلي بنجاح");
};

const deleteSession = (id) => {
    confirmStore.confirmDelete({
        title: "حذف جلسة الجرد",
        message: "هل أنت متأكد من حذف جلسة الجرد هذه؟ لا يمكن التراجع عن هذه الخطوة.",
        confirmText: "نعم، حذف الجلسة",
        onConfirm: async () => {
            try {
                await stockCountStore.deleteSession(id);
                if (currentView.value === 'detail') {
                    backToList();
                }
            } catch {
                // Handled
            }
        }
    });
};

const printSession = async (isWorksheet = false) => {
    isPrintingWorksheet.value = isWorksheet;
    isPrintingSessionDetail.value = !isWorksheet;
    await nextTick();
    setTimeout(() => {
        window.print();
        setTimeout(() => {
            isPrintingWorksheet.value = false;
            isPrintingSessionDetail.value = false;
        }, 500);
    }, 150);
};

const exportSessionCsv = () => {
    const session = stockCountStore.currentSession;
    if (!session || !session.items) return;

    let csvContent = "\uFEFFاسم المنتج,رمز SKU,الكمية الدفترية,الجرد الفعلي,الفرق,الحالة\n";
    const isOngoing = session.status === 'ONGOING';

    session.items.forEach(item => {
        const pName = `"${(item.productName || '').replace(/"/g, '""')}"`;
        const sku = `"${(item.productSku || '').replace(/"/g, '""')}"`;
        const exp = item.expectedQuantity;
        const counted = isOngoing ? (countedItemsMap.value[item.productId] ?? item.expectedQuantity) : item.countedQuantity;
        const diff = isOngoing ? (counted - exp) : item.variance;
        const status = diff === 0 ? "مطابق" : diff < 0 ? "عجز" : "زيادة";
        csvContent += `${pName},${sku},${exp},${counted},${diff},"${status}"\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `جلسة_جرد_${session.sessionNumber || session.id}_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

const saveProgress = async (showToast = true) => {
    if (!stockCountStore.currentSession) return;
    try {
        const items = Object.keys(countedItemsMap.value).map(productId => {
            const pId = parseInt(productId);
            const item = stockCountStore.currentSession.items?.find(i => i.productId === pId);
            if (item && item.hasSubUnits) {
                const full = countedFullUnitsMap.value[pId] ?? item.systemFullUnits;
                const sub = countedOpenedSubUnitsMap.value[pId] ?? item.systemOpenedSubUnits;
                return {
                    productId: pId,
                    countedFullUnits: full,
                    countedOpenedSubUnits: sub,
                    countedQuantity: full + (item.subUnitsPerPack > 0 ? (sub / item.subUnitsPerPack) : 0)
                };
            }
            return {
                productId: pId,
                countedQuantity: countedItemsMap.value[pId]
            };
        });
        await stockCountStore.updateSessionItems(stockCountStore.currentSession.id, items, showToast);
    } catch {
        // Handled
    }
};

const completeSession = () => {
    if (!stockCountStore.currentSession) return;
    confirmStore.open({
        title: "إنهاء جلسة الجرد",
        message: "هل أنت متأكد من إنهاء جلسة الجرد وتطبيق الفروقات على المخزون؟ لا يمكن التراجع عن هذه الخطوة.",
        confirmText: "نعم، إنهاء وتطبيق الفروقات",
        isActivate: true,
        onConfirm: async () => {
            try {
                await saveProgress(false); // save current values first silently
                await stockCountStore.completeSession(stockCountStore.currentSession.id);
            } catch {
                // Handled
            }
        }
    });
};

const { t, locale } = useI18n();

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric"
    });
};

const getStatusConfig = (status) => {
    if (status === 'ONGOING') return { label: locale.value === 'ar' ? 'جاري العمل' : 'In Progress', class: 'status-warning' };
    if (status === 'COMPLETED') return { label: locale.value === 'ar' ? 'مكتمل ومطبق' : 'Completed', class: 'status-success' };
    return { label: status, class: 'status-info' };
};

// ── Stock Count Help Guide Content ──
const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'جلسات الجرد والتسوية المخزنية' : 'Stock Count Sessions & Reconciliation',
            icon: ClipboardList,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'بدء جلسة جرد جديدة' : 'Starting a Count Session',
                    desc: isAr ? 'ابدأ جلسة جرد للمخزن بالكامل أو لقسم/تصنيف محدد لتجميد الأرصدة الدفترية للمطابقة.' : 'Start a full or category-specific count session to snapshot expected quantities.'
                },
                {
                    title: isAr ? 'تسجيل الكميات الفعلية وحساب الفروقات' : 'Counting & Variance Calculation',
                    desc: isAr ? 'أدخل الكميات الفعلية المحصورة؛ يقوم النظام آلياً بحساب الفائض أو العجز في كل صنف.' : 'Enter physical counts; the system computes surplus or deficit per item automatically.'
                },
                {
                    title: isAr ? 'اعتماد وتسوية المخزون (Complete)' : 'Settlement & Inventory Adjustment',
                    desc: isAr ? 'عند الضغط على إنهاء الجرد، يتم تحديث رصيد المخزون الفعلي في النظام وتسجيل قيود التسوية.' : 'Completing the session updates the live stock balance and creates audit adjustment logs.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك حفظ تقدم الجرد كمسودة والعودة لإكماله في أي وقت قبل الاعتماد النهائي.',
        'استخدم زر (نسخ الدفتري إلى الفعلي) في حال مطابقة أغلب الأصناف لتسريع إدخال الفروقات فقط.'
    ] : [
        'Save session progress as draft anytime and resume counting before final settlement.',
        'Use (Copy Expected to Counted) to pre-fill matching items and only modify variances.'
    ];
});
</script>

<template>
    <div class="stockcount-page">
        <!-- List View -->
        <div v-if="currentView === 'list'">
            <div class="page-header no-print">
                <div class="flex items-center gap-3">
                    <div class="header-icon-wrap">
                        <ClipboardList :size="28" class="text-primary-500" />
                    </div>
                    <div>
                        <h1 class="page-title">{{ stockCountLabels.title }}</h1>
                        <p class="page-subtitle">{{ stockCountLabels.subtitle }}</p>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <button class="help-icon-btn" @click="showHelp = true" :title="$t('common.info')">
                        <HelpCircle :size="18" />
                    </button>
                    <Button :label="$t('stockCount.newSession')" @click="openNewSession" v-if="canManageStock">
                        <template #icon>
                            <Plus :size="18" />
                        </template>
                    </Button>
                </div>
            </div>

            <!-- Help Drawer -->
            <HelpDrawer
                v-model="showHelp"
                :page-title="locale === 'ar' ? 'جرد وتسوية المخزون' : 'Stock Count & Inventory Audits'"
                :page-subtitle="locale === 'ar' ? 'جلسات الجرد الفعلي ومطابقتها مع رصيد النظام' : 'Physical count sessions, variance reconciliation, and stock settlements'"
                :page-icon="ClipboardList"
                header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
                :sections="helpSections"
                :tips="helpTips"
            />
                :tips="helpTips"
            />

            <Tabs value="data">
                <TabList class="no-print">
                    <Tab value="data"><List class="inline-block me-2" :size="16" />{{ locale === 'ar' ? 'جلسات الجرد' : 'Count Sessions' }}</Tab>
                    <Tab value="report"><FileText class="inline-block me-2" :size="16" />{{ locale === 'ar' ? 'تقرير الجرد' : 'Count Report' }}</Tab>
                </TabList>
                
                <TabPanels>
                    <TabPanel value="data" class="px-0 py-4">
                        <!-- Table Container Card -->
                        <div class="content-card">
                            <div class="filter-bar">
                                <div class="relative w-full max-w-xs">
                                    <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                    <InputText
                                        v-model="filters.global.value"
                                        :placeholder="locale === 'ar' ? 'بحث في الجلسات...' : 'Search sessions...'"
                                        class="ps-9 w-full"
                                        size="small"
                                    />
                                </div>
                            </div>

                            <DataTable
                                :value="stockCountStore.sessions"
                                :loading="stockCountStore.isLoading"
                                paginator
                                :rows="10"
                                v-model:filters="filters"
                                :globalFilterFields="['title', 'status', 'sessionNumber']"
                                :emptyMessage="$t('common.noData')"
                                stripedRows
                                removableSort
                                class="main-table"
                            >
                                <Column field="id" header="#" sortable style="width: 80px">
                                    <template #body="{ data }"><span class="font-mono text-surface-400">{{ data.sessionNumber || data.id }}</span></template>
                                </Column>
                                <Column field="title" :header="locale === 'ar' ? 'العنوان' : 'Title'" sortable></Column>
                                <Column field="countDate" :header="$t('common.date')" sortable>
                                    <template #body="{ data }"><span class="font-mono">{{ formatDate(data.countDate) }}</span></template>
                                </Column>
                                <Column field="status" :header="$t('common.status')" sortable>
                                    <template #body="{ data }">
                                        <span class="status-chip" :class="getStatusConfig(data.status).class">
                                            {{ getStatusConfig(data.status).label }}
                                        </span>
                                    </template>
                                </Column>
                                <Column field="notes" :header="$t('common.notes')"></Column>
                                <Column :header="$t('common.actions')" style="width: 170px; text-align: center">
                                    <template #body="{ data }">
                                        <div class="flex items-center justify-center gap-1.5">
                                            <Button :label="locale === 'ar' ? 'عرض' : 'View'" outlined severity="info" size="small" class="cursor-pointer" @click="openSessionDetails(data.id)" :title="$t('common.details')">
                                                <template #icon>
                                                    <Eye :size="14" class="me-1" />
                                                </template>
                                            </Button>
                                            <Button v-if="data.status !== 'COMPLETED' && canManageStock" :label="$t('common.delete')" outlined severity="danger" size="small" class="cursor-pointer" @click="deleteSession(data.id)" :title="$t('common.delete')">
                                                <template #icon>
                                                    <Trash2 :size="14" class="me-1" />
                                                </template>
                                            </Button>
                                        </div>
                                    </template>
                                </Column>
                            </DataTable>
                        </div>
                    </TabPanel>

                    <TabPanel value="report" class="px-0 py-4">
                        <!-- Report Controls Card -->
                        <div class="content-card no-print p-4 mb-4">
                            <div class="flex flex-col md:flex-row items-end justify-between gap-4">
                                <div class="flex flex-col md:flex-row items-end gap-4 flex-1">
                                    <div class="flex-1 w-full">
                                        <label class="font-bold block mb-2 text-sm text-surface-700 dark:text-surface-300">{{ $t('common.from') }}</label>
                                        <InputText type="date" v-model="reportForm.startDate" class="w-full" size="small" />
                                    </div>
                                    <div class="flex-1 w-full">
                                        <label class="font-bold block mb-2 text-sm text-surface-700 dark:text-surface-300">{{ $t('common.to') }}</label>
                                        <InputText type="date" v-model="reportForm.endDate" class="w-full" size="small" />
                                    </div>
                                    <Button :label="locale === 'ar' ? 'توليد التقرير' : 'Generate Report'" @click="generateReport" :loading="reportStore.isLoading">
                                        <template #icon><RefreshCw :size="16" class="me-1" /></template>
                                    </Button>
                                </div>

                                <div v-if="reportStore.stockCountsData" class="flex items-center gap-2">
                                    <Button :label="$t('common.print')" severity="secondary" outlined size="small" @click="printReport">
                                        <template #icon><Printer :size="16" class="me-1" /></template>
                                    </Button>
                                    <Button :label="locale === 'ar' ? 'تصدير CSV' : 'Export CSV'" severity="secondary" outlined size="small" @click="exportReportCsv">
                                        <template #icon><Download :size="16" class="me-1" /></template>
                                    </Button>
                                </div>
                            </div>
                        </div>

                        <div v-if="reportStore.stockCountsData">
                            <!-- Printable Official Header -->
                            <div class="print-official-header">
                                <div class="print-header-content">
                                    <div class="print-header-brand">
                                        <h2>{{ locale === 'ar' ? 'تقرير جلسات وجرد المخزون' : 'Stock Count Sessions Report' }}</h2>
                                        <p>{{ locale === 'ar' ? 'نظام إدارة المبيعات والمخازن (POS System)' : 'Sales & Inventory Management System' }}</p>
                                    </div>
                                    <div class="print-header-meta font-mono">
                                        <p><span>{{ locale === 'ar' ? 'الفترة:' : 'Period:' }}</span> {{ reportForm.startDate }} {{ locale === 'ar' ? 'إلى' : 'to' }} {{ reportForm.endDate }}</p>
                                        <p><span>{{ locale === 'ar' ? 'تاريخ الطباعة:' : 'Print Date:' }}</span> {{ formatDate(new Date()) }}</p>
                                    </div>
                                </div>
                            </div>

                            <!-- KPI Summary Cards -->
                            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                                <div class="content-card p-4 flex items-center gap-3 border-s-4 border-s-blue-500">
                                    <div class="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center flex-shrink-0">
                                        <ClipboardList :size="20" />
                                    </div>
                                    <div>
                                        <span class="text-xs font-medium text-surface-500 block">{{ locale === 'ar' ? 'إجمالي جلسات الجرد' : 'Total Count Sessions' }}</span>
                                        <span class="text-lg font-bold text-blue-600 font-mono">{{ reportSummary.totalSessions }} {{ locale === 'ar' ? 'جلسة' : 'sessions' }}</span>
                                    </div>
                                </div>

                                <div class="content-card p-4 flex items-center gap-3 border-s-4 border-s-emerald-500">
                                    <div class="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center flex-shrink-0">
                                        <CheckCircle :size="20" />
                                    </div>
                                    <div>
                                        <span class="text-xs font-medium text-surface-500 block">{{ locale === 'ar' ? 'جلسات مكتملة ومطبقة' : 'Completed Sessions' }}</span>
                                        <span class="text-lg font-bold text-emerald-600 font-mono">{{ reportSummary.completedSessions }} {{ locale === 'ar' ? 'جلسة' : 'sessions' }}</span>
                                    </div>
                                </div>

                                <div class="content-card p-4 flex items-center gap-3 border-s-4 border-s-amber-500">
                                    <div class="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center flex-shrink-0">
                                        <Clock :size="20" />
                                    </div>
                                    <div>
                                        <span class="text-xs font-medium text-surface-500 block">{{ locale === 'ar' ? 'جلسات قيد الإجراء / معلقة' : 'In Progress Sessions' }}</span>
                                        <span class="text-lg font-bold text-amber-600 font-mono">{{ reportSummary.inProgressSessions }} {{ locale === 'ar' ? 'جلسة' : 'sessions' }}</span>
                                    </div>
                                </div>
                            </div>

                            <!-- Report DataTable Card -->
                            <div class="content-card p-4">
                                <div class="flex justify-between items-center mb-4 no-print">
                                    <div class="relative flex-1 max-w-sm">
                                        <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                        <InputText v-model="reportSearchQuery" :placeholder="locale === 'ar' ? 'بحث باسم الجلسة أو الملاحظات...' : 'Search session name or notes...'" class="ps-9 w-full" size="small" />
                                    </div>
                                    <div class="text-sm font-semibold text-surface-600 dark:text-surface-400 font-mono">
                                        {{ locale === 'ar' ? 'عدد السجلات:' : 'Total Records:' }} {{ filteredReportItems.length }}
                                    </div>
                                </div>

                                <DataTable
                                    :value="filteredReportItems"
                                    :paginator="!isPrintingReport"
                                    :rows="isPrintingReport ? 999999 : 10"
                                    stripedRows
                                    removableSort
                                >
                                    <Column field="name" :header="locale === 'ar' ? 'عنوان الجلسة' : 'Session Title'" sortable style="width: 30%">
                                        <template #body="{ data }">
                                            <div class="flex items-center gap-2">
                                                <ClipboardList :size="16" class="text-surface-400" />
                                                <span class="font-semibold text-surface-900 dark:text-surface-100 text-sm">
                                                    {{ data.name || (locale === 'ar' ? 'جلسة جرد' : 'Count Session') }}
                                                </span>
                                            </div>
                                        </template>
                                    </Column>

                                    <Column field="countDate" :header="locale === 'ar' ? 'تاريخ الجلسة' : 'Session Date'" sortable style="width: 25%">
                                        <template #body="{ data }">
                                            <span class="font-mono">{{ data.countDate ? formatDate(data.countDate) : '—' }}</span>
                                        </template>
                                    </Column>

                                    <Column field="status" :header="$t('common.status')" sortable style="width: 20%">
                                        <template #body="{ data }">
                                            <span
                                                class="px-2.5 py-1 rounded-full text-xs font-bold border"
                                                :class="(data.status === 'COMPLETED' || data.status === 'مكتمل')
                                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200'
                                                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200'"
                                            >
                                                {{ getStockCountStatusLabel(data.status) }}
                                            </span>
                                        </template>
                                    </Column>

                                    <Column field="notes" :header="$t('common.notes')" style="width: 25%">
                                        <template #body="{ data }">
                                            <span class="text-xs text-surface-500">{{ data.notes || '—' }}</span>
                                        </template>
                                    </Column>
                                </DataTable>
                            </div>
                        </div>
                        <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                            <FileText :size="48" class="text-surface-300 mx-auto mb-4" />
                            <p class="text-surface-500">{{ locale === 'ar' ? 'قم بتحديد الفترة الزمنية واضغط على توليد التقرير لعرض النتائج.' : 'Select date range and click Generate Report to view results.' }}</p>
                        </div>
                    </TabPanel>
                </TabPanels>
            </Tabs>
        </div>

        <!-- Detail View -->
        <div v-else-if="currentView === 'detail' && stockCountStore.currentSession">
            <!-- Header -->
            <div class="page-header no-print">
                <div class="flex items-center gap-3">
                    <Button :label="$t('common.back')" outlined severity="secondary" size="small" @click="backToList" :title="$t('common.back')">
                        <template #icon><ArrowRight :size="16" class="me-1" /></template>
                    </Button>
                    <div>
                        <div class="flex items-center gap-2">
                            <h1 class="page-title">{{ stockCountStore.currentSession.title }}</h1>
                            <span class="font-mono text-xs text-surface-400">({{ stockCountStore.currentSession.sessionNumber || stockCountStore.currentSession.id }})</span>
                        </div>
                        <p class="page-subtitle">
                            {{ $t('common.date') }}: <span class="font-mono">{{ formatDate(stockCountStore.currentSession.countDate) }}</span> |
                            {{ $t('common.status') }}: 
                            <span class="status-chip ms-2" :class="getStatusConfig(stockCountStore.currentSession.status).class">
                                {{ getStatusConfig(stockCountStore.currentSession.status).label }}
                            </span>
                        </p>
                    </div>
                </div>

                <div class="flex items-center gap-2 flex-wrap">
                    <Button :label="locale === 'ar' ? 'ورقة جرد ورقية' : 'Worksheet'" outlined severity="secondary" size="small" @click="printSession(true)" :title="locale === 'ar' ? 'طباعة ورقة جرد للمستودع' : 'Print Warehouse Worksheet'">
                        <template #icon><FileText :size="16" class="me-1" /></template>
                    </Button>
                    <Button :label="$t('common.print')" outlined severity="secondary" size="small" @click="printSession(false)">
                        <template #icon><Printer :size="16" class="me-1" /></template>
                    </Button>
                    <Button :label="locale === 'ar' ? 'تصدير CSV' : 'Export CSV'" outlined severity="secondary" size="small" @click="exportSessionCsv">
                        <template #icon><Download :size="16" class="me-1" /></template>
                    </Button>

                    <template v-if="stockCountStore.currentSession.status === 'ONGOING' && canManageStock">
                        <Button :label="locale === 'ar' ? 'نسخ الدفتري للفعلي' : 'Copy System to Counted'" outlined severity="info" size="small" @click="copyExpectedToCounted" :title="locale === 'ar' ? 'ملء الكميات الفعالية بالدفتري لتسريع الإدخال' : 'Fill actual quantities with system values'">
                            <template #icon><Copy :size="16" class="me-1" /></template>
                        </Button>
                        <Button :label="locale === 'ar' ? 'حفظ التقدم' : 'Save Progress'" outlined severity="secondary" size="small" @click="saveProgress">
                            <template #icon><Save :size="16" class="me-1" /></template>
                        </Button>
                        <Button :label="locale === 'ar' ? 'إنهاء الجرد وتطبيق' : 'Complete & Reconcile'" severity="success" size="small" @click="completeSession">
                            <template #icon><CheckCircle :size="16" class="me-1" /></template>
                        </Button>
                    </template>
                </div>
            </div>

            <!-- Printable Header for Session Print -->
            <div class="print-official-header">
                <div class="print-header-content">
                    <div class="print-header-brand">
                        <h2>{{ isPrintingWorksheet ? (locale === 'ar' ? 'ورقة جرد ميدانية للمستودع' : 'Warehouse Stock Count Worksheet') : (locale === 'ar' ? 'تقرير جلسة جرد وتصفية رصيد المخزون' : 'Stock Count Reconciliation Report') }}</h2>
                        <p>{{ locale === 'ar' ? 'نظام إدارة المبيعات والمخازن (POS System)' : 'Sales & Inventory Management System' }} — {{ locale === 'ar' ? 'رقم الجلسة:' : 'Session #:' }} <span class="font-mono">{{ stockCountStore.currentSession.sessionNumber || stockCountStore.currentSession.id }}</span></p>
                    </div>
                    <div class="print-header-meta">
                        <p><span>{{ locale === 'ar' ? 'العنوان:' : 'Title:' }}</span> {{ stockCountStore.currentSession.title }}</p>
                        <p><span>{{ locale === 'ar' ? 'تاريخ الجرد:' : 'Count Date:' }}</span> <span class="font-mono">{{ formatDate(stockCountStore.currentSession.countDate) }}</span></p>
                        <p><span>{{ $t('common.status') }}:</span> {{ getStatusConfig(stockCountStore.currentSession.status).label }}</p>
                    </div>
                </div>
            </div>

            <!-- Detail KPI Stats Cards -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div class="content-card p-3 flex items-center gap-3 border-s-4 border-s-blue-500 cursor-pointer" :class="{ 'ring-2 ring-blue-500': sessionVarianceFilter === 'all' }" @click="sessionVarianceFilter = 'all'">
                    <div class="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center flex-shrink-0">
                        <Package :size="18" />
                    </div>
                    <div>
                        <span class="text-xs font-medium text-surface-500 block">{{ locale === 'ar' ? 'إجمالي أصناف الجلسة' : 'Total Items' }}</span>
                        <span class="text-lg font-bold text-surface-900 dark:text-surface-100 font-mono">{{ currentSessionSummary.totalItems }} {{ locale === 'ar' ? 'صنف' : 'items' }}</span>
                    </div>
                </div>

                <div class="content-card p-3 flex items-center gap-3 border-s-4 border-s-emerald-500 cursor-pointer" :class="{ 'ring-2 ring-emerald-500': sessionVarianceFilter === 'matched' }" @click="sessionVarianceFilter = 'matched'">
                    <div class="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center flex-shrink-0">
                        <CheckCircle2 :size="18" />
                    </div>
                    <div>
                        <span class="text-xs font-medium text-surface-500 block">{{ locale === 'ar' ? 'أصناف مطابقة (بدون فرق)' : 'Matched Items' }}</span>
                        <span class="text-lg font-bold text-emerald-600 font-mono">{{ currentSessionSummary.matched }} {{ locale === 'ar' ? 'صنف' : 'items' }}</span>
                    </div>
                </div>

                <div class="content-card p-3 flex items-center gap-3 border-s-4 border-s-red-500 cursor-pointer" :class="{ 'ring-2 ring-red-500': sessionVarianceFilter === 'missing' }" @click="sessionVarianceFilter = 'missing'">
                    <div class="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 flex items-center justify-center flex-shrink-0">
                        <AlertCircle :size="18" />
                    </div>
                    <div>
                        <span class="text-xs font-medium text-surface-500 block">{{ locale === 'ar' ? `أصناف بها عجز (${currentSessionSummary.totalMissingQty} وحدة)` : `Deficit Items (${currentSessionSummary.totalMissingQty} units)` }}</span>
                        <span class="text-lg font-bold text-red-600 font-mono">{{ currentSessionSummary.missing }} {{ locale === 'ar' ? 'صنف' : 'items' }}</span>
                    </div>
                </div>

                <div class="content-card p-3 flex items-center gap-3 border-s-4 border-s-amber-500 cursor-pointer" :class="{ 'ring-2 ring-amber-500': sessionVarianceFilter === 'extra' }" @click="sessionVarianceFilter = 'extra'">
                    <div class="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center flex-shrink-0">
                        <AlertTriangle :size="18" />
                    </div>
                    <div>
                        <span class="text-xs font-medium text-surface-500 block">{{ locale === 'ar' ? `أصناف بها زيادة (${currentSessionSummary.totalExtraQty} وحدة)` : `Surplus Items (${currentSessionSummary.totalExtraQty} units)` }}</span>
                        <span class="text-lg font-bold text-amber-600 font-mono">{{ currentSessionSummary.extra }} {{ locale === 'ar' ? 'صنف' : 'items' }}</span>
                    </div>
                </div>
            </div>

            <!-- Content Card & Table -->
            <div class="content-card">
                <!-- Filter Bar -->
                <div class="filter-bar no-print flex flex-col md:flex-row justify-between items-center gap-3">
                    <div class="relative w-full max-w-xs">
                        <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                        <InputText
                            v-model="detailFilters.global.value"
                            :placeholder="locale === 'ar' ? 'بحث باسم المنتج أو SKU...' : 'Search product or SKU...'"
                            class="ps-9 w-full"
                            size="small"
                        />
                    </div>

                    <!-- Quick Filter Buttons -->
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <button
                            class="filter-chip cursor-pointer"
                            :class="{ active: sessionVarianceFilter === 'all' }"
                            @click="sessionVarianceFilter = 'all'"
                        >
                            {{ locale === 'ar' ? `الكل (${currentSessionSummary.totalItems})` : `All (${currentSessionSummary.totalItems})` }}
                        </button>
                        <button
                            class="filter-chip chip-success cursor-pointer"
                            :class="{ active: sessionVarianceFilter === 'matched' }"
                            @click="sessionVarianceFilter = 'matched'"
                        >
                            {{ locale === 'ar' ? `مطابق (${currentSessionSummary.matched})` : `Matched (${currentSessionSummary.matched})` }}
                        </button>
                        <button
                            class="filter-chip chip-danger cursor-pointer"
                            :class="{ active: sessionVarianceFilter === 'missing' }"
                            @click="sessionVarianceFilter = 'missing'"
                        >
                            {{ locale === 'ar' ? `عجز (${currentSessionSummary.missing})` : `Deficit (${currentSessionSummary.missing})` }}
                        </button>
                        <button
                            class="filter-chip chip-warning cursor-pointer"
                            :class="{ active: sessionVarianceFilter === 'extra' }"
                            @click="sessionVarianceFilter = 'extra'"
                        >
                            {{ locale === 'ar' ? `زيادة (${currentSessionSummary.extra})` : `Surplus (${currentSessionSummary.extra})` }}
                        </button>
                    </div>
                </div>

                <!-- Session Detail DataTable -->
                <DataTable
                    :value="filteredSessionItems"
                    :loading="stockCountStore.isLoading"
                    :paginator="!isPrintingSessionDetail && !isPrintingWorksheet"
                    :rows="isPrintingSessionDetail || isPrintingWorksheet ? 999999 : 20"
                    :emptyMessage="$t('common.noData')"
                    stripedRows
                    class="main-table"
                >
                    <Column field="productName" :header="locale === 'ar' ? 'المنتج' : 'Product'" sortable style="min-width: 220px">
                        <template #body="{ data }">
                            <span class="font-semibold text-surface-900 dark:text-surface-100 text-sm">{{ data.productName }}</span>
                        </template>
                    </Column>
                    <Column field="productSku" header="SKU" sortable style="min-width: 120px">
                        <template #body="{ data }">
                            <span class="text-xs font-mono text-surface-500">{{ data.productSku || '—' }}</span>
                        </template>
                    </Column>
                    <Column field="expectedQuantity" :header="locale === 'ar' ? 'الرصيد الدفتري' : 'System Stock'" style="min-width: 160px">
                        <template #body="{ data }">
                            <div v-if="data.hasSubUnits" class="flex flex-col text-xs font-mono">
                                <span class="font-bold text-surface-900 dark:text-surface-100">
                                    {{ data.systemFullUnits }} {{ data.baseUnitName || (locale === 'ar' ? 'علبة' : 'box') }}
                                </span>
                                <span class="text-emerald-600 dark:text-emerald-400 font-semibold">
                                    + {{ data.systemOpenedSubUnits }} {{ data.subUnitName || (locale === 'ar' ? 'شريط' : 'strip') }}
                                </span>
                            </div>
                            <span v-else class="font-bold text-surface-800 dark:text-surface-200 font-mono">
                                {{ data.expectedQuantity }} {{ data.baseUnitName || (locale === 'ar' ? 'قطعة' : 'unit') }}
                            </span>
                        </template>
                    </Column>
                    <Column field="countedQuantity" :header="locale === 'ar' ? 'الجرد الفعلي' : 'Counted Stock'" style="min-width: 220px">
                        <template #body="{ data }">
                            <div v-if="isPrintingWorksheet" class="worksheet-blank-box">___</div>
                            <div v-else-if="stockCountStore.currentSession.status === 'ONGOING'">
                                <div v-if="data.hasSubUnits" class="grid grid-cols-2 gap-1.5">
                                    <div class="flex flex-col gap-0.5">
                                        <span class="text-[10px] text-surface-500 font-bold">{{ locale === 'ar' ? 'علب مقفولة:' : 'Full boxes:' }}</span>
                                        <InputNumber 
                                            v-model="countedFullUnitsMap[data.productId]"
                                            :disabled="!canManageStock"
                                            :min="0"
                                            size="small"
                                            class="w-full font-mono"
                                        />
                                    </div>
                                    <div class="flex flex-col gap-0.5">
                                        <span class="text-[10px] text-surface-500 font-bold">{{ locale === 'ar' ? 'أشرطة فرط:' : 'Strips:' }}</span>
                                        <InputNumber 
                                            v-model="countedOpenedSubUnitsMap[data.productId]"
                                            :disabled="!canManageStock"
                                            :min="0"
                                            size="small"
                                            class="w-full font-mono"
                                        />
                                    </div>
                                </div>
                                <div v-else>
                                    <InputNumber 
                                        v-model="countedItemsMap[data.productId]"
                                        :disabled="!canManageStock"
                                        :min="0"
                                        size="small"
                                        class="w-full font-mono"
                                    />
                                </div>
                            </div>
                            <div v-else>
                                <div v-if="data.hasSubUnits" class="flex flex-col text-xs font-mono">
                                    <span class="font-bold text-surface-900 dark:text-surface-100">
                                        {{ data.countedFullUnits }} {{ data.baseUnitName || (locale === 'ar' ? 'علبة' : 'box') }}
                                    </span>
                                    <span class="text-emerald-600 dark:text-emerald-400 font-semibold">
                                        + {{ data.countedOpenedSubUnits }} {{ data.subUnitName || (locale === 'ar' ? 'شريط' : 'strip') }}
                                    </span>
                                </div>
                                <span v-else class="font-bold text-surface-800 dark:text-surface-200 font-mono">
                                    {{ data.countedQuantity }} {{ data.baseUnitName || (locale === 'ar' ? 'قطعة' : 'unit') }}
                                </span>
                            </div>
                        </template>
                    </Column>
                    <Column :header="locale === 'ar' ? 'الفارق' : 'Variance'" style="min-width: 140px">
                        <template #body="{ data }">
                            <template v-if="stockCountStore.currentSession.status === 'ONGOING'">
                                <div v-if="data.hasSubUnits" class="flex flex-col text-xs font-mono font-bold">
                                    <span :class="(countedFullUnitsMap[data.productId] - data.systemFullUnits) < 0 ? 'text-red-600' : (countedFullUnitsMap[data.productId] - data.systemFullUnits) > 0 ? 'text-emerald-600' : 'text-surface-500'">
                                        {{ locale === 'ar' ? 'علب:' : 'Boxes:' }} {{ (countedFullUnitsMap[data.productId] ?? data.systemFullUnits) - data.systemFullUnits }}
                                    </span>
                                    <span :class="(countedOpenedSubUnitsMap[data.productId] - data.systemOpenedSubUnits) < 0 ? 'text-red-600' : (countedOpenedSubUnitsMap[data.productId] - data.systemOpenedSubUnits) > 0 ? 'text-emerald-600' : 'text-surface-500'">
                                        {{ locale === 'ar' ? 'أشرطة:' : 'Strips:' }} {{ (countedOpenedSubUnitsMap[data.productId] ?? data.systemOpenedSubUnits) - data.systemOpenedSubUnits }}
                                    </span>
                                </div>
                                <span v-else class="font-bold text-sm font-mono" :class="(countedItemsMap[data.productId] - data.expectedQuantity) < 0 ? 'text-red-600' : (countedItemsMap[data.productId] - data.expectedQuantity) > 0 ? 'text-emerald-600' : 'text-surface-500'">
                                    {{ countedItemsMap[data.productId] !== undefined ? (countedItemsMap[data.productId] - data.expectedQuantity) : 0 }}
                                </span>
                            </template>
                            <template v-else>
                                <div v-if="data.hasSubUnits" class="flex flex-col text-xs font-mono font-bold">
                                    <span :class="data.fullUnitsDifference < 0 ? 'text-red-600' : data.fullUnitsDifference > 0 ? 'text-emerald-600' : 'text-surface-500'">
                                        {{ locale === 'ar' ? 'علب:' : 'Boxes:' }} {{ data.fullUnitsDifference }}
                                    </span>
                                    <span :class="data.subUnitsDifference < 0 ? 'text-red-600' : data.subUnitsDifference > 0 ? 'text-emerald-600' : 'text-surface-500'">
                                        {{ locale === 'ar' ? 'أشرطة:' : 'Strips:' }} {{ data.subUnitsDifference }}
                                    </span>
                                </div>
                                <span v-else class="font-bold text-sm font-mono" :class="data.variance < 0 ? 'text-red-600' : data.variance > 0 ? 'text-emerald-600' : 'text-surface-500'">
                                    {{ data.variance }}
                                </span>
                            </template>
                        </template>
                    </Column>
                </DataTable>
            </div>
        </div>

        <!-- New Session Dialog -->
        <Dialog
            v-model:visible="showNewSessionDialog"
            :header="locale === 'ar' ? 'بدء جلسة جرد جديدة' : 'Start New Stock Count Session'"
            :style="{ width: '450px' }"
            modal
        >
            <div class="flex flex-col gap-4 py-4">
                <div class="flex flex-col gap-2">
                    <label class="font-bold">{{ locale === 'ar' ? 'عنوان الجلسة' : 'Session Title' }}</label>
                    <InputText v-model="sessionForm.title" :placeholder="locale === 'ar' ? 'أدخل عنوان الجلسة...' : 'Enter session title...'" />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold">{{ locale === 'ar' ? 'تاريخ الجرد' : 'Count Date' }}</label>
                    <InputText type="date" v-model="sessionForm.countDate" class="font-mono" />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold">{{ locale === 'ar' ? 'ملاحظات' : 'Notes' }}</label>
                    <Textarea v-model="sessionForm.notes" rows="3" :placeholder="locale === 'ar' ? 'أي ملاحظات إضافية...' : 'Any notes...'" />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showNewSessionDialog = false" />
                    <Button :label="locale === 'ar' ? 'إنشاء الجلسة' : 'Create Session'" @click="createSession" :loading="stockCountStore.isLoading" severity="primary" />
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.stockcount-page {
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
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
}
.dark .header-icon-wrap {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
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

.filter-chip {
    padding: 0.35rem 0.75rem;
    border-radius: 0.5rem;
    font-size: 0.775rem;
    font-weight: 700;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    color: var(--p-surface-600);
    cursor: pointer;
    transition: all 0.15s ease;
}
.dark .filter-chip {
    border-color: var(--p-surface-750);
    background: var(--p-surface-800);
    color: var(--p-surface-300);
}

.filter-chip.active {
    background: var(--p-primary-500);
    color: #fff;
    border-color: var(--p-primary-500);
}

.filter-chip.chip-success.active {
    background: #10b981;
    border-color: #10b981;
}

.filter-chip.chip-danger.active {
    background: #ef4444;
    border-color: #ef4444;
}

.filter-chip.chip-warning.active {
    background: #f59e0b;
    border-color: #f59e0b;
}

.status-chip {
    padding: 0.25rem 0.5rem;
    border-radius: 0.25rem;
    font-size: 0.75rem;
    font-weight: 700;
}
.status-warning { background: rgba(245, 158, 11, 0.15); color: #d97706; }
.status-success { background: rgba(16, 185, 129, 0.15); color: #059669; }
.status-info { background: rgba(59, 130, 246, 0.15); color: #2563eb; }
.dark .status-warning { color: #fcd34d; }
.dark .status-success { color: #6ee7b7; }
.dark .status-info { color: #93c5fd; }

.worksheet-blank-box {
    display: inline-block;
    width: 80px;
    height: 30px;
    border: 1px dashed #94a3b8;
    text-align: center;
    line-height: 28px;
    color: #94a3b8;
}
</style>
