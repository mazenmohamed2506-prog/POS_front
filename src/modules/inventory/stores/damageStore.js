import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";
import { getApiErrorMessage } from "@/utilities/functions";

export const useDamageStore = defineStore("damage", () => {
    const damagesList = ref([]);
    const stats = ref({
        todayTotalLoss: 0,
        monthlyTotalLoss: 0,
        yearlyTotalLoss: 0
    });
    const isLoading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    async function fetchDamages(params = {}) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiGet("/Damages", { params });
            const list = Array.isArray(response.data) ? response.data : (response.data?.items || []);
            damagesList.value = list.map(item => ({
                id: item.id,
                productId: item.productId,
                productName: item.productName || "منتج غير محدد",
                productSku: item.productSku || (item.productId ? `PROD-${item.productId}` : "—"),
                quantity: item.quantity || 0,
                costPerUnit: item.costPerUnit || 0,
                totalLoss: item.totalLoss || ((item.quantity || 0) * (item.costPerUnit || 0)),
                damageDate: item.damageDate,
                reason: item.damageReason || item.reason || "OTHER",
                damageReason: item.damageReason || item.reason || "OTHER",
                notes: item.notes || "",
                createdBy: item.createdBy || "—"
            }));
            return damagesList.value;
        } catch (err) {
            console.error("Failed to fetch damages:", err);
            error.value = getApiErrorMessage(err, "حدث خطأ أثناء تحميل سجل التوالف");
            toastStore.addErrorToast(error.value);
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchDamageStats() {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiGet("/Damages/stats");
            stats.value = response.data || {
                todayTotalLoss: 0,
                monthlyTotalLoss: 0,
                yearlyTotalLoss: 0
            };
        } catch (err) {
            console.error("Failed to fetch damage stats:", err);
            error.value = getApiErrorMessage(err, "حدث خطأ أثناء تحميل إحصائيات التوالف");
            toastStore.addErrorToast(error.value);
        } finally {
            isLoading.value = false;
        }
    }

    async function addDamage(payload) {
        isLoading.value = true;
        error.value = null;
        try {
            const apiPayload = {
                productId: payload.productId,
                quantity: Number(payload.quantity || 0),
                damageReason: payload.damageReason || payload.reason || "BROKEN",
                notes: payload.notes || ""
            };
            if (payload.inventoryStockId) {
                apiPayload.inventoryStockId = payload.inventoryStockId;
            }
            const response = await apiPost("/Damages", apiPayload, false);
            toastStore.addSuccessToast(`تم تسجيل التالف لعدد ${payload.quantity || 1} قطعة بنجاح وترحيلها للحسابات`, "تسجيل تالف جديد");
            
            await fetchDamages();
            await fetchDamageStats();
            
            return response.data;
        } catch (err) {
            console.error("Failed to add damage:", err);
            const detail = getApiErrorMessage(err, "الكمية المحددة أكبر من المتاح أو المنتج غير موجود");
            toastStore.addErrorToast(`السبب: ${detail}`, "فشل تسجيل التالف");
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    const damages = damagesList;
    const loading = isLoading;
    const logDamage = addDamage;

    return {
        damagesList,
        damages,
        stats,
        isLoading,
        loading,
        error,
        fetchDamages,
        fetchDamageStats,
        addDamage,
        logDamage,
    };
});
