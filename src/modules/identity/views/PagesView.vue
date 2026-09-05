<script setup>
import { ref, onMounted, computed } from "vue";
import { useI18n } from "vue-i18n";
import { usePageStore } from "@/modules/identity/stores/pageStore";
import { useUserStore } from "@/modules/identity/stores/userStore";
import { FileText, Plus, Shield, Search, HelpCircle } from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { t, locale } = useI18n();
const pageStore = usePageStore();
const userStore = useUserStore();

const showPageDialog = ref(false);
const showAssignDialog = ref(false);
const pageForm = ref({
    name: "",
    nameAr: "",
    route: "",
});

const assignForm = ref({
    userId: null,
    pageIds: [],
});

const filters = ref({ global: { value: "", matchMode: "contains" } });

// ── Help Drawer ──
const showHelp = ref(false);
const pagesHelpSections = computed(() => [
    {
        title: locale.value === 'ar' ? 'تعريف مسارات وسجل الصفحات' : 'Routes & Page Registry',
        icon: FileText,
        color: '#dbeafe',
        iconColor: '#2563eb',
        steps: [
            { 
                title: locale.value === 'ar' ? 'سجل المسارات' : 'Route Registry', 
                desc: locale.value === 'ar' ? 'استعرض جميع صفحات وشاشات النظام المسجلة ومساراتها البرمجية (Routes).' : 'Browse all registered system pages and their URL routes.' 
            },
            { 
                title: locale.value === 'ar' ? 'إضافة صفحة جديدة' : 'Add New Page', 
                desc: locale.value === 'ar' ? 'انقر على "إضافة صفحة" لتسجيل شاشة جديدة في النظام وتحديد اسمها بالعربي والإنجليزي ومسارها.' : 'Click "Add Page" to register a new screen in the system with Arabic/English names and route.' 
            },
        ]
    },
    {
        title: locale.value === 'ar' ? 'تخصيص صلاحيات المستخدمين' : 'Customizing User Permissions',
        icon: Shield,
        color: '#fef3c7',
        iconColor: '#d97706',
        steps: [
            { 
                title: locale.value === 'ar' ? 'تعيين الصلاحيات الفردية' : 'Assign Individual Permissions', 
                desc: locale.value === 'ar' ? 'اضغط على زر "تعيين صلاحيات" لفتح نافذة ربط المستخدمين بالصفحات المسموح لهم بفتحها.' : 'Click "Assign Permissions" to map users to their allowed system pages.' 
            },
            { 
                title: locale.value === 'ar' ? 'تطبيق مباشر' : 'Immediate Effect', 
                desc: locale.value === 'ar' ? 'اختر حساب المستخدم ثم حدد قائمة الصفحات المتاحة له؛ سينعكس ذلك فوراً على قائمة التنقل الخاصة به.' : 'Select user and their permitted pages; changes immediately reflect on their navigation.' 
            },
        ]
    }
]);

onMounted(async () => {
    await Promise.all([
        pageStore.fetchPages(),
        userStore.fetchUsers(),
    ]);
});

const openNewPage = () => {
    pageForm.value = { name: "", nameAr: "", route: "" };
    showPageDialog.value = true;
};

const savePage = async () => {
    try {
        await pageStore.createPage({ ...pageForm.value });
        showPageDialog.value = false;
    } catch {
        // Error handled by store
    }
};

const openAssignDialog = () => {
    assignForm.value = { userId: null, pageIds: [] };
    showAssignDialog.value = true;
};

const saveAssign = async () => {
    try {
        await pageStore.assignPages({
            userId: assignForm.value.userId,
            pageIds: assignForm.value.pageIds,
        });
        showAssignDialog.value = false;
    } catch {
        // Error handled by store
    }
};

const pagesHelpTips = computed(() => [
    locale.value === 'ar' 
        ? 'هذه الشاشة مخصصة لإدارة الهيكلية البرمجية لمسارات الصفحات وتوجيه الصلاحيات.' 
        : 'This screen is designed to manage system page routes and access permissions.'
]);

</script>

