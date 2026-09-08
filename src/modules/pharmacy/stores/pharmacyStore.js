import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";

export const usePharmacyStore = defineStore("pharmacy", () => {
    // State
    const prescriptions = ref([]);
    const currentPrescription = ref(null);
    const patientProfiles = ref([]);
    const currentPatientProfile = ref(null);
    const controlledLogs = ref([]);
    const drugRecalls = ref([]);
    const affectedCustomers = ref([]);
    const loading = ref(false);

    // ═══════════════════════════════════════════
    //  1. PRESCRIPTIONS (الروشتات الطبية)
    // ═══════════════════════════════════════════
    async function fetchPrescriptions(params = {}) {
        loading.value = true;
        try {
            const queryParams = new URLSearchParams();
            if (params.customerId) queryParams.append("customerId", params.customerId);
            if (params.status) queryParams.append("status", params.status);
            if (params.doctorName) queryParams.append("doctorName", params.doctorName);
            if (params.from) queryParams.append("from", params.from);
            if (params.to) queryParams.append("to", params.to);

            const queryString = queryParams.toString();
            const url = queryString ? `/pharmacy/prescriptions?${queryString}` : "/pharmacy/prescriptions";
            const res = await apiGet(url);
            prescriptions.value = res.data || [];
            return prescriptions.value;
        } finally {
            loading.value = false;
        }
    }

    async function fetchPrescriptionById(id) {
        loading.value = true;
        try {
            const res = await apiGet(`/pharmacy/prescriptions/${id}`);
            currentPrescription.value = res.data;
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function fetchPrescriptionByNumber(rxNumber) {
        loading.value = true;
        try {
            const res = await apiGet(`/pharmacy/prescriptions/number/${encodeURIComponent(rxNumber)}`);
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function createPrescription(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/pharmacy/prescriptions", dto);
            await fetchPrescriptions();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function dispensePrescription(id, dto) {
        loading.value = true;
        try {
            const res = await apiPost(`/pharmacy/prescriptions/${id}/dispense`, dto);
            await fetchPrescriptions();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function cancelPrescription(id, reason) {
        loading.value = true;
        try {
            const res = await apiPost(`/pharmacy/prescriptions/${id}/cancel`, { reason });
            await fetchPrescriptions();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function deletePrescription(id) {
        loading.value = true;
        try {
            const res = await apiDelete(`/pharmacy/prescriptions/${id}`);
            await fetchPrescriptions();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    // ═══════════════════════════════════════════
    //  2. PATIENT PROFILES (الملفات الطبية)
    // ═══════════════════════════════════════════
    async function searchPatientProfiles(query = "") {
        loading.value = true;
        try {
            const q = (query && query.trim()) ? query.trim() : " ";
            const url = `/pharmacy/patients/search?query=${encodeURIComponent(q)}`;
            const res = await apiGet(url);
            patientProfiles.value = res.data || [];
            return patientProfiles.value;
        } finally {
            loading.value = false;
        }
    }

    async function fetchPatientProfileByCustomer(customerId) {
        loading.value = true;
        try {
            const res = await apiGet(`/pharmacy/patients/customer/${customerId}`);
            return res.data || [];
        } finally {
            loading.value = false;
        }
    }

    async function createPatientProfile(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/pharmacy/patients", dto);
            await searchPatientProfiles();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function updatePatientProfile(id, dto) {
        loading.value = true;
        try {
            const res = await apiPut(`/pharmacy/patients/${id}`, dto);
            await searchPatientProfiles();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function deletePatientProfile(id) {
        loading.value = true;
        try {
            const res = await apiDelete(`/pharmacy/patients/${id}`);
            await searchPatientProfiles();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    // ═══════════════════════════════════════════
    //  3. CONTROLLED SUBSTANCES (أدوية الجدول)
    // ═══════════════════════════════════════════
    async function fetchControlledLogs(params = {}) {
        loading.value = true;
        try {
            const queryParams = new URLSearchParams();
            if (params.from) queryParams.append("from", params.from);
            if (params.to) queryParams.append("to", params.to);
            if (params.productId) queryParams.append("productId", params.productId);

            const queryString = queryParams.toString();
            const url = queryString ? `/pharmacy/controlled-substances/logs?${queryString}` : "/pharmacy/controlled-substances/logs";
            const res = await apiGet(url);
            controlledLogs.value = res.data || [];
            return controlledLogs.value;
        } finally {
            loading.value = false;
        }
    }

    async function logControlledDispense(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/pharmacy/controlled-substances/logs", dto);
            await fetchControlledLogs();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function checkControlledLimit(productId, quantity, prescriptionId = null) {
        try {
            const rxParam = prescriptionId ? `&prescriptionId=${encodeURIComponent(prescriptionId)}` : "";
            const res = await apiGet(`/pharmacy/controlled-substances/check-limit?productId=${productId}&quantity=${quantity}${rxParam}`, {
                headers: { disableToast: true }
            });
            return res.data || { isAllowed: true, isLimitExceeded: false, controlLevel: "None" };
        } catch {
            return { isAllowed: true, isLimitExceeded: false, controlLevel: "None" };
        }
    }

    // Regulatory Reports State
    const detailedReport = ref([]);
    const summaryReport = ref([]);

    async function fetchControlledDetailedReport(params) {
        loading.value = true;
        try {
            const queryParams = new URLSearchParams();
            if (params.from) queryParams.append("from", params.from);
            if (params.to) queryParams.append("to", params.to);
            if (params.productId) queryParams.append("productId", params.productId);

            const res = await apiGet(`/pharmacy/controlled-substances/reports/detailed?${queryParams.toString()}`);
            detailedReport.value = res.data || [];
            return detailedReport.value;
        } finally {
            loading.value = false;
        }
    }

    async function fetchControlledSummaryReport(params) {
        loading.value = true;
        try {
            const queryParams = new URLSearchParams();
            if (params.from) queryParams.append("from", params.from);
            if (params.to) queryParams.append("to", params.to);
            if (params.groupBy) queryParams.append("groupBy", params.groupBy);
            if (params.productId) queryParams.append("productId", params.productId);

            const res = await apiGet(`/pharmacy/controlled-substances/reports/summary?${queryParams.toString()}`);
            summaryReport.value = res.data || [];
            return summaryReport.value;
        } finally {
            loading.value = false;
        }
    }

    async function auditReportExport(payload) {
        try {
            await apiPost("/pharmacy/controlled-substances/reports/audit-export", payload);
        } catch (e) {
            console.warn("Failed to log report export audit", e);
        }
    }

    // ═══════════════════════════════════════════
    //  4. DRUG RECALLS (سحب الأدوية)
    // ═══════════════════════════════════════════
    async function fetchDrugRecalls(status = null) {
        loading.value = true;
        try {
            const url = status ? `/pharmacy/recalls?status=${encodeURIComponent(status)}` : "/pharmacy/recalls";
            const res = await apiGet(url);
            drugRecalls.value = res.data || [];
            return drugRecalls.value;
        } finally {
            loading.value = false;
        }
    }

    async function createDrugRecall(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/pharmacy/recalls", dto);
            await fetchDrugRecalls();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function updateDrugRecall(id, dto) {
        loading.value = true;
        try {
            const res = await apiPut(`/pharmacy/recalls/${id}`, dto);
            await fetchDrugRecalls();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function deleteDrugRecall(id) {
        loading.value = true;
        try {
            const res = await apiDelete(`/pharmacy/recalls/${id}`);
            await fetchDrugRecalls();
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function fetchAffectedCustomers(recallId) {
        loading.value = true;
        try {
            const res = await apiGet(`/pharmacy/recalls/${recallId}/affected-customers`);
            affectedCustomers.value = res.data || [];
            return affectedCustomers.value;
        } finally {
            loading.value = false;
        }
    }

    async function notifyRecallCustomer(recallId, dto) {
        loading.value = true;
        try {
            const res = await apiPost(`/pharmacy/recalls/${recallId}/notify-customer`, dto);
            await fetchAffectedCustomers(recallId);
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    // ═══════════════════════════════════════════
    //  5. DRUG DETAILS (بيانات وخصائص الدواء)
    // ═══════════════════════════════════════════
    async function fetchDrugDetail(productId) {
        try {
            const res = await apiGet(`/pharmacy/drugs/product/${productId}`, {
                headers: { disableToast: true }
            });
            return res.data;
        } catch {
            return null;
        }
    }

    async function upsertDrugDetail(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/pharmacy/drugs", dto);
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function searchByActiveIngredient(query = "") {
        try {
            const q = (query && query.trim()) ? query.trim() : " ";
            const res = await apiGet(`/pharmacy/drugs/search?query=${encodeURIComponent(q)}`, {
                headers: { disableToast: true }
            });
            return res.data || [];
        } catch {
            return [];
        }
    }

    async function fetchSubstitutes(productId) {
        loading.value = true;
        try {
            const res = await apiGet(`/pharmacy/drugs/product/${productId}/substitutes`, {
                headers: { disableToast: true }
            });
            return res.data || [];
        } catch (e) {
            console.error("Failed to fetch substitutes", e);
            return [];
        } finally {
            loading.value = false;
        }
    }

    // ═══════════════════════════════════════════
    //  6. DRUG DIRECTORY & API INTEGRATION (دليل الأدوية المركزي)
    // ═══════════════════════════════════════════
    const drugDirectory = ref([]);
    const directoryPagination = ref({ total: 0, per_page: 12, current_page: 1, last_page: 1, from: 0, to: 0 });
    const directoryMeta = ref({});

    async function fetchDrugDirectory(params = {}) {
        loading.value = true;
        try {
            const queryParams = new URLSearchParams();
            if (params.search) queryParams.append("search", params.search);
            if (params.company) queryParams.append("company", params.company);
            if (params.dosageForm) queryParams.append("dosageForm", params.dosageForm);
            if (params.imported) queryParams.append("imported", params.imported);
            if (params.description) queryParams.append("description", params.description);
            if (params.active) queryParams.append("active", params.active);
            if (params.dataQualityFilter) queryParams.append("dataQualityFilter", params.dataQualityFilter);
            if (params.regulatoryFilter) queryParams.append("regulatoryFilter", params.regulatoryFilter);
            if (params.inventoryFilter) queryParams.append("inventoryFilter", params.inventoryFilter);
            if (params.warningFilter) queryParams.append("warningFilter", params.warningFilter);
            if (params.sortBy) queryParams.append("sortBy", params.sortBy);
            if (params.page) queryParams.append("page", params.page);
            if (params.pageSize) queryParams.append("pageSize", params.pageSize);

            const queryString = queryParams.toString();
            const url = queryString ? `/pharmacy/directory?${queryString}` : "/pharmacy/directory";
            const res = await apiGet(url);
            
            drugDirectory.value = res.data?.data || res.data || [];
            if (res.data?.pagination) {
                directoryPagination.value = res.data.pagination;
            }
            if (res.data?.meta) {
                directoryMeta.value = res.data.meta;
            }
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function fetchDrugDirectoryItem(id) {
        loading.value = true;
        try {
            const res = await apiGet(`/pharmacy/directory/${id}`);
            return res.data?.data || res.data;
        } finally {
            loading.value = false;
        }
    }

    async function fetchDirectoryStats() {
        try {
            const res = await apiGet("/pharmacy/directory/stats");
            return res.data?.data || res.data;
        } catch (e) {
            console.error("Failed to fetch directory stats", e);
            return null;
        }
    }

    async function triggerSeedFromFile(path = null) {
        loading.value = true;
        try {
            const url = path ? `/pharmacy/directory/seed-from-file?path=${encodeURIComponent(path)}` : "/pharmacy/directory/seed-from-file";
            const res = await apiPost(url);
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    async function importDrugToInventory(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/pharmacy/directory/import", dto);
            return res.data?.data || res.data;
        } finally {
            loading.value = false;
        }
    }

    async function batchImportDrugs(dto) {
        loading.value = true;
        try {
            const res = await apiPost("/pharmacy/directory/batch-import", dto);
            return res.data?.data || res.data;
        } finally {
            loading.value = false;
        }
    }

    async function syncDrugApiData(payload) {
        loading.value = true;
        try {
            const res = await apiPost("/pharmacy/directory/sync", payload);
            return res.data;
        } finally {
            loading.value = false;
        }
    }

    return {
        // State
        prescriptions,
        currentPrescription,
        patientProfiles,
        currentPatientProfile,
        controlledLogs,
        detailedReport,
        summaryReport,
        drugRecalls,
        affectedCustomers,
        drugDirectory,
        directoryPagination,
        directoryMeta,
        loading,

        // Actions
        fetchPrescriptions,
        fetchPrescriptionById,
        fetchPrescriptionByNumber,
        createPrescription,
        dispensePrescription,
        cancelPrescription,
        deletePrescription,

        searchPatientProfiles,
        fetchPatientProfileByCustomer,
        createPatientProfile,
        updatePatientProfile,
        deletePatientProfile,

        fetchControlledLogs,
        logControlledDispense,
        checkControlledLimit,
        fetchControlledDetailedReport,
        fetchControlledSummaryReport,
        auditReportExport,

        fetchDrugRecalls,
        createDrugRecall,
        updateDrugRecall,
        deleteDrugRecall,
        fetchAffectedCustomers,
        notifyRecallCustomer,

        fetchDrugDetail,
        upsertDrugDetail,
        searchByActiveIngredient,
        fetchSubstitutes,

        // Drug Directory
        fetchDrugDirectory,
        fetchDrugDirectoryItem,
        fetchDirectoryStats,
        triggerSeedFromFile,
        importDrugToInventory,
        batchImportDrugs,
        syncDrugApiData
    };
});

