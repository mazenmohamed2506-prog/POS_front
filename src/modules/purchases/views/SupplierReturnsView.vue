<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useSupplierReturnStore } from "@/modules/purchases/stores/supplierReturnStore";
import { useSupplierStore } from "@/modules/purchases/stores/supplierStore";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    RotateCcw, Calendar, AlertTriangle, CheckCircle2,
    Truck, Clock, DollarSign, Plus, Search, Filter,
    FileText, X, Check, Eye, Trash2, Printer, ShieldAlert,
    Building2, RefreshCw, Send, ArrowRight, HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { t, locale } = useI18n();

const returnStore = useSupplierReturnStore();
const supplierStore = useSupplierStore();
const productStore = useProductStore();
const toastStore = useToastStore();

const showHelp = ref(false);

const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'كشف الأصناف المقاربة على الانتهاء' : 'Near-Expiry Stock Detection',
            icon: AlertTriangle,
            color: 'rgba(217, 119, 6, 0.12)',
            iconColor: '#d97706',
            steps: [
                {
                    title: isAr ? 'تحديد فترة الانتهاء والمورد' : 'Set Expiry Threshold & Supplier',
                    desc: isAr ? 'حدد عتبة الأيام (30، 60، 90، 180 يوم) والمورد لعرض الشحنات المعنية.' : 'Filter by remaining days (30, 60, 90, 180 days) and specific supplier.'
                },
                {
                    title: isAr ? 'تحويل الباتشات لمرتجع' : 'Batch Selection & Conversion',
                    desc: isAr ? 'حدد الباتشات المراد إرجاعها واضغط (إنشاء إذن إرجاع بالباتشات المحددة).' : 'Select batches to return and click "Create Return from Selected Batches".'
                }
            ]
        },
        {
            title: isAr ? 'دورة حياة وتتبع إذن الإرجاع' : 'Return Order Lifecycle',
            icon: Truck,
            color: 'rgba(147, 51, 234, 0.12)',
            iconColor: '#9333ea',
            steps: [
                {
                    title: isAr ? 'اعتماد المسودة (Approve)' : 'Approve Draft',
                    desc: isAr ? 'مراجعة الكميات وتأكيد اعتماد إذن الإرجاع لتجهيز البضاعة للشحن.' : 'Review item lines and approve the return order for shipment.'
                },
                {
                    title: isAr ? 'الشحن والتسليم للمندوب (Ship)' : 'Shipment to Vendor',
                    desc: isAr ? 'تسليم البضاعة لمندوب شركة التوريد مع تسجيل اسمه وطباعة كشف التسليم.' : 'Dispatch stock to vendor courier, record representative name, and print manifest.'
                },
                {
                    title: isAr ? 'تسوية إشعار الدائن (Credit Note)' : 'Reconcile Credit Note',
                    desc: isAr ? 'توثيق رقم إشعار الخصم/الدائن المستلم لتسوية رصيد المورد ومحاسبياً.' : 'Record the vendor credit note reference to settle financial balances.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك طباعة كشف التسليم (Manifest) بضغطة زر لتقديمه لمندوب شركة التوزيع أثناء الاستلام.',
        'تسجيل إشعار الدائن (Credit Note) يضمن تسوية الذمم المدينة وقيمة المرتجعات بدقة.',
        'يمكنك التبديل بين تبويب (أصناف قاربت الانتهاء) وتبويب (أذونات الإرجاع) من أعلى الصفحة.'
    ] : [
        'Print an official dispatch manifest for the vendor courier during handover.',
        'Recording the vendor Credit Note immediately updates supplier ledger reconciliation.',
        'Toggle between "Near Expiry" and "Return Orders" tabs from the top toolbar.'
    ];
});

// Main view mode: "NearExpiry" or "ReturnOrders"
const activeView = ref("NearExpiry");

// Near-expiry report filters
const daysThreshold = ref(90);
const selectedReportSupplierId = ref(null);
const reportSearch = ref("");

// Return orders filters
const statusFilter = ref("All");
const reasonFilter = ref("All");
const ordersSearch = ref("");

// Modals
const showCreateReturnModal = ref(false);
const showShipModal = ref(false);
const showCreditModal = ref(false);
const showDetailsModal = ref(false);
const selectedReturnOrder = ref(null);

// Selected batches from near-expiry report to convert
const selectedBatchIds = ref([]);

// Forms
const createForm = ref({
    supplierId: null,
    returnReasonType: "NearExpiry",
    notes: "",
    items: []
});

const shipForm = ref({
    deliveryRepresentativeName: "",
    notes: ""
});

const creditForm = ref({
    creditNoteNumber: "",
    notes: ""
});

onMounted(async () => {
    await Promise.all([
        supplierStore.fetchSuppliers(),
        productStore.fetchProducts(),
        loadData()
    ]);
});

const loadData = async () => {
    if (activeView.value === "NearExpiry") {
        await Promise.all([
            returnStore.fetchNearExpiry(daysThreshold.value, selectedReportSupplierId.value),
            returnStore.fetchSummary()
        ]);
    } else {
        await Promise.all([
            returnStore.fetchReturns({
                status: statusFilter.value === "All" ? null : statusFilter.value,
                reasonType: reasonFilter.value === "All" ? null : reasonFilter.value,
                search: ordersSearch.value || null
            }),
            returnStore.fetchSummary()
        ]);
    }
};

