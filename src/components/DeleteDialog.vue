<template>
    <Dialog
        v-model:visible="displayDeleteDialog"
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
            <!-- Icon Badge with Pulse Ring -->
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
            <p class="text-surface-600 dark:text-surface-300 text-sm leading-relaxed mb-6 px-1">
                {{ displayMessage }}
            </p>

            <!-- Action Buttons -->
            <div class="flex items-center gap-3 w-full">
                <Button
                    class="flex-1 py-2.5 font-bold text-sm rounded-xl border-none transition-all duration-200 cursor-pointer"
                    :class="confirmBtnClass"
                    :loading="loading"
                    @click="confirmAction"
                >
                    <template #default>
                        <div class="flex items-center justify-center gap-2">
                            <component :is="activeIcon" v-if="!loading" class="w-4 h-4" />
                            <span>{{ displayConfirmText }}</span>
                        </div>
                    </template>
                </Button>

                <Button
                    class="flex-1 py-2.5 font-semibold text-sm rounded-xl border border-surface-200 dark:border-surface-700 bg-surface-100 hover:bg-surface-200/80 dark:bg-surface-800 dark:hover:bg-surface-750 text-surface-700 dark:text-surface-200 transition-all duration-200 cursor-pointer"
                    :disabled="loading"
                    @click="displayDeleteDialog = false"
                >
                    <span>{{ cancelText || 'لا، إلغاء' }}</span>
                </Button>
            </div>
        </div>
    </Dialog>
</template>

<script setup>
import { ref, computed } from "vue";
import { Trash2, CircleOff, CheckCircle2, AlertTriangle } from "lucide-vue-next";

const displayDeleteDialog = defineModel({ type: Boolean, default: false });

const props = defineProps({
    title: {
        type: String,
        default: "",
    },
    message: {
        type: String,
        default: "",
    },
    itemType: {
        type: String,
        default: "",
    },
    itemName: {
        type: String,
        default: "",
    },
    confirmText: {
        type: String,
        default: "",
    },
    cancelText: {
        type: String,
        default: "",
    },
    isDeactivate: {
        type: Boolean,
        default: false,
    },
    isActivate: {
        type: Boolean,
        default: false,
    },
    confirm: {
        type: Function,
        default: null,
    },
});

const emit = defineEmits(["confirm", "cancel"]);

const loading = ref(false);

const activeIcon = computed(() => {
    if (props.isDeactivate) return CircleOff;
    if (props.isActivate) return CheckCircle2;
    return Trash2;
});

const badgeBgClass = computed(() => {
    if (props.isDeactivate) {
        return "bg-amber-500/15 ring-8 ring-amber-500/10 text-amber-600 dark:text-amber-400";
    }
    if (props.isActivate) {
        return "bg-emerald-500/15 ring-8 ring-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    }
    return "bg-rose-500/15 ring-8 ring-rose-500/10 text-rose-600 dark:text-rose-400";
});

const iconColorClass = computed(() => {
    if (props.isDeactivate) return "text-amber-600 dark:text-amber-400";
    if (props.isActivate) return "text-emerald-600 dark:text-emerald-400";
    return "text-rose-600 dark:text-rose-400";
});

const confirmBtnClass = computed(() => {
    if (props.isDeactivate) {
        return "!bg-amber-600 hover:!bg-amber-700 !text-white shadow-lg shadow-amber-600/25";
    }
    if (props.isActivate) {
        return "!bg-emerald-600 hover:!bg-emerald-700 !text-white shadow-lg shadow-emerald-600/25";
    }
    return "!bg-rose-600 hover:!bg-rose-700 !text-white shadow-lg shadow-rose-600/25";
});

const displayTitle = computed(() => {
    if (props.title) return props.title;
    if (props.isDeactivate) {
        return props.itemType ? `تعطيل ${props.itemType}` : "تأكيد التعطيل";
    }
    if (props.isActivate) {
        return props.itemType ? `تفعيل ${props.itemType}` : "تأكيد التفعيل";
    }
    return props.itemType ? `حذف ${props.itemType}` : "تأكيد الحذف";
});

const displayMessage = computed(() => {
    if (props.message) return props.message;
    if (props.isDeactivate) {
        return props.itemName
            ? `هل أنت متأكد من تعطيل ${props.itemType || 'العنصر'} "${props.itemName}"؟`
            : "هل أنت متأكد من رغبتك في إتمام عملية التعطيل؟";
    }
    if (props.isActivate) {
        return props.itemName
            ? `هل أنت متأكد من تفعيل ${props.itemType || 'العنصر'} "${props.itemName}"؟`
            : "هل أنت متأكد من رغبتك في إتمام عملية التفعيل؟";
    }
    return props.itemName
        ? `هل أنت متأكد من رغبتك في حذف ${props.itemType || 'العنصر'} "${props.itemName}"؟ لا يمكن التراجع عن هذا الإجراء.`
        : "هل أنت متأكد من رغبتك في الحذف؟ لا يمكن التراجع عن هذه الخطوة.";
});

const displayConfirmText = computed(() => {
    if (props.confirmText) return props.confirmText;
    if (props.isDeactivate) return "نعم، تعطيل";
    if (props.isActivate) return "نعم، تفعيل";
    return "نعم، حذف";
});

const confirmAction = async () => {
    loading.value = true;
    try {
        if (props.confirm) {
            await props.confirm();
        }
        emit("confirm");
        displayDeleteDialog.value = false;
    } catch (e) {
        console.error("Error executing confirm action:", e);
    } finally {
        loading.value = false;
    }
};
</script>
