<script setup>
import { ref, computed, nextTick, onMounted } from "vue";
import { useReportStore } from "@/stores/pos/reportStore";
import {
    FileBarChart, Printer, Download, HelpCircle, Calendar, DollarSign,
    TrendingUp, TrendingDown, RefreshCw, Search, Layers, ShoppingBag
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const reportStore = useReportStore();

const showHelp = ref(false);
const helpSections = [
    {
        title: 'استعراض التقارير المالية',
        icon: FileBarChart,
        color: '#dbeafe',
        iconColor: '#2563eb',
        steps: [
            { title: 'تقرير المبيعات والتحصيلات', desc: 'تحليل المبيعات وتفكيك المقبوضات حسب طرق الدفع والأيام.' },
            { title: 'تقرير الأرباح والخسائر', desc: 'احتساب صافي الربح بعد خصم التكلفة، المصروفات، وتوالف المنتجات.' },
            { title: 'تقييم قيمة المخزون', desc: 'معرفة القيمة الإجمالية للمخزون المتوفر بناءً على أسعار الشراء والبيع.' },
        ]
    }
];
const helpTips = [
    'اعتمد على تقرير الأرباح والخسائر للوقوف على الأداء المالي واستراتيجيات النمو.',
    'تصدير التقارير إلى ملفات Excel أو PDF يتيح أرشفة ومشاركة البيانات بسهولة.'
];

const reportForm = ref({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
});

const monthlyReportForm = ref({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
});

const generatePnlReport = () => {
    reportStore.fetchProfitLossReport({
        startDate: reportForm.value.startDate,
        endDate: reportForm.value.endDate
    });
};

const generateMonthlyReport = () => {
    reportStore.fetchMonthlyFinancialReport({
        startDate: monthlyReportForm.value.startDate,
        endDate: monthlyReportForm.value.endDate
    });
};

onMounted(() => {
    generatePnlReport();
    generateMonthlyReport();
});

// ── Monthly Report Helpers ──
const isPrintingMonthly = ref(false);
const monthlySearchQuery = ref("");

const monthlyReportItems = computed(() => {
    const data = reportStore.monthlyFinancialData;
    if (!data) return [];
    if (Array.isArray(data)) return data;
    if (data.items && Array.isArray(data.items)) return data.items;

    const totalExpenses = (data.generalExpenses || 0) + (data.salaryExpenses || 0) + (data.damagedInventoryLoss || 0);

    return [
        { category: 'المبيعات والإيرادات', item: 'إجمالي إيرادات المبيعات (Sales Revenue)', value: data.salesRevenue || 0, type: 'income', notes: `عدد عمليات البيع: ${data.salesCount || 0}` },
        { category: 'المشتريات والموردين', item: 'إجمالي فواتير المشتريات (Purchases)', value: data.purchaseTotal || 0, type: 'expense', notes: 'إجمالي قيمة الفواتير الواردة' },
        { category: 'المشتريات والموردين', item: 'إجمالي المدفوعات للموردين', value: data.supplierPaymentsTotal || 0, type: 'info', notes: 'سدادات خزانة للموردين' },
        { category: 'المصروفات والرواتب', item: 'المصروفات التشغيلية والعمومية', value: data.generalExpenses || 0, type: 'expense', notes: 'إيجار، كهرباء، صيانة...' },
        { category: 'المصروفات والرواتب', item: 'إجمالي رواتب الموظفين (Payroll)', value: data.salaryExpenses || 0, type: 'expense', notes: 'أجور مستحقة ومدفوعة' },
        { category: 'المصروفات والرواتب', item: 'خسائر التوالف والفاقد (Damages)', value: data.damagedInventoryLoss || 0, type: 'expense', notes: 'تكلفة الأصناف التالفة' },
        { category: 'المصروفات والرواتب', item: 'إجمالي التكاليف والمصروفات الكلية', value: totalExpenses, type: 'summary_expense', notes: 'مجموع المصروفات والرواتب والتوالف' },
        { category: 'تقييم المخزون', item: 'قيمة مخزون بداية الفترة (Opening Stock)', value: data.openingInventoryValue || 0, type: 'info', notes: 'تقدير تاريخ بداية التقرير' },
        { category: 'تقييم المخزون', item: 'قيمة مخزون نهاية الفترة (Closing Stock)', value: data.closingInventoryValue || 0, type: 'info', notes: 'تقدير تاريخ نهاية التقرير' },
        { category: 'الحسابات الآجلة', item: 'مستحقات المبيعات الآجلة (Receivables)', value: data.customerOutstandingReceivables || 0, type: 'info', notes: 'ديون متبقية على العملاء' },
        { category: 'الحسابات الآجلة', item: 'التزامات المشتريات الآجلة (Payables)', value: data.supplierOutstandingPayables || 0, type: 'info', notes: 'ديون متبقية للموردين' },
        { category: 'صافي الربح', item: 'صافي الدخل / الربح النهائي (Net Profit)', value: data.netProfit || 0, type: (data.netProfit || 0) >= 0 ? 'profit' : 'loss', notes: 'النتيجة المالية النهائية للفترة' }
    ];
});

const filteredMonthlyReportItems = computed(() => {
    const q = monthlySearchQuery.value.trim().toLowerCase();
    if (!q) return monthlyReportItems.value;
    return monthlyReportItems.value.filter(item =>
        (item.item && item.item.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q)) ||
        (item.notes && item.notes.toLowerCase().includes(q)) ||
        (item.monthName && item.monthName.toLowerCase().includes(q))
    );
});

