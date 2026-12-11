<script setup>
import { onMounted } from "vue";
import { useToast } from "primevue/usetoast";
import { useToastStore } from "@/stores/base/toastStore";
import Toast from "@/volt/Toast.vue";
import ConnectionLostOverlay from "@/components/ConnectionLostOverlay.vue";
import GlobalConfirmDialog from "@/components/GlobalConfirmDialog.vue";
import PwaInstallPrompt from "@/components/PwaInstallPrompt.vue";

const toastStore = useToastStore();
const toast = useToast();

onMounted(() => {
    toastStore.setToastService(toast);
});
</script>

<template>
    <router-view />
    <Toast position="bottom-left" />
    <ConnectionLostOverlay />
    <GlobalConfirmDialog />
    <PwaInstallPrompt />
</template>
