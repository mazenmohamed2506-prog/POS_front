import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";

/** Users, roles with their permission matrix, and the page catalog. */
export const useUserStore = defineStore("user", () => {
    const users = ref([]);
    const roles = ref([]); // [{ id, name, isSystem, isAdmin, userCount, permissions: { path: [actions] } }]
    const pages = ref([]); // [{ id, name, path }]
    const loading = ref(false);
    const toastStore = useToastStore();

    const errorMessage = (err, fallback) => err?.response?.data?.message || fallback;

    async function run(task, fallbackError) {
        loading.value = true;
        try {
            return await task();
        } catch (err) {
            toastStore.addErrorToast(errorMessage(err, fallbackError));
            throw err;
        } finally {
            loading.value = false;
        }
    }

    // ── Users ──
    async function fetchUsers() {
        return run(async () => {
            const res = await apiGet("/Users");
            users.value = res.data || [];
        }, "حدث خطأ أثناء تحميل المستخدمين");
    }

    async function createUser(payload) {
        return run(async () => {
            await apiPost("/Users", payload, false);
            toastStore.addSuccessToast("تم إنشاء المستخدم");
            await fetchUsers();
        }, "تعذر إنشاء المستخدم");
    }

    async function updateUser(id, payload) {
        return run(async () => {
            await apiPut(`/Users/${id}`, payload, false);
            toastStore.addSuccessToast("تم تحديث المستخدم");
            await fetchUsers();
        }, "تعذر تحديث المستخدم");
    }

    async function toggleUserActive(id) {
        return run(async () => {
            await apiPatch(`/Users/${id}/toggle-active`, {}, false);
            await fetchUsers();
        }, "تعذر تغيير حالة المستخدم");
    }

    async function deleteUser(id) {
        return run(async () => {
            await apiDelete(`/Users/${id}`, {}, false);
            toastStore.addSuccessToast("تم حذف المستخدم");
            await fetchUsers();
        }, "تعذر حذف المستخدم");
    }

    // ── Pages ──
    async function fetchPages() {
        const res = await apiGet("/Pages");
        pages.value = res.data || [];
        return pages.value;
    }

    // ── Roles ──
    /** Role names only (for the user form); readable with the /users page. */
    async function fetchRoleNames() {
        const res = await apiGet("/Users/roles");
        return res.data || [];
    }

    /** Roles with their full matrix; needs the /rbac page. */
    async function fetchRoles() {
        return run(async () => {
            const res = await apiGet("/Roles");
            roles.value = res.data || [];
        }, "حدث خطأ أثناء تحميل الأدوار");
    }

    async function createRole(name, copyFromRoleId = null) {
        return run(async () => {
            const res = await apiPost("/Roles", { name, copyFromRoleId }, false);
            toastStore.addSuccessToast("تم إنشاء الدور");
            await fetchRoles();
            return res.data?.roleId;
        }, "تعذر إنشاء الدور");
    }

    /** permissions: { [pageId]: ["view", "edit", ...] } */
    async function saveRolePermissions(roleId, permissions) {
        return run(async () => {
            const body = {
                permissions: Object.entries(permissions).map(([pageId, actions]) => ({ pageId: Number(pageId), actions })),
            };
            await apiPut(`/Roles/${roleId}/permissions`, body, false);
            toastStore.addSuccessToast("تم حفظ صلاحيات الدور");
            await fetchRoles();
        }, "تعذر حفظ الصلاحيات");
    }

    async function deleteRole(id) {
        return run(async () => {
            await apiDelete(`/Roles/${id}`, {}, false);
            toastStore.addSuccessToast("تم حذف الدور");
            await fetchRoles();
        }, "تعذر حذف الدور");
    }

    // ── Per-user overrides ──
    async function fetchUserPermissions(userId) {
        const res = await apiGet(`/Permissions/user/${userId}`);
        return res.data;
    }

    async function setUserOverride(userId, pageId, actions, isDenied) {
        return run(async () => {
            await apiPost("/Permissions/set-override", { targetUserId: userId, pageId, actions, isDenied }, false);
        }, "تعذر حفظ الاستثناء");
    }

    async function removeUserOverride(userId, pageId) {
        return run(async () => {
            await apiDelete(`/Permissions/override?targetUserId=${userId}&pageId=${pageId}`, {}, false);
        }, "تعذر إزالة الاستثناء");
    }

    return {
        users, roles, pages, loading,
        fetchUsers, createUser, updateUser, toggleUserActive, deleteUser,
        fetchPages, fetchRoleNames, fetchRoles, createRole, saveRolePermissions, deleteRole,
        fetchUserPermissions, setUserOverride, removeUserOverride,
    };
});
