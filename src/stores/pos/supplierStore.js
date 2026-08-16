import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";

export const useSupplierStore = defineStore("supplier", () => {
    const suppliers = ref([]);
    const loading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    function mapApiSupplierToFrontend(apiSupplier) {
        return {
            id: apiSupplier.id,
            name: apiSupplier.name || "",
            phone: apiSupplier.phone || "",
            email: apiSupplier.email || "",
            address: apiSupplier.address || "",
            taxNumber: apiSupplier.taxNumber || "",
            notes: apiSupplier.notes || "",
        };
    }

    async function fetchSuppliers() {
        loading.value = true;
        error.value = null;
        try {
            const response = await apiGet("/Suppliers");
            const rawSuppliers = response.data || [];
            suppliers.value = rawSuppliers.map(mapApiSupplierToFrontend);
        } catch (err) {
            console.error("Failed to fetch suppliers:", err);
            error.value = err.message || "Failed to load suppliers";
            toastStore.addErrorToast("حدث خطأ أثناء تحميل الموردين");
        } finally {
            loading.value = false;
        }
    }

    async function fetchSupplierBalance(supplierId) {
        try {
            const response = await apiGet(`/suppliers/${supplierId}/balance`);
            return response.data; // { totalPurchases, totalPaid, remainingBalance }
        } catch (err) {
            console.error("Failed to fetch supplier balance:", err);
            return null;
        }
    }

    async function getSupplierById(id) {
        loading.value = true;
        error.value = null;
        try {
            const [supplierRes, balanceData] = await Promise.all([
                apiGet(`/Suppliers/${id}`).catch(err => {
                    console.error("Failed to fetch supplier main details:", err);
                    return { data: null };
                }),
                fetchSupplierBalance(id)
            ]);

            const responseData = supplierRes.data;

            if (responseData && responseData.supplier) {
                const finSummary = {
                    ...(responseData.financialSummary || {}),
                    ...(balanceData || {})
                };
                return {
                    supplier: mapApiSupplierToFrontend(responseData.supplier),
                    financialSummary: finSummary,
                    outstandingBalance: balanceData?.remainingBalance ?? responseData.outstandingBalance ?? 0,
                    purchases: responseData.purchases || [],
                    paymentHistory: responseData.paymentHistory || []
                };
            }

            const supplierData = responseData ? mapApiSupplierToFrontend(responseData) : { id, name: "" };
            const finSummary = balanceData || {
                totalPurchases: responseData?.totalPurchases || 0,
                totalPaid: responseData?.totalPaid || 0,
                remainingBalance: responseData?.remainingBalance || responseData?.outstandingBalance || 0
            };

            return {
                supplier: supplierData,
                financialSummary: finSummary,
                outstandingBalance: finSummary.remainingBalance ?? 0,
                purchases: responseData?.purchases || [],
                paymentHistory: responseData?.paymentHistory || []
            };
        } catch (err) {
            console.error("Failed to fetch supplier:", err);
            error.value = err.message || "Failed to load supplier";
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function createSupplier(supplierData) {
        loading.value = true;
        error.value = null;
        try {
            const payload = {
                name: supplierData.name,
                phone: supplierData.phone || null,
                email: supplierData.email || null,
                address: supplierData.address || null,
                taxNumber: supplierData.taxNumber || null,
                notes: supplierData.notes || null,
            };

            await apiPost("/Suppliers", payload, false);
            toastStore.addSuccessToast(`تم إضافة المورد "${supplierData.name}" بنجاح`, "إضافة مورد جديد");
            await fetchSuppliers();
        } catch (err) {
            console.error("Failed to create supplier:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء إضافة المورد";
            toastStore.addErrorToast(`السبب: ${typeof detail === "string" ? detail : "بيانات غير صالحة"}`, "فشل إضافة المورد");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function updateSupplier(id, supplierData) {
        loading.value = true;
        error.value = null;
        try {
            const payload = {
                name: supplierData.name,
                phone: supplierData.phone || null,
                email: supplierData.email || null,
                address: supplierData.address || null,
                taxNumber: supplierData.taxNumber || null,
                notes: supplierData.notes || null,
            };

            await apiPut(`/Suppliers/${id}`, payload, false);
            toastStore.addSuccessToast(`تم تحديث بيانات المورد "${supplierData.name}" بنجاح`, "تحديث بيانات مورد");
            await fetchSuppliers();
        } catch (err) {
            console.error("Failed to update supplier:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء تعديل المورد";
            toastStore.addErrorToast(`السبب: ${typeof detail === "string" ? detail : "خطأ أثناء حفظ التعديلات"}`, "فشل تعديل المورد");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function deleteSupplier(id) {
        loading.value = true;
        error.value = null;
        try {
            const sItem = suppliers.value.find(s => s.id === id);
            const sName = sItem ? sItem.name : `رقم ${id}`;
            await apiDelete(`/Suppliers/${id}`, {}, false);
            toastStore.addSuccessToast(`تم حذف المورد "${sName}" بنجاح`, "حذف مورد");
            await fetchSuppliers();
        } catch (err) {
            console.error("Failed to delete supplier:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء حذف المورد";
            toastStore.addErrorToast(`السبب: ${typeof detail === "string" ? detail : "المورد مرتبط بعمليات سابقة ولا يمكن حذفه"}`, "فشل حذف المورد");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function recordPayment(paymentData) {
        loading.value = true;
        error.value = null;
        try {
            await apiPost("/suppliers/payments", paymentData, false);
            toastStore.addSuccessToast(`تم تسديد الدفعة بقيمة ${paymentData.amount || 0} للمورد بنجاح`, "تسديد دفعة مورد");
            await fetchSuppliers();
        } catch (err) {
            console.error("Failed to record payment:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء تسجيل الدفعة";
            toastStore.addErrorToast(`السبب: ${typeof detail === "string" ? detail : "خطأ أثناء تنفيذ عملية السداد"}`, "فشل تسديد الدفعة");
            throw err;
        } finally {
            loading.value = false;
        }
    }


    async function importSuppliers(items) {
        loading.value = true;
        error.value = null;
        try {
            const response = await apiPost("/Suppliers/import", { suppliers: items }, false);
            const data = response.data;
            toastStore.addSuccessToast(`تم استيراد ${data.totalCreated || items.length} مورد بنجاح`, "استيراد الموردين");
            await fetchSuppliers();
            return data;
        } catch (err) {
            console.error("Failed to import suppliers:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء استيراد الموردين";
            toastStore.addErrorToast(detail, "فشل الاستيراد");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    return {
        suppliers,
        loading,
        error,
        fetchSuppliers,
        getSupplierById,
        fetchSupplierBalance,
        createSupplier,
        updateSupplier,
        deleteSupplier,
        importSuppliers,
        recordPayment,
    };
});
