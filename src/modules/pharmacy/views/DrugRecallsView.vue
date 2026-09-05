<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    AlertOctagon, Plus, Search, Users, Phone, CheckCircle2,
    Clock, XCircle, RotateCcw, AlertTriangle, ShieldX, X,
    Building2, MessageSquare, Send, Calendar, Hash, FileText,
    HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { t, locale } = useI18n();
const pharmacyStore = usePharmacyStore();
const productStore = useProductStore();
const toastStore = useToastStore();

const searchQuery = ref("");
const statusFilter = ref("all");
const productsList = ref([]);

const showCreateModal = ref(false);
const showAffectedModal = ref(false);
const showNotifyModal = ref(false);
const selectedRecall = ref(null);
const selectedCustomer = ref(null);

const createForm = ref({
    productId: null,
    batchCode: "",
    recallDate: new Date().toISOString().slice(0, 10),
    reason: "",
    authority: "EDA",
    actionTaken: "",
    quarantinedQuantity: 0,
    notes: ""
});

const notifyForm = ref({
    customerId: null,
    orderId: null,
    contactChannel: "Phone",
    customerResponse: "AdvisedNotToUse",
    notes: ""
});

// ── Help Drawer State ──
const showHelp = ref(false);
const recallHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'إدارة وسحب الأدوية والتشغيلات' : 'Drug Recalls & Quarantine Management',
            icon: AlertOctagon,
            color: 'rgba(239, 68, 68, 0.12)',
            iconColor: '#ef4444',
            steps: [
                {
                    title: isAr ? 'تسجيل قرار السحب والحظر الفوري' : 'Register Recall & Instant Quarantine',
                    desc: isAr ? 'تسجيل منشور هيئة الدواء مع رقم التشغيلة لحظر بيع الصنف فوراً في نقطة البيع وعزل الكميات بالمخزن.' : 'Logs official regulatory notice with batch number to immediately ban POS sales and quarantine stock.'
                },
                {
                    title: isAr ? 'تتبع العملاء المتأثرين والتواصل' : 'Trace & Notify Affected Patients',
                    desc: isAr ? 'حصر كافة المرضى الذين اشتروا من هذه التشغيلة سابقاً وتوثيق توجيههم وإخطارهم هاتفياً أو عبر واتساب.' : 'Identifies all patients who previously purchased the batch and logs safety advisories via phone/WhatsApp.'
                },
                {
                    title: isAr ? 'إنهاء واسترجاع أو إعدام الكميات' : 'Recall Resolution & Destruction Audit',
                    desc: isAr ? 'بعد إعدام الكميات أو استرجاعها للشركة المصنعة، يتم إغلاق الإجراء وتوثيقه في سجل التدقيق.' : 'After stock return to manufacturer or destruction, close and archive the regulatory action.'
                }
            ]
        }
    ];
});

const recallHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'بمجرد تسجيل قرار السحب، يتم حظر إضافة التشغيلة المسحوبة لسلة البيع في شاشة POS تلقائياً.',
        'يمكنك تصدير قائمة العملاء المتأثرين للتواصل السريع معهم والتأكد من سلامتهم.'
    ] : [
        'Once a recall is issued, POS cashiers are strictly blocked from scanning or selling the quarantined batch.',
        'Patient contact history is securely logged for health inspection and compliance audits.'
    ];
});

onMounted(async () => {
    loadRecalls();
    try {
        await productStore.fetchProducts();
        productsList.value = productStore.products || [];
    } catch (e) {
        console.error("Error loading products", e);
    }
});

const loadRecalls = () => {
    pharmacyStore.fetchDrugRecalls();
};

