<script setup>
import { ref, onMounted, computed, nextTick, watch } from "vue";
import { useI18n } from "vue-i18n";
import { exportToExcel, readExcelToJson } from "@/utilities/fileProcessor";
import { useExpenseStore } from "@/modules/finance/stores/expenseStore";
import { validateDateRange } from "@/utilities/functions";
import { useReportStore } from "@/modules/analytics/stores/reportStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    DollarSign, Plus, Search, HelpCircle, FileText, List, Printer,
    Download, RefreshCw, TrendingDown, Tag as TagIcon, Hash, FileBarChart,
    FileSpreadsheet, Upload, FileCheck, Check
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const expenseStore = useExpenseStore();
const reportStore = useReportStore();
const toastStore = useToastStore();

// ── Excel Import State ──
const showImportDialog = ref(false);
const fileInputRef = ref(null);
const importFile = ref(null);
const importRows = ref([]);
const isImporting = ref(false);
const importSummary = ref({ total: 0, valid: 0, invalid: 0 });

const triggerFileInput = () => {
    if (fileInputRef.value) {
        fileInputRef.value.click();
    }
};

const downloadSampleExcel = () => {
    const sampleData = [
        {
            "التاريخ": new Date().toISOString().split('T')[0],
            "الفئة": "مرافق وفواتير",
            "المبلغ": 450.00,
            "البيان / الوصف": "فاتورة كهرباء المحل عن شهر مايو"
        },
        {
            "التاريخ": new Date().toISOString().split('T')[0],
            "الفئة": "إيجار",
            "المبلغ": 3500.00,
            "البيان / الوصف": "إيجار المقر الشهري"
        },
        {
            "التاريخ": new Date().toISOString().split('T')[0],
            "الفئة": "صيانة ونظافة",
            "المبلغ": 150.00,
            "البيان / الوصف": "شراء أدوات نظافة"
        }
    ];

    exportToExcel(sampleData, "قالب_استيراد_المصروفات.xlsx", "المصروفات");
};

const mapCategoryName = (catStr) => {
    const s = (catStr || "").trim();
    if (/مرافق|كهرباء|مياه|غاز|انترنت|utilities/i.test(s)) return "UTILITIES";
    if (/ايجار|إيجار|rent/i.test(s)) return "RENT";
    if (/صيانة|نظافة|اصلاح|maintenance/i.test(s)) return "MAINTENANCE";
    if (/تسويق|اعلان|marketing/i.test(s)) return "MARKETING";
    if (/ادوات|مكتب|supplies/i.test(s)) return "SUPPLIES";
    return "OTHER";
};

const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    importFile.value = file;

    try {
        const rawJson = await readExcelToJson(file);

        if (!rawJson || rawJson.length === 0) {
            toastStore.addWarningToast("الملف فارغ أو لا يحتوي على صفوف بيانات صالحة");
            importRows.value = [];
            return;
        }

        importRows.value = rawJson.map((row, idx) => {
                const dateStr = String(row["التاريخ"] || row["تاريخ"] || row["Date"] || row["date"] || "").trim();
                const categoryStr = String(row["الفئة"] || row["التصنيف"] || row["القسم"] || row["Category"] || row["category"] || "عام").trim();
                const amount = parseFloat(row["المبلغ"] || row["القيمة"] || row["Amount"] || row["amount"] || row["السعر"] || 0) || 0;
                const description = String(row["البيان / الوصف"] || row["البيان"] || row["الوصف"] || row["Description"] || row["description"] || row["Notes"] || "").trim();

                let resolvedDate = null;
                if (dateStr) {
                    const parsed = new Date(dateStr);
                    if (!isNaN(parsed.getTime())) {
                        resolvedDate = parsed.toISOString();
                    }
                }

                const isValid = amount > 0;

                return {
                    rowIndex: idx + 2,
                    expenseDate: resolvedDate,
                    category: mapCategoryName(categoryStr),
                    categoryRaw: categoryStr || "عام",
                    amount,
                    description: description || "مصروف مستورد من إكسيل",
                    isValid,
                    errorMessage: isValid ? null : "المبلغ يجب أن يكون أكبر من 0"
                };
            });

            importSummary.value = {
                total: importRows.value.length,
                valid: importRows.value.filter((r) => r.isValid).length,
                invalid: importRows.value.filter((r) => !r.isValid).length,
            };
        } catch (err) {
            console.error("Failed to parse excel file:", err);
            toastStore.addErrorToast("فشل في قراءة ملف الإكسيل. يرجى التأكد من صيغة الملف (.xlsx أو .csv).");
        }
    };

