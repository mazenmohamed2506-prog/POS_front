<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { LayoutDashboard } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import StatCards from "@/shared/StatCards.vue";
import DataView from "@/shared/DataView.vue";
import { EVENT_STATUS, fmtDateTime, money, useT } from "@/shared/kit";
import { apiGet } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const router = useRouter();
const auth = useAuthStore();
const { t } = useT();
const d = ref(null);
onMounted(async () => (d.value = (await apiGet("/dashboard")).data));
const link = (path) => (auth.hasPage(path) ? path : undefined);

const cards = computed(() => {
    const x = d.value;
    return [
        { label: t("فعاليات خلال 7 أيام", "Events in 7 days"), value: x.upcomingCount, to: link("/calendar") },
        { label: t("إيرادات الشهر", "Month revenue"), value: money(x.month.revenue), hint: `${t("محصّل", "Collected")} ${money(x.month.collected)}` },
        ...(x.canViewCosts ? [{ label: t("أرباح فعاليات الشهر", "Month event profit"), value: money(x.month.profit), tone: x.month.profit < 0 ? "bad" : "good", hint: `${x.month.margin}%` }] : []),
        { label: t("مستحقات على العملاء", "Clients owe"), value: money(x.receivables), tone: x.overduePayments ? "bad" : "", hint: x.overduePayments ? `${x.overduePayments} ${t("متأخرة السداد", "overdue")}` : "", to: link("/reports") },
        ...(x.canViewCosts ? [{ label: t("مستحقات للموردين", "Owed to suppliers"), value: money(x.payables), to: link("/reports") }] : []),
        { label: t("عهد مفتوحة", "Open advances"), value: x.custody.open, tone: x.custody.overdue ? "bad" : "", hint: `${money(x.custody.amount)} · ${x.custody.overdue} ${t("متأخرة", "overdue")}`, to: link("/custody") },
        { label: t("تسويات بانتظار الاعتماد", "Settlements to approve"), value: x.custody.pendingSettlements, tone: x.custody.pendingSettlements ? "warn" : "", to: link("/custody") },
        { label: t("معدات متأخرة الإرجاع", "Overdue returns"), value: x.overdueReturns, tone: x.overdueReturns ? "bad" : "", to: link("/rented-equipment") },
    ];
});
const upcomingCols = computed(() => [
    { field: "name", header: t("الفعالية", "Event"), value: (r) => `${r.code} - ${r.name}` }, { field: "clientName", header: t("العميل", "Client") }, { field: "startAt", header: t("البداية", "Starts"), type: "datetime" },
    { field: "location", header: t("المكان", "Location") }, { field: "status", header: t("الحالة", "Status"), map: EVENT_STATUS },
]);
const trendCols = computed(() => [
    { field: "month", header: t("الشهر", "Month") }, { field: "events", header: t("الفعاليات", "Events"), type: "number" }, { field: "revenue", header: t("الإيراد", "Revenue"), type: "money" },
    ...(d.value.canViewCosts ? [{ field: "profit", header: t("ربح الفعاليات", "Event profit"), type: "money" }, { field: "generalExpenses", header: t("مصاريف عامة", "Overheads"), type: "money" }] : []),
]);
</script>

<template>
    <PageShell :title="t('لوحة التحكم', 'Dashboard')" :icon="LayoutDashboard">
        <template v-if="d">
            <StatCards :items="cards" />
            <div class="flex flex-wrap gap-2 text-sm">
                <span v-for="(x, k) in EVENT_STATUS" :key="k" class="content-card px-3 py-1.5">{{ t(x[0], x[1]) }}: <b>{{ d.eventsByStatus[k] ?? 0 }}</b></span>
            </div>
            <div class="grid xl:grid-cols-[2fr_1fr] gap-4">
                <section class="content-card p-4 flex flex-col gap-3 min-w-0"><h2 class="font-bold">{{ t("الفعاليات القادمة", "Upcoming events") }}</h2>
                    <DataView :rows="d.upcoming" :columns="upcomingCols" :name="t('الفعاليات القادمة', 'Upcoming events')" noSearch :clickable="auth.hasPage('/events')" @open="(r) => router.push(`/events/${r.id}`)" /></section>
                <section class="content-card p-4"><h2 class="font-bold mb-2">{{ t("حركة الموردين اليوم وغداً", "Supplier moves today & tomorrow") }}</h2>
                    <div v-for="(m, i) in d.supplierMoves" :key="i" class="py-2 border-t border-surface-200 dark:border-surface-700 text-sm flex items-center gap-2">
                        <Tag :value="m.type === 'pickup' ? t('استلام', 'Pickup') : t('إرجاع', 'Return')" :severity="m.type === 'pickup' ? 'info' : 'warn'" /><span class="flex-1">{{ m.supplier }} · {{ m.code }} ({{ m.count }})</span><span class="text-surface-500">{{ fmtDateTime(m.at) }}</span>
                    </div>
                    <p v-if="!d.supplierMoves.length" class="text-sm text-surface-500">{{ t("لا توجد حركات", "Nothing due") }}</p></section>
            </div>
            <section class="content-card p-4 flex flex-col gap-3"><h2 class="font-bold">{{ t("آخر 6 أشهر", "Last 6 months") }}</h2><DataView :rows="d.trend" :columns="trendCols" :name="t('آخر 6 أشهر', 'Last 6 months')" noSearch /></section>
        </template>
    </PageShell>
</template>
