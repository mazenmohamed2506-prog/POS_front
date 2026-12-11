<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { Users, Plus, Pencil, Trash2, Search, KeyRound, RotateCcw, ShieldOff, UserCheck, UserX } from "lucide-vue-next";
import DeleteDialog from "@/components/DeleteDialog.vue";
import { useUserStore } from "@/modules/identity/stores/userStore";
import { useAuthStore } from "@/stores/base/authStore";
import { ACTIONS, buildPermissionGroups, roleLabel } from "@/modules/identity/permissionCatalog";

const { locale } = useI18n();
const userStore = useUserStore();
const auth = useAuthStore();
const ar = computed(() => locale.value === "ar");

const canCreate = computed(() => auth.can("/users", "create"));
const canEdit = computed(() => auth.can("/users", "edit"));
const canDelete = computed(() => auth.can("/users", "delete"));

const search = ref("");
const roleNames = ref([]);

const filteredUsers = computed(() => {
    const q = search.value.trim().toLowerCase();
    if (!q) return userStore.users;
    return userStore.users.filter(u => u.username.toLowerCase().includes(q) || u.role.toLowerCase().includes(q));
});

const roleOptions = computed(() =>
    roleNames.value
        .filter(r => r.name !== "Admin" || auth.isAdmin)
        .map(r => ({ label: roleLabel(r.name, locale.value), value: r.name }))
);

const roleSeverity = (name) => ({ Admin: "danger", Manager: "warn", Accountant: "info" })[name] ?? "secondary";

// ── Create / edit dialog ──
const showUserDialog = ref(false);
const editingUser = ref(null);
const userForm = ref({ username: "", password: "", role: "Employee" });
const formError = ref("");

const openCreate = () => {
    editingUser.value = null;
    userForm.value = { username: "", password: "", role: "Employee" };
    formError.value = "";
    showUserDialog.value = true;
};

const openEdit = (user) => {
    editingUser.value = user;
    userForm.value = { username: user.username, password: "", role: user.role };
    formError.value = "";
    showUserDialog.value = true;
};

const saveUser = async () => {
    formError.value = "";
    const { username, password, role } = userForm.value;
    if (!username.trim()) {
        formError.value = ar.value ? "اسم المستخدم مطلوب" : "Username is required";
        return;
    }
    if ((!editingUser.value || password) && password.length < 8) {
        formError.value = ar.value ? "كلمة المرور يجب ألا تقل عن 8 أحرف" : "Password must be at least 8 characters";
        return;
    }
    try {
        if (editingUser.value) {
            await userStore.updateUser(editingUser.value.id, { username, password: password || null, role });
        } else {
            await userStore.createUser({ username, password, role });
        }
        showUserDialog.value = false;
    } catch (err) {
        formError.value = err?.response?.data?.message || "";
    }
};

// ── Delete ──
const deleteTarget = ref(null);
const showDelete = computed({
    get: () => !!deleteTarget.value,
    set: (v) => { if (!v) deleteTarget.value = null; },
});
const confirmDelete = async () => {
    try {
        await userStore.deleteUser(deleteTarget.value.id);
    } finally {
        deleteTarget.value = null;
    }
};

// ── Per-user permission exceptions ──
const showPermDialog = ref(false);
const permUser = ref(null);
const permData = ref(null);
const permLoading = ref(false);
const permGroups = computed(() => buildPermissionGroups(userStore.pages, locale.value));

const overrideFor = (pageId) => permData.value?.overrides?.find(o => o.pageId === pageId) ?? null;
const effectiveFor = (path) => permData.value?.effective?.[path] ?? [];

const openPermissions = async (user) => {
    permUser.value = user;
    permData.value = null;
    showPermDialog.value = true;
    permLoading.value = true;
    try {
        if (!userStore.pages.length) await userStore.fetchPages();
        permData.value = await userStore.fetchUserPermissions(user.id);
    } finally {
        permLoading.value = false;
    }
};

const reloadPermissions = async () => {
    permData.value = await userStore.fetchUserPermissions(permUser.value.id);
    await userStore.fetchUsers();
};

/** Toggle one action for one page: writes an override holding the new action set. */
const toggleAction = async (row, action) => {
    const current = new Set(effectiveFor(row.path));
    if (current.has(action)) {
        current.delete(action);
        if (action === "view") current.clear();
    } else {
        current.add(action);
        current.add("view");
    }
    const actions = [...current];
    await userStore.setUserOverride(permUser.value.id, row.pageId, actions, actions.length === 0);
    await reloadPermissions();
};

