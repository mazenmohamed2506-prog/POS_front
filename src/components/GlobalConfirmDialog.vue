<template>
    <Dialog
        v-model:visible="confirmStore.visible"
        :closable="false"
        :showHeader="false"
        modal
        :style="{ width: '420px', maxWidth: '92vw' }"
        :pt="{
            root: 'rounded-3xl border border-surface-200 dark:border-surface-750 bg-surface-0 dark:bg-surface-900 shadow-2xl overflow-hidden',
            content: 'p-0',
            mask: 'bg-black/60 backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center p-4'
        }"
    >
        <div class="p-6 flex flex-col items-center text-center select-none">
            <!-- Icon Badge -->
            <div class="mb-5 relative flex items-center justify-center">
                <div
                    class="w-18 h-18 rounded-2xl flex items-center justify-center transition-all duration-300 shadow-lg"
                    :class="badgeBgClass"
                >
                    <component :is="activeIcon" class="w-9 h-9" :class="iconColorClass" />
                </div>
            </div>

            <!-- Title -->
            <h3 class="text-xl font-bold text-surface-900 dark:text-surface-50 mb-2">
                {{ displayTitle }}
            </h3>

            <!-- Message Description -->
            <p class="text-surface-600 dark:text-surface-300 text-sm leading-relaxed mb-6 px-1 whitespace-pre-line">
                {{ displayMessage }}
            </p>

            <!-- Action Buttons -->
            <div class="flex items-center gap-3 w-full">
                <Button
                    class="flex-1 py-2.5 font-bold text-sm rounded-xl border-none transition-all duration-200 cursor-pointer"
                    :class="confirmBtnClass"
                    :loading="confirmStore.loading"
                    @click="confirmStore.handleConfirm"
                >
                    <template #default>
                        <div class="flex items-center justify-center gap-2">
                            <component :is="activeIcon" v-if="!confirmStore.loading" class="w-4 h-4" />
                            <span>{{ displayConfirmText }}</span>
                        </div>
                    </template>
                </Button>

                <Button
                    class="flex-1 py-2.5 font-semibold text-sm rounded-xl border border-surface-200 dark:border-surface-700 bg-surface-100 hover:bg-surface-200/80 dark:bg-surface-800 dark:hover:bg-surface-750 text-surface-700 dark:text-surface-200 transition-all duration-200 cursor-pointer"
                    :disabled="confirmStore.loading"
                    @click="confirmStore.handleCancel"
                >
                    <span>{{ confirmStore.cancelText || 'لا، إلغاء' }}</span>
                </Button>
            </div>
        </div>
    </Dialog>
</template>

<script setup>
import { computed } from "vue";
import { useConfirmStore } from "@/stores/base/confirmStore";
import { Trash2, CircleOff, CheckCircle2 } from "lucide-vue-next";

const confirmStore = useConfirmStore();

const activeIcon = computed(() => {
    if (confirmStore.isDeactivate) return CircleOff;
    if (confirmStore.isActivate) return CheckCircle2;
    return Trash2;
});

const badgeBgClass = computed(() => {
    if (confirmStore.isDeactivate) {
        return "bg-amber-500/15 ring-8 ring-amber-500/10 text-amber-600 dark:text-amber-400";
    }
    if (confirmStore.isActivate) {
        return "bg-emerald-500/15 ring-8 ring-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    }
    return "bg-rose-500/15 ring-8 ring-rose-500/10 text-rose-600 dark:text-rose-400";
});

const iconColorClass = computed(() => {
    if (confirmStore.isDeactivate) return "text-amber-600 dark:text-amber-400";
    if (confirmStore.isActivate) return "text-emerald-600 dark:text-emerald-400";
    return "text-rose-600 dark:text-rose-400";
});

const confirmBtnClass = computed(() => {
    if (confirmStore.isDeactivate) {
        return "!bg-amber-600 hover:!bg-amber-700 !text-white shadow-lg shadow-amber-600/25";
    }
    if (confirmStore.isActivate) {
        return "!bg-emerald-600 hover:!bg-emerald-700 !text-white shadow-lg shadow-emerald-600/25";
    }
    return "!bg-rose-600 hover:!bg-rose-700 !text-white shadow-lg shadow-rose-600/25";
});

const displayTitle = computed(() => {
    if (confirmStore.title) return confirmStore.title;
    if (confirmStore.isDeactivate) {
        return confirmStore.itemType ? `تعطيل ${confirmStore.itemType}` : "تأكيد التعطيل";
    }
    if (confirmStore.isActivate) {
        return confirmStore.itemType ? `تفعيل ${confirmStore.itemType}` : "تأكيد التفعيل";
    }
    return confirmStore.itemType ? `حذف ${confirmStore.itemType}` : "تأكيد الحذف";
});

const displayMessage = computed(() => {
    if (confirmStore.message) return confirmStore.message;
    if (confirmStore.isDeactivate) {
        return confirmStore.itemName
            ? `هل أنت متأكد من تعطيل ${confirmStore.itemType || 'العنصر'} "${confirmStore.itemName}"؟`
            : "هل أنت متأكد من رغبتك في إتمام عملية التعطيل؟";
    }
    if (confirmStore.isActivate) {
        return confirmStore.itemName
            ? `هل أنت متأكد من تفعيل ${confirmStore.itemType || 'العنصر'} "${confirmStore.itemName}"؟`
            : "هل أنت متأكد من رغبتك في إتمام عملية التفعيل؟";
    }
    return confirmStore.itemName
        ? `هل أنت متأكد من رغبتك في حذف ${confirmStore.itemType || 'العنصر'} "${confirmStore.itemName}"؟ لا يمكن التراجع عن هذا الإجراء.`
        : "هل أنت متأكد من رغبتك في الحذف؟ لا يمكن التراجع عن هذه الخطوة.";
});

const displayConfirmText = computed(() => {
    if (confirmStore.confirmText) return confirmStore.confirmText;
    if (confirmStore.isDeactivate) return "نعم، تعطيل";
    if (confirmStore.isActivate) return "نعم، تفعيل";
    return "نعم، حذف";
});
</script>
