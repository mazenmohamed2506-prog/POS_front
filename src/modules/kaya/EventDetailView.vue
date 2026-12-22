<script setup>
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { FileSignature, PartyPopper, Pencil } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import StatCards from "@/shared/StatCards.vue";
import TabBar from "@/shared/TabBar.vue";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import CustomValues from "@/shared/CustomValues.vue";
import EventItems from "./EventItems.vue";
import MoneyPanel from "./MoneyPanel.vue";
import CustodyPanel from "./CustodyPanel.vue";
import { eventFields } from "./forms";
import { EVENT_STATUS, fmtDate, fmtDateTime, labelOf, money, severityOf, useT } from "@/shared/kit";
import { apiGet, apiPost, apiPut } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { t } = useT();
const id = computed(() => Number(route.params.id));

const ev = ref(null);
const tab = ref("items");
const load = async () => (ev.value = (await apiGet(`/events/${id.value}`)).data);
watch(id, () => id.value && load().catch(() => router.replace("/events")), { immediate: true });

const canEdit = computed(() => auth.can("/events", "edit") && !ev.value.isLocked);
const stats = computed(() => {
    const f = ev.value.finance;
    const list = [
        { label: t("قيمة العقد شامل الضريبة", "Client total"), value: money(f.clientTotal), hint: `${t("صافي", "Net")} ${money(f.revenue)} + ${t("ضريبة", "VAT")} ${money(f.vatAmount)}` },
        { label: t("المحصّل", "Collected"), value: money(f.clientPaid), tone: "good" },
        { label: t("متبقي على العميل", "Client owes"), value: money(f.clientOutstanding), tone: f.clientOutstanding > 0 ? "bad" : "", hint: ev.value.paymentDueAt ? `${t("استحقاق", "Due")} ${fmtDate(ev.value.paymentDueAt)}` : "" },
    ];
    if (ev.value.canViewCosts) list.push(
        { label: t("تكلفة الموردين", "Supplier cost"), value: money(f.supplierCost), hint: `${t("متبقي", "Owed")} ${money(f.supplierOutstanding)}` },
        { label: t("مصاريف الفعالية", "Event expenses"), value: money(f.expenses) },
        { label: t("ربح الفعالية", "Event profit"), value: money(f.profit), tone: f.profit < 0 ? "bad" : "good", hint: `${f.profitMargin}%` });
    return list;
});
const tabs = computed(() => [
    { key: "items", label: t("البنود والمعدات", "Items") }, { key: "info", label: t("البيانات", "Details") },
    { key: "suppliers", label: t("الموردون", "Suppliers") },
    ...(auth.hasPage("/client-payments") ? [{ key: "client", label: t("تحصيلات العميل", "Client payments") }] : []),
    ...(auth.hasPage("/supplier-payments") ? [{ key: "supplier", label: t("مدفوعات الموردين", "Supplier payments") }] : []),
    ...(auth.hasPage("/expenses") ? [{ key: "expense", label: t("المصاريف", "Expenses") }] : []),
    ...(auth.hasPage("/custody") ? [{ key: "custody", label: `${t("العهد", "Custody")}${ev.value.openCustodyCount ? ` (${ev.value.openCustodyCount})` : ""}` }] : []),
    { key: "activity", label: t("السجل", "Activity") },
]);

const suppliers = ref([]);
const activity = ref([]);
watch([tab, id], async () => {
    if (tab.value === "suppliers") suppliers.value = (await apiGet(`/events/${id.value}/suppliers`)).data;
    if (tab.value === "activity") activity.value = (await apiGet(`/events/${id.value}/activity`)).data;
});
const supplierCols = computed(() => [
    { field: "supplierName", header: t("المورد", "Supplier"), value: (r) => r.supplierName || t("بدون مورد", "No supplier") }, { field: "itemsCount", header: t("البنود", "Items"), type: "number" },
    { field: "returnedCount", header: t("تم إرجاعها", "Returned"), type: "number" },
    ...(ev.value.canViewCosts ? [{ field: "cost", header: t("التكلفة", "Cost"), type: "money" }, { field: "paid", header: t("المدفوع", "Paid"), type: "money" }, { field: "outstanding", header: t("المتبقي", "Outstanding"), type: "money" }] : []),
]);
const activityCols = computed(() => [
    { field: "at", header: t("الوقت", "When"), type: "datetime" }, { field: "userName", header: t("المستخدم", "User") }, { field: "details", header: t("التفاصيل", "Details") },
]);

const showForm = ref(false);
const save = async (form) => { await apiPut(`/events/${id.value}`, form); await load(); };

