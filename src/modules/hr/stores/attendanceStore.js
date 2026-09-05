import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";

export const useAttendanceStore = defineStore("attendance", () => {
    const workShifts = ref([]);
    const attendanceRecords = ref([]);
    const dailySummary = ref(null);
    const monthlySummary = ref(null);
    const isLoading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    // ── Work Shifts ──

    async function fetchWorkShifts(branchId = null) {
        isLoading.value = true;
        error.value = null;
        try {
            const params = {};
            if (branchId) params.branchId = branchId;
            const response = await apiGet("/Attendance/shifts", { params });
            workShifts.value = response.data || [];
            return response.data;
        } catch (err) {
            console.error("Failed to fetch shifts:", err);
            error.value = err.message || "Failed to load work shifts";
            toastStore.addErrorToast("حدث خطأ أثناء تحميل ورديات العمل");
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function createWorkShift(payload) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiPost("/Attendance/shifts", payload, false);
            toastStore.addSuccessToast("تم إنشاء وردية العمل بنجاح");
            await fetchWorkShifts();
            return response.data;
        } catch (err) {
            const msg = err.response?.data?.message || err.message || "حدث خطأ أثناء إنشاء الوردية";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function updateWorkShift(id, payload) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiPut(`/Attendance/shifts/${id}`, payload, false);
            toastStore.addSuccessToast("تم تحديث وردية العمل بنجاح");
            await fetchWorkShifts();
            return response.data;
        } catch (err) {
            const msg = err.response?.data?.message || err.message || "حدث خطأ أثناء تحديث الوردية";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function deleteWorkShift(id) {
        isLoading.value = true;
        error.value = null;
        try {
            await apiDelete(`/Attendance/shifts/${id}`);
            toastStore.addSuccessToast("تم حذف / إيقاف وردية العمل");
            await fetchWorkShifts();
        } catch (err) {
            const msg = err.response?.data?.message || err.message || "حدث خطأ أثناء حذف الوردية";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // ── Attendance Operations ──

    async function checkIn(payload) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiPost("/Attendance/check-in", payload, false);
            toastStore.addSuccessToast("تم تسجيل الحضور بنجاح");
            return response.data;
        } catch (err) {
            const msg = err.response?.data?.message || err.message || "حدث خطأ أثناء تسجيل الحضور";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function checkOut(payload) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiPost("/Attendance/check-out", payload, false);
            toastStore.addSuccessToast("تم تسجيل الانصراف بنجاح");
            return response.data;
        } catch (err) {
            const msg = err.response?.data?.message || err.message || "حدث خطأ أثناء تسجيل الانصراف";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function recordManualAttendance(payload) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiPost("/Attendance/manual", payload, false);
            toastStore.addSuccessToast("تم حفظ سجل الحضور والغياب بنجاح");
            return response.data;
        } catch (err) {
            const msg = err.response?.data?.message || err.message || "حدث خطأ أثناء حفظ السجل";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchAttendanceHistory(filter = {}) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiGet("/Attendance/history", { params: filter });
            attendanceRecords.value = response.data || [];
            return response.data;
        } catch (err) {
            console.error("Failed to fetch attendance history:", err);
            error.value = err.message || "Failed to load attendance history";
            toastStore.addErrorToast("حدث خطأ أثناء تحميل سجلات الحضور");
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchDailySummary(date = null, branchId = null) {
        isLoading.value = true;
        error.value = null;
        try {
            const params = {};
            if (date) params.date = date;
            if (branchId) params.branchId = branchId;
            const response = await apiGet("/Attendance/daily-summary", { params });
            dailySummary.value = response.data || null;
            return response.data;
        } catch (err) {
            console.error("Failed to fetch daily summary:", err);
            error.value = err.message;
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function processAutoAbsence(date = null) {
        isLoading.value = true;
        error.value = null;
        try {
            const params = {};
            if (date) params.date = date;
            const response = await apiPost("/Attendance/process-auto-absence", {}, false, { params });
            const count = response.data?.processedCount ?? 0;
            toastStore.addSuccessToast(`تم فحص وتسجيل الغياب التلقائي (${count} موظف غائب)`);
            return response.data;
        } catch (err) {
            const msg = err.response?.data?.message || err.message || "حدث خطأ أثناء معالجة الغياب";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchMonthlySummary(employeeId, month, year) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiGet(`/Attendance/monthly-summary/${employeeId}`, { params: { month, year } });
            monthlySummary.value = response.data || null;
            return response.data;
        } catch (err) {
            console.error("Failed to fetch monthly attendance calculation:", err);
            error.value = err.message;
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    return {
        workShifts,
        attendanceRecords,
        dailySummary,
        monthlySummary,
        isLoading,
        error,
        fetchWorkShifts,
        createWorkShift,
        updateWorkShift,
        deleteWorkShift,
        checkIn,
        checkOut,
        recordManualAttendance,
        fetchAttendanceHistory,
        fetchDailySummary,
        processAutoAbsence,
        fetchMonthlySummary
    };
});
