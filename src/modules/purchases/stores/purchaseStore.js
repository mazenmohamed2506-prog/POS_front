import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";

export const usePurchaseStore = defineStore("purchase", () => {
    const purchases = ref([]);
    const pendingReceiving = ref([]);
    const loading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    function mapApiPurchaseToFrontend(apiPur) {
        return {
            id: apiPur.id,
            purchaseNo: apiPur.purchaseNo || `PUR-${apiPur.id}`,
            supplierId: apiPur.supplierId,
            supplier: apiPur.supplierName,
            date: apiPur.invoiceDate,
            total: apiPur.totalAmount,
            paidAmount: apiPur.paidAmount,
            remainingAmount: apiPur.remainingAmount,
            paymentStatus: apiPur.paymentStatus,
            status: apiPur.status || "PendingReceiving",
            receivingStatus: apiPur.receivingStatus || "PendingReceiving",
            receivedByUserName: apiPur.receivedByUserName || null,
            receivedAt: apiPur.receivedAt || null,
            receivingNotes: apiPur.receivingNotes || null,
            discrepancyAction: apiPur.discrepancyAction || null,
            rejectionReason: apiPur.rejectionReason || null,
            itemNo: apiPur.itemNo || 0,
            items: (apiPur.items || []).map(i => ({
                id: i.id,
                productId: i.productId,
                productName: i.productName,
                qty: i.quantity,
                receivedQty: i.receivedQuantity !== undefined && i.receivedQuantity !== null ? i.receivedQuantity : i.quantity,
                cost: i.costPrice,
                batchNumber: i.batchNumber || null,
                expirationDate: i.expirationDate || null,
                itemNotes: i.itemReceivingNotes || null,
            }))
        };
    }

    async function fetchPurchases() {
        loading.value = true;
        error.value = null;
        try {
            const response = await apiGet("/Purchases");
            const rawPurchases = response.data || [];
            purchases.value = rawPurchases.map(mapApiPurchaseToFrontend);
        } catch (err) {
            console.error("Failed to fetch purchases:", err);
            error.value = err.message || "Failed to load purchases";
            toastStore.addErrorToast("حدث خطأ أثناء تحميل فواتير المشتريات");
        } finally {
            loading.value = false;
        }
    }

    async function fetchPendingReceiving() {
        loading.value = true;
        error.value = null;
        try {
            const response = await apiGet("/Purchases/pending-receiving");
            const rawPurchases = response.data || [];
            pendingReceiving.value = rawPurchases.map(mapApiPurchaseToFrontend);
        } catch (err) {
            console.error("Failed to fetch pending receiving:", err);
            error.value = err.message || "Failed to load pending receiving";
            toastStore.addErrorToast("حدث خطأ أثناء تحميل طلبات الاستلام");
        } finally {
            loading.value = false;
        }
    }

    async function receivePurchase(id, payload = null) {
        loading.value = true;
        error.value = null;
        try {
            await apiPost(`/Purchases/${id}/receive`, payload || {}, false);
            if (payload && payload.isRejected) {
                toastStore.addSuccessToast("تم تسجيل رفض الشحنة بنجاح 🚫");
            } else if (payload && payload.discrepancyAction === "Backorder") {
                toastStore.addSuccessToast("تم الاستلام الجزئي بنجاح وتسجيل الشحنة المتبقية 📦");
            } else {
                toastStore.addSuccessToast("تم تأكيد استلام البضاعة وإدخالها المخزن بنجاح ✅");
            }
            await fetchPurchases();
            await fetchPendingReceiving();
            await fetchReceivingHistory();
        } catch (err) {
            console.error("Failed to receive purchase:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || err.message || "حدث خطأ أثناء تأكيد الاستلام";
            toastStore.addErrorToast(detail);
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function addPurchase(payload) {
        loading.value = true;
        error.value = null;
        try {
            // payload should already be { supplierName: "...", items: [...] }
            // Validate items have productId
            for (const item of payload.items) {
                if (!item.productId) {
                    throw new Error("يجب تحديد منتج صالح لكل صنف");
                }
                // Ensure required numeric fields
                item.quantity = item.quantity || 1;
                item.costPrice = item.costPrice || 0;
                item.batchNumber = item.batchNumber || `BATCH-${Date.now()}`;
                // expirationDate can be null
            }

            await apiPost("/Purchases", payload, false);
            toastStore.addSuccessToast("تم إضافة فاتورة المشتريات بنجاح");
            await fetchPurchases();
        } catch (err) {
            console.error("Failed to add purchase:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || err.message || "حدث خطأ أثناء إضافة الفاتورة";
            toastStore.addErrorToast(detail);
            throw err;
        } finally {
            loading.value = false;
        }
    }

    const receivingHistory = ref([]);

    async function fetchReceivingHistory(startDate = null, endDate = null) {
        loading.value = true;
        error.value = null;
        try {
            const params = {};
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            const response = await apiGet("/Purchases/receiving-history", { params });
            const raw = response.data || [];
            receivingHistory.value = raw.map(mapApiPurchaseToFrontend);
            return receivingHistory.value;
        } catch (err) {
            console.error("Failed to fetch receiving history:", err);
            error.value = err.message || "Failed to load receiving history";
            toastStore.addErrorToast("حدث خطأ أثناء تحميل سجل استلام المخزن");
        } finally {
            loading.value = false;
        }
    }

    async function getPurchaseById(id) {
        loading.value = true;
        error.value = null;
        try {
            const response = await apiGet(`/Purchases/${id}`);
            return response.data ? mapApiPurchaseToFrontend(response.data) : null;
        } catch (err) {
            console.error("Failed to fetch purchase:", err);
            error.value = err.message || "Failed to load purchase";
            throw err;
        } finally {
            loading.value = false;
        }
    }

    return {
        purchases,
        pendingReceiving,
        receivingHistory,
        loading,
        error,
        fetchPurchases,
        fetchPendingReceiving,
        fetchReceivingHistory,
        receivePurchase,
        addPurchase,
        getPurchaseById
    };
});