const handleViewChange = (view) => {
    activeView.value = view;
    loadData();
};

const filteredNearExpiryBatches = computed(() => {
    let list = returnStore.nearExpiryBatches || [];
    if (reportSearch.value.trim()) {
        const q = reportSearch.value.trim().toLowerCase();
        list = list.filter(b => 
            b.productName.toLowerCase().includes(q) ||
            b.batchNumber.toLowerCase().includes(q) ||
            (b.supplierName && b.supplierName.toLowerCase().includes(q))
        );
    }
    return list;
});

const isAllBatchesSelected = computed(() => {
    return filteredNearExpiryBatches.value.length > 0 && 
           filteredNearExpiryBatches.value.every(b => selectedBatchIds.value.includes(b.productBatchId));
});

const toggleSelectAllBatches = () => {
    if (isAllBatchesSelected.value) {
        selectedBatchIds.value = [];
    } else {
        selectedBatchIds.value = filteredNearExpiryBatches.value.map(b => b.productBatchId);
    }
};

const toggleSelectBatch = (id) => {
    const idx = selectedBatchIds.value.indexOf(id);
    if (idx > -1) {
        selectedBatchIds.value.splice(idx, 1);
    } else {
        selectedBatchIds.value.push(id);
    }
};

const openCreateReturnFromSelection = () => {
    const chosenBatches = (returnStore.nearExpiryBatches || []).filter(b => selectedBatchIds.value.includes(b.productBatchId));
    if (chosenBatches.length === 0) {
        toastStore.addWarningToast("يرجى تحديد تشغيلة واحدة على الأقل لإنشاء إذن الإرجاع");
        return;
    }

    // Default supplier from first item if available
    const suppId = chosenBatches.find(b => b.supplierId)?.supplierId || null;

    createForm.value = {
        supplierId: suppId,
        returnReasonType: chosenBatches.some(b => b.hasActiveDrugRecall) ? "DrugRecall" : (chosenBatches.some(b => b.daysUntilExpiry <= 0) ? "Expired" : "NearExpiry"),
        notes: "",
        items: chosenBatches.map(b => ({
            productId: b.productId,
            productName: b.productName,
            productBatchId: b.productBatchId,
            batchNumber: b.batchNumber,
            expiryDate: b.expiryDate,
            quantity: b.currentQuantity,
            maxQuantity: b.currentQuantity,
            unitCostPrice: b.costPrice,
            drugRecallId: b.activeDrugRecallId || null
        }))
    };

    showCreateReturnModal.value = true;
};

const handleCreateReturnOrder = async () => {
    if (!createForm.value.supplierId) {
        toastStore.addWarningToast("يرجى اختيار المورد المسترجع إليه");
        return;
    }

    if (createForm.value.items.length === 0) {
        toastStore.addWarningToast("يجب أن يحتوي إذن الإرجاع على بند واحد على الأقل");
        return;
    }

    try {
        await returnStore.createReturn({
            supplierId: createForm.value.supplierId,
            returnReasonType: createForm.value.returnReasonType,
            notes: createForm.value.notes,
            items: createForm.value.items.map(i => ({
                productId: i.productId,
                productBatchId: i.productBatchId,
                batchNumber: i.batchNumber,
                expiryDate: i.expiryDate,
                quantity: i.quantity,
                unitCostPrice: i.unitCostPrice,
                drugRecallId: i.drugRecallId
            }))
        });

        toastStore.addSuccessToast("تم إنشاء إذن إرجاع المورد بنجاح (بحالة بانتظار الاعتماد)");
        showCreateReturnModal.value = false;
        selectedBatchIds.value = [];
        activeView.value = "ReturnOrders";
        await loadData();
    } catch (e) {
        toastStore.addErrorToast(e.response?.data?.message || "فشل إنشاء إذن الإرجاع");
    }
};

const handleApprove = async (order) => {
    try {
        await returnStore.updateStatus(order.id, { status: "Approved" });
        toastStore.addSuccessToast(`تم اعتماد إذن الإرجاع #${order.returnNumber}`);
        await loadData();
    } catch (e) {
        toastStore.addErrorToast("فشل اعتماد الإذن");
    }
};

const openShipModal = (order) => {
    selectedReturnOrder.value = order;
    shipForm.value = {
        deliveryRepresentativeName: "",
        notes: ""
    };
    showShipModal.value = true;
};

const handleConfirmShip = async () => {
    if (!selectedReturnOrder.value) return;
    try {
        await returnStore.updateStatus(selectedReturnOrder.value.id, {
            status: "Shipped",
            deliveryRepresentativeName: shipForm.value.deliveryRepresentativeName,
            notes: shipForm.value.notes
        });

        toastStore.addSuccessToast(`تم تسجيل تسليم المرتجع للمندوب وخصم الكميات من المخزون بنجاح`);
        showShipModal.value = false;
        await loadData();
    } catch (e) {
        toastStore.addErrorToast(e.response?.data?.message || "فشل تسجيل التسليم");
    }
};

const openCreditModal = (order) => {
    selectedReturnOrder.value = order;
    creditForm.value = {
        creditNoteNumber: "",
        notes: ""
    };
    showCreditModal.value = true;
};

