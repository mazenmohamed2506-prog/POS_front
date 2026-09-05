import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";
import { getApiErrorMessage } from "@/utilities/functions";
import { cacheInventory, getCachedInventory } from "@/utilities/offlineDb";

export const useInventoryStore = defineStore("inventory", () => {
    const inventoryItems = ref([]);
    const isLoading = ref(false);
    const error = ref(null);

    // Stats provided by the backend or computed from inventory items
    const stats = ref({
        totalUnits: 0,
        healthyStock: 0,
        expiringSoon: 0,
        expired: 0,
    });

    // Alias for backward compatibility
    const inventory = inventoryItems;
    const loading = isLoading;

    /**
     * Fetch all inventory stock records from the API.
     * @param {Object} filters - Optional query filters (productId, location, productStatus, branchId)
     */
    async function fetchInventory(filters = {}) {
        isLoading.value = true;
        error.value = null;
        const activeBranchId = filters.branchId || parseInt(localStorage.getItem("activeBranchId") || "0") || null;
        try {
            // Check if offline
            if (typeof navigator !== "undefined" && !navigator.onLine) {
                const cached = await getCachedInventory(activeBranchId);
                if (cached && cached.length > 0) {
                    inventoryItems.value = cached;
                    computeStats(cached);
                    return inventoryItems.value;
                }
            }

            const params = {};
            if (filters.productId) params.productId = filters.productId;
            if (filters.location) params.location = filters.location;
            if (filters.productStatus !== undefined && filters.productStatus !== null) {
                params.productStatus = filters.productStatus;
            }
            if (activeBranchId) params.branchId = activeBranchId;

            const response = await apiGet("/Inventory", { params });
            const data = response.data;

            // The API may return an array directly or an object with items + stats
            if (Array.isArray(data)) {
                inventoryItems.value = data.map(normalizeItem);
                computeStats(inventoryItems.value);
            } else if (data && typeof data === "object") {
                const items = data.items || data.stocks || [];
                inventoryItems.value = items.map(normalizeItem);

                // Use backend-provided stats if available
                if (data.stats) {
                    stats.value = {
                        totalUnits: data.stats.totalUnits ?? 0,
                        healthyStock: data.stats.healthyStock ?? 0,
                        expiringSoon: data.stats.expiringSoon ?? 0,
                        expired: data.stats.expired ?? 0,
                    };
                } else {
                    stats.value = {
                        totalUnits: data.totalUnits ?? 0,
                        healthyStock: data.healthyStock ?? 0,
                        expiringSoon: data.expiringSoon ?? 0,
                        expired: data.expired ?? 0,
                    };
                    // If no stats fields at all, compute locally
                    if (!data.totalUnits && data.totalUnits !== 0) {
                        computeStats(inventoryItems.value);
                    }
                }
            }

            if (inventoryItems.value.length > 0) {
                cacheInventory(inventoryItems.value, activeBranchId).catch(() => {});
            }

            return inventoryItems.value;
        } catch (err) {
            console.warn("[inventoryStore] Failed to fetch inventory from API, attempting offline cache:", err);
            const cached = await getCachedInventory(activeBranchId);
            if (cached && cached.length > 0) {
                inventoryItems.value = cached;
                computeStats(cached);
                return inventoryItems.value;
            }
            error.value = getApiErrorMessage(err, "حدث خطأ أثناء تحميل بيانات المخزون");
            useToastStore().addErrorToast(error.value);
        } finally {
            isLoading.value = false;
        }
    }

    /**
     * Normalize an inventory item from the API response.
     */
    function normalizeItem(item) {
        return {
            id: item.id,
            productId: item.productId,
            productName: item.productName || "منتج غير محدد",
            productSku: item.productSku || item.sku || "",
            batchNumber: item.batchNumber || "",
            serialNumber: item.serialNumber || "",
            quantity: item.quantity ?? 0,
            totalQuantity: item.totalQuantity ?? item.quantity ?? 0,
            shelfStock: item.shelfStock ?? (item.location === "StoreShelf" ? (item.quantity ?? 0) : 0),
            warehouseStock: item.warehouseStock ?? (item.location === "BackWarehouse" ? (item.quantity ?? 0) : 0),
            location: item.location || "StoreShelf",
            expirationDate: item.expirationDate || item.expiryDate || null,
            costPrice: item.costPrice ?? 0,
            isActive: item.isActive ?? item.productIsActive ?? true,
            ...item, // preserve any extra fields from backend
        };
    }

    /**
     * Compute stats locally from inventory items when backend doesn't provide them.
     */
    function computeStats(items) {
        const now = new Date();
        const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
        let totalUnits = 0;
        let healthyStock = 0;
        let expiringSoon = 0;
        let expired = 0;

        for (const item of items) {
            const qty = item.shelfStock + item.warehouseStock;
            totalUnits += qty;

            const expDate = item.expirationDate ? new Date(item.expirationDate) : null;
            if (expDate && expDate < now) {
                expired++;
            } else if (expDate && expDate <= thirtyDaysFromNow) {
                expiringSoon++;
            } else if (qty > 0) {
                healthyStock++;
            }
        }

        stats.value = { totalUnits, healthyStock, expiringSoon, expired };
    }

    /**
     * Transfer stock between locations (StoreShelf <-> BackWarehouse).
     */
    async function transferStock(productId, quantity, fromLocation, toLocation, stockId = null) {
        isLoading.value = true;
        error.value = null;
        const toastStore = useToastStore();
        try {
            const payload = {
                productId,
                quantity: Number(quantity),
                fromLocation,
                toLocation,
            };
            if (stockId) {
                payload.inventoryStockId = stockId;
            }

            await apiPost("/Inventory/transfer", payload, false);
            toastStore.addSuccessToast("تم نقل الكمية بنجاح");
            await fetchInventory();
        } catch (err) {
            console.error("Failed to transfer stock:", err);
            const detail = getApiErrorMessage(err, "حدث خطأ أثناء نقل الكمية");
            toastStore.addErrorToast(detail);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    /**
     * Add/receive new inventory stock.
     */
    async function addInventoryStock(dto) {
        isLoading.value = true;
        error.value = null;
        const toastStore = useToastStore();
        try {
            const payload = {
                productId: dto.productId,
                quantity: dto.quantity,
                batchNumber: dto.batchNumber || undefined,
                expirationDate: dto.expirationDate || undefined,
                location: dto.location || "StoreShelf",
                costPrice: dto.costPrice ?? undefined,
                receivedQuantity: dto.originalReceivedQuantity ?? undefined,
                productUnitId: dto.originalProductUnitId ?? undefined,
            };

            const response = await apiPost("/Inventory", payload, false);
            toastStore.addSuccessToast("تم إضافة المخزون بنجاح");
            await fetchInventory();
            return response.data;
        } catch (err) {
            console.error("Failed to add inventory stock:", err);
            const detail = getApiErrorMessage(err, "حدث خطأ أثناء إضافة المخزون");
            toastStore.addErrorToast(detail);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    /**
     * Split a quantity from an existing batch into a new batch.
     * @param {Object} payload - { batchId, splitQuantity, newBatchNumber, newExpiryDate, newLocation, reason }
     */
    async function splitBatch(payload) {
        isLoading.value = true;
        const toastStore = useToastStore();
        try {
            const response = await apiPost("/Inventory/split-batch", payload, false);
            toastStore.addSuccessToast("تم تقسيم التشغيلة وتحديث المخزون بنجاح");
            await fetchInventory();
            return response.data;
        } catch (err) {
            console.error("Failed to split batch:", err);
            const detail = getApiErrorMessage(err, "حدث خطأ أثناء تقسيم التشغيلة");
            toastStore.addErrorToast(detail);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    /**
     * Fetch inventory explanation (product code vs batch code).
     */
    async function fetchInventoryExplanation() {
        try {
            const response = await apiGet("/Inventory/explanation");
            return response.data;
        } catch (err) {
            console.error("Failed to fetch inventory explanation:", err);
            return null;
        }
    }

    return {
        // State
        inventory,
        inventoryItems,
        stats,
        isLoading,
        loading,
        error,

        // Actions
        fetchInventory,
        transferStock,
        addInventoryStock,
        splitBatch,
        fetchInventoryExplanation,
    };
});
