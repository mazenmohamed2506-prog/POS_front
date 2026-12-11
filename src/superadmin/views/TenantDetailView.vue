<script setup>
import { ref, computed, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Building2, ArrowRight, LogIn, Power, Save, UserPlus, KeyRound, Trash2, Users, History } from "lucide-vue-next";
import { superAdminApi } from "../services/superAdminApi";
import { useSuperAdminAuthStore } from "../stores/superAdminAuthStore";
import { useToastStore } from "@/stores/base/toastStore";

const route = useRoute();
const router = useRouter();
const authStore = useSuperAdminAuthStore();
const toast = useToastStore();
const tenantId = route.params.id;

const tenant = ref(null);
const loading = ref(true);
const activeTab = ref("profile");

// Role ids match the backend seed (KayaSeedData).
const roleOptions = [
    { label: "مدير النظام", value: 1 },
    { label: "مدير", value: 2 },
    { label: "محاسب", value: 3 },
    { label: "موظف", value: 4 },
];

const load = async () => {
    loading.value = true;
    try {
        const res = await superAdminApi.getTenantDetail(tenantId);
        tenant.value = res.data;
        profile.value = {
            name: res.data.name,
            businessName: res.data.businessName || "",
            subdomain: res.data.subdomain || "",
            logoUrl: res.data.logoUrl || "",
            businessType: res.data.businessType || "events",
        };
    } finally {
        loading.value = false;
    }
};

// ── Profile ──
const profile = ref({ name: "", businessName: "", subdomain: "", logoUrl: "", businessType: "events" });
const savingProfile = ref(false);
const saveProfile = async () => {
    savingProfile.value = true;
    try {
        await superAdminApi.updateTenantBranding(tenantId, {
            ...profile.value,
            businessName: profile.value.businessName || null,
            subdomain: profile.value.subdomain || null,
            logoUrl: profile.value.logoUrl || null,
        });
        await load();
    } finally {
        savingProfile.value = false;
    }
};

// ── Status ──
const toggleStatus = async () => {
    const t = tenant.value;
    await superAdminApi.toggleTenantStatus(tenantId, { isActive: !t.isActive, reason: null });
    await load();
};

const impersonate = () => authStore.impersonateTenant(tenantId, router);

// ── Users ──
const showUserDialog = ref(false);
const userForm = ref({ username: "", password: "", roleId: 1 });
const createUser = async () => {
    if (userForm.value.password.length < 8) {
        toast.addWarningToast("كلمة المرور يجب ألا تقل عن 8 أحرف");
        return;
    }
    await superAdminApi.createTenantUser(tenantId, userForm.value);
    showUserDialog.value = false;
    userForm.value = { username: "", password: "", roleId: 1 };
    await load();
};

const resetTarget = ref(null);
const newPassword = ref("");
const resetPassword = async () => {
    if (newPassword.value.length < 8) {
        toast.addWarningToast("كلمة المرور يجب ألا تقل عن 8 أحرف");
        return;
    }
    await superAdminApi.resetTenantUserPassword(tenantId, resetTarget.value.id, newPassword.value);
    resetTarget.value = null;
    newPassword.value = "";
};
const showReset = computed({
    get: () => !!resetTarget.value,
    set: (v) => { if (!v) resetTarget.value = null; },
});

const deleteTarget = ref(null);
const showDelete = computed({
    get: () => !!deleteTarget.value,
    set: (v) => { if (!v) deleteTarget.value = null; },
});
const deleteUser = async () => {
    await superAdminApi.deleteTenantUser(tenantId, deleteTarget.value.id);
    deleteTarget.value = null;
    await load();
};

// ── Audit log ──
const logs = ref([]);
const logsTotal = ref(0);
const logsLoading = ref(false);
const loadLogs = async (page = 1) => {
    logsLoading.value = true;
    try {
        const res = await superAdminApi.getTenantAuditLogs(tenantId, { page, pageSize: 15 });
        logs.value = res.data.items || [];
        logsTotal.value = res.data.totalCount || 0;
    } finally {
        logsLoading.value = false;
    }
};

const formatDate = (d) => (d ? new Date(d).toLocaleString("ar-EG") : "—");

onMounted(async () => {
    await load();
    loadLogs();
});
</script>

