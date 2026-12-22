<script setup>
import { computed, ref, watch } from "vue";
import { Pencil, Plus, Trash2 } from "lucide-vue-next";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import { EXPENSE_KIND, labelOf, optionsOf, useT } from "@/shared/kit";
import { apiDelete, apiGet, apiPost, apiPut } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const visible = defineModel("visible", { type: Boolean });
const emit = defineEmits(["changed"]);
const auth = useAuthStore();
const { t } = useT();
const rows = ref([]);
const editing = ref(null);
const showForm = ref(false);
const load = async () => (rows.value = (await apiGet("/expenses/categories", { params: { includeInactive: true } })).data);
watch(visible, (v) => v && load());
const refresh = async () => { await load(); emit("changed"); };
const save = async (form) => { await (editing.value ? apiPut(`/expenses/categories/${editing.value.id}`, form) : apiPost("/expenses/categories", form)); await refresh(); };
const remove = async (row) => { await apiDelete(`/expenses/categories/${row.id}`); await refresh(); };
const columns = computed(() => [
    { field: "name", header: t("الاسم", "Name") }, { field: "kind", header: t("يظهر في", "Used for"), value: (r) => (r.kind ? labelOf(EXPENSE_KIND, r.kind) : t("الكل", "Both")) },
    { field: "usageCount", header: t("الاستخدام", "Used"), type: "number" }, { field: "isActive", header: t("نشط", "Active"), value: (r) => (r.isActive ? "✓" : "—") },
]);
</script>

<template>
    <Dialog v-model:visible="visible" modal :header="t('بنود المصروفات', 'Expense categories')" :style="{ width: '680px', maxWidth: '95vw' }">
        <DataView :rows="rows" :columns="columns" :name="t('بنود المصروفات', 'Expense categories')">
            <template #actions><Button size="small" @click="editing = null; showForm = true"><Plus :size="15" />{{ t("بند", "Add") }}</Button></template>
            <template #row="{ row }">
                <Button text size="small" :aria-label="t('تعديل', 'Edit')" @click="editing = row; showForm = true"><Pencil :size="15" /></Button>
                <Button v-if="!row.usageCount && auth.can('/expenses', 'delete')" text size="small" :aria-label="t('حذف', 'Delete')" @click="remove(row)"><Trash2 :size="15" class="text-red-500" /></Button>
            </template>
        </DataView>
    </Dialog>
    <EntityForm v-model:visible="showForm" :title="t('بند مصروف', 'Expense category')" width="460px" :initial="editing ?? {}" :save="save"
        :fields="[{ key: 'name', label: t('الاسم', 'Name'), required: true }, { key: 'kind', label: t('يظهر في', 'Used for'), type: 'select', options: optionsOf(EXPENSE_KIND), placeholder: t('الكل', 'Both') }, { key: 'sortOrder', label: t('الترتيب', 'Order'), type: 'number', default: 0 }, { key: 'isActive', label: t('نشط', 'Active'), type: 'checkbox', default: true }]" />
</template>
