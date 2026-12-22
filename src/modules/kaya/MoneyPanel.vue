<script setup>
/** Client payments, supplier payments or expenses; the full page, or one event's tab when `event` is set. */
import { computed, onMounted, reactive, ref } from "vue";
import { Paperclip, Plus, Printer, Tags, Undo2 } from "lucide-vue-next";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import RemoteSelect from "@/shared/RemoteSelect.vue";
import ExpenseCategories from "./ExpenseCategories.vue";
import { clientPaymentFields, expenseFields, supplierPaymentFields } from "./forms";
import { dayToApi, esc, EXPENSE_KIND, fmtDate, labelOf, METHODS, money, optionsOf, printHtml, useT } from "@/shared/kit";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { resolveAssetUrl } from "@/utilities/functions";
import { useAuthStore } from "@/stores/base/authStore";

const props = defineProps({ kind: String, event: Object });
const emit = defineEmits(["changed"]);
const auth = useAuthStore();
const { t, locale } = useT();

const conf = {
    client: { url: "/client-payments", entity: "ClientPayment", add: ["تسجيل تحصيل", "Record payment"], name: ["مدفوعات العملاء", "Client payments"] },
    supplier: { url: "/supplier-payments", entity: "SupplierPayment", add: ["دفعة لمورد", "Pay supplier"], name: ["مدفوعات الموردين", "Supplier payments"] },
    expense: { url: "/expenses", entity: "Expense", add: ["مصروف جديد", "New expense"], name: ["المصروفات التشغيلية", "Operating expenses"] },
}[props.kind];

const table = ref();
const summary = ref(null);
const categories = ref([]);
const f = reactive({ eventId: null, clientId: null, supplierId: null, kind: null, categoryId: null, method: null, range: null, hideReversed: false });
const filters = computed(() => ({
    eventId: props.event?.id ?? f.eventId, clientId: f.clientId, supplierId: f.supplierId, kind: f.kind, categoryId: f.categoryId, method: f.method, hideReversed: f.hideReversed,
    from: f.range?.[1] ? dayToApi(f.range[0]) : null, to: f.range?.[1] ? dayToApi(f.range[1]) : null,
}));
const columns = computed(() => [
    { field: "number", header: t("الرقم", "No."), sort: "number" }, { field: "date", header: t("التاريخ", "Date"), type: "date", sort: "date" },
    ...(props.kind === "client" ? [{ field: "clientName", header: t("العميل", "Client") }] : []),
    ...(props.kind === "supplier" ? [{ field: "supplierName", header: t("المورد", "Supplier") }] : []),
    ...(props.kind === "expense" ? [{ field: "kind", header: t("النوع", "Kind"), map: EXPENSE_KIND }, { field: "categoryName", header: t("البند", "Category") }, { field: "description", header: t("الوصف", "Description") }] : []),
    ...(props.event ? [] : [{ field: "eventCode", header: t("الفعالية", "Event"), value: (r) => (r.eventCode ? `${r.eventCode} - ${r.eventName}` : "—") }]),
    { field: "amount", header: t("المبلغ", "Amount"), type: "money", sort: "amount" }, { field: "method", header: t("الطريقة", "Method"), map: METHODS },
    { field: "reference", header: t("المرجع", "Reference") }, { field: "notes", header: t("ملاحظات", "Notes"), off: true }, { field: "createdBy", header: t("سجّلها", "Recorded by"), off: true },
]);

const loadCategories = async () => (categories.value = (await apiGet("/expenses/categories")).data);
if (props.kind === "expense") onMounted(loadCategories);

const showForm = ref(false);
const initial = ref({});
const fields = computed(() => {
    const all = props.kind === "client" ? clientPaymentFields(initial.value) : props.kind === "supplier" ? supplierPaymentFields(initial.value) : expenseFields(initial.value, categories.value);
    return props.event ? all.filter((x) => x.key !== "eventId" && x.key !== "kind") : all;
});
function add() {
    initial.value = { date: dayToApi(new Date()), eventId: props.event?.id, kind: "Event" };
    showForm.value = true;
}
const done = () => { table.value.reload(); emit("changed"); };
const save = async (form) => {
    if (form.kind === "General") form.eventId = null;
    await apiPost(conf.url, form);
    done();
};

const reversing = ref(null);
const showReverse = ref(false);
const reverse = async (form) => { await apiPost(`${conf.url}/${reversing.value.id}/reverse`, { reason: form.reason }); done(); };

