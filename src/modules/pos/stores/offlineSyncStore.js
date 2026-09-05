/**
 * offlineSyncStore — Pinia store that manages the offline→online synchronization
 * queue for POS orders. It listens for network restoration and automatically
 * syncs all queued offline sales to the backend.
 */
import { defineStore } from "pinia";
import { ref } from "vue";
import {
    getPendingSales,
    getPendingSalesCount,
    removePendingSale,
    removePendingInventoryChange,
    markSaleSyncing,
    markSaleFailed,
    resetStuckSyncingSales,
    getPendingOfflineShift,
    clearPendingOfflineShift,
} from "@/utilities/offlineDb";
import { registerOnlineCallback, getIsOnline } from "@/composables/useNetworkStatus";
import { apiPost } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";

export const useOfflineSyncStore = defineStore("offlineSync", () => {
    // ── State ────────────────────────────────────────────────────
    const pendingCount = ref(0);
    const isSyncing = ref(false);
    const lastSyncError = ref(null);
    const syncProgress = ref({ total: 0, done: 0 });

    // ── Initialization ───────────────────────────────────────────
    let initialized = false;

    async function init() {
        if (initialized) return;
        initialized = true;

        // Recover any sales stuck in "syncing" state (e.g. from a prior crash)
        await resetStuckSyncingSales();

        // Load the current pending count
        await loadPendingCount();

        // Listen for network restoration → auto sync
        registerOnlineCallback(async () => {
            if (pendingCount.value > 0) {
                await syncAll();
            }
        });

        // If we're already online and there are pending items, sync now
        if (getIsOnline().value && pendingCount.value > 0) {
            await syncAll();
        }
    }

    // ── Actions ──────────────────────────────────────────────────

    /** Refresh the pending count from IndexedDB. */
    async function loadPendingCount() {
        pendingCount.value = await getPendingSalesCount();
    }

    /**
     * Sync all pending offline sales to the backend, one at a time,
     * in chronological order. Each sale uses its UUID as an idempotency key.
     */
    async function syncAll() {
        if (isSyncing.value) return; // Prevent concurrent syncs
        isSyncing.value = true;
        lastSyncError.value = null;

        const toastStore = useToastStore();

        try {
            // ── Step 1: Sync pending offline shift if any ──────────────
            try {
                const pendingShift = await getPendingOfflineShift();
                if (pendingShift && pendingShift.action === "open") {
                    try {
                        await apiPost("/Shift/open", {
                            startingCash: pendingShift.shiftData?.startingCash || 0
                        }, false);
                    } catch (shiftErr) {
                        console.warn("[offlineSync] Shift open sync (may already be open):", shiftErr);
                    }
                    await clearPendingOfflineShift();
                }
            } catch (shiftSyncErr) {
                console.warn("[offlineSync] Error during shift sync:", shiftSyncErr);
            }

            // ── Step 2: Sync pending sales ─────────────────────────────
            const sales = await getPendingSales();
            syncProgress.value = { total: sales.length, done: 0 };

            if (sales.length > 0) {
                toastStore.addInfoToast(
                    `جاري مزامنة ${sales.length} طلب محلي مع السيرفر...`,
                    "مزامنة البيانات"
                );
            }

            for (const sale of sales) {
                // Skip if we went offline again mid-sync
                if (!getIsOnline().value) {
                    toastStore.addWarningToast(
                        "انقطع الاتصال أثناء المزامنة — سيتم المتابعة عند عودة الاتصال",
                        "توقف المزامنة"
                    );
                    break;
                }

                try {
                    await markSaleSyncing(sale.uuid);

                    // Send to the backend (the payload already includes idempotencyKey)
                    await apiPost("/orders/checkout", sale.payload, false);

                    // Success — remove from IndexedDB
                    await removePendingSale(sale.uuid);
                    await removePendingInventoryChange(sale.uuid);

                    syncProgress.value.done++;
                } catch (err) {
                    console.error(`[offlineSync] Failed to sync order ${sale.uuid}:`, err);

                    const isConflict = err.response?.status === 409 ||
                                       (err.response?.data?.message && err.response.data.message.includes("INSUFFICIENT_STOCK"));

                    const errorMsg = isConflict
                        ? "تعارض مزامنة (SyncConflict): المخزون نفد أثناء العمل أوفلاين — الطلب معلّق للمراجعة الإدارية (PendingReview)"
                        : (err.response?.data?.message || err.response?.data?.detail || err.message || "خطأ غير معروف");

                    await markSaleFailed(sale.uuid, errorMsg);
                    lastSyncError.value = errorMsg;

                    if (isConflict) {
                        toastStore.addWarningToast(
                            `تعارض في مزامنة الطلب #${sale.uuid.slice(0, 8)}: رصيد غير كافٍ في مخازن الفرع المستهدف`,
                            "تعارض المزامنة"
                        );
                    }

                    // Continue to next sale without blocking the queue
                }
            }

            // Refresh pending count
            await loadPendingCount();

            // Refresh inventory & orders from server to get real data
            if (syncProgress.value.done > 0) {
                try {
                    // Dynamic imports to avoid circular dependencies
                    const { useInventoryStore } = await import("@/modules/inventory/stores/inventoryStore");
                    const { useOrderStore } = await import("@/modules/pos/stores/orderStore");

                    const inventoryStore = useInventoryStore();
                    const orderStore = useOrderStore();

                    await Promise.all([
                        inventoryStore.fetchInventory(),
                        orderStore.fetchOrders(),
                    ]);
                } catch (e) {
                    console.error("[offlineSync] Failed to refresh data after sync:", e);
                }

                toastStore.addSuccessToast(
                    `تم مزامنة ${syncProgress.value.done} من ${syncProgress.value.total} طلب بنجاح`,
                    "اكتملت المزامنة"
                );
            }
        } finally {
            isSyncing.value = false;
        }
    }

    /** Force a manual sync attempt. */
    async function manualSync() {
        if (!getIsOnline().value) {
            const toastStore = useToastStore();
            toastStore.addWarningToast("لا يوجد اتصال بالإنترنت حاليًا");
            return;
        }
        await syncAll();
    }

    return {
        // State
        pendingCount,
        isSyncing,
        lastSyncError,
        syncProgress,

        // Actions
        init,
        loadPendingCount,
        syncAll,
        manualSync,
    };
});
