<script setup>
import { ref, onMounted, computed, nextTick, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useDamageStore } from "@/modules/inventory/stores/damageStore";
import { useInventoryStore } from "@/modules/inventory/stores/inventoryStore";
import { validateDateRange } from "@/utilities/functions";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useReportStore } from "@/modules/analytics/stores/reportStore";
import {
    Trash2, Plus, Search, HelpCircle, AlertTriangle, FileText, List,
    Printer, Download, RefreshCw, Layers, DollarSign, Package, Hash
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { useBusinessContext } from "@/composables/useBusinessContext";

const { damageLabels, isPharmacy } = useBusinessContext();

const damageStore = useDamageStore();
const inventoryStore = useInventoryStore();
const productStore = useProductStore();
const posStore = usePosStore();
const reportStore = useReportStore();

const showHelp = ref(false);

const filters = ref({ global: { value: "", matchMode: "contains" } });
const showDamageDialog = ref(false);

const damageForm = ref({
    productId: null,
    inventoryId: null, // this will be the specific batch in inventory
    quantity: 1,
    reason: "BROKEN",
    notes: ""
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

onMounted(async () => {
    await damageStore.fetchDamages();
    await damageStore.fetchDamageStats();
    if (productStore.products.length === 0) await productStore.fetchProducts();
    if (inventoryStore.inventory.length === 0) await inventoryStore.fetchInventory();
    generateReport();
});

const openNewDamage = () => {
    damageForm.value = {
        productId: null,
        inventoryId: null,
        quantity: 1,
        reason: "BROKEN",
        notes: ""
    };
    showDamageDialog.value = true;
};

// Available products that have some stock
const availableProducts = computed(() => {
    const stockedProductIds = new Set(inventoryStore.inventory.filter(i => (i.shelfStock + i.warehouseStock) > 0).map(i => i.productId));
    return productStore.products.filter(p => stockedProductIds.has(p.id));
});

// Available batches for selected product
const availableBatches = computed(() => {
    if (!damageForm.value.productId) return [];
    return inventoryStore.inventory.filter(i => i.productId === damageForm.value.productId && (i.shelfStock + i.warehouseStock) > 0).map(i => {
        return {
            ...i,
            label: locale.value === 'ar'
                ? `تشغيلة: ${i.batchNumber || '—'} | الرف: ${i.shelfStock} | المستودع: ${i.warehouseStock}`
                : `Batch: ${i.batchNumber || '—'} | Shelf: ${i.shelfStock} | Warehouse: ${i.warehouseStock}`
        };
    });
});

const maxQuantity = computed(() => {
    if (!damageForm.value.productId) return 0;
    if (damageForm.value.inventoryId) {
        const batch = inventoryStore.inventory.find(i => i.id === damageForm.value.inventoryId);
        if (batch) return batch.shelfStock + batch.warehouseStock;
    }
    const productBatches = inventoryStore.inventory.filter(i => i.productId === damageForm.value.productId);
    return productBatches.reduce((sum, b) => sum + (b.shelfStock + b.warehouseStock), 0);
});

const submitDamage = async () => {
    if (!damageForm.value.productId || !damageForm.value.quantity) return;
    try {
        await damageStore.addDamage({
            productId: damageForm.value.productId,
            quantity: Number(damageForm.value.quantity),
            damageReason: damageForm.value.reason || "BROKEN",
            notes: damageForm.value.notes || ""
        });
        showDamageDialog.value = false;
        await inventoryStore.fetchInventory(); // refresh inventory to reflect deduction
    } catch (err) {
        console.error("Failed to record damage:", err);
    }
};

const generateReport = () => {
    if (!validateDateRange(reportForm.value.startDate, reportForm.value.endDate)) {
        return;
    }
    reportStore.fetchDamagesReport({
        startDate: new Date(reportForm.value.startDate).toISOString(),
        endDate: new Date(reportForm.value.endDate + 'T23:59:59').toISOString()
    });
};

// ── Damages Report Helpers ──
const isPrintingReport = ref(false);
const expandedReportRows = ref([]);
const reportSearchQuery = ref("");

const reportItems = computed(() => {
    const data = reportStore.damagesData;
    if (!data) return [];
    if (Array.isArray(data)) return data;
    return data.items || data.damages || data.records || [];
});

const filteredReportItems = computed(() => {
    const q = reportSearchQuery.value.trim().toLowerCase();
    if (!q) return reportItems.value;
    return reportItems.value.filter(item =>
        (item.productName && item.productName.toLowerCase().includes(q)) ||
        (item.batchNumber && item.batchNumber.toLowerCase().includes(q)) ||
        (item.reason && item.reason.toLowerCase().includes(q)) ||
        (item.notes && item.notes.toLowerCase().includes(q))
    );
});

const reportSummary = computed(() => {
    const data = reportStore.damagesData;
    const items = reportItems.value;

    const totalCost = (data && !Array.isArray(data) && data.totalCost !== undefined)
        ? Number(data.totalCost || 0)
        : items.reduce((s, i) => s + (i.totalCost || ((i.quantity || 0) * (i.costPrice || 0))), 0);

    const totalQty = items.reduce((s, i) => s + (i.quantity || 0), 0);
    const totalCount = items.length || (data && data.totalCount) || 0;

    return { totalCost, totalQty, totalCount };
});

const { t, locale } = useI18n();

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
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

    let csvContent = "\uFEFFالمنتج,التشغيلة,الكمية,السبب,التكلفة,الملاحظات\n";
    items.forEach(item => {
        const name = `"${(item.productName || '').replace(/"/g, '""')}"`;
        const batch = `"${(item.batchNumber || '').replace(/"/g, '""')}"`;
        const qty = item.quantity || 0;
        const reason = `"${getReasonLabel(item.reason)}"`;
        const cost = item.totalCost || (qty * (item.costPrice || 0));
        const notes = `"${(item.notes || '').replace(/"/g, '""')}"`;
        csvContent += `${name},${batch},${qty},${reason},${cost},${notes}\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `تقرير_التوالف_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric", hour: '2-digit', minute: '2-digit'
    });
};

const reasons = computed(() => [
    { label: locale.value === "ar" ? "تالف/مكسور" : "Broken / Damaged", value: "BROKEN" },
    { label: locale.value === "ar" ? "منتهي الصلاحية" : "Expired", value: "EXPIRED" },
    { label: locale.value === "ar" ? "مفقود" : "Lost", value: "LOST" },
    { label: locale.value === "ar" ? "أخرى" : "Other", value: "OTHER" }
]);

const getReasonLabel = (val) => {
    return reasons.value.find(r => r.value === val)?.label || val;
};

// ── Damages Help Guide Content ──
const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'تسجيل التوالف وإعدام الأدوية' : 'Damages & Pharmaceutical Disposal',
            icon: AlertTriangle,
            color: 'rgba(239, 68, 68, 0.12)',
            iconColor: '#ef4444',
            steps: [
                {
                    title: isAr ? 'تسجيل إتلاف صنف مع تحديد السبب والباتش' : 'Record Damage with Batch & Reason',
                    desc: isAr ? 'حدد المنتج ورقم التشغيلة (Batch) والكمية التالفة مع توضيح سبب الإتلاف (كسر / انتهاء صلاحية / تلف تخزين).' : 'Select item, batch, and damaged quantity with disposal reason (Broken / Expired / Spoiled).'
                },
                {
                    title: isAr ? 'الخصم المباشر من المخزون وقيد الخسارة' : 'Stock Deduction & Cost Loss',
                    desc: isAr ? 'يتم خصم الكميات فوراً من المخزون واحتساب التكلفة الإجمالية كخسائر تشغيلية في تقارير الأرباح.' : 'Automatically removes stock and calculates total loss cost in profit/loss financial statements.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'تأكد من تحديد رقم التشغيلة بدقة لإخراج الباتش التالف من سجل الصلاحية.',
        'يمكنك تصدير تقرير التوالف الدوري إلى ملف CSV لتقديمه لمفتش الصيدلة أو المحاسب القانوني.'
    ] : [
        'Ensure exact lot/batch selection to properly retire damaged batches from expiry audits.',
        'Export damages logs to CSV for regulatory compliance and accountant reviews.'
    ];
});
</script>

<template>
    <div class="damages-page">
        <!-- Header -->
        <div class="page-header">
            <div class="flex items-center gap-3">
                <div class="header-icon-wrap bg-red-50 border-red-100">
                    <AlertTriangle :size="28" class="text-red-500" />
                </div>
                <div>
                    <h1 class="page-title">{{ damageLabels.title }}</h1>
                    <p class="page-subtitle">{{ damageLabels.subtitle }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button class="help-icon-btn" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
                <Button :label="damageLabels.addDamage" @click="openNewDamage" severity="danger">
                    <template #icon>
                        <Plus :size="18" />
                    </template>
                </Button>
            </div>
        </div>

        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'إدارة التوالف والمفقودات' : 'Damages & Expired Stock Disposal'"
            :page-subtitle="locale === 'ar' ? 'تسجيل المنتجات التالفة، أسباب الإتلاف وتكاليف الخسائر' : 'Record damaged products, expiry disposal, and inventory cost losses'"
            :page-icon="AlertTriangle"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />

        <Tabs value="data">
            <TabList>
                <Tab value="data"><List class="inline-block me-2" :size="16" />{{ $t('damages.title') }}</Tab>
                <Tab value="report"><FileText class="inline-block me-2" :size="16" />{{ $t('reports.title') }}</Tab>
            </TabList>
            
            <TabPanels>
                <TabPanel value="data" class="px-0 py-4">
                    <div class="content-card">
                        <div class="filter-bar">
                            <div class="relative w-full max-w-xs">
                                <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                <InputText
                                    v-model="filters.global.value"
                                    :placeholder="$t('common.search') + '...'"
                                    class="ps-9 w-full"
                                    size="small"
                                />
                            </div>
                        </div>

                        <DataTable
                            :value="damageStore.damages"
                            :loading="damageStore.isLoading"
                            paginator
                            :rows="15"
                            v-model:filters="filters"
                            :globalFilterFields="['productName', 'productSku', 'reason', 'notes', 'createdBy']"
                            :emptyMessage="$t('common.noData')"
                            stripedRows
                            removableSort
                            class="main-table"
                        >
                            <Column field="damageDate" :header="locale === 'ar' ? 'التاريخ والمسؤول' : 'Date & User'" sortable style="width: 20%">
                                <template #body="{ data }">
                                    <div class="flex flex-col">
                                        <span class="text-xs font-bold text-surface-800 dark:text-surface-200 font-mono">{{ formatDate(data.damageDate) }}</span>
                                        <span class="text-[11px] text-surface-500 mt-0.5">{{ data.createdBy || '—' }}</span>
                                    </div>
                                </template>
                            </Column>
                            <Column field="productName" :header="locale === 'ar' ? 'المنتج و SKU' : 'Product & SKU'" sortable style="width: 32%">
                                <template #body="{ data }">
                                    <div class="flex flex-col">
                                        <span class="font-bold text-xs text-surface-900 dark:text-surface-100">{{ data.productName }}</span>
                                        <span class="font-mono text-[11px] text-surface-500 mt-0.5">{{ data.productSku || '—' }}</span>
                                    </div>
                                </template>
                            </Column>
                            <Column field="quantity" :header="locale === 'ar' ? 'الكمية والخسارة' : 'Quantity & Loss'" sortable style="width: 24%">
                                <template #body="{ data }">
                                    <div class="flex flex-col">
                                        <span class="font-extrabold text-rose-600 dark:text-rose-400 text-sm font-mono">{{ formatCurrency(data.totalLoss) }}</span>
                                        <span class="text-[11px] text-surface-600 dark:text-surface-400 mt-0.5 font-mono">{{ locale === 'ar' ? 'الكمية:' : 'Qty:' }} <strong>{{ data.quantity }}</strong> ({{ locale === 'ar' ? 'تكلفة:' : 'Cost:' }} {{ formatCurrency(data.costPerUnit) }})</span>
                                    </div>
                                </template>
                            </Column>
                            <Column field="reason" :header="locale === 'ar' ? 'السبب والملاحظات' : 'Reason & Notes'" style="width: 24%">
                                <template #body="{ data }">
                                    <div class="flex flex-col gap-0.5">
                                        <span class="status-chip status-danger w-max">{{ getReasonLabel(data.reason || data.damageReason) }}</span>
                                        <span class="text-[11px] text-surface-500 truncate" :title="data.notes" v-if="data.notes">{{ data.notes }}</span>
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
                                    <label class="font-bold block mb-2 text-sm text-surface-700 dark:text-surface-300">من تاريخ</label>
                                    <InputText type="date" v-model="reportForm.startDate" class="w-full" size="small" />
                                </div>
                                <div class="flex-1 w-full">
                                    <label class="font-bold block mb-2 text-sm text-surface-700 dark:text-surface-300">إلى تاريخ</label>
                                    <InputText type="date" v-model="reportForm.endDate" class="w-full" size="small" />
                                </div>
                                <Button label="توليد التقرير" @click="generateReport" :loading="reportStore.isLoading" severity="danger">
                                    <template #icon><RefreshCw :size="16" class="me-1" /></template>
                                </Button>
                            </div>

                            <div v-if="reportStore.damagesData" class="flex items-center gap-2">
                                <Button label="طباعة" severity="secondary" outlined size="small" @click="printReport">
                                    <template #icon><Printer :size="16" class="me-1" /></template>
                                </Button>
                                <Button label="تصدير CSV" severity="secondary" outlined size="small" @click="exportReportCsv">
                                    <template #icon><Download :size="16" class="me-1" /></template>
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div v-if="reportStore.damagesData">
                        <!-- Printable Official Header -->
                        <div class="print-official-header">
                            <div class="print-header-content">
                                <div class="print-header-brand">
                                    <h2>تقرير التوالف والمنتجات الهالكة</h2>
                                    <p>نظام إدارة المبيعات والمخازن (POS System)</p>
                                </div>
                                <div class="print-header-meta">
                                    <p><span>الفترة:</span> {{ reportForm.startDate }} إلى {{ reportForm.endDate }}</p>
                                    <p><span>تاريخ الطباعة:</span> {{ new Date().toLocaleDateString('ar-EG') }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- KPI Summary Cards -->
                        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                            <div class="content-card p-4 flex items-center gap-3 border-s-4 border-s-rose-600">
                                <div class="w-10 h-10 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center flex-shrink-0">
                                    <DollarSign :size="20" />
                                </div>
                                <div>
                                    <span class="text-xs font-medium text-surface-500 block">إجمالي قيمة التوالف</span>
                                    <span class="text-lg font-bold text-rose-600">{{ formatCurrency(reportSummary.totalCost) }}</span>
                                </div>
                            </div>

                            <div class="content-card p-4 flex items-center gap-3 border-s-4 border-s-amber-500">
                                <div class="w-10 h-10 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center flex-shrink-0">
                                    <Layers :size="20" />
                                </div>
                                <div>
                                    <span class="text-xs font-medium text-surface-500 block">إجمالي الوحدات الهالكة</span>
                                    <span class="text-lg font-bold text-surface-900 dark:text-surface-100">{{ reportSummary.totalQty.toLocaleString('ar-EG') }} قطعة</span>
                                </div>
                            </div>

                            <div class="content-card p-4 flex items-center gap-3 border-s-4 border-s-blue-500">
                                <div class="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center flex-shrink-0">
                                    <FileText :size="20" />
                                </div>
                                <div>
                                    <span class="text-xs font-medium text-surface-500 block">عدد بلاغات التالف</span>
                                    <span class="text-lg font-bold text-blue-600">{{ reportSummary.totalCount }} بلاغ</span>
                                </div>
                            </div>
                        </div>

                        <!-- Report DataTable Card -->
                        <div class="content-card p-4">
                            <div class="flex justify-between items-center mb-4 no-print">
                                <div class="relative flex-1 max-w-sm">
                                    <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                    <InputText v-model="reportSearchQuery" placeholder="بحث بالمنتج، التشغيلة، السبب، أو الملاحظات..." class="ps-9 w-full" size="small" />
                                </div>
                                <div class="text-sm font-semibold text-surface-600 dark:text-surface-400">
                                    عدد السجلات: {{ filteredReportItems.length }}
                                </div>
                            </div>

                            <DataTable
                                :value="filteredReportItems"
                                :paginator="!isPrintingReport"
                                :rows="isPrintingReport ? 999999 : 10"
                                stripedRows
                                removableSort
                                v-model:expandedRows="expandedReportRows"
                                dataKey="id"
                            >
                                <Column expander style="width: 3rem" />

                                <Column field="productName" :header="locale === 'ar' ? 'المنتج و SKU' : 'Product & SKU'" sortable style="width: 35%">
                                    <template #body="{ data }">
                                        <div class="flex items-center gap-2">
                                            <Package :size="16" class="text-surface-400 flex-shrink-0" />
                                            <div class="flex flex-col">
                                                <span class="font-bold text-surface-900 dark:text-surface-100 text-sm">{{ data.productName || (locale === 'ar' ? 'منتج غير محدد' : 'Unknown Product') }}</span>
                                                <span class="font-mono text-[11px] text-surface-500 mt-0.5">{{ data.productSku || '—' }}</span>
                                            </div>
                                        </div>
                                    </template>
                                </Column>

                                <Column field="quantity" :header="locale === 'ar' ? 'الكمية والخسارة' : 'Qty & Loss'" sortable style="width: 28%">
                                    <template #body="{ data }">
                                        <div class="flex flex-col">
                                            <span class="font-extrabold text-rose-600 dark:text-rose-400 text-sm font-mono">
                                                {{ formatCurrency(data.totalLoss || data.totalCost || ((data.quantity || 0) * (data.costPerUnit || data.costPrice || 0))) }}
                                            </span>
                                            <span class="text-[11px] text-surface-600 dark:text-surface-400 mt-0.5 font-mono">
                                                {{ locale === 'ar' ? 'الكمية:' : 'Qty:' }} <strong>{{ data.quantity }}</strong>
                                                ({{ locale === 'ar' ? 'تكلفة:' : 'Cost:' }} {{ formatCurrency(data.costPerUnit || data.costPrice) }})
                                            </span>
                                        </div>
                                    </template>
                                </Column>

                                <Column field="reason" :header="locale === 'ar' ? 'السبب' : 'Reason'" sortable style="width: 17%">
                                    <template #body="{ data }">
                                        <span class="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-800 whitespace-nowrap">
                                            {{ getReasonLabel(data.reason || data.damageReason) }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="damageDate" :header="locale === 'ar' ? 'التاريخ والمسؤول' : 'Date & User'" sortable style="width: 17%">
                                    <template #body="{ data }">
                                        <div class="flex flex-col">
                                            <span class="text-xs font-bold text-surface-800 dark:text-surface-200 font-mono">{{ formatDate(data.damageDate) }}</span>
                                            <span class="text-[11px] text-surface-500 mt-0.5">{{ data.createdBy || '—' }}</span>
                                        </div>
                                    </template>
                                </Column>

                                <template #expansion="{ data }">
                                    <div class="report-row-details">
                                        <div class="detail-item" v-if="data.notes">
                                            <span class="detail-label">{{ locale === 'ar' ? 'ملاحظات:' : 'Notes:' }}</span>
                                            <span class="detail-value">{{ data.notes }}</span>
                                        </div>
                                        <div class="detail-item" v-if="data.batchNumber">
                                            <span class="detail-label">{{ locale === 'ar' ? 'رقم التشغيلة:' : 'Batch:' }}</span>
                                            <span class="detail-value font-mono">{{ data.batchNumber }}</span>
                                        </div>
                                        <div class="detail-item" v-if="!data.notes && !data.batchNumber">
                                            <span class="detail-value text-surface-400">{{ locale === 'ar' ? 'لا توجد تفاصيل إضافية' : 'No additional details' }}</span>
                                        </div>
                                    </div>
                                </template>
                            </DataTable>
                        </div>
                    </div>
                    <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                        <FileText :size="48" class="text-surface-300 mx-auto mb-4" />
                        <p class="text-surface-500">{{ locale === 'ar' ? 'قم بتحديد الفترة الزمنية واضغط على توليد التقرير لعرض النتائج.' : 'Select the date range and click Generate Report to view results.' }}</p>
                    </div>
                </TabPanel>
            </TabPanels>
        </Tabs>

        <!-- Damage Form Dialog -->
        <Dialog
            v-model:visible="showDamageDialog"
            :header="locale === 'ar' ? 'تسجيل منتج تالف' : 'Record Damaged Product'"
            :style="{ width: '450px' }"
            modal
        >
            <div class="flex flex-col gap-4 py-4">
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">{{ locale === 'ar' ? 'المنتج' : 'Product' }}</label>
                    <Select
                        v-model="damageForm.productId"
                        :options="availableProducts"
                        optionLabel="name"
                        optionValue="id"
                        :placeholder="locale === 'ar' ? 'اختر المنتج' : 'Select Product'"
                        filter
                        fluid
                        @change="damageForm.inventoryId = null"
                    />
                </div>
                <div class="flex flex-col gap-2" v-if="damageForm.productId">
                    <label class="font-bold">{{ locale === 'ar' ? 'التشغيلة (اختياري - تلقائي حسب الأقدم صلاحية)' : 'Batch (Optional - Auto oldest first)' }}</label>
                    <Select
                        v-model="damageForm.inventoryId"
                        :options="availableBatches"
                        optionLabel="label"
                        optionValue="id"
                        :placeholder="locale === 'ar' ? 'جميع التشغيلات (تلقائي)' : 'All Batches (Auto)'"
                        showClear
                        fluid
                    />
                </div>
                <div class="flex flex-col gap-2" v-if="damageForm.productId">
                    <label class="font-bold required">{{ locale === 'ar' ? 'الكمية التالفة' : 'Damaged Quantity' }}</label>
                    <InputNumber
                        v-model="damageForm.quantity"
                        :min="1"
                        :max="maxQuantity"
                        showButtons
                        fluid
                        class="font-mono"
                    />
                    <small class="text-surface-500 font-semibold font-mono">{{ locale === 'ar' ? `إجمالي الكمية المتاحة: ${maxQuantity} قطعة` : `Available Stock: ${maxQuantity} pcs` }}</small>
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">{{ locale === 'ar' ? 'السبب' : 'Reason' }}</label>
                    <Select
                        v-model="damageForm.reason"
                        :options="reasons"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                    />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold">{{ locale === 'ar' ? 'ملاحظات' : 'Notes' }}</label>
                    <Textarea v-model="damageForm.notes" rows="2" fluid :placeholder="locale === 'ar' ? 'أدخل ملاحظات إضافية...' : 'Enter any additional notes...'" />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showDamageDialog = false" />
                    <Button :label="locale === 'ar' ? 'تسجيل وخصم' : 'Record & Deduct'" severity="danger" @click="submitDamage" :loading="damageStore.isLoading" :disabled="!damageForm.productId || !damageForm.quantity || damageForm.quantity <= 0" />
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.damages-page {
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
    margin-bottom: 0.5rem;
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

.status-chip {
    padding: 0.25rem 0.5rem;
    border-radius: 0.25rem;
    font-size: 0.75rem;
    font-weight: 700;
}
.status-danger { background: rgba(239, 68, 68, 0.15); color: #ef4444; }
.dark .status-danger { color: #f87171; }

/* Print Styles */
.print-official-header {
    display: none;
}

/* Report Row Expansion Details */
.report-row-details {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem 2rem;
    padding: 0.75rem 1.5rem;
    background: var(--p-surface-50);
    border-radius: 0.5rem;
    margin: 0.25rem 0;
}
.dark .report-row-details {
    background: var(--p-surface-950);
}
.report-row-details .detail-item {
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
}
.report-row-details .detail-label {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--p-surface-600);
    white-space: nowrap;
}
.dark .report-row-details .detail-label {
    color: var(--p-surface-400);
}
.report-row-details .detail-value {
    font-size: 0.8rem;
    color: var(--p-surface-800);
}
.dark .report-row-details .detail-value {
    color: var(--p-surface-200);
}

@media print {
    .no-print {
        display: none !important;
    }
    .damages-page {
        padding: 0 !important;
    }
    .content-card {
        border: none !important;
        box-shadow: none !important;
        background: transparent !important;
    }
    .print-official-header {
        display: block !important;
        margin-bottom: 1.5rem;
        padding-bottom: 1rem;
        border-bottom: 2px dashed #000;
    }
    .print-header-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }
    .print-header-brand h2 {
        font-size: 1.25rem;
        font-weight: 900;
        margin: 0;
    }
    .print-header-brand p {
        font-size: 0.75rem;
        color: #555;
        margin: 0;
    }
    .print-header-meta p {
        font-size: 0.75rem;
        margin: 0;
    }
}
</style>
