<script setup>
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Check, Pencil, Plus, Trash2, WalletCards, X } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import StatCards from "@/shared/StatCards.vue";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import CustomValues from "@/shared/CustomValues.vue";
import { CUSTODY_STATUS, dayToApi, fmtDate, labelOf, money, severityOf, SPEND_STATUS, useT } from "@/shared/kit";
import { apiDelete, apiGet, apiPost, apiPut } from "@/utilities/fetchApi";
import { resolveAssetUrl } from "@/utilities/functions";
import { useAuthStore } from "@/stores/base/authStore";
import { useConfirmStore } from "@/stores/base/confirmStore";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const confirm = useConfirmStore();
const { t } = useT();
const id = Number(route.params.id);
const base = `/custody/${id}`;
const back = computed(() => (auth.hasPage("/custody") ? "/custody" : "/hr/portal"));

const c = ref(null);
const categories = ref([]);
const load = async () => (c.value = (await apiGet(base)).data);
load().catch(() => router.replace(back.value));
apiGet("/expenses/categories", { params: { kind: "Event" } }).then((r) => (categories.value = r.data)).catch(() => {});
const can = (action) => c.value.actions.includes(action);
const deciding = computed(() => can("approve") || can("finalApprove"));

const stats = computed(() => {
    const x = c.value;
    const list = [{ label: t("مبلغ العهدة", "Advance"), value: money(x.amount) }, { label: t("المصروف", "Spent"), value: money(x.spent) }];
    if (x.status === "Settled") {
        list.push({ label: t("المعتمد", "Approved"), value: money(x.approvedSpent), tone: "good" });
        if (x.returnedToCash) list.push({ label: t("مرتجع للخزينة", "Returned to cash"), value: money(x.returnedToCash) });
        if (x.paidToEmployee) list.push({ label: t("مستحق للموظف", "Paid to employee"), value: money(x.paidToEmployee), tone: "warn" });
        if (x.convertedToDeduction) list.push({ label: t("محوّل لخصم راتب", "Salary deduction"), value: money(x.convertedToDeduction), tone: "bad" });
    } else list.push({ label: x.remaining >= 0 ? t("المتبقي مع الموظف", "Remaining") : t("صرف زائد", "Overspent"), value: money(Math.abs(x.remaining)), tone: x.remaining < 0 ? "bad" : "" });
    return list;
});
const columns = computed(() => [
    { field: "spentAt", header: t("التاريخ", "Date"), type: "date" }, { field: "categoryName", header: t("البند", "Category") }, { field: "description", header: t("الوصف", "Description") },
    { field: "amount", header: t("المبلغ", "Amount"), type: "money" }, { field: "receiptUrl", header: t("الإيصال", "Receipt"), value: (r) => (r.receiptUrl ? t("مرفق", "Attached") : t("بدون إيصال", "No receipt")) },
    { field: "status", header: t("القرار", "Decision"), map: SPEND_STATUS }, { field: "reviewNote", header: t("ملاحظة المراجع", "Review note") },
]);

// ── Spending lines ──
const showLine = ref(false);
const line = ref(null);
const lineFields = computed(() => [
    { key: "expenseCategoryId", label: t("بند المصروف", "Category"), type: "select", options: categories.value.map((x) => ({ value: x.id, label: x.name })), required: true },
    { key: "amount", label: t("المبلغ", "Amount"), type: "currency", min: 0.01, required: true },
    { key: "description", label: t("الوصف", "Description"), required: true, wide: true },
    { key: "spentAt", label: t("تاريخ الصرف", "Date"), type: "date", required: true, default: dayToApi(new Date()) },
    { key: "receiptUrl", label: t("صورة الإيصال", "Receipt"), type: "file", folder: "receipts" },
    { key: "notes", label: t("ملاحظات", "Notes"), type: "longtext" },
]);
const saveLine = async (form) => { await (line.value ? apiPut(`${base}/lines/${line.value.id}`, form) : apiPost(`${base}/lines`, form)); await load(); };
const removeLine = (row) => confirm.confirmDelete({ itemName: row.description, onConfirm: async () => { await apiDelete(`${base}/lines/${row.id}`); await load(); } });

