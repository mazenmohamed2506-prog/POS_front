<script setup>
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { FileSignature, Plus } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import RemoteSelect from "@/shared/RemoteSelect.vue";
import { EVENT_STATUS, optionsOf, REVISION_STATUS, useT } from "@/shared/kit";
import { apiPost } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const router = useRouter();
const auth = useAuthStore();
const { t } = useT();
const f = reactive({ status: null, clientId: null });
const columns = computed(() => [
    { field: "number", header: t("الرقم", "No.") }, { field: "eventName", header: t("الفعالية", "Event"), value: (r) => `${r.eventCode} - ${r.eventName}` }, { field: "clientName", header: t("العميل", "Client") },
    { field: "eventStartAt", header: t("تاريخ الفعالية", "Event date"), type: "date" }, { field: "latestRevision", header: t("آخر نسخة", "Latest"), value: (r) => `Rev ${r.latestRevision}` },
    { field: "latestStatus", header: t("الحالة", "Status"), map: REVISION_STATUS }, { field: "latestTotal", header: t("الإجمالي", "Total"), type: "money" },
    { field: "validUntil", header: t("صالح حتى", "Valid until"), type: "date" }, { field: "eventStatus", header: t("حالة الفعالية", "Event status"), map: EVENT_STATUS, off: true },
]);
const showForm = ref(false);
const save = async (form) => router.push(`/quotations/${(await apiPost(`/events/${form.eventId}/quotation/revisions`, {})).data.id}`);
</script>

<template>
    <PageShell :title="t('عروض الأسعار', 'Quotations')" :icon="FileSignature" :subtitle="t('كل عرض له نسخ متعددة يمكن مقارنتها واسترجاعها', 'Each quotation keeps every revision')">
        <template #actions><Button v-if="auth.can('/quotations', 'create')" @click="showForm = true"><Plus :size="18" />{{ t("عرض سعر جديد", "New quotation") }}</Button></template>
        <DataView url="/quotations" :columns="columns" :filters="f" :name="t('عروض الأسعار', 'Quotations')" clickable @open="(r) => router.push(`/quotations/${r.id}`)">
            <template #filters>
                <div class="w-44"><Select v-model="f.status" :options="optionsOf(REVISION_STATUS)" optionLabel="label" optionValue="value" :placeholder="t('كل الحالات', 'All statuses')" fluid /></div>
                <div class="w-48"><RemoteSelect v-model="f.clientId" url="/clients/lookup" :placeholder="t('كل العملاء', 'All clients')" /></div>
            </template>
        </DataView>
        <EntityForm v-model:visible="showForm" :title="t('عرض سعر جديد', 'New quotation')" :save="save" :saveLabel="t('إصدار', 'Create')" width="480px"
            :fields="[{ key: 'eventId', label: t('الفعالية', 'Event'), type: 'link', url: '/events/lookup', required: true, wide: true, help: t('أنشئ الفعالية وأضف بنودها أولاً، ثم أصدر العرض منها.', 'Create the event and add its items first.') }]" />
    </PageShell>
</template>
