<script setup>
import { ref, onMounted, watch } from "vue";
import { useRouter } from "vue-router";
import { Building2, Plus, Search, LogIn, Power, Eye } from "lucide-vue-next";
import { superAdminApi } from "../services/superAdminApi";
import { useSuperAdminAuthStore } from "../stores/superAdminAuthStore";
import { useToastStore } from "@/stores/base/toastStore";

const router = useRouter();
const authStore = useSuperAdminAuthStore();
const toast = useToastStore();

const tenants = ref([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = 20;
const loading = ref(false);
const search = ref("");
const status = ref("all");

const statusOptions = [
    { label: "كل الشركات", value: "all" },
    { label: "نشطة", value: "active" },
    { label: "موقوفة", value: "suspended" },
];

const load = async () => {
    loading.value = true;
    try {
        const res = await superAdminApi.getTenants({
            search: search.value || undefined,
            status: status.value !== "all" ? status.value : undefined,
            page: page.value,
            pageSize,
        });
        tenants.value = res.data.items || [];
        totalCount.value = res.data.totalCount || 0;
    } finally {
        loading.value = false;
    }
};

let searchTimer;
watch(search, () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { page.value = 1; load(); }, 350);
});
watch(status, () => { page.value = 1; load(); });

const onPage = (e) => {
    page.value = e.page + 1;
    load();
};

// ── Suspend / reactivate ──
const statusTarget = ref(null);
const statusReason = ref("");
const showStatusDialog = ref(false);

const askToggleStatus = (tenant) => {
    statusTarget.value = tenant;
    statusReason.value = "";
    showStatusDialog.value = true;
};

const confirmToggleStatus = async () => {
    const t = statusTarget.value;
    await superAdminApi.toggleTenantStatus(t.id, { isActive: !t.isActive, reason: statusReason.value || null });
    toast.addSuccessToast(t.isActive ? "تم إيقاف الشركة" : "تمت إعادة تفعيل الشركة");
    showStatusDialog.value = false;
    await load();
};

const impersonate = async (tenant) => {
    if (!tenant.isActive) {
        toast.addWarningToast("لا يمكن الدخول إلى شركة موقوفة");
        return;
    }
    await authStore.impersonateTenant(tenant.id, router);
};

const formatDate = (d) => (d ? new Date(d).toLocaleDateString("ar-EG") : "—");

onMounted(load);
</script>

<template>
    <div class="flex flex-col gap-5">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
                <h1 class="text-2xl font-bold flex items-center gap-2.5"><Building2 :size="26" class="text-primary" /> الشركات</h1>
                <p class="text-sm text-surface-500 mt-1">الشركات المسجلة على المنصة، وحالتها، والدخول إليها بصلاحية المدير</p>
            </div>
            <Button label="شركة جديدة" @click="router.push('/admin/tenants/create')">
                <template #icon><Plus :size="18" /></template>
            </Button>
        </div>

        <div class="content-card p-4 flex flex-col gap-4">
            <div class="flex flex-wrap items-center gap-3">
                <div class="relative w-full max-w-xs">
                    <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <InputText v-model="search" placeholder="بحث بالاسم أو الرمز" class="ps-9 w-full" size="small" />
                </div>
                <Select v-model="status" :options="statusOptions" optionLabel="label" optionValue="value" size="small" class="w-40" />
            </div>

            <DataTable :value="tenants" :loading="loading" lazy paginator :rows="pageSize" :totalRecords="totalCount" @page="onPage"
                dataKey="id" stripedRows emptyMessage="لا توجد شركات">
                <Column header="الشركة" style="min-width: 220px">
                    <template #body="{ data }">
                        <div class="flex items-center gap-3">
                            <img v-if="data.logoUrl" :src="data.logoUrl" class="w-9 h-9 rounded-lg object-cover" alt="" />
                            <div v-else class="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center"><Building2 :size="18" /></div>
                            <div>
                                <div class="font-bold">{{ data.name }}</div>
                                <div class="text-xs text-surface-400 font-mono">{{ data.code }}</div>
                            </div>
                        </div>
                    </template>
                </Column>
                <Column field="usersCount" header="المستخدمون" style="min-width: 100px" />
                <Column header="تاريخ الإنشاء" style="min-width: 120px">
                    <template #body="{ data }">{{ formatDate(data.createdAt) }}</template>
                </Column>
                <Column header="الحالة" style="min-width: 110px">
                    <template #body="{ data }">
                        <Tag :value="data.isActive ? 'نشطة' : 'موقوفة'" :severity="data.isActive ? 'success' : 'danger'" />
                    </template>
                </Column>
                <Column header="إجراءات" style="min-width: 160px">
                    <template #body="{ data }">
                        <div class="flex items-center gap-1">
                            <Button text rounded size="small" severity="secondary" v-tooltip.top="'التفاصيل'" @click="router.push(`/admin/tenants/${data.id}`)">
                                <template #icon><Eye :size="16" /></template>
                            </Button>
                            <Button text rounded size="small" severity="info" v-tooltip.top="'الدخول كمدير'" :disabled="!data.isActive" @click="impersonate(data)">
                                <template #icon><LogIn :size="16" /></template>
                            </Button>
                            <Button text rounded size="small" :severity="data.isActive ? 'danger' : 'success'" v-tooltip.top="data.isActive ? 'إيقاف' : 'تفعيل'" @click="askToggleStatus(data)">
                                <template #icon><Power :size="16" /></template>
                            </Button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <Dialog v-model:visible="showStatusDialog" modal :header="statusTarget?.isActive ? 'إيقاف الشركة' : 'إعادة تفعيل الشركة'" :style="{ width: '440px' }">
            <p class="text-sm mb-3">
                {{ statusTarget?.isActive
                    ? "عند الإيقاف يُمنع كل مستخدمي الشركة من الدخول فوراً."
                    : "سيستعيد كل مستخدمي الشركة القدرة على الدخول فوراً." }}
            </p>
            <div v-if="statusTarget?.isActive" class="flex flex-col gap-1.5">
                <label class="text-sm font-bold">سبب الإيقاف (اختياري)</label>
                <Textarea v-model="statusReason" rows="2" fluid />
            </div>
            <template #footer>
                <Button label="إلغاء" severity="secondary" text @click="showStatusDialog = false" />
                <Button :label="statusTarget?.isActive ? 'تأكيد الإيقاف' : 'تأكيد التفعيل'" :severity="statusTarget?.isActive ? 'danger' : 'success'" @click="confirmToggleStatus" />
            </template>
        </Dialog>
    </div>
</template>
