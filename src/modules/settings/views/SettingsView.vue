<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { Settings, Building2, Coins, CalendarClock, Save } from "lucide-vue-next";
import { apiGet, apiPut } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";
import { useToastStore } from "@/stores/base/toastStore";

const { locale } = useI18n();
const ar = computed(() => locale.value === "ar");
const auth = useAuthStore();
const toast = useToastStore();

const canEdit = computed(() => auth.can("/settings", "edit"));
const loading = ref(false);
const saving = ref(false);
const error = ref("");

const form = ref({
    companyName: "",
    companyNameEn: "",
    phone: "",
    email: "",
    website: "",
    address: "",
    taxNumber: "",
    commercialRegister: "",
    logoUrl: "",
    vatPercentage: 14,
    currencyCode: "EGP",
    quotationValidityDays: 14,
    custodySettlementDays: 7,
    reminderLeadDays: 2,
});

const currencies = [
    { label: "جنيه مصري (EGP)", value: "EGP" },
    { label: "ريال سعودي (SAR)", value: "SAR" },
    { label: "درهم إماراتي (AED)", value: "AED" },
    { label: "دولار أمريكي (USD)", value: "USD" },
    { label: "يورو (EUR)", value: "EUR" },
];

const load = async () => {
    loading.value = true;
    try {
        const res = await apiGet("/Settings");
        const data = res.data || {};
        for (const key of Object.keys(form.value)) {
            if (data[key] !== undefined && data[key] !== null) form.value[key] = data[key];
        }
    } finally {
        loading.value = false;
    }
};

const save = async () => {
    error.value = "";
    if (!form.value.companyName.trim()) {
        error.value = ar.value ? "اسم الشركة مطلوب" : "Company name is required";
        return;
    }
    saving.value = true;
    try {
        const res = await apiPut("/Settings", { ...form.value }, false);
        const saved = res.data || form.value;
        auth.setCompany({ name: saved.companyName, logoUrl: saved.logoUrl || null });
        toast.addSuccessToast(ar.value ? "تم حفظ الإعدادات" : "Settings saved");
    } catch (err) {
        const data = err?.response?.data;
        error.value = data?.message || (data?.errors ? Object.values(data.errors).flat().join(" · ") : (ar.value ? "تعذر الحفظ" : "Save failed"));
    } finally {
        saving.value = false;
    }
};

onMounted(load);
</script>

<template>
    <div class="p-4 max-w-5xl mx-auto flex flex-col gap-5">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
                <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-50 flex items-center gap-2.5">
                    <Settings class="text-primary" :size="26" />
                    {{ ar ? "الإعدادات" : "Settings" }}
                </h1>
                <p class="text-sm text-surface-500 mt-1">
                    {{ ar ? "بيانات الشركة التي تظهر في عروض الأسعار والفواتير، والإعدادات المالية والتنبيهات" : "Company details shown on quotations and invoices, plus finance and reminder settings" }}
                </p>
            </div>
            <div class="flex items-center gap-2">
            <router-link to="/settings/custom-fields" class="text-sm font-bold text-primary underline">{{ ar ? "الحقول المخصصة" : "Custom fields" }}</router-link>
            <Button v-if="canEdit" :label="ar ? 'حفظ' : 'Save'" :loading="saving" :disabled="loading" @click="save">
                <template #icon><Save :size="18" /></template>
            </Button>
            </div>
        </div>

        <p v-if="error" class="text-sm text-red-500">{{ error }}</p>

        <fieldset :disabled="!canEdit || loading" class="flex flex-col gap-5">
            <!-- Company -->
            <section class="content-card p-5 flex flex-col gap-4">
                <h3 class="font-bold flex items-center gap-2"><Building2 :size="18" class="text-primary" />{{ ar ? "بيانات الشركة" : "Company" }}</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "اسم الشركة" : "Company name" }} *</label>
                        <InputText v-model="form.companyName" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "الاسم بالإنجليزية" : "Name (English)" }}</label>
                        <InputText v-model="form.companyNameEn" fluid dir="ltr" />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "الهاتف" : "Phone" }}</label>
                        <InputText v-model="form.phone" fluid dir="ltr" />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "البريد الإلكتروني" : "Email" }}</label>
                        <InputText v-model="form.email" type="email" fluid dir="ltr" />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "الموقع الإلكتروني" : "Website" }}</label>
                        <InputText v-model="form.website" fluid dir="ltr" />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "رابط الشعار" : "Logo URL" }}</label>
                        <InputText v-model="form.logoUrl" fluid dir="ltr" placeholder="https://..." />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "الرقم الضريبي" : "Tax number" }}</label>
                        <InputText v-model="form.taxNumber" fluid dir="ltr" />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "السجل التجاري" : "Commercial register" }}</label>
                        <InputText v-model="form.commercialRegister" fluid dir="ltr" />
                    </div>
                    <div class="flex flex-col gap-1.5 md:col-span-2">
                        <label class="text-sm font-bold">{{ ar ? "العنوان" : "Address" }}</label>
                        <Textarea v-model="form.address" rows="2" fluid autoResize />
                    </div>
                </div>
            </section>

            <!-- Finance -->
            <section class="content-card p-5 flex flex-col gap-4">
                <h3 class="font-bold flex items-center gap-2"><Coins :size="18" class="text-primary" />{{ ar ? "المالية" : "Finance" }}</h3>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "العملة" : "Currency" }}</label>
                        <Select v-model="form.currencyCode" :options="currencies" optionLabel="label" optionValue="value" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "نسبة ضريبة القيمة المضافة %" : "VAT %" }}</label>
                        <InputNumber v-model="form.vatPercentage" :min="0" :max="100" :maxFractionDigits="2" fluid />
                    </div>
                </div>
            </section>

            <!-- Deadlines & reminders -->
            <section class="content-card p-5 flex flex-col gap-4">
                <h3 class="font-bold flex items-center gap-2"><CalendarClock :size="18" class="text-primary" />{{ ar ? "المهل والتنبيهات" : "Deadlines & reminders" }}</h3>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "صلاحية عرض السعر (يوم)" : "Quotation validity (days)" }}</label>
                        <InputNumber v-model="form.quotationValidityDays" :min="1" :max="365" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "مهلة تسوية العهدة (يوم)" : "Custody settlement window (days)" }}</label>
                        <InputNumber v-model="form.custodySettlementDays" :min="1" :max="365" fluid />
                    </div>
                    <div class="flex flex-col gap-1.5">
                        <label class="text-sm font-bold">{{ ar ? "التنبيه قبل الموعد بـ (يوم)" : "Remind before due (days)" }}</label>
                        <InputNumber v-model="form.reminderLeadDays" :min="0" :max="60" fluid />
                    </div>
                </div>
            </section>
        </fieldset>
    </div>
</template>
