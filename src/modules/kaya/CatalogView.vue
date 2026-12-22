<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { FolderTree, Pencil, Plus, Trash2 } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import TabBar from "@/shared/TabBar.vue";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import { useT } from "@/shared/kit";
import { apiDelete, apiGet, apiPost, apiPut } from "@/utilities/fetchApi";
import { resolveAssetUrl } from "@/utilities/functions";
import { useAuthStore } from "@/stores/base/authStore";
import { useConfirmStore } from "@/stores/base/confirmStore";

const auth = useAuthStore();
const confirm = useConfirmStore();
const { t } = useT();
const tab = ref("items");
const table = ref();
const tree = ref([]);
const units = ref([]);
const f = reactive({ categoryId: null });
const loadTree = async () => (tree.value = (await apiGet("/categories", { params: { includeInactive: true } })).data);
onMounted(async () => { loadTree(); units.value = (await apiGet("/units")).data; });
const flat = computed(() => tree.value.flatMap((c) => [{ value: c.id, label: c.name }, ...c.children.map((s) => ({ value: s.id, label: `${c.name} / ${s.name}` }))]));

const columns = computed(() => [
    { field: "imageUrl", header: t("الصورة", "Image"), value: (r) => (r.imageUrl ? "✓" : "—") }, { field: "name", header: t("الصنف", "Item"), sort: "name" },
    { field: "categoryName", header: t("التصنيف", "Category"), value: (r) => [r.parentCategoryName, r.categoryName].filter(Boolean).join(" / ") }, { field: "unitName", header: t("الوحدة", "Unit") },
    ...(auth.canViewCosts ? [{ field: "defaultCost", header: t("التكلفة الافتراضية", "Default cost"), type: "money" }] : []),
    { field: "defaultPrice", header: t("سعر البيع الافتراضي", "Default price"), type: "money", sort: "price" }, { field: "isActive", header: t("نشط", "Active"), value: (r) => (r.isActive ? "✓" : "—") },
]);
const item = ref(null);
const showItem = ref(false);
const itemFields = computed(() => [
    { key: "name", label: t("اسم الصنف", "Item name"), required: true }, { key: "categoryId", label: t("التصنيف", "Category"), type: "select", options: flat.value, required: true },
    ...(auth.canViewCosts ? [{ key: "defaultCost", label: t("تكلفة التأجير الافتراضية", "Default cost"), type: "currency", min: 0 }] : []),
    { key: "defaultPrice", label: t("سعر البيع الافتراضي", "Default price"), type: "currency", min: 0, default: 0 },
    { key: "unitId", label: t("الوحدة", "Unit"), type: "select", options: units.value.map((u) => ({ value: u.id, label: u.name })) }, { key: "imageUrl", label: t("صورة", "Image"), type: "file", folder: "items" },
    { key: "description", label: t("الوصف", "Description"), type: "longtext" }, { key: "isActive", label: t("نشط", "Active"), type: "checkbox", default: true },
]);
const saveItem = async (form) => { await (item.value ? apiPut(`/catalog-items/${item.value.id}`, form) : apiPost("/catalog-items", form)); table.value.reload(); };
const removeItem = (row) => confirm.confirmDelete({ itemName: row.name, onConfirm: async () => { await apiDelete(`/catalog-items/${row.id}`); table.value.reload(); } });

const cat = ref(null);
const showCat = ref(false);
const catFields = computed(() => [
    { key: "name", label: t("الاسم", "Name"), required: true }, { key: "nameEn", label: t("الاسم بالإنجليزية", "English name") },
    { key: "parentId", label: t("تصنيف رئيسي", "Main category"), type: "select", placeholder: t("بدون (تصنيف رئيسي)", "None (main category)"), options: tree.value.filter((c) => c.id !== cat.value?.id).map((c) => ({ value: c.id, label: c.name })) },
    { key: "sortOrder", label: t("الترتيب", "Order"), type: "number", default: 0 }, { key: "isActive", label: t("نشط", "Active"), type: "checkbox", default: true },
]);
const saveCat = async (form) => { await (cat.value?.id ? apiPut(`/categories/${cat.value.id}`, form) : apiPost("/categories", form)); await loadTree(); };
const removeCat = (row) => confirm.confirmDelete({ itemName: row.name, onConfirm: async () => { await apiDelete(`/categories/${row.id}`); await loadTree(); } });
</script>