const handleConfirmCredit = async () => {
    if (!selectedReturnOrder.value) return;
    if (!creditForm.value.creditNoteNumber.trim()) {
        toastStore.addWarningToast("يرجى إدخال رقم إشعار الدائن من المورد");
        return;
    }

    try {
        await returnStore.updateStatus(selectedReturnOrder.value.id, {
            status: "CreditReceived",
            creditNoteNumber: creditForm.value.creditNoteNumber,
            notes: creditForm.value.notes
        });

        toastStore.addSuccessToast(`تم توثيق استلام إشعار الدائن وتسوية المرتجع بنجاح`);
        showCreditModal.value = false;
        await loadData();
    } catch (e) {
        toastStore.addErrorToast("فشل توثيق إشعار الدائن");
    }
};

const openDetails = (order) => {
    selectedReturnOrder.value = order;
    showDetailsModal.value = true;
};

const handleDelete = async (id) => {
    if (!confirm("هل أنت متأكد من حذف إذن الإرجاع هذا؟")) return;
    try {
        await returnStore.deleteReturn(id);
        toastStore.addSuccessToast("تم حذف إذن الإرجاع بنجاح");
        await loadData();
    } catch (e) {
        toastStore.addErrorToast(e.response?.data?.message || "Error deleting return order");
    }
};

