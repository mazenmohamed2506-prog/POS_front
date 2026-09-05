<script setup>
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import {
    FileText, Search, User, Stethoscope, Calendar,
    CheckCircle, AlertCircle, X, ShieldAlert, Pill, Clock,
    Eye, ShieldCheck, FileCheck
} from "lucide-vue-next";

const props = defineProps({
    isOpen: { type: Boolean, default: false },
    item: { type: Object, default: null }, // Cart item or product
    customerId: { type: [Number, String], default: null },
    customerName: { type: String, default: "" }
});

const emit = defineEmits(["close", "select"]);

const { t, locale } = useI18n();
const pharmacyStore = usePharmacyStore();
const activeMode = ref("digital"); // "digital" | "manual"
const searchQuery = ref("");
const loading = ref(false);
const allPrescriptions = ref([]);

// Manual paper review form state
const manualForm = ref({
    patientName: "",
    patientNationalId: "",
    doctorName: "",
    doctorLicenseNumber: "",
    reason: "تمت مراجعة الروشتة الورقية الأصلية بالنظر والتأكد من مطابقة الجرعات على مسؤولية الصيدلي",
    pharmacistAcknowledged: true
});

const fetchPrescriptionsList = async () => {
    loading.value = true;
    try {
        const res = await pharmacyStore.fetchPrescriptions();
        allPrescriptions.value = res || [];
    } catch (e) {
        console.error("Failed to load prescriptions", e);
    } finally {
        loading.value = false;
    }
};

watch(() => props.isOpen, (val) => {
    if (val) {
        searchQuery.value = "";
        activeMode.value = "digital";
        manualForm.value = {
            patientName: props.customerName || "",
            patientNationalId: "",
            doctorName: "",
            doctorLicenseNumber: "",
            reason: locale.value === 'ar' 
                ? "تمت مراجعة الروشتة الورقية الأصلية بالنظر والتأكد من مطابقة الجرعات على مسؤولية الصيدلي"
                : "Paper prescription visually inspected and verified under pharmacist responsibility",
            pharmacistAcknowledged: true
        };
        fetchPrescriptionsList();
    }
});

const targetProductId = computed(() => {
    if (!props.item) return null;
    return props.item.productId || props.item.id;
});

const matchingPrescriptions = computed(() => {
    const pId = targetProductId.value;
    const q = searchQuery.value.trim().toLowerCase();
    const custId = props.customerId ? Number(props.customerId) : null;

    return allPrescriptions.value.filter(rx => {
        // Only active prescriptions
        if (rx.status === "Cancelled" || rx.status === "FullyDispensed" || rx.status === "Expired") {
            return false;
        }

        // Check if has the target product with remaining balance
        if (pId) {
            const rxItem = (rx.items || []).find(i => i.productId === pId);
            if (!rxItem) return false;
            const rem = Number(rxItem.prescribedQuantity || 0) - Number(rxItem.dispensedQuantity || 0);
            if (rem <= 0) return false;
        }

        // Match query if typed
        if (q) {
            const matchNum = rx.prescriptionNumber?.toLowerCase().includes(q);
            const matchCust = rx.customerName?.toLowerCase().includes(q);
            const matchDoc = rx.doctorName?.toLowerCase().includes(q);
            const matchPhone = rx.customerPhone?.toLowerCase().includes(q);
            return matchNum || matchCust || matchDoc || matchPhone;
        }

        return true;
    }).sort((a, b) => {
        if (custId) {
            if (a.customerId === custId && b.customerId !== custId) return -1;
            if (a.customerId !== custId && b.customerId === custId) return 1;
        }
        return new Date(b.createdAtUtc) - new Date(a.createdAtUtc);
    });
});

const getItemRemaining = (rx) => {
    const pId = targetProductId.value;
    if (!pId || !rx.items) return 0;
    const rxItem = rx.items.find(i => i.productId === pId);
    if (!rxItem) return 0;
    return Math.max(0, Number(rxItem.prescribedQuantity || 0) - Number(rxItem.dispensedQuantity || 0));
};

const selectDigitalPrescription = (rx) => {
    const remaining = getItemRemaining(rx);
    emit("select", {
        prescriptionId: rx.id,
        prescriptionNumber: rx.prescriptionNumber,
        remainingQty: remaining,
        doctorName: rx.doctorName,
        doctorLicenseNumber: rx.doctorLicenseNumber,
        patientName: rx.customerName,
        patientNationalId: rx.patientNationalId || null,
        customerId: rx.customerId,
        isManualPaperPrescription: false
    });
    emit("close");
};

