<script setup>
import { computed, ref, watch } from "vue";
import { Plus, Trash2 } from "lucide-vue-next";
import EntityForm from "@/shared/EntityForm.vue";
import FieldInput from "@/shared/FieldInput.vue";
import { customFields, fieldLabel, LINK_URLS, showError, useT } from "@/shared/kit";
import { apiGet, apiPost, apiPut } from "@/utilities/fetchApi";

const props = defineProps({ id: Number, isClient: Boolean });
const visible = defineModel("visible", { type: Boolean });
const emit = defineEmits(["saved"]);
const { t } = useT();
const base = computed(() => (props.isClient ? "/clients" : "/suppliers"));

const ready = ref(false);
const initial = ref({});
const categories = ref([]);
const contactDefs = ref([]);
const fields = computed(() => [
    { key: "name", label: t("الاسم", "Name"), required: true },
    ...(props.isClient ? [{ key: "nameEn", label: t("الاسم بالإنجليزية", "English name") }] : []),
    { key: "phone", label: t("الهاتف", "Phone"), type: "phone" },
    { key: "email", label: t("البريد الإلكتروني", "Email"), type: "email" },
    { key: "taxNumber", label: t("الرقم الضريبي", "Tax number") },
    ...(props.isClient ? [] : [{ key: "categoryIds", label: t("ما يورّده", "Supplies"), type: "multiselect", options: categories.value, default: [] }]),
    { key: "address", label: t("العنوان", "Address"), wide: true },
    { key: "notes", label: t("ملاحظات", "Notes"), type: "longtext" },
    { key: "isActive", label: t("نشط", "Active"), type: "checkbox", default: true },
]);

watch(visible, async (open) => {
    if (!open) return (ready.value = false);
    try {
        contactDefs.value = await customFields(props.isClient ? "ClientContact" : "SupplierContact").catch(() => []);
        if (!props.isClient) {
            const { data } = await apiGet("/categories");
            categories.value = data.flatMap((c) => [{ value: c.id, label: c.name }, ...c.children.map((s) => ({ value: s.id, label: `${c.name} / ${s.name}` }))]);
        }
        const row = props.id ? (await apiGet(`${base.value}/${props.id}`)).data : { contacts: [] };
        initial.value = { ...row, categoryIds: row.categories?.map((c) => c.id) ?? [] };
        ready.value = true;
    } catch (err) {
        visible.value = false;
        if (!err.response) showError(err);
    }
});

async function save(form) {
    const contacts = form.contacts.filter((c) => c.name?.trim()).map((c) => ({ ...c, email: c.email || null }));
    await (props.id ? apiPut(`${base.value}/${props.id}`, { ...form, contacts }) : apiPost(base.value, { ...form, contacts }));
    emit("saved");
}
const setPrimary = (form, contact) => form.contacts.forEach((c) => (c.isPrimary = c === contact));
</script>

<template>
    <EntityForm v-if="ready" v-model:visible="visible" :title="id ? t('تعديل البيانات', 'Edit') : isClient ? t('عميل جديد', 'New client') : t('مورد جديد', 'New supplier')" :fields="fields" :entity="isClient ? 'Client' : 'Supplier'" :initial="initial" :save="save" width="860px">
        <template #default="{ form }">
            <section class="border-t border-surface-200 dark:border-surface-700 pt-3 flex flex-col gap-2">
                <div class="flex items-center justify-between">
                    <h3 class="font-bold text-sm">{{ t("مسؤولو التواصل", "Contacts") }}</h3>
                    <Button type="button" text size="small" @click="(form.contacts ??= []).push({ name: '', position: '', mobile: '', email: '', isPrimary: !form.contacts.length, customFields: {} })"><Plus :size="15" />{{ t("إضافة", "Add") }}</Button>
                </div>
                <div v-for="(c, i) in form.contacts" :key="i" class="grid grid-cols-2 md:grid-cols-[1fr_1fr_1fr_1fr_auto_auto] gap-2 items-center">
                    <InputText v-model="c.name" :placeholder="t('الاسم', 'Name')" fluid />
                    <InputText v-model="c.position" :placeholder="t('الوظيفة', 'Position')" fluid />
                    <InputText v-model="c.mobile" :placeholder="t('الموبايل', 'Mobile')" dir="ltr" fluid />
                    <InputText v-model="c.email" :placeholder="t('البريد', 'Email')" dir="ltr" fluid />
                    <label class="flex items-center gap-1 text-xs"><input type="radio" :checked="c.isPrimary" @change="setPrimary(form, c)" />{{ t("أساسي", "Primary") }}</label>
                    <Button type="button" text size="small" :aria-label="t('حذف', 'Remove')" @click="form.contacts.splice(i, 1)"><Trash2 :size="15" class="text-red-500" /></Button>
                    <div v-for="d in contactDefs" :key="d.id" class="flex flex-col gap-1">
                        <label class="text-xs font-bold">{{ fieldLabel(d) }}<span v-if="d.isRequired" class="text-red-500"> *</span></label>
                        <FieldInput v-model="(c.customFields ??= {})[d.key]" :type="d.fieldType" :options="d.options" :url="LINK_URLS[d.linkEntityType]" />
                    </div>
                </div>
            </section>
        </template>
    </EntityForm>
</template>
