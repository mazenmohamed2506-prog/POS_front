<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ListPlus, Pencil, Plus, Trash2 } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import EntityForm from "@/shared/EntityForm.vue";
import { clearCustomFields, fieldLabel, showError, useT } from "@/shared/kit";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";
import { useConfirmStore } from "@/stores/base/confirmStore";

const auth = useAuthStore();
const confirm = useConfirmStore();
const { t } = useT();
const ENTITIES = {
    Event: ["الفعاليات", "Events"], EventLineItem: ["بنود الفعالية", "Event items"], Quotation: ["عروض الأسعار", "Quotations"], Client: ["العملاء", "Clients"], ClientContact: ["جهات اتصال العملاء", "Client contacts"],
    Supplier: ["الموردون", "Suppliers"], SupplierContact: ["جهات اتصال الموردين", "Supplier contacts"], CatalogItem: ["الأصناف", "Catalog items"], Category: ["التصنيفات", "Categories"], ClientPayment: ["مدفوعات العملاء", "Client payments"],
    SupplierPayment: ["مدفوعات الموردين", "Supplier payments"], Expense: ["المصروفات", "Expenses"], CustodyAdvance: ["العهد", "Custody advances"], CustodySpendingLine: ["مصروفات العهدة", "Advance spending"], Employee: ["الموظفون", "Employees"],
};
const TYPES = {
    text: ["نص", "Text"], longtext: ["نص طويل", "Long text"], number: ["رقم", "Number"], currency: ["مبلغ", "Currency"], date: ["تاريخ", "Date"], datetime: ["تاريخ ووقت", "Date & time"], select: ["قائمة منسدلة", "Dropdown"], multiselect: ["اختيار متعدد", "Multi-select"],
    checkbox: ["نعم / لا", "Checkbox"], phone: ["هاتف", "Phone"], email: ["بريد", "Email"], url: ["رابط", "URL"], file: ["ملف / صورة", "File / image"], link: ["ربط بسجل آخر", "Link to record"],
};
const opts = (map, keys = Object.keys(map)) => keys.map((value) => ({ value, label: t(...map[value]) }));

const entity = ref("Event");
const rows = ref([]);
const roles = ref([]);
const editing = ref(null);
const showForm = ref(false);
const load = async () => { clearCustomFields(); rows.value = (await apiGet(`/custom-fields/${entity.value}`, { params: { manage: true } })).data; };
watch(entity, load, { immediate: true });
onMounted(() => { if (auth.hasPage("/users")) apiGet("/users/roles").then((r) => (roles.value = r.data.map((x) => x.name))).catch(() => {}); });
const canEdit = computed(() => auth.can("/settings", "edit"));

const fields = computed(() => [
    { key: "labelAr", label: t("الاسم بالعربية", "Arabic label"), required: true }, { key: "labelEn", label: t("الاسم بالإنجليزية", "English label") },
    { key: "fieldType", label: t("نوع الحقل", "Type"), type: "select", options: opts(TYPES), required: true, default: "text" },
    ...(editing.value ? [] : [{ key: "key", label: t("المفتاح", "Key"), placeholder: "exhibition_area", help: t("حروف إنجليزية صغيرة وأرقام و _ (لا يتغير لاحقاً)", "Lowercase letters, digits and _; permanent"), show: (f) => !f.labelEn }]),
    { key: "optionsText", label: t("الاختيارات (كل اختيار في سطر)", "Options (one per line)"), type: "longtext", required: true, show: (f) => ["select", "multiselect"].includes(f.fieldType) },
    { key: "linkEntityType", label: t("ربط بـ", "Link to"), type: "select", options: opts(ENTITIES, ["Client", "Supplier", "Event", "Employee", "CatalogItem"]), required: true, show: (f) => f.fieldType === "link" },
    { key: "sectionName", label: t("المجموعة", "Group") }, { key: "defaultValue", label: t("القيمة الافتراضية", "Default value") }, { key: "placeholder", label: t("نص توضيحي داخل الحقل", "Placeholder") }, { key: "helpText", label: t("نص مساعد", "Help text") },
    ...(roles.value.length ? [{ key: "visibleToRoles", label: t("يظهر للأدوار", "Visible to roles"), type: "multiselect", options: roles.value, default: [], help: t("فارغ = للجميع", "Empty = everyone") }] : []),
    { key: "isRequired", label: t("إجباري", "Required"), type: "checkbox", default: false }, { key: "showInList", label: t("يظهر كعمود في الجداول", "Show as table column"), type: "checkbox", default: false },
    { key: "isHidden", label: t("مخفي", "Hidden"), type: "checkbox", default: false }, { key: "requiresViewCosts", label: t("لمن يرى التكلفة فقط", "Only with cost permission"), type: "checkbox", default: false },
]);
const open = (row) => { editing.value = row; showForm.value = true; };
async function save(form) {
    const body = { ...form, entityType: entity.value, options: (form.optionsText ?? "").split("\n").map((s) => s.trim()).filter(Boolean) };
    await (editing.value ? apiPut(`/custom-fields/${editing.value.id}`, body) : apiPost("/custom-fields", body));
    await load();
}
async function move(i, step) {
    const ids = rows.value.map((r) => r.id);
    if (!ids[i + step]) return;
    [ids[i], ids[i + step]] = [ids[i + step], ids[i]];
    await apiPut("/custom-fields/reorder", { entityType: entity.value, orderedIds: ids }, false);
    load();
}
const archive = async (row) => { await apiPatch(`/custom-fields/${row.id}/archive?archived=${!row.isArchived}`); load(); };
async function remove(row) {
    if (!(await confirm.confirmDelete({ itemName: fieldLabel(row) }))) return;
    try {
        await apiDelete(`/custom-fields/${row.id}`, {}, false);
    } catch (err) {
        if (err.response?.status !== 409) return err.response ? undefined : showError(err);
        const sure = await confirm.confirmDelete({ title: t("الحقل به بيانات محفوظة", "This field holds data"), message: t("الحذف يمسح القيم من كل السجلات نهائياً. الأرشفة تخفيه وتحتفظ بالبيانات.", "Deleting erases its values from every record. Archiving hides it and keeps them.") });
        if (!sure) return;
        await apiDelete(`/custom-fields/${row.id}?force=true`);
    }
    load();
}
</script>