const monthlyReportSummary = computed(() => {
    const data = reportStore.monthlyFinancialData;
    if (!data) return { totalSales: 0, totalPurchases: 0, totalExpenses: 0, netIncome: 0 };

    if (!Array.isArray(data)) {
        const totalSales = Number(data.salesRevenue ?? data.totalSales ?? 0);
        const totalPurchases = Number(data.purchaseTotal ?? data.totalPurchases ?? 0);
        const totalExpenses = data.generalExpenses !== undefined
            ? (Number(data.generalExpenses || 0) + Number(data.salaryExpenses || 0) + Number(data.damagedInventoryLoss || 0))
            : Number(data.totalExpenses || 0);
        const netIncome = Number(data.netProfit ?? data.netIncome ?? 0);

        return { totalSales, totalPurchases, totalExpenses, netIncome };
    }

    const items = data.items || data.months || data.records || [];
    const totalSales = items.reduce((s, i) => s + (i.salesRevenue || i.totalSales || i.sales || 0), 0);
    const totalPurchases = items.reduce((s, i) => s + (i.purchaseTotal || i.totalPurchases || i.purchases || 0), 0);
    const totalExpenses = items.reduce((s, i) => s + (i.totalExpenses || ((i.generalExpenses || 0) + (i.salaryExpenses || 0) + (i.damagedInventoryLoss || 0))), 0);
    const netIncome = items.reduce((s, i) => s + (i.netProfit ?? i.netIncome ?? ((i.salesRevenue || i.totalSales || 0) - (i.totalExpenses || 0))), 0);

    return { totalSales, totalPurchases, totalExpenses, netIncome };
});

