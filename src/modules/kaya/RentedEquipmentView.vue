<script setup>
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { PackageCheck } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import DataView from "@/shared/DataView.vue";
import RemoteSelect from "@/shared/RemoteSelect.vue";
import { dayToApi, fmtDateTime, LINE_STATUS, optionsOf, parseDate, useT } from "@/shared/kit";
import { apiPost } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const auth = useAuthStore();
const router = useRouter();
const { t } = useT();
const table = ref();
const selected = ref([]);
const f = reactive({ status: null, supplierId: null, dateField: null, range: null, onlyOverdueReturn: false });
const filters = computed(() => ({ ...f, range: null, status: f.status?.join(","), from: f.range?.[1] ? dayToApi(f.range[0]) : null, to: f.range?.[1] ? dayToApi(f.range[1]) : null }));
const canEdit = computed(() => auth.can("/rented-equipment", "edit") || auth.can("/events", "edit"));
const columns = computed(() => [
    { field: "description", header: t("المعدة", "Item") }, { field: "quantity", header: t("الكمية", "Qty"), type: "number" }, { field: "supplierName", header: t("المورد", "Supplier") },
    { field: "eventCode", header: t("الفعالية", "Event"), value: (r) => `${r.eventCode} - ${r.eventName}`, sort: "event" }, { field: "eventLocation", header: t("الموقع", "Location"), off: true },
    { field: "status", header: t("الحالة", "Status"), map: LINE_STATUS }, { field: "receiveFromSupplierAt", header: t("الاستلام", "Pickup"), type: "datetime", sort: "receive" },
    { field: "deliverToSiteAt", header: t("التسليم للموقع", "Delivery"), type: "datetime" }, { field: "returnToSupplierAt", header: t("الإرجاع", "Return"), type: "datetime", sort: "return" },
]);
const late = (r) => r.status !== "ReturnedToSupplier" && r.returnToSupplierAt && parseDate(r.returnToSupplierAt) < new Date();
const setStatus = async (status) => { await apiPost("/rented-equipment/status", { ids: selected.value, status }); table.value.reload(); };
</script>

<template>
    <PageShell :title="t('المعدات المستأجرة', 'Rented Equipment')" :icon="PackageCheck" :subtitle="t('أين كل معدة الآن، ومتى تعود للمورد', 'Where each item is and when it goes back')">
        <DataView ref="table" v-model:selection="selected" url="/rented-equipment" :columns="columns" entity="EventLineItem" :selectable="canEdit" :filters="filters" :name="t('المعدات المستأجرة', 'Rented equipment')" clickable @open="(r) => router.push(`/events/${r.eventId}`)">
            <template #filters>
                <div class="w-52"><MultiSelect v-model="f.status" :options="optionsOf(LINE_STATUS)" optionLabel="label" optionValue="value" :placeholder="t('كل الحالات', 'All statuses')" fluid /></div>
                <div class="w-44"><RemoteSelect v-model="f.supplierId" url="/suppliers/lookup" :placeholder="t('كل الموردين', 'All suppliers')" /></div>
                <div class="w-40"><Select v-model="f.dateField" :options="[{ v: 'receive', l: t('الاستلام', 'Pickup') }, { v: 'deliver', l: t('التسليم', 'Delivery') }, { v: 'return', l: t('الإرجاع', 'Return') }]" optionLabel="l" optionValue="v" :placeholder="t('أي موعد', 'Any date')" fluid /></div>
                <DatePicker v-model="f.range" selectionMode="range" showButtonBar showIcon :placeholder="t('الفترة', 'Period')" class="w-56" />
                <label class="flex items-center gap-2 text-sm"><Checkbox v-model="f.onlyOverdueReturn" binary />{{ t("متأخرة الإرجاع", "Overdue return") }}</label>
                <div v-if="selected.length" class="flex flex-wrap items-center gap-1.5 basis-full"><span class="text-sm">{{ selected.length }} {{ t("محدد، نقل إلى:", "selected, set to:") }}</span><SecondaryButton v-for="s in optionsOf(LINE_STATUS)" :key="s.value" size="small" @click="setStatus(s.value)">{{ s.label }}</SecondaryButton></div>
            </template>
            <template #cell-returnToSupplierAt="{ row }"><span :class="late(row) ? 'text-red-600 dark:text-red-400 font-bold' : ''">{{ fmtDateTime(row.returnToSupplierAt) }}</span></template>
        </DataView>
    </PageShell>
</template>