const confirmManualReview = () => {
    if (!manualForm.value.pharmacistAcknowledged) return;

    emit("select", {
        prescriptionId: null,
        prescriptionNumber: locale.value === 'ar' ? 'روشتة ورقية (مراجعة بالنظر)' : 'Paper Rx (Visual Check)',
        remainingQty: 999999,
        overrideReason: manualForm.value.reason || (locale.value === 'ar' ? 'تمت المراجعة بالنظر على مسؤولية الصيدلي' : 'Verified visually by pharmacist'),
        doctorName: manualForm.value.doctorName || null,
        doctorLicenseNumber: manualForm.value.doctorLicenseNumber || null,
        patientName: manualForm.value.patientName || props.customerName || null,
        patientNationalId: manualForm.value.patientNationalId || null,
        customerId: props.customerId || null,
        isManualPaperPrescription: true
    });
    emit("close");
};
</script>

<template>
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[92vh]">
            <!-- Header -->
            <div class="p-6 border-b border-slate-100 dark:border-slate-800 bg-rose-50/60 dark:bg-rose-950/20 flex items-center justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-500/20 shadow-sm">
                        <ShieldAlert class="w-6 h-6" />
                    </div>
                    <div>
                        <h2 class="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            {{ locale === 'ar' ? 'ربط الروشتة الطبية أو المراجعة البصرية' : 'Link Prescription or Visual Inspection' }}
                            <span class="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300">
                                {{ locale === 'ar' ? 'رقابة مشددة' : 'Controlled Drug' }}
                            </span>
                        </h2>
                        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5" v-if="item">
                            {{ locale === 'ar' ? 'الصنف:' : 'Item:' }} <strong class="text-slate-800 dark:text-slate-200">{{ item.name }}</strong> ({{ locale === 'ar' ? 'الكمية المطلوبة:' : 'Qty:' }} <span class="font-mono font-bold">{{ item.qty || 1 }}</span>)
                        </p>
                    </div>
                </div>
                <button @click="emit('close')" class="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                    <X class="w-5 h-5" />
                </button>
            </div>

            <!-- Mode Switcher Tabs -->
            <div class="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 flex gap-2">
                <button
                    type="button"
                    @click="activeMode = 'digital'"
                    class="flex-1 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all"
                    :class="activeMode === 'digital' ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-sm border border-slate-200 dark:border-slate-700' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'"
                >
                    <FileText class="w-4 h-4" />
                    <span>{{ locale === 'ar' ? 'الروشتات المسجلة بالنظام' : 'System Prescriptions' }}</span>
                    <span v-if="matchingPrescriptions.length > 0" class="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-mono">
                        {{ matchingPrescriptions.length }}
                    </span>
                </button>

                <button
                    type="button"
                    @click="activeMode = 'manual'"
                    class="flex-1 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all"
                    :class="activeMode === 'manual' ? 'bg-emerald-600 text-white shadow-md' : 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'"
                >
                    <Eye class="w-4 h-4" />
                    <span>{{ locale === 'ar' ? 'مراجعة ورقية بالنظر (مسؤولية الصيدلي)' : 'Manual Visual Verification' }}</span>
                </button>
            </div>

            <!-- MODE 1: DIGITAL PRESCRIPTIONS LIST -->
            <template v-if="activeMode === 'digital'">
                <!-- Search & Filters -->
                <div class="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-800/20">
                    <div class="relative">
                        <Search class="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            v-model="searchQuery"
                            type="text"
                            :placeholder="locale === 'ar' ? 'ابحث برقم الروشتة، اسم المريض، رقم الهاتف، أو اسم الطبيب...' : 'Search by Rx #, patient name, phone, doctor...'"
                            class="w-full pl-4 pr-10 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                        />
                    </div>
                </div>

                <!-- Prescriptions List -->
                <div class="p-4 flex-1 overflow-y-auto space-y-3 min-h-[250px]">
                    <div v-if="loading" class="py-12 text-center text-slate-400">
                        <Clock class="w-8 h-8 animate-spin mx-auto mb-2 text-rose-500" />
                        <p class="text-xs">{{ locale === 'ar' ? 'جاري جلب الروشتات الطبية المسجلة...' : 'Loading registered prescriptions...' }}</p>
                    </div>

                    <div v-else-if="matchingPrescriptions.length === 0" class="py-8 px-4 text-center">
                        <div class="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/30 text-amber-500 mx-auto flex items-center justify-center mb-3 border border-amber-200 dark:border-amber-800/40">
                            <AlertCircle class="w-8 h-8" />
                        </div>
                        <h3 class="text-sm font-bold text-slate-800 dark:text-slate-200">
                            {{ locale === 'ar' ? 'لا توجد روشتات مسجلة سارية لهذا الصنف' : 'No matching active prescriptions found' }}
                        </h3>
                        <p class="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                            {{ locale === 'ar' ? 'يمكنك إما تسجيل روشتة إلكترونية جديدة، أو اختيار المراجعة الورقية بالنظر واعتماد الصرف مباشرة على مسؤوليتك المهنية.' : 'You can either record a new digital Rx or use manual visual check under pharmacist responsibility.' }}
                        </p>
                        <button
                            type="button"
                            @click="activeMode = 'manual'"
                            class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition shadow-md inline-flex items-center gap-2"
                        >
                            <Eye class="w-4 h-4" />
                            <span>{{ locale === 'ar' ? 'الانتقال إلى المراجعة الورقية بالنظر والصرف فوراً' : 'Switch to Manual Visual Check' }}</span>
                        </button>
                    </div>

                    <div
                        v-else
                        v-for="rx in matchingPrescriptions"
                        :key="rx.id"
                        @click="selectDigitalPrescription(rx)"
                        class="p-4 rounded-2xl border transition-all cursor-pointer hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        :class="[
                            props.customerId && rx.customerId === Number(props.customerId)
                                ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-300 dark:border-rose-800/60'
                                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-600'
                        ]"
                    >
                        <div class="space-y-1.5 flex-1">
                            <div class="flex items-center gap-2">
                                <span class="font-mono text-sm font-bold text-rose-600 dark:text-rose-400">{{ rx.prescriptionNumber }}</span>
                                <span v-if="props.customerId && rx.customerId === Number(props.customerId)" class="text-[10px] px-2 py-0.5 rounded-md font-semibold bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                    {{ locale === 'ar' ? 'مطابقة للعميل الحالي' : 'Matches Current Customer' }}
                                </span>
                                <span class="text-[11px] text-slate-400 font-mono">{{ rx.prescriptionDate }}</span>
                            </div>
                            <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                                <div class="flex items-center gap-1">
                                    <User class="w-3.5 h-3.5 text-slate-400" />
                                    <span>{{ rx.customerName || (locale === 'ar' ? 'عميل نقدي' : 'Cash Customer') }}</span>
                                </div>
                                <div class="flex items-center gap-1">
                                    <Stethoscope class="w-3.5 h-3.5 text-slate-400" />
                                    <span>{{ locale === 'ar' ? 'د.' : 'Dr.' }} {{ rx.doctorName }}</span>
                                </div>
                            </div>
                        </div>

                        <div class="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                            <div class="text-end">
                                <div class="text-[10px] text-slate-400 font-medium">{{ locale === 'ar' ? 'الرصيد بالروشتة' : 'Rx Balance' }}</div>
                                <div class="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                                    {{ getItemRemaining(rx) }} {{ locale === 'ar' ? 'عبوة' : 'units' }}
                                </div>
                            </div>
                            <button class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-xl transition shadow-sm flex items-center gap-1.5">
                                <CheckCircle class="w-3.5 h-3.5" />
                                <span>{{ locale === 'ar' ? 'اختيار' : 'Select' }}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </template>

            <!-- MODE 2: MANUAL VISUAL PHARMACIST CHECK -->
            <template v-else-if="activeMode === 'manual'">
                <div class="p-5 flex-1 overflow-y-auto space-y-4">
                    <!-- Professional Declaration Banner -->
                    <div class="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 flex items-start gap-3">
                        <ShieldCheck class="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <div class="text-xs space-y-1">
                            <div class="font-bold text-emerald-900 dark:text-emerald-200 text-sm">
                                {{ locale === 'ar' ? 'إقرار الصيدلي المسؤول (صرف بموجب روشتة ورقية)' : 'Pharmacist Responsibility Declaration (Paper Rx)' }}
                            </div>
                            <p class="text-emerald-700 dark:text-emerald-300 leading-relaxed">
                                {{ locale === 'ar' 
                                    ? 'يُسمح بصرف الدواء المقيد عند معاينة الروشتة الورقية الأصلية بالنظر والتأكد من صحة الجرعة وتوقيع الطبيب. سيتم تسجيل العملية في سجل الرقابة والمطابقة باسم الصيدلي المسؤول.' 
                                    : 'Dispensing controlled drugs is permitted upon visual inspection of the original paper prescription and verifying doctor instructions. This audit event is logged under your credentials.' }}
                            </p>
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div class="space-y-1.5">
                            <label class="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                                <User class="w-3.5 h-3.5 text-slate-400" />
                                <span>{{ locale === 'ar' ? 'اسم المريض / العميل (اختياري)' : 'Patient / Customer Name' }}</span>
                            </label>
                            <input
                                v-model="manualForm.patientName"
                                type="text"
                                :placeholder="locale === 'ar' ? 'مثال: محمد أحمد...' : 'Patient name...'"
                                class="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                            />
                        </div>

                        <div class="space-y-1.5">
                            <label class="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                                <Stethoscope class="w-3.5 h-3.5 text-slate-400" />
                                <span>{{ locale === 'ar' ? 'اسم الطبيب / العيادة (اختياري)' : 'Doctor / Clinic Name' }}</span>
                            </label>
                            <input
                                v-model="manualForm.doctorName"
                                type="text"
                                :placeholder="locale === 'ar' ? 'مثال: د. طارق علي...' : 'Doctor name...'"
                                class="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                            />
                        </div>
                    </div>

                    <div class="space-y-1.5">
                        <label class="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                            <FileCheck class="w-3.5 h-3.5 text-slate-400" />
                            <span>{{ locale === 'ar' ? 'بيان المراجعة والمبرر المهني للصرف' : 'Verification Justification / Audit Note' }}</span>
                        </label>
                        <textarea
                            v-model="manualForm.reason"
                            rows="2"
                            class="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 leading-relaxed"
                            :placeholder="locale === 'ar' ? 'اكتب ملاحظات المعاينة بالنظر...' : 'Enter verification notes...'"
                        ></textarea>
                    </div>

                    <label class="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 cursor-pointer select-none">
                        <input
                            v-model="manualForm.pharmacistAcknowledged"
                            type="checkbox"
                            class="w-4 h-4 text-emerald-600 rounded mt-0.5 focus:ring-emerald-500"
                        />
                        <span class="text-xs text-slate-700 dark:text-slate-300 font-medium leading-normal">
                            {{ locale === 'ar' ? 'أؤكد بصفتي الصيدلي المسؤول معاينة الروشتة الورقية ومطابقة الجرعة واعتماد صرف هذا الصنف على مسؤوليتي.' : 'I confirm as the pharmacist that I visually inspected the prescription and approve dispensing under my responsibility.' }}
                        </span>
                    </label>
                </div>
            </template>

            <!-- Footer -->
            <div class="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center text-xs">
                <span class="text-slate-500 text-[11px] hidden sm:inline">
                    {{ locale === 'ar' ? '* الرقابة الصيدلانية تضمن التوافق مع اللوائح والتوثيق الدقيق لحركات الصرف.' : '* Pharmacovigilance logs all prescription verifications for compliance.' }}
                </span>

                <div class="flex items-center gap-2 ms-auto">
                    <button @click="emit('close')" class="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-300 transition font-medium">
                        {{ $t('common.cancel') }}
                    </button>

                    <button
                        v-if="activeMode === 'manual'"
                        @click="confirmManualReview"
                        :disabled="!manualForm.pharmacistAcknowledged"
                        class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition shadow-md flex items-center gap-1.5"
                    >
                        <ShieldCheck class="w-4 h-4" />
                        <span>{{ locale === 'ar' ? 'اعتماد الصرف بالروشتة الورقية' : 'Confirm Visual Verification' }}</span>
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.animate-fadeIn {
    animation: fadeIn 0.15s ease-out;
}
@keyframes fadeIn {
    from { opacity: 0; transform: scale(0.98); }
    to { opacity: 1; transform: scale(1); }
}
</style>
