import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";
import { getApiErrorMessage } from "@/utilities/functions";

export const useDashboardStore = defineStore("dashboard", () => {
    const stats = ref(null);
    const outstandingBalance = ref(0);
    const totalPaidSuppliers = ref(0);
    const totalUnpaidPurchases = ref(0);
    const totalPartiallyPaidPurchases = ref(0);
    const suppliersWithBalances = ref([]);
    const isLoading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    async function fetchStats(startDate = null, endDate = null) {
        isLoading.value = true;
        error.value = null;
        try {
            const params = {};
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            const response = await apiGet("/Dashboard/stats", { params });
            stats.value = response.data;
            return response.data;
        } catch (err) {
            console.error("Failed to fetch dashboard stats:", err);
            error.value = getApiErrorMessage(err, "حدث خطأ أثناء تحميل إحصائيات لوحة التحكم");
            toastStore.addErrorToast(error.value);
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchOutstandingBalance() {
        try {
            const response = await apiGet("/Dashboard/outstanding-balance");
            outstandingBalance.value = response.data?.totalOutstandingBalance ?? 0;
        } catch (err) {
            console.error("Failed to fetch outstanding balance:", err);
        }
    }

    async function fetchTotalPaidSuppliers() {
        try {
            const response = await apiGet("/Dashboard/total-paid-suppliers");
            totalPaidSuppliers.value = response.data?.totalPaidToSuppliers ?? 0;
        } catch (err) {
            console.error("Failed to fetch total paid suppliers:", err);
        }
    }

    async function fetchTotalUnpaidPurchases() {
        try {
            const response = await apiGet("/Dashboard/total-unpaid-purchases");
            totalUnpaidPurchases.value = response.data?.totalUnpaidPurchases ?? 0;
        } catch (err) {
            console.error("Failed to fetch total unpaid purchases:", err);
        }
    }

    async function fetchTotalPartiallyPaidPurchases() {
        try {
            const response = await apiGet("/Dashboard/total-partially-paid-purchases");
            totalPartiallyPaidPurchases.value = response.data?.totalPartiallyPaidPurchases ?? 0;
        } catch (err) {
            console.error("Failed to fetch total partially paid purchases:", err);
        }
    }

    async function fetchSuppliersWithBalances() {
        try {
            const response = await apiGet("/Dashboard/suppliers-outstanding-balances");
            suppliersWithBalances.value = response.data || [];
        } catch (err) {
            console.error("Failed to fetch suppliers with balances:", err);
        }
    }

    async function fetchAll(startDate = null, endDate = null) {
        await Promise.all([
            fetchStats(startDate, endDate),
            fetchOutstandingBalance(),
            fetchTotalPaidSuppliers(),
            fetchTotalUnpaidPurchases(),
            fetchTotalPartiallyPaidPurchases(),
            fetchSuppliersWithBalances(),
        ]);
    }

    return {
        stats,
        outstandingBalance,
        totalPaidSuppliers,
        totalUnpaidPurchases,
        totalPartiallyPaidPurchases,
        suppliersWithBalances,
        isLoading,
        error,

        fetchStats,
        fetchOutstandingBalance,
        fetchTotalPaidSuppliers,
        fetchTotalUnpaidPurchases,
        fetchTotalPartiallyPaidPurchases,
        fetchSuppliersWithBalances,
        fetchAll,
    };
});