<template>
    <PageShell :title="t('الحقول المخصصة', 'Custom Fields')" :icon="ListPlus" back="/settings" :subtitle="t('أضف حقولاً لأي شاشة بدون برمجة؛ تظهر في النماذج والجداول والبحث والتصدير', 'Add fields to any screen; they appear in forms, tables, filters and exports')">
        <template #actions><Button v-if="canEdit" @click="open(null)"><Plus :size="18" />{{ t("حقل جديد", "New field") }}</Button></template>
        <div class="w-64"><Select v-model="entity" :options="opts(ENTITIES)" optionLabel="label" optionValue="value" filter fluid :showClear="false" /></div>
        <div class="content-card divide-y divide-surface-200 dark:divide-surface-700">
            <div v-for="(r, i) in rows" :key="r.id" class="flex flex-wrap items-center gap-2 p-3 text-sm" :class="{ 'opacity-50': r.isArchived }">
                <template v-if="canEdit"><Button text size="small" :aria-label="t('أعلى', 'Up')" @click="move(i, -1)"><ArrowUp :size="14" /></Button><Button text size="small" :aria-label="t('أسفل', 'Down')" @click="move(i, 1)"><ArrowDown :size="14" /></Button></template>
                <b>{{ fieldLabel(r) }}</b><code class="text-xs text-surface-500">{{ r.key }}</code><Tag :value="t(...TYPES[r.fieldType])" severity="secondary" />
                <Tag v-if="r.isRequired" :value="t('إجباري', 'Required')" severity="warn" /><Tag v-if="r.isHidden" :value="t('مخفي', 'Hidden')" severity="secondary" /><Tag v-if="r.isArchived" :value="t('مؤرشف', 'Archived')" severity="contrast" />
                <span class="text-surface-500">{{ r.sectionName }}</span>
                <span v-if="canEdit" class="ms-auto">
                    <Button text size="small" :aria-label="t('تعديل', 'Edit')" @click="open(r)"><Pencil :size="15" /></Button>
                    <Button text size="small" :aria-label="r.isArchived ? t('استعادة', 'Restore') : t('أرشفة', 'Archive')" @click="archive(r)"><ArchiveRestore v-if="r.isArchived" :size="15" /><Archive v-else :size="15" /></Button>
                    <Button v-if="auth.can('/settings', 'delete')" text size="small" :aria-label="t('حذف', 'Delete')" @click="remove(r)"><Trash2 :size="15" class="text-red-500" /></Button>
                </span>
            </div>
            <p v-if="!rows.length" class="p-8 text-center text-surface-500">{{ t("لا توجد حقول مخصصة لهذا الكيان", "No custom fields yet") }}</p>
        </div>
        <EntityForm v-model:visible="showForm" :title="editing ? t('تعديل الحقل', 'Edit field') : t('حقل جديد', 'New field')" :fields="fields" :initial="editing ? { ...editing, optionsText: editing.options.join('\n') } : {}" :save="save" />
    </PageShell>
</template>
