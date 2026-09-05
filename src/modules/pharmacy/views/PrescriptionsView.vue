<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { useToastStore } from "@/stores/base/toastStore";
import { apiGet } from "@/utilities/fetchApi";
import {
    FileText, Plus, Search, CheckCircle2, Clock, XCircle,
    RotateCcw, Eye, Pill, User, Stethoscope, Building, Calendar,
    Hash, AlertCircle, Printer, X, ShieldAlert, Check, HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { t, locale } = useI18n();
const pharmacyStore = usePharmacyStore();
const productStore = useProductStore();
const toastStore = useToastStore();

const searchQuery = ref("");
const statusFilter = ref("all");
const customers = ref([]);
const productsList = ref([]);

// Modals
const showCreateModal = ref(false);
const showDispenseModal = ref(false);
const showDetailModal = ref(false);
const showCancelModal = ref(false);
const selectedPrescription = ref(null);
const cancelReason = ref("");

// Create Form
const newRx = ref({
    customerId: null,
    doctorName: "",
    doctorLicenseNumber: "",
    clinicOrHospital: "",
    prescriptionDate: new Date().toISOString().slice(0, 10),
    totalRefillsAllowed: 0,
    diagnosis: "",
    notes: "",
    items: [
        { productId: null, prescribedQuantity: 1, dosageInstructions: "", frequency: "كل 8 ساعات", durationInDays: 7 }
    ]
});

// Dispense Form
const dispenseForm = ref({
    items: []
});

onMounted(async () => {
    loadData();
    try {
        const [cRes, pRes] = await Promise.all([
            apiGet("/receivables/customers"),
            productStore.fetchProducts()
        ]);
        customers.value = cRes.data || [];
        productsList.value = productStore.products || [];
    } catch (e) {
        console.error("Error loading dependencies", e);
    }
});

const loadData = () => {
    pharmacyStore.fetchPrescriptions();
};

const addItem = () => {
    newRx.value.items.push({
        productId: null,
        prescribedQuantity: 1,
        dosageInstructions: "",
        frequency: "كل 8 ساعات",
        durationInDays: 7
    });
};

const removeItem = (idx) => {
    if (newRx.value.items.length > 1) {
        newRx.value.items.splice(idx, 1);
    }
};

const filteredPrescriptions = computed(() => {
    let list = pharmacyStore.prescriptions;
    if (statusFilter.value !== "all") {
        list = list.filter(p => p.status.toLowerCase() === statusFilter.value.toLowerCase());
    }
    if (searchQuery.value.trim()) {
        const q = searchQuery.value.trim().toLowerCase();
        list = list.filter(p =>
            (p.prescriptionNumber && p.prescriptionNumber.toLowerCase().includes(q)) ||
            (p.customerName && p.customerName.toLowerCase().includes(q)) ||
            (p.doctorName && p.doctorName.toLowerCase().includes(q)) ||
            (p.diagnosis && p.diagnosis.toLowerCase().includes(q))
        );
    }
    return list;
});

const stats = computed(() => {
    const all = pharmacyStore.prescriptions;
    return {
        total: all.length,
        pending: all.filter(p => p.status === "Pending").length,
        partial: all.filter(p => p.status === "PartiallyDispensed").length,
        fully: all.filter(p => p.status === "FullyDispensed").length,
        cancelled: all.filter(p => p.status === "Cancelled").length
    };
});

const handleCreate = async () => {
    if (!newRx.value.customerId) {
        toastStore.addWarningToast("يرجى اختيار المريض / العميل");
        return;
    }
    if (!newRx.value.doctorName.trim()) {
        toastStore.addWarningToast("يرجى كتابة اسم الطبيب المعالج");
        return;
    }
    if (!newRx.value.items.some(i => i.productId && i.prescribedQuantity > 0)) {
        toastStore.addWarningToast("يرجى إضافة دواء واحد على الأقل مع تحديد الكمية");
        return;
    }

    try {
        const payload = {
            ...newRx.value,
            items: newRx.value.items.filter(i => i.productId && i.prescribedQuantity > 0)
        };
        await pharmacyStore.createPrescription(payload);
        toastStore.addSuccessToast("تم تسجيل الروشتة الطبية بنجاح");
        showCreateModal.value = false;
        resetCreateForm();
    } catch (e) {
        toastStore.addErrorToast("فشل تسجيل الروشتة");
    }
};

const openDispenseModal = (rx) => {
    selectedPrescription.value = rx;
    dispenseForm.value.items = rx.items.map(item => ({
        prescriptionItemId: item.id,
        productName: item.productName,
        prescribedQuantity: item.prescribedQuantity,
        dispensedQuantity: item.dispensedQuantity,
        remainingQuantity: item.remainingQuantity,
        quantityToDispense: item.remainingQuantity > 0 ? item.remainingQuantity : 0
    }));
    showDispenseModal.value = true;
};

const handleDispense = async () => {
    const itemsToDispense = dispenseForm.value.items.filter(i => i.quantityToDispense > 0);
    if (!itemsToDispense.length) {
        toastStore.addWarningToast("يرجى تحديد كمية لصرفها");
        return;
    }

    try {
        await pharmacyStore.dispensePrescription(selectedPrescription.value.id, {
            items: itemsToDispense.map(i => ({
                prescriptionItemId: i.prescriptionItemId,
                quantityToDispense: i.quantityToDispense
            }))
        });
        toastStore.addSuccessToast("تم صرف الدواء بنجاح");
        showDispenseModal.value = false;
    } catch (e) {
        toastStore.addErrorToast("فشل تسجيل صرف الروشتة");
    }
};

const openCancelModal = (rx) => {
    selectedPrescription.value = rx;
    cancelReason.value = "";
    showCancelModal.value = true;
};

const handleCancel = async () => {
    if (!cancelReason.value.trim()) {
        toastStore.addWarningToast("يرجى توضيح سبب إلغاء الروشتة");
        return;
    }
    try {
        await pharmacyStore.cancelPrescription(selectedPrescription.value.id, cancelReason.value);
        toastStore.addSuccessToast("تم إلغاء الروشتة بنجاح");
        showCancelModal.value = false;
    } catch (e) {
        toastStore.addErrorToast("فشل إلغاء الروشتة");
    }
};

const openDetailModal = (rx) => {
    selectedPrescription.value = rx;
    showDetailModal.value = true;
};

const resetCreateForm = () => {
    newRx.value = {
        customerId: null,
        doctorName: "",
        doctorLicenseNumber: "",
        clinicOrHospital: "",
        prescriptionDate: new Date().toISOString().slice(0, 10),
        totalRefillsAllowed: 0,
        diagnosis: "",
        notes: "",
        items: [
            { productId: null, prescribedQuantity: 1, dosageInstructions: "", frequency: "كل 8 ساعات", durationInDays: 7 }
        ]
    };
};

const getStatusBadge = (status) => {
    switch (status) {
        case "Pending":
            return { text: t("pharmacy.prescriptions.pendingDispense"), class: "bg-amber-50 text-amber-700 border-amber-200" };
        case "PartiallyDispensed":
            return { text: t("pharmacy.prescriptions.partiallyDispensed"), class: "bg-blue-50 text-blue-700 border-blue-200" };
        case "FullyDispensed":
            return { text: t("pharmacy.prescriptions.fullyDispensed"), class: "bg-emerald-50 text-emerald-700 border-emerald-200" };
        case "Cancelled":
            return { text: t("pharmacy.prescriptions.cancelled"), class: "bg-rose-50 text-rose-700 border-rose-200" };
        default:
            return { text: status, class: "bg-slate-50 text-slate-700 border-slate-200" };
    }
};

const showHelp = ref(false);
const rxHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'إدارة وتتبع الروشتات الطبية' : 'Prescription Management & Refills',
            icon: FileText,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'تسجيل الروشتة وبيانات الطبيب والمريض' : 'Register Prescription Details',
                    desc: isAr ? 'إدخال اسم المريض، الطبيب المعالج، رقم الترخيص الطبي، والأدوية الموصوفة والجرعات وتكرار الصرف المسموح.' : 'Enter patient name, physician details, license #, prescribed items, dosages, and refill limits.'
                },
                {
                    title: isAr ? 'الصرف المباشر وتتبع الأرصدة المتبقية' : 'Direct Dispensing & Remaining Balances',
                    desc: isAr ? 'عند الصرف، يُحسب الرصيد المتبقي آلياً لكل صنف وتتغير حالة الروشتة (صرف جزئي / صرف كامل).' : 'Auto-deducts dispensed quantities and updates status (Partially Dispensed / Fully Dispensed).'
                },
                {
                    title: isAr ? 'الربط التلقائي بنقطة البيع (POS)' : 'Auto-Integration with POS Cart',
                    desc: isAr ? 'تظهر الروشتات السارية تلقائياً للكاشير عند إضافة أدوية مقيدة لربطها وتوثيق الصرف.' : 'Active prescriptions appear in POS cart when prescription-bound items are scanned.'
                }
            ]
        }
    ];
});

const rxHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكن للصيدلي صرف الأدوية المقيدة في نقطة البيع أيضاً عبر المراجعة الورقية بالنظر واعتماد الصرف بمسؤوليته.',
        'يمكنك طباعة بطاقة الروشتة وجدول الجرعات الموصوفة للمريض بضغطة زر.'
    ] : [
        'Prescription-bound drugs can also be dispensed in POS via pharmacist visual paper review.',
        'Print prescription cards and dosage instructions for patients with 1-click.'
    ];
});
</script>

<template>
    <div class="rx-page p-6 max-w-7xl mx-auto space-y-6">
        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'سجل وإدارة الروشتات الطبية' : 'Prescriptions Registry & Refills'"
            :page-subtitle="locale === 'ar' ? 'تسجيل الروشتات، تتبع تكرار الصرف، وربط الأدوية المراقبة' : 'Prescription logging, refill balances, and controlled drug dispensation'"
            :page-icon="FileText"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="rxHelpSections"
            :tips="rxHelpTips"
        />

        <!-- Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <div class="flex items-center gap-3">
                <div class="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl">
                    <FileText class="w-7 h-7" />
                </div>
                <div>
                    <h1 class="text-2xl font-bold text-slate-900 dark:text-white">{{ $t('pharmacy.prescriptions.title') }}</h1>
                    <p class="text-sm text-slate-500 dark:text-slate-400">{{ $t('pharmacy.prescriptions.subtitle') }}</p>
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
                    class="flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                    <Plus class="w-5 h-5" />
                    <span>{{ $t('pharmacy.prescriptions.newPrescription') }}</span>
                </button>
            </div>
        </div>

        <!-- Stats Grid -->
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
                <div class="text-xs text-slate-500 font-semibold">{{ $t('pharmacy.prescriptions.totalPrescriptions') }}</div>
                <div class="text-2xl font-bold text-slate-900 dark:text-white mt-1">{{ stats.total }}</div>
            </div>
            <div class="bg-amber-50/50 dark:bg-amber-950/20 p-4 rounded-xl border border-amber-200 dark:border-amber-900/40 shadow-xs">
                <div class="text-xs text-amber-700 dark:text-amber-400 font-semibold">{{ $t('pharmacy.prescriptions.pendingDispense') }}</div>
                <div class="text-2xl font-bold text-amber-800 dark:text-amber-300 mt-1">{{ stats.pending }}</div>
            </div>
            <div class="bg-blue-50/50 dark:bg-blue-950/20 p-4 rounded-xl border border-blue-200 dark:border-blue-900/40 shadow-xs">
                <div class="text-xs text-blue-700 dark:text-blue-400 font-semibold">{{ $t('pharmacy.prescriptions.partiallyDispensed') }}</div>
                <div class="text-2xl font-bold text-blue-800 dark:text-blue-300 mt-1">{{ stats.partial }}</div>
            </div>
            <div class="bg-emerald-50/50 dark:bg-emerald-950/20 p-4 rounded-xl border border-emerald-200 dark:border-emerald-900/40 shadow-xs">
                <div class="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">{{ $t('pharmacy.prescriptions.fullyDispensed') }}</div>
                <div class="text-2xl font-bold text-emerald-800 dark:text-emerald-300 mt-1">{{ stats.fully }}</div>
            </div>
        </div>

        <!-- Filters & Search -->
        <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs">
            <div class="relative w-full md:w-96">
                <Search class="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                <input
                    v-model="searchQuery"
                    type="text"
                    :placeholder="$t('pharmacy.prescriptions.searchPlaceholder')"
                    class="w-full ps-9 pe-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                />
            </div>
            <div class="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
                <button
                    v-for="s in [
                        { key: 'all', label: $t('pharmacy.prescriptions.all') },
                        { key: 'Pending', label: $t('pharmacy.prescriptions.pendingDispense') },
                        { key: 'PartiallyDispensed', label: $t('pharmacy.prescriptions.partiallyDispensed') },
                        { key: 'FullyDispensed', label: $t('pharmacy.prescriptions.completed') },
                        { key: 'Cancelled', label: $t('pharmacy.prescriptions.cancelled') }
                    ]"
                    :key="s.key"
                    @click="statusFilter = s.key"
                    :class="[
                        'px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer',
                        statusFilter === s.key
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    ]"
                >
                    {{ s.label }}
                </button>
            </div>
        </div>

        <!-- Prescription Table / List -->
        <div class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
            <div v-if="pharmacyStore.loading" class="p-12 text-center text-slate-500 font-bold text-xs">
                {{ $t('pharmacy.prescriptions.loading') }}
            </div>
            <div v-else-if="!filteredPrescriptions.length" class="p-12 text-center text-slate-400 space-y-3">
                <FileText class="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
                <p class="font-bold text-xs">{{ $t('pharmacy.prescriptions.noMatching') }}</p>
            </div>
            <div v-else class="overflow-x-auto">
                <table class="w-full text-start text-xs text-slate-700 dark:text-slate-300">
                    <thead class="bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 text-xs border-b border-slate-200 dark:border-slate-700 font-bold">
                        <tr>
                            <th class="p-4">{{ $t('pharmacy.prescriptions.rxNumber') }}</th>
                            <th class="p-4">{{ $t('pharmacy.prescriptions.patient') }}</th>
                            <th class="p-4">{{ $t('pharmacy.prescriptions.doctorAndClinic') }}</th>
                            <th class="p-4">{{ $t('pharmacy.prescriptions.date') }}</th>
                            <th class="p-4">{{ $t('pharmacy.prescriptions.medicines') }}</th>
                            <th class="p-4">{{ $t('pharmacy.prescriptions.status') }}</th>
                            <th class="p-4 text-center">{{ $t('pharmacy.prescriptions.actions') }}</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60">
                        <tr v-for="rx in filteredPrescriptions" :key="rx.id" class="hover:bg-slate-50/70 dark:hover:bg-slate-700/30 transition-colors">
                            <td class="p-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                {{ rx.prescriptionNumber }}
                            </td>
                            <td class="p-4">
                                <div class="font-bold text-slate-900 dark:text-white">{{ rx.customerName || (locale === 'ar' ? 'عميل نقدي' : 'Cash Customer') }}</div>
                                <div v-if="rx.customerPhone" class="text-[11px] text-slate-400 font-mono" dir="ltr">{{ rx.customerPhone }}</div>
                            </td>
                            <td class="p-4">
                                <div class="font-bold text-slate-800 dark:text-slate-200">{{ rx.doctorName }}</div>
                                <div class="text-[11px] text-slate-400">{{ rx.clinicOrHospital || rx.doctorLicenseNumber || '—' }}</div>
                            </td>
                            <td class="p-4 text-xs font-mono text-slate-500">
                                {{ rx.prescriptionDate }}
                            </td>
                            <td class="p-4">
                                <div class="flex items-center gap-1.5">
                                    <span class="px-2 py-0.5 bg-slate-100 dark:bg-slate-700 rounded text-xs font-bold">
                                        {{ rx.items?.length || 0 }} {{ locale === 'ar' ? 'أصناف' : 'items' }}
                                    </span>
                                    <span v-if="rx.diagnosis" class="text-xs text-slate-400 truncate max-w-[140px]" :title="rx.diagnosis">
                                        ({{ rx.diagnosis }})
                                    </span>
                                </div>
                            </td>
                            <td class="p-4">
                                <span :class="['px-2.5 py-1 rounded-full text-xs font-bold border inline-block', getStatusBadge(rx.status).class]">
                                    {{ getStatusBadge(rx.status).text }}
                                </span>
                            </td>
                            <td class="p-4 text-center">
                                <div class="flex items-center justify-center gap-2">
                                    <button
                                        @click="openDetailModal(rx)"
                                        :title="$t('pharmacy.prescriptions.viewDetails')"
                                        class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                                    >
                                        <Eye class="w-4 h-4" />
                                    </button>
                                    <button
                                        v-if="rx.status === 'Pending' || rx.status === 'PartiallyDispensed'"
                                        @click="openDispenseModal(rx)"
                                        :title="$t('pharmacy.prescriptions.dispense')"
                                        class="p-1.5 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-lg font-bold text-xs flex items-center gap-1 cursor-pointer"
                                    >
                                        <Pill class="w-4 h-4" />
                                        <span>{{ $t('pharmacy.prescriptions.dispense') }}</span>
                                    </button>
                                    <button
                                        v-if="rx.status !== 'Cancelled' && rx.status !== 'FullyDispensed'"
                                        @click="openCancelModal(rx)"
                                        :title="$t('pharmacy.prescriptions.cancel')"
                                        class="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg cursor-pointer"
                                    >
                                        <XCircle class="w-4 h-4" />
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- ════════════════ MODALS ════════════════ -->

        <!-- Create Prescription Modal -->
        <div v-if="showCreateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
            <div class="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700">
                <div class="p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div class="flex items-center gap-2">
                        <FileText class="w-5 h-5 text-emerald-600" />
                        <h3 class="font-bold text-slate-900 dark:text-white">{{ $t('pharmacy.prescriptions.createTitle') }}</h3>
                    </div>
                    <button @click="showCreateModal = false" class="text-slate-400 hover:text-slate-600 cursor-pointer">
                        <X class="w-5 h-5" />
                    </button>
                </div>
                <div class="p-6 overflow-y-auto space-y-4 flex-1">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.patientCustomer') }} *</label>
                            <Select
                                v-model="newRx.customerId"
                                :options="customers"
                                optionLabel="name"
                                optionValue="id"
                                filter
                                fluid
                                :placeholder="$t('pharmacy.prescriptions.selectPatientPlaceholder')"
                            >
                                <template #option="{ option }">
                                    <div class="flex items-center justify-between w-full py-0.5">
                                        <span class="font-bold text-xs">{{ option.name }}</span>
                                        <span v-if="option.phone" class="font-mono text-xs text-surface-500" dir="ltr">{{ option.phone }}</span>
                                    </div>
                                </template>
                            </Select>
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.prescriptionDate') }} *</label>
                            <input
                                v-model="newRx.prescriptionDate"
                                type="date"
                                class="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.doctorName') }} *</label>
                            <input
                                v-model="newRx.doctorName"
                                type="text"
                                :placeholder="$t('pharmacy.prescriptions.doctorPlaceholder')"
                                class="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.clinicOrHospital') }}</label>
                            <input
                                v-model="newRx.clinicOrHospital"
                                type="text"
                                :placeholder="$t('pharmacy.prescriptions.clinicPlaceholder')"
                                class="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                            />
                        </div>
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">{{ $t('pharmacy.prescriptions.diagnosis') }}</label>
                        <input
                            v-model="newRx.diagnosis"
                            type="text"
                            :placeholder="$t('pharmacy.prescriptions.diagnosisPlaceholder')"
                            class="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs"
                        />
                    </div>

                    <!-- Items -->
                    <div class="pt-4 border-t border-slate-200 dark:border-slate-700">
                        <div class="flex items-center justify-between mb-2">
                            <h4 class="text-xs font-bold uppercase text-slate-500">{{ $t('pharmacy.prescriptions.prescribedMedicinesList') }}</h4>
                            <button
                                @click="addItem"
                                type="button"
                                class="text-xs text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-1 cursor-pointer"
                            >
                                <Plus class="w-3.5 h-3.5" /> {{ $t('pharmacy.prescriptions.addMedicine') }}
                            </button>
                        </div>

                        <div class="space-y-3">
                            <div
                                v-for="(item, idx) in newRx.items"
                                :key="idx"
                                class="p-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-xl space-y-2"
                            >
                                <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
                                    <div class="md:col-span-2">
                                        <label class="block text-[11px] text-slate-400 mb-0.5">{{ $t('pharmacy.prescriptions.medicine') }} *</label>
                                        <Select
                                            v-model="item.productId"
                                            :options="productsList"
                                            optionLabel="name"
                                            optionValue="id"
                                            filter
                                            fluid
                                            :placeholder="$t('pharmacy.prescriptions.selectMedicinePlaceholder')"
                                            size="small"
                                        />
                                    </div>
                                    <div>
                                        <label class="block text-[11px] text-slate-400 mb-0.5">{{ $t('pharmacy.prescriptions.prescribedQty') }} *</label>
                                        <input
                                            v-model.number="item.prescribedQuantity"
                                            type="number"
                                            min="1"
                                            class="w-full p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono"
                                        />
                                    </div>
                                </div>
                                <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    <div>
                                        <label class="block text-[11px] text-slate-400 mb-0.5">{{ $t('pharmacy.prescriptions.dosageInstructions') }}</label>
                                        <input
                                            v-model="item.dosageInstructions"
                                            type="text"
                                            :placeholder="$t('pharmacy.prescriptions.dosagePlaceholder')"
                                            class="w-full p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                                        />
                                    </div>
                                    <div class="flex items-end justify-between gap-2">
                                        <div class="flex-1">
                                            <label class="block text-[11px] text-slate-400 mb-0.5">{{ $t('pharmacy.prescriptions.frequency') }}</label>
                                            <input
                                                v-model="item.frequency"
                                                type="text"
                                                :placeholder="$t('pharmacy.prescriptions.frequencyPlaceholder')"
                                                class="w-full p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs"
                                            />
                                        </div>
                                        <button
                                            v-if="newRx.items.length > 1"
                                            @click="removeItem(idx)"
                                            type="button"
                                            class="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                                        >
                                            <X class="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="p-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2 bg-slate-50 dark:bg-slate-900/40 rounded-b-2xl">
                    <button
                        @click="showCreateModal = false"
                        class="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 rounded-xl text-xs font-bold cursor-pointer"
                    >
                        {{ $t('common.cancel') }}
                    </button>
                    <button
                        @click="handleCreate"
                        class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-all shadow-xs cursor-pointer"
                    >
                        {{ $t('pharmacy.prescriptions.savePrescription') }}
                    </button>
                </div>
            </div>
        </div>

        <!-- ═══ Dispense Modal (Luxury) ═══ -->
        <div v-if="showDispenseModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" @click.self="showDispenseModal = false">
            <div class="bg-surface-0 dark:bg-surface-900 rounded-3xl w-full max-w-xl flex flex-col shadow-2xl border border-surface-200 dark:border-surface-750 overflow-hidden">
                <div class="p-5 border-b border-surface-100 dark:border-surface-800 flex items-center justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                            <Pill :size="20" />
                        </div>
                        <div>
                            <h3 class="font-black text-base text-surface-900 dark:text-surface-50">{{ $t('pharmacy.prescriptions.dispenseTitle') }}</h3>
                            <p class="text-xs text-surface-500">{{ $t('pharmacy.prescriptions.dispenseSubtitle') }}</p>
                        </div>
                    </div>
                    <button @click="showDispenseModal = false" class="p-2 text-surface-400 hover:text-surface-600 rounded-xl hover:bg-surface-100 dark:hover:bg-surface-800 cursor-pointer">
                        <X :size="18" />
                    </button>
                </div>

                <div class="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
                    <div class="p-3.5 bg-surface-50 dark:bg-surface-850 rounded-2xl border border-surface-200 dark:border-surface-750 grid grid-cols-3 gap-2 text-xs">
                        <div>
                            <span class="text-[10px] text-surface-500 block">{{ $t('pharmacy.prescriptions.rxNumber') }}</span>
                            <span class="font-mono font-bold text-surface-900 dark:text-surface-100">{{ selectedPrescription?.prescriptionNumber }}</span>
                        </div>
                        <div>
                            <span class="text-[10px] text-surface-500 block">{{ $t('pharmacy.prescriptions.patient') }}</span>
                            <span class="font-bold text-surface-900 dark:text-surface-100">{{ selectedPrescription?.customerName }}</span>
                        </div>
                        <div>
                            <span class="text-[10px] text-surface-500 block">{{ $t('pharmacy.prescriptions.doctorName') }}</span>
                            <span class="font-bold text-surface-900 dark:text-surface-100">{{ selectedPrescription?.doctorName }}</span>
                        </div>
                    </div>

                    <div class="space-y-2.5">
                        <div
                            v-for="item in dispenseForm.items"
                            :key="item.prescriptionItemId"
                            class="p-3.5 border border-surface-200 dark:border-surface-750 bg-surface-0 dark:bg-surface-850 rounded-2xl flex items-center justify-between gap-4"
                        >
                            <div>
                                <div class="font-bold text-sm text-surface-900 dark:text-surface-100">{{ item.productName }}</div>
                                <div class="text-xs text-surface-500 mt-0.5">
                                    {{ $t('pharmacy.prescriptions.prescribed') }}: <strong class="text-surface-800 dark:text-surface-200">{{ item.prescribedQuantity }}</strong> |
                                    {{ $t('pharmacy.prescriptions.dispensed') }}: <strong class="text-emerald-600">{{ item.dispensedQuantity }}</strong> |
                                    {{ $t('pharmacy.prescriptions.remaining') }}: <strong class="text-amber-600">{{ item.remainingQuantity }}</strong>
                                </div>
                            </div>
                            <div class="w-28">
                                <label class="block text-[10px] font-bold text-surface-500 mb-0.5 text-center">{{ $t('pharmacy.prescriptions.quantityToDispense') }}</label>
                                <input
                                    v-model.number="item.quantityToDispense"
                                    type="number"
                                    min="0"
                                    :max="item.remainingQuantity"
                                    class="w-full p-2 bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-xl text-xs font-mono font-black text-center"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div class="p-4 border-t border-surface-100 dark:border-surface-800 flex justify-end gap-2 bg-surface-50/50 dark:bg-surface-900">
                    <button @click="showDispenseModal = false" class="px-4 py-2 text-surface-600 dark:text-surface-300 text-xs font-bold hover:bg-surface-100 dark:hover:bg-surface-800 rounded-xl cursor-pointer">
                        {{ $t('common.cancel') }}
                    </button>
                    <button @click="handleDispense" class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl text-xs shadow-md shadow-emerald-600/20 cursor-pointer">
                        {{ $t('pharmacy.prescriptions.confirmDispense') }}
                    </button>
                </div>
            </div>
        </div>

        <!-- ═══ Detail Modal (Ultra-Modern Rx) ═══ -->
        <div v-if="showDetailModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" @click.self="showDetailModal = false">
            <div class="bg-surface-0 dark:bg-surface-900 rounded-3xl w-full max-w-2xl flex flex-col shadow-2xl border border-surface-200 dark:border-surface-750 overflow-hidden">
                <!-- Header -->
                <div class="p-5 border-b border-surface-100 dark:border-surface-800 flex items-center justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white shadow-lg shadow-emerald-500/25">
                            <FileText :size="24" />
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <h3 class="font-black text-base text-surface-900 dark:text-surface-50">{{ $t('pharmacy.prescriptions.detailsTitle') }}</h3>
                                <span class="font-mono text-xs font-black px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                    {{ selectedPrescription?.prescriptionNumber }}
                                </span>
                            </div>
                            <p class="text-xs text-surface-500 font-medium mt-0.5">{{ $t('pharmacy.prescriptions.issueDate') }}: {{ selectedPrescription?.prescriptionDate }}</p>
                        </div>
                    </div>
                    <button @click="showDetailModal = false" class="p-2 text-surface-400 hover:text-surface-600 rounded-xl hover:bg-surface-100 dark:hover:bg-surface-800 cursor-pointer">
                        <X :size="20" />
                    </button>
                </div>

                <div class="p-6 space-y-4 overflow-y-auto max-h-[70vh]">
                    <!-- Patient & Doctor Cards Grid -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                        <div class="p-3.5 rounded-2xl bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-750 space-y-2">
                            <div class="flex items-center gap-2 text-primary-600 dark:text-primary-400 font-bold">
                                <User :size="14" />
                                <span>{{ $t('pharmacy.prescriptions.patientInfo') }}</span>
                            </div>
                            <div class="space-y-1">
                                <div class="flex justify-between"><span class="text-surface-500">{{ $t('common.name') }}:</span> <strong class="text-surface-900 dark:text-surface-100">{{ selectedPrescription?.customerName }}</strong></div>
                                <div class="flex justify-between"><span class="text-surface-500">{{ $t('pharmacy.prescriptions.phone') }}:</span> <span class="font-mono text-surface-700 dark:text-surface-300" dir="ltr">{{ selectedPrescription?.customerPhone || '—' }}</span></div>
                            </div>
                        </div>

                        <div class="p-3.5 rounded-2xl bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-750 space-y-2">
                            <div class="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold">
                                <Stethoscope :size="14" />
                                <span>{{ $t('pharmacy.prescriptions.doctorAndFacility') }}</span>
                            </div>
                            <div class="space-y-1">
                                <div class="flex justify-between"><span class="text-surface-500">{{ $t('pharmacy.prescriptions.doctorName') }}:</span> <strong class="text-surface-900 dark:text-surface-100">{{ selectedPrescription?.doctorName }}</strong></div>
                                <div class="flex justify-between"><span class="text-surface-500">{{ $t('pharmacy.prescriptions.doctorLicense') }}:</span> <span class="font-mono text-surface-700 dark:text-surface-300">{{ selectedPrescription?.doctorLicenseNumber || '—' }}</span></div>
                                <div class="flex justify-between" v-if="selectedPrescription?.clinicOrHospital"><span class="text-surface-500">{{ $t('pharmacy.prescriptions.clinicOrHospital') }}:</span> <span>{{ selectedPrescription.clinicOrHospital }}</span></div>
                            </div>
                        </div>

                        <div class="col-span-1 md:col-span-2 p-3 rounded-xl bg-surface-50/70 dark:bg-surface-850/70 border border-surface-200/80 dark:border-surface-750 text-xs" v-if="selectedPrescription?.diagnosis">
                            <span class="text-surface-500 font-semibold">{{ $t('pharmacy.prescriptions.diagnosis') }}: </span>
                            <span class="font-bold text-surface-800 dark:text-surface-200">{{ selectedPrescription.diagnosis }}</span>
                        </div>
                    </div>

                    <!-- Prescribed Drugs List -->
                    <div class="space-y-2.5">
                        <h4 class="font-extrabold text-xs text-surface-700 dark:text-surface-300 flex items-center gap-1.5">
                            <Pill :size="14" class="text-emerald-500" />
                            <span>{{ $t('pharmacy.prescriptions.prescribedDrugsAndDosages') }}</span>
                        </h4>

                        <div
                            v-for="item in selectedPrescription?.items"
                            :key="item.id"
                            class="p-3.5 border border-surface-200 dark:border-surface-750 bg-surface-0 dark:bg-surface-850 rounded-2xl flex items-center justify-between gap-3"
                        >
                            <div>
                                <div class="font-black text-sm text-surface-900 dark:text-surface-100">{{ item.productName }}</div>
                                <div class="text-xs text-surface-500 mt-0.5">
                                    {{ item.dosageInstructions || (locale === 'ar' ? 'جرعة اعتيادية' : 'Standard dosage') }} - {{ item.frequency || (locale === 'ar' ? 'يومياً' : 'Daily') }}
                                    <span v-if="item.durationInDays"> ({{ locale === 'ar' ? `لمدة ${item.durationInDays} يوم` : `For ${item.durationInDays} days` }})</span>
                                </div>
                            </div>
                            <div class="text-start font-mono">
                                <span class="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-xs font-bold">
                                    {{ $t('pharmacy.prescriptions.dispensed') }}: {{ item.dispensedQuantity }} / {{ item.prescribedQuantity }}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="p-4 border-t border-surface-100 dark:border-surface-800 flex justify-between items-center bg-surface-50/50 dark:bg-surface-900">
                    <button
                        @click="window.print()"
                        class="px-4 py-2 text-xs font-bold text-surface-700 dark:text-surface-200 bg-surface-100 dark:bg-surface-800 hover:bg-surface-200 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                        <Printer :size="14" />
                        <span>{{ $t('pharmacy.prescriptions.printPrescription') }}</span>
                    </button>
                    <button @click="showDetailModal = false" class="px-6 py-2.5 bg-surface-900 dark:bg-surface-100 hover:bg-surface-800 text-surface-0 dark:text-surface-900 font-extrabold rounded-xl text-xs shadow-md cursor-pointer">
                        {{ $t('common.close') }}
                    </button>
                </div>
            </div>
        </div>

        <!-- ═══ Cancel Modal ═══ -->
        <div v-if="showCancelModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" @click.self="showCancelModal = false">
            <div class="bg-surface-0 dark:bg-surface-900 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl border border-surface-200 dark:border-surface-750">
                <div class="flex items-center gap-3 text-rose-600">
                    <div class="w-10 h-10 rounded-xl bg-rose-500/15 flex items-center justify-center">
                        <AlertCircle :size="20" />
                    </div>
                    <div>
                        <h3 class="font-extrabold text-base text-surface-900 dark:text-surface-50">{{ $t('pharmacy.prescriptions.cancelTitle') }}</h3>
                        <p class="text-xs text-surface-500">{{ $t('pharmacy.prescriptions.cancelSubtitle') }}</p>
                    </div>
                </div>
                <div>
                    <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1.5">{{ $t('pharmacy.prescriptions.cancelReason') }} *</label>
                    <textarea
                        v-model="cancelReason"
                        rows="3"
                        :placeholder="$t('pharmacy.prescriptions.cancelReasonPlaceholder')"
                        class="w-full p-3 bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                    ></textarea>
                </div>
                <div class="flex justify-end gap-2 pt-2">
                    <button @click="showCancelModal = false" class="px-4 py-2 text-surface-600 text-xs font-bold cursor-pointer">{{ $t('pharmacy.prescriptions.goBack') }}</button>
                    <button @click="handleCancel" class="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs shadow-md shadow-rose-600/20 cursor-pointer">{{ $t('pharmacy.prescriptions.confirmCancel') }}</button>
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

.rx-page {
    font-family: inherit;
}
</style>
