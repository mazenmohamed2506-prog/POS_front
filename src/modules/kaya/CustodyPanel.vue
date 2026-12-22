<script setup>
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { Plus } from "lucide-vue-next";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import { CUSTODY_STATUS, dayToApi, fmtDate, METHODS, optionsOf, useT } from "@/shared/kit";
import { apiPost } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const props = defineProps({ event: Object });
const auth = useAuthStore();
const router = useRouter();
const { t } = useT();
const f = reactive({ status: null, onlyOverdue: false, awaitingMyApproval: false });
const filters = computed(() => ({ ...f, status: f.status?.join(","), eventId: props.event?.id }));
const columns = computed(() => [
    { field: "number", header: t("الرقم", "No.") }, { field: "employeeName", header: t("الموظف", "Employee") },
    ...(props.event ? [] : [{ field: "eventCode", header: t("الفعالية", "Event"), value: (r) => `${r.eventCode} - ${r.eventName}` }]),
    { field: "amount", header: t("العهدة", "Advance"), type: "money", sort: "amount" }, { field: "spent", header: t("المصروف", "Spent"), type: "money" }, { field: "remaining", header: t("المتبقي", "Remaining"), type: "money" },
    { field: "issuedAt", header: t("تاريخ الصرف", "Issued"), type: "date" }, { field: "dueAt", header: t("موعد التسوية", "Settle by"), type: "date", sort: "due" },
    { field: "status", header: t("الحالة", "Status"), map: CUSTODY_STATUS },
]);
const showForm = ref(false);
const canOverride = computed(() => auth.hasPage("/permissions/override-open-advance"));
const fields = computed(() => [
    { key: "employeeId", label: t("الموظف", "Employee"), type: "link", url: "/lookups/employees", required: true },
    ...(props.event ? [] : [{ key: "eventId", label: t("الفعالية", "Event"), type: "link", url: "/events/lookup", required: true }]),
    { key: "amount", label: t("المبلغ", "Amount"), type: "currency", min: 0.01, required: true },
    { key: "method", label: t("طريقة الصرف", "Method"), type: "select", options: optionsOf(METHODS), default: "Cash", required: true },
    { key: "issuedAt", label: t("تاريخ الصرف", "Issued"), type: "date", default: dayToApi(new Date()) },
    { key: "dueAt", label: t("موعد التسوية", "Settle by"), type: "date", help: t("اتركه فارغاً لحسابه من الإعدادات", "Leave empty to use the settings") },
    { key: "reason", label: t("الغرض", "Purpose"), required: true, wide: true },
    ...(canOverride.value ? [{ key: "override", label: t("تجاوز: صرف رغم وجود عهدة مفتوحة", "Override: issue despite an open advance"), type: "checkbox", default: false, wide: true }] : []),
]);
const save = async (form) => router.push(`/custody/${(await apiPost("/custody", { ...form, override: !!form.override, eventId: props.event?.id ?? form.eventId })).data.id}`);
</script>

<template>
    <DataView url="/custody" :columns="columns" entity="CustodyAdvance" :filters="filters" :name="t('العهد والتسويات', 'Custody advances')" clickable @open="(r) => router.push(`/custody/${r.id}`)">
        <template #filters>
            <div class="w-52"><MultiSelect v-model="f.status" :options="optionsOf(CUSTODY_STATUS)" optionLabel="label" optionValue="value" :placeholder="t('كل الحالات', 'All statuses')" fluid /></div>
            <label class="flex items-center gap-2 text-sm"><Checkbox v-model="f.onlyOverdue" binary />{{ t("المتأخرة فقط", "Overdue only") }}</label>
            <label class="flex items-center gap-2 text-sm"><Checkbox v-model="f.awaitingMyApproval" binary />{{ t("بانتظار اعتمادي", "Awaiting my approval") }}</label>
        </template>
        <template #actions><Button v-if="auth.can('/custody', 'edit') && !event?.isLocked" size="small" @click="showForm = true"><Plus :size="16" />{{ t("صرف عهدة", "Issue advance") }}</Button></template>
        <template #cell-dueAt="{ row }"><Tag v-if="row.isOverdue" severity="danger" :value="`${t('متأخرة', 'Overdue')} ${row.daysOverdue} ${t('يوم', 'days')}`" /><template v-else>{{ fmtDate(row.dueAt) }}</template></template>
    </DataView>
    <EntityForm v-model:visible="showForm" :title="t('صرف عهدة', 'Issue advance')" :fields="fields" entity="CustodyAdvance" :save="save" />
</template>
