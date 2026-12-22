<script setup>
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ChartPie } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import TabBar from "@/shared/TabBar.vue";
import DataView from "@/shared/DataView.vue";
import { dayToApi, EVENT_STATUS, EXPENSE_KIND, fmtDate, money, monthRange, useT } from "@/shared/kit";
import { apiGet } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const router = useRouter();
const auth = useAuthStore();
const { t } = useT();
const range = ref(monthRange());
const tab = ref(auth.canViewCosts ? "profit" : "receivables");
const data = ref(null);
const m = (field, ar, en) => ({ field, header: t(ar, en), type: "money" });
const n = (field, ar, en) => ({ field, header: t(ar, en), type: "number" });

const reports = computed(() => {
    const all = {
        profit: { label: t("الأرباح والخسائر", "Profit & loss"), costs: true, period: true, columns: [{ field: "label", header: t("البيان", "Line") }, m("amount", "المبلغ", "Amount")] },
        events: { label: t("ربحية الفعاليات", "Profit per event"), costs: true, period: true, open: (r) => `/events/${r.id}`, columns: [{ field: "code", header: t("الكود", "Code") }, { field: "name", header: t("الفعالية", "Event") }, { field: "client", header: t("العميل", "Client") }, { field: "startAt", header: t("التاريخ", "Date"), type: "date" }, { field: "status", header: t("الحالة", "Status"), map: EVENT_STATUS }, m("revenue", "الإيراد", "Revenue"), m("supplierCost", "الموردون", "Suppliers"), m("expenses", "المصاريف", "Expenses"), m("profit", "الربح", "Profit"), n("margin", "هامش %", "Margin %"), m("clientOutstanding", "متبقي", "Outstanding")] },
        clients: { label: t("ربحية العملاء", "Profit per client"), costs: true, period: true, open: (r) => `/clients/${r.clientId}`, columns: [{ field: "client", header: t("العميل", "Client") }, n("events", "الفعاليات", "Events"), m("revenue", "الإيراد", "Revenue"), m("supplierCost", "الموردون", "Suppliers"), m("expenses", "المصاريف", "Expenses"), m("profit", "الربح", "Profit"), n("margin", "هامش %", "Margin %"), m("outstanding", "متبقي", "Outstanding")] },
        suppliers: { label: t("التعامل مع الموردين", "Supplier transactions"), costs: true, period: true, open: (r) => `/suppliers/${r.supplierId}`, columns: [{ field: "supplier", header: t("المورد", "Supplier") }, n("events", "الفعاليات", "Events"), n("items", "البنود", "Items"), m("cost", "التكلفة", "Cost"), m("paid", "المدفوع في الفترة", "Paid in period")] },
        expenses: { label: t("المصروفات", "Expenses"), period: true, columns: [{ field: "kind", header: t("النوع", "Kind"), map: EXPENSE_KIND }, { field: "category", header: t("البند", "Category") }, n("count", "العدد", "Count"), m("amount", "المبلغ", "Amount")] },
        receivables: { label: t("أعمار ديون العملاء", "Aging receivables"), open: (r) => `/events/${r.id}`, columns: [{ field: "client", header: t("العميل", "Client") }, { field: "code", header: t("الفعالية", "Event"), value: (r) => `${r.code} - ${r.name}` }, { field: "paymentDueAt", header: t("الاستحقاق", "Due"), type: "date" }, m("total", "القيمة", "Total"), m("paid", "المدفوع", "Paid"), m("outstanding", "المتبقي", "Outstanding"), n("daysOverdue", "أيام التأخير", "Days overdue"), { field: "bucket", header: t("الشريحة", "Bucket"), value: (r) => bucket(r.daysOverdue) }] },
        payables: { label: t("أعمار مستحقات الموردين", "Aging payables"), costs: true, open: (r) => `/suppliers/${r.supplierId}`, columns: [{ field: "supplier", header: t("المورد", "Supplier") }, m("cost", "التكلفة", "Cost"), m("paid", "المدفوع", "Paid"), m("outstanding", "المتبقي", "Outstanding"), m("current", "لم تنتهِ بعد", "Not ended"), m("d30", "1-30 يوم", "1-30 days"), m("d60", "31-60", "31-60"), m("d90", "61-90", "61-90"), m("over90", "أكثر من 90", "Over 90")] },
    };
    return Object.fromEntries(Object.entries(all).filter(([, r]) => !r.costs || auth.canViewCosts));
});
const bucket = (d) => (d <= 0 ? t("غير متأخر", "Not overdue") : d <= 30 ? "1-30" : d <= 60 ? "31-60" : d <= 90 ? "61-90" : "90+");
const report = computed(() => reports.value[tab.value]);

