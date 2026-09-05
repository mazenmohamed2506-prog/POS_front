<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";

const { t, locale } = useI18n();
import { useShortageStore } from "@/modules/inventory/stores/shortageStore";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { useSupplierStore } from "@/modules/purchases/stores/supplierStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    BookOpen, Plus, Search, Filter, ShoppingCart,
    CheckCircle2, Clock, AlertTriangle, X, ArrowRight,
    User, Phone, Bell, Trash2, Edit3, FileText, Check,
    Building2, RefreshCw, Layers, HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const router = useRouter();
const shortageStore = useShortageStore();
const productStore = useProductStore();
const supplierStore = useSupplierStore();
const toastStore = useToastStore();

const showHelp = ref(false);

const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'تسجيل النواقص وطلبات العملاء' : 'Record Shortages & Customer Requests',
            icon: BookOpen,
            color: 'rgba(217, 119, 6, 0.12)',
            iconColor: '#d97706',
            steps: [
                {
                    title: isAr ? 'تسجيل صنف ناقص' : 'Log a Missing Item',
                    desc: isAr ? 'سجل الصنف المطلوب والكمية وتحديد درجة الأولوية (عاجل، عادي، منخفض).' : 'Specify the requested product, quantity, and urgency priority.'
                },
                {
                    title: isAr ? 'بيانات العميل والإشعار' : 'Customer Info & Arrival Alert',
                    desc: isAr ? 'سجل اسم العميل ورقم هاتفه مع تفعيل خيار الإشعار لإبلاغه فور توفر الصنف في المخزن.' : 'Add customer contact details and enable SMS/call notification upon arrival.'
                }
            ]
        },
        {
            title: isAr ? 'التحويل المباشر لأمر شراء' : 'Convert to Purchase Order',
            icon: ShoppingCart,
            color: 'rgba(16, 185, 129, 0.12)',
            iconColor: '#10b981',
            steps: [
                {
                    title: isAr ? 'تحديد النواقص المفتوحة' : 'Select Open Shortages',
                    desc: isAr ? 'حدد النواقص المطلوبة باستخدام مربعات الاختيار في الجدول.' : 'Check the boxes next to the open items you want to order.'
                },
                {
                    title: isAr ? 'إنشاء أمر الشراء' : 'Create Purchase',
                    desc: isAr ? 'اضغط على زر (تحويل لمشتريات) لاختيار المورد وتوليد فاتورة شراء جاهزة.' : 'Click "Convert to Purchase", select a supplier, and generate a draft purchase order.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك تحديد عدة أصناف ناقصة دفعة واحدة وتحويلها إلى فاتورة شراء لمورد واحد.',
        'الأصناف المعلمة بـ (عاجل) تظهر في صدارة القوائم لتسريع توريدها.',
        'عند وصول الشحنة وتأكيد الاستلام بالمستودع، يتم تحديث حالة النواقص تلقائياً.'
    ] : [
        'You can batch select multiple shortages to generate a unified purchase order.',
        'Urgent shortages are highlighted at the top to expedite supplier ordering.',
        'Once stock is received in the warehouse, matching shortage requests update automatically.'
    ];
});

const activeTab = ref("Open"); // "All" | "Open" | "Ordered" | "Fulfilled" | "Cancelled"
const priorityFilter = ref("All"); // "All" | "Urgent" | "Normal" | "Low"
const searchQuery = ref("");

const selectedShortageIds = ref([]);
const showCreateModal = ref(false);
const showConvertToPurchaseModal = ref(false);
const editingShortage = ref(null);

const form = ref({
    productId: null,
    quantityRequested: 1,
    priority: "Normal",
    customerName: "",
    customerPhone: "",
    notifyCustomerOnArrival: false,
    notes: ""
});

const purchaseForm = ref({
    supplierId: null,
    paymentStatus: "UNPAID",
    notes: ""
});

onMounted(async () => {
    loadData();
    try {
        await Promise.all([
            productStore.fetchProducts(),
            supplierStore.fetchSuppliers()
        ]);
    } catch (e) {
        console.error("Error loading products/suppliers", e);
    }
});

const loadData = async () => {
    selectedShortageIds.value = [];
    await Promise.all([
        shortageStore.fetchShortages({
            status: activeTab.value === "All" ? null : activeTab.value,
            priority: priorityFilter.value === "All" ? null : priorityFilter.value,
            search: searchQuery.value || null
        }),
        shortageStore.fetchSummary()
    ]);
};

