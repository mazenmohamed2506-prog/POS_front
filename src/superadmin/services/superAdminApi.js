import axios from "axios";
import { useToastStore } from "@/stores/base/toastStore";

let rawBase = import.meta.env.VITE_API_URL || "https://localhost:7142/api";
if (!rawBase.endsWith("/api") && !rawBase.endsWith("/api/")) {
    rawBase = rawBase.replace(/\/+$/, "") + "/api";
}
const API_BASE_URL = rawBase.replace(/\/+$/, "");

const superAdminClient = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache",
    },
});

// Request Interceptor: Attach superAdminToken
superAdminClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("superAdminToken");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response Interceptor: Discrete toast & error handling
superAdminClient.interceptors.response.use(
    (response) => {
        const toastStore = useToastStore();
        if (response.config.method && response.config.method !== "get") {
            const disableToast = response.config.headers?.disableToast;
            if (!disableToast) {
                const msg = response.data?.message || "تمت العملية بنجاح في منصة الإدارة";
                toastStore.addSuccessToast(msg, "منصة إدارة النظام");
            }
        }
        return response;
    },
    (error) => {
        const toastStore = useToastStore();
        const disableToast = error.config?.headers?.disableToast;
        if (disableToast) {
            return Promise.reject(error);
        }

        const status = error?.response?.status;
        const data = error?.response?.data;

        if (status === 401) {
            const isLoginRequest = error.config?.url?.includes("login");
            if (!isLoginRequest) {
                localStorage.removeItem("superAdminToken");
                localStorage.removeItem("superAdminUser");
                toastStore.addErrorToast("انتهت جلسة مدير المنصة، يرجى تسجيل الدخول مجدداً", "جلسة منتهية");
                window.location.hash = "/admin/login";
            }
        } else if (status === 403) {
            toastStore.addErrorToast(data?.message || "ليس لديك صلاحيات مدير المنصة للقيام بهذا الإجراء.", "غير مصرح");
        } else if (status === 429) {
            toastStore.addWarningToast(data?.message || "تم تجاوز الحد الأقصى للمحاولات. يرجى الانتظار.", "محاولات كثيرة");
        } else {
            const msg = data?.message || data?.detail || "حدث خطأ أثناء الاتصال بالخادم";
            toastStore.addErrorToast(msg, "خطأ في العملية");
        }

        return Promise.reject(error);
    }
);

// API Service Methods
export const superAdminApi = {
    // Auth
    login: (credentials) => superAdminClient.post("/superadmin/login", credentials, { headers: { disableToast: true } }),
    getProfile: () => superAdminClient.get("/superadmin/me"),
    changeSuperAdminPassword: (newPassword, securityPassword) => superAdminClient.post("/superadmin/change-password", { newPassword, securityPassword }),
    impersonate: (tenantId, branchId = null) => {
        const url = branchId ? `/superadmin/impersonate/${tenantId}?branchId=${branchId}` : `/superadmin/impersonate/${tenantId}`;
        return superAdminClient.post(url, {}, { headers: { disableToast: true } });
    },

    // Stats & Topology
    getOverviewStats: () => superAdminClient.get("/superadmin/stats/overview"),
    getSystemHealth: () => superAdminClient.get("/superadmin/stats/health", { headers: { disableToast: true } }),
    getHierarchyTree: () => superAdminClient.get("/superadmin/tenants/hierarchy-tree"),

    // Tenants
    getTenants: (params) => superAdminClient.get("/superadmin/tenants", { params }),
    getTenantDetail: (id) => superAdminClient.get(`/superadmin/tenants/${id}`),
    createTenant: (data) => superAdminClient.post("/superadmin/tenants", data),
    updateTenantBranding: (id, data) => superAdminClient.put(`/superadmin/tenants/${id}`, data),
    uploadTenantLogo: (file, tenantId = null) => {
        const formData = new FormData();
        formData.append("file", file);
        if (tenantId) {
            formData.append("tenantId", tenantId);
        }
        return superAdminClient.post("/superadmin/tenants/upload-logo", formData, {
            headers: { "Content-Type": "multipart/form-data" }
        });
    },
    updateTenantModules: (id, data) => superAdminClient.put(`/superadmin/tenants/${id}/modules`, data),
    toggleTenantStatus: (id, data) => superAdminClient.patch(`/superadmin/tenants/${id}/status`, data),
    getTenantAuditLogs: (id, params) => superAdminClient.get(`/superadmin/tenants/${id}/audit-logs`, { params }),
    resetTenantUserPassword: (tenantId, userId, newPassword) => superAdminClient.post(`/superadmin/tenants/${tenantId}/users/${userId}/reset-password`, { newPassword }),
    createTenantUser: (tenantId, data) => superAdminClient.post(`/superadmin/tenants/${tenantId}/users`, data),
    createPlatformUser: (data) => superAdminClient.post("/superadmin/users", data),
    deleteTenantUser: (tenantId, userId) => superAdminClient.delete(`/superadmin/tenants/${tenantId}/users/${userId}`),
    deletePlatformUser: (userId, securityPassword) => superAdminClient.delete(`/superadmin/users/${userId}`, {
        headers: securityPassword ? { "X-Security-Password": securityPassword.trim() } : {}
    }),
    updateSecurityPassword: (data) => superAdminClient.post("/superadmin/security/password", data),
    getAllPlatformUsers: (params) => superAdminClient.get("/superadmin/users", { params }),

    // Presets
    getPresets: () => superAdminClient.get("/superadmin/presets"),
    getPreset: (id) => superAdminClient.get(`/superadmin/presets/${id}`),
    createPreset: (data) => superAdminClient.post("/superadmin/presets", data),
    updatePreset: (id, data) => superAdminClient.put(`/superadmin/presets/${id}`, data),
    deletePreset: (id) => superAdminClient.delete(`/superadmin/presets/${id}`),

    // Tenant Branches & Warehouses Management
    createTenantBranch: (tenantId, data) => superAdminClient.post(`/superadmin/tenants/${tenantId}/branches`, data),
    updateTenantBranch: (tenantId, branchId, data) => superAdminClient.put(`/superadmin/tenants/${tenantId}/branches/${branchId}`, data),
    createTenantWarehouse: (tenantId, data) => superAdminClient.post(`/superadmin/tenants/${tenantId}/warehouses`, data),
    updateTenantWarehouse: (tenantId, warehouseId, data) => superAdminClient.put(`/superadmin/tenants/${tenantId}/warehouses/${warehouseId}`, data),
    linkTenantWarehouse: (tenantId, branchId, data) => superAdminClient.post(`/superadmin/tenants/${tenantId}/branches/${branchId}/warehouses`, data),
    unlinkTenantWarehouse: (tenantId, branchId, warehouseId) => superAdminClient.delete(`/superadmin/tenants/${tenantId}/branches/${branchId}/warehouses/${warehouseId}`),

    // Audit Logs
    getAuditLogs: (params) => superAdminClient.get("/superadmin/audit-logs", { params }),
    getAuditStats: () => superAdminClient.get("/superadmin/audit-logs/stats", { headers: { disableToast: true } }),
};

export default superAdminClient;
