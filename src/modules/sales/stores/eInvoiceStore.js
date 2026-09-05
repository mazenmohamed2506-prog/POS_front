import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPut, apiPost } from "@/utilities/fetchApi";

export const useEInvoiceStore = defineStore("eInvoiceStore", () => {
    const config = ref({
        isEnabled: false,
        taxRegistrationNumber: "",
        companyTaxName: "",
        branchCode: "0",
        activityCode: "",
        clientId: "",
        hasClientSecret: false,
        posSerialNumber: "",
        hasPosPresharedKey: false,
        posOsVersion: "Windows",
        posModelFramework: "POS-V1",
        environment: "Sandbox",
        lastSyncAtUtc: null,
        lastSyncStatus: null,
        lastSyncError: null
    });

    const eInvoicesList = ref([]);
    const loading = ref(false);
    const saving = ref(false);

    const fetchConfiguration = async () => {
        loading.value = true;
        try {
            const res = await apiGet("/sales/e-invoices/configuration");
            config.value = res || config.value;
            return config.value;
        } catch (err) {
            console.error("Failed to load e-invoice config:", err);
            return null;
        } finally {
            loading.value = false;
        }
    };

    const updateConfiguration = async (payload) => {
        saving.value = true;
        try {
            const res = await apiPut("/sales/e-invoices/configuration", payload);
            config.value = res;
            return { success: true, data: res };
        } catch (err) {
            console.error("Failed to update e-invoice config:", err);
            return { 
                success: false, 
                message: err.message || "فشل حفظ إعدادات الفاتورة الإلكترونية" 
            };
        } finally {
            saving.value = false;
        }
    };

    const fetchEInvoices = async (status = null, search = null) => {
        loading.value = true;
        try {
            const params = {};
            if (status) params.status = status;
            if (search) params.search = search;
            const res = await apiGet("/sales/e-invoices/list", params);
            eInvoicesList.value = res || [];
            return eInvoicesList.value;
        } catch (err) {
            console.error("Failed to fetch e-invoices list:", err);
            return [];
        } finally {
            loading.value = false;
        }
    };

    const retrySubmission = async (orderId) => {
        try {
            const res = await apiPost(`/sales/e-invoices/orders/${orderId}/retry`);
            return { success: res?.isSuccess, data: res };
        } catch (err) {
            return { 
                success: false, 
                message: err.message || "فشل إعادة المحاولة" 
            };
        }
    };

    return {
        config,
        eInvoicesList,
        loading,
        saving,
        fetchConfiguration,
        updateConfiguration,
        fetchEInvoices,
        retrySubmission
    };
});