const handleTabChange = (tab) => {
    activeTab.value = tab;
    loadData();
};

const filteredShortages = computed(() => {
    return shortageStore.shortages || [];
});

const isAllSelected = computed(() => {
    const openItems = filteredShortages.value.filter(s => s.status === "Open");
    return openItems.length > 0 && openItems.every(s => selectedShortageIds.value.includes(s.id));
});

const toggleSelectAll = () => {
    const openItems = filteredShortages.value.filter(s => s.status === "Open");
    if (isAllSelected.value) {
        selectedShortageIds.value = [];
    } else {
        selectedShortageIds.value = openItems.map(s => s.id);
    }
};

const toggleSelect = (id) => {
    const idx = selectedShortageIds.value.indexOf(id);
    if (idx > -1) {
        selectedShortageIds.value.splice(idx, 1);
    } else {
        selectedShortageIds.value.push(id);
    }
};

const handleCreateShortage = async () => {
    if (!form.value.productId) {
        toastStore.addWarningToast("يرجى اختيار الصنف المطلوب");
        return;
    }
    if (form.value.quantityRequested <= 0) {
        toastStore.addWarningToast("الكمية المطلوبة يجب أن تكون أكبر من 0");
        return;
    }

    try {
        await shortageStore.createShortage(form.value);
        toastStore.addSuccessToast("تم قيد النقص في كشكول النواقص بنجاح");
        showCreateModal.value = false;
        resetForm();
        await loadData();
    } catch (e) {
        toastStore.addErrorToast("فشل تسجيل النقص");
    }
};

const handleUpdateStatus = async (shortage, newStatus) => {
    try {
        await shortageStore.updateShortage(shortage.id, { status: newStatus });
        toastStore.addSuccessToast(`تم تحديث حالة النقص إلى ${newStatus}`);
        await loadData();
    } catch (e) {
        toastStore.addErrorToast("فشل تحديث الحالة");
    }
};

const handleDelete = async (id) => {
    if (!confirm("هل أنت متأكد من حذف هذا السجل من كشكول النواقص؟")) return;
    try {
        await shortageStore.deleteShortage(id);
        toastStore.addSuccessToast("تم حذف السجل بنجاح");
        await loadData();
    } catch (e) {
        toastStore.addErrorToast("فشل حذف السجل");
    }
};

const handleConvertToPurchase = async () => {
    if (!purchaseForm.value.supplierId) {
        toastStore.addWarningToast("يرجى تحديد المورد لإنشاء أمر الشراء");
        return;
    }

    try {
        const res = await shortageStore.convertToPurchase({
            supplierId: purchaseForm.value.supplierId,
            shortageIds: selectedShortageIds.value,
            paymentStatus: purchaseForm.value.paymentStatus,
            notes: purchaseForm.value.notes
        });

        toastStore.addSuccessToast(`تم إنشاء مسودة فاتورة مشتريات (رقم #${res.purchaseInvoiceId}) بنجاح`);
        showConvertToPurchaseModal.value = false;
        selectedShortageIds.value = [];
        await loadData();

        // Redirect to Purchases view
        router.push("/purchases");
    } catch (e) {
        toastStore.addErrorToast(e.response?.data?.message || "فشل إنشاء أمر الشراء من النواقص");
    }
};

const resetForm = () => {
    form.value = {
        productId: null,
        quantityRequested: 1,
        priority: "Normal",
        customerName: "",
        customerPhone: "",
        notifyCustomerOnArrival: false,
        notes: ""
    };
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "numeric",
        day: "numeric",
    });
};

const priorityOptions = computed(() => [
    { label: locale.value === "ar" ? "كافة درجات الأولوية" : "All Priorities", value: "All" },
    { label: locale.value === "ar" ? "عاجل" : "Urgent", value: "Urgent" },
    { label: locale.value === "ar" ? "عادي" : "Normal", value: "Normal" },
    { label: locale.value === "ar" ? "منخفض" : "Low", value: "Low" }
]);
</script>

