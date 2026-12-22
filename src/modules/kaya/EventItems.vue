<script setup>
/** Rented items of an event: cost, price, dates, status, order. */
import { computed, onMounted, ref } from "vue";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-vue-next";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import RemoteSelect from "@/shared/RemoteSelect.vue";
import { LINE_STATUS, money, optionsOf, useT } from "@/shared/kit";
import { apiDelete, apiGet, apiPost, apiPut } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";
import { useConfirmStore } from "@/stores/base/confirmStore";

const props = defineProps({ event: Object, canEdit: Boolean });
const emit = defineEmits(["changed"]);
const auth = useAuthStore();
const confirm = useConfirmStore();
const { t } = useT();
const base = `/events/${props.event.id}/items`;

const rows = ref([]);
const selected = ref([]);
const categories = ref([]);
const load = async () => { rows.value = (await apiGet(base)).data; selected.value = []; };
const changed = async () => { await load(); emit("changed"); };
onMounted(async () => {
    load();
    const { data } = await apiGet("/categories");
    categories.value = data.flatMap((c) => [{ value: c.id, label: c.name }, ...c.children.map((s) => ({ value: s.id, label: `${c.name} / ${s.name}` }))]);
});

const canMove = computed(() => (props.canEdit || auth.can("/rented-equipment", "edit")) && !props.event.isLocked && props.event.status !== "Quotation");
const columns = computed(() => [
    { field: "description", header: t("البند", "Item") }, { field: "categoryName", header: t("التصنيف", "Category") }, { field: "supplierName", header: t("المورد", "Supplier") },
    { field: "quantity", header: t("الكمية", "Qty"), type: "number" }, { field: "days", header: t("الأيام", "Days"), type: "number" },
    ...(props.event.canViewCosts ? [{ field: "unitCost", header: t("تكلفة الوحدة", "Unit cost"), type: "money" }] : []),
    { field: "unitPrice", header: t("سعر الوحدة", "Unit price"), type: "money" },
    ...(props.event.canViewCosts ? [{ field: "totalCost", header: t("إجمالي التكلفة", "Total cost"), type: "money" }] : []),
    { field: "totalPrice", header: t("إجمالي البيع", "Total price"), type: "money" },
    ...(props.event.canViewCosts ? [{ field: "profit", header: t("الربح", "Profit"), type: "money" }] : []),
    { field: "status", header: t("الحالة", "Status"), map: LINE_STATUS },
    { field: "receiveFromSupplierAt", header: t("الاستلام", "Pickup"), type: "datetime", off: true },
    { field: "deliverToSiteAt", header: t("التسليم للموقع", "Delivery"), type: "datetime", off: true },
    { field: "returnToSupplierAt", header: t("الإرجاع", "Return"), type: "datetime" },
]);

