<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import { useToastStore } from "@/stores/base/toastStore";
import { apiGet } from "@/utilities/fetchApi";
import {
    HeartPulse, Plus, Search, User, Phone, ShieldAlert,
    Activity, AlertTriangle, Baby, Pill, FileEdit, Trash2,
    Calendar, Droplet, UserCheck, X, HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { t, locale } = useI18n();
const pharmacyStore = usePharmacyStore();
const toastStore = useToastStore();

const showHelp = ref(false);

const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'الملف الصحي والبيانات الحيوية' : 'Health Record & Vital Details',
            icon: HeartPulse,
            color: 'rgba(225, 29, 72, 0.12)',
            iconColor: '#e11d48',
            steps: [
                {
                    title: isAr ? 'البيانات الأساسية' : 'General Information',
                    desc: isAr ? 'تسجيل اسم المريض، الرقم القومي، تاريخ الميلاد، فصيلة الدم، والوزن.' : 'Record patient name, national ID, birth date, blood type, and weight.'
                },
                {
                    title: isAr ? 'الأمراض المزمنة والأدوية المستمرة' : 'Chronic Conditions & Daily Meds',
                    desc: isAr ? 'توثيق الأمراض المزمنة (الضغط، السكري...) وقائمة الأدوية المعتادة للمريض.' : 'Log ongoing conditions (hypertension, diabetes) and baseline prescriptions.'
                }
            ]
        },
        {
            title: isAr ? 'الحساسيات والتحذيرات السريرية' : 'Allergies & Clinical Safety Alerts',
            icon: ShieldAlert,
            color: 'rgba(217, 119, 6, 0.12)',
            iconColor: '#d97706',
            steps: [
                {
                    title: isAr ? 'الحساسيات الدوائية' : 'Drug Allergies',
                    desc: isAr ? 'تسجيل المواد الفعالة التي يتحسس منها المريض لتفعيل التنبيه التلقائي أثناء البيع.' : 'Record allergen active ingredients to trigger popups during cashier checkout.'
                },
                {
                    title: isAr ? 'حالات الحمل والرضاعة' : 'Pregnancy & Lactation',
                    desc: isAr ? 'تفعيل تحذيرات الحمل والرضاعة لتفادي صرف أدوية تشكل خطورة (Contraindications).' : 'Flag pregnancy/lactation to prevent dispensing high-risk contraindicated drugs.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'عند اختيار ملف المريض في شاشة البيع (POS)، يقوم النظام بفحص التفاعلات الدوائية والحساسية تلقائياً.',
        'تأكد من تسجيل رقم هاتف جهة الطوارئ للرجوع إليها في الحالات الحرجة.',
        'يمكنك تعديل الملف الطبي وسجل الأمراض في أي وقت بالضغط على أيقونة التعديل في بطاقة المريض.'
    ] : [
        'Linking a patient profile during checkout triggers automated drug-allergy and contraindication screening.',
        'Always record emergency contact info for urgent clinical communication.',
        'Update chronic conditions and current medications easily via the card edit button.'
    ];
});

const searchQuery = ref("");
const customers = ref([]);
const showModal = ref(false);
const isEditing = ref(false);
const selectedProfileId = ref(null);

const form = ref({
    customerId: null,
    patientName: "",
    nationalId: "",
    dateOfBirth: "",
    gender: "Male",
    bloodGroup: "",
    weightKg: null,
    knownAllergies: "",
    chronicDiseases: "",
    currentMedications: "",
    medicalNotes: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    isPregnant: false,
    isLactating: false
});

onMounted(async () => {
    pharmacyStore.searchPatientProfiles();
    try {
        const res = await apiGet("/receivables/customers");
        customers.value = res.data || [];
    } catch (e) {
        console.error("Error loading customers", e);
    }
});

const handleSearch = () => {
    pharmacyStore.searchPatientProfiles(searchQuery.value);
};

const openCreateModal = () => {
    isEditing.value = false;
    selectedProfileId.value = null;
    form.value = {
        customerId: null,
        patientName: "",
        nationalId: "",
        dateOfBirth: "",
        gender: "Male",
        bloodGroup: "",
        weightKg: null,
        knownAllergies: "",
        chronicDiseases: "",
        currentMedications: "",
        medicalNotes: "",
        emergencyContactName: "",
        emergencyContactPhone: "",
        isPregnant: false,
        isLactating: false
    };
    showModal.value = true;
};

