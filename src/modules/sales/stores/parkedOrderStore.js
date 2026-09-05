import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiDelete } from "@/utilities/fetchApi";

export const useParkedOrderStore = defineStore("parkedOrderStore", () => {
    const parkedOrders = ref([]);
    const loading = ref(false);
    const saving = ref(false);

    const fetchParkedOrders = async () => {
        loading.value = true;
        try {
            const res = await apiGet("/sales/parked-orders");
            parkedOrders.value = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
            return parkedOrders.value;
        } catch (err) {
            console.error("Failed to load parked orders:", err);
            parkedOrders.value = [];
            return [];
        } finally {
            loading.value = false;
        }
    };

    const parkOrder = async (payload) => {
        saving.value = true;
        try {
            const res = await apiPost("/sales/parked-orders", payload);
            await fetchParkedOrders();
            return { success: true, data: res?.data || res };
        } catch (err) {
            console.error("Failed to park order:", err);
            return { success: false, message: err.message || "فشل تعليق الفاتورة" };
        } finally {
            saving.value = false;
        }
    };

    const resumeParkedOrder = async (id) => {
        if (!id || id === 'undefined') {
            return { success: false, message: "معرف الفاتورة غير صالح" };
        }
        loading.value = true;
        try {
            const res = await apiPost(`/sales/parked-orders/${id}/resume`);
            await fetchParkedOrders();
            return { success: true, data: res?.data || res };
        } catch (err) {
            console.error("Failed to resume parked order:", err);
            return { success: false, message: err.message || "فشل استئناف الفاتورة" };
        } finally {
            loading.value = false;
        }
    };

    const deleteParkedOrder = async (id) => {
        if (!id || id === 'undefined') {
            return { success: false, message: "معرف الفاتورة غير صالح" };
        }
        loading.value = true;
        try {
            await apiDelete(`/sales/parked-orders/${id}`);
            await fetchParkedOrders();
            return { success: true };
        } catch (err) {
            console.error("Failed to delete parked order:", err);
            return { success: false, message: err.message || "فشل حذف الفاتورة" };
        } finally {
            loading.value = false;
        }
    };

    return {
        parkedOrders,
        loading,
        saving,
        fetchParkedOrders,
        parkOrder,
        resumeParkedOrder,
        deleteParkedOrder
    };
});