const showForm = ref(false);
const editing = ref(null);
const fields = computed(() => [
    { key: "description", label: t("الوصف", "Description"), required: true, wide: true },
    { key: "supplierId", label: t("المورد", "Supplier"), type: "link", url: "/suppliers/lookup", currentLabel: editing.value?.supplierName },
    { key: "categoryId", label: t("التصنيف", "Category"), type: "select", options: categories.value },
    { key: "quantity", label: t("الكمية", "Quantity"), type: "number", min: 0.01, required: true, default: 1 },
    { key: "days", label: t("عدد الأيام", "Days"), type: "number", min: 0.01, required: true, default: 1 },
    ...(props.event.canViewCosts ? [{ key: "unitCost", label: t("تكلفة الوحدة (المورد)", "Unit cost (supplier)"), type: "currency", min: 0, default: 0 }] : []),
    { key: "unitPrice", label: t("سعر البيع للوحدة", "Unit price (client)"), type: "currency", min: 0, required: true, default: 0 },
    { key: "receiveFromSupplierAt", label: t("استلام من المورد", "Pickup from supplier"), type: "datetime" },
    { key: "deliverToSiteAt", label: t("تسليم للموقع", "Delivery to site"), type: "datetime" },
    { key: "returnToSupplierAt", label: t("إرجاع للمورد", "Return to supplier"), type: "datetime" },
    { key: "notes", label: t("ملاحظات", "Notes"), type: "longtext" },
]);
const open = (row) => { editing.value = row; showForm.value = true; };
const save = async (form) => { await (editing.value?.id ? apiPut(`${base}/${editing.value.id}`, form) : apiPost(base, form)); await changed(); };
async function fromCatalog(form, item) {
    if (!item) return;
    const { data } = await apiGet(`/catalog-items/${item.id}`);
    Object.assign(form, { description: data.description || data.name, categoryId: data.categoryId, unitPrice: data.defaultPrice });
    if (data.defaultCost !== null) form.unitCost = data.defaultCost;
}
const remove = (row) => confirm.confirmDelete({ itemName: row.description, onConfirm: async () => { await apiDelete(`${base}/${row.id}`); await changed(); } });
async function move(row, step) {
    const ids = rows.value.map((r) => r.id);
    const i = ids.indexOf(row.id);
    if (i + step < 0 || i + step >= ids.length) return;
    [ids[i], ids[i + step]] = [ids[i + step], ids[i]];
    await apiPut(`${base}/reorder`, { orderedIds: ids }, false);
    load();
}
const setStatus = async (status) => { await apiPost(`${base}/status`, { ids: selected.value, status }); await changed(); };
const totals = computed(() => ({ cost: rows.value.reduce((s, r) => s + (r.totalCost ?? 0), 0), price: rows.value.reduce((s, r) => s + r.totalPrice, 0) }));
</script>

<template>
    <DataView v-model:selection="selected" :rows="rows" :columns="columns" entity="EventLineItem" :selectable="canMove" :name="`${event.code} - ${t('البنود', 'Items')}`" :empty="t('أضف المعدات والخدمات المطلوبة للفعالية', 'Add the equipment and services this event needs')">
        <template #filters>
            <div v-if="selected.length" class="flex items-center gap-1.5">
                <span class="text-sm">{{ selected.length }} {{ t("محدد، نقل إلى:", "selected, set to:") }}</span>
                <SecondaryButton v-for="s in optionsOf(LINE_STATUS)" :key="s.value" size="small" @click="setStatus(s.value)">{{ s.label }}</SecondaryButton>
            </div>
        </template>
        <template #actions><Button v-if="canEdit" size="small" @click="open(null)"><Plus :size="16" />{{ t("بند جديد", "Add item") }}</Button></template>
        <template v-if="canEdit" #row="{ row }">
            <Button text size="small" :aria-label="t('أعلى', 'Up')" @click="move(row, -1)"><ArrowUp :size="15" /></Button>
            <Button text size="small" :aria-label="t('أسفل', 'Down')" @click="move(row, 1)"><ArrowDown :size="15" /></Button>
            <Button text size="small" :aria-label="t('تعديل', 'Edit')" @click="open(row)"><Pencil :size="15" /></Button>
            <Button text size="small" :aria-label="t('حذف', 'Delete')" @click="remove(row)"><Trash2 :size="15" class="text-red-500" /></Button>
        </template>
    </DataView>
    <p v-if="rows.length" class="text-sm font-bold text-end">
        <span v-if="event.canViewCosts" class="me-4">{{ t("إجمالي التكلفة", "Total cost") }}: {{ money(totals.cost) }}</span>{{ t("إجمالي البيع", "Total price") }}: {{ money(totals.price) }}
    </p>
    <EntityForm v-model:visible="showForm" :title="editing ? t('تعديل البند', 'Edit item') : t('بند جديد', 'New item')" :fields="fields" entity="EventLineItem" :initial="editing ?? {}" :save="save">
        <template #default="{ form }">
            <div class="flex flex-col gap-1.5 order-first">
                <label class="text-sm font-bold">{{ t("اختيار من دليل الأصناف (اختياري)", "Fill from catalog (optional)") }}</label>
                <RemoteSelect v-model="form.catalogItemId" url="/catalog-items?isActive=true" @picked="(i) => fromCatalog(form, i)" />
            </div>
        </template>
    </EntityForm>
</template>
