<script setup>
import { onMounted } from "vue";
import { useToast } from "primevue/usetoast";
import { useToastStore } from "@/stores/base/toastStore";
import { useBaseStore } from "@/stores/base/baseStore";
import { useOfflineSyncStore } from "@/modules/pos/stores/offlineSyncStore";
import Toast from "@/volt/Toast.vue";
import ConnectionLostOverlay from "@/components/ConnectionLostOverlay.vue";
import GlobalConfirmDialog from "@/components/GlobalConfirmDialog.vue";
import PwaInstallPrompt from "@/components/PwaInstallPrompt.vue";

const baseStore = useBaseStore();
const toastStore = useToastStore();
const toast = useToast();
const offlineSyncStore = useOfflineSyncStore();

onMounted(() => {
    toastStore.setToastService(toast);
    baseStore.init();
    offlineSyncStore.init();
});
</script>

<template>
    <router-view />
    <Toast position="bottom-left" />
    <ConnectionLostOverlay />
    <GlobalConfirmDialog />
    <PwaInstallPrompt />
</template>

<style scoped></style>

