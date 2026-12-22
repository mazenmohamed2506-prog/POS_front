<script setup>
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { PartyPopper, Plus } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import RemoteSelect from "@/shared/RemoteSelect.vue";
import { eventFields } from "./forms";
import { dayToApi, EVENT_STATUS, optionsOf, useT } from "@/shared/kit";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const router = useRouter();
const auth = useAuthStore();
const { t } = useT();
const f = reactive({ status: null, clientId: null, range: null, onlyOutstanding: false });
const filters = computed(() => ({
    status: f.status?.join(","), clientId: f.clientId, onlyOutstanding: f.onlyOutstanding,
    from: f.range?.[1] ? dayToApi(f.range[0]) : null, to: f.range?.[1] ? dayToApi(f.range[1]) : null,
}));
const columns = computed(() => [
    { field: "code", header: t("الكود", "Code"), sort: "code" }, { field: "name", header: t("الفعالية", "Event"), sort: "name" },
    { field: "clientName", header: t("العميل", "Client") }, { field: "location", header: t("المكان", "Location"), off: true },
    { field: "startAt", header: t("البداية", "Starts"), type: "datetime", sort: "startat" }, { field: "endAt", header: t("النهاية", "Ends"), type: "datetime", off: true },
    { field: "managerName", header: t("المدير", "Manager") }, { field: "status", header: t("الحالة", "Status"), map: EVENT_STATUS },
    { field: "clientTotal", header: t("القيمة", "Total"), type: "money" }, { field: "clientPaid", header: t("المدفوع", "Paid"), type: "money", off: true },
    { field: "clientOutstanding", header: t("المتبقي", "Outstanding"), type: "money" },
    ...(auth.canViewCosts ? [{ field: "profit", header: t("الربح", "Profit"), type: "money" }] : []),
]);

const showForm = ref(false);
const initial = ref({});
async function create() {
    const { data } = await apiGet("/Settings");
    initial.value = { vatPercent: data.vatPercentage };
    showForm.value = true;
}
const save = async (form) => router.push(`/events/${(await apiPost("/events", form)).data.id}`);
</script>

<template>
    <PageShell :title="t('الفعاليات', 'Events')" :icon="PartyPopper" :subtitle="t('كل فعالية لها حساب مالي مستقل', 'Every event has its own account')">
        <template #actions><Button v-if="auth.can('/events', 'create')" @click="create"><Plus :size="18" />{{ t("فعالية جديدة", "New event") }}</Button></template>
        <DataView url="/events" :columns="columns" entity="Event" cfFilter :filters="filters" :name="t('الفعاليات', 'Events')" clickable @open="(r) => router.push(`/events/${r.id}`)">
            <template #filters>
                <div class="w-48"><MultiSelect v-model="f.status" :options="optionsOf(EVENT_STATUS)" optionLabel="label" optionValue="value" :placeholder="t('كل الحالات', 'All statuses')" fluid /></div>
                <div class="w-48"><RemoteSelect v-model="f.clientId" url="/clients/lookup" :placeholder="t('كل العملاء', 'All clients')" /></div>
                <DatePicker v-model="f.range" selectionMode="range" showButtonBar showIcon :placeholder="t('كل التواريخ', 'All dates')" class="w-56" />
                <label class="flex items-center gap-2 text-sm"><Checkbox v-model="f.onlyOutstanding" binary />{{ t("عليها رصيد", "With balance") }}</label>
            </template>
        </DataView>
        <EntityForm v-model:visible="showForm" :title="t('فعالية جديدة', 'New event')" :fields="eventFields()" entity="Event" :initial="initial" :save="save" />
    </PageShell>
</template>
