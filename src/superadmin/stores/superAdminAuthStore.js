import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { superAdminApi } from "../services/superAdminApi";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { isTokenValid } from "@/utilities/functions";
import { resetBusinessContext } from "@/composables/useBusinessContext";

export const useSuperAdminAuthStore = defineStore("superAdminAuth", () => {
    const token = ref(localStorage.getItem("superAdminToken") || "");
    const user = ref(JSON.parse(localStorage.getItem("superAdminUser") || "null"));
    const loading = ref(false);

    const isAuthenticated = computed(() => isTokenValid(token.value) && !!user.value);

    const login = async (username, password) => {
        loading.value = true;
        try {
            const res = await superAdminApi.login({ username, password });
            const data = res.data;

            token.value = data.token;
            user.value = {
                username: data.username,
                role: data.role,
                isSuperAdmin: data.isSuperAdmin,
                expiresAt: data.expiresAt,
            };

            localStorage.setItem("superAdminToken", data.token);
            localStorage.setItem("superAdminUser", JSON.stringify(user.value));

            return data;
        } finally {
            loading.value = false;
        }
    };

    const logout = () => {
        token.value = "";
        user.value = null;
        localStorage.removeItem("superAdminToken");
        localStorage.removeItem("superAdminUser");
    };

    const impersonateTenant = async (tenantId, router, branchId = null, targetRoute = "/dashboard") => {
        loading.value = true;
        try {
            const res = await superAdminApi.impersonate(tenantId, branchId);
            const data = res.data;

            // Set tenant session in tenant storage
            const posStore = usePosStore();
            posStore.token = data.token;
            posStore.role = data.role || "Admin";
            posStore.user = data.username;
            posStore.userName = data.username;
            posStore.tenantId = data.tenantId;
            posStore.enabledModules = data.enabledModules || [];
            posStore.tenantFeatures = data.features || null;
            posStore.isAuthenticated = true;

            if (data.activeBranchId) {
                posStore.activeBranchId = data.activeBranchId;
                posStore.activeBranchName = data.activeBranchName || "";
                localStorage.setItem("activeBranchId", data.activeBranchId.toString());
                localStorage.setItem("activeBranchName", data.activeBranchName || "");
            }

            localStorage.setItem("accessToken", data.token);
            localStorage.setItem("role", data.role || "Admin");
            localStorage.setItem("userName", data.username);
            localStorage.setItem("user", JSON.stringify({ username: data.username, role: data.role }));
            localStorage.setItem("TenantId", data.tenantId);

            // Mark session as impersonated
            sessionStorage.setItem("isImpersonated", "true");
            sessionStorage.setItem("impersonatedTenantName", data.tenantName || "Store");
            sessionStorage.setItem("impersonatedTenantId", data.tenantId);

            // Navigate into tenant route
            if (router) {
                router.push(targetRoute);
            }

            return data;
        } finally {
            loading.value = false;
        }
    };

    return {
        token,
        user,
        loading,
        isAuthenticated,
        login,
        logout,
        impersonateTenant,
    };
});