<template>
    <div class="shortages-page p-6 max-w-7xl mx-auto space-y-6">
        <!-- Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <div class="flex items-center gap-3">
                <div class="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 rounded-xl">
                    <BookOpen class="w-7 h-7" />
                </div>
                <div>
                    <h1 class="text-2xl font-bold text-slate-900 dark:text-white">{{ $t('shortages.title') }}</h1>
                    <p class="text-sm text-slate-500 dark:text-slate-400">{{ $t('shortages.subtitle') }}</p>
                </div>
            </div>

            <div class="flex flex-wrap items-center gap-3">
                <button
                    class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors cursor-pointer"
                    @click="showHelp = true"
                    :aria-label="$t('common.info')"
                    :title="$t('common.info')"
                >
                    <HelpCircle class="w-5 h-5" />
                </button>

                <button
                    v-if="selectedShortageIds.length > 0"
                    @click="showConvertToPurchaseModal = true"
                    class="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                    <ShoppingCart class="w-4 h-4" />
                    <span>{{ locale === 'ar' ? `تحويل (${selectedShortageIds.length}) لمشتريات` : `Convert (${selectedShortageIds.length}) to Purchase` }}</span>
                </button>

                <button
                    @click="showCreateModal = true"
                    class="flex items-center gap-2 px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                    <Plus class="w-5 h-5" />
                    <span>{{ $t('shortages.recordShortage') }}</span>
                </button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'دفتر النواقص وطلبات الأصناف' : 'Shortages & Missing Items Book'"
            :page-subtitle="locale === 'ar' ? 'تسجيل طلبات الأصناف غير المتوفرة، بيانات العملاء وتحويلها لأوامر شراء' : 'Track out-of-stock items, customer requests, and convert to purchase orders'"
            :page-icon="BookOpen"
            header-gradient="linear-gradient(135deg, #101828 0%, #d97706 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />

        <!-- KPI Summary Cards -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $t('shortages.totalShortages') }}</p>
                    <h3 class="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1 font-mono">{{ shortageStore.summary.totalOpen }}</h3>
                </div>
                <div class="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-xl">
                    <Clock class="w-6 h-6" />
                </div>
            </div>

            <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $t('shortages.urgentRequests') }}</p>
                    <h3 class="text-2xl font-bold text-red-600 dark:text-red-400 mt-1 font-mono">{{ shortageStore.summary.totalUrgent }}</h3>
                </div>
                <div class="p-3 bg-red-50 dark:bg-red-950/40 text-red-600 rounded-xl">
                    <AlertTriangle class="w-6 h-6" />
                </div>
            </div>

            <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $t('shortages.onOrder') }}</p>
                    <h3 class="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1 font-mono">{{ shortageStore.summary.totalOrdered }}</h3>
                </div>
                <div class="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-xl">
                    <ShoppingCart class="w-6 h-6" />
                </div>
            </div>

            <div class="p-5 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-between">
                <div>
                    <p class="text-xs font-semibold text-slate-500 dark:text-slate-400">{{ $t('shortages.fulfilledToday') }}</p>
                    <h3 class="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 font-mono">{{ shortageStore.summary.totalFulfilledToday }}</h3>
                </div>
                <div class="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-xl">
                    <CheckCircle2 class="w-6 h-6" />
                </div>
            </div>
        </div>

        <!-- Filters & Search Bar -->
        <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <!-- Status Tabs -->
            <div class="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto max-w-full">
                <button
                    @click="handleTabChange('Open')"
                    :class="activeTab === 'Open' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-bold' : 'text-slate-500'"
                    class="px-4 py-2 text-xs rounded-lg transition-all whitespace-nowrap cursor-pointer"
                >
                    {{ locale === 'ar' ? `مفتوحة (${shortageStore.summary.totalOpen})` : `Open (${shortageStore.summary.totalOpen})` }}
                </button>
                <button
                    @click="handleTabChange('Ordered')"
                    :class="activeTab === 'Ordered' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-bold' : 'text-slate-500'"
                    class="px-4 py-2 text-xs rounded-lg transition-all whitespace-nowrap cursor-pointer"
                >
                    {{ locale === 'ar' ? `قيد الطلب (${shortageStore.summary.totalOrdered})` : `Ordered (${shortageStore.summary.totalOrdered})` }}
                </button>
                <button
                    @click="handleTabChange('Fulfilled')"
                    :class="activeTab === 'Fulfilled' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-bold' : 'text-slate-500'"
                    class="px-4 py-2 text-xs rounded-lg transition-all whitespace-nowrap cursor-pointer"
                >
                    {{ $t('shortages.fulfilled') }}
                </button>
                <button
                    @click="handleTabChange('Cancelled')"
                    :class="activeTab === 'Cancelled' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-bold' : 'text-slate-500'"
                    class="px-4 py-2 text-xs rounded-lg transition-all whitespace-nowrap cursor-pointer"
                >
                    {{ $t('shortages.cancelled') }}
                </button>
                <button
                    @click="handleTabChange('All')"
                    :class="activeTab === 'All' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm font-bold' : 'text-slate-500'"
                    class="px-4 py-2 text-xs rounded-lg transition-all whitespace-nowrap cursor-pointer"
                >
                    {{ $t('shortages.allRecords') }}
                </button>
            </div>

            <div class="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <!-- Priority Selector -->
                <div class="w-44">
                    <Select
                        v-model="priorityFilter"
                        @update:modelValue="loadData"
                        :options="priorityOptions"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                        size="small"
                        :placeholder="$t('shortages.priority')"
                    />
                </div>

                <!-- Search Input -->
                <div class="relative flex-1 md:w-64">
                    <Search class="w-4 h-4 absolute end-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        v-model="searchQuery"
                        @keyup.enter="loadData"
                        type="text"
                        :placeholder="$t('shortages.searchPlaceholder')"
                        class="w-full ps-3 pe-9 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"
                    />
                </div>

                <button @click="loadData" class="p-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 rounded-xl text-slate-600 dark:text-slate-300 cursor-pointer" :title="$t('common.refresh')">
                    <RefreshCw :class="shortageStore.loading ? 'animate-spin' : ''" class="w-4 h-4" />
                </button>
            </div>
        </div>

        <!-- Table Container -->
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
            <div class="overflow-x-auto">
                <table class="w-full text-start text-xs text-slate-700 dark:text-slate-300">
                    <thead class="bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold border-b border-slate-200 dark:border-slate-700">
                        <tr>
                            <th v-if="activeTab === 'Open' || activeTab === 'All'" class="p-4 w-10 text-center">
                                <input
                                    type="checkbox"
                                    :checked="isAllSelected"
                                    @change="toggleSelectAll"
                                    class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                                />
                            </th>
                            <th class="p-4 text-start">{{ $t('shortages.item') }}</th>
                            <th class="p-4 text-start">{{ $t('shortages.requestedQuantity') }}</th>
                            <th class="p-4 text-start">{{ $t('shortages.currentStock') }}</th>
                            <th class="p-4 text-start">{{ $t('shortages.priority') }}</th>
                            <th class="p-4 text-start">{{ $t('shortages.customerInfo') }}</th>
                            <th class="p-4 text-start">{{ $t('shortages.registrationDate') }}</th>
                            <th class="p-4 text-start">{{ $t('shortages.statusOrInvoice') }}</th>
                            <th class="p-4 text-center">{{ $t('shortages.actions') }}</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60">
                        <tr v-if="filteredShortages.length === 0">
                            <td colspan="9" class="p-8 text-center text-slate-400">
                                {{ $t('shortages.noShortagesFound') }}
                            </td>
                        </tr>
                        <tr v-for="s in filteredShortages" :key="s.id" class="hover:bg-slate-50/80 dark:hover:bg-slate-700/30 transition-colors">
                            <td v-if="activeTab === 'Open' || activeTab === 'All'" class="p-4 text-center">
                                <input
                                    v-if="s.status === 'Open'"
                                    type="checkbox"
                                    :checked="selectedShortageIds.includes(s.id)"
                                    @change="toggleSelect(s.id)"
                                    class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                                />
                            </td>
                            <td class="p-4">
                                <div class="font-bold text-slate-900 dark:text-white text-sm">{{ s.productName }}</div>
                                <div class="text-[11px] text-slate-400 font-mono">{{ s.productSku || (locale === 'ar' ? 'بدون باركود' : 'No SKU') }}</div>
                                <div v-if="s.notes" class="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">{{ locale === 'ar' ? 'ملاحظة: ' : 'Note: ' }}{{ s.notes }}</div>
                            </td>
                            <td class="p-4 whitespace-nowrap font-mono">
                                <span class="text-sm font-bold text-slate-900 dark:text-white">{{ s.quantityRequested }}</span>
                                <span class="text-slate-400 ms-1">{{ locale === 'ar' ? 'وحدة' : 'unit' }}</span>
                            </td>
                            <td class="p-4 whitespace-nowrap font-mono">
                                <span :class="s.currentStockQuantity <= 0 ? 'text-red-600 font-bold' : 'text-slate-600 dark:text-slate-400'">
                                    {{ s.currentStockQuantity }} {{ locale === 'ar' ? 'وحدة' : 'unit' }}
                                </span>
                            </td>
                            <td class="p-4 whitespace-nowrap">
                                <span v-if="s.priority === 'Urgent'" class="px-2.5 py-1 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg text-[11px] font-bold">{{ $t('shortages.urgent') }}</span>
                                <span v-else-if="s.priority === 'Low'" class="px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-[11px] font-semibold">{{ $t('shortages.normal') }}</span>
                                <span v-else class="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-[11px] font-semibold">{{ $t('shortages.medium') }}</span>
                            </td>
                            <td class="p-4">
                                <div v-if="s.customerName" class="font-medium text-slate-900 dark:text-white">{{ s.customerName }}</div>
                                <div v-if="s.customerPhone" class="text-[11px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                                    <Phone class="w-3 h-3 text-slate-400" />
                                    <span>{{ s.customerPhone }}</span>
                                    <span v-if="s.notifyCustomerOnArrival" class="text-emerald-600 text-[10px] ms-1">({{ locale === 'ar' ? 'إبلاغ عند التوفر' : 'Notify on arrival' }})</span>
                                </div>
                                <div v-if="!s.customerName && !s.customerPhone" class="text-slate-400 text-xs">-</div>
                            </td>
                            <td class="p-4 whitespace-nowrap">
                                <div class="text-slate-900 dark:text-white font-mono">{{ formatDate(s.requestedAtUtc) }}</div>
                                <div class="text-[10px] text-slate-400">{{ $t('shortages.by') }} {{ s.recordedByUserName }}</div>
                            </td>
                            <td class="p-4 whitespace-nowrap">
                                <div v-if="s.status === 'Open'" class="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-lg text-xs font-semibold">
                                    <Clock class="w-3 h-3" />
                                    <span>{{ $t('shortages.openPending') }}</span>
                                </div>
                                <div v-else-if="s.status === 'Ordered'" class="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-xs font-semibold">
                                    <ShoppingCart class="w-3 h-3" />
                                    <span>{{ locale === 'ar' ? `قيد الطلب (فاتورة #${s.purchaseInvoiceId})` : `On Order (Invoice #${s.purchaseInvoiceId})` }}</span>
                                </div>
                                <div v-else-if="s.status === 'Fulfilled'" class="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-semibold">
                                    <CheckCircle2 class="w-3 h-3" />
                                    <span>{{ locale === 'ar' ? `تم التوفير (${s.fulfilledAtUtc ? formatDate(s.fulfilledAtUtc) : ''})` : `Fulfilled (${s.fulfilledAtUtc ? formatDate(s.fulfilledAtUtc) : ''})` }}</span>
                                </div>
                                <div v-else class="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-500 rounded-lg text-xs">
                                    <span>{{ $t('shortages.cancelled') }}</span>
                                </div>
                            </td>
                            <td class="p-4 text-center whitespace-nowrap">
                                <div class="flex items-center justify-center gap-1">
                                    <button
                                        v-if="s.status === 'Open'"
                                        @click="handleUpdateStatus(s, 'Fulfilled')"
                                        class="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg cursor-pointer"
                                        :title="locale === 'ar' ? 'تعليم كـ تم التوفير يدوياً' : 'Mark as Fulfilled'"
                                    >
                                        <Check class="w-4 h-4" />
                                    </button>
                                    <button
                                        v-if="s.status === 'Open'"
                                        @click="handleUpdateStatus(s, 'Cancelled')"
                                        class="p-1.5 hover:bg-slate-100 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
                                        :title="locale === 'ar' ? 'إلغاء الطلب' : 'Cancel Request'"
                                    >
                                        <X class="w-4 h-4" />
                                    </button>
                                    <button
                                        @click="handleDelete(s.id)"
                                        class="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                                        :title="$t('common.delete')"
                                    >
                                        title="إلغاء الطلب"
                                    >
                                        <X class="w-4 h-4" />
                                    </button>
                                    <button
                                        @click="handleDelete(s.id)"
                                        class="p-1.5 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-lg"
                                        title="حذف"
                                    >
                                        <Trash2 class="w-4 h-4" />
                                    </button>
                                </div>
                            </td>
                        </tr>
                        <tr v-if="filteredShortages.length === 0">
                            <td colspan="9" class="p-12 text-center text-slate-400">
                                لا توجد سجلات نواقص مطابقة للفلاتر الحالية
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════════ -->
        <!-- MODALS -->
        <!-- ═══════════════════════════════════════════════════════ -->

        <!-- 1. Create Shortage Modal -->
        <div v-if="showCreateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl border border-slate-200 dark:border-slate-700">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div class="flex items-center gap-2.5">
                        <div class="p-2 bg-amber-50 text-amber-600 rounded-xl">
                            <BookOpen class="w-5 h-5" />
                        </div>
                        <h3 class="text-base font-bold text-slate-900 dark:text-white">تسجيل صنف في كشكول النواقص</h3>
                    </div>
                    <button @click="showCreateModal = false" class="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-4">
                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">الصنف المطلوب *</label>
                        <Select
                            v-model="form.productId"
                            :options="productStore.products"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            placeholder="اختر الصنف بالاسم أو الباركود..."
                        />
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">الكمية المطلوبة *</label>
                            <input v-model.number="form.quantityRequested" type="number" min="1" class="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm outline-none" />
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">درجة الأولوية</label>
                            <Select
                                v-model="form.priority"
                                :options="[
                                    { label: 'عادي (Normal)', value: 'Normal' },
                                    { label: 'عاجل جداً (Urgent)', value: 'Urgent' },
                                    { label: 'منخفض (Low)', value: 'Low' }
                                ]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                placeholder="درجة الأولوية"
                            />
                        </div>
                    </div>

                    <div class="border-t border-slate-100 dark:border-slate-700 pt-3 space-y-3">
                        <h4 class="text-xs font-bold text-slate-700 dark:text-slate-300">بيانات العميل (اختياري)</h4>
                        <div class="grid grid-cols-2 gap-3">
                            <input v-model="form.customerName" type="text" placeholder="اسم العميل" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                            <input v-model="form.customerPhone" type="text" placeholder="رقم الهاتف" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                        </div>
                        <label class="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                            <input v-model="form.notifyCustomerOnArrival" type="checkbox" class="w-4 h-4 rounded text-amber-600 focus:ring-amber-500" />
                            <span>إبلاغ العميل هاتفياً بمجرد استلام وتوفر الصنف</span>
                        </label>
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">ملاحظات</label>
                        <textarea v-model="form.notes" rows="2" placeholder="ملاحظات حول سبب الطلب أو المواصفات المطلوبة..." class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"></textarea>
                    </div>
                </div>

                <div class="flex justify-end gap-2 border-t border-slate-100 dark:border-slate-700 pt-4">
                    <button @click="showCreateModal = false" class="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">إلغاء</button>
                    <button @click="handleCreateShortage" class="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-sm">حفظ في الكشكول</button>
                </div>
            </div>
        </div>

        <!-- 2. Convert to Purchase Modal -->
        <div v-if="showConvertToPurchaseModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl border border-slate-200 dark:border-slate-700">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div class="flex items-center gap-2.5">
                        <div class="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                            <ShoppingCart class="w-5 h-5" />
                        </div>
                        <h3 class="text-base font-bold text-slate-900 dark:text-white">تحويل النواقص لأمر شراء</h3>
                    </div>
                    <button @click="showConvertToPurchaseModal = false" class="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-4">
                    <p class="text-xs text-slate-600 dark:text-slate-300">
                        سيتم تجميع <span class="font-bold text-emerald-600">{{ selectedShortageIds.length }}</span> صنف/طلب وإنشاء مسودة فاتورة مشتريات جديدة وربطها تلقائياً بالنواقص.
                    </p>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">المورد المطلوب الشراء منه *</label>
                        <Select
                            v-model="purchaseForm.supplierId"
                            :options="supplierStore.suppliers"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            placeholder="اختر المورد بالاسم أو الهاتف..."
                        />
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">ملاحظات أمر الشراء</label>
                        <textarea v-model="purchaseForm.notes" rows="2" placeholder="ملاحظات اختيارية على فاتورة الشراء..." class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none"></textarea>
                    </div>
                </div>

                <div class="flex justify-end gap-2 border-t border-slate-100 dark:border-slate-700 pt-4">
                    <button @click="showConvertToPurchaseModal = false" class="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl">إلغاء</button>
                    <button @click="handleConvertToPurchase" class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm">تأكيد وإنشاء الفاتورة</button>
                </div>
            </div>
        </div>
    </div>
</template>