const openEditModal = (p) => {
    isEditing.value = true;
    selectedProfileId.value = p.id;
    form.value = {
        customerId: p.customerId,
        patientName: p.patientName,
        nationalId: p.nationalId || "",
        dateOfBirth: p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : "",
        gender: p.gender || "Male",
        bloodGroup: p.bloodGroup || "",
        weightKg: p.weightKg || null,
        knownAllergies: p.knownAllergies || "",
        chronicDiseases: p.chronicDiseases || "",
        currentMedications: p.currentMedications || "",
        medicalNotes: p.medicalNotes || "",
        emergencyContactName: p.emergencyContactName || "",
        emergencyContactPhone: p.emergencyContactPhone || "",
        isPregnant: !!p.isPregnant,
        isLactating: !!p.isLactating
    };
    showModal.value = true;
};

const handleSave = async () => {
    if (!form.value.customerId) {
        toastStore.addWarningToast("يرجى اختيار العميل المسجل بالمتجر");
        return;
    }
    if (!form.value.patientName.trim()) {
        toastStore.addWarningToast("يرجى إدخال اسم المريض");
        return;
    }

    try {
        if (isEditing.value) {
            await pharmacyStore.updatePatientProfile(selectedProfileId.value, form.value);
            toastStore.addSuccessToast("تم تحديث الملف الطبي للمريض بنجاح");
        } else {
            await pharmacyStore.createPatientProfile(form.value);
            toastStore.addSuccessToast("تم إنشاء الملف الطبي للمريض بنجاح");
        }
        showModal.value = false;
    } catch (e) {
        toastStore.addErrorToast("فشل حفظ الملف الطبي");
    }
};

const handleDelete = async (id) => {
    if (!confirm("هل أنت متأكد من رغبتك في حذف هذا الملف الطبي؟")) return;
    try {
        await pharmacyStore.deletePatientProfile(id);
        toastStore.addSuccessToast("تم حذف الملف الطبي بنجاح");
    } catch (e) {
        toastStore.addErrorToast("فشل حذف الملف الطبي");
    }
};

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
</script>

