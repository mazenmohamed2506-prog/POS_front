<script setup>
/**
 * Server-paged table: search, sort, optional columns (custom fields included), custom-field filter, Excel and PDF.
 * Column: { field, header, type: money|number|date|datetime, map, value(row), sort, off }. Slot `cell-<field>` overrides a cell.
 * Pass `rows` instead of `url` for data that is already loaded in full.
 */
import { computed, onMounted, ref, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";
import { Columns3, FileDown, Printer, Search } from "lucide-vue-next";
import FieldInput from "./FieldInput.vue";
import { apiGet } from "@/utilities/fetchApi";
import { cellValue, customFields, exportExcel, exportPdf, fieldLabel, severityOf, showError, useT } from "./kit";

const props = defineProps({
    url: String,
    rows: Array,
    columns: { type: Array, required: true },
    entity: String,
    cfFilter: Boolean,
    filters: { type: Object, default: () => ({}) },
    name: { type: String, default: "export" },
    noSearch: Boolean,
    clickable: Boolean,
    selectable: Boolean,
    empty: String,
});
const emit = defineEmits(["open", "loaded"]);
const selection = defineModel("selection", { type: Array, default: () => [] });
const { t } = useT();

const items = ref([]);
const total = ref(0);
const loading = ref(false);
const page = ref(1);
const size = ref(20);
const search = ref("");
const sort = ref({ field: null, desc: false });
const defs = ref([]);
const cfKey = ref(null);
const cfValue = ref(null);

const all = computed(() => [
    ...props.columns.filter((c) => c.header),
    ...defs.value.map((d) => ({ field: `cf_${d.key}`, header: fieldLabel(d), cf: d, off: !d.showInList })),
]);
const storeKey = computed(() => `cols:${props.name}`);
const chosen = ref(null);
const visibleFields = computed({
    get: () => chosen.value ?? all.value.filter((c) => !c.off).map((c) => c.field),
    set: (v) => { chosen.value = v; localStorage.setItem(storeKey.value, JSON.stringify(v)); },
});
const cols = computed(() => all.value.filter((c) => visibleFields.value.includes(c.field)));
const filterDefs = computed(() => defs.value.filter((d) => !["file", "longtext", "date", "datetime"].includes(d.fieldType)));
const cfDef = computed(() => defs.value.find((d) => d.key === cfKey.value));

function params() {
    const p = { search: search.value || undefined, sortBy: sort.value.field || undefined, sortDesc: sort.value.desc || undefined };
    for (const [k, v] of Object.entries(props.filters)) if (v !== null && v !== undefined && v !== "" && v !== false) p[k] = v;
    if (cfKey.value && cfValue.value !== null && cfValue.value !== "") p[`cf[${cfKey.value}]`] = cfValue.value;
    return p;
}

let turn = 0;
async function load() {
    if (!props.url) return;
    const mine = ++turn;
    loading.value = true;
    try {
        const { data } = await apiGet(props.url, { params: { ...params(), page: page.value, pageSize: size.value } });
        if (mine !== turn) return;
        items.value = data.items;
        total.value = data.totalCount;
        selection.value = [];
        emit("loaded", data);
    } catch {
        if (mine === turn) items.value = [];
    } finally {
        if (mine === turn) loading.value = false;
    }
}
const restart = () => { page.value = 1; load(); };
const typed = useDebounceFn(restart, 350);
watch(() => [props.url, JSON.stringify(props.filters)], restart);
watch(cfKey, () => { const had = cfValue.value !== null; cfValue.value = null; if (had) restart(); });
watch(cfValue, typed);
onMounted(async () => {
    try { chosen.value = JSON.parse(localStorage.getItem(storeKey.value)); } catch { /* keep defaults */ }
    load();
    if (props.entity) defs.value = await customFields(props.entity).catch(() => []);
});

const local = computed(() => {
    const q = search.value.trim().toLowerCase();
    return !q ? props.rows : props.rows.filter((r) => all.value.some((c) => String(cellValue(c, r)).toLowerCase().includes(q)));
});
const data = computed(() => (props.rows ? local.value : items.value));

const exporting = ref(false);
async function exportAs(kind) {
    exporting.value = true;
    try {
        let rows = props.rows ? local.value : [];
        if (props.url) {
            for (let p = 1, pages = 1; p <= pages; p++) {
                const { data: d } = await apiGet(props.url, { params: { ...params(), page: p, pageSize: 200 } });
                rows = rows.concat(d.items);
                pages = d.totalPages;
            }
        }
        await (kind === "excel" ? exportExcel : exportPdf)(props.name, cols.value, rows);
    } catch (err) {
        showError(err);
    } finally {
        exporting.value = false;
    }
}
defineExpose({ reload: load });
</script>

<template>
    <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center gap-2">
            <div v-if="!noSearch" class="relative w-full sm:w-64">
                <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                <InputText v-model="search" class="ps-9 w-full" :placeholder="t('بحث...', 'Search...')" :aria-label="t('بحث', 'Search')" @update:modelValue="typed" />
            </div>
            <slot name="filters" />
            <template v-if="cfFilter && filterDefs.length">
                <div class="w-44"><Select v-model="cfKey" :options="filterDefs.map((d) => ({ value: d.key, label: fieldLabel(d) }))" optionLabel="label" optionValue="value" :placeholder="t('فلترة بحقل مخصص', 'Custom field filter')" fluid /></div>
                <div v-if="cfDef" class="w-44">
                    <Select v-if="cfDef.fieldType === 'checkbox'" v-model="cfValue" :options="[{ label: t('نعم', 'Yes'), value: 'true' }, { label: t('لا', 'No'), value: 'false' }]" optionLabel="label" optionValue="value" fluid />
                    <FieldInput v-else v-model="cfValue" :type="cfDef.fieldType === 'multiselect' ? 'select' : cfDef.fieldType === 'link' ? 'number' : cfDef.fieldType" :options="cfDef.options" />
                </div>
            </template>
            <div class="ms-auto flex items-center gap-1.5">
                <slot name="actions" />
                <MultiSelect v-model="visibleFields" :options="all" optionLabel="header" optionValue="field" class="w-32">
                    <template #value><span class="inline-flex items-center gap-1.5 text-sm"><Columns3 :size="15" />{{ t("الأعمدة", "Columns") }}</span></template>
                </MultiSelect>
                <SecondaryButton size="small" :disabled="exporting" @click="exportAs('excel')"><FileDown :size="15" />Excel</SecondaryButton>
                <SecondaryButton size="small" :disabled="exporting" @click="exportAs('pdf')"><Printer :size="15" />PDF</SecondaryButton>
            </div>
        </div>

        <div class="overflow-x-auto rounded-lg border border-surface-200 dark:border-surface-700" :class="{ 'opacity-60': loading }">
            <table class="w-full text-sm">
                <thead class="bg-surface-100 dark:bg-surface-800 text-surface-600 dark:text-surface-300">
                    <tr>
                        <th v-if="selectable" class="p-3 w-10"><Checkbox :modelValue="data.length > 0 && selection.length === data.length" binary @update:modelValue="(v) => (selection = v ? data.map((r) => r.id) : [])" /></th>
                        <th v-for="c in cols" :key="c.field" class="p-3 text-start font-bold whitespace-nowrap">
                            <button v-if="c.sort && url" type="button" class="font-bold cursor-pointer hover:text-primary" @click="sort = { field: c.sort, desc: sort.field === c.sort && !sort.desc }; restart()">
                                {{ c.header }} {{ sort.field === c.sort ? (sort.desc ? "↓" : "↑") : "↕" }}
                            </button>
                            <template v-else>{{ c.header }}</template>
                        </th>
                        <th v-if="$slots.row" class="p-3 w-px"></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="(row, i) in data" :key="row.id ?? i" class="border-t border-surface-200 dark:border-surface-700" :class="clickable ? 'cursor-pointer hover:bg-surface-50 dark:hover:bg-surface-800/60' : ''" @click="clickable && emit('open', row)">
                        <td v-if="selectable" class="p-3" @click.stop><Checkbox :modelValue="selection.includes(row.id)" binary @update:modelValue="(v) => (selection = v ? [...selection, row.id] : selection.filter((x) => x !== row.id))" /></td>
                        <td v-for="c in cols" :key="c.field" class="p-3 align-middle" :class="{ 'whitespace-nowrap tabular-nums': c.type }">
                            <slot :name="`cell-${c.field}`" :row="row">
                                <Tag v-if="c.map && c.map[row[c.field]]?.[2]" :value="cellValue(c, row)" :severity="severityOf(c.map, row[c.field])" />
                                <template v-else>{{ cellValue(c, row) }}</template>
                            </slot>
                        </td>
                        <td v-if="$slots.row" class="p-2 whitespace-nowrap text-end" @click.stop><slot name="row" :row="row" /></td>
                    </tr>
                    <tr v-if="!data.length"><td :colspan="cols.length + 2" class="p-8 text-center text-surface-500">{{ loading ? t("جاري التحميل...", "Loading...") : empty || t("لا توجد بيانات", "No records") }}</td></tr>
                </tbody>
            </table>
        </div>

        <div v-if="url && total > 0" class="flex items-center justify-between gap-2 text-sm text-surface-500">
            <span>{{ t("الإجمالي", "Total") }}: {{ total }}</span>
            <div class="flex items-center gap-2">
                <SecondaryButton size="small" :disabled="page <= 1" @click="page--; load()">{{ t("السابق", "Previous") }}</SecondaryButton>
                <span>{{ page }} / {{ Math.max(1, Math.ceil(total / size)) }}</span>
                <SecondaryButton size="small" :disabled="page * size >= total" @click="page++; load()">{{ t("التالي", "Next") }}</SecondaryButton>
                <select v-model.number="size" class="border border-surface-300 dark:border-surface-700 rounded-md px-2 py-1 bg-transparent" :aria-label="t('عدد الصفوف', 'Rows per page')" @change="restart">
                    <option v-for="n in [20, 50, 100]" :key="n" :value="n">{{ n }}</option>
                </select>
            </div>
        </div>
    </div>
</template>
