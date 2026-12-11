import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { superAdminApi } from "../services/superAdminApi";
import { useAuthStore } from "@/stores/base/authStore";
import { isTokenValid } from "@/utilities/functions";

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

    const impersonateTenant = async (tenantId, router, targetRoute = "/") => {
        loading.value = true;
        try {
            const res = await superAdminApi.impersonate(tenantId);
            const data = res.data;

            // Open a normal tenant session with the impersonation token
            useAuthStore().applySession(data);

            // Mark session as impersonated
            sessionStorage.setItem("isImpersonated", "true");
            sessionStorage.setItem("impersonatedTenantName", data.tenantName || "Company");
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
