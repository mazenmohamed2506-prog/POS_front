import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";

export const useShortageStore = defineStore("shortage", () => {
    const shortages = ref([]);
    const summary = ref({
        totalOpen: 0,
        totalUrgent: 0,
        totalOrdered: 0,
        totalFulfilledToday: 0
    });
    const loading = ref(false);

    async function fetchShortages(params = {}) {
        loading.value = true;
        try {
            const queryParams = new URLSearchParams();
            if (params.status) queryParams.append("status", params.status);
            if (params.priority) queryParams.append("priority", params.priority);
            if (params.search) queryParams.append("search", params.search);

            const queryString = queryParams.toString();
            const url = queryString ? `/inventory/shortages?${queryString}` : "/inventory/shortages";
            const res = await apiGet(url);
            shortages.value = res.data || [];
            return shortages.value;
        } finally {
            loading.value = false;
        }
    }

    async function fetchSummary() {
        try {
            const res = await apiGet("/inventory/shortages/summary");
            if (res.data) {
                summary.value = res.data;
            }
            return summary.value;
        } catch (e) {
            console.warn("Failed to fetch shortages summary", e);
        }
    }

    async function createShortage(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/inventory/shortages", dto);
            await fetchSummary();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function updateShortage(id, dto) {
        loading.value = true;
        try {
            const res = await apiPut(`/inventory/shortages/${id}`, dto);
            await fetchSummary();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function deleteShortage(id) {
        loading.value = true;
        try {
            const res = await apiDelete(`/inventory/shortages/${id}`);
            await fetchSummary();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function convertToPurchase(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/inventory/shortages/convert-to-purchase", dto);
            await fetchSummary();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    return {
        shortages,
        summary,
        loading,
        fetchShortages,
        fetchSummary,
        createShortage,
        updateShortage,
        deleteShortage,
        convertToPurchase
    };
});