const toggleSwitch = async (row) => {
    const enabled = effectiveFor(row.path).includes("view");
    const actions = enabled ? [] : ["view"];
    await userStore.setUserOverride(permUser.value.id, row.pageId, actions, actions.length === 0);
    await reloadPermissions();
};

const resetToRole = async (row) => {
    await userStore.removeUserOverride(permUser.value.id, row.pageId);
    await reloadPermissions();
};

onMounted(async () => {
    await Promise.all([userStore.fetchUsers(), userStore.fetchRoleNames().then(r => (roleNames.value = r))]);
});
</script>

<template>
    <div class="p-4 max-w-7xl mx-auto flex flex-col gap-5">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
                <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-50 flex items-center gap-2.5">
                    <Users class="text-primary" :size="26" />
                    {{ ar ? "المستخدمون" : "Users" }}
                </h1>
                <p class="text-sm text-surface-500 mt-1">
                    {{ ar ? "حسابات الدخول وأدوارها، واستثناءات الصلاحيات لكل مستخدم" : "Login accounts, their roles, and per-user permission exceptions" }}
                </p>
            </div>
            <Button v-if="canCreate" :label="ar ? 'مستخدم جديد' : 'New user'" @click="openCreate">
                <template #icon><Plus :size="18" /></template>
            </Button>
        </div>

        <div class="content-card p-4 flex flex-col gap-4">
            <div class="relative w-full max-w-xs">
                <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                <InputText v-model="search" :placeholder="ar ? 'بحث بالاسم أو الدور' : 'Search by name or role'" class="ps-9 w-full" size="small" />
            </div>

            <DataTable :value="filteredUsers" :loading="userStore.loading" paginator :rows="15" dataKey="id" stripedRows scrollable
                :emptyMessage="ar ? 'لا يوجد مستخدمون' : 'No users'">
                <Column field="username" :header="ar ? 'اسم المستخدم' : 'Username'" sortable style="min-width: 180px">
                    <template #body="{ data }">
                        <span class="font-semibold">{{ data.username }}</span>
                        <span v-if="data.username === auth.userName" class="ms-2 text-xs text-primary">({{ ar ? "أنت" : "you" }})</span>
                    </template>
                </Column>
                <Column field="role" :header="ar ? 'الدور' : 'Role'" sortable style="min-width: 140px">
                    <template #body="{ data }">
                        <Tag :value="roleLabel(data.role, locale)" :severity="roleSeverity(data.role)" />
                    </template>
                </Column>
                <Column :header="ar ? 'استثناءات' : 'Exceptions'" style="min-width: 110px">
                    <template #body="{ data }">
                        <Tag v-if="data.overrideCount" :value="String(data.overrideCount)" severity="warn" />
                        <span v-else class="text-surface-400">—</span>
                    </template>
                </Column>
                <Column field="isActive" :header="ar ? 'الحالة' : 'Status'" style="min-width: 110px">
                    <template #body="{ data }">
                        <Tag :value="data.isActive ? (ar ? 'نشط' : 'Active') : (ar ? 'معطل' : 'Disabled')" :severity="data.isActive ? 'success' : 'secondary'" />
                    </template>
                </Column>
                <Column :header="ar ? 'إجراءات' : 'Actions'" style="min-width: 200px">
                    <template #body="{ data }">
                        <div class="flex items-center gap-1">
                            <Button v-if="canEdit" text rounded size="small" severity="secondary" v-tooltip.top="ar ? 'تعديل' : 'Edit'" @click="openEdit(data)">
                                <template #icon><Pencil :size="16" /></template>
                            </Button>
                            <Button v-if="canEdit && data.role !== 'Admin'" text rounded size="small" severity="info" v-tooltip.top="ar ? 'استثناءات الصلاحيات' : 'Permission exceptions'" @click="openPermissions(data)">
                                <template #icon><KeyRound :size="16" /></template>
                            </Button>
                            <Button v-if="canEdit && data.username !== auth.userName" text rounded size="small" :severity="data.isActive ? 'warn' : 'success'"
                                v-tooltip.top="data.isActive ? (ar ? 'تعطيل' : 'Disable') : (ar ? 'تفعيل' : 'Enable')" @click="userStore.toggleUserActive(data.id)">
                                <template #icon><UserX v-if="data.isActive" :size="16" /><UserCheck v-else :size="16" /></template>
                            </Button>
                            <Button v-if="canDelete && data.username !== auth.userName" text rounded size="small" severity="danger" v-tooltip.top="ar ? 'حذف' : 'Delete'" @click="deleteTarget = data">
                                <template #icon><Trash2 :size="16" /></template>
                            </Button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- Create / edit user -->
        <Dialog v-model:visible="showUserDialog" modal :header="editingUser ? (ar ? 'تعديل مستخدم' : 'Edit user') : (ar ? 'مستخدم جديد' : 'New user')" :style="{ width: '440px' }">
            <div class="flex flex-col gap-4 py-2">
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-sm">{{ ar ? "اسم المستخدم" : "Username" }}</label>
                    <InputText v-model="userForm.username" fluid autocomplete="off" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-sm">
                        {{ ar ? "كلمة المرور" : "Password" }}
                        <span v-if="editingUser" class="font-normal text-surface-400 text-xs">({{ ar ? "اتركها فارغة لعدم التغيير" : "leave empty to keep" }})</span>
                    </label>
                    <InputText v-model="userForm.password" type="password" fluid autocomplete="new-password" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-sm">{{ ar ? "الدور" : "Role" }}</label>
                    <Select v-model="userForm.role" :options="roleOptions" optionLabel="label" optionValue="value" fluid />
                </div>
                <p v-if="formError" class="text-sm text-red-500">{{ formError }}</p>
            </div>
            <template #footer>
                <Button :label="ar ? 'إلغاء' : 'Cancel'" severity="secondary" text @click="showUserDialog = false" />
                <Button :label="ar ? 'حفظ' : 'Save'" :loading="userStore.loading" @click="saveUser" />
            </template>
        </Dialog>

        <!-- Per-user permission exceptions -->
        <Dialog v-model:visible="showPermDialog" modal :style="{ width: '820px', maxWidth: '95vw' }"
            :header="(ar ? 'استثناءات صلاحيات: ' : 'Permission exceptions: ') + (permUser?.username ?? '')">
            <p class="text-sm text-surface-500 mb-3">
                {{ ar
                    ? "الصلاحيات تأتي من الدور. أي تغيير هنا يصبح استثناءً لهذا المستخدم وحده ويتغلب على الدور، ويمكن إرجاعه للدور في أي وقت."
                    : "Permissions come from the role. A change here becomes an exception for this user only and wins over the role; it can be reset at any time." }}
            </p>
            <div v-if="permLoading" class="py-10 flex justify-center"><ProgressSpinner style="width: 40px; height: 40px" /></div>
            <div v-else-if="permData" class="flex flex-col gap-5 max-h-[60vh] overflow-y-auto">
                <div v-for="group in permGroups" :key="group.label">
                    <h4 class="font-bold text-sm text-surface-600 dark:text-surface-300 mb-2">{{ group.label }}</h4>
                    <table class="w-full text-sm">
                        <tbody>
                            <tr v-for="row in group.rows" :key="row.pageId" class="border-b border-surface-100 dark:border-surface-800">
                                <td class="py-2 pe-2">
                                    {{ row.label }}
                                    <Tag v-if="overrideFor(row.pageId)" :value="overrideFor(row.pageId).isDenied ? (ar ? 'محجوب' : 'Denied') : (ar ? 'استثناء' : 'Exception')"
                                        :severity="overrideFor(row.pageId).isDenied ? 'danger' : 'warn'" class="ms-2 text-xs" />
                                </td>
                                <td v-if="row.switchOnly" class="py-2" :colspan="ACTIONS.length">
                                    <ToggleSwitch :modelValue="effectiveFor(row.path).includes('view')" @update:modelValue="toggleSwitch(row)" />
                                </td>
                                <template v-else>
                                    <td v-for="a in ACTIONS" :key="a.key" class="py-2 text-center whitespace-nowrap">
                                        <label class="inline-flex items-center gap-1 cursor-pointer text-xs">
                                            <Checkbox :modelValue="effectiveFor(row.path).includes(a.key)" binary @update:modelValue="toggleAction(row, a.key)" />
                                            {{ ar ? a.ar : a.en }}
                                        </label>
                                    </td>
                                </template>
                                <td class="py-2 text-end w-10">
                                    <Button v-if="overrideFor(row.pageId)" text rounded size="small" severity="secondary" v-tooltip.top="ar ? 'إرجاع لصلاحية الدور' : 'Reset to role'" @click="resetToRole(row)">
                                        <template #icon><RotateCcw :size="14" /></template>
                                    </Button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
            <div v-else class="py-6 text-center text-surface-500 flex flex-col items-center gap-2">
                <ShieldOff :size="28" />
                {{ ar ? "تعذر تحميل الصلاحيات" : "Could not load permissions" }}
            </div>
        </Dialog>

        <DeleteDialog v-model="showDelete" :itemName="deleteTarget?.username" :confirm="confirmDelete" />
    </div>
</template>