<template>
    <PageShell :title="t('دليل الأصناف والتصنيفات', 'Item Catalog & Categories')" :icon="FolderTree" :subtitle="t('أصناف تُستخدم لملء بنود الفعاليات بسرعة، وليست مخزوناً', 'Presets for event items, not stock')">
        <template #actions><Button v-if="auth.can('/catalog', 'create')" @click="tab === 'items' ? ((item = null), (showItem = true)) : ((cat = null), (showCat = true))"><Plus :size="18" />{{ tab === "items" ? t("صنف جديد", "New item") : t("تصنيف جديد", "New category") }}</Button></template>
        <TabBar v-model="tab" :tabs="[{ key: 'items', label: t('الأصناف', 'Items') }, { key: 'categories', label: t('التصنيفات', 'Categories') }]" />
        <DataView v-if="tab === 'items'" ref="table" url="/catalog-items" :columns="columns" entity="CatalogItem" cfFilter :filters="f" :name="t('الأصناف', 'Items')">
            <template #filters><div class="w-56"><Select v-model="f.categoryId" :options="flat" optionLabel="label" optionValue="value" filter :placeholder="t('كل التصنيفات', 'All categories')" fluid /></div></template>
            <template #cell-imageUrl="{ row }"><img v-if="row.imageUrl" :src="resolveAssetUrl(row.imageUrl)" alt="" class="h-9 w-12 object-cover rounded" loading="lazy"><span v-else>—</span></template>
            <template #row="{ row }">
                <Button v-if="auth.can('/catalog', 'edit')" text size="small" :aria-label="t('تعديل', 'Edit')" @click="item = row; showItem = true"><Pencil :size="16" /></Button>
                <Button v-if="auth.can('/catalog', 'delete')" text size="small" :aria-label="t('حذف', 'Delete')" @click="removeItem(row)"><Trash2 :size="16" class="text-red-500" /></Button>
            </template>
        </DataView>
        <div v-else class="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
            <section v-for="c in tree" :key="c.id" class="content-card p-4 text-sm" :class="{ 'opacity-60': !c.isActive }">
                <div v-for="(row, i) in [c, ...c.children]" :key="row.id" class="flex items-center gap-1 py-1" :class="i ? 'ps-4' : 'font-bold text-base'">
                    <span class="flex-1">{{ row.name }}<span v-if="!row.isActive" class="text-surface-500"> ({{ t("غير نشط", "inactive") }})</span></span>
                    <Button v-if="!i && auth.can('/catalog', 'create')" text size="small" :aria-label="t('تصنيف فرعي', 'Sub-category')" @click="cat = { parentId: c.id }; showCat = true"><Plus :size="15" /></Button>
                    <Button v-if="auth.can('/catalog', 'edit')" text size="small" :aria-label="t('تعديل', 'Edit')" @click="cat = row; showCat = true"><Pencil :size="14" /></Button>
                    <Button v-if="auth.can('/catalog', 'delete')" text size="small" :aria-label="t('حذف', 'Delete')" @click="removeCat(row)"><Trash2 :size="14" class="text-red-500" /></Button>
                </div>
            </section>
        </div>
        <EntityForm v-model:visible="showItem" :title="item ? t('تعديل الصنف', 'Edit item') : t('صنف جديد', 'New item')" :fields="itemFields" entity="CatalogItem" :initial="item ?? { categoryId: f.categoryId }" :save="saveItem" />
        <EntityForm v-model:visible="showCat" :title="cat?.id ? t('تعديل التصنيف', 'Edit category') : t('تصنيف جديد', 'New category')" :fields="catFields" entity="Category" :initial="cat ?? {}" :save="saveCat" width="560px" />
    </PageShell>
</template>
