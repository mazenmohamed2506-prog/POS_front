<script setup>
import { computed, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Building2, Pencil, Truck } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import StatCards from "@/shared/StatCards.vue";
import TabBar from "@/shared/TabBar.vue";
import DataView from "@/shared/DataView.vue";
import CustomValues from "@/shared/CustomValues.vue";
import PartnerForm from "./PartnerForm.vue";
import StatementTab from "./StatementTab.vue";
import { EVENT_STATUS, LINE_STATUS, METHODS, money, useT } from "@/shared/kit";
import { apiGet } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const { t } = useT();
const isClient = route.meta.kind === "client";
const base = isClient ? "/clients" : "/suppliers";
const id = Number(route.params.id);

const row = ref(null);
const tab = ref("info");
const showForm = ref(false);
const load = async () => (row.value = (await apiGet(`${base}/${id}`)).data);
onMounted(() => load().catch(() => router.replace(base)));

const showMoney = isClient || auth.canViewCosts;
const stats = computed(() => {
    const r = row.value;
    const list = [{ label: t("الفعاليات", "Events"), value: r.eventsCount }];
    if (showMoney) list.push(
        { label: isClient ? t("إجمالي الفواتير", "Invoiced") : t("إجمالي المستحقات", "Total cost"), value: money(isClient ? r.totalInvoiced : r.totalCost) },
        { label: t("المدفوع", "Paid"), value: money(r.totalPaid), tone: "good" },
        { label: t("المتبقي", "Outstanding"), value: money(r.outstanding), tone: r.outstanding > 0 ? "bad" : "" });
    if (isClient && r.totalProfit !== null) list.push({ label: t("الربح من العميل", "Profit"), value: money(r.totalProfit), tone: r.totalProfit < 0 ? "bad" : "good" });
    return list;
});
const tabs = computed(() => [
    { key: "info", label: t("البيانات", "Details") },
    ...(isClient && auth.hasPage("/events") ? [{ key: "events", label: t("الفعاليات", "Events") }] : []),
    ...(isClient ? [] : [{ key: "items", label: t("المعدات المورّدة", "Supplied items") }]),
    ...(!isClient && auth.hasPage("/rented-equipment") ? [{ key: "held", label: t("لم تُرجع بعد", "Not returned") }] : []),
    ...(auth.hasPage(isClient ? "/client-payments" : "/supplier-payments") ? [{ key: "payments", label: t("المدفوعات", "Payments") }] : []),
    ...(showMoney ? [{ key: "statement", label: t("كشف الحساب", "Statement") }] : []),
]);
const eventCols = computed(() => [
    { field: "code", header: t("الكود", "Code") }, { field: "name", header: t("الفعالية", "Event") },
    { field: "startAt", header: t("التاريخ", "Date"), type: "date" }, { field: "status", header: t("الحالة", "Status"), map: EVENT_STATUS },
    { field: "clientTotal", header: t("القيمة", "Total"), type: "money" }, { field: "clientPaid", header: t("المدفوع", "Paid"), type: "money" },
    { field: "clientOutstanding", header: t("المتبقي", "Outstanding"), type: "money" },
]);
const itemCols = computed(() => [
    { field: "eventCode", header: t("الفعالية", "Event"), value: (r) => `${r.eventCode} - ${r.eventName}` },
    { field: "description", header: t("البند", "Item") }, { field: "categoryName", header: t("التصنيف", "Category") },
    { field: "quantity", header: t("الكمية", "Qty"), type: "number" }, { field: "days", header: t("الأيام", "Days"), type: "number" },
    ...(auth.canViewCosts ? [{ field: "totalCost", header: t("التكلفة", "Cost"), type: "money" }] : []),
    { field: "status", header: t("الحالة", "Status"), map: LINE_STATUS }, { field: "returnToSupplierAt", header: t("موعد الإرجاع", "Return due"), type: "datetime" },
]);
const payCols = computed(() => [
    { field: "number", header: t("الرقم", "No.") }, { field: "date", header: t("التاريخ", "Date"), type: "date" },
    { field: "eventName", header: t("الفعالية", "Event") }, { field: "amount", header: t("المبلغ", "Amount"), type: "money" },
    { field: "method", header: t("الطريقة", "Method"), map: METHODS }, { field: "notes", header: t("ملاحظات", "Notes") },
]);
</script>

