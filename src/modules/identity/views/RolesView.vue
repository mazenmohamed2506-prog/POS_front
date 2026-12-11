<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { KeyRound, Plus, Trash2, Save, Lock, Users as UsersIcon } from "lucide-vue-next";
import DeleteDialog from "@/components/DeleteDialog.vue";
import { useUserStore } from "@/modules/identity/stores/userStore";
import { useAuthStore } from "@/stores/base/authStore";
import { ACTIONS, buildPermissionGroups, roleLabel } from "@/modules/identity/permissionCatalog";

const { locale } = useI18n();
const ar = computed(() => locale.value === "ar");
const userStore = useUserStore();
const auth = useAuthStore();

const canCreate = computed(() => auth.can("/rbac", "create"));
const canEdit = computed(() => auth.can("/rbac", "edit"));
const canDelete = computed(() => auth.can("/rbac", "delete"));

const selectedRoleId = ref(null);
const selectedRole = computed(() => userStore.roles.find(r => r.id === selectedRoleId.value) ?? null);
const groups = computed(() => buildPermissionGroups(userStore.pages, locale.value));
const readOnly = computed(() => !canEdit.value || !selectedRole.value || selectedRole.value.isAdmin);

/** Working copy of the selected role's matrix: { [path]: Set(actions) } */
const draft = ref({});
const dirty = ref(false);

const loadDraft = () => {
    const perms = selectedRole.value?.permissions ?? {};
    draft.value = Object.fromEntries(Object.entries(perms).map(([path, actions]) => [path.toLowerCase(), new Set(actions)]));
    dirty.value = false;
};
watch(selectedRole, loadDraft);

const has = (row, action) => selectedRole.value?.isAdmin || !!draft.value[row.path.toLowerCase()]?.has(action);

const toggle = (row, action) => {
    if (readOnly.value) return;
    const key = row.path.toLowerCase();
    const set = new Set(draft.value[key] ?? []);
    if (set.has(action)) {
        set.delete(action);
        if (action === "view") set.clear(); // nothing works without view
    } else {
        set.add(action);
        set.add("view");
    }
    draft.value = { ...draft.value, [key]: set };
    dirty.value = true;
};

/** Grant or clear a whole row at once. */
const toggleRow = (row) => {
    if (readOnly.value) return;
    const key = row.path.toLowerCase();
    const full = row.switchOnly ? ["view"] : ACTIONS.map(a => a.key);
    const isFull = full.every(a => draft.value[key]?.has(a));
    draft.value = { ...draft.value, [key]: new Set(isFull ? [] : full) };
    dirty.value = true;
};

const save = async () => {
    const payload = {};
    for (const group of groups.value) {
        for (const row of group.rows) {
            const set = draft.value[row.path.toLowerCase()];
            if (set?.size) payload[row.pageId] = [...set];
        }
    }
    await userStore.saveRolePermissions(selectedRoleId.value, payload);
    loadDraft();
};

// ── New role ──
const showNewRole = ref(false);
const newRole = ref({ name: "", copyFrom: null });
const copyOptions = computed(() => userStore.roles.map(r => ({ label: roleLabel(r.name, locale.value), value: r.id })));

const createRole = async () => {
    if (!newRole.value.name.trim()) return;
    const id = await userStore.createRole(newRole.value.name.trim(), newRole.value.copyFrom);
    showNewRole.value = false;
    newRole.value = { name: "", copyFrom: null };
    if (id) selectedRoleId.value = id;
};

// ── Delete role ──
const showDelete = ref(false);
const deleteRole = async () => {
    await userStore.deleteRole(selectedRoleId.value);
    selectedRoleId.value = userStore.roles[0]?.id ?? null;
};

onMounted(async () => {
    await Promise.all([userStore.fetchRoles(), userStore.fetchPages()]);
    selectedRoleId.value = userStore.roles.find(r => !r.isAdmin)?.id ?? userStore.roles[0]?.id ?? null;
});
</script>