const executeImport = async () => {
    const validItems = importRows.value.filter((r) => r.isValid);
    if (validItems.length === 0) {
        toastStore.addWarningToast("لا توجد مصروفات صالحة للاستيراد");
        return;
    }

    isImporting.value = true;
    try {
        const payload = validItems.map(item => ({
            category: item.category,
            amount: item.amount,
            expenseDate: item.expenseDate,
            description: item.description
        }));

        await expenseStore.importExpenses(payload);
        showImportDialog.value = false;
        importFile.value = null;
        importRows.value = [];
    } catch (err) {
        // Handled in store
    } finally {
        isImporting.value = false;
    }
};

const resetImportState = () => {
    importFile.value = null;
    importRows.value = [];
    if (fileInputRef.value) fileInputRef.value.value = "";
};

const showHelp = ref(false);


const filters = ref({ global: { value: "", matchMode: "contains" } });
const showExpenseDialog = ref(false);

const expenseForm = ref({
    expenseDate: new Date().toISOString().split('T')[0],
    category: "UTILITIES",
    amount: 0,
    description: ""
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

onMounted(() => {
    expenseStore.fetchExpenses();
    generateReport();
});

const openNewExpense = () => {
    expenseForm.value = {
        expenseDate: new Date().toISOString().split('T')[0],
        category: "UTILITIES",
        amount: 0,
        description: ""
    };
    showExpenseDialog.value = true;
};

const submitExpense = async () => {
    try {
        const payload = {
            ...expenseForm.value,
            expenseDate: new Date(expenseForm.value.expenseDate).toISOString()
        };
        await expenseStore.logExpense(payload);
        showExpenseDialog.value = false;
    } catch {
        // Handled
    }
};

const generateReport = () => {
    if (!validateDateRange(reportForm.value.startDate, reportForm.value.endDate)) {
        return;
    }
    reportStore.fetchExpensesReport({
        startDate: new Date(reportForm.value.startDate).toISOString(),
        endDate: new Date(reportForm.value.endDate + 'T23:59:59').toISOString()
    });
};

// ── Expenses Report Helpers ──
const isPrintingReport = ref(false);
const reportSearchQuery = ref("");

const reportItems = computed(() => {
    const data = reportStore.expensesData;
    if (!data) return [];
    if (Array.isArray(data)) return data;
    return data.items || data.expenses || data.records || [];
});

const filteredReportItems = computed(() => {
    const q = reportSearchQuery.value.trim().toLowerCase();
    if (!q) return reportItems.value;
    return reportItems.value.filter(item =>
        (item.description && item.description.toLowerCase().includes(q)) ||
        (item.category && item.category.toLowerCase().includes(q)) ||
        (item.categoryName && item.categoryName.toLowerCase().includes(q))
    );
});

const reportSummary = computed(() => {
    const data = reportStore.expensesData;
    const items = reportItems.value;

    const totalAmount = (data && !Array.isArray(data) && data.totalAmount !== undefined)
        ? Number(data.totalAmount || 0)
        : items.reduce((s, i) => s + (i.amount || 0), 0);

    const totalCount = items.length || (data && data.totalCount) || 0;
    const avgExpense = totalCount > 0 ? (totalAmount / totalCount) : 0;

    return { totalAmount, totalCount, avgExpense };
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

    let csvContent = "\uFEFFالتاريخ,الفئة,البيان / الوصف,المبلغ\n";
    items.forEach(item => {
        const date = item.expenseDate ? new Date(item.expenseDate).toLocaleDateString(locale.value === 'ar' ? 'ar-EG' : 'en-US') : '';
        const cat = `"${getCategoryLabel(item.category || item.categoryName)}"`;
        const desc = `"${(item.description || '').replace(/"/g, '""')}"`;
        const amt = item.amount || 0;
        csvContent += `${date},${cat},${desc},${amt}\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `تقرير_المصروفات_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric"
    });
};

const categories = computed(() => [
    { label: locale.value === "ar" ? "فواتير/خدمات (كهرباء، ماء...)" : "Utilities (Electricity, Water...)", value: "UTILITIES" },
    { label: locale.value === "ar" ? "إيجار" : "Rent", value: "RENT" },
    { label: locale.value === "ar" ? "صيانة" : "Maintenance", value: "MAINTENANCE" },
    { label: locale.value === "ar" ? "أدوات/لوازم" : "Supplies & Stationery", value: "SUPPLIES" },
    { label: locale.value === "ar" ? "أخرى" : "Other", value: "OTHER" }
]);

const getCategoryLabel = (val) => {
    return categories.value.find(c => c.value === val)?.label || val;
};

// ── Expenses Help Guide Content ──
const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'تسجيل المصروفات والنفقات التشغيلية' : 'Operating Expenses & Outlays',
            icon: DollarSign,
            color: 'rgba(245, 158, 11, 0.12)',
            iconColor: '#f59e0b',
            steps: [
                {
                    title: isAr ? 'تسجيل المصروف وتصنيفه' : 'Expense Entry & Categorization',
                    desc: isAr ? 'أدخل المبلغ والبيان مع تصنيف المصروف (إيجار / فواتير ومرافق / صيانة / نثريات).' : 'Enter outlay amount, description, and category (Rent / Utilities / Maintenance / Supplies).'
                },
                {
                    title: isAr ? 'التأثير المالي على أرباح الوردية والفرع' : 'Financial Impact & Net Profit',
                    desc: isAr ? 'تخصم المصروفات اليومية تلقائياً من الأرباح الإجمالية لتحديد صافي الدخل الحقيقي.' : 'Expenses are deducted from gross revenues to accurately determine net operating profits.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك استيراد سجل المصروفات من ملف Excel أو تصدير التقارير الشهرية بصيغة CSV.',
        'تسجيل كافة النثريات بدقة يضمن سلامة تقفيل الدرج النقدي للوردية وصافي الأرباح.'
    ] : [
        'Import bulk expenses from Excel spreadsheets or export monthly summaries to CSV.',
        'Accurate daily expense logging ensures precise cashier shift reconciliation and P&L accuracy.'
    ];
});
</script>

<template>
    <div class="expenses-page">
        <div class="page-header">
            <div class="flex items-center gap-3">
                <div class="header-icon-wrap bg-amber-50 border-amber-100">
                    <DollarSign :size="28" class="text-amber-500" />
                </div>
                <div>
                    <h1 class="page-title">{{ $t('expenses.title') }}</h1>
                    <p class="page-subtitle">{{ $t('expenses.subtitle') }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button class="help-icon-btn cursor-pointer" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
                <Button :label="$t('common.importExcel')" outlined severity="success" @click="showImportDialog = true">
                    <template #icon>
                        <FileSpreadsheet :size="17" class="me-1" />
                    </template>
                </Button>
                <Button :label="$t('expenses.addExpense')" @click="openNewExpense" class="cursor-pointer">
                    <template #icon>
                        <Plus :size="18" />
                    </template>
                </Button>
            </div>
        </div>

        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'إدارة المصروفات والنفقات' : 'Operating Expenses Ledger'"
            :page-subtitle="locale === 'ar' ? 'تسجيل النفقات التشغيلية ومصاريف الفرع وحسابات الأرباح' : 'Daily operational costs, utilities, rent, and profitability impacts'"
            :page-icon="DollarSign"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />

        <Tabs value="data">
            <TabList>
                <Tab value="data"><List class="inline-block me-2" :size="16" />{{ $t('expenses.title') }}</Tab>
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
                            :value="expenseStore.expenses"
                            :loading="expenseStore.loading"
                            paginator
                            :rows="15"
                            v-model:filters="filters"
                            :globalFilterFields="['category', 'description']"
                            :emptyMessage="$t('common.noResults')"
                            stripedRows
                            removableSort
                            class="main-table"
                        >
                            <Column field="expenseDate" :header="$t('common.date')" sortable>
                                <template #body="{ data }"><span class="font-mono">{{ formatDate(data.expenseDate) }}</span></template>
                            </Column>
                            <Column field="category" :header="locale === 'ar' ? 'الفئة' : 'Category'" sortable>
                                <template #body="{ data }">
                                    <span class="status-chip bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300 font-medium">
                                        {{ getCategoryLabel(data.category) }}
                                    </span>
                                </template>
                            </Column>
                            <Column field="amount" :header="locale === 'ar' ? 'المبلغ' : 'Amount'" sortable>
                                <template #body="{ data }">
                                    <span class="font-bold text-red-500 font-mono">{{ formatCurrency(data.amount) }}</span>
                                </template>
                            </Column>
                            <Column field="description" :header="locale === 'ar' ? 'الوصف' : 'Description'"></Column>
                            <Column field="createdBy" :header="locale === 'ar' ? 'بواسطة' : 'Created By'"></Column>
                        </DataTable>
                    </div>
                </TabPanel>

                <TabPanel value="report" class="px-0 py-2">
                    <!-- Clean Executive Report Toolbar -->
                    <div class="report-toolbar-card no-print mb-4">
                        <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                            <!-- Left: Date Filters -->
                            <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                                <div class="flex items-center gap-2">
                                    <span class="text-xs font-bold text-surface-500">{{ locale === 'ar' ? 'الفترة:' : 'Period:' }}</span>
                                    <InputText type="date" v-model="reportForm.startDate" class="report-date-input font-mono" size="small" />
                                    <span class="text-surface-400 text-xs">{{ locale === 'ar' ? 'إلى' : 'to' }}</span>
                                    <InputText type="date" v-model="reportForm.endDate" class="report-date-input font-mono" size="small" />
                                </div>
                                <Button :label="locale === 'ar' ? 'تحديث' : 'Refresh'" @click="generateReport" :loading="reportStore.isLoading" size="small" severity="primary">
                                    <template #icon><RefreshCw :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>

                            <!-- Right: Search & Actions -->
                            <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                                <div class="relative w-full sm:w-64">
                                    <Search :size="15" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                    <InputText v-model="reportSearchQuery" :placeholder="locale === 'ar' ? 'بحث بالبيان أو الفئة...' : 'Search by description or category...'" class="ps-9 pe-3 w-full" size="small" />
                                </div>
                                <Button v-if="reportStore.expensesData" :label="locale === 'ar' ? 'طباعة' : 'Print'" severity="secondary" outlined size="small" @click="printReport">
                                    <template #icon><Printer :size="14" class="me-1.5" /></template>
                                </Button>
                                <Button v-if="reportStore.expensesData" :label="locale === 'ar' ? 'تصدير Excel' : 'Export Excel'" severity="secondary" outlined size="small" @click="exportReportCsv">
                                    <template #icon><Download :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div v-if="reportStore.expensesData" class="report-document-container">
                        <!-- Official Clean Printable Header -->
                        <div class="print-official-header">
                            <div class="print-header-content">
                                <div class="print-header-brand">
                                    <h2>{{ locale === 'ar' ? 'تقرير المصروفات والنفقات التشغيلية' : 'Expenses & Operating Costs Statement' }}</h2>
                                    <p>{{ locale === 'ar' ? 'نظام إدارة نقاط البيع والمستودعات' : 'POS & Inventory Management System' }}</p>
                                </div>
                                <div class="print-header-meta font-mono">
                                    <p><span>{{ locale === 'ar' ? 'الفترة:' : 'Period:' }}</span> {{ reportForm.startDate }} {{ locale === 'ar' ? 'إلى' : 'to' }} {{ reportForm.endDate }}</p>
                                    <p><span>{{ locale === 'ar' ? 'تاريخ الاستخراج:' : 'Generated Date:' }}</span> {{ new Date().toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' }) }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- Sleek Metric Strip -->
                        <div class="report-kpi-grid mb-4">
                            <div class="report-kpi-card highlight-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي المصروفات' : 'Total Expenses' }}</span>
                                    <div class="kpi-icon-pill amber">
                                        <TrendingDown :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-rose-600 dark:text-rose-400 font-mono">
                                    {{ formatCurrency(reportSummary.totalAmount) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'إجمالي النفقات خلال الفترة' : 'Total expenses in period' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'عدد العمليات' : 'Operations Count' }}</span>
                                    <div class="kpi-icon-pill blue">
                                        <FileText :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-surface-900 dark:text-surface-100 font-mono">
                                    {{ filteredReportItems.length }} <span class="text-xs font-normal text-surface-500 font-mono">{{ locale === 'ar' ? 'حركة صرف' : 'transactions' }}</span>
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'سجلات المصروفات المسجلة' : 'Recorded expense entries' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'متوسط قيمة المصروف' : 'Average Expense' }}</span>
                                    <div class="kpi-icon-pill purple">
                                        <DollarSign :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-surface-800 dark:text-surface-200 font-mono">
                                    {{ formatCurrency(reportSummary.avgExpense) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'متوسط التكلفة للعملية الواحدة' : 'Average cost per transaction' }}</div>
                            </div>
                        </div>

                        <!-- Report Data Sheet Table -->
                        <div class="report-sheet-card">
                            <div class="report-sheet-header no-print">
                                <div class="flex items-center gap-2">
                                    <FileText :size="18" class="text-primary-600" />
                                    <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">{{ locale === 'ar' ? 'بيان حركات المصروفات' : 'Expense Transactions Statement' }}</span>
                                </div>
                                <span class="text-xs text-surface-500 font-mono">{{ locale === 'ar' ? `عدد النتائج: ${filteredReportItems.length} حركة` : `Results: ${filteredReportItems.length} records` }}</span>
                            </div>

                            <DataTable
                                :value="filteredReportItems"
                                :paginator="!isPrintingReport"
                                :rows="isPrintingReport ? 999999 : 15"
                                :rowsPerPageOptions="[15, 30, 50, 100]"
                                stripedRows
                                removableSort
                                class="clean-report-datatable"
                            >
                                <Column field="expenseDate" :header="locale === 'ar' ? 'التاريخ' : 'Date'" sortable style="width: 18%">
                                    <template #body="{ data }">
                                        <span class="text-sm font-medium text-surface-700 dark:text-surface-300 font-mono">{{ formatDate(data.expenseDate || data.date) }}</span>
                                    </template>
                                </Column>

                                <Column field="category" :header="locale === 'ar' ? 'الفئة' : 'Category'" sortable style="width: 17%">
                                    <template #body="{ data }">
                                        <span class="report-category-pill">
                                            {{ getCategoryLabel(data.category || data.categoryName) }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="description" :header="locale === 'ar' ? 'البيان / الوصف' : 'Description'" style="width: 40%">
                                    <template #body="{ data }">
                                        <span class="text-sm font-medium text-surface-900 dark:text-surface-100">{{ data.description || (locale === 'ar' ? 'بدون بيان' : 'No description') }}</span>
                                    </template>
                                </Column>

                                <Column field="amount" :header="locale === 'ar' ? 'المبلغ' : 'Amount'" sortable style="width: 25%; text-align: end">
                                    <template #body="{ data }">
                                        <span class="font-bold text-rose-600 dark:text-rose-400 text-sm font-mono">{{ formatCurrency(data.amount) }}</span>
                                    </template>
                                </Column>

                                <!-- Summary Footer Row -->
                                <template #footer>
                                    <div class="report-table-footer font-mono">
                                        <div class="footer-stat">
                                            <span class="footer-label">{{ locale === 'ar' ? 'إجمالي العمليات:' : 'Total Operations:' }}</span>
                                            <span class="footer-value">{{ filteredReportItems.length }}</span>
                                        </div>
                                        <div class="footer-stat highlight">
                                            <span class="footer-label">{{ locale === 'ar' ? 'إجمالي المصروفات:' : 'Total Expenses:' }}</span>
                                            <span class="footer-value-highlight text-rose-600 font-mono">{{ formatCurrency(reportSummary.totalAmount) }}</span>
                                        </div>
                                    </div>
                                </template>
                            </DataTable>
                        </div>
                    </div>
                    <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                        <FileText :size="48" class="text-surface-300 mx-auto mb-4" />
                        <p class="text-surface-500">{{ locale === 'ar' ? 'قم بتحديد الفترة الزمنية واضغط على توليد التقرير لعرض النتائج.' : 'Select a date range and click generate report to view results.' }}</p>
                    </div>
                </TabPanel>
            </TabPanels>
        </Tabs>

        <Dialog
            v-model:visible="showExpenseDialog"
            :header="locale === 'ar' ? 'تسجيل مصروف جديد' : 'Record New Expense'"
            :style="{ width: '450px' }"
            modal
        >
            <div class="flex flex-col gap-4 py-4">
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">{{ locale === 'ar' ? 'التاريخ' : 'Date' }}</label>
                    <InputText type="date" v-model="expenseForm.expenseDate" class="font-mono" fluid />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">{{ locale === 'ar' ? 'المبلغ' : 'Amount' }}</label>
                    <div class="relative w-full">
                        <InputNumber
                            v-model="expenseForm.amount"
                            :min="0"
                            :minFractionDigits="2"
                            placeholder="0.00"
                            :inputStyle="{ paddingInlineEnd: '2.5rem' }"
                            fluid
                            class="font-mono"
                        />
                        <span class="absolute end-3 top-1/2 -translate-y-1/2 text-surface-400 text-sm pointer-events-none font-semibold select-none">{{ $t('common.currency') }}</span>
                    </div>
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">{{ locale === 'ar' ? 'الفئة' : 'Category' }}</label>
                    <Select
                        v-model="expenseForm.category"
                        :options="categories"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                    />
                </div>
                <div class="flex flex-col gap-2">
                    <label class="font-bold required">{{ locale === 'ar' ? 'الوصف / التفاصيل' : 'Description / Details' }}</label>
                    <Textarea v-model="expenseForm.description" rows="3" fluid :placeholder="locale === 'ar' ? 'اكتب تفاصيل المصروف...' : 'Enter expense details...'" />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showExpenseDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ المصروف' : 'Save Expense'" @click="submitExpense" :loading="expenseStore.loading" :disabled="!expenseForm.amount || !expenseForm.description" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ EXCEL IMPORT DIALOG ═══ -->
        <Dialog
            v-model:visible="showImportDialog"
            header="استيراد المصروفات من ملف إكسيل / CSV"
            :style="{ width: '800px', maxWidth: '95vw' }"
            modal
            dismissableMask
        >
            <div class="excel-import-dialog-body flex flex-col gap-4">
                <!-- Hidden file input -->
                <input
                    ref="fileInputRef"
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    class="hidden"
                    @change="handleFileUpload"
                />

                <!-- Upload Card / Dropzone -->
                <div
                    class="import-dropzone border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer"
                    :class="importFile ? 'border-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/20' : 'border-surface-300 dark:border-surface-700 bg-surface-50 dark:bg-surface-900 hover:border-primary-400'"
                    @click="triggerFileInput"
                >
                    <div class="flex flex-col items-center justify-center gap-2">
                        <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="importFile ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600' : 'bg-primary-50 dark:bg-primary-950/50 text-primary-600'">
                            <FileCheck v-if="importFile" :size="28" />
                            <Upload v-else :size="28" />
                        </div>
                        <div v-if="importFile">
                            <span class="font-bold text-sm text-surface-900 dark:text-surface-100 block">{{ importFile.name }}</span>
                            <span class="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 block">تم تحميل وقراءة الملف بنجاح (انقر لتغيير الملف)</span>
                        </div>
                        <div v-else>
                            <span class="font-bold text-sm text-surface-800 dark:text-surface-200 block">انقر لاختيار ملف إكسيل للمصروفات أو اسحبه هنا</span>
                            <span class="text-xs text-surface-500 mt-1 block">الصيغ المدعومة: Excel (.xlsx, .xls) أو CSV</span>
                        </div>
                    </div>
                </div>

                <!-- Template Download Bar -->
                <div class="flex items-center justify-between p-3 rounded-xl bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                    <div class="flex items-center gap-2">
                        <FileSpreadsheet :size="18" class="text-emerald-600 dark:text-emerald-400" />
                        <span class="text-xs font-bold text-surface-700 dark:text-surface-300">تحميل القالب المعتمد للمصروفات:</span>
                    </div>
                    <Button label="تحميل قالب إكسيل تجريبي" severity="secondary" size="small" outlined @click="downloadSampleExcel">
                        <template #icon><Download :size="14" class="me-1" /></template>
                    </Button>
                </div>

                <!-- Preview Table & Stats if file loaded -->
                <div v-if="importRows.length > 0" class="import-preview-section flex flex-col gap-3">
                    <!-- Stats Strip -->
                    <div class="flex items-center gap-3">
                        <div class="flex-1 p-2.5 rounded-lg bg-surface-100 dark:bg-surface-800 border text-center">
                            <span class="text-xs text-surface-500 block">إجمالي السجلات بالملف</span>
                            <span class="font-mono font-bold text-sm text-surface-900 dark:text-surface-100">{{ importSummary.total }}</span>
                        </div>
                        <div class="flex-1 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-center">
                            <span class="text-xs text-emerald-700 dark:text-emerald-300 block">جاهز للاستيراد (صالح)</span>
                            <span class="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">{{ importSummary.valid }}</span>
                        </div>
                        <div v-if="importSummary.invalid > 0" class="flex-1 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-center">
                            <span class="text-xs text-rose-700 dark:text-rose-300 block">سجلات بها نواقص</span>
                            <span class="font-mono font-bold text-sm text-rose-600 dark:text-rose-400">{{ importSummary.invalid }}</span>
                        </div>
                    </div>

                    <!-- Live Preview Sheet Table -->
                    <div class="max-h-60 overflow-y-auto border border-surface-200 dark:border-surface-700 rounded-xl">
                        <table class="w-full text-xs text-start">
                            <thead class="bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 sticky top-0 font-bold border-b border-surface-200">
                                <tr>
                                    <th class="p-2 text-start">#</th>
                                    <th class="p-2 text-start">التاريخ</th>
                                    <th class="p-2 text-start">الفئة</th>
                                    <th class="p-2 text-start">المبلغ</th>
                                    <th class="p-2 text-start">البيان / الوصف</th>
                                    <th class="p-2 text-start">الحالة</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-surface-100 dark:divide-surface-800">
                                <tr v-for="row in importRows.slice(0, 50)" :key="row.rowIndex" :class="row.isValid ? '' : 'bg-rose-50/50 dark:bg-rose-950/20'">
                                    <td class="p-2 font-mono text-surface-400">{{ row.rowIndex }}</td>
                                    <td class="p-2 font-mono text-surface-600">{{ row.expenseDate ? new Date(row.expenseDate).toLocaleDateString('ar-EG') : 'اليوم' }}</td>
                                    <td class="p-2 text-surface-700 dark:text-surface-300">{{ getCategoryLabel(row.category) }}</td>
                                    <td class="p-2 font-mono font-bold text-amber-600">{{ row.amount.toFixed(2) }} ج.م</td>
                                    <td class="p-2 text-surface-600 dark:text-surface-400">{{ row.description }}</td>
                                    <td class="p-2">
                                        <span v-if="row.isValid" class="text-[10px] font-bold text-emerald-600 bg-emerald-100 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded">صالح</span>
                                        <span v-else class="text-[10px] font-bold text-rose-600 bg-rose-100 dark:bg-rose-950/80 px-1.5 py-0.5 rounded" :title="row.errorMessage">غير صالح</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="flex items-center justify-between w-full">
                    <Button label="إلغاء" outlined severity="secondary" @click="showImportDialog = false; resetImportState();" />
                    <Button
                        :label="`تأكيد الاستيراد (${importSummary.valid} مصروف)`"
                        severity="primary"
                        :disabled="importSummary.valid === 0"
                        :loading="isImporting"
                        @click="executeImport"
                    >
                        <template #icon><Check :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.expenses-page {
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
</style>