const filteredRecalls = computed(() => {
    let list = pharmacyStore.drugRecalls;
    if (statusFilter.value !== "all") {
        list = list.filter(r => r.status.toLowerCase() === statusFilter.value.toLowerCase());
    }
    if (searchQuery.value.trim()) {
        const q = searchQuery.value.trim().toLowerCase();
        list = list.filter(r =>
            (r.recallNumber && r.recallNumber.toLowerCase().includes(q)) ||
            (r.productName && r.productName.toLowerCase().includes(q)) ||
            (r.batchCode && r.batchCode.toLowerCase().includes(q)) ||
            (r.reason && r.reason.toLowerCase().includes(q))
        );
    }
    return list;
});

const stats = computed(() => {
    const list = pharmacyStore.drugRecalls;
    return {
        total: list.length,
        active: list.filter(r => r.status === "Active" || r.status === "Quarantined").length,
        quarantinedUnits: list.reduce((sum, r) => sum + (r.quarantinedQuantity || 0), 0),
        closed: list.filter(r => r.status === "Closed").length
    };
});

const handleCreate = async () => {
    if (!createForm.value.productId) {
        toastStore.addWarningToast(locale.value === 'ar' ? "يرجى اختيار الدواء المراد سحبه" : "Please select the medication to recall");
        return;
    }
    if (!createForm.value.reason.trim()) {
        toastStore.addWarningToast(locale.value === 'ar' ? "يرجى توضيح سبب قرار السحب" : "Please specify the recall reason");
        return;
    }

    try {
        await pharmacyStore.createDrugRecall(createForm.value);
        toastStore.addSuccessToast(locale.value === 'ar' ? "تم تسجيل قرار السحب وعزل التشغيلة وتوليد تنبيه عاجل" : "Recall registered, batch quarantined, and urgent alert generated");
        showCreateModal.value = false;
        resetCreateForm();
    } catch (e) {
        toastStore.addErrorToast(locale.value === 'ar' ? "فشل تسجيل قرار السحب" : "Failed to register recall");
    }
};

const openAffectedModal = async (recall) => {
    selectedRecall.value = recall;
    showAffectedModal.value = true;
    await pharmacyStore.fetchAffectedCustomers(recall.id);
};

const openNotifyModal = (customer) => {
    selectedCustomer.value = customer;
    notifyForm.value = {
        customerId: customer.customerId,
        orderId: customer.orderId,
        contactChannel: "Phone",
        customerResponse: "AdvisedNotToUse",
        notes: ""
    };
    showNotifyModal.value = true;
};

const handleNotifyCustomer = async () => {
    try {
        await pharmacyStore.notifyRecallCustomer(selectedRecall.value.id, notifyForm.value);
        toastStore.addSuccessToast(locale.value === 'ar' ? "تم توثيق إخطار العميل بنجاح" : "Patient recall advisory logged successfully");
        showNotifyModal.value = false;
    } catch (e) {
        toastStore.addErrorToast(locale.value === 'ar' ? "فشل تسجيل إخطار العميل" : "Failed to log patient advisory");
    }
};

const handleCloseRecall = async (recall) => {
    const msg = locale.value === 'ar' 
        ? "هل أنت متأكد من إغلاق قرار السحب بعد استكمال كافة الإجراءات؟" 
        : "Are you sure you want to close and resolve this recall action?";
    if (!confirm(msg)) return;
    try {
        await pharmacyStore.updateDrugRecall(recall.id, {
            status: "Closed",
            actionTaken: locale.value === 'ar' ? "تم استرجاع وإعدام كافة الكميات والتواصل مع العملاء" : "All quantities quarantined/returned and affected patients contacted",
            isClosed: true
        });
        toastStore.addSuccessToast(locale.value === 'ar' ? "تم إغلاق قرار السحب بنجاح" : "Recall action closed successfully");
    } catch (e) {
        toastStore.addErrorToast(locale.value === 'ar' ? "فشل إغلاق قرار السحب" : "Failed to close recall action");
    }
};

const resetCreateForm = () => {
    createForm.value = {
        productId: null,
        batchCode: "",
        recallDate: new Date().toISOString().slice(0, 10),
        reason: "",
        authority: "EDA",
        actionTaken: "",
        quarantinedQuantity: 0,
        notes: ""
    };
};
</script>