<template>
    <div class="flex flex-col gap-5">
        <div>
            <button type="button" class="text-sm text-surface-500 flex items-center gap-1 mb-2 hover:text-primary" @click="router.push('/admin/tenants')">
                <ArrowRight :size="14" /> الشركات
            </button>
            <div v-if="tenant" class="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                    <img v-if="tenant.logoUrl" :src="tenant.logoUrl" class="w-12 h-12 rounded-xl object-cover" alt="" />
                    <div v-else class="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center"><Building2 :size="24" /></div>
                    <div>
                        <h1 class="text-2xl font-bold">{{ tenant.name }}</h1>
                        <div class="flex items-center gap-2 text-sm text-surface-500">
                            <span class="font-mono">{{ tenant.code }}</span>
                            <Tag :value="tenant.isActive ? 'نشطة' : 'موقوفة'" :severity="tenant.isActive ? 'success' : 'danger'" />
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <Button label="الدخول كمدير" outlined :disabled="!tenant.isActive" @click="impersonate">
                        <template #icon><LogIn :size="16" /></template>
                    </Button>
                    <Button :label="tenant.isActive ? 'إيقاف' : 'تفعيل'" :severity="tenant.isActive ? 'danger' : 'success'" outlined @click="toggleStatus">
                        <template #icon><Power :size="16" /></template>
                    </Button>
                </div>
            </div>
        </div>

        <div v-if="loading && !tenant" class="py-16 flex justify-center"><ProgressSpinner style="width: 40px; height: 40px" /></div>

        <Tabs v-else-if="tenant" v-model:value="activeTab">
            <TabList>
                <Tab value="profile"><Building2 :size="16" class="inline me-2" />البيانات</Tab>
                <Tab value="users"><Users :size="16" class="inline me-2" />المستخدمون ({{ tenant.users?.length || 0 }})</Tab>
                <Tab value="audit"><History :size="16" class="inline me-2" />سجل العمليات</Tab>
            </TabList>
            <TabPanels>
                <TabPanel value="profile" class="px-0 py-4">
                    <div class="content-card p-5 flex flex-col gap-4 max-w-3xl">
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div class="flex flex-col gap-1.5">
                                <label class="text-sm font-bold">اسم الشركة</label>
                                <InputText v-model="profile.name" fluid />
                            </div>
                            <div class="flex flex-col gap-1.5">
                                <label class="text-sm font-bold">الاسم التجاري</label>
                                <InputText v-model="profile.businessName" fluid dir="ltr" />
                            </div>
                            <div class="flex flex-col gap-1.5">
                                <label class="text-sm font-bold">النطاق الفرعي</label>
                                <InputText v-model="profile.subdomain" fluid dir="ltr" />
                            </div>
                            <div class="flex flex-col gap-1.5">
                                <label class="text-sm font-bold">رابط الشعار</label>
                                <InputText v-model="profile.logoUrl" fluid dir="ltr" />
                            </div>
                        </div>
                        <div class="text-xs text-surface-500">
                            أُنشئت في {{ formatDate(tenant.createdAt) }}
                            <span v-if="!tenant.isActive && tenant.suspendedReason"> · سبب الإيقاف: {{ tenant.suspendedReason }}</span>
                        </div>
                        <div>
                            <Button label="حفظ" :loading="savingProfile" @click="saveProfile">
                                <template #icon><Save :size="16" /></template>
                            </Button>
                        </div>
                    </div>
                </TabPanel>

                <TabPanel value="users" class="px-0 py-4">
                    <div class="content-card p-4 flex flex-col gap-4">
                        <div>
                            <Button label="مستخدم جديد" size="small" @click="showUserDialog = true">
                                <template #icon><UserPlus :size="16" /></template>
                            </Button>
                        </div>
                        <DataTable :value="tenant.users" dataKey="id" stripedRows emptyMessage="لا يوجد مستخدمون">
                            <Column field="username" header="اسم المستخدم" />
                            <Column field="roleName" header="الدور" />
                            <Column header="الحالة">
                                <template #body="{ data }">
                                    <Tag :value="data.isActive ? 'نشط' : 'معطل'" :severity="data.isActive ? 'success' : 'secondary'" />
                                </template>
                            </Column>
                            <Column header="إجراءات">
                                <template #body="{ data }">
                                    <div class="flex items-center gap-1">
                                        <Button text rounded size="small" severity="info" v-tooltip.top="'إعادة تعيين كلمة المرور'" @click="resetTarget = data">
                                            <template #icon><KeyRound :size="16" /></template>
                                        </Button>
                                        <Button text rounded size="small" severity="danger" v-tooltip.top="'حذف'" @click="deleteTarget = data">
                                            <template #icon><Trash2 :size="16" /></template>
                                        </Button>
                                    </div>
                                </template>
                            </Column>
                        </DataTable>
                    </div>
                </TabPanel>

                <TabPanel value="audit" class="px-0 py-4">
                    <div class="content-card p-4">
                        <DataTable :value="logs" :loading="logsLoading" lazy paginator :rows="15" :totalRecords="logsTotal"
                            @page="(e) => loadLogs(e.page + 1)" dataKey="id" stripedRows emptyMessage="لا توجد عمليات مسجلة">
                            <Column header="الوقت" style="min-width: 160px">
                                <template #body="{ data }">{{ formatDate(data.timestamp) }}</template>
                            </Column>
                            <Column field="actionName" header="العملية" />
                            <Column field="superAdminUsername" header="بواسطة" />
                            <Column field="ipAddress" header="IP" />
                        </DataTable>
                    </div>
                </TabPanel>
            </TabPanels>
        </Tabs>

        <Dialog v-model:visible="showUserDialog" modal header="مستخدم جديد" :style="{ width: '420px' }">
            <div class="flex flex-col gap-4 py-2">
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">اسم المستخدم</label>
                    <InputText v-model="userForm.username" fluid dir="ltr" autocomplete="off" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">كلمة المرور</label>
                    <InputText v-model="userForm.password" type="password" fluid autocomplete="new-password" />
                </div>
                <div class="flex flex-col gap-1.5">
                    <label class="text-sm font-bold">الدور</label>
                    <Select v-model="userForm.roleId" :options="roleOptions" optionLabel="label" optionValue="value" fluid />
                </div>
            </div>
            <template #footer>
                <Button label="إلغاء" severity="secondary" text @click="showUserDialog = false" />
                <Button label="إنشاء" @click="createUser" />
            </template>
        </Dialog>

        <Dialog v-model:visible="showReset" modal :header="`إعادة تعيين كلمة مرور: ${resetTarget?.username ?? ''}`" :style="{ width: '420px' }">
            <div class="flex flex-col gap-1.5 py-2">
                <label class="text-sm font-bold">كلمة المرور الجديدة (8 أحرف على الأقل)</label>
                <InputText v-model="newPassword" type="password" fluid autocomplete="new-password" />
            </div>
            <template #footer>
                <Button label="إلغاء" severity="secondary" text @click="resetTarget = null" />
                <Button label="حفظ" @click="resetPassword" />
            </template>
        </Dialog>

        <DeleteDialog v-model="showDelete" :itemName="deleteTarget?.username" :confirm="deleteUser" />
    </div>
</template>
