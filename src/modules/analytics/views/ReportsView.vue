<script setup>
import { ref, computed, nextTick, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useReportStore } from "@/modules/analytics/stores/reportStore";
import { validateDateRange } from "@/utilities/functions";
import {
    FileBarChart, Printer, Download, HelpCircle, Calendar, DollarSign,
    TrendingUp, TrendingDown, RefreshCw, Search, Layers, ShoppingBag
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const reportStore = useReportStore();

const showHelp = ref(false);


const reportForm = ref({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
});

const monthlyReportForm = ref({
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

watch(() => [monthlyReportForm.value.startDate, monthlyReportForm.value.endDate], ([start, end], [oldStart, oldEnd]) => {
    if (start && end && !validateDateRange(start, end)) {
        if (start !== oldStart) {
            monthlyReportForm.value.startDate = oldStart || end;
        } else if (end !== oldEnd) {
            monthlyReportForm.value.endDate = oldEnd || start;
        }
    }
});

const generatePnlReport = () => {
    if (!validateDateRange(reportForm.value.startDate, reportForm.value.endDate)) {
        return;
    }
    reportStore.fetchProfitLossReport({
        startDate: reportForm.value.startDate,
        endDate: reportForm.value.endDate
    });
};

const generateMonthlyReport = () => {
    if (!validateDateRange(monthlyReportForm.value.startDate, monthlyReportForm.value.endDate)) {
        return;
    }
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

    const isAr = locale.value === 'ar';
    const totalExpenses = (data.generalExpenses || 0) + (data.salaryExpenses || 0) + (data.damagedInventoryLoss || 0);

    return [
        { category: isAr ? 'المبيعات والإيرادات' : 'Sales & Revenue', item: isAr ? 'إجمالي إيرادات المبيعات (Sales Revenue)' : 'Total Sales Revenue', value: data.salesRevenue || 0, type: 'income', notes: isAr ? `عدد عمليات البيع: ${data.salesCount || 0}` : `Sales Count: ${data.salesCount || 0}` },
        { category: isAr ? 'المشتريات والموردين' : 'Purchases & Suppliers', item: isAr ? 'إجمالي فواتير المشتريات (Purchases)' : 'Total Purchase Invoices', value: data.purchaseTotal || 0, type: 'expense', notes: isAr ? 'إجمالي قيمة الفواتير الواردة' : 'Total inbound purchase invoices' },
        { category: isAr ? 'المشتريات والموردين' : 'Purchases & Suppliers', item: isAr ? 'إجمالي المدفوعات للموردين' : 'Total Payments to Suppliers', value: data.supplierPaymentsTotal || 0, type: 'info', notes: isAr ? 'سدادات خزانة للموردين' : 'Treasury payments to suppliers' },
        { category: isAr ? 'المصروفات والرواتب' : 'Expenses & Payroll', item: isAr ? 'المصروفات التشغيلية والعمومية' : 'Operating & General Expenses', value: data.generalExpenses || 0, type: 'expense', notes: isAr ? 'إيجار، كهرباء، صيانة...' : 'Rent, electricity, maintenance...' },
        { category: isAr ? 'المصروفات والرواتب' : 'Expenses & Payroll', item: isAr ? 'إجمالي رواتب الموظفين (Payroll)' : 'Total Employee Payroll', value: data.salaryExpenses || 0, type: 'expense', notes: isAr ? 'أجور مستحقة ومدفوعة' : 'Salaries due & paid' },
        { category: isAr ? 'المصروفات والرواتب' : 'Expenses & Payroll', item: isAr ? 'خسائر التوالف والفاقد (Damages)' : 'Inventory Damages Loss', value: data.damagedInventoryLoss || 0, type: 'expense', notes: isAr ? 'تكلفة الأصناف التالفة' : 'Damaged items cost' },
        { category: isAr ? 'المصروفات والرواتب' : 'Expenses & Payroll', item: isAr ? 'إجمالي التكاليف والمصروفات الكلية' : 'Total Overall Expenses & Costs', value: totalExpenses, type: 'summary_expense', notes: isAr ? 'مجموع المصروفات والرواتب والتوالف' : 'Sum of expenses, payroll, and damages' },
        { category: isAr ? 'تقييم المخزون' : 'Inventory Valuation', item: isAr ? 'قيمة مخزون بداية الفترة (Opening Stock)' : 'Opening Inventory Value', value: data.openingInventoryValue || 0, type: 'info', notes: isAr ? 'تقدير تاريخ بداية التقرير' : 'Valuation at start of period' },
        { category: isAr ? 'تقييم المخزون' : 'Inventory Valuation', item: isAr ? 'قيمة مخزون نهاية الفترة (Closing Stock)' : 'Closing Inventory Value', value: data.closingInventoryValue || 0, type: 'info', notes: isAr ? 'تقدير تاريخ نهاية التقرير' : 'Valuation at end of period' },
        { category: isAr ? 'الحسابات الآجلة' : 'Receivables & Payables', item: isAr ? 'مستحقات المبيعات الآجلة (Receivables)' : 'Customer Outstanding Receivables', value: data.customerOutstandingReceivables || 0, type: 'info', notes: isAr ? 'ديون متبقية على العملاء' : 'Receivables remaining from customers' },
        { category: isAr ? 'الحسابات الآجلة' : 'Receivables & Payables', item: isAr ? 'التزامات المشتريات الآجلة (Payables)' : 'Supplier Outstanding Payables', value: data.supplierOutstandingPayables || 0, type: 'info', notes: isAr ? 'ديون متبقية للموردين' : 'Payables remaining to suppliers' },
        { category: isAr ? 'صافي الربح' : 'Net Profit', item: isAr ? 'صافي الدخل / الربح النهائي (Net Profit)' : 'Net Income / Final Profit', value: data.netProfit || 0, type: (data.netProfit || 0) >= 0 ? 'profit' : 'loss', notes: isAr ? 'النتيجة المالية النهائية للفترة' : 'Final net period result' }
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

const { t, locale } = useI18n();

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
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

// ── Reports Help Guide Content ──
const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'التقارير التحليلية والأداء المالي' : 'Financial Analytics & Profitability',
            icon: FileBarChart,
            color: 'rgba(99, 102, 241, 0.12)',
            iconColor: '#6366f1',
            steps: [
                {
                    title: isAr ? 'قائمة الأرباح والخسائر (P&L)' : 'Profit & Loss Statement (P&L)',
                    desc: isAr ? 'تحليل شامل للمبيعات، تكلفة البضاعة المباعة (COGS)، المصروفات، وصافي الربح المحقق.' : 'Comprehensive analysis of revenue, cost of goods sold (COGS), operating expenses, and net profit.'
                },
                {
                    title: isAr ? 'التقرير المالي الشهري والمقارنات' : 'Monthly Performance & Trend Comparison',
                    desc: isAr ? 'مقارنة الأداء المالي بين الشهور المختلفة واستكشاف معدلات النمو وتدفقات السيولة.' : 'Compare financial metrics across consecutive months to monitor growth and cash flow.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'حدد الفترة الزمنية بدقة لمقارنة الأرباح بين المواسم والشهور.',
        'يمكنك طباعة التقرير بصيغة رسمية أو تصديره إلى Excel/CSV بضغطة واحدة.'
    ] : [
        'Set custom date intervals to compare seasonal margins and performance trends.',
        'Print formatted executive reports or export structured raw data to CSV/Excel.'
    ];
});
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
                <button class="help-icon-btn cursor-pointer" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
            </div>
        </div>

        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'التقارير المالية والأداء' : 'Financial Analytics & Reports'"
            :page-subtitle="locale === 'ar' ? 'تقارير المبيعات، الأرباح والخسائر، وحركة المخزون' : 'Profit & loss statements, revenue breakdowns, and monthly financial summaries'"
            :page-icon="FileBarChart"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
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
                                    <h2>{{ locale === 'ar' ? 'قائمة الأرباح والخسائر (Income Statement)' : 'Profit & Loss Statement (Income Statement)' }}</h2>
                                    <p>{{ locale === 'ar' ? 'نظام إدارة نقاط البيع والمستودعات' : 'POS & Inventory Management System' }}</p>
                                </div>
                                <div class="print-header-meta font-mono">
                                    <p><span>{{ locale === 'ar' ? 'الفترة:' : 'Period:' }}</span> {{ reportForm.startDate }} {{ locale === 'ar' ? 'إلى' : 'to' }} {{ reportForm.endDate }}</p>
                                    <p><span>{{ $t('common.date') }}:</span> {{ new Date().toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' }) }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- KPI Summary Strip -->
                        <div class="report-kpi-grid mb-4">
                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي المبيعات' : 'Total Revenue' }}</span>
                                    <div class="kpi-icon-pill green">
                                         <TrendingUp :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-emerald-600 dark:text-emerald-400 font-mono">
                                    {{ formatCurrency(reportStore.profitLossData.totalSales) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'إيرادات المبيعات المحققة' : 'Net sales revenue' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'مجمل الربح (Gross Profit)' : 'Gross Profit' }}</span>
                                    <div class="kpi-icon-pill blue">
                                        <Layers :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-indigo-600 dark:text-indigo-400 font-mono">
                                    {{ formatCurrency(reportStore.profitLossData.grossProfit) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'المبيعات بعد خصم تكلفة البضاعة' : 'Revenue minus cost of goods' }}</div>
                            </div>

                            <div class="report-kpi-card highlight-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'صافي الربح النهائي (Net Profit)' : 'Net Profit' }}</span>
                                    <div class="kpi-icon-pill" :class="(reportStore.profitLossData.netProfit ?? 0) >= 0 ? 'green' : 'amber'">
                                        <DollarSign :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg font-black font-mono" :class="(reportStore.profitLossData.netProfit ?? 0) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
                                    {{ formatCurrency(reportStore.profitLossData.netProfit) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'الربح بعد خصم كافة المصروفات والتوالف' : 'Profit after all expenses & damages' }}</div>
                            </div>
                        </div>

                        <!-- Statement Document Sheet -->
                        <div class="report-sheet-card">
                            <div class="report-sheet-header no-print">
                                <div class="flex items-center gap-2">
                                    <FileBarChart :size="18" class="text-primary-600" />
                                    <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">{{ locale === 'ar' ? 'بيان الدخل التفصيلي للأعمال' : 'Detailed Income Statement' }}</span>
                                </div>
                            </div>

                            <div class="p-4 sm:p-6 flex flex-col gap-4">
                                <!-- Group 1: Revenues -->
                                <div class="pnl-statement-group">
                                    <div class="pnl-group-title text-emerald-700 dark:text-emerald-400">
                                        <span>{{ locale === 'ar' ? '1. الإيرادات والمبيعات' : '1. Revenue & Sales' }}</span>
                                    </div>
                                    <div class="pnl-row">
                                        <span class="pnl-row-label">{{ locale === 'ar' ? 'إجمالي إيرادات المبيعات (Net Sales Revenue)' : 'Net Sales Revenue' }}</span>
                                        <span class="pnl-row-value text-emerald-600 font-bold font-mono">{{ formatCurrency(reportStore.profitLossData.totalSales) }}</span>
                                    </div>
                                </div>

                                <!-- Group 2: Cost of Goods Sold -->
                                <div class="pnl-statement-group">
                                    <div class="pnl-group-title text-surface-700 dark:text-surface-300">
                                        <span>{{ locale === 'ar' ? '2. تكلفة البضاعة المباعة (COGS)' : '2. Cost of Goods Sold (COGS)' }}</span>
                                    </div>
                                    <div class="pnl-row">
                                        <span class="pnl-row-label">{{ locale === 'ar' ? 'إجمالي تكلفة المبيعات (Cost of Goods Sold)' : 'Cost of Goods Sold' }}</span>
                                        <span class="pnl-row-value text-rose-500 font-semibold font-mono">- {{ formatCurrency(reportStore.profitLossData.totalCogs ?? reportStore.profitLossData.totalCostOfGoodsSold ?? 0) }}</span>
                                    </div>
                                    <div class="pnl-row subtotal">
                                        <span class="pnl-row-label font-bold text-surface-900 dark:text-surface-100">{{ locale === 'ar' ? 'مجمل الربح (Gross Profit)' : 'Gross Profit' }}</span>
                                        <span class="pnl-row-value font-bold font-mono" :class="(reportStore.profitLossData.grossProfit ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-500'">
                                            {{ formatCurrency(reportStore.profitLossData.grossProfit) }}
                                        </span>
                                    </div>
                                </div>

                                <!-- Group 3: Expenses & Loss -->
                                <div class="pnl-statement-group">
                                    <div class="pnl-group-title text-amber-700 dark:text-amber-400">
                                        <span>{{ locale === 'ar' ? '3. المصروفات التشغيلية والتكاليف الأخرى' : '3. Operating Expenses & Other Costs' }}</span>
                                    </div>
                                    <div class="pnl-row indent">
                                        <span class="pnl-row-label">{{ locale === 'ar' ? 'المصروفات التشغيلية والعمومية (General Expenses)' : 'General & Operating Expenses' }}</span>
                                        <span class="pnl-row-value text-rose-500 font-mono">- {{ formatCurrency(reportStore.profitLossData.totalExpenses) }}</span>
                                    </div>
                                    <div class="pnl-row indent">
                                        <span class="pnl-row-label">{{ locale === 'ar' ? 'إجمالي رواتب وأجور الموظفين (Payroll)' : 'Staff Payroll & Salaries' }}</span>
                                        <span class="pnl-row-value text-rose-500 font-mono">- {{ formatCurrency(reportStore.profitLossData.totalSalaries ?? reportStore.profitLossData.totalPayroll ?? 0) }}</span>
                                    </div>
                                    <div class="pnl-row indent">
                                        <span class="pnl-row-label">{{ locale === 'ar' ? 'خسائر التوالف والفاقد بالمخزون (Damages Loss)' : 'Damages & Inventory Loss' }}</span>
                                        <span class="pnl-row-value text-rose-500 font-mono">- {{ formatCurrency(reportStore.profitLossData.totalDamagedLoss ?? reportStore.profitLossData.totalDamagesCost ?? 0) }}</span>
                                    </div>
                                </div>

                                <!-- Final Group: Net Income -->
                                <div class="pnl-final-box" :class="(reportStore.profitLossData.netProfit ?? 0) >= 0 ? 'profit-box' : 'loss-box'">
                                    <div class="flex items-center justify-between">
                                        <div class="flex flex-col">
                                            <span class="text-xs uppercase tracking-wider font-bold opacity-75">{{ locale === 'ar' ? 'صافي الأرباح التشغيلية' : 'Operating Net Result' }}</span>
                                            <span class="text-lg font-black">{{ locale === 'ar' ? 'الربح الصافي للفترة (Net Profit / Loss)' : 'Net Profit / Loss for Period' }}</span>
                                        </div>
                                        <span class="text-2xl font-black font-mono">
                                            {{ formatCurrency(reportStore.profitLossData.netProfit) }}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                        <FileBarChart :size="48" class="text-surface-300 mx-auto mb-4" />
                        <p class="text-surface-500">{{ locale === 'ar' ? 'قم بتحديد الفترة الزمنية واضغط على إنشاء التقرير لعرض النتائج.' : 'Select a date range and click refresh to generate the report.' }}</p>
                    </div>
                </TabPanel>

                <TabPanel value="monthly" class="px-0 py-2">
                    <!-- Clean Executive Report Toolbar -->
                    <div class="report-toolbar-card no-print mb-4">
                        <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                            <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                                <div class="flex items-center gap-2">
                                    <span class="text-xs font-bold text-surface-500">{{ $t('reports.dateRange') }}:</span>
                                    <InputText type="date" v-model="monthlyReportForm.startDate" class="report-date-input font-mono" size="small" />
                                    <span class="text-surface-400 text-xs">{{ $t('common.to') }}</span>
                                    <InputText type="date" v-model="monthlyReportForm.endDate" class="report-date-input font-mono" size="small" />
                                </div>
                                <Button :label="$t('common.refresh')" @click="generateMonthlyReport" :loading="reportStore.isLoading" size="small" severity="primary">
                                    <template #icon><RefreshCw :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>
                            
                            <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                                <div class="relative w-full sm:w-64">
                                    <Search :size="15" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                    <InputText v-model="monthlySearchQuery" :placeholder="locale === 'ar' ? 'بحث بالبند أو الفئة...' : 'Search by item or category...'" class="ps-9 pe-3 w-full" size="small" />
                                </div>
                                <Button v-if="reportStore.monthlyFinancialData" :label="locale === 'ar' ? 'طباعة' : 'Print'" severity="secondary" outlined size="small" @click="printMonthlyReport">
                                    <template #icon><Printer :size="14" class="me-1.5" /></template>
                                </Button>
                                <Button v-if="reportStore.monthlyFinancialData" :label="locale === 'ar' ? 'تصدير Excel' : 'Export Excel'" severity="secondary" outlined size="small" @click="exportMonthlyReportCsv">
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
                                    <h2>{{ locale === 'ar' ? 'التقرير المالي الشامل للأعمال' : 'Comprehensive Financial Statement' }}</h2>
                                    <p>{{ locale === 'ar' ? 'نظام إدارة نقاط البيع والمستودعات' : 'POS & Inventory Management System' }}</p>
                                </div>
                                <div class="print-header-meta font-mono">
                                    <p><span>{{ locale === 'ar' ? 'الفترة:' : 'Period:' }}</span> {{ monthlyReportForm.startDate }} {{ locale === 'ar' ? 'إلى' : 'to' }} {{ monthlyReportForm.endDate }}</p>
                                    <p><span>{{ $t('common.date') }}:</span> {{ new Date().toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' }) }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- KPI Summary Cards -->
                        <div class="report-kpi-grid mb-4">
                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي المبيعات' : 'Total Revenue' }}</span>
                                    <div class="kpi-icon-pill green">
                                        <TrendingUp :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-emerald-600 dark:text-emerald-400 font-mono">
                                    {{ formatCurrency(monthlyReportSummary.totalSales) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'إيرادات المبيعات' : 'Sales Revenue' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي المشتريات' : 'Total Purchases' }}</span>
                                    <div class="kpi-icon-pill blue">
                                        <ShoppingBag :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-indigo-600 dark:text-indigo-400 font-mono">
                                    {{ formatCurrency(monthlyReportSummary.totalPurchases) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'فواتير الشراء الواردة' : 'Incoming Invoices' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي المصروفات' : 'Total Expenses' }}</span>
                                    <div class="kpi-icon-pill amber">
                                        <TrendingDown :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-rose-600 dark:text-rose-400 font-mono">
                                    {{ formatCurrency(monthlyReportSummary.totalExpenses) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'المصروفات والرواتب والتوالف' : 'Expenses, payroll, & damages' }}</div>
                            </div>

                            <div class="report-kpi-card highlight-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'صافي الدخل' : 'Net Income' }}</span>
                                    <div class="kpi-icon-pill" :class="monthlyReportSummary.netIncome >= 0 ? 'green' : 'amber'">
                                        <DollarSign :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg font-black font-mono" :class="monthlyReportSummary.netIncome >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
                                    {{ formatCurrency(monthlyReportSummary.netIncome) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'النتيجة المالية للفترة' : 'Financial result for period' }}</div>
                            </div>
                        </div>

                        <!-- Report DataTable Card -->
                        <div class="report-sheet-card">
                            <div class="report-sheet-header no-print">
                                <div class="flex items-center gap-2">
                                    <FileText :size="18" class="text-primary-600" />
                                    <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">{{ locale === 'ar' ? 'بنود التقرير المالي' : 'Financial Statement Items' }}</span>
                                </div>
                                <span class="text-xs text-surface-500 font-mono">{{ locale === 'ar' ? `عدد البنود: ${filteredMonthlyReportItems.length}` : `Total Items: ${filteredMonthlyReportItems.length}` }}</span>
                            </div>

                            <DataTable
                                :value="filteredMonthlyReportItems"
                                :paginator="!isPrintingMonthly"
                                :rows="isPrintingMonthly ? 999999 : 15"
                                :rowsPerPageOptions="[15, 30, 50, 100]"
                                stripedRows
                                removableSort
                                class="clean-report-datatable"
                            >
                                <Column field="category" :header="locale === 'ar' ? 'الفئة المالية' : 'Financial Category'" sortable style="width: 20%">
                                    <template #body="{ data }">
                                        <span class="report-category-pill">
                                            {{ data.category || data.monthName || (locale === 'ar' ? 'بند عام' : 'General') }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="item" :header="locale === 'ar' ? 'البيان / البند' : 'Statement Item'" sortable style="width: 35%">
                                    <template #body="{ data }">
                                        <span class="text-sm font-semibold text-surface-900 dark:text-surface-100">
                                            {{ data.item || '-' }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="value" :header="locale === 'ar' ? 'القيمة المالية' : 'Amount'" sortable style="width: 25%; text-align: end">
                                    <template #body="{ data }">
                                        <span v-if="data.type === 'income'" class="font-bold text-emerald-600 text-sm font-mono">
                                            {{ formatCurrency(data.value) }}
                                        </span>
                                        <span v-else-if="data.type === 'expense' || data.type === 'summary_expense'" class="font-bold text-rose-500 text-sm font-mono">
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

                                <Column field="notes" :header="locale === 'ar' ? 'الملاحظات' : 'Notes'" style="width: 20%">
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