const formatCurrency = (val) => {
    return new Intl.NumberFormat("ar-EG", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const printReport = () => {
    window.print();
};

const printMonthlyReport = async () => {
    isPrintingMonthly.value = true;
    await nextTick();
    setTimeout(() => {
        window.print();
        setTimeout(() => {
            isPrintingMonthly.value = false;
        }, 500);
    }, 150);
};

const exportMonthlyReportCsv = () => {
    const items = filteredMonthlyReportItems.value;
    if (items.length === 0) return;

    let csvContent = "\uFEFFالفئة,البيان / البند,القيمة المالية,ملاحظات\n";
    items.forEach(item => {
        if (item.item) {
            const cat = `"${item.category || ''}"`;
            const label = `"${item.item || ''}"`;
            const val = item.value || 0;
            const notes = `"${item.notes || ''}"`;
            csvContent += `${cat},${label},${val},${notes}\n`;
        } else {
            const month = `"${item.monthName || item.month || ''}"`;
            const sales = item.totalSales || item.sales || 0;
            const purchases = item.totalPurchases || item.purchases || 0;
            const expenses = item.totalExpenses || item.expenses || 0;
            const net = item.netIncome ?? item.netProfit ?? (sales - expenses);
            csvContent += `${month},${sales},${purchases},${expenses},${net}\n`;
        }
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `التقرير_المالي_الشهري_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};
</script>

<template>
    <div class="reports-page">
        <div class="page-header no-print">
            <div class="flex items-center gap-3">
                <div class="header-icon-wrap bg-indigo-50 border-indigo-100">
                    <FileBarChart :size="28" class="text-indigo-500" />
                </div>
                <div>
                    <h1 class="page-title">{{ $t('reports.title') }}</h1>
                    <p class="page-subtitle">{{ $t('reports.subtitle') }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button class="help-icon-btn" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
            </div>
        </div>

        <HelpDrawer
            v-model="showHelp"
            page-title="التقارير المالية والأداء"
            page-subtitle="تقارير المبيعات، الأرباح والخسائر، وحركة المخزون"
            :page-icon="FileBarChart"
            header-gradient="linear-gradient(135deg, #6366f1 0%, #4338ca 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />

        <Tabs value="pnl">
            <TabList>
                <Tab value="pnl"><FileBarChart class="inline-block me-2" :size="16" />{{ $t('reports.pnl') }}</Tab>
                <Tab value="monthly"><Calendar class="inline-block me-2" :size="16" />{{ $t('reports.monthlyFinancial') }}</Tab>
            </TabList>
            
            <TabPanels>
                <TabPanel value="pnl" class="px-0 py-2">
                    <!-- Clean Executive Report Toolbar -->
                    <div class="report-toolbar-card no-print mb-4">
                        <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                            <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                                <div class="flex items-center gap-2">
                                    <span class="text-xs font-bold text-surface-500">{{ $t('reports.dateRange') }}:</span>
                                    <InputText type="date" v-model="reportForm.startDate" class="report-date-input" size="small" />
                                    <span class="text-surface-400 text-xs">{{ $t('common.to') }}</span>
                                    <InputText type="date" v-model="reportForm.endDate" class="report-date-input" size="small" />
                                </div>
                                <Button :label="$t('common.refresh')" @click="generatePnlReport" :loading="reportStore.isLoading" size="small" severity="primary">
                                    <template #icon><RefreshCw :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>

                            <div v-if="reportStore.profitLossData" class="flex items-center gap-2">
                                <Button :label="$t('reports.printReport')" severity="secondary" outlined size="small" @click="printReport">
                                    <template #icon><Printer :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>
                        </div>
                    </div>

                    <!-- Report View -->
                    <div v-if="reportStore.profitLossData" class="report-document-container" id="pnl-report">
                        <!-- Printable Official Header -->
                        <div class="print-official-header">
                            <div class="print-header-content">
                                <div class="print-header-brand">
                                    <h2>قائمة الأرباح والخسائر (Income Statement)</h2>
                                    <p>نظام إدارة نقاط البيع والمستودعات</p>
                                </div>
                                <div class="print-header-meta">
                                    <p><span>الفترة:</span> {{ reportForm.startDate }} إلى {{ reportForm.endDate }}</p>
                                    <p><span>تاريخ الاستخراج:</span> {{ new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- KPI Summary Strip -->
                        <div class="report-kpi-grid mb-4">
                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">إجمالي المبيعات</span>
                                    <div class="kpi-icon-pill green">
                                        <TrendingUp :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-emerald-600 dark:text-emerald-400">
                                    {{ formatCurrency(reportStore.profitLossData.totalSales) }}
                                </div>
                                <div class="kpi-subtext">إيرادات المبيعات المحققة</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">مجمل الربح (Gross Profit)</span>
                                    <div class="kpi-icon-pill blue">
                                        <Layers :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-indigo-600 dark:text-indigo-400">
                                    {{ formatCurrency(reportStore.profitLossData.grossProfit) }}
                                </div>
                                <div class="kpi-subtext">المبيعات بعد خصم تكلفة البضاعة</div>
                            </div>

                            <div class="report-kpi-card highlight-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">صافي الربح النهائي (Net Profit)</span>
                                    <div class="kpi-icon-pill" :class="(reportStore.profitLossData.netProfit ?? 0) >= 0 ? 'green' : 'amber'">
                                        <DollarSign :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg font-black" :class="(reportStore.profitLossData.netProfit ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
                                    {{ formatCurrency(reportStore.profitLossData.netProfit) }}
                                </div>
                                <div class="kpi-subtext">الربح بعد خصم كافة المصروفات والتوالف</div>
                            </div>
                        </div>

                        <!-- Statement Document Sheet -->
                        <div class="report-sheet-card">
                            <div class="report-sheet-header no-print">
                                <div class="flex items-center gap-2">
                                    <FileBarChart :size="18" class="text-primary-600" />
                                    <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">بيان الدخل التفصيلي للأعمال</span>
                                </div>
                            </div>

                            <div class="p-4 sm:p-6 flex flex-col gap-4">
                                <!-- Group 1: Revenues -->
                                <div class="pnl-statement-group">
                                    <div class="pnl-group-title text-emerald-700 dark:text-emerald-400">
                                        <span>1. الإيرادات والمبيعات</span>
                                    </div>
                                    <div class="pnl-row">
                                        <span class="pnl-row-label">إجمالي إيرادات المبيعات (Net Sales Revenue)</span>
                                        <span class="pnl-row-value text-emerald-600 font-bold">{{ formatCurrency(reportStore.profitLossData.totalSales) }}</span>
                                    </div>
                                </div>

                                <!-- Group 2: Cost of Goods Sold -->
                                <div class="pnl-statement-group">
                                    <div class="pnl-group-title text-surface-700 dark:text-surface-300">
                                        <span>2. تكلفة البضاعة المباعة (COGS)</span>
                                    </div>
                                    <div class="pnl-row">
                                        <span class="pnl-row-label">إجمالي تكلفة المبيعات (Cost of Goods Sold)</span>
                                        <span class="pnl-row-value text-rose-500 font-semibold">- {{ formatCurrency(reportStore.profitLossData.totalCogs ?? reportStore.profitLossData.totalCostOfGoodsSold ?? 0) }}</span>
                                    </div>
                                    <div class="pnl-row subtotal">
                                        <span class="pnl-row-label font-bold text-surface-900 dark:text-surface-100">مجمل الربح (Gross Profit)</span>
                                        <span class="pnl-row-value font-bold" :class="(reportStore.profitLossData.grossProfit ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-500'">
                                            {{ formatCurrency(reportStore.profitLossData.grossProfit) }}
                                        </span>
                                    </div>
                                </div>

                                <!-- Group 3: Expenses & Loss -->
                                <div class="pnl-statement-group">
                                    <div class="pnl-group-title text-amber-700 dark:text-amber-400">
                                        <span>3. المصروفات التشغيلية والتكاليف الأخرى</span>
                                    </div>
                                    <div class="pnl-row indent">
                                        <span class="pnl-row-label">المصروفات التشغيلية والعمومية (General Expenses)</span>
                                        <span class="pnl-row-value text-rose-500">- {{ formatCurrency(reportStore.profitLossData.totalExpenses) }}</span>
                                    </div>
                                    <div class="pnl-row indent">
                                        <span class="pnl-row-label">إجمالي رواتب وأجور الموظفين (Payroll)</span>
                                        <span class="pnl-row-value text-rose-500">- {{ formatCurrency(reportStore.profitLossData.totalSalaries ?? reportStore.profitLossData.totalPayroll ?? 0) }}</span>
                                    </div>
                                    <div class="pnl-row indent">
                                        <span class="pnl-row-label">خسائر التوالف والفاقد بالمخزون (Damages Loss)</span>
                                        <span class="pnl-row-value text-rose-500">- {{ formatCurrency(reportStore.profitLossData.totalDamagedLoss ?? reportStore.profitLossData.totalDamagesCost ?? 0) }}</span>
                                    </div>
                                </div>

                                <!-- Final Group: Net Income -->
                                <div class="pnl-final-box" :class="(reportStore.profitLossData.netProfit ?? 0) >= 0 ? 'profit-box' : 'loss-box'">
                                    <div class="flex items-center justify-between">
                                        <div class="flex flex-col">
                                            <span class="text-xs uppercase tracking-wider font-bold opacity-75">صافي الأرباح التشغيلية</span>
                                            <span class="text-lg font-black">الربح الصافي للفترة (Net Profit / Loss)</span>
                                        </div>
                                        <span class="text-2xl font-black">
                                            {{ formatCurrency(reportStore.profitLossData.netProfit) }}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                        <FileBarChart :size="48" class="text-surface-300 mx-auto mb-4" />
                        <p class="text-surface-500">قم بتحديد الفترة الزمنية واضغط على إنشاء التقرير لعرض النتائج.</p>
                    </div>
                </TabPanel>

                <TabPanel value="monthly" class="px-0 py-2">
                    <!-- Clean Executive Report Toolbar -->
                    <div class="report-toolbar-card no-print mb-4">
                        <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                            <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                                <div class="flex items-center gap-2">
                                    <span class="text-xs font-bold text-surface-500">الفترة:</span>
                                    <InputText type="date" v-model="monthlyReportForm.startDate" class="report-date-input" size="small" />
                                    <span class="text-surface-400 text-xs">إلى</span>
                                    <InputText type="date" v-model="monthlyReportForm.endDate" class="report-date-input" size="small" />
                                </div>
                                <Button label="تحديث" @click="generateMonthlyReport" :loading="reportStore.isLoading" size="small" severity="primary">
                                    <template #icon><RefreshCw :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>
                            
                            <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                                <div class="relative w-full sm:w-64">
                                    <Search :size="15" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                    <InputText v-model="monthlySearchQuery" placeholder="بحث بالبند أو الفئة..." class="ps-9 pe-3 w-full" size="small" />
                                </div>
                                <Button v-if="reportStore.monthlyFinancialData" label="طباعة" severity="secondary" outlined size="small" @click="printMonthlyReport">
                                    <template #icon><Printer :size="14" class="me-1.5" /></template>
                                </Button>
                                <Button v-if="reportStore.monthlyFinancialData" label="تصدير Excel" severity="secondary" outlined size="small" @click="exportMonthlyReportCsv">
                                    <template #icon><Download :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div v-if="reportStore.monthlyFinancialData" class="report-document-container">
                        <!-- Printable Official Header -->
                        <div class="print-official-header">
                            <div class="print-header-content">
                                <div class="print-header-brand">
                                    <h2>التقرير المالي الشامل للأعمال</h2>
                                    <p>نظام إدارة نقاط البيع والمستودعات</p>
                                </div>
                                <div class="print-header-meta">
                                    <p><span>الفترة:</span> {{ monthlyReportForm.startDate }} إلى {{ monthlyReportForm.endDate }}</p>
                                    <p><span>تاريخ الاستخراج:</span> {{ new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- KPI Summary Cards -->
                        <div class="report-kpi-grid mb-4">
                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">إجمالي المبيعات</span>
                                    <div class="kpi-icon-pill green">
                                        <TrendingUp :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-emerald-600 dark:text-emerald-400">
                                    {{ formatCurrency(monthlyReportSummary.totalSales) }}
                                </div>
                                <div class="kpi-subtext">إيرادات المبيعات</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">إجمالي المشتريات</span>
                                    <div class="kpi-icon-pill blue">
                                        <ShoppingBag :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-indigo-600 dark:text-indigo-400">
                                    {{ formatCurrency(monthlyReportSummary.totalPurchases) }}
                                </div>
                                <div class="kpi-subtext">فواتير الشراء الواردة</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">إجمالي المصروفات</span>
                                    <div class="kpi-icon-pill amber">
                                        <TrendingDown :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-rose-600 dark:text-rose-400">
                                    {{ formatCurrency(monthlyReportSummary.totalExpenses) }}
                                </div>
                                <div class="kpi-subtext">المصروفات والرواتب والتوالف</div>
                            </div>

                            <div class="report-kpi-card highlight-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">صافي الدخل</span>
                                    <div class="kpi-icon-pill" :class="monthlyReportSummary.netIncome >= 0 ? 'green' : 'amber'">
                                        <DollarSign :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg font-black" :class="monthlyReportSummary.netIncome >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
                                    {{ formatCurrency(monthlyReportSummary.netIncome) }}
                                </div>
                                <div class="kpi-subtext">النتيجة المالية للفترة</div>
                            </div>
                        </div>

                        <!-- Report DataTable Card -->
                        <div class="report-sheet-card">
                            <div class="report-sheet-header no-print">
                                <div class="flex items-center gap-2">
                                    <FileText :size="18" class="text-primary-600" />
                                    <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">بنود التقرير المالي</span>
                                </div>
                                <span class="text-xs text-surface-500">عدد البنود: {{ filteredMonthlyReportItems.length }}</span>
                            </div>

                            <DataTable
                                :value="filteredMonthlyReportItems"
                                :paginator="!isPrintingMonthly"
                                :rows="isPrintingMonthly ? 999999 : 15"
                                :rowsPerPageOptions="[15, 30, 50, 100]"
                                stripedRows
                                removableSort
                                responsiveLayout="scroll"
                                class="clean-report-datatable"
                            >
                                <Column field="category" header="الفئة المالية" sortable style="min-width: 160px">
                                    <template #body="{ data }">
                                        <span class="report-category-pill">
                                            {{ data.category || data.monthName || 'بند عام' }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="item" header="البيان / البند" sortable style="min-width: 220px">
                                    <template #body="{ data }">
                                        <span class="text-sm font-semibold text-surface-900 dark:text-surface-100">
                                            {{ data.item || '-' }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="value" header="القيمة المالية" sortable style="min-width: 150px; text-align: end">
                                    <template #body="{ data }">
                                        <span v-if="data.type === 'income'" class="font-bold text-emerald-600 text-sm">
                                            {{ formatCurrency(data.value) }}
                                        </span>
                                        <span v-else-if="data.type === 'expense' || data.type === 'summary_expense'" class="font-bold text-rose-500 text-sm">
                                            - {{ formatCurrency(data.value) }}
                                        </span>
                                        <span v-else-if="data.type === 'profit'" class="font-black text-emerald-600 text-base">
                                            {{ formatCurrency(data.value) }}
                                        </span>
                                        <span v-else-if="data.type === 'loss'" class="font-black text-rose-600 text-base">
                                            {{ formatCurrency(data.value) }}
                                        </span>
                                        <span v-else class="font-semibold text-surface-800 dark:text-surface-200 text-sm">
                                            {{ formatCurrency(data.value) }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="notes" header="الملاحظات" style="min-width: 180px">
                                    <template #body="{ data }">
                                        <span class="text-xs text-surface-500 dark:text-surface-400">
                                            {{ data.notes || '—' }}
                                        </span>
                                    </template>
                                </Column>
                            </DataTable>
                        </div>
                    </div>
                    <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                        <Calendar :size="48" class="text-surface-300 mx-auto mb-4" />
                        <p class="text-surface-500">قم بتحديد الفترة الزمنية واضغط على إنشاء التقرير لعرض النتائج.</p>
                    </div>
                </TabPanel>
            </TabPanels>
        </Tabs>
    </div>
</template>

<style scoped>
.reports-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    max-width: 1300px;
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
}

.header-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3rem;
    height: 3rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
}

.page-title {
    font-size: 1.4rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}
.dark .page-title { color: var(--p-surface-0); }

.page-subtitle {
    font-size: 0.825rem;
    color: var(--p-surface-450);
    margin: 0.125rem 0 0;
}

/* PnL Statement Layout */
.pnl-statement-group {
    border-bottom: 1px solid var(--p-surface-150);
    padding-bottom: 0.75rem;
}
.dark .pnl-statement-group { border-color: var(--p-surface-800); }

.pnl-group-title {
    font-size: 0.85rem;
    font-weight: 750;
    margin-bottom: 0.5rem;
}

.pnl-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 0.25rem;
    font-size: 0.9rem;
}

.pnl-row.indent {
    padding-inline-start: 1rem;
    font-size: 0.85rem;
    color: var(--p-surface-600);
}
.dark .pnl-row.indent { color: var(--p-surface-350); }

.pnl-row.subtotal {
    background: var(--p-surface-50);
    border-radius: 0.5rem;
    padding: 0.5rem 0.75rem;
    margin-top: 0.25rem;
}
.dark .pnl-row.subtotal { background: var(--p-surface-800); }

.pnl-final-box {
    border-radius: 0.75rem;
    padding: 1.25rem;
    margin-top: 0.5rem;
}
.pnl-final-box.profit-box {
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    color: #065f46;
}
.dark .pnl-final-box.profit-box {
    background: rgba(16, 185, 129, 0.12);
    border-color: rgba(16, 185, 129, 0.3);
    color: #34d399;
}
.pnl-final-box.loss-box {
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
}
.dark .pnl-final-box.loss-box {
    background: rgba(239, 68, 68, 0.12);
    border-color: rgba(239, 68, 68, 0.3);
    color: #f87171;
}

@media print {
    .no-print {
        display: none !important;
    }
    .reports-page {
        padding: 0 !important;
    }
}
</style>