function receipt(row) {
    const line = (label, value) => `<tr><td>${esc(label)}</td><th>${esc(value)}</th></tr>`;
    const title = props.kind === "client" ? t("إيصال استلام نقدية", "Payment receipt") : t("سند صرف", "Payment voucher");
    printHtml(`<!DOCTYPE html><html dir="${locale.value === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(row.number)}</title><style>@page{size:A5 landscape;margin:12mm}body{font-family:Cairo,Tahoma,Arial,sans-serif;color:#111}h1{font-size:20px;margin:0}h2{font-size:16px;margin:4px 0 14px}table{width:100%;border-collapse:collapse}td,th{padding:8px;border-bottom:1px solid #ddd;text-align:start}td{width:30%;color:#555}footer{display:flex;justify-content:space-between;margin-top:40px}</style></head><body>
        <h1>${esc(auth.company.name)}</h1><h2>${esc(title)} ${esc(row.number)}</h2><table>${line(t("التاريخ", "Date"), fmtDate(row.date))}
        ${line(props.kind === "client" ? t("استلمنا من", "Received from") : t("صُرف إلى", "Paid to"), row.clientName ?? row.supplierName ?? row.paidBy ?? "—")}
        ${line(t("المبلغ", "Amount"), money(row.amount))}${line(t("طريقة الدفع", "Method"), labelOf(METHODS, row.method))}
        ${line(t("وذلك عن", "For"), row.eventCode ? `${row.eventCode} - ${row.eventName}` : row.description ?? row.categoryName ?? "—")}${row.notes ? line(t("ملاحظات", "Notes"), row.notes) : ""}</table>
        <footer><span>${esc(t("المستلم", "Receiver"))}: ............</span><span>${esc(t("المحاسب", "Accountant"))}: ............</span></footer></body></html>`);
}
const showCategories = ref(false);
</script>

<template>
    <DataView ref="table" :url="conf.url" :columns="columns" :entity="conf.entity" cfFilter :filters="filters" :name="t(...conf.name)" @loaded="(d) => (summary = d.summary)">
        <template #filters>
            <template v-if="!event">
                <div class="w-48"><RemoteSelect v-model="f.eventId" url="/events/lookup?onlyActive=false" :placeholder="t('كل الفعاليات', 'All events')" /></div>
                <div v-if="kind === 'client'" class="w-44"><RemoteSelect v-model="f.clientId" url="/clients/lookup" :placeholder="t('كل العملاء', 'All clients')" /></div>
                <div v-if="kind === 'expense'" class="w-40"><Select v-model="f.kind" :options="optionsOf(EXPENSE_KIND)" optionLabel="label" optionValue="value" :placeholder="t('كل الأنواع', 'All kinds')" fluid /></div>
            </template>
            <div v-if="kind === 'supplier'" class="w-44"><RemoteSelect v-model="f.supplierId" url="/suppliers/lookup" :placeholder="t('كل الموردين', 'All suppliers')" /></div>
            <div v-if="kind === 'expense'" class="w-40"><Select v-model="f.categoryId" :options="categories" optionLabel="name" optionValue="id" :placeholder="t('كل البنود', 'All categories')" fluid /></div>
            <DatePicker v-model="f.range" selectionMode="range" showButtonBar showIcon :placeholder="t('كل التواريخ', 'All dates')" class="w-56" />
            <label class="flex items-center gap-2 text-sm"><Checkbox v-model="f.hideReversed" binary />{{ t("إخفاء المعكوس", "Hide reversed") }}</label>
        </template>
        <template #actions>
            <SecondaryButton v-if="kind === 'expense' && auth.can('/expenses', 'edit')" size="small" @click="showCategories = true"><Tags :size="15" />{{ t("البنود", "Categories") }}</SecondaryButton>
            <Button v-if="auth.can(conf.url, 'create') && !event?.isLocked" size="small" @click="add"><Plus :size="16" />{{ t(...conf.add) }}</Button>
        </template>
        <template #cell-number="{ row }">
            {{ row.number }}
            <Tag v-if="row.isReversal" :value="`${t('عكس', 'Reverses')} ${row.reversesNumber}`" severity="warn" /><Tag v-else-if="row.isReversed" :value="t('معكوسة', 'Reversed')" severity="danger" />
            <router-link v-if="row.custodyAdvanceId && auth.hasPage('/custody')" :to="`/custody/${row.custodyAdvanceId}`" class="text-xs text-primary underline ms-1">{{ row.custodyNumber }}</router-link>
        </template>
        <template #row="{ row }">
            <a v-if="row.attachmentUrl" :href="resolveAssetUrl(row.attachmentUrl)" target="_blank" rel="noopener" class="inline-flex p-2" :aria-label="t('المرفق', 'Attachment')"><Paperclip :size="16" /></a>
            <Button text size="small" :aria-label="t('طباعة', 'Print')" @click="receipt(row)"><Printer :size="16" /></Button>
            <Button v-if="!row.isReversed && !row.isReversal && auth.can(conf.url, 'approve')" v-tooltip.top="t('عكس القيد', 'Reverse entry')" text size="small" :aria-label="t('عكس القيد', 'Reverse entry')" @click="reversing = row; showReverse = true"><Undo2 :size="16" class="text-red-500" /></Button>
        </template>
    </DataView>
    <p v-if="summary" class="text-sm font-bold text-end">{{ t("إجمالي المعروض", "Total of results") }}: {{ money(summary.total) }}</p>

    <EntityForm v-model:visible="showForm" :title="t(...conf.add)" :fields="fields" :entity="conf.entity" :initial="initial" :save="save" />
    <EntityForm v-model:visible="showReverse" :title="`${t('عكس القيد', 'Reverse entry')} ${reversing?.number}`" width="460px" :saveLabel="t('عكس القيد', 'Reverse')" :save="reverse"
        :fields="[{ key: 'reason', label: t('سبب العكس', 'Reason'), type: 'longtext', required: true, help: t('يُسجَّل قيد بنفس المبلغ بالسالب، ولا يُحذف القيد الأصلي.', 'A negative entry is recorded; the original stays on file.') }]" />
    <ExpenseCategories v-if="kind === 'expense'" v-model:visible="showCategories" @changed="loadCategories" />
</template>
