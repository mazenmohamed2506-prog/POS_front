import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";

export const useEssStore = defineStore("ess", () => {
    const toastStore = useToastStore();

    const profile = ref(null);
    const dashboardData = ref(null);
    const payslips = ref([]);
    const attendance = ref([]);
    const leaveBalances = ref([]);
    const leaveRequests = ref([]);
    const documents = ref([]);
    const isLoading = ref(false);
    const error = ref(null);

    async function fetchDashboardSummary() {
        isLoading.value = true;
        try {
            const res = await apiGet("/ess/dashboard");
            dashboardData.value = res.data;
            profile.value = res.data?.profile || null;
            leaveBalances.value = res.data?.leaveBalances || [];
            leaveRequests.value = res.data?.recentLeaveRequests || [];
            payslips.value = res.data?.recentPayslips || [];
            attendance.value = res.data?.recentAttendance || [];
            documents.value = res.data?.documents || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch ESS dashboard:", err);
            error.value = err;
            return null;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchProfile() {
        isLoading.value = true;
        try {
            const res = await apiGet("/ess/profile");
            profile.value = res.data;
            return res.data;
        } catch (err) {
            console.error("Failed to fetch profile:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchPayslips() {
        isLoading.value = true;
        try {
            const res = await apiGet("/ess/payslips");
            payslips.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch payslips:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchAttendance(startDate = null, endDate = null) {
        isLoading.value = true;
        try {
            const params = {};
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            const res = await apiGet("/ess/attendance", { params });
            attendance.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch attendance:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchLeaveBalances(year = null) {
        isLoading.value = true;
        try {
            const params = {};
            if (year) params.year = year;
            const res = await apiGet("/ess/leave-balances", { params });
            leaveBalances.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch leave balances:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchLeaveRequests() {
        isLoading.value = true;
        try {
            const res = await apiGet("/ess/leave-requests");
            leaveRequests.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch leave requests:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function submitLeaveRequest(payload) {
        isLoading.value = true;
        try {
            const res = await apiPost("/ess/leave-requests", payload, false);
            toastStore.addSuccessToast("تم تقديم طلب الإجازة بنجاح، بانتظار اعتماد الإدارة");
            await fetchDashboardSummary();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء تقديم طلب الإجازة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchDocuments() {
        isLoading.value = true;
        try {
            const res = await apiGet("/ess/documents");
            documents.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch documents:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    return {
        profile,
        dashboardData,
        payslips,
        attendance,
        leaveBalances,
        leaveRequests,
        documents,
        isLoading,
        error,
        fetchDashboardSummary,
        fetchProfile,
        fetchPayslips,
        fetchAttendance,
        fetchLeaveBalances,
        fetchLeaveRequests,
        submitLeaveRequest,
        fetchDocuments
    };
});