let turn = 0;
watch([tab, range], async () => {
    if (report.value.period && !range.value?.[1]) return;
    const mine = ++turn;
    data.value = null;
    const params = report.value.period ? { from: dayToApi(range.value[0]), to: dayToApi(range.value[1]) } : {};
    const { data: d } = await apiGet(`/reports/${tab.value}`, { params });
    if (mine === turn) data.value = d;
}, { immediate: true });

const rows = computed(() => {
    if (!data.value) return [];
    if (tab.value !== "profit") return data.value;
    const d = data.value, line = (ar, en, amount, bold) => ({ label: t(ar, en), amount, bold });
    return [
        line("إيرادات الفعاليات (بدون ضريبة)", "Event revenue (excl. VAT)", d.revenue), line("تكلفة الموردين", "Supplier cost", -d.supplierCost), line("مصاريف الفعاليات", "Event expenses", -d.eventExpenses),
        line("ربح الفعاليات", "Event profit", d.eventProfit, true), ...d.generalByCategory.map((g) => ({ label: `${t("مصروف عام", "Overhead")}: ${g.category}`, amount: -g.amount })),
        line("الرواتب والمكافآت المدفوعة", "Salaries & bonuses paid", -d.salaries), line("صافي ربح الشركة", "Company net profit", d.netProfit, true),
    ];
});
const totals = computed(() => tab.value === "profit" ? [] : report.value.columns.filter((c) => c.type === "money").map((c) => [c.header, rows.value.reduce((s, r) => s + (r[c.field] ?? 0), 0)]));
const name = computed(() => report.value.label + (report.value.period && range.value?.[1] ? ` ${fmtDate(range.value[0])} - ${fmtDate(range.value[1])}` : ""));
function open(r) {
    const path = report.value.open(r);
    if (auth.hasPage(path.slice(0, path.lastIndexOf("/")))) router.push(path);
}
</script>

<template>
    <PageShell :title="t('التقارير المالية', 'Financial Reports')" :icon="ChartPie">
        <template #actions><DatePicker v-if="report.period" v-model="range" selectionMode="range" showIcon class="w-64" /></template>
        <TabBar v-model="tab" :tabs="Object.entries(reports).map(([key, r]) => ({ key, label: r.label }))" />
        <DataView v-if="data" :key="tab" :rows="rows" :columns="report.columns" :name="name" :noSearch="tab === 'profit'" :clickable="!!report.open" @open="open">
            <template v-if="tab === 'profit'" #cell-label="{ row }"><span :class="{ 'font-bold': row.bold }">{{ row.label }}</span></template>
            <template v-if="tab === 'profit'" #cell-amount="{ row }"><bdi :class="[row.bold ? 'font-bold' : '', row.bold && row.amount < 0 ? 'text-red-600' : '']">{{ money(row.amount) }}</bdi></template>
        </DataView>
        <p v-if="data && tab === 'profit'" class="text-sm text-surface-500">{{ data.events }} {{ t("فعالية في الفترة", "events in the period") }} · {{ t("محصّل من العملاء", "Collected") }} {{ money(data.collected) }} · {{ t("ضريبة", "VAT") }} {{ money(data.vat) }}. {{ t("المصاريف العامة لا تُوزَّع على الفعاليات.", "Overheads are not spread over events.") }}</p>
        <div v-if="totals.length && rows.length" class="flex flex-wrap gap-x-6 gap-y-1 text-sm"><span v-for="[k, v] in totals" :key="k">{{ k }}: <b class="tabular-nums">{{ money(v) }}</b></span></div>
    </PageShell>
</template>
