import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { apiGet, apiPost } from "@/utilities/fetchApi";

const STORAGE_KEY = "kayaSession";

/** Permission-only page keys (mirror backend KayaSeedData). */
export const PERMISSION_KEYS = {
    viewCosts: "/permissions/view-costs",
    approveSettlements: "/permissions/approve-settlements",
    finalApproveSettlements: "/permissions/final-approve-settlements",
    overrideOpenAdvance: "/permissions/override-open-advance",
};

function loadSession() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch {
        return null;
    }
}

/**
 * The signed-in user's session: identity, role, company branding and
 * per-page permissions (view / create / edit / delete / approve).
 */
export const useAuthStore = defineStore("auth", () => {
    const saved = loadSession();

    const user = ref(saved?.user ?? null); // { username, role, tenantId }
    const permissions = ref(saved?.permissions ?? {}); // { "/events": ["view","create",...] }
    const company = ref(saved?.company ?? { name: "Kaya Agency", logoUrl: null });
    const loading = ref(false);

    const isAuthenticated = computed(() => !!user.value && !!localStorage.getItem("accessToken"));
    const role = computed(() => user.value?.role ?? "");
    const userName = computed(() => user.value?.username ?? "");
    const pages = computed(() => Object.keys(permissions.value));
    const isAdmin = computed(() => ["Admin", "SuperAdmin"].includes(role.value));

    function persist() {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ user: user.value, permissions: permissions.value, company: company.value })
        );
    }

    /** Applies a login/impersonation response from the API. */
    function applySession(data) {
        localStorage.setItem("accessToken", data.token);
        user.value = { username: data.username, role: data.role, tenantId: data.tenantId ?? null };
        permissions.value = data.permissions ?? {};
        company.value = { name: data.companyName || data.tenantName || "Kaya Agency", logoUrl: data.logoUrl ?? null };
        persist();
    }

    async function login(username, password) {
        loading.value = true;
        try {
            const { data } = await apiPost("/auth/login", { username, password }, false);
            applySession(data);
            return user.value;
        } catch (err) {
            throw new Error(err.response?.data?.message || err.message || "بيانات الدخول غير صحيحة");
        } finally {
            loading.value = false;
        }
    }

    /** Re-reads the user's permissions (e.g. after an admin changed them). */
    async function refreshPermissions() {
        const { data } = await apiGet("/permissions/me");
        permissions.value = data ?? {};
        persist();
    }

    function hasPage(path) {
        return isAdmin.value || !!permissions.value[path];
    }

    /** True when the user may perform `action` (view|create|edit|delete|approve) on the page at `path`. */
    function can(path, action = "view") {
        return isAdmin.value || (permissions.value[path] ?? []).includes(action);
    }

    const canViewCosts = computed(() => hasPage(PERMISSION_KEYS.viewCosts));

    function setCompany(patch) {
        company.value = { ...company.value, ...patch };
        persist();
    }

    function logout() {
        user.value = null;
        permissions.value = {};
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem("accessToken");
        window.location.hash = "/login";
    }

    return {
        user,
        role,
        userName,
        permissions,
        pages,
        company,
        loading,
        isAuthenticated,
        isAdmin,
        canViewCosts,
        login,
        applySession,
        refreshPermissions,
        hasPage,
        can,
        setCompany,
        logout,
    };
});