<template>
    <div class="p-4 max-w-7xl mx-auto flex flex-col gap-5">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
                <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-50 flex items-center gap-2.5">
                    <KeyRound class="text-primary" :size="26" />
                    {{ ar ? "الأدوار والصلاحيات" : "Roles & Permissions" }}
                </h1>
                <p class="text-sm text-surface-500 mt-1">
                    {{ ar ? "لكل دور: ما الصفحات التي يراها، وما المسموح له فيها (عرض، إضافة، تعديل، حذف، اعتماد)" : "For each role: which pages it sees and what it may do there" }}
                </p>
            </div>
            <Button v-if="canCreate" :label="ar ? 'دور جديد' : 'New role'" outlined @click="showNewRole = true">
                <template #icon><Plus :size="18" /></template>
            </Button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4">
            <!-- Role list -->
            <div class="content-card p-2 flex flex-col gap-1 h-fit">
                <button v-for="role in userStore.roles" :key="role.id" type="button"
                    class="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-start transition-colors"
                    :class="role.id === selectedRoleId ? 'bg-primary/10 text-primary font-bold' : 'hover:bg-surface-100 dark:hover:bg-surface-800'"
                    @click="selectedRoleId = role.id">
                    <span class="flex items-center gap-2">
                        <Lock v-if="role.isAdmin" :size="14" />
                        {{ roleLabel(role.name, locale) }}
                    </span>
                    <span class="flex items-center gap-1 text-xs text-surface-400"><UsersIcon :size="12" />{{ role.userCount }}</span>
                </button>
            </div>

            <!-- Matrix -->
            <div v-if="selectedRole" class="content-card p-4 flex flex-col gap-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h3 class="font-bold text-lg">{{ roleLabel(selectedRole.name, locale) }}</h3>
                    <div class="flex items-center gap-2">
                        <Button v-if="canDelete && !selectedRole.isSystem" :label="ar ? 'حذف الدور' : 'Delete role'" severity="danger" text size="small" @click="showDelete = true">
                            <template #icon><Trash2 :size="16" /></template>
                        </Button>
                        <Button v-if="!readOnly" :label="ar ? 'حفظ' : 'Save'" size="small" :disabled="!dirty" :loading="userStore.loading" @click="save">
                            <template #icon><Save :size="16" /></template>
                        </Button>
                    </div>
                </div>

                <p v-if="selectedRole.isAdmin" class="text-sm rounded-lg p-3 bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
                    {{ ar ? "دور مدير النظام يملك كل الصلاحيات دائماً ولا يمكن تقييده." : "The Admin role always has every permission and cannot be restricted." }}
                </p>

                <div class="overflow-x-auto">
                    <table class="w-full text-sm">
                        <thead>
                            <tr class="text-surface-500 text-xs">
                                <th class="text-start py-2 font-semibold">{{ ar ? "الصفحة" : "Page" }}</th>
                                <th v-for="a in ACTIONS" :key="a.key" class="py-2 font-semibold w-20">{{ ar ? a.ar : a.en }}</th>
                            </tr>
                        </thead>
                        <tbody v-for="group in groups" :key="group.label">
                            <tr>
                                <td :colspan="ACTIONS.length + 1" class="pt-4 pb-1 font-bold text-primary text-xs uppercase tracking-wide">{{ group.label }}</td>
                            </tr>
                            <tr v-for="row in group.rows" :key="row.pageId" class="border-b border-surface-100 dark:border-surface-800">
                                <td class="py-2">
                                    <button type="button" class="text-start hover:text-primary" :class="{ 'cursor-default': readOnly }" @click="toggleRow(row)">
                                        {{ row.label }}
                                    </button>
                                </td>
                                <td v-if="row.switchOnly" :colspan="ACTIONS.length" class="py-2">
                                    <ToggleSwitch :modelValue="has(row, 'view')" :disabled="readOnly" @update:modelValue="toggle(row, 'view')" />
                                </td>
                                <template v-else>
                                    <td v-for="a in ACTIONS" :key="a.key" class="py-2 text-center">
                                        <Checkbox :modelValue="has(row, a.key)" binary :disabled="readOnly" @update:modelValue="toggle(row, a.key)" />
                                    </td>
                                </template>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <Dialog v-model:visible="showNewRole" modal :header="ar ? 'دور جديد' : 'New role'" :style="{ width: '420px' }">
            <div class="flex flex-col gap-4 py-2">
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-sm">{{ ar ? "اسم الدور" : "Role name" }}</label>
                    <InputText v-model="newRole.name" fluid />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-sm">{{ ar ? "ابدأ بنسخة من (اختياري)" : "Start from a copy of (optional)" }}</label>
                    <Select v-model="newRole.copyFrom" :options="copyOptions" optionLabel="label" optionValue="value" showClear fluid />
                </div>
            </div>
            <template #footer>
                <Button :label="ar ? 'إلغاء' : 'Cancel'" severity="secondary" text @click="showNewRole = false" />
                <Button :label="ar ? 'إنشاء' : 'Create'" :loading="userStore.loading" @click="createRole" />
            </template>
        </Dialog>

        <DeleteDialog v-model="showDelete" :itemName="selectedRole ? roleLabel(selectedRole.name, locale) : ''" :confirm="deleteRole" />
    </div>
</template>