const formatCurrency = (val) => {
    return (Number(val) || 0).toLocaleString(locale.value === "ar" ? "ar-EG" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " " + t("common.currency");
};

const printManifest = () => {
    window.print();
};
</script>

<template>
    <div class="supplier-returns-page p-6 max-w-7xl mx-auto space-y-6">
        <!-- Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm no-print">
            <div class="flex items-center gap-3">
                <div class="p-3 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl">
                    <RotateCcw class="w-7 h-7" />
                </div>
                <div>
                    <h1 class="text-2xl font-bold text-slate-900 dark:text-white">{{ locale === 'ar' ? 'مرتجعات الموردين والانتهاء' : 'Vendor & Expiry Returns' }}</h1>
                    <p class="text-sm text-slate-500 dark:text-slate-400">{{ locale === 'ar' ? 'متابعة الأصناف قاربت الانتهاء، إنشاء أذونات الإرجاع، وتسوية إشعارات الخصم' : 'Track near-expiry stock, generate supplier return orders, and reconcile credits' }}</p>
                </div>
            </div>

            <div class="flex items-center gap-3">
                <button
                    class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors cursor-pointer"
                    @click="showHelp = true"
                    :aria-label="$t('common.info')"
                    :title="$t('common.info')"
                >
                    <HelpCircle class="w-5 h-5" />
                </button>

                <!-- View Mode Switcher -->
                <div class="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700">
                    <button
                        @click="handleViewChange('NearExpiry')"
                        :class="activeView === 'NearExpiry' ? 'bg-white dark:bg-slate-800 text-purple-600 dark:text-purple-400 font-bold shadow-sm' : 'text-slate-500'"
                        class="flex items-center gap-1.5 px-4 py-2 text-xs rounded-lg transition-all cursor-pointer"
                    >
                        <AlertTriangle class="w-4 h-4" />
                        <span>{{ locale === 'ar' ? 'أصناف قاربت الانتهاء' : 'Near Expiry' }} ({{ returnStore.summary.totalNearExpiryBatchesCount }})</span>
                    </button>
                    <button
                        @click="handleViewChange('ReturnOrders')"
                        :class="activeView === 'ReturnOrders' ? 'bg-white dark:bg-slate-800 text-purple-600 dark:text-purple-400 font-bold shadow-sm' : 'text-slate-500'"
                        class="flex items-center gap-1.5 px-4 py-2 text-xs rounded-lg transition-all cursor-pointer"
                    >
                        <FileText class="w-4 h-4" />
                        <span>{{ locale === 'ar' ? 'أذونات الإرجاع والتسويات' : 'Return Orders & Credit Notes' }}</span>
                    </button>
                </div>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'دليل مرتجلات الموردين والانتهاء' : 'Vendor & Expiry Returns Guide'"
            :page-subtitle="locale === 'ar' ? 'إدارة تواريخ الصلاحية، أذونات الإرجاع، كشوفات التسليم وتسوية إشعارات الدائن' : 'Manage expiry thresholds, return orders, courier manifests, and credit notes'"
            :page-icon="RotateCcw"
            header-gradient="linear-gradient(135deg, #101828 0%, #9333ea 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />

        <!-- KPI Summary Cards -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 no-print">
            <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ locale === 'ar' ? 'قارب الانتهاء (≤ 90 يوم)' : 'Near Expiry (≤ 90 Days)' }}</p>
                    <h3 class="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1 font-mono">{{ returnStore.summary.totalNearExpiryBatchesCount }}</h3>
                </div>
                <div class="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-xl">
                    <Clock class="w-6 h-6" />
                </div>
            </div>

            <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ locale === 'ar' ? 'بانتظار المراجعة والاعتماد' : 'Pending Review & Approval' }}</p>
                    <h3 class="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1 font-mono">{{ returnStore.summary.pendingReturnsCount + returnStore.summary.approvedReturnsCount }}</h3>
                </div>
                <div class="p-3 bg-purple-50 dark:bg-purple-950/40 text-purple-600 rounded-xl">
                    <FileText class="w-6 h-6" />
                </div>
            </div>

            <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ locale === 'ar' ? 'تم التسليم للمندوب' : 'Handed to Rep' }}</p>
                    <h3 class="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1 font-mono">{{ returnStore.summary.shippedReturnsCount }}</h3>
                </div>
                <div class="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-xl">
                    <Truck class="w-6 h-6" />
                </div>
            </div>

            <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ locale === 'ar' ? 'إجمالي المبالغ المستردة' : 'Total Reconciled Value' }}</p>
                    <h3 class="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 font-mono">{{ formatCurrency(returnStore.summary.totalRecoveredValue) }}</h3>
                </div>
                <div class="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-xl">
                    <DollarSign class="w-6 h-6" />
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════════ -->
        <!-- VIEW 1: NEAR-EXPIRY REPORT & CONVERSION -->
        <!-- ═══════════════════════════════════════════════════════ -->
        <div v-if="activeView === 'NearExpiry'" class="space-y-4 no-print">
            <!-- Filter Bar -->
            <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                <div class="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <!-- Threshold selector -->
                    <div class="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
                        <button
                            v-for="d in [30, 60, 90, 180]"
                            :key="d"
                            @click="daysThreshold = d; loadData();"
                            :class="daysThreshold === d ? 'bg-white dark:bg-slate-800 text-purple-600 font-bold shadow-xs' : 'text-slate-500'"
                            class="px-3 py-1.5 rounded-lg transition-all font-mono"
                        >
                            {{ d }} {{ locale === 'ar' ? 'يوم' : 'Days' }}
                        </button>
                    </div>

                    <!-- Supplier filter -->
                    <div class="w-48">
                        <Select
                            v-model="selectedReportSupplierId"
                            @update:modelValue="loadData"
                            :options="[{ id: null, name: locale === 'ar' ? 'كافة الموردين' : 'All Suppliers' }, ...supplierStore.suppliers]"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            size="small"
                            :placeholder="locale === 'ar' ? 'كافة الموردين' : 'All Suppliers'"
                        />
                    </div>

                    <div class="relative flex-1 md:w-56">
                        <Search class="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            v-model="reportSearch"
                            type="text"
                            :placeholder="locale === 'ar' ? 'بحث بالصنف، التشغيلة...' : 'Search item, batch...'"
                            class="w-full ps-9 pe-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"
                        />
                    </div>
                </div>

                <div class="flex items-center gap-2">
                    <button
                        v-if="selectedBatchIds.length > 0"
                        @click="openCreateReturnFromSelection"
                        class="flex items-center gap-2 px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                    >
                        <Plus class="w-4 h-4" />
                        <span>{{ locale === 'ar' ? `إنشاء إذن إرجاع للمحددة (${selectedBatchIds.length})` : `Create Return Order (${selectedBatchIds.length})` }}</span>
                    </button>
                </div>
            </div>

            <!-- Batches Table -->
            <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                <div class="overflow-x-auto">
                    <table class="w-full text-start text-xs text-slate-700 dark:text-slate-300">
                        <thead class="bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th class="p-4 w-10 text-center">
                                    <input
                                        type="checkbox"
                                        :checked="isAllBatchesSelected"
                                        @change="toggleSelectAllBatches"
                                        class="w-4 h-4 rounded text-purple-600"
                                    />
                                </th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'الصنف' : 'Item' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'رقم التشغيلة' : 'Batch #' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'تاريخ الانتهاء' : 'Expiry Date' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'المتبقي للصلاحية' : 'Remaining Days' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'الرصيد المتاح' : 'Available Stock' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'سعر التكلفة' : 'Cost Price' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'إجمالي القيمة' : 'Total Value' }}</th>
                                <th class="p-4 text-start">{{ $t('purchases.supplier') }}</th>
                                <th class="p-4 text-center">{{ locale === 'ar' ? 'تنبيهات' : 'Alerts' }}</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60">
                            <tr v-for="b in filteredNearExpiryBatches" :key="b.productBatchId" class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors">
                                <td class="p-4 text-center">
                                    <input
                                        type="checkbox"
                                        :checked="selectedBatchIds.includes(b.productBatchId)"
                                        @change="toggleSelectBatch(b.productBatchId)"
                                        class="w-4 h-4 rounded text-purple-600 cursor-pointer"
                                    />
                                </td>
                                <td class="p-4">
                                    <div class="font-bold text-slate-900 dark:text-white text-sm">{{ b.productName }}</div>
                                    <div class="text-[11px] text-slate-400 font-mono">{{ b.productSku || '—' }}</div>
                                </td>
                                <td class="p-4 font-mono font-bold text-slate-900 dark:text-white">
                                    {{ b.batchNumber }}
                                </td>
                                <td class="p-4 whitespace-nowrap font-mono">
                                    {{ new Date(b.expiryDate).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}
                                </td>
                                <td class="p-4 whitespace-nowrap font-mono">
                                    <span v-if="b.daysUntilExpiry <= 0" class="px-2.5 py-1 bg-red-100 text-red-700 font-bold rounded-lg text-xs">
                                        {{ locale === 'ar' ? 'منتهي الصلاحية' : 'Expired' }}
                                    </span>
                                    <span v-else-if="b.daysUntilExpiry <= 30" class="px-2.5 py-1 bg-rose-50 text-rose-700 font-bold rounded-lg text-xs">
                                        {{ locale === 'ar' ? `متبقي ${b.daysUntilExpiry} يوم` : `${b.daysUntilExpiry}d remaining` }}
                                    </span>
                                    <span v-else-if="b.daysUntilExpiry <= 60" class="px-2.5 py-1 bg-amber-50 text-amber-700 font-semibold rounded-lg text-xs">
                                        {{ locale === 'ar' ? `متبقي ${b.daysUntilExpiry} يوم` : `${b.daysUntilExpiry}d remaining` }}
                                    </span>
                                    <span v-else class="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs">
                                        {{ locale === 'ar' ? `متبقي ${b.daysUntilExpiry} يوم` : `${b.daysUntilExpiry}d remaining` }}
                                    </span>
                                </td>
                                <td class="p-4 whitespace-nowrap font-bold text-slate-900 dark:text-white font-mono">
                                    {{ b.currentQuantity }} <span class="text-xs font-normal text-slate-400">{{ locale === 'ar' ? 'وحدة' : 'units' }}</span>
                                </td>
                                <td class="p-4 whitespace-nowrap font-mono">
                                    {{ formatCurrency(b.costPrice) }}
                                </td>
                                <td class="p-4 whitespace-nowrap font-bold font-mono text-purple-700 dark:text-purple-400">
                                    {{ formatCurrency(b.totalValue) }}
                                </td>
                                <td class="p-4">
                                    <div v-if="b.supplierName" class="font-medium text-slate-900 dark:text-white">{{ b.supplierName }}</div>
                                    <div v-else class="text-slate-400 text-xs">—</div>
                                </td>
                                <td class="p-4 text-center whitespace-nowrap">
                                    <span v-if="b.hasActiveDrugRecall" class="inline-flex items-center gap-1 px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded-lg text-[11px] font-bold" title="Drug Recall Alert">
                                        <ShieldAlert class="w-3.5 h-3.5" />
                                        <span>{{ locale === 'ar' ? 'سحب رسمي' : 'Recall' }}</span>
                                    </span>
                                    <span v-else class="text-slate-300">-</span>
                                </td>
                            </tr>
                            <tr v-if="filteredNearExpiryBatches.length === 0">
                                <td colspan="10" class="p-12 text-center text-slate-400 font-bold">
                                    {{ $t('common.noResults') }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════════ -->
        <!-- VIEW 2: SUPPLIER RETURN ORDERS & SETTLEMENT -->
        <!-- ═══════════════════════════════════════════════════════ -->
        <div v-if="activeView === 'ReturnOrders'" class="space-y-4 no-print">
            <!-- Filter Bar -->
            <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
                <div class="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <!-- Status selector -->
                    <div class="w-52">
                        <Select
                            v-model="statusFilter"
                            @update:modelValue="loadData"
                            :options="[
                                { label: locale === 'ar' ? 'كافة الحالات' : 'All Statuses', value: 'All' },
                                { label: locale === 'ar' ? 'بانتظار الاعتماد' : 'Pending Approval', value: 'Pending' },
                                { label: locale === 'ar' ? 'معتمد' : 'Approved', value: 'Approved' },
                                { label: locale === 'ar' ? 'تم تسليم المندوب' : 'Shipped', value: 'Shipped' },
                                { label: locale === 'ar' ? 'تم استلام إشعار الدائن' : 'Settled / Credit Received', value: 'CreditReceived' },
                                { label: $t('common.cancelled'), value: 'Cancelled' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            size="small"
                            :placeholder="$t('common.status')"
                        />
                    </div>

                    <div class="relative flex-1 md:w-56">
                        <Search class="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            v-model="ordersSearch"
                            type="text"
                            :placeholder="$t('common.search')"
                            class="w-full ps-9 pe-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"
                        />
                    </div>
                </div>

                <button @click="loadData" class="p-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 rounded-xl text-slate-600 dark:text-slate-300 cursor-pointer">
                    <RefreshCw :class="returnStore.loading ? 'animate-spin' : ''" class="w-4 h-4" />
                </button>
            </div>

            <!-- Orders Table -->
            <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                <div class="overflow-x-auto">
                    <table class="w-full text-start text-xs text-slate-700 dark:text-slate-300">
                        <thead class="bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold border-b border-slate-200 dark:border-slate-700">
                            <tr>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'رقم إذن الإرجاع' : 'Return Order #' }}</th>
                                <th class="p-4 text-start">{{ $t('purchases.supplier') }}</th>
                                <th class="p-4 text-start">{{ $t('common.date') }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'سبب الإرجاع' : 'Return Reason' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'عدد البنود' : 'Items Count' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'إجمالي القيمة المستحقة' : 'Total Refund Value' }}</th>
                                <th class="p-4 text-start">{{ locale === 'ar' ? 'حالة الإذن والتسوية' : 'Settlement Status' }}</th>
                                <th class="p-4 text-center">{{ $t('common.actions') }}</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60">
                            <tr v-for="ord in returnStore.supplierReturns" :key="ord.id" class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors">
                                <td class="p-4 font-mono font-bold text-slate-900 dark:text-white">
                                    {{ ord.ReturnNumber || ord.returnNumber }}
                                </td>
                                <td class="p-4">
                                    <div class="font-bold text-slate-900 dark:text-white">{{ ord.SupplierName || ord.supplierName }}</div>
                                    <div v-if="ord.supplierPhone" class="text-[11px] text-slate-400 font-mono">{{ ord.supplierPhone }}</div>
                                </td>
                                <td class="p-4 whitespace-nowrap font-mono">
                                    {{ new Date(ord.returnDateUtc).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}
                                </td>
                                <td class="p-4 whitespace-nowrap">
                                    <span v-if="ord.returnReasonType === 'NearExpiry'" class="px-2.5 py-1 bg-amber-50 text-amber-700 rounded-lg text-[11px] font-semibold">{{ locale === 'ar' ? 'قارب الانتهاء' : 'Near Expiry' }}</span>
                                    <span v-else-if="ord.returnReasonType === 'Expired'" class="px-2.5 py-1 bg-red-50 text-red-700 rounded-lg text-[11px] font-semibold">{{ locale === 'ar' ? 'منتهي الصلاحية' : 'Expired' }}</span>
                                    <span v-else-if="ord.returnReasonType === 'DrugRecall'" class="px-2.5 py-1 bg-purple-50 text-purple-700 rounded-lg text-[11px] font-bold">{{ locale === 'ar' ? 'سحب رسمي' : 'Drug Recall' }}</span>
                                    <span v-else class="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[11px]">{{ locale === 'ar' ? 'أخرى' : 'Other' }}</span>
                                </td>
                                <td class="p-4 whitespace-nowrap font-bold font-mono">
                                    {{ ord.totalItemsCount || ord.items?.length || 0 }}
                                </td>
                                <td class="p-4 whitespace-nowrap font-bold font-mono text-purple-700 dark:text-purple-400">
                                    {{ formatCurrency(ord.totalRefundAmount) }}
                                </td>
                                <td class="p-4 whitespace-nowrap">
                                    <div v-if="ord.status === 'Pending'" class="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-xs font-semibold">
                                        <Clock class="w-3 h-3" />
                                        <span>{{ locale === 'ar' ? 'بانتظار الاعتماد' : 'Pending Approval' }}</span>
                                    </div>
                                    <div v-else-if="ord.status === 'Approved'" class="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-lg text-xs font-semibold">
                                        <Check class="w-3 h-3" />
                                        <span>{{ locale === 'ar' ? 'معتمد (بانتظار المندوب)' : 'Approved (Awaiting Rep)' }}</span>
                                    </div>
                                    <div v-else-if="ord.status === 'Shipped'" class="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold">
                                        <Truck class="w-3 h-3" />
                                        <span>{{ locale === 'ar' ? `تم التسليم (${ord.deliveryRepresentativeName || 'مندوب'})` : `Shipped (${ord.deliveryRepresentativeName || 'Rep'})` }}</span>
                                    </div>
                                    <div v-else-if="ord.status === 'CreditReceived'" class="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold">
                                        <CheckCircle2 class="w-3 h-3" />
                                        <span>{{ locale === 'ar' ? `تمت التسوية (إشعار: ${ord.creditNoteNumber || 'معتمد'})` : `Settled (Credit: ${ord.creditNoteNumber || 'Approved'})` }}</span>
                                    </div>
                                    <div v-else class="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-500 rounded-lg text-xs">
                                        <span>{{ $t('common.cancelled') }}</span>
                                    </div>
                                </td>
                                <td class="p-4 text-center whitespace-nowrap">
                                    <div class="flex items-center justify-center gap-1">
                                        <button
                                            @click="openDetails(ord)"
                                            class="p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg cursor-pointer"
                                            :title="locale === 'ar' ? 'عرض التفاصيل والطباعة' : 'View & Print'"
                                        >
                                            <Eye class="w-4 h-4" />
                                        </button>

                                        <!-- Stage 1 -> Approve -->
                                        <button
                                            v-if="ord.status === 'Pending'"
                                            @click="handleApprove(ord)"
                                            class="p-1.5 hover:bg-purple-50 text-purple-600 rounded-lg font-bold cursor-pointer"
                                            :title="locale === 'ar' ? 'اعتماد الإذن' : 'Approve'"
                                        >
                                            <Check class="w-4 h-4" />
                                        </button>

                                        <!-- Stage 2 -> Ship (Deducts stock!) -->
                                        <button
                                            v-if="ord.status === 'Approved'"
                                            @click="openShipModal(ord)"
                                            class="p-1.5 hover:bg-blue-50 text-blue-600 rounded-lg font-bold cursor-pointer"
                                            :title="locale === 'ar' ? 'تسليم للمندوب وخصم المخزون' : 'Ship to Rep'"
                                        >
                                            <Truck class="w-4 h-4" />
                                        </button>

                                        <!-- Stage 3 -> Credit Received (Settlement) -->
                                        <button
                                            v-if="ord.status === 'Shipped'"
                                            @click="openCreditModal(ord)"
                                            class="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg font-bold"
                                            title="استلام إشعار الدائن وتسوية الحساب"
                                        >
                                            <DollarSign class="w-4 h-4" />
                                        </button>

                                        <button
                                            v-if="ord.status === 'Pending'"
                                            @click="handleDelete(ord.id)"
                                            class="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg"
                                            title="حذف"
                                        >
                                            <Trash2 class="w-4 h-4" />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                            <tr v-if="returnStore.supplierReturns.length === 0">
                                <td colspan="8" class="p-12 text-center text-slate-400">
                                    لا توجد أذونات إرجاع مسجلة
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════════ -->
        <!-- MODALS -->
        <!-- ═══════════════════════════════════════════════════════ -->

        <!-- 1. Create Return Order Modal -->
        <div v-if="showCreateReturnModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm no-print">
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-2xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div class="flex items-center gap-2.5">
                        <div class="p-2 bg-purple-50 text-purple-600 rounded-xl">
                            <RotateCcw class="w-5 h-5" />
                        </div>
                        <h3 class="text-base font-bold text-slate-900 dark:text-white">إنشاء إذن إرجاع صنف / تشغيلات للمورد</h3>
                    </div>
                    <button @click="showCreateReturnModal = false" class="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-4 overflow-y-auto flex-1 p-1">
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">المورد المستلم *</label>
                            <Select
                                v-model="createForm.supplierId"
                                :options="supplierStore.suppliers"
                                optionLabel="name"
                                optionValue="id"
                                filter
                                fluid
                                placeholder="اختر المورد..."
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">سبب الإرجاع</label>
                            <Select
                                v-model="createForm.returnReasonType"
                                :options="[
                                    { label: 'قرب انتهاء الصلاحية', value: 'NearExpiry' },
                                    { label: 'منتهي الصلاحية فعلياً', value: 'Expired' },
                                    { label: 'سحب دوائي رسمي', value: 'DrugRecall' },
                                    { label: 'تالف عند الاستلام', value: 'Damaged' },
                                    { label: 'أخرى', value: 'Other' }
                                ]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                placeholder="سبب الإرجاع"
                            />
                        </div>
                    </div>

                    <!-- Items List -->
                    <div class="space-y-2">
                        <label class="block text-xs font-bold text-slate-700 dark:text-slate-300">البنود والكميات المراد إرجاعها:</label>
                        <div class="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                            <table class="w-full text-right text-xs">
                                <thead class="bg-slate-50 dark:bg-slate-900 font-bold border-b border-slate-200 dark:border-slate-700">
                                    <tr>
                                        <th class="p-2.5">الصنف</th>
                                        <th class="p-2.5">التشغيلة</th>
                                        <th class="p-2.5">الكمية</th>
                                        <th class="p-2.5">سعر التكلفة</th>
                                        <th class="p-2.5">الإجمالي</th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60">
                                    <tr v-for="(item, idx) in createForm.items" :key="idx">
                                        <td class="p-2.5 font-bold">{{ item.productName }}</td>
                                        <td class="p-2.5 font-mono text-slate-500">{{ item.batchNumber }}</td>
                                        <td class="p-2.5">
                                            <input
                                                v-model.number="item.quantity"
                                                type="number"
                                                min="1"
                                                :max="item.maxQuantity"
                                                class="w-20 px-2 py-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                                            />
                                        </td>
                                        <td class="p-2.5">{{ formatCurrency(item.unitCostPrice) }}</td>
                                        <td class="p-2.5 font-bold text-purple-600">{{ formatCurrency(item.quantity * item.unitCostPrice) }}</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">ملاحظات الإذن</label>
                        <textarea v-model="createForm.notes" rows="2" placeholder="ملاحظات حول سبب الإرجاع أو تعليمات التسليم..." class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"></textarea>
                    </div>
                </div>

                <div class="flex justify-end gap-2 border-t border-slate-100 dark:border-slate-700 pt-3">
                    <button @click="showCreateReturnModal = false" class="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">إلغاء</button>
                    <button @click="handleCreateReturnOrder" class="px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-sm">حفظ الإذن (بانتظار الاعتماد)</button>
                </div>
            </div>
        </div>

        <!-- 2. Ship to Rep Modal -->
        <div v-if="showShipModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm no-print">
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-700">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div class="flex items-center gap-2.5">
                        <div class="p-2 bg-blue-50 text-blue-600 rounded-xl">
                            <Truck class="w-5 h-5" />
                        </div>
                        <h3 class="text-base font-bold text-slate-900 dark:text-white">تسليم المرتجع لمندوب المورد</h3>
                    </div>
                    <button @click="showShipModal = false" class="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-800 dark:text-amber-300">
                    ⚠️ <strong>تنبيه هام:</strong> تأكيد التسليم الفعلي لمندوب المورد سيقوم بـ <strong>خصم الكميات فوراً من أرصدة التشغيلات بالمخزن</strong> وتسجيل حركة إرجاع مورد.
                </div>

                <div class="space-y-3">
                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">اسم مندوب المورد المستلم (اختياري)</label>
                        <input v-model="shipForm.deliveryRepresentativeName" type="text" placeholder="مثال: أ. محمد مندوب الشركة..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">ملاحظات التسليم</label>
                        <input v-model="shipForm.notes" type="text" placeholder="ملاحظات التسليم..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                    </div>
                </div>

                <div class="flex justify-end gap-2 border-t border-slate-100 dark:border-slate-700 pt-3">
                    <button @click="showShipModal = false" class="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">إلغاء</button>
                    <button @click="handleConfirmShip" class="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm">تأكيد التسليم وخصم المخزون</button>
                </div>
            </div>
        </div>

        <!-- 3. Credit Note Settlement Modal -->
        <div v-if="showCreditModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm no-print">
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-700">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div class="flex items-center gap-2.5">
                        <div class="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                            <DollarSign class="w-5 h-5" />
                        </div>
                        <h3 class="text-base font-bold text-slate-900 dark:text-white">تسوية إشعار الدائن من المورد</h3>
                    </div>
                    <button @click="showCreditModal = false" class="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-3">
                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">رقم إشعار الدائن (Credit Note #) *</label>
                        <input v-model="creditForm.creditNoteNumber" type="text" placeholder="مثال: CN-2026-9874..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">ملاحظات التسوية المحاسبية</label>
                        <input v-model="creditForm.notes" type="text" placeholder="مثال: خصمت من رصيد الفاتورة القادمة..." class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                    </div>
                </div>

                <div class="flex justify-end gap-2 border-t border-slate-100 dark:border-slate-700 pt-3">
                    <button @click="showCreditModal = false" class="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">إلغاء</button>
                    <button @click="handleConfirmCredit" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm">تأكيد تسوية الإشعار</button>
                </div>
            </div>
        </div>

        <!-- 4. Return Order Details & Printable Manifest Modal -->
        <div v-if="showDetailsModal && selectedReturnOrder" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-3xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 dark:border-slate-700 max-h-[90vh] flex flex-col">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3 no-print">
                    <div class="flex items-center gap-2.5">
                        <div class="p-2 bg-purple-50 text-purple-600 rounded-xl">
                            <FileText class="w-5 h-5" />
                        </div>
                        <h3 class="text-base font-bold text-slate-900 dark:text-white">إذن تسليم مرتجعات للمورد #{{ selectedReturnOrder.returnNumber }}</h3>
                    </div>
                    <div class="flex items-center gap-2">
                        <button @click="printManifest" class="flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-bold text-slate-700">
                            <Printer class="w-4 h-4" />
                            <span>طباعة الإذن</span>
                        </button>
                        <button @click="showDetailsModal = false" class="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg">
                            <X class="w-5 h-5" />
                        </button>
                    </div>
                </div>

                <!-- Manifest Content (Screen + Print) -->
                <div class="space-y-4 overflow-y-auto flex-1 p-2 print:p-0">
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl text-xs">
                        <div>
                            <span class="text-slate-400 block">المورد:</span>
                            <span class="font-bold text-slate-900 dark:text-white">{{ selectedReturnOrder.supplierName }}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block">{{ locale === 'ar' ? 'تاريخ الإذن:' : 'Return Date:' }}</span>
                            <span class="font-bold text-slate-900 dark:text-white font-mono">{{ new Date(selectedReturnOrder.returnDateUtc).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block">{{ $t('common.status') }}:</span>
                            <span class="font-bold text-purple-600">{{ selectedReturnOrder.status }}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block">{{ locale === 'ar' ? 'إجمالي المستحق:' : 'Total Refund:' }}</span>
                            <span class="font-bold text-emerald-600 font-mono">{{ formatCurrency(selectedReturnOrder.totalRefundAmount) }}</span>
                        </div>
                    </div>

                    <table class="w-full text-start text-xs border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                        <thead class="bg-slate-100 dark:bg-slate-900 font-bold">
                            <tr>
                                <th class="p-3 text-start">#</th>
                                <th class="p-3 text-start">{{ locale === 'ar' ? 'اسم الصنف' : 'Product Name' }}</th>
                                <th class="p-3 text-start">{{ locale === 'ar' ? 'رقم التشغيلة' : 'Batch #' }}</th>
                                <th class="p-3 text-start">{{ locale === 'ar' ? 'تاريخ الانتهاء' : 'Expiry Date' }}</th>
                                <th class="p-3 text-start">{{ locale === 'ar' ? 'الكمية المسترجعة' : 'Returned Qty' }}</th>
                                <th class="p-3 text-start">{{ locale === 'ar' ? 'سعر التكلفة' : 'Cost Price' }}</th>
                                <th class="p-3 text-start">{{ locale === 'ar' ? 'الإجمالي' : 'Total' }}</th>
                            </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60">
                            <tr v-for="(item, idx) in selectedReturnOrder.items" :key="item.id">
                                <td class="p-3 font-mono">{{ idx + 1 }}</td>
                                <td class="p-3 font-bold">{{ item.productName }}</td>
                                <td class="p-3 font-mono font-bold">{{ item.batchNumber }}</td>
                                <td class="p-3 font-mono">{{ item.expiryDate ? new Date(item.expiryDate).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') : '-' }}</td>
                                <td class="p-3 font-bold font-mono">{{ item.quantity }} {{ locale === 'ar' ? 'وحدة' : 'units' }}</td>
                                <td class="p-3 font-mono">{{ formatCurrency(item.unitCostPrice) }}</td>
                                <td class="p-3 font-bold text-purple-600 font-mono">{{ formatCurrency(item.totalCost) }}</td>
                            </tr>
                        </tbody>
                    </table>

                    <!-- Signatures Block for Print Manifest -->
                    <div class="grid grid-cols-2 gap-6 pt-6 border-t border-slate-200 dark:border-slate-700 text-xs">
                        <div class="space-y-4">
                            <p class="font-bold">توقيع مسؤول الصيدلية / المخزن:</p>
                            <div class="h-10 border-b border-dashed border-slate-300"></div>
                            <p class="text-slate-400">الاسم: {{ selectedReturnOrder.createdByUser || 'المسؤول' }}</p>
                        </div>
                        <div class="space-y-4">
                            <p class="font-bold">توقيع واستلام مندوب المورد:</p>
                            <div class="h-10 border-b border-dashed border-slate-300"></div>
                            <p class="text-slate-400">الاسم: {{ selectedReturnOrder.deliveryRepresentativeName || '........................' }}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