<template>
    <PageShell v-if="row" :title="row.name" :icon="isClient ? Building2 : Truck" :back="base">
        <template #badge><Tag v-if="!row.isActive" :value="t('غير نشط', 'Inactive')" severity="secondary" /></template>
        <template #actions><Button v-if="auth.can(base, 'edit')" @click="showForm = true"><Pencil :size="16" />{{ t("تعديل", "Edit") }}</Button></template>
        <StatCards :items="stats" />
        <TabBar v-model="tab" :tabs="tabs" />

        <div v-if="tab === 'info'" class="grid md:grid-cols-2 gap-4">
            <section class="content-card p-4">
                <dl class="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
                    <template v-for="[label, value] in [[t('الهاتف', 'Phone'), row.phone], [t('البريد', 'Email'), row.email], [t('الرقم الضريبي', 'Tax number'), row.taxNumber], [t('العنوان', 'Address'), row.address], [t('ملاحظات', 'Notes'), row.notes]]" :key="label">
                        <dt class="text-surface-500">{{ label }}</dt><dd class="font-medium whitespace-pre-line">{{ value || "—" }}</dd>
                    </template>
                    <template v-if="!isClient"><dt class="text-surface-500">{{ t("ما يورّده", "Supplies") }}</dt><dd>{{ row.categories.map((c) => c.name).join("، ") || "—" }}</dd></template>
                </dl>
                <CustomValues :entity="isClient ? 'Client' : 'Supplier'" :values="row.customFields" />
            </section>
            <section class="content-card p-4">
                <h3 class="font-bold mb-2">{{ t("مسؤولو التواصل", "Contacts") }}</h3>
                <div v-for="c in row.contacts" :key="c.id" class="py-2 border-t border-surface-200 dark:border-surface-700 text-sm">
                    <span class="font-bold">{{ c.name }}</span> <span class="text-surface-500">{{ c.position }}</span> <Tag v-if="c.isPrimary" :value="t('أساسي', 'Primary')" severity="info" />
                    <div class="text-surface-500">{{ [c.mobile, c.email].filter(Boolean).join(" · ") }}</div>
                    <CustomValues :entity="isClient ? 'ClientContact' : 'SupplierContact'" :values="c.customFields" />
                </div>
                <p v-if="!row.contacts.length" class="text-sm text-surface-500">{{ t("لا يوجد مسؤولو تواصل", "No contacts") }}</p>
            </section>
        </div>
        <DataView v-else-if="tab === 'events'" key="events" url="/events" :filters="{ clientId: id }" :columns="eventCols" entity="Event" :name="`${row.name} - ${t('الفعاليات', 'Events')}`" clickable @open="(r) => router.push(`/events/${r.id}`)" />
        <DataView v-else-if="tab === 'items'" key="items" :url="`/suppliers/${id}/items`" :columns="itemCols" :name="`${row.name} - ${t('المعدات', 'Items')}`" clickable @open="(r) => router.push(`/events/${r.eventId}`)" />
        <template v-else-if="tab === 'held'">
            <DataView key="held" url="/rented-equipment" :filters="{ supplierId: id, status: 'ReceivedFromSupplier,OnSite' }" :columns="itemCols" :name="`${row.name} - ${t('لم تُرجع', 'Not returned')}`" clickable @open="(r) => router.push(`/events/${r.eventId}`)" />
        </template>
        <DataView v-else-if="tab === 'payments'" key="payments" :url="isClient ? '/client-payments' : '/supplier-payments'" :filters="isClient ? { clientId: id } : { supplierId: id }" :columns="payCols" :name="`${row.name} - ${t('المدفوعات', 'Payments')}`" />
        <StatementTab v-else-if="tab === 'statement'" :url="`${base}/${id}/statement`" :name="row.name" />

        <PartnerForm v-model:visible="showForm" :id="id" :isClient="isClient" @saved="load" />
    </PageShell>
</template>