// ── Decisions: kept here until the approver confirms ──
const decisions = ref({});
const decisionOf = (row) => decisions.value[row.id]?.approved ?? row.status !== "Rejected";
const decide = (row, approved) => (decisions.value[row.id] = { id: row.id, approved, note: decisions.value[row.id]?.note ?? row.reviewNote });
const approvedTotal = computed(() => c.value.lines.filter(decisionOf).reduce((s, r) => s + r.amount, 0));
const difference = computed(() => c.value.amount - approvedTotal.value);

const action = ref(null);
const showAction = ref(false);
const actions = computed(() => ({
    submit: { label: t("تقديم التسوية", "Submit settlement"), fields: [], run: () => apiPost(`${base}/submit`, {}) },
    approve: { label: t("اعتماد أول", "First approval"), fields: [], run: () => apiPost(`${base}/approve`, { lines: Object.values(decisions.value) }) },
    finalApprove: {
        label: t("اعتماد نهائي", "Final approval"),
        fields: difference.value === 0 ? [] : [
            { key: "differenceLabel", label: t("توصيف الفرق", "Difference label"), default: difference.value > 0 ? t("مرتجع للخزينة", "Returned to cash") : t("مستحق للموظف", "Due to employee"), wide: true },
            { key: "differenceReason", label: t("سبب الفرق", "Reason"), type: "longtext", required: difference.value < 0 },
        ],
        run: (f) => apiPost(`${base}/final-approve`, { lines: Object.values(decisions.value), differenceLabel: f.differenceLabel, differenceReason: f.differenceReason }),
    },
    reject: { label: t("رفض وإعادة", "Reject"), fields: [{ key: "note", label: t("سبب الرفض", "Reason"), type: "longtext", required: true }], run: (f) => apiPost(`${base}/reject`, { note: f.note }) },
    cancel: { label: t("إلغاء العهدة", "Cancel advance"), fields: [{ key: "reason", label: t("السبب", "Reason"), type: "longtext", required: true }], run: (f) => apiPost(`${base}/cancel`, { reason: f.reason }) },
    convert: {
        label: t("تحويل لخصم من الراتب", "Convert to deduction"),
        fields: [
            { key: "amount", label: t("المبلغ غير المدعوم", "Unbacked amount"), type: "currency", min: 0.01, required: true },
            { key: "month", label: t("شهر الخصم", "Month"), type: "number", min: 1, max: 12, default: new Date().getMonth() + 1 },
            { key: "year", label: t("السنة", "Year"), type: "number", default: new Date().getFullYear() },
            { key: "reason", label: t("السبب", "Reason"), type: "longtext" },
        ],
        run: (f) => apiPost(`${base}/convert-to-deduction`, f),
    },
}));
const available = computed(() => Object.keys(actions.value).filter(can));
const run = async (form) => { await actions.value[action.value].run(form); decisions.value = {}; await load(); };
</script>