<template>
    <div class="pages-page">
        <!-- Header -->
        <div class="pages-header">
            <div class="flex items-center gap-3">
                <div class="header-icon-wrap">
                    <FileText :size="28" class="text-primary-500" />
                </div>
                <div>
                    <h1 class="pages-title">{{ locale === 'ar' ? 'إدارة الصفحات والصلاحيات' : 'Pages & Permissions Management' }}</h1>
                    <p class="pages-subtitle">{{ locale === 'ar' ? 'تعريف صفحات النظام وتعيين صلاحيات الوصول للمستخدمين' : 'Define system pages and assign user access permissions' }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button @click="showHelp = true" class="btn-help flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-primary-600 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl transition-all me-2 cursor-pointer">
                    <HelpCircle :size="18" />
                    <span>{{ locale === 'ar' ? 'مساعدة' : 'Help' }}</span>
                </button>
                <Button :label="locale === 'ar' ? 'تعيين صلاحيات' : 'Assign Permissions'" severity="secondary" @click="openAssignDialog">
                    <template #icon>
                        <Shield :size="18" class="me-1" />
                    </template>
                </Button>
                <Button :label="locale === 'ar' ? 'إضافة صفحة' : 'Add Page'" @click="openNewPage">
                    <template #icon>
                        <Plus :size="18" class="me-1" />
                    </template>
                </Button>
            </div>
        </div>

        <!-- Table Container Card -->
        <div class="pages-card">
            <!-- Filter Bar -->
            <div class="pages-filter-bar">
                <div class="relative w-full max-w-xs">
                    <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400 dark:text-surface-500" />
                    <InputText
                        v-model="filters.global.value"
                        :placeholder="locale === 'ar' ? 'بحث عن صفحة...' : 'Search page...'"
                        class="ps-9 w-full"
                        autocomplete="off"
                        size="small"
                    />
                </div>
            </div>

            <!-- Pages Table -->
            <DataTable
                :value="pageStore.pages"
                :loading="pageStore.loading"
                paginator
                :rows="10"
                :rowsPerPageOptions="[10, 15, 25, 50]"
                v-model:filters="filters"
                filterDisplay="row"
                :globalFilterFields="['name', 'nameAr', 'route']"
                :emptyMessage="locale === 'ar' ? 'لا توجد صفحات مطابقة' : 'No matching pages found'"
                stripedRows
                removableSort
                scrollable
                class="pages-table"
            >
                <Column field="id" header="#" sortable style="width: 90px">
                    <template #body="{ data }">
                        <span class="font-mono text-surface-400">{{ data.id }}</span>
                    </template>
                </Column>
                <Column field="name" :header="locale === 'ar' ? 'اسم الصفحة (EN)' : 'Page Name (EN)'" sortable style="min-width: 180px">
                    <template #body="{ data }">
                        <span class="font-bold text-surface-850 dark:text-surface-150">{{ data.name }}</span>
                    </template>
                </Column>
                <Column field="nameAr" :header="locale === 'ar' ? 'اسم الصفحة (AR)' : 'Page Name (AR)'" sortable style="min-width: 180px">
                    <template #body="{ data }">
                        <span class="font-bold text-surface-800 dark:text-surface-100">{{ data.nameAr }}</span>
                    </template>
                </Column>
                <Column field="route" :header="locale === 'ar' ? 'المسار' : 'Route'" style="min-width: 180px">
                    <template #body="{ data }">
                        <code class="route-code font-mono text-xs bg-surface-100 dark:bg-surface-800 text-primary-600 dark:text-primary-400 px-2 py-1 rounded">
                            {{ data.route || "—" }}
                        </code>
                    </template>
                </Column>
                <Column field="isActive" :header="locale === 'ar' ? 'الحالة' : 'Status'" style="width: 120px">
                    <template #body="{ data }">
                        <Tag
                            :value="data.isActive ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'غير نشط' : 'Inactive')"
                            :severity="data.isActive ? 'success' : 'danger'"
                            class="font-medium"
                        />
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- Create Page Dialog -->
        <Dialog
            v-model:visible="showPageDialog"
            :header="locale === 'ar' ? 'إضافة صفحة جديدة للنظام' : 'Add New Page to System'"
            :style="{ width: '460px' }"
            modal
            dismissableMask
        >
            <div class="pages-dialog-form">
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'اسم الصفحة (English)' : 'Page Name (English)' }}</label>
                    <InputText v-model="pageForm.name" fluid placeholder="e.g. Sales Dashboard" />
                </div>
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'اسم الصفحة (العربية)' : 'Page Name (Arabic)' }}</label>
                    <InputText v-model="pageForm.nameAr" fluid :placeholder="locale === 'ar' ? 'مثال: لوحة المبيعات' : 'e.g. لوحة المبيعات'" />
                </div>
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'مسار الصفحة (Route)' : 'Page URL Route' }}</label>
                    <InputText v-model="pageForm.route" fluid placeholder="e.g. /sales-dashboard" class="font-mono" />
                </div>
            </div>
            <template #footer>
                <div class="flex gap-2 justify-end w-full">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showPageDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ الصفحة' : 'Save Page'" @click="savePage" :loading="pageStore.loading" />
                </div>
            </template>
        </Dialog>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'إدارة مسارات الصلاحيات' : 'Permissions & Routes Management'"
            :page-subtitle="locale === 'ar' ? 'سجل مسارات الصفحات البرمجية وتوجيه الصلاحيات' : 'Registry of system routes and page level permissions'"
            :page-icon="FileText"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="pagesHelpSections"
            :tips="pagesHelpTips"
        />

        <!-- Assign Pages Dialog -->
        <Dialog
            v-model:visible="showAssignDialog"
            :header="locale === 'ar' ? 'تعيين صلاحيات الوصول للمستخدم' : 'Assign User Page Access'"
            :style="{ width: '500px' }"
            modal
            dismissableMask
        >
            <div class="pages-dialog-form">
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'المستخدم' : 'User Account' }}</label>
                    <Select
                        v-model="assignForm.userId"
                        :options="userStore.users"
                        optionLabel="username"
                        optionValue="id"
                        fluid
                        :placeholder="locale === 'ar' ? 'اختر حساب المستخدم' : 'Select user account'"
                    />
                </div>
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'الصفحات المسموح بزيارتها' : 'Permitted Pages' }}</label>
                    <MultiSelect
                        v-model="assignForm.pageIds"
                        :options="pageStore.pages"
                        :optionLabel="locale === 'ar' ? 'nameAr' : 'name'"
                        optionValue="id"
                        fluid
                        :placeholder="locale === 'ar' ? 'اختر صفحة واحدة أو أكثر' : 'Select one or more pages'"
                        display="chip"
                    />
                </div>
            </div>
            <template #footer>
                <div class="flex gap-2 justify-end w-full">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showAssignDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ وتطبيق الصلاحيات' : 'Save & Apply Permissions'" @click="saveAssign" :loading="pageStore.loading" />
                </div>
            </template>
        </Dialog>

    </div>
</template>

<style scoped>
.pages-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

@media (max-width: 768px) {
    .pages-page {
        padding: 0.75rem;
        gap: 1rem;
    }
}

/* Header */
.pages-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    flex-wrap: wrap;
    gap: 1rem;
}

.header-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 1rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.dark .header-icon-wrap {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.pages-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}

.dark .pages-title {
    color: var(--p-surface-0);
}

.pages-subtitle {
    font-size: 0.875rem;
    color: var(--p-surface-500);
    margin: 0.125rem 0 0;
}

/* Card Wrapper */
.pages-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    overflow: hidden;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.dark .pages-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

.pages-filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
}

.dark .pages-filter-bar {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

/* Route code tag */
.route-code {
    border: 1px solid var(--p-surface-200);
}

.dark .route-code {
    border-color: var(--p-surface-700);
}

/* Dialog Form */
.pages-dialog-form {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    padding: 0.5rem 0;
}

.form-field {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
}

.form-field label {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--p-surface-700);
}

.dark .form-field label {
    color: var(--p-surface-200);
}
</style>
