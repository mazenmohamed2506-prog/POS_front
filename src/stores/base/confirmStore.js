import { defineStore } from "pinia";
import { ref } from "vue";

export const useConfirmStore = defineStore("confirm", () => {
    const visible = ref(false);
    const loading = ref(false);
    const title = ref("");
    const message = ref("");
    const itemType = ref("");
    const itemName = ref("");
    const confirmText = ref("");
    const cancelText = ref("");
    const isDeactivate = ref(false);
    const isActivate = ref(false);

    let resolvePromise = null;
    let onConfirmHandler = null;

    function open(options = {}) {
        title.value = options.title || "";
        message.value = options.message || "";
        itemType.value = options.itemType || "";
        itemName.value = options.itemName || "";
        confirmText.value = options.confirmText || "";
        cancelText.value = options.cancelText || "";
        isDeactivate.value = !!options.isDeactivate;
        isActivate.value = !!options.isActivate;
        loading.value = false;
        onConfirmHandler = options.onConfirm || null;
        visible.value = true;

        return new Promise((resolve) => {
            resolvePromise = resolve;
        });
    }

    function confirmDelete({ itemType: type = "", itemName: name = "", title: t = "", message: m = "", onConfirm = null } = {}) {
        return open({
            itemType: type,
            itemName: name,
            title: t,
            message: m,
            isDeactivate: false,
            isActivate: false,
            onConfirm,
        });
    }

    function confirmDeactivate({ itemType: type = "", itemName: name = "", title: t = "", message: m = "", onConfirm = null } = {}) {
        return open({
            itemType: type,
            itemName: name,
            title: t,
            message: m,
            isDeactivate: true,
            isActivate: false,
            onConfirm,
        });
    }

    function confirmActivate({ itemType: type = "", itemName: name = "", title: t = "", message: m = "", onConfirm = null } = {}) {
        return open({
            itemType: type,
            itemName: name,
            title: t,
            message: m,
            isDeactivate: false,
            isActivate: true,
            onConfirm,
        });
    }

    async function handleConfirm() {
        loading.value = true;
        try {
            if (onConfirmHandler) {
                await onConfirmHandler();
            }
            if (resolvePromise) resolvePromise(true);
            visible.value = false;
        } catch (e) {
            console.error("Confirm action error:", e);
        } finally {
            loading.value = false;
            resolvePromise = null;
            onConfirmHandler = null;
        }
    }

    function handleCancel() {
        if (resolvePromise) resolvePromise(false);
        visible.value = false;
        loading.value = false;
        resolvePromise = null;
        onConfirmHandler = null;
    }

    return {
        visible,
        loading,
        title,
        message,
        itemType,
        itemName,
        confirmText,
        cancelText,
        isDeactivate,
        isActivate,
        open,
        confirmDelete,
        confirmDeactivate,
        confirmActivate,
        handleConfirm,
        handleCancel,
    };
});
