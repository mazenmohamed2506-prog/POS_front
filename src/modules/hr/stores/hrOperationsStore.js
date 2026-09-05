import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";

export const useHrOperationsStore = defineStore("hrOperations", () => {
    const leaveTypes = ref([]);
    const leaveBalances = ref([]);
    const leaveRequests = ref([]);
    const contracts = ref([]);
    const documents = ref([]);
    const commissionRules = ref([]);
    const lastCommissionResults = ref([]);
    const settlements = ref([]);
    const isLoading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    // ── Leave Management ──

    async function fetchLeaveTypes() {
        isLoading.value = true;
        try {
            const res = await apiGet("/hr/leaves/types");
            leaveTypes.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch leave types:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function createLeaveType(payload) {
        isLoading.value = true;
        try {
            const res = await apiPost("/hr/leaves/types", payload, false);
            toastStore.addSuccessToast("تم إضافة نوع الإجازة بنجاح");
            await fetchLeaveTypes();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء إضافة نوع الإجازة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchLeaveBalances(employeeId, year = null) {
        if (!employeeId) return [];
        isLoading.value = true;
        try {
            const params = {};
            if (year) params.year = year;
            const res = await apiGet(`/hr/leaves/balances/${employeeId}`, { params });
            leaveBalances.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch leave balances:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function fetchLeaveRequests(filter = {}) {
        isLoading.value = true;
        try {
            const res = await apiGet("/hr/leaves/requests", { params: filter });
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
            const res = await apiPost("/hr/leaves/requests", payload, false);
            toastStore.addSuccessToast("تم تقديم طلب الإجازة بنجاح");
            await fetchLeaveRequests();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء تقديم الطلب";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function approveLeaveRequest(id, payload) {
        isLoading.value = true;
        try {
            const res = await apiPut(`/hr/leaves/requests/${id}/approve`, payload, false);
            toastStore.addSuccessToast("تم تحديث حالة طلب الإجازة بنجاح");
            await fetchLeaveRequests();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء اعتماد الإجازة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function cancelLeaveRequest(id, employeeId) {
        isLoading.value = true;
        try {
            await apiPut(`/hr/leaves/requests/${id}/cancel`, {}, false, { params: { employeeId } });
            toastStore.addSuccessToast("تم إلغاء طلب الإجازة");
            await fetchLeaveRequests();
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء إلغاء طلب الإجازة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // ── Employee Contracts ──

    async function fetchContracts(filter = {}) {
        isLoading.value = true;
        try {
            const res = await apiGet("/hr/contracts", { params: filter });
            contracts.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch contracts:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function createContract(payload) {
        isLoading.value = true;
        try {
            const res = await apiPost("/hr/contracts", payload, false);
            toastStore.addSuccessToast("تم إنشاء عقد العمل بنجاح");
            await fetchContracts();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء إنشاء العقد";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function updateContract(id, payload) {
        isLoading.value = true;
        try {
            const res = await apiPut(`/hr/contracts/${id}`, payload, false);
            toastStore.addSuccessToast("تم تحديث العقد بنجاح");
            await fetchContracts();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء تحديث العقد";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function terminateContract(id) {
        isLoading.value = true;
        try {
            await apiPut(`/hr/contracts/${id}/terminate`, {}, false);
            toastStore.addSuccessToast("تم إنهاء العقد بنجاح");
            await fetchContracts();
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء إنهاء العقد";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // ── Documents & Expiry Alerts ──

    async function fetchDocuments(filter = {}) {
        isLoading.value = true;
        try {
            const res = await apiGet("/hr/documents", { params: filter });
            documents.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch documents:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function addDocument(payload) {
        isLoading.value = true;
        try {
            const res = await apiPost("/hr/documents", payload, false);
            toastStore.addSuccessToast("تم حفظ وثيقة الموظف بنجاح");
            await fetchDocuments();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء حفظ الوثيقة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function updateDocument(id, payload) {
        isLoading.value = true;
        try {
            const res = await apiPut(`/hr/documents/${id}`, payload, false);
            toastStore.addSuccessToast("تم تحديث بيانات الوثيقة");
            await fetchDocuments();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء تحديث الوثيقة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function deleteDocument(id) {
        isLoading.value = true;
        try {
            await apiDelete(`/hr/documents/${id}`);
            toastStore.addSuccessToast("تم حذف الوثيقة");
            await fetchDocuments();
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء حذف الوثيقة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function scanDocumentAlerts(warningDays = 30) {
        isLoading.value = true;
        try {
            const res = await apiPost("/hr/documents/scan-alerts", {}, false, { params: { warningDays } });
            const count = res.data?.alertsDispatched || 0;
            toastStore.addSuccessToast(`تم فحص الوثائق وإرسال ${count} تنبيهات`);
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء فحص الوثائق";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // ── Sales Commission Rules & Target Engine ──

    async function fetchCommissionRules(branchId = null) {
        isLoading.value = true;
        try {
            const params = {};
            if (branchId) params.branchId = branchId;
            const res = await apiGet("/hr/commissions/rules", { params });
            commissionRules.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch commission rules:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function createCommissionRule(payload) {
        isLoading.value = true;
        try {
            const res = await apiPost("/hr/commissions/rules", payload, false);
            toastStore.addSuccessToast("تم إضافة قاعدة عمولة المبيعات بنجاح");
            await fetchCommissionRules();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء إضافة القاعدة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function updateCommissionRule(id, payload) {
        isLoading.value = true;
        try {
            const res = await apiPut(`/hr/commissions/rules/${id}`, payload, false);
            toastStore.addSuccessToast("تم تحديث قاعدة العمولة");
            await fetchCommissionRules();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء تحديث القاعدة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function deleteCommissionRule(id) {
        isLoading.value = true;
        try {
            await apiDelete(`/hr/commissions/rules/${id}`);
            toastStore.addSuccessToast("تم حذف قاعدة العمولة");
            await fetchCommissionRules();
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء حذف القاعدة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function runCommissionCalculation(payload) {
        isLoading.value = true;
        try {
            const res = await apiPost("/hr/commissions/calculate", payload, false);
            lastCommissionResults.value = res.data || [];
            const achieved = (res.data || []).filter(r => r.targetAchieved).length;
            toastStore.addSuccessToast(`تم احتساب العمولات بنجاح (${achieved} موظف حقق التارجت)`);
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء احتساب العمولات";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // ── End of Service Settlements ──

    async function fetchSettlements(employeeId = null, status = null) {
        isLoading.value = true;
        try {
            const params = {};
            if (employeeId) params.employeeId = employeeId;
            if (status) params.status = status;
            const res = await apiGet("/hr/settlements", { params });
            settlements.value = res.data || [];
            return res.data;
        } catch (err) {
            console.error("Failed to fetch settlements:", err);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function previewSettlement(payload) {
        isLoading.value = true;
        try {
            const res = await apiPost("/hr/settlements/preview", payload, false);
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء احتساب تسوية نهاية الخدمة";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function createSettlement(payload) {
        isLoading.value = true;
        try {
            const res = await apiPost("/hr/settlements", payload, false);
            toastStore.addSuccessToast("تم إنشاء مسودة تسوية نهاية الخدمة");
            await fetchSettlements();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء إنشاء التسوية";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    async function approveAndDisburseSettlement(id, payload) {
        isLoading.value = true;
        try {
            const res = await apiPost(`/hr/settlements/${id}/disburse`, payload, false);
            toastStore.addSuccessToast("تم اعتماد وصرف مستحقات نهاية الخدمة وإنشاء القيد المالي المحاسبي بنجاح");
            await fetchSettlements();
            return res.data;
        } catch (err) {
            const msg = err.response?.data?.message || "حدث خطأ أثناء اعتماد وصرف التسوية";
            toastStore.addErrorToast(msg);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    return {
        leaveTypes,
        leaveBalances,
        leaveRequests,
        contracts,
        documents,
        commissionRules,
        lastCommissionResults,
        settlements,
        isLoading,
        error,
        fetchLeaveTypes,
        createLeaveType,
        fetchLeaveBalances,
        fetchLeaveRequests,
        submitLeaveRequest,
        approveLeaveRequest,
        cancelLeaveRequest,
        fetchContracts,
        createContract,
        updateContract,
        terminateContract,
        fetchDocuments,
        addDocument,
        updateDocument,
        deleteDocument,
        scanDocumentAlerts,
        fetchCommissionRules,
        createCommissionRule,
        updateCommissionRule,
        deleteCommissionRule,
        runCommissionCalculation,
        fetchSettlements,
        previewSettlement,
        createSettlement,
        approveAndDisburseSettlement
    };
});