<template>
    <div class="patients-page p-6 max-w-7xl mx-auto space-y-6">
        <!-- Header -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <div class="flex items-center gap-3">
                <div class="p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl">
                    <HeartPulse class="w-7 h-7" />
                </div>
                <div>
                    <h1 class="text-2xl font-bold text-slate-900 dark:text-white">{{ $t('pharmacy.patientProfiles.title') }}</h1>
                    <p class="text-sm text-slate-500 dark:text-slate-400">{{ $t('pharmacy.patientProfiles.subtitle') }}</p>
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

                <button
                    @click="openCreateModal"
                    class="flex items-center justify-center gap-2 px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-sm transition-all cursor-pointer"
                >
                    <Plus class="w-5 h-5" />
                    <span>{{ $t('pharmacy.patientProfiles.newPatient') }}</span>
                </button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'دليل الملفات الطبية للمرضى' : 'Patient Health Profiles Guide'"
            :page-subtitle="locale === 'ar' ? 'إدارة السجل الطبي، فحص الحساسيات الدوائية، والتحذيرات السريرية' : 'Manage clinical health records, drug allergy screening, and contraindication flags'"
            :page-icon="HeartPulse"
            header-gradient="linear-gradient(135deg, #101828 0%, #e11d48 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />

        <!-- Search Bar -->
        <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-3 shadow-xs">
            <div class="relative flex-1">
                <Search class="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
                <input
                    v-model="searchQuery"
                    @keyup.enter="handleSearch"
                    type="text"
                    :placeholder="$t('pharmacy.patientProfiles.searchPlaceholder')"
                    class="w-full ps-10 pe-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
            </div>
            <button
                @click="handleSearch"
                class="px-5 py-2 bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-bold rounded-xl cursor-pointer"
            >
                {{ $t('common.search') }}
            </button>
        </div>

        <!-- Patients Cards Grid -->
        <div v-if="pharmacyStore.loading" class="p-12 text-center text-slate-500 bg-white dark:bg-slate-800 rounded-2xl font-bold text-xs">
            {{ $t('common.loading') }}
        </div>
        <div v-else-if="!pharmacyStore.patientProfiles.length" class="p-12 text-center text-slate-400 space-y-3 bg-white dark:bg-slate-800 rounded-2xl">
            <HeartPulse class="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
            <p class="font-bold text-xs">{{ $t('common.noResults') }}</p>
        </div>
        <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div
                v-for="p in pharmacyStore.patientProfiles"
                :key="p.id"
                class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-4 hover:shadow-md transition-shadow relative"
            >
                <!-- Top Info -->
                <div class="flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3">
                        <div class="w-11 h-11 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl flex items-center justify-center font-bold text-base">
                            {{ p.patientName?.slice(0, 1) || 'P' }}
                        </div>
                        <div>
                            <h3 class="font-bold text-slate-900 dark:text-white text-sm">{{ p.patientName }}</h3>
                            <div class="text-xs text-slate-400 flex items-center gap-2">
                                <span>{{ p.customerName }}</span>
                                <span v-if="p.customerPhone" dir="ltr">• {{ p.customerPhone }}</span>
                            </div>
                        </div>
                    </div>
                    <span
                        v-if="p.bloodGroup"
                        class="px-2.5 py-1 bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300 font-mono font-bold text-xs rounded-lg border border-red-200 dark:border-red-800"
                    >
                        {{ p.bloodGroup }}
                    </span>
                </div>

                <!-- Badges / Alerts -->
                <div class="space-y-2 text-xs">
                    <!-- Allergies Alert -->
                    <div v-if="p.knownAllergies" class="p-2.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 rounded-xl flex items-start gap-2">
                        <ShieldAlert class="w-4 h-4 text-rose-600 dark:text-rose-400 flex-shrink-0 mt-0.5" />
                        <div>
                            <strong class="text-rose-700 dark:text-rose-300">{{ $t('pharmacy.patientProfiles.allergies') }}:</strong>
                            <span class="text-rose-600 dark:text-rose-400 ms-1">{{ p.knownAllergies }}</span>
                        </div>
                    </div>

                    <!-- Chronic Diseases -->
                    <div v-if="p.chronicDiseases" class="p-2.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl flex items-start gap-2">
                        <Activity class="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                        <div>
                            <strong class="text-amber-700 dark:text-amber-300">{{ $t('pharmacy.patientProfiles.chronicConditions') }}:</strong>
                            <span class="text-amber-600 dark:text-amber-400 ms-1">{{ p.chronicDiseases }}</span>
                        </div>
                    </div>

                    <!-- Pregnancy / Lactation -->
                    <div v-if="p.isPregnant || p.isLactating" class="flex gap-2">
                        <span v-if="p.isPregnant" class="px-2 py-1 bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 rounded font-bold text-[11px] flex items-center gap-1">
                            <Baby class="w-3.5 h-3.5" /> Pregnant
                        </span>
                        <span v-if="p.isLactating" class="px-2 py-1 bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300 rounded font-bold text-[11px] flex items-center gap-1">
                            <Droplet class="w-3.5 h-3.5" /> Lactating
                        </span>
                    </div>

                    <!-- Current Medications -->
                    <div v-if="p.currentMedications" class="text-slate-600 dark:text-slate-300 text-[11px]">
                        <strong>{{ $t('pharmacy.prescriptions.medicines') }}:</strong> {{ p.currentMedications }}
                    </div>
                </div>

                <!-- Emergency Contact & Actions -->
                <div class="pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs">
                    <div class="text-slate-400 text-[11px]">
                        <span v-if="p.emergencyContactPhone">SOS: {{ p.emergencyContactName }} ({{ p.emergencyContactPhone }})</span>
                        <span v-else>ID: {{ p.nationalId || '—' }}</span>
                    </div>
                    <div class="flex items-center gap-2">
                        <button
                            @click="openEditModal(p)"
                            class="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                            :title="$t('common.edit')"
                        >
                            <FileEdit class="w-4 h-4" />
                        </button>
                        <button
                            @click="handleDelete(p.id)"
                            class="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                            :title="$t('common.delete')"
                        >
                            <Trash2 class="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- ════════════════ MODAL (Ultra-Modern Luxury) ════════════════ -->
        <div v-if="showModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md animate-fade-in" @click.self="showModal = false">
            <div class="bg-surface-0 dark:bg-surface-900 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl border border-surface-200 dark:border-surface-750 overflow-hidden">
                <div class="p-5 border-b border-surface-100 dark:border-surface-800 flex items-center justify-between">
                    <div class="flex items-center gap-3">
                        <div class="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-lg shadow-rose-500/20">
                            <HeartPulse :size="22" />
                        </div>
                        <div>
                            <h3 class="font-extrabold text-base text-surface-900 dark:text-surface-50">{{ isEditing ? (locale === 'ar' ? 'تعديل الملف الطبي للمريض' : 'Edit Patient Profile') : (locale === 'ar' ? 'إنشاء ملف طبي جديد' : 'New Patient Profile') }}</h3>
                            <p class="text-xs text-surface-500">{{ $t('pharmacy.patientProfiles.subtitle') }}</p>
                        </div>
                    </div>
                    <button @click="showModal = false" class="p-2 text-surface-400 hover:text-surface-600 rounded-xl hover:bg-surface-100 dark:hover:bg-surface-800 cursor-pointer">
                        <X :size="20" />
                    </button>
                </div>

                <div class="p-6 overflow-y-auto space-y-4 flex-1">
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ $t('pharmacy.prescriptions.patientCustomer') }} *</label>
                            <Select
                                v-model="form.customerId"
                                :disabled="isEditing"
                                :options="customers"
                                optionLabel="name"
                                optionValue="id"
                                filter
                                fluid
                                :placeholder="$t('pharmacy.prescriptions.selectPatientPlaceholder')"
                            >
                                <template #option="{ option }">
                                    <div class="flex items-center justify-between w-full">
                                        <span class="font-bold text-xs">{{ option.name }}</span>
                                        <span v-if="option.phone" class="font-mono text-xs text-surface-500" dir="ltr">{{ option.phone }}</span>
                                    </div>
                                </template>
                            </Select>
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ $t('common.name') }} *</label>
                            <input
                                v-model="form.patientName"
                                type="text"
                                :placeholder="$t('common.name')"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">National ID</label>
                            <input
                                v-model="form.nationalId"
                                type="text"
                                placeholder="14 digits"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs font-mono outline-none"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">Blood Group</label>
                            <Select
                                v-model="form.bloodGroup"
                                :options="[{ label: 'None', value: '' }, ...bloodGroups.map(bg => ({ label: bg, value: bg }))]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                placeholder="Blood Group"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ $t('common.type') }}</label>
                            <Select
                                v-model="form.gender"
                                :options="[
                                    { label: 'Male', value: 'Male' },
                                    { label: 'Female', value: 'Female' }
                                ]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                placeholder="Gender"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ $t('common.date') }}</label>
                            <input
                                v-model="form.dateOfBirth"
                                type="date"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                            />
                        </div>
                    </div>

                    <!-- Medical Critical Alerts -->
                    <div class="space-y-3 pt-2">
                        <div class="p-3 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-850">
                            <label class="block text-xs font-black text-rose-700 dark:text-rose-400 mb-1.5 flex items-center gap-1.5">
                                <AlertTriangle :size="14" />
                                <span>{{ $t('pharmacy.patientProfiles.allergiesWarning') }}</span>
                            </label>
                            <input
                                v-model="form.knownAllergies"
                                type="text"
                                placeholder="e.g. Penicillin, Aspirin, Sulfa..."
                                class="w-full p-2.5 bg-surface-0 dark:bg-surface-900 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-bold text-rose-800 dark:text-rose-200 outline-none"
                            />
                        </div>

                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ $t('pharmacy.patientProfiles.chronicConditions') }}</label>
                            <input
                                v-model="form.chronicDiseases"
                                type="text"
                                placeholder="e.g. Hypertension, Diabetes..."
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                            />
                        </div>

                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ $t('pharmacy.prescriptions.prescribedMedicinesList') }}</label>
                            <input
                                v-model="form.currentMedications"
                                type="text"
                                placeholder="e.g. Glucophage 1000, Concor 5..."
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                            />
                        </div>
                    </div>

                    <!-- Female specific -->
                    <div v-if="form.gender === 'Female'" class="p-3.5 bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 rounded-2xl flex items-center gap-6">
                        <label class="flex items-center gap-2 text-xs font-bold text-purple-900 dark:text-purple-300 cursor-pointer">
                            <input v-model="form.isPregnant" type="checkbox" class="w-4 h-4 rounded text-purple-600" />
                            <span>Pregnant</span>
                        </label>
                        <label class="flex items-center gap-2 text-xs font-bold text-purple-900 dark:text-purple-300 cursor-pointer">
                            <input v-model="form.isLactating" type="checkbox" class="w-4 h-4 rounded text-purple-600" />
                            <span>Lactating</span>
                        </label>
                    </div>

                    <!-- Emergency Contact -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">Emergency Contact</label>
                            <input
                                v-model="form.emergencyContactName"
                                type="text"
                                placeholder="Name"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs outline-none"
                            />
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-surface-700 dark:text-surface-300 mb-1">{{ $t('pharmacy.prescriptions.phone') }}</label>
                            <input
                                v-model="form.emergencyContactPhone"
                                type="text"
                                placeholder="01XXXXXXXXX"
                                class="w-full p-2.5 bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-700 rounded-xl text-xs font-mono outline-none"
                            />
                        </div>
                    </div>
                </div>

                <div class="p-4 border-t border-surface-100 dark:border-surface-800 flex justify-end gap-2 bg-surface-50/50 dark:bg-surface-900">
                    <button @click="showModal = false" class="px-4 py-2 text-surface-600 text-xs font-bold hover:bg-surface-100 dark:hover:bg-surface-800 rounded-xl cursor-pointer">{{ $t('common.cancel') }}</button>
                    <button @click="handleSave" class="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold rounded-xl text-xs shadow-md shadow-rose-600/20 cursor-pointer">
                        {{ isEditing ? $t('common.save') : $t('pharmacy.patientProfiles.newPatient') }}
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
