import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";
import { getApiErrorMessage } from "@/utilities/functions";

export const useExpenseStore = defineStore("expense", () => {
    // Required State
    const expensesList = ref([]);
    const expenseStats = ref({});
    const isLoading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    // 1. fetchExpenses (GET /api/Expenses)
    async function fetchExpenses(params = {}) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiGet("/Expenses", { params });
            expensesList.value = response.data || [];
            return response.data;
        } catch (err) {
            console.error("Failed to fetch expenses:", err);
            error.value = getApiErrorMessage(err, "حدث خطأ أثناء تحميل المصروفات");
            toastStore.addErrorToast(error.value);
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // 2. addExpense (POST /api/Expenses)
    async function addExpense(payload) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiPost("/Expenses", payload, false);
            toastStore.addSuccessToast(`تم تسجيل المصروف بقيمة ${payload.amount || 0} ج.م بنجاح`, "تسجيل مصروف جديد");
            
            // Reactivity: Refresh lists and stats
            await Promise.all([
                fetchExpenses(),
                fetchExpenseStats()
            ]);
            
            return response.data;
        } catch (err) {
            console.error("Failed to add expense:", err);
            const detail = getApiErrorMessage(err, "بيانات المصروف غير صالحة");
            error.value = detail;
            toastStore.addErrorToast(`السبب: ${detail}`, "فشل تسجيل المصروف");
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // 3. fetchExpenseStats (GET /api/Expenses/stats)
    async function fetchExpenseStats() {
        try {
            const response = await apiGet("/Expenses/stats");
            expenseStats.value = response.data || {};
            return response.data;
        } catch (err) {
            console.error("Failed to fetch expense stats:", err);
            return null;
        }
    }

    // 4. importExpenses (POST /api/Expenses/import)
    async function importExpenses(items) {
        isLoading.value = true;
        error.value = null;
        try {
            const response = await apiPost("/Expenses/import", { expenses: items }, false);
            const data = response.data;
            toastStore.addSuccessToast(`تم استيراد ${data.totalCreated || items.length} مصروف بنجاح`, "استيراد المصروفات");
            await Promise.all([
                fetchExpenses(),
                fetchExpenseStats()
            ]);
            return data;
        } catch (err) {
            console.error("Failed to import expenses:", err);
            const detail = getApiErrorMessage(err, "حدث خطأ أثناء استيراد المصروفات");
            toastStore.addErrorToast(detail, "فشل الاستيراد");
            throw err;
        } finally {
            isLoading.value = false;
        }
    }

    // Aliases for compatibility with older UI components
    const expenses = expensesList;
    const loading = isLoading;
    const logExpense = addExpense;

    return {
        // State
        expensesList,
        expenseStats,
        isLoading,
        error,
        
        // Aliases
        expenses,
        loading,

        // Actions
        fetchExpenses,
        addExpense,
        importExpenses,
        fetchExpenseStats,

        // Aliased actions
        logExpense
    };
});
