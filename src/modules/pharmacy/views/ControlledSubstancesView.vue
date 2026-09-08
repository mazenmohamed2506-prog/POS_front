<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { validateDateRange } from "@/utilities/functions";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useToastStore } from "@/stores/base/toastStore";
import { exportToExcel } from "@/utilities/fileProcessor";
import { apiGet } from "@/utilities/fetchApi";
import {
    ShieldAlert, Plus, Search, Calendar, FileText,
    AlertTriangle, CheckCircle2, User, Stethoscope, Hash,
    Lock, ShieldCheck, X, Eye, Download, Printer, RefreshCw,
    BarChart3, ListFilter, ArrowUpDown, FileSpreadsheet,
    Layers, TrendingUp, TrendingDown, Clock, Building2,
    Pill, Sparkles, Copy, Check, Shield, UserCheck, Phone, StickyNote, HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const pharmacyStore = usePharmacyStore();
const productStore = useProductStore();
const posStore = usePosStore();
const toastStore = useToastStore();

// ── Tab Management ──
const activeTab = ref("logs"); // "logs" | "reports"

// ── Logs View State ──
const searchQuery = ref("");
const dateFrom = ref("");
const dateTo = ref("");
const selectedProductId = ref(null);
const productsList = ref([]);
const customersList = ref([]);

const showCreateModal = ref(false);
const showDetailModal = ref(null);

const form = ref({
    productId: null,
    customerId: null,
    quantityDispensed: 1,
    patientNationalId: "",
    patientName: "",
    doctorName: "",
    doctorLicenseNumber: "",
    batchNumber: "",
    overrideReason: "",
    notes: ""
});

// ── Regulatory Reports State ──
const now = new Date();
const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
const todayDate = now.toISOString().slice(0, 10);

const reportMode = ref("detailed"); // "detailed" | "summary"
const reportFrom = ref(firstDayOfMonth);
const reportTo = ref(todayDate);
const reportProductId = ref(null);
const reportGroupBy = ref("product"); // "product" | "month"
const reportSearchQuery = ref("");
const isGeneratingReport = ref(false);
const activeReportPreset = ref("month");

const setReportPreset = (preset) => {
    activeReportPreset.value = preset;
    const today = new Date();
    const toStr = today.toISOString().slice(0, 10);
    let fromStr = toStr;

    if (preset === 'today') {
        fromStr = toStr;
    } else if (preset === 'week') {
        const d = new Date(today);
        d.setDate(d.getDate() - 7);
        fromStr = d.toISOString().slice(0, 10);
    } else if (preset === 'month') {
        fromStr = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
    } else if (preset === 'last30') {
        const d = new Date(today);
        d.setDate(d.getDate() - 30);
        fromStr = d.toISOString().slice(0, 10);
    } else if (preset === 'quarter') {
        const currentQuarterMonth = Math.floor(today.getMonth() / 3) * 3;
        fromStr = new Date(today.getFullYear(), currentQuarterMonth, 1).toISOString().slice(0, 10);
    }

    reportFrom.value = fromStr;
    reportTo.value = toStr;
};

watch([dateFrom, dateTo], ([from, to], [ofrom, oto]) => {
    if (from && to && !validateDateRange(from, to)) {
        if (from !== ofrom) dateFrom.value = ofrom || "";
        else if (to !== oto) dateTo.value = oto || "";
    }
});

watch([reportFrom, reportTo], ([from, to], [ofrom, oto]) => {
    if (from && to && !validateDateRange(from, to)) {
        if (from !== ofrom) reportFrom.value = ofrom || "";
        else if (to !== oto) reportTo.value = oto || "";
    }
});

const isManagerOrAdmin = computed(() => {
    const role = posStore.user?.role?.toLowerCase() || "";
    return role.includes("admin") || role.includes("manager") || role.includes("super") || role.includes("pharmacist");
});

onMounted(async () => {
    loadLogs();
    try {
        const [cRes, pRes] = await Promise.all([
            apiGet("/receivables/customers"),
            productStore.fetchProducts()
        ]);
        customersList.value = cRes.data || [];
        productsList.value = productStore.products || [];
    } catch (e) {
        console.error("Error loading dependencies", e);
    }
});

const loadLogs = () => {
    if (dateFrom.value && dateTo.value && !validateDateRange(dateFrom.value, dateTo.value)) {
        return;
    }
    pharmacyStore.fetchControlledLogs({
        from: dateFrom.value || null,
        to: dateTo.value || null,
        productId: selectedProductId.value || null
    });
};

const stats = computed(() => {
    const logs = pharmacyStore.controlledLogs || [];
    return {
        total: logs.length,
        overlimit: logs.filter(l => l?.isLimitExceeded).length,
        uniquePatients: new Set(logs.map(l => l?.patientNationalId).filter(Boolean)).size,
        totalUnits: logs.reduce((sum, l) => sum + (l?.quantityDispensed || 0), 0)
    };
});

const filteredLogs = computed(() => {
    let list = pharmacyStore.controlledLogs || [];
    if (searchQuery.value.trim()) {
        const q = searchQuery.value.trim().toLowerCase();
        list = list.filter(l =>
            (l?.productName && l.productName.toLowerCase().includes(q)) ||
            (l?.patientName && l.patientName.toLowerCase().includes(q)) ||
            (l?.patientNationalId && l.patientNationalId.includes(q)) ||
            (l?.doctorName && l.doctorName.toLowerCase().includes(q)) ||
            (l?.batchNumber && l.batchNumber.toLowerCase().includes(q))
        );
    }
    return list;
});

const handleLogDispense = async () => {
    if (!form.value.productId) {
        toastStore.addWarningToast("يرجى اختيار الدواء الخاضع للرقابة");
        return;
    }
    if (!form.value.patientNationalId || form.value.patientNationalId.length < 10) {
        toastStore.addWarningToast("يرجى إدخال الرقم القومي للمريض بشكل صحيح");
        return;
    }
    if (!form.value.doctorName.trim()) {
        toastStore.addWarningToast("يرجى إدخال اسم الطبيب المصرح");
        return;
    }

    try {
        await pharmacyStore.logControlledDispense(form.value);
        toastStore.addSuccessToast("تم قيد عملية الصرف في السجل الرقابي بنجاح");
        showCreateModal.value = false;
        resetForm();
    } catch (e) {
        toastStore.addErrorToast("فشل تسجيل الصرف الرقابي");
    }
};

const resetForm = () => {
    form.value = {
        productId: null,
        customerId: null,
        quantityDispensed: 1,
        patientNationalId: "",
        patientName: "",
        doctorName: "",
        doctorLicenseNumber: "",
        batchNumber: "",
        overrideReason: "",
        notes: ""
    };
};

// ── Reports Functions ──
const generateReport = async () => {
    if (!reportFrom.value || !reportTo.value) {
        toastStore.addWarningToast("يرجى تحديد تاريخ البداية والنهاية للتقرير الرقابي");
        return;
    }
    if (new Date(reportFrom.value) > new Date(reportTo.value)) {
        toastStore.addWarningToast("تاريخ البداية لا يمكن أن يكون بعد تاريخ النهاية");
        return;
    }

    isGeneratingReport.value = true;
    try {
        if (reportMode.value === "detailed") {
            await pharmacyStore.fetchControlledDetailedReport({
                from: reportFrom.value,
                to: `${reportTo.value}T23:59:59`,
                productId: reportProductId.value || null
            });
            toastStore.addSuccessToast(`تم استخراج ${pharmacyStore.detailedReport.length} سجل صرف تفصيلي`);
        } else {
            await pharmacyStore.fetchControlledSummaryReport({
                from: reportFrom.value,
                to: `${reportTo.value}T23:59:59`,
                groupBy: reportGroupBy.value,
                productId: reportProductId.value || null
            });
            toastStore.addSuccessToast(`تم استخراج ملخص ${pharmacyStore.summaryReport.length} صنف خاضع للرقابة`);
        }
    } catch (e) {
        toastStore.addErrorToast("حدث خطأ أثناء استخراج التقرير الرقابي");
    } finally {
        isGeneratingReport.value = false;
    }
};

const reportStats = computed(() => {
    if (reportMode.value === "detailed") {
        const rows = pharmacyStore.detailedReport;
        return {
            totalRows: rows.length,
            totalQuantity: rows.reduce((sum, r) => sum + (r.quantityDispensed || 0), 0),
            overlimitCount: rows.filter(r => r.isLimitExceeded).length,
            uniquePatients: new Set(rows.map(r => r.patientNationalId || r.patientName).filter(Boolean)).size,
            uniqueDoctors: new Set(rows.map(r => r.doctorName).filter(Boolean)).size
        };
    } else {
        const rows = pharmacyStore.summaryReport;
        return {
            totalRows: rows.length,
            totalQuantity: rows.reduce((sum, r) => sum + (r.totalQuantityDispensed || 0), 0),
            overlimitCount: rows.reduce((sum, r) => sum + (r.overlimitCount || 0), 0),
            uniquePatients: rows.reduce((sum, r) => sum + (r.uniquePatientsCount || 0), 0),
            totalTransactions: rows.reduce((sum, r) => sum + (r.totalDispenseCount || 0), 0)
        };
    }
});

const filteredDetailedReport = computed(() => {
    let list = pharmacyStore.detailedReport;
    if (reportSearchQuery.value.trim()) {
        const q = reportSearchQuery.value.trim().toLowerCase();
        list = list.filter(r =>
            (r.productName && r.productName.toLowerCase().includes(q)) ||
            (r.activeIngredient && r.activeIngredient.toLowerCase().includes(q)) ||
            (r.patientName && r.patientName.toLowerCase().includes(q)) ||
            (r.patientNationalId && r.patientNationalId.includes(q)) ||
            (r.doctorName && r.doctorName.toLowerCase().includes(q)) ||
            (r.prescriptionNumber && r.prescriptionNumber.toLowerCase().includes(q)) ||
            (r.batchNumber && r.batchNumber.toLowerCase().includes(q)) ||
            (r.dispensedByUserName && r.dispensedByUserName.toLowerCase().includes(q))
        );
    }
    return list;
});

const filteredSummaryReport = computed(() => {
    let list = pharmacyStore.summaryReport;
    if (reportSearchQuery.value.trim()) {
        const q = reportSearchQuery.value.trim().toLowerCase();
        list = list.filter(r =>
            (r.productName && r.productName.toLowerCase().includes(q)) ||
            (r.activeIngredient && r.activeIngredient.toLowerCase().includes(q)) ||
            (r.periodLabel && r.periodLabel.toLowerCase().includes(q))
        );
    }
    return list;
});

const handleExportExcel = async () => {
    if (reportMode.value === "detailed") {
        if (!pharmacyStore.detailedReport.length) {
            toastStore.addWarningToast("لا توجد بيانات لتصديرها، يرجى توليد التقرير أولاً");
            return;
        }

        const excelData = pharmacyStore.detailedReport.map((r, idx) => ({
            "م": idx + 1,
            "تاريخ ووقت الصرف": new Date(r.dispensedAtUtc).toLocaleString("ar-EG"),
            "اسم الدواء": r.productName,
            "المادة الفعالة": r.activeIngredient || "-",
            "التركيز والشكل": `${r.strength || ""} ${r.dosageForm || ""}`.trim() || "-",
            "مستوى الرقابة": r.controlLevel === "PrescriptionBound" ? "روشتة إجبارية" : (r.controlLevel === "GeneralCeiling" ? "سقف عام" : "عادي"),
            "الكمية المصروفة": r.quantityDispensed,
            "الحد الأقصى": r.maxAllowedQuantity || "-",
            "حالة التجاوز": r.isLimitExceeded ? "نعم (متجاوز)" : "ضمن الحد",
            "مبرر الصرف الاستثنائي": r.overrideReason || "-",
            "الصيدلي/الكاشير": r.dispensedByUserName || "-",
            "اعتماد المدير": r.authorizedByUserName || "-",
            "رقم الروشتة": r.prescriptionNumber || "-",
            "اسم الطبيب": r.doctorName || "-",
            "رقم ترخيص الطبيب": r.doctorLicenseNumber || "-",
            "اسم المريض": r.patientName || r.customerName || "-",
            "الرقم القومي للمريض": r.patientNationalId || "-",
            "رقم التشغيلة (Batch)": r.batchNumber || "-",
            "ملاحظات": r.notes || "-"
        }));

        const fileName = `تقرير_رقابي_تفصيلي_${reportFrom.value}_إلى_${reportTo.value}.xlsx`;
        exportToExcel(excelData, fileName, "سجل صرف الأدوية المراقبة");

        // Log audit in backend
        await pharmacyStore.auditReportExport({
            reportType: "Detailed_Controlled_Dispense",
            fileFormat: "Excel",
            filterSummary: `From: ${reportFrom.value}, To: ${reportTo.value}, ProductId: ${reportProductId.value || "All"}`,
            recordCount: excelData.length
        });

        toastStore.addSuccessToast("تم تصدير التقرير التفصيلي وتوثيق العملية في سجل التدقيق بنجاح");
    } else {
        if (!pharmacyStore.summaryReport.length) {
            toastStore.addWarningToast("لا توجد بيانات لتصديرها، يرجى توليد التقرير أولاً");
            return;
        }

        const excelData = pharmacyStore.summaryReport.map((r, idx) => ({
            "م": idx + 1,
            "الفترة": r.periodLabel || `${reportFrom.value} إلى ${reportTo.value}`,
            "اسم الدواء": r.productName,
            "المادة الفعالة": r.activeIngredient || "-",
            "مستوى الرقابة": r.controlLevel === "PrescriptionBound" ? "روشتة إجبارية" : (r.controlLevel === "GeneralCeiling" ? "سقف عام" : "عادي"),
            "إجمالي الكمية المصروفة": r.totalQuantityDispensed,
            "عدد عمليات الصرف": r.totalDispenseCount,
            "حالات تجاوز الحد": r.overlimitCount,
            "عدد المرضى": r.uniquePatientsCount,
            "كمية الفترة السابقة": r.previousPeriodQuantity,
            "نسبة التغير (%)": `${r.quantityChangePercent}%`
        }));

        const fileName = `تقرير_رقابي_إجمالي_${reportFrom.value}_إلى_${reportTo.value}.xlsx`;
        exportToExcel(excelData, fileName, "ملخص استهلاك الأدوية المراقبة");

        // Log audit in backend
        await pharmacyStore.auditReportExport({
            reportType: "Summary_Controlled_Dispense",
            fileFormat: "Excel",
            filterSummary: `From: ${reportFrom.value}, To: ${reportTo.value}, GroupBy: ${reportGroupBy.value}, ProductId: ${reportProductId.value || "All"}`,
            recordCount: excelData.length
        });

        toastStore.addSuccessToast("تم تصدير التقرير الإجمالي وتوثيق العملية في سجل التدقيق بنجاح");
    }
};

const handlePrint = () => {
    window.print();
};
const { t, locale } = useI18n();

const showHelp = ref(false);
const controlledHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'رقابة وجرد الأدوية المراقبة والجداول' : 'Controlled Substances & Regulatory Logs',
            icon: ShieldAlert,
            color: 'rgba(245, 158, 11, 0.12)',
            iconColor: '#f59e0b',
            steps: [
                {
                    title: isAr ? 'سجل الصرف اليومي والتوثيق المعتمد' : 'Daily Dispensation Audit Log',
                    desc: isAr ? 'توثيق كل حركة صرف لأدوية الجداول مع اسم المريض، الرقم القومي، بيانات الطبيب، والروشتة أو مبرر الصرف.' : 'Logs every dispensed scheduled drug with patient national ID, physician info, Rx number, or pharmacist override.'
                },
                {
                    title: isAr ? 'التقارير التفتيشية الرسمية والتصدير' : 'Regulatory Reports & Excel Exports',
                    desc: isAr ? 'توليد تقارير شهرية وتفصيلية موثقة ومعتمدة لتقديمها للتفتيش الصيدلاني والجهات الرقابية.' : 'Generate official monthly and audit-trail reports for health ministry and pharmacy inspections.'
                }
            ]
        }
    ];
});

const controlledHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'تسجل كافة عمليات صرف الأدوية المقيدة في نقطة البيع (POS) تلقائياً في هذا السجل.',
        'تصدير التقارير يتم تسجيله في سجل التدقيق والأمان لحماية بيانات الصيدلية.'
    ] : [
        'All POS sales of controlled drugs automatically feed into this regulatory log.',
        'Report export actions are securely audited to meet regulatory compliance.'
    ];
});
</script>

<template>
    <div class="controlled-page p-6 max-w-7xl mx-auto space-y-6">
        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'سجل رقابة الأدوية والجداول' : 'Controlled Substances Registry'"
            :page-subtitle="locale === 'ar' ? 'سجل الصرف اليومي، تتبع أسقف الأمان، والتقارير الرقابية' : 'Daily scheduled drug dispensation, safety ceiling tracking, and inspection logs'"
            :page-icon="ShieldAlert"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="controlledHelpSections"
            :tips="controlledHelpTips"
        />

        <!-- Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm print:hidden">
            <div class="flex items-center gap-3">
                <div class="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-xl">
                    <ShieldAlert class="w-7 h-7" />
                </div>
                <div>
                    <h1 class="text-2xl font-bold text-slate-900 dark:text-white">{{ $t('pharmacy.controlled.title') }}</h1>
                    <p class="text-sm text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.subtitle') }}</p>
                </div>
            </div>

            <!-- Tab Navigation & Main Actions -->
            <div class="flex flex-wrap items-center gap-3">
                <div class="flex p-1 bg-slate-100 dark:bg-slate-700/60 rounded-xl border border-slate-200 dark:border-slate-600">
                    <button
                        @click="activeTab = 'logs'"
                        :class="activeTab === 'logs' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-semibold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'"
                        class="px-4 py-2 text-sm rounded-lg transition-all flex items-center gap-2 cursor-pointer"
                    >
                        <ListFilter class="w-4 h-4" />
                        <span>{{ $t('pharmacy.controlled.dailyDispenseLog') }}</span>
                    </button>
                    <button
                        @click="activeTab = 'reports'"
                        :class="activeTab === 'reports' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-semibold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'"
                        class="px-4 py-2 text-sm rounded-lg transition-all flex items-center gap-2 cursor-pointer"
                    >
                        <FileSpreadsheet class="w-4 h-4 text-amber-600 dark:text-amber-400" />
                        <span>{{ $t('pharmacy.controlled.regulatoryReports') }}</span>
                    </button>
                </div>

                <button
                    type="button"
                    @click="showHelp = true"
                    class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
                    :title="$t('common.info')"
                >
                    <HelpCircle class="w-5 h-5" />
                </button>

                <button
                    v-if="activeTab === 'logs'"
                    @click="showCreateModal = true"
                    class="flex items-center justify-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                    <Plus class="w-5 h-5" />
                    <span>{{ $t('pharmacy.controlled.logNewDispense') }}</span>
                </button>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════════ -->
        <!-- TAB 1: DAILY DISPENSE LOGS -->
        <!-- ═══════════════════════════════════════════════════════ -->
        <div v-if="activeTab === 'logs'" class="space-y-6">
            <!-- Stats Grid -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
                    <div>
                        <p class="text-sm font-medium text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.totalRecords') }}</p>
                        <h3 class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ stats.total }}</h3>
                    </div>
                    <div class="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl">
                        <FileText class="w-6 h-6" />
                    </div>
                </div>

                <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
                    <div>
                        <p class="text-sm font-medium text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.dispensedUnits') }}</p>
                        <h3 class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ stats.totalUnits }}</h3>
                    </div>
                    <div class="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl">
                        <CheckCircle2 class="w-6 h-6" />
                    </div>
                </div>

                <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
                    <div>
                        <p class="text-sm font-medium text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.overlimitCases') }}</p>
                        <h3 class="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{{ stats.overlimit }}</h3>
                    </div>
                    <div class="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-xl">
                        <AlertTriangle class="w-6 h-6" />
                    </div>
                </div>

                <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
                    <div>
                        <p class="text-sm font-medium text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.beneficiaryPatients') }}</p>
                        <h3 class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ stats.uniquePatients }}</h3>
                    </div>
                    <div class="p-3 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl">
                        <User class="w-6 h-6" />
                    </div>
                </div>
            </div>

            <!-- Filters Bar -->
            <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-wrap gap-4 items-center justify-between">
                <div class="flex flex-1 min-w-[280px] relative">
                    <Search class="w-5 h-5 absolute start-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        v-model="searchQuery"
                        type="text"
                        :placeholder="$t('pharmacy.controlled.searchPlaceholder')"
                        class="w-full ps-11 pe-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none"
                    />
                </div>

                <div class="flex flex-wrap items-center gap-3">
                    <div class="flex items-center gap-2">
                        <span class="text-xs text-slate-500 font-bold">{{ $t('common.from') }}:</span>
                        <input
                            v-model="dateFrom"
                            @change="loadLogs"
                            type="date"
                            class="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"
                        />
                    </div>
                    <div class="flex items-center gap-2">
                        <span class="text-xs text-slate-500 font-bold">{{ $t('common.to') }}:</span>
                        <input
                            v-model="dateTo"
                            @change="loadLogs"
                            type="date"
                            class="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"
                        />
                    </div>

                    <div class="w-56">
                        <Select
                            v-model="selectedProductId"
                            @update:modelValue="loadLogs"
                            :options="[{ id: null, name: $t('pharmacy.controlled.allDrugs') }, ...productsList]"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            :placeholder="$t('pharmacy.controlled.allDrugs')"
                            size="small"
                        />
                    </div>
                </div>
            </div>

            <!-- Table -->
            <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                <div class="overflow-x-auto">
                    <table class="w-full text-start text-xs text-slate-600 dark:text-slate-300">
                        <thead class="bg-slate-50 dark:bg-slate-900/50 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th class="p-4 text-start">{{ $t('pharmacy.controlled.dispenseDate') }}</th>
                                <th class="p-4 text-start">{{ $t('pharmacy.controlled.drug') }}</th>
                                <th class="p-4 text-start">{{ $t('pharmacy.controlled.quantity') }}</th>
                                <th class="p-4 text-start">{{ $t('pharmacy.controlled.patientInfo') }}</th>
                                <th class="p-4 text-start">{{ $t('pharmacy.controlled.doctorInfo') }}</th>
                                <th class="p-4 text-start">{{ $t('pharmacy.controlled.controlStatus') }}</th>
                                <th class="p-4 text-start">{{ $t('pharmacy.controlled.dispensedBy') }}</th>
                                <th class="p-4 text-center">{{ $t('common.actions') }}</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60">
                            <tr v-for="log in filteredLogs" :key="log.id" class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors">
                                <td class="p-4 whitespace-nowrap">
                                    <div class="font-bold text-slate-900 dark:text-white">{{ new Date(log.dispensedAtUtc).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}</div>
                                    <div class="text-[11px] text-slate-400">{{ new Date(log.dispensedAtUtc).toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' }) }}</div>
                                </td>
                                <td class="p-4">
                                    <div class="font-bold text-slate-900 dark:text-white">{{ log.productName || '-' }}</div>
                                    <div class="text-[11px] text-slate-400 font-mono">{{ log.productSku || '-' }} | {{ $t('pharmacy.prescriptions.batch') }}: {{ log.batchNumber || '-' }}</div>
                                </td>
                                <td class="p-4 whitespace-nowrap">
                                    <span class="text-sm font-extrabold text-slate-900 dark:text-white">{{ log.quantityDispensed }}</span>
                                    <span class="text-[11px] text-slate-400 ms-1">/ {{ $t('pharmacy.controlled.maxAllowed') }}: {{ log.maxAllowedQuantity || '-' }}</span>
                                </td>
                                <td class="p-4">
                                    <div class="font-bold text-slate-900 dark:text-white">{{ log.patientName || log.customerName || '-' }}</div>
                                    <div class="text-[11px] text-slate-400 font-mono">{{ $t('pharmacy.prescriptions.nationalId') }}: {{ log.patientNationalId || '-' }}</div>
                                </td>
                                <td class="p-4">
                                    <div class="font-bold text-slate-800 dark:text-slate-200">{{ log.doctorName || '-' }}</div>
                                    <div class="text-[11px] text-slate-400">{{ $t('pharmacy.prescriptions.licenseNumber') }}: {{ log.doctorLicenseNumber || '-' }}</div>
                                </td>
                                <td class="p-4 whitespace-nowrap">
                                    <div v-if="log.isLimitExceeded" class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 rounded-lg text-[11px] font-bold">
                                        <AlertTriangle class="w-3.5 h-3.5" />
                                        <span>{{ $t('pharmacy.controlled.limitExceeded') }}</span>
                                    </div>
                                    <div v-else class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg text-[11px] font-bold">
                                        <ShieldCheck class="w-3.5 h-3.5" />
                                        <span>{{ $t('pharmacy.controlled.legalDispense') }}</span>
                                    </div>
                                </td>
                                <td class="p-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400 font-bold">
                                    {{ log.dispensedByUserName || 'Staff' }}
                                </td>
                                <td class="p-4 text-center whitespace-nowrap">
                                    <button
                                        @click="showDetailModal = log"
                                        class="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                                        :title="$t('common.details')"
                                    >
                                        <Eye class="w-4 h-4" />
                                    </button>
                                </td>
                            </tr>
                            <tr v-if="filteredLogs.length === 0">
                                <td colspan="8" class="p-8 text-center text-slate-400 font-bold">
                                    {{ $t('common.noResults') }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════════ -->
        <!-- TAB 2: REGULATORY REPORTS & EXPORTS -->
        <!-- ═══════════════════════════════════════════════════════ -->
        <div v-else class="space-y-6">
            <!-- Report Controls Card -->
            <div class="bg-white dark:bg-slate-800/95 p-6 rounded-3xl border border-slate-200 dark:border-slate-700/80 shadow-md space-y-6 print:hidden">
                <!-- Header & Mode Switcher -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-slate-700/60">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-500/20">
                            <FileSpreadsheet :size="24" />
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h2 class="text-base font-extrabold text-slate-900 dark:text-white">{{ $t('pharmacy.controlled.reportsTitle') }}</h2>
                                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                    {{ $t('pharmacy.controlled.generalModelBadge') }}
                                </span>
                            </div>
                            <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{{ $t('pharmacy.controlled.reportsSubtitle') }}</p>
                        </div>
                    </div>

                    <!-- Report Mode Selector Pills -->
                    <div class="flex items-center p-1 bg-slate-100 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 self-start lg:self-auto shadow-inner">
                        <button
                            type="button"
                            @click="reportMode = 'detailed'"
                            :class="reportMode === 'detailed' ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 shadow-sm font-extrabold border border-slate-200/60 dark:border-slate-700' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium'"
                            class="px-4 py-2 text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer"
                        >
                            <FileText :size="15" />
                            <span>{{ $t('pharmacy.controlled.detailedReport') }}</span>
                        </button>
                        <button
                            type="button"
                            @click="reportMode = 'summary'"
                            :class="reportMode === 'summary' ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 shadow-sm font-extrabold border border-slate-200/60 dark:border-slate-700' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium'"
                            class="px-4 py-2 text-xs rounded-xl transition-all flex items-center gap-2 cursor-pointer"
                        >
                            <BarChart3 :size="15" />
                            <span>{{ $t('pharmacy.controlled.summaryReport') }}</span>
                        </button>
                    </div>
                </div>

                <!-- Quick Date Presets Bar -->
                <div class="flex items-center gap-2 flex-wrap text-xs">
                    <span class="text-slate-500 dark:text-slate-400 font-bold flex items-center gap-1">
                        <Clock :size="14" />
                        <span>{{ $t('pharmacy.controlled.quickPresets') }}</span>
                    </span>
                    <button
                        type="button"
                        @click="setReportPreset('today')"
                        :class="activeReportPreset === 'today' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'"
                        class="px-3 py-1 rounded-xl transition-all cursor-pointer border border-transparent dark:border-slate-700/50"
                    >
                        {{ $t('pharmacy.controlled.today') }}
                    </button>
                    <button
                        type="button"
                        @click="setReportPreset('week')"
                        :class="activeReportPreset === 'week' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'"
                        class="px-3 py-1 rounded-xl transition-all cursor-pointer border border-transparent dark:border-slate-700/50"
                    >
                        {{ $t('pharmacy.controlled.last7Days') }}
                    </button>
                    <button
                        type="button"
                        @click="setReportPreset('month')"
                        :class="activeReportPreset === 'month' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'"
                        class="px-3 py-1 rounded-xl transition-all cursor-pointer border border-transparent dark:border-slate-700/50"
                    >
                        {{ $t('pharmacy.controlled.thisMonth') }}
                    </button>
                    <button
                        type="button"
                        @click="setReportPreset('last30')"
                        :class="activeReportPreset === 'last30' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'"
                        class="px-3 py-1 rounded-xl transition-all cursor-pointer border border-transparent dark:border-slate-700/50"
                    >
                        {{ $t('pharmacy.controlled.last30Days') }}
                    </button>
                    <button
                        type="button"
                        @click="setReportPreset('quarter')"
                        :class="activeReportPreset === 'quarter' ? 'bg-amber-600 text-white font-bold shadow-xs' : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'"
                        class="px-3 py-1 rounded-xl transition-all cursor-pointer border border-transparent dark:border-slate-700/50"
                    >
                        {{ $t('pharmacy.controlled.thisQuarter') }}
                    </button>
                </div>

                <!-- Filters & Parameters Form Inputs Grid -->
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-center">
                    <div>
                        <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                            <Calendar :size="13" class="text-amber-500" />
                            <span>{{ $t('pharmacy.controlled.startDate') }}</span>
                        </label>
                        <input
                            v-model="reportFrom"
                            type="date"
                            class="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all"
                        />
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                            <Calendar :size="13" class="text-amber-500" />
                            <span>{{ $t('pharmacy.controlled.endDate') }}</span>
                        </label>
                        <input
                            v-model="reportTo"
                            type="date"
                            class="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none transition-all"
                        />
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                            <Pill :size="13" class="text-amber-500" />
                            <span>{{ $t('pharmacy.controlled.filterByDrug') }}</span>
                        </label>
                        <Select
                            v-model="reportProductId"
                            :options="[{ id: null, name: $t('pharmacy.controlled.allDrugs') }, ...productsList]"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            :placeholder="$t('pharmacy.controlled.allDrugs')"
                        />
                    </div>

                    <div v-if="reportMode === 'summary'">
                        <label class="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center gap-1">
                            <Layers :size="13" class="text-amber-500" />
                            <span>{{ $t('pharmacy.controlled.groupBy') }}</span>
                        </label>
                        <Select
                            v-model="reportGroupBy"
                            :options="[
                                { label: $t('pharmacy.controlled.byProduct'), value: 'product' },
                                { label: $t('pharmacy.controlled.byMonthAndProduct'), value: 'month' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            :placeholder="$t('pharmacy.controlled.groupBy')"
                        />
                    </div>
                </div>

                <!-- Dedicated Action Buttons Bar -->
                <div class="pt-4 border-t border-slate-100 dark:border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div class="text-xs text-slate-400 flex items-center gap-1">
                        <span>💡 {{ locale === 'ar' ? 'اختر الفترة ثم اضغط على "توليد التقرير" لاستعراض وتصدير النتائج.' : 'Select period then click "Generate Report" to view and export.' }}</span>
                    </div>

                    <div class="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                        <button
                            type="button"
                            @click="handlePrint"
                            class="flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs"
                        >
                            <Printer :size="15" />
                            <span>{{ $t('pharmacy.controlled.printA4') }}</span>
                        </button>

                        <button
                            type="button"
                            @click="handleExportExcel"
                            class="flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer hover:shadow-md"
                        >
                            <Download :size="15" />
                            <span>{{ $t('pharmacy.controlled.exportExcel') }}</span>
                        </button>

                        <button
                            type="button"
                            @click="generateReport"
                            :disabled="isGeneratingReport"
                            class="flex items-center justify-center gap-2 px-6 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white text-xs font-extrabold rounded-xl shadow-md hover:shadow-lg transition-all cursor-pointer disabled:opacity-50"
                        >
                            <RefreshCw :class="isGeneratingReport ? 'animate-spin' : ''" :size="15" />
                            <span>{{ $t('pharmacy.controlled.generateReport') }}</span>
                        </button>
                    </div>
                </div>
            </div>

            <!-- Regulatory KPI Overview -->
            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.totalQuantityDispensed') }}</p>
                    <div class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ reportStats.totalQuantity }} <span class="text-xs font-normal text-slate-400">units</span></div>
                </div>

                <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.totalTransactions') }}</p>
                    <div class="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">{{ reportMode === 'detailed' ? reportStats.totalRows : (reportStats.totalTransactions || reportStats.totalRows) }}</div>
                </div>

                <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.overlimitCount') }}</p>
                    <div class="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">{{ reportStats.overlimitCount }}</div>
                </div>

                <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $t('pharmacy.controlled.uniquePatients') }}</p>
                    <div class="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">{{ reportStats.uniquePatients }}</div>
                </div>
            </div>

            <!-- Printable Header (Visible when printing) -->
            <div class="hidden print:block p-6 border-b-2 border-slate-900 space-y-3 mb-6">
                <div class="flex justify-between items-start">
                    <div>
                        <h2 class="text-2xl font-bold text-slate-900">{{ posStore.settings?.storeName || 'Pharmacy Register' }}</h2>
                        <h3 class="text-xl font-bold text-slate-800 mt-1">{{ $t('pharmacy.controlled.reportsTitle') }}</h3>
                        <p class="text-sm text-slate-600 mt-0.5">{{ reportMode === 'detailed' ? $t('pharmacy.controlled.detailedReport') : $t('pharmacy.controlled.summaryReport') }}</p>
                    </div>
                    <div class="text-start text-sm text-slate-600 font-mono">
                        <div>{{ $t('common.date') }}: {{ new Date().toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}</div>
                        <div>{{ $t('common.from') }} {{ reportFrom }} {{ $t('common.to') }} {{ reportTo }}</div>
                        <div>User: {{ posStore.user?.username || 'Branch Manager' }}</div>
                    </div>
                </div>

                <!-- Prominent Printed Disclaimer Box -->
                <div class="p-3 border-2 border-dashed border-slate-400 bg-slate-50 text-slate-800 rounded-lg text-xs leading-relaxed font-sans">
                    <span class="font-bold">⚠️ Legal Disclaimer:</span>
                    This report is an automated record generated for internal auditing and compliance review purposes. It should be reconciled and officially signed in accordance with local health authority regulations.
                </div>
            </div>

            <!-- Live Search & Table Container -->
            <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm space-y-3">
                <div class="p-4 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between print:hidden">
                    <div class="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200">
                        <span>{{ locale === 'ar' ? 'البيانات المعروضة' : 'Displayed Records' }}</span>
                        <span class="px-2.5 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 rounded-full text-xs">
                            {{ reportMode === 'detailed' ? filteredDetailedReport.length : filteredSummaryReport.length }}
                        </span>
                    </div>

                    <div class="w-72 relative">
                        <Search class="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            v-model="reportSearchQuery"
                            type="text"
                            :placeholder="$t('pharmacy.controlled.searchPlaceholder')"
                            class="w-full ps-9 pe-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"
                        />
                    </div>
                </div>

                <!-- 1. Detailed Table -->
                <div v-if="reportMode === 'detailed'" class="overflow-x-auto">
                    <table class="w-full text-start text-xs text-slate-700 dark:text-slate-300">
                        <thead class="bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th class="p-3 text-start">#</th>
                                <th class="p-3 text-start">{{ $t('pharmacy.controlled.dispenseDate') }}</th>
                                <th class="p-3 text-start">{{ $t('pharmacy.controlled.drug') }}</th>
                                <th class="p-3 text-start">{{ $t('pharmacy.controlled.quantity') }}</th>
                                <th class="p-3 text-start">{{ $t('pharmacy.controlled.patientInfo') }}</th>
                                <th class="p-3 text-start">{{ $t('pharmacy.controlled.doctorInfo') }}</th>
                                <th class="p-3 text-start">Prescription / Override</th>
                                <th class="p-3 text-start">Pharmacist / Auth</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60 font-mono">
                            <tr v-for="(r, idx) in filteredDetailedReport" :key="r.logId" class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
                                <td class="p-3 text-slate-400 font-sans">{{ idx + 1 }}</td>
                                <td class="p-3 whitespace-nowrap font-sans">
                                    <div class="font-bold text-slate-900 dark:text-white">{{ new Date(r.dispensedAtUtc).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}</div>
                                    <div class="text-[10px] text-slate-400">{{ new Date(r.dispensedAtUtc).toLocaleTimeString(locale === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' }) }}</div>
                                </td>
                                <td class="p-3 font-sans">
                                    <div class="font-bold text-slate-900 dark:text-white">{{ r.productName }}</div>
                                    <div class="text-[11px] text-amber-700 dark:text-amber-400">{{ r.activeIngredient || '-' }}</div>
                                    <div class="text-[10px] text-slate-400 font-mono">{{ $t('pharmacy.prescriptions.batch') }}: {{ r.batchNumber || '-' }}</div>
                                </td>
                                <td class="p-3 whitespace-nowrap font-sans">
                                    <span class="text-sm font-bold text-slate-900 dark:text-white">{{ r.quantityDispensed }}</span>
                                    <span v-if="r.isLimitExceeded" class="ms-1 px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded text-[10px] font-bold">{{ $t('pharmacy.controlled.limitExceeded') }}</span>
                                </td>
                                <td class="p-3 font-sans">
                                    <div class="font-bold text-slate-900 dark:text-white">{{ r.patientName || '-' }}</div>
                                    <div class="text-[11px] text-slate-500 font-mono">{{ $t('pharmacy.prescriptions.nationalId') }}: {{ r.patientNationalId || '-' }}</div>
                                </td>
                                <td class="p-3 font-sans">
                                    <div class="font-bold text-slate-800 dark:text-slate-200">{{ r.doctorName || '-' }}</div>
                                    <div class="text-[10px] text-slate-400">{{ $t('pharmacy.prescriptions.licenseNumber') }}: {{ r.doctorLicenseNumber || '-' }}</div>
                                </td>
                                <td class="p-3 font-sans">
                                    <div v-if="r.prescriptionNumber" class="text-xs text-blue-600 dark:text-blue-400 font-bold">Rx: {{ r.prescriptionNumber }}</div>
                                    <div v-if="r.overrideReason" class="text-[10px] text-amber-600 mt-0.5">Note: {{ r.overrideReason }}</div>
                                    <div v-if="!r.prescriptionNumber && !r.overrideReason" class="text-slate-400 text-[11px]">-</div>
                                </td>
                                <td class="p-3 font-sans">
                                    <div class="text-slate-800 dark:text-slate-200">{{ r.dispensedByUserName || '-' }}</div>
                                    <div v-if="r.authorizedByUserName" class="text-[10px] text-emerald-600">Auth: {{ r.authorizedByUserName }}</div>
                                </td>
                            </tr>
                            <tr v-if="filteredDetailedReport.length === 0">
                                <td colspan="8" class="p-8 text-center text-slate-400 font-bold font-sans">
                                    {{ $t('common.noResults') }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- 2. Summary Table -->
                <div v-else class="overflow-x-auto">
                    <table class="w-full text-start text-xs text-slate-700 dark:text-slate-300">
                        <thead class="bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th class="p-3 text-start">#</th>
                                <th class="p-3 text-start">Period</th>
                                <th class="p-3 text-start">{{ $t('pharmacy.controlled.drug') }}</th>
                                <th class="p-3 text-start">Control Level</th>
                                <th class="p-3 text-center">{{ $t('pharmacy.controlled.totalQuantityDispensed') }}</th>
                                <th class="p-3 text-center">{{ $t('pharmacy.controlled.totalTransactions') }}</th>
                                <th class="p-3 text-center">{{ $t('pharmacy.controlled.overlimitCount') }}</th>
                                <th class="p-3 text-center">{{ $t('pharmacy.controlled.uniquePatients') }}</th>
                                <th class="p-3 text-center">Previous Period</th>
                                <th class="p-3 text-center">Change %</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60 font-sans">
                            <tr v-for="(r, idx) in filteredSummaryReport" :key="idx" class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30">
                                <td class="p-3 text-slate-400 font-mono">{{ idx + 1 }}</td>
                                <td class="p-3 whitespace-nowrap font-mono text-slate-600 dark:text-slate-400">{{ r.periodLabel }}</td>
                                <td class="p-3">
                                    <div class="font-bold text-slate-900 dark:text-white">{{ r.productName }}</div>
                                    <div class="text-[11px] text-amber-700 dark:text-amber-400">{{ r.activeIngredient || '-' }}</div>
                                </td>
                                <td class="p-3 whitespace-nowrap">
                                    <span v-if="r.controlLevel === 'PrescriptionBound'" class="px-2 py-0.5 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border border-red-200 rounded text-[11px] font-bold">Rx Bound</span>
                                    <span v-else-if="r.controlLevel === 'GeneralCeiling'" class="px-2 py-0.5 bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200 rounded text-[11px] font-bold">Safety Ceiling</span>
                                    <span v-else class="text-slate-400 text-xs">Standard</span>
                                </td>
                                <td class="p-3 text-center font-mono font-bold text-sm text-slate-900 dark:text-white">{{ r.totalQuantityDispensed }}</td>
                                <td class="p-3 text-center font-mono font-semibold text-blue-600">{{ r.totalDispenseCount }}</td>
                                <td class="p-3 text-center font-mono font-semibold text-amber-600">{{ r.overlimitCount }}</td>
                                <td class="p-3 text-center font-mono font-semibold text-purple-600">{{ r.uniquePatientsCount }}</td>
                                <td class="p-3 text-center font-mono text-slate-500">{{ r.previousPeriodQuantity }}</td>
                                <td class="p-3 text-center whitespace-nowrap">
                                    <span
                                        v-if="r.quantityChangePercent > 0"
                                        class="inline-flex items-center gap-0.5 text-red-600 font-bold font-mono text-xs"
                                    >
                                        <TrendingUp class="w-3.5 h-3.5" />
                                        <span>+{{ r.quantityChangePercent }}%</span>
                                    </span>
                                    <span
                                        v-else-if="r.quantityChangePercent < 0"
                                        class="inline-flex items-center gap-0.5 text-emerald-600 font-bold font-mono text-xs"
                                    >
                                        <TrendingDown class="w-3.5 h-3.5" />
                                        <span>{{ r.quantityChangePercent }}%</span>
                                    </span>
                                    <span v-else class="text-slate-400 font-mono text-xs">0%</span>
                                </td>
                            </tr>
                            <tr v-if="filteredSummaryReport.length === 0">
                                <td colspan="10" class="p-8 text-center text-slate-400 font-bold">
                                    {{ $t('common.noResults') }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Signatures Block (Visible in print) -->
            <div class="hidden print:block pt-8 space-y-6">
                <div class="grid grid-cols-3 gap-8 border-t-2 border-slate-300 pt-6 text-center text-sm font-bold text-slate-800">
                    <div class="space-y-8">
                        <p>الصيدلي المسؤول عن العهدة</p>
                        <p class="text-xs text-slate-400 font-normal">التوقيع: ............................</p>
                    </div>
                    <div class="space-y-8">
                        <p>مدير الصيدلية / الفرع</p>
                        <p class="text-xs text-slate-400 font-normal">التوقيع: ............................</p>
                    </div>
                    <div class="space-y-8">
                        <p>اعتماد التفتيش / المراجعة</p>
                        <p class="text-xs text-slate-400 font-normal">التوقيع والختم: ............................</p>
                    </div>
                </div>

                <div class="text-center text-[10px] text-slate-500 border-t border-slate-200 pt-3">
                    * وثيقة داخلية مُستخرجة آلياً عبر نظام نقاط البيع — نموذج عام قابل للتعديل والمطابقة مع اللوائح الرقابية المعمول بها قبل الاعتماد النهائي.
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════════ -->
        <!-- MODALS -->
        <!-- ═══════════════════════════════════════════════════════ -->

        <!-- Create Log Modal -->
        <div v-if="showCreateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-2xl w-full p-6 space-y-6 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] overflow-y-auto">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
                    <div class="flex items-center gap-3">
                        <div class="p-2.5 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-xl">
                            <ShieldAlert class="w-6 h-6" />
                        </div>
                        <div>
                            <h3 class="text-lg font-bold text-slate-900 dark:text-white">{{ $t('pharmacy.controlled.newDispense') }}</h3>
                            <p class="text-xs text-slate-500">{{ $t('pharmacy.controlled.subtitle') }}</p>
                        </div>
                    </div>
                    <button @click="showCreateModal = false" class="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-4">
                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ $t('pharmacy.controlled.drug') }} *</label>
                        <Select
                            v-model="form.productId"
                            :options="productsList"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            :placeholder="$t('pharmacy.controlled.allDrugs')"
                        />
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ $t('pharmacy.controlled.quantity') }} *</label>
                            <input v-model.number="form.quantityDispensed" type="number" min="1" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.batch') }} (Batch) *</label>
                            <input v-model="form.batchNumber" type="text" placeholder="e.g. BATCH-2026-X" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                        </div>
                    </div>

                    <div class="border-t border-slate-100 dark:border-slate-700 pt-3">
                        <h4 class="text-xs font-bold text-slate-900 dark:text-white mb-3">{{ $t('pharmacy.controlled.patientInfo') }}</h4>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.nationalId') }} *</label>
                                <input v-model="form.patientNationalId" type="text" maxlength="14" placeholder="14 digits" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono outline-none" />
                            </div>
                            <div>
                                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ $t('common.name') }}</label>
                                <input v-model="form.patientName" type="text" :placeholder="$t('common.name')" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                            </div>
                        </div>
                    </div>

                    <div class="border-t border-slate-100 dark:border-slate-700 pt-3">
                        <h4 class="text-xs font-bold text-slate-900 dark:text-white mb-3">{{ $t('pharmacy.controlled.doctorInfo') }}</h4>
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.doctorName') }} *</label>
                                <input v-model="form.doctorName" type="text" placeholder="Dr. ..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                            </div>
                            <div>
                                <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.licenseNumber') }}</label>
                                <input v-model="form.doctorLicenseNumber" type="text" placeholder="License #" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                            </div>
                        </div>
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Override Reason (if overlimit)</label>
                        <input v-model="form.overrideReason" type="text" placeholder="e.g. Emergency consultant approval..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ $t('common.notes') }}</label>
                        <textarea v-model="form.notes" rows="2" class="w-full px-3.5 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"></textarea>
                    </div>
                </div>

                <div class="flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-700 pt-4">
                    <button @click="showCreateModal = false" class="px-5 py-2.5 text-xs text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl font-bold cursor-pointer">{{ $t('common.cancel') }}</button>
                    <button @click="handleLogDispense" class="px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-sm cursor-pointer">{{ $t('common.save') }}</button>
                </div>
            </div>
        </div>

        <!-- ═══ Detail Modal (Ultra-Modern Pharmacy Luxury) ═══ -->
        <div v-if="showDetailModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" @click.self="showDetailModal = null">
            <div class="bg-surface-0 dark:bg-surface-900 rounded-3xl max-w-xl w-full p-6 space-y-5 shadow-2xl border border-surface-200 dark:border-surface-750 overflow-hidden relative">
                <!-- Header -->
                <div class="flex items-center justify-between border-b border-surface-100 dark:border-surface-800 pb-4">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center text-white shadow-lg shadow-amber-500/25">
                            <ShieldAlert :size="24" />
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h3 class="text-base font-black text-surface-900 dark:text-surface-50">{{ $t('pharmacy.controlled.detailsTitle') }}</h3>
                                <span class="px-2 py-0.5 text-[11px] font-bold rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/80 flex items-center gap-1">
                                    <Lock :size="10" />
                                    <span>Controlled</span>
                                </span>
                            </div>
                            <p class="text-xs text-surface-500 font-medium mt-0.5">{{ $t('pharmacy.controlled.subtitle') }}</p>
                        </div>
                    </div>
                    <button @click="showDetailModal = null" class="p-2 text-surface-400 hover:text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800 rounded-xl transition-colors cursor-pointer">
                        <X :size="20" />
                    </button>
                </div>

                <!-- Medication Spotlight Card -->
                <div class="p-4 rounded-2xl bg-gradient-to-br from-surface-50 to-surface-100/60 dark:from-surface-850 dark:to-surface-900 border border-surface-200 dark:border-surface-750 space-y-3">
                    <div class="flex items-start justify-between gap-3">
                        <div class="flex items-center gap-2.5">
                            <div class="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0">
                                <Pill :size="18" />
                            </div>
                            <div>
                                <h4 class="font-extrabold text-sm text-surface-900 dark:text-surface-50 leading-tight">
                                    {{ showDetailModal.productName }}
                                </h4>
                                <span class="text-[11px] text-surface-500 font-medium">Controlled Medication Record</span>
                            </div>
                        </div>
                        <div class="text-end">
                            <span class="text-[10px] text-surface-500 block font-bold">{{ $t('pharmacy.controlled.quantity') }}</span>
                            <span class="text-base font-black font-mono text-emerald-600 dark:text-emerald-400">
                                {{ showDetailModal.quantityDispensed }} <span class="text-xs font-normal">units</span>
                            </span>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-2 pt-2 border-t border-surface-200/80 dark:border-surface-750 text-xs">
                        <div class="p-2 rounded-xl bg-surface-0 dark:bg-surface-800/80 border border-surface-200/60 dark:border-surface-700/60">
                            <span class="text-[10px] text-surface-500 block font-semibold mb-0.5">{{ $t('pharmacy.prescriptions.batch') }}:</span>
                            <span class="font-mono font-bold text-surface-800 dark:text-surface-200">{{ showDetailModal.batchNumber || '—' }}</span>
                        </div>
                        <div class="p-2 rounded-xl bg-surface-0 dark:bg-surface-800/80 border border-surface-200/60 dark:border-surface-700/60">
                            <span class="text-[10px] text-surface-500 block font-semibold mb-0.5">{{ $t('pharmacy.controlled.dispenseDate') }}:</span>
                            <span class="font-bold text-surface-800 dark:text-surface-200">{{ new Date(showDetailModal.dispensedAtUtc).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US') }}</span>
                        </div>
                    </div>
                </div>

                <!-- Patient & Doctor Cards (2-Column Grid) -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <!-- Patient Card -->
                    <div class="p-3.5 rounded-2xl bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-750 space-y-2">
                        <div class="flex items-center gap-2 text-primary-600 dark:text-primary-400 text-xs font-bold">
                            <User :size="14" />
                            <span>{{ $t('pharmacy.controlled.patientInfo') }}</span>
                        </div>
                        <div class="space-y-1 text-xs">
                            <div class="flex items-center justify-between">
                                <span class="text-surface-500">{{ $t('common.name') }}:</span>
                                <span class="font-bold text-surface-900 dark:text-surface-100">{{ showDetailModal.patientName || '—' }}</span>
                            </div>
                            <div class="flex items-center justify-between">
                                <span class="text-surface-500">{{ $t('pharmacy.prescriptions.nationalId') }}:</span>
                                <span class="font-mono font-bold text-surface-800 dark:text-surface-200">{{ showDetailModal.patientNationalId || '—' }}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Doctor Card -->
                    <div class="p-3.5 rounded-2xl bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-750 space-y-2">
                        <div class="flex items-center gap-2 text-blue-600 dark:text-blue-400 text-xs font-bold">
                            <Stethoscope :size="14" />
                            <span>{{ $t('pharmacy.controlled.doctorInfo') }}</span>
                        </div>
                        <div class="space-y-1 text-xs">
                            <div class="flex items-center justify-between">
                                <span class="text-surface-500">{{ $t('pharmacy.prescriptions.doctorName') }}:</span>
                                <span class="font-bold text-surface-900 dark:text-surface-100">{{ showDetailModal.doctorName || '—' }}</span>
                            </div>
                            <div class="flex items-center justify-between">
                                <span class="text-surface-500">{{ $t('pharmacy.prescriptions.licenseNumber') }}:</span>
                                <span class="font-mono font-bold text-surface-800 dark:text-surface-200">{{ showDetailModal.doctorLicenseNumber || '—' }}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Dispenser & Authorizer Strip -->
                <div class="p-3 rounded-2xl bg-surface-50/80 dark:bg-surface-850/80 border border-surface-200/80 dark:border-surface-750 flex items-center justify-between text-xs">
                    <div class="flex items-center gap-2">
                        <UserCheck :size="14" class="text-surface-500" />
                        <span class="text-surface-500">{{ $t('pharmacy.controlled.dispensedBy') }}:</span>
                        <span class="font-bold text-surface-800 dark:text-surface-200">{{ showDetailModal.dispensedByUserName || '—' }}</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <ShieldCheck :size="14" class="text-emerald-500" />
                        <span class="text-surface-500">Auth:</span>
                        <span class="font-bold text-surface-800 dark:text-surface-200">{{ showDetailModal.authorizedByUserName || 'Automated' }}</span>
                    </div>
                </div>

                <!-- Override Reason (If Present) -->
                <div v-if="showDetailModal.overrideReason" class="p-3.5 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 rounded-2xl border border-amber-200 dark:border-amber-800/80 text-xs space-y-1">
                    <div class="font-black flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                        <AlertTriangle :size="14" />
                        <span>Override Reason:</span>
                    </div>
                    <p class="leading-relaxed">{{ showDetailModal.overrideReason }}</p>
                </div>

                <!-- Notes (If Present) -->
                <div v-if="showDetailModal.notes" class="p-3 bg-surface-50 dark:bg-surface-850 rounded-2xl border border-surface-200 dark:border-surface-750 text-xs text-surface-600 dark:text-surface-300 flex items-start gap-2">
                    <StickyNote :size="14" class="text-surface-400 mt-0.5 flex-shrink-0" />
                    <div>
                        <span class="font-bold text-surface-700 dark:text-surface-200">{{ $t('common.notes') }}: </span>
                        <span>{{ showDetailModal.notes }}</span>
                    </div>
                </div>

                <!-- Footer -->
                <div class="flex items-center justify-between pt-2 border-t border-surface-100 dark:border-surface-800">
                    <button
                        @click="window.print()"
                        class="px-4 py-2 text-xs font-bold text-surface-700 dark:text-surface-200 bg-surface-100 dark:bg-surface-800 hover:bg-surface-200 dark:hover:bg-surface-700 rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                        <Printer :size="14" />
                        <span>{{ $t('pharmacy.controlled.printA4') }}</span>
                    </button>
                    <button
                        @click="showDetailModal = null"
                        class="px-6 py-2.5 bg-surface-900 dark:bg-surface-100 hover:bg-surface-800 dark:hover:bg-surface-200 text-surface-0 dark:text-surface-900 text-xs font-extrabold rounded-xl transition-all shadow-md cursor-pointer"
                    >
                        {{ $t('common.close') }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
@keyframes fadeIn {
    from { opacity: 0; transform: scale(0.97); }
    to { opacity: 1; transform: scale(1); }
}

.animate-fade-in {
    animation: fadeIn 0.18s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@media print {
    .controlled-page {
        padding: 0 !important;
        max-width: 100% !important;
    }
}
</style>
