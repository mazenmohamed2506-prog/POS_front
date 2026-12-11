<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";
import { Building2, ArrowRight } from "lucide-vue-next";
import { superAdminApi } from "../services/superAdminApi";
import { useToastStore } from "@/stores/base/toastStore";

const router = useRouter();
const toast = useToastStore();

const form = ref({
    name: "",
    businessName: "",
    code: "",
    subdomain: "",
    logoUrl: "",
    businessTypeKey: "events",
    adminUsername: "",
    adminPassword: "",
});
const saving = ref(false);
const error = ref("");

const toCode = (name) => name.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20);
const onNameBlur = () => {
    if (!form.value.code) form.value.code = toCode(form.value.businessName || form.value.name);
};

const submit = async () => {
    error.value = "";
    const f = form.value;
    if (!f.name.trim() || !f.code.trim() || !f.adminUsername.trim()) {
        error.value = "اسم الشركة والرمز واسم مستخدم المدير حقول مطلوبة";
        return;
    }
    if (f.adminPassword.length < 8) {
        error.value = "كلمة مرور المدير يجب ألا تقل عن 8 أحرف";
        return;
    }
    saving.value = true;
    try {
        const payload = { ...f, subdomain: f.subdomain || null, logoUrl: f.logoUrl || null, businessName: f.businessName || null };
        const res = await superAdminApi.createTenant(payload);
        toast.addSuccessToast("تم إنشاء الشركة وحساب مديرها");
        const id = res.data?.tenantId || res.data?.id;
        router.push(id ? `/admin/tenants/${id}` : "/admin/tenants");
    } catch (err) {
        error.value = err?.response?.data?.message || "تعذر إنشاء الشركة";
    } finally {
        saving.value = false;
    }
};
</script>

<template>
    <div class="flex flex-col gap-5 max-w-3xl">
        <div>
            <button type="button" class="text-sm text-surface-500 flex items-center gap-1 mb-2 hover:text-primary" @click="router.push('/admin/tenants')">
                <ArrowRight :size="14" /> الشركات
            </button>
            <h1 class="text-2xl font-bold flex items-center gap-2.5"><Building2 :size="26" class="text-primary" /> شركة جديدة</h1>
            <p class="text-sm text-surface-500 mt-1">تُنشأ الشركة بإعداداتها الافتراضية (التصنيفات والوحدات والأدوار) مع حساب مدير لها</p>
        </div>

        <section class="content-card p-5 flex flex-col gap-4">
            <h3 class="font-bold">بيانات الشركة</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">اسم الشركة *</label>
                    <InputText v-model="form.name" fluid @blur="onNameBlur" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">الاسم التجاري (إنجليزي)</label>
                    <InputText v-model="form.businessName" fluid dir="ltr" @blur="onNameBlur" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">الرمز *</label>
                    <InputText v-model="form.code" fluid dir="ltr" class="font-mono" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">النطاق الفرعي</label>
                    <InputText v-model="form.subdomain" fluid dir="ltr" />
                </div>
                <div class="flex flex-col gap-1.5 md:col-span-2">
                    <label class="text-sm font-bold">رابط الشعار</label>
                    <InputText v-model="form.logoUrl" fluid dir="ltr" placeholder="https://..." />
                </div>
            </div>
        </section>

        <section class="content-card p-5 flex flex-col gap-4">
            <h3 class="font-bold">حساب المدير</h3>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">اسم المستخدم *</label>
                    <InputText v-model="form.adminUsername" fluid dir="ltr" autocomplete="off" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">كلمة المرور * (8 أحرف على الأقل)</label>
                    <InputText v-model="form.adminPassword" type="password" fluid autocomplete="new-password" />
                </div>
            </div>
        </section>

        <p v-if="error" class="text-sm text-red-500">{{ error }}</p>
        <div class="flex gap-2">
            <Button label="إنشاء الشركة" :loading="saving" @click="submit" />
            <Button label="إلغاء" severity="secondary" text @click="router.push('/admin/tenants')" />
        </div>
    </div>
</template>
