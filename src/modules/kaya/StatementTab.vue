<script setup>
import { computed, ref, watch } from "vue";
import DataView from "@/shared/DataView.vue";
import StatCards from "@/shared/StatCards.vue";
import { dayToApi, money, useT } from "@/shared/kit";
import { apiGet } from "@/utilities/fetchApi";

const props = defineProps({ url: String, name: String });
const { t } = useT();
const range = ref(null);
const data = ref(null);
const types = { event: ["فعالية", "Event"], payment: ["دفعة", "Payment"], reversal: ["عكس قيد", "Reversal"] };
const columns = computed(() => [
    { field: "date", header: t("التاريخ", "Date"), type: "date" }, { field: "type", header: t("النوع", "Type"), map: types },
    { field: "reference", header: t("المرجع", "Reference") }, { field: "description", header: t("البيان", "Description") },
    { field: "debit", header: t("مدين", "Debit"), type: "money" }, { field: "credit", header: t("دائن", "Credit"), type: "money" }, { field: "balance", header: t("الرصيد", "Balance"), type: "money" },
]);
watch(range, async (r) => {
    if (r && !r[1]) return;
    data.value = (await apiGet(props.url, { params: { from: dayToApi(r?.[0]) ?? undefined, to: dayToApi(r?.[1]) ?? undefined } })).data;
}, { immediate: true });
</script>

<template>
    <div v-if="data" class="flex flex-col gap-3">
        <StatCards :items="[{ label: t('إجمالي مدين', 'Total debit'), value: money(data.totalDebit) }, { label: t('إجمالي دائن', 'Total credit'), value: money(data.totalCredit) }, { label: t('الرصيد', 'Balance'), value: money(data.balance), tone: data.balance > 0 ? 'bad' : 'good' }]" />
        <DataView :rows="data.lines" :columns="columns" :name="`${t('كشف حساب', 'Statement')} - ${name}`">
            <template #filters><DatePicker v-model="range" selectionMode="range" showButtonBar showIcon :placeholder="t('كل الفترات', 'All dates')" class="w-60" /></template>
        </DataView>
    </div>
</template>
