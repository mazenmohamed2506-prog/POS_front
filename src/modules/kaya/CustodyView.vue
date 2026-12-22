<script setup>
import { WalletCards } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import CustodyPanel from "./CustodyPanel.vue";
import { useT } from "@/shared/kit";
const { t } = useT();
</script>

<template>
    <PageShell :title="t('العهد والتسويات', 'Custody Advances & Settlements')" :subtitle="t('صرف العهد ومتابعة تسويتها واعتمادها', 'Issue, settle and approve advances')" :icon="WalletCards"><CustodyPanel /></PageShell>
</template>