<template>
    <div class="recalls-page p-6 max-w-7xl mx-auto space-y-6">
        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'سحب الأدوية والتشغيلات وحظر الصرف' : 'Drug Recalls & Safety Quarantines'"
            :page-subtitle="locale === 'ar' ? 'سجل القرارات الرقابية، عزل الكميات، وتتبع المرضى المتأثرين' : 'Regulatory recall notices, inventory quarantine, and patient safety tracking'"
            :page-icon="AlertOctagon"
            header-gradient="linear-gradient(135deg, #101828 0%, #dc2626 100%)"
            :sections="recallHelpSections"
            :tips="recallHelpTips"
        />

        <!-- Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <div class="flex items-center gap-3">
                <div class="p-3 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 rounded-xl">
                    <AlertOctagon class="w-7 h-7" />
                </div>
                <div>
                    <h1 class="text-2xl font-bold text-slate-900 dark:text-white">{{ $t('pharmacy.recalls.title') }}</h1>
                    <p class="text-sm text-slate-500 dark:text-slate-400">{{ $t('pharmacy.recalls.subtitle') }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button
                    type="button"
                    @click="showHelp = true"
                    class="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
                    :title="$t('common.info')"
                >
                    <HelpCircle class="w-5 h-5" />
                </button>
                <button
                    @click="showCreateModal = true"
                    class="flex items-center justify-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                    <Plus class="w-5 h-5" />
                    <span>{{ $t('pharmacy.recalls.newRecall') }}</span>
                </button>
            </div>
        </div>

        <!-- Stats Grid -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
                <div class="text-xs text-slate-500 font-semibold">{{ $t('common.total') }}</div>
                <div class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ stats.total }}</div>
            </div>
            <div class="bg-red-50/50 dark:bg-red-950/20 p-4 rounded-xl border border-red-200 dark:border-red-900/40 shadow-xs">
                <div class="text-xs text-red-700 dark:text-red-400 font-semibold">{{ $t('pharmacy.recalls.activeRecalls') }}</div>
                <div class="text-2xl font-bold text-red-800 dark:text-red-300 mt-1">{{ stats.active }}</div>
            </div>
            <div class="bg-amber-50/50 dark:bg-amber-950/20 p-4 rounded-xl border border-amber-200 dark:border-amber-900/40 shadow-xs">
                <div class="text-xs text-amber-700 dark:text-amber-400 font-semibold">{{ $t('pharmacy.recalls.quarantinedStock') }}</div>
                <div class="text-2xl font-bold text-amber-800 dark:text-amber-300 mt-1">{{ stats.quarantinedUnits }} {{ locale === 'ar' ? 'وحدة' : 'units' }}</div>
            </div>
            <div class="bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/40 shadow-xs">
                <div class="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">{{ locale === 'ar' ? 'قرارات مكتملة ومغلقة' : 'Closed & Resolved' }}</div>
                <div class="text-2xl font-bold text-emerald-800 dark:text-emerald-300 mt-1">{{ stats.closed }}</div>
            </div>
        </div>

        <!-- Search & Filters -->
        <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
            <div class="relative w-full md:w-96">
                <Search class="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                    v-model="searchQuery"
                    type="text"
                    :placeholder="$t('pharmacy.recalls.searchPlaceholder')"
                    class="w-full ps-9 pe-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500"
                />
            </div>
            <div class="flex items-center gap-1.5">
                <button
                    v-for="s in [
                        { key: 'all', label: $t('common.all') },
                        { key: 'Active', label: locale === 'ar' ? 'نشطة / معزولة' : 'Active / Quarantined' },
                        { key: 'Closed', label: locale === 'ar' ? 'مغلقة ومسترجعة' : 'Closed / Resolved' }
                    ]"
                    :key="s.key"
                    @click="statusFilter = s.key"
                    :class="[
                        'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer',
                        statusFilter === s.key
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    ]"
                >
                    {{ s.label }}
                </button>
            </div>
        </div>

        <!-- Recalls Grid / Cards -->
        <div v-if="pharmacyStore.loading" class="p-12 text-center text-slate-500 bg-white dark:bg-slate-800 rounded-2xl font-bold text-xs">
            {{ $t('common.loading') }}
        </div>
        <div v-else-if="!filteredRecalls.length" class="p-12 text-center text-slate-400 space-y-3 bg-white dark:bg-slate-800 rounded-2xl">
            <AlertOctagon class="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
            <p class="font-bold text-xs">{{ $t('common.noResults') }}</p>
        </div>
        <div v-else class="space-y-4">
            <div
                v-for="r in filteredRecalls"
                :key="r.id"
                class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-4"
            >
                <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div class="flex items-center gap-3">
                        <div
                            :class="[
                                'w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm',
                                r.status === 'Closed' ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-600'
                            ]"
                        >
                            <ShieldX class="w-5 h-5" />
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h3 class="font-bold text-slate-900 dark:text-white text-base">{{ r.productName }}</h3>
                                <span class="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-mono text-xs rounded">
                                    {{ r.recallNumber }}
                                </span>
                            </div>
                            <div class="text-xs text-slate-400 flex flex-wrap items-center gap-3 mt-0.5">
                                <span>{{ locale === 'ar' ? 'التشغيلة:' : 'Batch:' }} <strong class="text-slate-700 dark:text-slate-200">{{ r.batchCode || (locale === 'ar' ? 'كافة التشغيلات' : 'All Batches') }}</strong></span>
                                <span>{{ locale === 'ar' ? 'الجهة:' : 'Authority:' }} {{ r.authority || (locale === 'ar' ? 'هيئة الدواء المصرية (EDA)' : 'EDA') }}</span>
                                <span>{{ locale === 'ar' ? 'التاريخ:' : 'Date:' }} {{ r.recallDate }}</span>
                            </div>
                        </div>
                    </div>

                    <div class="flex items-center gap-2">
                        <span
                            :class="[
                                'px-3 py-1 rounded-full text-xs font-bold border',
                                r.status === 'Closed'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-red-50 text-red-700 border-red-200 animate-pulse'
                            ]"
                        >
                            {{ r.status === 'Closed' ? (locale === 'ar' ? 'تم الإغلاق والإنهاء' : 'Closed & Resolved') : (locale === 'ar' ? '⚠️ محظور ومسحوب من البيع' : '⚠️ Banned & Recalled from Sale') }}
                        </span>
                    </div>
                </div>

                <!-- Reason & Info -->
                <div class="p-3.5 bg-red-50/50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 rounded-xl text-xs space-y-1">
                    <div><strong class="text-red-700 dark:text-red-300">{{ locale === 'ar' ? 'سبب السحب:' : 'Recall Reason:' }}</strong> <span class="text-slate-700 dark:text-slate-300 ms-1">{{ r.reason }}</span></div>
                    <div v-if="r.actionTaken"><strong class="text-slate-600 dark:text-slate-400">{{ locale === 'ar' ? 'الإجراء المتخذ:' : 'Action Taken:' }}</strong> <span class="text-slate-600 dark:text-slate-400 ms-1">{{ r.actionTaken }}</span></div>
                </div>

                <!-- Footer Stats & Actions -->
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-xs">
                    <div class="flex items-center gap-4 text-slate-500">
                        <span>{{ locale === 'ar' ? 'الكمية المعزولة:' : 'Quarantined Qty:' }} <strong class="text-slate-800 dark:text-slate-200 font-mono">{{ r.quarantinedQuantity }} {{ locale === 'ar' ? 'وحدة' : 'units' }}</strong></span>
                        <span>{{ locale === 'ar' ? 'فواتير البيع/المرضى المتأثرين:' : 'Affected Sales / Invoices:' }} <strong class="text-slate-800 dark:text-slate-200 font-mono">{{ r.affectedOrdersCount }} {{ locale === 'ar' ? 'فاتورة' : 'invoices' }}</strong></span>
                    </div>

                    <div class="flex items-center gap-2">
                        <button
                            @click="openAffectedModal(r)"
                            class="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                            <Users class="w-3.5 h-3.5" />
                            <span>{{ locale === 'ar' ? `تتبع العملاء المتأثرين (${r.affectedOrdersCount})` : `Track Affected Patients (${r.affectedOrdersCount})` }}</span>
                        </button>
                        <button
                            v-if="r.status !== 'Closed'"
                            @click="handleCloseRecall(r)"
                            class="px-3.5 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg font-medium text-xs border border-emerald-200 cursor-pointer"
                        >
                            {{ locale === 'ar' ? 'إغلاق الإجراء' : 'Close Action' }}
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- ════════════════ MODALS ════════════════ -->

        <!-- Affected Customers Modal -->
        <div v-if="showAffectedModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" @click.self="showAffectedModal = false">
            <div class="bg-surface-0 dark:bg-surface-900 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-surface-200 dark:border-surface-750 overflow-hidden">
                <div class="p-5 border-b border-surface-100 dark:border-surface-800 flex items-center justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-lg shadow-rose-500/20">
                            <Users :size="22" />
                        </div>
                        <div>
                            <h3 class="font-extrabold text-base text-surface-900 dark:text-surface-50">{{ locale === 'ar' ? 'تتبع العملاء المشترين للتشغيلة المسحوبة' : 'Trace Patients Who Purchased Recalled Batch' }}</h3>
                            <p class="text-xs text-surface-500 font-medium">{{ selectedRecall?.productName }} - {{ locale === 'ar' ? 'تشغيلة' : 'Batch' }} [{{ selectedRecall?.batchCode || (locale === 'ar' ? 'الكل' : 'All') }}]</p>
                        </div>
                    </div>
                    <button @click="showAffectedModal = false" class="p-2 text-surface-400 hover:text-surface-600 rounded-xl hover:bg-surface-100 dark:hover:bg-surface-800 cursor-pointer">
                        <X :size="20" />
                    </button>
                </div>

                <div class="p-6 overflow-y-auto flex-1">
                    <div v-if="pharmacyStore.loading" class="p-8 text-center text-surface-500 text-sm font-bold">
                        {{ locale === 'ar' ? 'جاري فحص الفواتير والعملاء المتأثرين...' : 'Scanning sales invoices and patient records...' }}
                    </div>
                    <div v-else-if="!pharmacyStore.affectedCustomers.length" class="p-8 text-center text-surface-400 space-y-2 text-sm">
                        <CheckCircle2 :size="40" class="mx-auto text-emerald-500" />
                        <p class="font-bold">{{ locale === 'ar' ? 'لم يتم بيع أي عبوات من هذه التشغيلة للعملاء المسجلين حتى الآن.' : 'No recalled units were sold to registered customers so far.' }}</p>
                    </div>
                    <div v-else class="overflow-x-auto rounded-2xl border border-surface-200 dark:border-surface-750">
                        <table class="w-full text-start text-xs">
                            <thead class="bg-surface-50 dark:bg-surface-850 text-surface-600 dark:text-surface-400 border-b border-surface-200 dark:border-surface-750">
                                <tr>
                                    <th class="p-3.5 font-extrabold text-start">{{ locale === 'ar' ? 'اسم العميل' : 'Customer Name' }}</th>
                                    <th class="p-3.5 font-extrabold text-start">{{ locale === 'ar' ? 'رقم الهاتف' : 'Phone Number' }}</th>
                                    <th class="p-3.5 font-extrabold text-start">{{ locale === 'ar' ? 'الفاتورة والتاريخ' : 'Invoice & Date' }}</th>
                                    <th class="p-3.5 font-extrabold text-start">{{ locale === 'ar' ? 'الكمية' : 'Quantity' }}</th>
                                    <th class="p-3.5 font-extrabold text-start">{{ locale === 'ar' ? 'حالة الإخطار' : 'Notification Status' }}</th>
                                    <th class="p-3.5 font-extrabold text-center">{{ locale === 'ar' ? 'الإجراء' : 'Action' }}</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-surface-100 dark:divide-surface-800">
                                <tr v-for="(c, idx) in pharmacyStore.affectedCustomers" :key="idx" class="hover:bg-surface-50/60 dark:hover:bg-surface-800/40">
                                    <td class="p-3.5 font-bold text-surface-900 dark:text-surface-100">{{ c.customerName }}</td>
                                    <td class="p-3.5 font-mono text-surface-600 dark:text-surface-300">{{ c.phone || '—' }}</td>
                                    <td class="p-3.5">
                                        <div class="font-mono font-bold text-emerald-600">{{ c.invoiceNumber }}</div>
                                        <div class="text-[10px] text-surface-400 font-mono">{{ new Date(c.orderDate).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US') }}</div>
                                    </td>
                                    <td class="p-3.5 font-mono font-black text-rose-600">{{ c.quantityPurchased }} {{ locale === 'ar' ? 'وحدة' : 'units' }}</td>
                                    <td class="p-3.5">
                                        <span
                                            v-if="c.isNotified"
                                            class="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 rounded-lg font-bold text-[11px] flex items-center gap-1 w-fit"
                                        >
                                            <CheckCircle2 :size="12" /> {{ locale === 'ar' ? 'تم الإخطار' : 'Notified' }} ({{ c.contactChannel }})
                                        </span>
                                        <span
                                            v-else
                                            class="px-2.5 py-1 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 rounded-lg font-bold text-[11px] flex items-center gap-1 w-fit"
                                        >
                                            <Clock :size="12" /> {{ locale === 'ar' ? 'بانتظار التواصل' : 'Pending Notification' }}
                                        </span>
                                    </td>
                                    <td class="p-3.5 text-center">
                                        <button
                                            @click="openNotifyModal(c)"
                                            class="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer"
                                        >
                                            {{ c.isNotified ? (locale === 'ar' ? 'تحديث الإخطار' : 'Update Notice') : (locale === 'ar' ? 'تسجيل إخطار' : 'Record Notice') }}
                                        </button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <div class="p-4 border-t border-surface-100 dark:border-surface-800 flex justify-end gap-2 bg-surface-50/50 dark:bg-surface-900">
                    <button @click="showAffectedModal = false" class="px-6 py-2.5 bg-surface-900 dark:bg-surface-100 text-surface-0 dark:text-surface-900 text-xs font-extrabold rounded-xl shadow-md cursor-pointer">{{ locale === 'ar' ? 'إغلاق' : 'Close' }}</button>
                </div>
            </div>
        </div>

        <!-- Notify Customer Modal -->
        <div v-if="showNotifyModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" @click.self="showNotifyModal = false">
            <div class="bg-surface-0 dark:bg-surface-900 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl border border-surface-200 dark:border-surface-750">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <Phone :size="20" />
                    </div>
                    <div>
                        <h3 class="font-extrabold text-base text-surface-900 dark:text-surface-50">{{ locale === 'ar' ? 'توثيق إخطار العميل بسحب الدواء' : 'Log Patient Recall Advisory' }}</h3>
                        <p class="text-xs text-surface-500">{{ locale === 'ar' ? 'حفظ استجابة وتوجيه العميل' : 'Record patient response & safety guidance' }}</p>
                    </div>
                </div>

                <div class="p-3.5 bg-surface-50 dark:bg-surface-850 rounded-2xl border border-surface-200 dark:border-surface-750 text-xs space-y-1">
                    <div class="flex justify-between"><span class="text-surface-500">{{ locale === 'ar' ? 'العميل:' : 'Patient:' }}</span> <strong class="text-surface-900 dark:text-surface-100">{{ selectedCustomer?.customerName }}</strong></div>
                    <div class="flex justify-between"><span class="text-surface-500">{{ locale === 'ar' ? 'الهاتف:' : 'Phone:' }}</span> <span class="font-mono text-surface-700 dark:text-surface-300" dir="ltr">{{ selectedCustomer?.phone || '-' }}</span></div>
                    <div class="flex justify-between"><span class="text-surface-500">{{ locale === 'ar' ? 'الفاتورة:' : 'Invoice:' }}</span> <span class="font-mono font-bold text-emerald-600">{{ selectedCustomer?.invoiceNumber }}</span></div>
                </div>

                <div class="space-y-3">
                    <div>
                        <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'وسيلة التواصل *' : 'Contact Channel *' }}</label>
                        <select
                            v-model="notifyForm.contactChannel"
                            class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                        >
                            <option value="Phone">{{ locale === 'ar' ? 'اتصال هاتفي (Phone)' : 'Phone Call' }}</option>
                            <option value="SMS">{{ locale === 'ar' ? 'رسالة نصية (SMS)' : 'SMS Text' }}</option>
                            <option value="WhatsApp">{{ locale === 'ar' ? 'واتساب (WhatsApp)' : 'WhatsApp' }}</option>
                            <option value="InPerson">{{ locale === 'ar' ? 'حضور شخصي للصيدلية' : 'In-Person Consultation' }}</option>
                        </select>
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'استجابة وتوجيه العميل *' : 'Patient Response & Guidance *' }}</label>
                        <select
                            v-model="notifyForm.customerResponse"
                            class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                        >
                            <option value="AdvisedNotToUse">{{ locale === 'ar' ? 'تم إبلاغه بالتوقف الفوري عن الاستخدام' : 'Advised to stop use immediately' }}</option>
                            <option value="ReturnedToPharmacy">{{ locale === 'ar' ? 'قام بإرجاع العبوة للصيدلية واسترداد القيمة' : 'Returned pack to pharmacy for refund' }}</option>
                            <option value="AlreadyFinished">{{ locale === 'ar' ? 'أفاد بانتهاء الجرعة الموصوفة' : 'Medication course already finished' }}</option>
                            <option value="NoAnswer">{{ locale === 'ar' ? 'لم يرد على الاتصال (محاولة لاحقة)' : 'No answer (retry later)' }}</option>
                        </select>
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'ملاحظات إضافية' : 'Additional Notes' }}</label>
                        <textarea
                            v-model="notifyForm.notes"
                            rows="2"
                            :placeholder="locale === 'ar' ? 'أي تفاصيل أخرى...' : 'Any additional details...'"
                            class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                        ></textarea>
                    </div>
                </div>

                <div class="flex justify-end gap-2 pt-2 border-t border-surface-100 dark:border-surface-800">
                    <button @click="showNotifyModal = false" class="px-4 py-2 text-surface-600 text-xs font-bold cursor-pointer">{{ $t('common.cancel') }}</button>
                    <button @click="handleNotifyCustomer" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-extrabold rounded-xl text-xs shadow-md shadow-blue-600/20 cursor-pointer">
                        {{ locale === 'ar' ? 'حفظ الإخطار' : 'Save Advisory Record' }}
                    </button>
                </div>
            </div>
        </div>

        <!-- Create Recall Modal -->
        <div v-if="showCreateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" @click.self="showCreateModal = false">
            <div class="bg-surface-0 dark:bg-surface-900 rounded-3xl w-full max-w-2xl flex flex-col shadow-2xl border border-surface-200 dark:border-surface-750 overflow-hidden">
                <div class="p-5 border-b border-surface-100 dark:border-surface-800 flex items-center justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-11 h-11 rounded-2xl bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shadow-lg shadow-red-500/20">
                            <AlertOctagon :size="22" />
                        </div>
                        <div>
                            <h3 class="font-extrabold text-base text-surface-900 dark:text-surface-50">{{ locale === 'ar' ? 'تسجيل قرار سحب دواء أو تشغيلة' : 'Register Drug / Batch Recall' }}</h3>
                            <p class="text-xs text-surface-500">{{ locale === 'ar' ? 'حظر الدواء وعزل الكميات بالمخزن لحماية المرضى' : 'Quarantine stock and block dispensing to safeguard patients' }}</p>
                        </div>
                    </div>
                    <button @click="showCreateModal = false" class="p-2 text-surface-400 hover:text-surface-600 rounded-xl hover:bg-surface-100 dark:hover:bg-surface-800 cursor-pointer">
                        <X :size="20" />
                    </button>
                </div>

                <div class="p-6 space-y-4">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div class="md:col-span-2">
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'الدواء المطلوب سحبه *' : 'Recalled Medication *' }}</label>
                            <select
                                v-model="createForm.productId"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                            >
                                <option :value="null">{{ locale === 'ar' ? 'اختر الصنف من قائمة الأدوية...' : 'Select medication from list...' }}</option>
                                <option v-for="prod in productsList" :key="prod.id" :value="prod.id">
                                    {{ prod.name }} ({{ prod.sku }})
                                </option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'رقم التشغيلة المسحوبة (Batch Code)' : 'Recalled Batch Code' }}</label>
                            <input
                                v-model="createForm.batchCode"
                                type="text"
                                :placeholder="locale === 'ar' ? 'اتركه فارغاً لسحب كافة التشغيلات' : 'Leave empty to recall all batches'"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs font-mono outline-none"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'تاريخ صدور القرار *' : 'Recall Decision Date *' }}</label>
                            <input
                                v-model="createForm.recallDate"
                                type="date"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'الجهة المصدرة للقرار' : 'Issuing Regulatory Authority' }}</label>
                            <input
                                v-model="createForm.authority"
                                type="text"
                                :placeholder="locale === 'ar' ? 'هيئة الدواء المصرية (EDA)' : 'Egyptian Drug Authority (EDA)'"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'الكمية المعزولة بالمخزن' : 'Quarantined Stock Quantity' }}</label>
                            <input
                                v-model.number="createForm.quarantinedQuantity"
                                type="number"
                                min="0"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs font-mono outline-none"
                            />
                        </div>
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'سبب قرار السحب *' : 'Reason for Recall *' }}</label>
                        <input
                            v-model="createForm.reason"
                            type="text"
                            :placeholder="locale === 'ar' ? 'مثال: عدم مطابقة للمواصفات القياسية / خلل في التغليف' : 'e.g. Quality non-compliance, packaging defect...'"
                            class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                        />
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ locale === 'ar' ? 'الإجراء المتخذ والتوجيهات' : 'Action Taken & Directives' }}</label>
                        <input
                            v-model="createForm.actionTaken"
                            type="text"
                            :placeholder="locale === 'ar' ? 'مثال: حظر الصرف وعزل الكميات بالمخزن لحين الاسترجاع' : 'e.g. Quarantine stock and withhold POS sales...'"
                            class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                        />
                    </div>
                </div>

                <div class="p-4 border-t border-surface-100 dark:border-surface-800 flex justify-end gap-2 bg-surface-50/50 dark:bg-surface-900">
                    <button @click="showCreateModal = false" class="px-4 py-2 text-surface-600 text-xs font-bold hover:bg-surface-100 rounded-xl cursor-pointer">{{ $t('common.cancel') }}</button>
                    <button @click="handleCreate" class="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl text-xs shadow-md shadow-red-600/20 cursor-pointer">
                        {{ locale === 'ar' ? 'تأكيد وإصدار التنبيه' : 'Confirm & Issue Alert' }}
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
</style>

