import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";
import {
    cacheCurrentShift,
    getCachedCurrentShift,
    clearCachedShift,
    saveOfflineShiftOpen,
    saveOfflineShiftClose
} from "@/utilities/offlineDb";

export const useShiftStore = defineStore("shift", () => {
    const currentShift = ref(null);
    const shifts = ref([]);
    const loading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    function mapApiShiftToFrontend(apiShift) {
        if (!apiShift) return null;
        return {
            id: apiShift.id,
            cashier: apiShift.username || apiShift.cashier || "كاشير",
            openedAt: apiShift.startTime || apiShift.openedAt,
            closedAt: apiShift.endTime || apiShift.closedAt,
            startingCash: apiShift.startingCash,
            totalSales: apiShift.cashSales !== undefined ? apiShift.cashSales : (apiShift.totalSales || 0),
            totalExpenses: apiShift.totalExpenses || 0,
            totalCollections: apiShift.totalCashCollections || 0,
            expectedCash: apiShift.expectedCash !== undefined ? apiShift.expectedCash : (apiShift.startingCash + (apiShift.cashSales || 0)),
            actualCash: apiShift.actualCash,
            variance: apiShift.difference !== undefined ? apiShift.difference : (apiShift.variance || 0),
            status: apiShift.status || "Open",
            isOffline: !!apiShift.isOffline
        };
    }

    async function fetchCurrentShift() {
        const accessToken = localStorage.getItem("accessToken");
        if (!accessToken) {
            currentShift.value = null;
            error.value = null;
            await clearCachedShift();
            return null;
        }

        loading.value = true;
        error.value = null;

        // If explicitly offline, immediately check IndexedDB cache
        if (typeof navigator !== "undefined" && !navigator.onLine) {
            const cached = await getCachedCurrentShift();
            if (cached && cached.status !== "Closed") {
                currentShift.value = mapApiShiftToFrontend(cached);
                loading.value = false;
                return currentShift.value;
            }
            loading.value = false;
            return null;
        }

        try {
            const response = await apiGet("/Shift/current");
            if (response.data) {
                currentShift.value = mapApiShiftToFrontend(response.data);
                await cacheCurrentShift(currentShift.value);
            } else {
                currentShift.value = null;
                await clearCachedShift();
            }
            return currentShift.value;
        } catch (err) {
            if (err.response?.status === 404) {
                currentShift.value = null;
                await clearCachedShift();
                return null;
            }

            if (err.response?.status === 401 || err.response?.status === 403) {
                currentShift.value = null;
                error.value = null;
                return null;
            }

            console.warn("[shiftStore] Failed to fetch current shift from API, checking offline cache:", err);
            const cached = await getCachedCurrentShift();
            if (cached && cached.status !== "Closed") {
                currentShift.value = mapApiShiftToFrontend(cached);
                return currentShift.value;
            }

            error.value = err.message || "Failed to load current shift";
            return null;
        } finally {
            loading.value = false;
        }
    }

    async function fetchAllShifts() {
        loading.value = true;
        error.value = null;
        try {
            const response = await apiGet("/Shift");
            const rawShifts = response.data || [];
            shifts.value = rawShifts.map(mapApiShiftToFrontend);
        } catch (err) {
            console.error("Failed to fetch shifts:", err);
            error.value = err.message || "Failed to load shifts";
            toastStore.addErrorToast("حدث خطأ أثناء تحميل سجل الورديات");
        } finally {
            loading.value = false;
        }
    }

    async function getShiftById(id) {
        loading.value = true;
        error.value = null;
        try {
            const response = await apiGet(`/Shift/${id}`);
            return mapApiShiftToFrontend(response.data);
        } catch (err) {
            console.error("Failed to fetch shift:", err);
            error.value = err.message || "Failed to load shift";
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function openShift(startingCashVal) {
        loading.value = true;
        error.value = null;
        const startingCashNum = parseFloat(startingCashVal || 0);

        // Check if offline
        const isOffline = typeof navigator !== "undefined" && !navigator.onLine;

        if (isOffline) {
            const offlineShift = {
                id: `offline-${Date.now()}`,
                cashier: "كاشير (وضع عدم الاتصال)",
                openedAt: new Date().toISOString(),
                closedAt: null,
                startingCash: startingCashNum,
                totalSales: 0,
                totalExpenses: 0,
                totalCollections: 0,
                expectedCash: startingCashNum,
                actualCash: null,
                variance: 0,
                status: "Open",
                isOffline: true
            };
            currentShift.value = offlineShift;
            await saveOfflineShiftOpen(offlineShift);
            toastStore.addSuccessToast(
                `تم فتح وردية في وضع عدم الاتصال برصيد ${startingCashNum} ج.م (سيتم مزامنتها عند عودة الاتصال)`,
                "فتح وردية جديدة (أوفلاين)"
            );
            loading.value = false;
            return currentShift.value;
        }

        try {
            const payload = {
                startingCash: startingCashNum
            };
            const response = await apiPost("/Shift/open", payload, false);
            currentShift.value = mapApiShiftToFrontend(response.data);
            await cacheCurrentShift(currentShift.value);
            toastStore.addSuccessToast(`تم فتح وردية جديدة بمبلغ رصيد بداية ${startingCashNum} ج.م بنجاح`, "فتح وردية جديدة");
            return currentShift.value;
        } catch (err) {
            // If network fails during call, fallback to offline open
            if (!err.response || err.message?.includes("Network Error") || err.code === "ERR_NETWORK") {
                console.warn("[shiftStore] Network error opening shift, opening offline shift instead");
                const offlineShift = {
                    id: `offline-${Date.now()}`,
                    cashier: "كاشير (وضع عدم الاتصال)",
                    openedAt: new Date().toISOString(),
                    closedAt: null,
                    startingCash: startingCashNum,
                    totalSales: 0,
                    totalExpenses: 0,
                    totalCollections: 0,
                    expectedCash: startingCashNum,
                    actualCash: null,
                    variance: 0,
                    status: "Open",
                    isOffline: true
                };
                currentShift.value = offlineShift;
                await saveOfflineShiftOpen(offlineShift);
                toastStore.addSuccessToast(
                    `تم فتح وردية في وضع عدم الاتصال برصيد ${startingCashNum} ج.م (سيتم مزامنتها عند عودة الاتصال)`,
                    "فتح وردية جديدة (أوفلاين)"
                );
                return currentShift.value;
            }

            console.error("Failed to open shift:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء فتح الوردية";
            toastStore.addErrorToast(`السبب: ${detail}`, "فشل فتح الوردية");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function closeShift(actualCashVal) {
        loading.value = true;
        error.value = null;
        const actualCashNum = parseFloat(actualCashVal || 0);

        const isOffline = typeof navigator !== "undefined" && !navigator.onLine;

        if (isOffline || currentShift.value?.isOffline) {
            await saveOfflineShiftClose(actualCashNum);
            const closedShift = { ...currentShift.value, status: "Closed", actualCash: actualCashNum };
            currentShift.value = null;
            await clearCachedShift();
            toastStore.addSuccessToast(
                `تم إغلاق الوردية محلياً وتسليم نقدية ${actualCashNum} ج.م (سيتم المزامنة عند الاتصال)`,
                "إغلاق الوردية (أوفلاين)"
            );
            loading.value = false;
            return closedShift;
        }

        try {
            const payload = {
                actualCash: actualCashNum
            };
            const response = await apiPost("/Shift/close", payload, false);
            const closedShift = mapApiShiftToFrontend(response.data);
            currentShift.value = null;
            await clearCachedShift();
            toastStore.addSuccessToast(`تم إغلاق الوردية الحالية وتسليم النقدية الفعلية بقيمة ${actualCashNum} ج.م بنجاح`, "إغلاق الوردية");
            return closedShift;
        } catch (err) {
            console.error("Failed to close shift:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء إغلاق الوردية";
            toastStore.addErrorToast(`السبب: ${detail}`, "فشل إغلاق الوردية");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    return {
        currentShift,
        shifts,
        loading,
        error,
        fetchCurrentShift,
        fetchAllShifts,
        getShiftById,
        openShift,
        closeShift
    };
});
