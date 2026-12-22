<script setup>
import { useRoute } from "vue-router";
import { Banknote, HandCoins, Receipt } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import MoneyPanel from "./MoneyPanel.vue";
import { useT } from "@/shared/kit";
const { t } = useT();
const kind = useRoute().meta.kind;
const page = {
    client: [HandCoins, "مدفوعات العملاء", "Client Payments", "التحصيلات من العملاء على كل فعالية", "Money received from clients per event"],
    supplier: [Banknote, "مدفوعات الموردين", "Supplier Payments", "المدفوع للموردين على كل فعالية", "Money paid to suppliers per event"],
    expense: [Receipt, "المصروفات التشغيلية", "Operating Expenses", "مصاريف الفعاليات والمصاريف العامة للشركة", "Event expenses and company overheads"],
}[kind];
</script>

<template>
    <PageShell :title="t(page[1], page[2])" :subtitle="t(page[3], page[4])" :icon="page[0]"><MoneyPanel :kind="kind" /></PageShell>
</template>
