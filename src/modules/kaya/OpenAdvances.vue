<script setup>
/** Custody advances of one employee (HR profile) or of the signed-in user (ESS). */
import { ref, watch } from "vue";
import { useRouter } from "vue-router";
import { CUSTODY_STATUS, fmtDate, labelOf, money, severityOf, useT } from "@/shared/kit";
import { apiGet } from "@/utilities/fetchApi";
const props = defineProps({ employeeId: Number });
const router = useRouter();
const { t } = useT();
const rows = ref([]);
watch(() => props.employeeId, async () => {
    const { data } = await apiGet(props.employeeId ? `/custody/employee/${props.employeeId}/open` : "/custody/mine", { disableToast: true }).catch(() => ({ data: [] }));
    rows.value = data;
}, { immediate: true });
</script>

<template>
    <div class="flex flex-col gap-2 text-sm">
        <button v-for="r in rows" :key="r.id" type="button" class="flex flex-wrap items-center gap-3 p-3 rounded-lg border border-surface-200 dark:border-surface-700 text-start cursor-pointer" @click="router.push(`/custody/${r.id}`)">
            <b>{{ r.number }}</b><span class="flex-1">{{ r.eventCode }} - {{ r.eventName }}</span><span>{{ money(r.amount) }} · {{ t("متبقي", "left") }} {{ money(r.remaining) }}</span><span class="text-surface-500">{{ t("تسوية قبل", "Settle by") }} {{ fmtDate(r.dueAt) }}</span>
            <Tag :value="labelOf(CUSTODY_STATUS, r.status)" :severity="severityOf(CUSTODY_STATUS, r.status)" /><Tag v-if="r.isOverdue" :value="t('متأخرة', 'Overdue')" severity="danger" />
        </button>
        <p v-if="!rows.length" class="text-surface-500 p-3">{{ t("لا توجد عهد", "No advances") }}</p>
    </div>
</template>