<template>
    <PageShell v-if="c" :title="`${c.number} - ${c.employeeName}`" :icon="WalletCards" :back="back" :subtitle="`${c.eventCode} - ${c.eventName} · ${c.reason}`">
        <template #badge><Tag :value="labelOf(CUSTODY_STATUS, c.status)" :severity="severityOf(CUSTODY_STATUS, c.status)" /><Tag v-if="c.isOverdue" :value="`${t('متأخرة', 'Overdue')} ${c.daysOverdue} ${t('يوم', 'days')}`" severity="danger" /></template>
        <template #actions>
            <template v-for="a in available" :key="a">
                <Button v-if="['submit', 'approve', 'finalApprove'].includes(a)" @click="action = a; showAction = true">{{ actions[a].label }}</Button>
                <SecondaryButton v-else @click="action = a; showAction = true">{{ actions[a].label }}</SecondaryButton>
            </template>
        </template>
        <StatCards :items="stats" />
        <p v-if="c.lastRejectionNote && c.status === 'Open'" class="text-sm text-red-600">{{ t("أُعيدت للتعديل", "Returned") }}: {{ c.lastRejectionNote }}</p>
        <DataView :rows="c.lines" :columns="columns" entity="CustodySpendingLine" :name="`${c.number} - ${t('المصروفات', 'Spending')}`" noSearch :empty="t('لم تُسجل مصروفات بعد', 'No spending recorded yet')">
            <template #actions><Button v-if="can('addLine')" size="small" @click="line = null; showLine = true"><Plus :size="16" />{{ t("تسجيل مصروف", "Add spending") }}</Button></template>
            <template #cell-receiptUrl="{ row }"><a v-if="row.receiptUrl" :href="resolveAssetUrl(row.receiptUrl)" target="_blank" rel="noopener" class="text-primary underline">{{ t("عرض", "View") }}</a><span v-else class="text-amber-600">{{ t("بدون إيصال", "No receipt") }}</span></template>
            <template #row="{ row }">
                <template v-if="deciding">
                    <div class="inline-flex items-center gap-1">
                        <InputText v-if="decisions[row.id]" v-model="decisions[row.id].note" size="small" :placeholder="t('ملاحظة', 'Note')" class="w-36" />
                        <Button text size="small" :aria-label="t('قبول', 'Accept')" :class="decisionOf(row) ? 'bg-emerald-100! dark:bg-emerald-900/40!' : ''" @click="decide(row, true)"><Check :size="16" class="text-emerald-600" /></Button>
                        <Button text size="small" :aria-label="t('رفض', 'Reject')" :class="!decisionOf(row) ? 'bg-red-100! dark:bg-red-900/40!' : ''" @click="decide(row, false)"><X :size="16" class="text-red-600" /></Button>
                    </div>
                </template>
                <template v-if="can('addLine')">
                    <Button text size="small" :aria-label="t('تعديل', 'Edit')" @click="line = row; showLine = true"><Pencil :size="15" /></Button>
                    <Button text size="small" :aria-label="t('حذف', 'Delete')" @click="removeLine(row)"><Trash2 :size="15" class="text-red-500" /></Button>
                </template>
            </template>
        </DataView>
        <p v-if="deciding" class="text-sm font-bold">{{ t("المقبول", "Accepted") }}: {{ money(approvedTotal) }} · {{ difference >= 0 ? t("يُرد للخزينة", "Back to cash") : t("يُصرف للموظف", "Due to employee") }}: {{ money(Math.abs(difference)) }}</p>
        <section class="content-card p-4 text-sm">
            <dl class="grid grid-cols-[9rem_1fr] md:grid-cols-[9rem_1fr_9rem_1fr] gap-y-2">
                <template v-for="[label, value] in [[t('تاريخ الصرف', 'Issued'), fmtDate(c.issuedAt)], [t('موعد التسوية', 'Settle by'), fmtDate(c.dueAt)], [t('صرفها', 'Issued by'), c.createdBy], [t('الاعتماد الأول', 'First approval'), c.firstApprovedBy && `${c.firstApprovedBy} · ${fmtDate(c.firstApprovedAt)}`], [t('الاعتماد النهائي', 'Final approval'), c.finalApprovedBy && `${c.finalApprovedBy} · ${fmtDate(c.finalApprovedAt)}`], [t('الفرق', 'Difference'), [c.differenceLabel, c.differenceReason].filter(Boolean).join(' - ')]]" :key="label"><dt class="text-surface-500">{{ label }}</dt><dd class="font-medium">{{ value || "—" }}</dd></template>
            </dl>
            <CustomValues entity="CustodyAdvance" :values="c.customFields" />
        </section>
        <EntityForm v-model:visible="showLine" :title="t('مصروف من العهدة', 'Advance spending')" :fields="lineFields" entity="CustodySpendingLine" :initial="line ?? {}" :save="saveLine" />
        <EntityForm v-if="action" v-model:visible="showAction" :title="actions[action].label" :fields="actions[action].fields" :save="run" :saveLabel="t('تأكيد', 'Confirm')" width="480px" />
    </PageShell>
</template>