// ── Status changes ──
const target = ref(null);
const showStatus = ref(false);
const statusFields = computed(() => [
    { key: "reason", label: t("السبب / ملاحظة", "Reason / note"), type: "longtext", required: target.value === "Cancelled" },
    { key: "force", label: t("إغلاق رغم وجود أرصدة أو معدات لم تُرجع", "Close despite open balances or unreturned items"), type: "checkbox", default: false, show: () => target.value === "FinanciallyClosed" && auth.can("/events", "approve") },
]);
const saveStatus = async (form) => { await apiPost(`/events/${id.value}/status`, { status: target.value, reason: form.reason, force: !!form.force }); await load(); };
const needsApprove = (s) => s === "FinanciallyClosed" || ev.value.status === "FinanciallyClosed" || (s === "Cancelled" && ev.value.status === "InProgress");
const transitions = computed(() => ev.value.allowedTransitions.filter((s) => auth.can("/events", needsApprove(s) ? "approve" : "edit")));

async function openQuotation() {
    const quotationId = ev.value.quotationId ?? (await apiPost(`/events/${id.value}/quotation/revisions`, {})).data.id;
    router.push(`/quotations/${quotationId}`);
}
</script>

<template>
    <PageShell v-if="ev" :title="`${ev.code} - ${ev.name}`" :icon="PartyPopper" back="/events" :subtitle="`${ev.clientName} · ${fmtDateTime(ev.startAt)} → ${fmtDateTime(ev.endAt)}${ev.location ? ' · ' + ev.location : ''}`">
        <template #badge><Tag :value="labelOf(EVENT_STATUS, ev.status)" :severity="severityOf(EVENT_STATUS, ev.status)" /></template>
        <template #actions>
            <SecondaryButton v-if="auth.hasPage('/quotations') && (ev.quotationId || (ev.status === 'Quotation' && auth.can('/quotations', 'create')))" @click="openQuotation"><FileSignature :size="16" />{{ ev.quotationNumber || t("إصدار عرض سعر", "Create quotation") }}</SecondaryButton>
            <SecondaryButton v-for="s in transitions" :key="s" :class="s === 'Cancelled' ? 'text-red-600!' : ''" @click="target = s; showStatus = true">{{ s === "Cancelled" ? t("إلغاء الفعالية", "Cancel event") : `← ${labelOf(EVENT_STATUS, s)}` }}</SecondaryButton>
            <Button v-if="canEdit" @click="showForm = true"><Pencil :size="16" />{{ t("تعديل", "Edit") }}</Button>
        </template>

        <StatCards :items="stats" />
        <p v-if="ev.cancelReason" class="text-sm text-red-600">{{ t("سبب الإلغاء", "Cancel reason") }}: {{ ev.cancelReason }}</p>
        <TabBar v-model="tab" :tabs="tabs" />

        <EventItems v-if="tab === 'items'" :key="id" :event="ev" :canEdit="canEdit" @changed="load" />
        <section v-else-if="tab === 'info'" class="content-card p-4">
            <dl class="grid grid-cols-[9rem_1fr] md:grid-cols-[9rem_1fr_9rem_1fr] gap-y-2.5 text-sm">
                <template v-for="[label, value] in [[t('مدير الفعالية', 'Manager'), ev.managerName], [t('التجهيز', 'Setup'), fmtDateTime(ev.setupAt)], [t('الفك', 'Teardown'), fmtDateTime(ev.teardownAt)], [t('الخصم', 'Discount'), money(ev.discountAmount)], [t('الضريبة', 'VAT'), ev.vatPercent + '%'], [t('استحقاق السداد', 'Payment due'), fmtDate(ev.paymentDueAt)], [t('تاريخ التأكيد', 'Confirmed'), fmtDate(ev.confirmedAt)], [t('أنشأها', 'Created by'), ev.createdBy], [t('ملاحظات', 'Notes'), ev.notes]]" :key="label">
                    <dt class="text-surface-500">{{ label }}</dt><dd class="font-medium whitespace-pre-line">{{ value || "—" }}</dd>
                </template>
            </dl>
            <CustomValues entity="Event" :values="ev.customFields" />
        </section>
        <DataView v-else-if="tab === 'suppliers'" key="suppliers" :rows="suppliers" :columns="supplierCols" :name="`${ev.code} - ${t('الموردون', 'Suppliers')}`" noSearch />
        <MoneyPanel v-else-if="['client', 'supplier', 'expense'].includes(tab)" :key="tab" :kind="tab" :event="ev" @changed="load" />
        <CustodyPanel v-else-if="tab === 'custody'" :event="ev" />
        <DataView v-else-if="tab === 'activity'" key="activity" :rows="activity" :columns="activityCols" :name="`${ev.code} - ${t('السجل', 'Activity')}`" />

        <EntityForm v-model:visible="showForm" :title="t('تعديل الفعالية', 'Edit event')" :fields="eventFields(ev)" entity="Event" :initial="ev" :save="save" />
        <EntityForm v-model:visible="showStatus" :title="`${t('تغيير الحالة إلى', 'Change status to')}: ${labelOf(EVENT_STATUS, target)}`" :fields="statusFields" :save="saveStatus" :saveLabel="t('تأكيد', 'Confirm')" width="480px" />
    </PageShell>
</template>
