import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";

export const useSupplierReturnStore = defineStore("supplierReturn", () => {
    const nearExpiryBatches = ref([]);
    const supplierReturns = ref([]);
    const summary = ref({
        pendingReturnsCount: 0,
        approvedReturnsCount: 0,
        shippedReturnsCount: 0,
        creditReceivedReturnsCount: 0,
        totalPendingValue: 0,
        totalRecoveredValue: 0,
        totalNearExpiryBatchesCount: 0
    });
    const loading = ref(false);

    async function fetchNearExpiry(days = 90, supplierId = null) {
        loading.value = true;
        try {
            const queryParams = new URLSearchParams();
            queryParams.append("days", days);
            if (supplierId) queryParams.append("supplierId", supplierId);

            const res = await apiGet(`/purchases/supplier-returns/near-expiry?${queryParams.toString()}`);
            nearExpiryBatches.value = res.data || [];
            return nearExpiryBatches.value;
        } finally {
            loading.value = false;
        }
    }

    async function fetchReturns(params = {}) {
        loading.value = true;
        try {
            const queryParams = new URLSearchParams();
            if (params.status) queryParams.append("status", params.status);
            if (params.reasonType) queryParams.append("reasonType", params.reasonType);
            if (params.supplierId) queryParams.append("supplierId", params.supplierId);
            if (params.search) queryParams.append("search", params.search);

            const queryString = queryParams.toString();
            const url = queryString ? `/purchases/supplier-returns?${queryString}` : "/purchases/supplier-returns";
            const res = await apiGet(url);
            supplierReturns.value = res.data || [];
            return supplierReturns.value;
        } finally {
            loading.value = false;
        }
    }

    async function fetchSummary() {
        try {
            const res = await apiGet("/purchases/supplier-returns/summary");
            if (res.data) {
                summary.value = res.data;
            }
            return summary.value;
        } catch (e) {
            console.warn("Failed to fetch supplier returns summary", e);
        }
    }

    async function createReturn(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/purchases/supplier-returns", dto);
            await fetchSummary();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function updateStatus(id, dto) {
        loading.value = true;
        try {
            const res = await apiPut(`/purchases/supplier-returns/${id}/status`, dto);
            await fetchSummary();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function deleteReturn(id) {
        loading.value = true;
        try {
            const res = await apiDelete(`/purchases/supplier-returns/${id}`);
            await fetchSummary();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    return {
        nearExpiryBatches,
        supplierReturns,
        summary,
        loading,
        fetchNearExpiry,
        fetchReturns,
        fetchSummary,
        createReturn,
        updateStatus,
        deleteReturn
    };
});
