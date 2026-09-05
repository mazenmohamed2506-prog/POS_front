<script setup>
import { ref, onMounted, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useUserStore } from "@/modules/identity/stores/userStore";
import {
    Users, Plus, Pencil, Trash2, Search, HelpCircle, Shield,
    ShieldCheck, ShieldAlert, ToggleLeft, ToggleRight, Check,
    Store, Lock, AlertCircle, UserCheck, Bike
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import DeleteDialog from "@/components/DeleteDialog.vue";
import { useToastStore } from "@/stores/base/toastStore";

import { usePosStore } from "@/modules/pos/stores/posStore";
import { useBaseStore } from "@/stores/base/baseStore";

const posStore = usePosStore();
const userStore = useUserStore();
const baseStore = useBaseStore();

const pageToModuleMap = {
    '/dashboard': 'dashboard',
    '/pos': 'pos',
    '/products': 'products',
    '/products/write': 'products',
    '/categories': 'products',
    '/units': 'products',
    '/inventory': 'inventory',
    '/purchases': 'purchases',
    '/suppliers': 'suppliers',
    '/supplier-returns': 'purchases',
    '/shortages': 'inventory',
    '/returns': 'returns',
    '/orders': 'orders',
    '/stock-count': 'stock-count',
    '/stock-count/write': 'stock-count',
    '/damages': 'damages',
    '/receivables': 'receivables',
    '/shifts': 'shifts',
    '/shift': 'shifts',
    '/my-shift': 'shifts',
    '/payroll': 'payroll',
    '/hr': 'payroll',
    '/hr/employees': 'payroll',
    '/hr/payslips': 'payroll',
    '/hr/adjustments': 'payroll',
    '/hr/payments': 'payroll',
    '/expenses': 'expenses',
    '/users': 'users',
    '/rbac': 'users',
    '/settings': 'settings',
    '/reports': 'reports',
    '/notifications': 'notifications',
    '/delivery': 'delivery',
    '/driver-portal': 'delivery',
    '/prescriptions': 'prescriptions',
    '/pharmacy/directory': 'prescriptions',
    '/pharmacy/patients': 'patientProfiles',
    '/pharmacy/controlled-substances': 'controlledSubstances',
    '/pharmacy/recalls': 'drugRecalls',
    '/branches': 'branches',
    '/branches/dashboard': 'branches'
};

const internalBlacklist = ['/pages', '/system-permissions', '/rbac'];

// Strictly filter to only the store's enabled modules and allowed pages returned by the backend for this tenant
const availableStorePages = computed(() => {
    return (userStore.allPages || []).filter(page => {
        const path = (page.path || '').toLowerCase().trim();
        if (!path || internalBlacklist.includes(path)) return false;
        return true;
    });
});

// Page IDs allowed for the Store
const marketAllowedPageIds = computed(() => {
    return availableStorePages.value.map(p => p.id);
});

const getRoleAvailablePages = (role) => {
    if (!role || !role.pages) return [];
    const allowedIds = marketAllowedPageIds.value;
    return role.pages.filter(p => allowedIds.includes(p.id));
};

const isPageLockedInMarket = (pageId) => {
    return !marketAllowedPageIds.value.includes(pageId);
};

// ── Help Drawer State ──
const showHelp = ref(false);
// ── Tab State ──
const activeTab = ref("users");

// ── Users Tab State ──
const showUserDialog = ref(false);
const editingUser = ref(null);
const userForm = ref({
    username: "",
    password: "",
    role: "Cashier",
});

const roleOptions = computed(() => {
    return userStore.roles.map(r => ({
        label: roleNameAr(r.name),
        value: r.name
    }));
});

const filters = ref({ global: { value: "", matchMode: "contains" } });

// ── Permissions Tab State ──
const selectedRoleId = ref(null);
const editingPageIds = ref([]);
const savingPermissions = ref(false);

// ── Add Role State ──
const showRoleDialog = ref(false);
const newRoleName = ref("");
const newRolePageIds = ref([]);

const selectedRole = computed(() => {
    return userStore.roles.find(r => r.id === selectedRoleId.value) || null;
});

const roleNameAr = (name) => {
    if (!name) return "";
    if (locale.value === 'en') {
        const enMap = { admin: 'Store Admin', manager: 'Manager', cashier: 'Cashier', driver: 'Delivery Driver' };
        return enMap[name.toLowerCase()] || name;
    }
    const map = { admin: 'مدير المتجر', manager: 'مدير إداري', cashier: 'كاشير', driver: 'كابتن توصيل (طيار)' };
    return map[name.toLowerCase()] || name;
};

const pageNameAr = (page) => {
    if (!page) return "";
    const name = typeof page === "string" ? page : page.name;
    const path = typeof page === "object" ? page.path : null;

    if (locale.value === 'en') {
        const enMap = {
            'dashboard': 'Dashboard',
            'pos / sales': 'Point of Sale',
            'pos': 'Point of Sale',
            'products': 'Products',
            'inventory': 'Inventory',
            'purchases': 'Purchases',
            'suppliers': 'Suppliers',
            'returns': 'Returns',
            'orders': 'Orders',
            'stock count': 'Stock Count',
            'stock-count': 'Stock Count',
            'stockcount': 'Stock Count',
            'damages': 'Damages',
            'receivables': 'Receivables',
            'cashier shifts': 'Shifts Management',
            'all shifts': 'All Shifts',
            'shifts': 'Shifts',
            'my shift': 'My Shift',
            'myshift': 'My Shift',
            'user management': 'Users & Permissions',
            'users & permissions': 'Users & Permissions',
            'users': 'Users & Permissions',
            'pages management': 'Pages Management',
            'pages': 'Pages Management',
            'settings': 'Settings',
            'expenses': 'Expenses',
            'payroll': 'Payroll',
            'reports': 'Financial Reports',
            'categories': 'Categories',
            'units': 'Units',
            'rbac': 'Permissions (RBAC)',
            'delivery': 'Delivery & Fleet Operations',
            'delivery operations': 'Delivery & Fleet Operations',
            'driver portal': 'Driver Portal',
            'driver-portal': 'Driver Portal',
            'shortages': 'Shortages & Want Book',
            'supplier returns': 'Vendor Returns',
            'supplier-returns': 'Vendor Returns',
            'prescriptions': 'Prescriptions',
            'patient profiles': 'Patient Profiles',
            'controlled substances': 'Controlled Substances',
            'drug recalls': 'Drug Recalls',
            'branches': 'Branches Management',
            'notifications': 'Notifications'
        };
        const lowerName = (name || '').toLowerCase().trim();
        if (enMap[lowerName]) return enMap[lowerName];
        const cleanPath = (path || '').replace(/^\//, '').toLowerCase().trim();
        if (enMap[cleanPath]) return enMap[cleanPath];
        return name || path || "";
    }

    const map = {
        'dashboard': 'لوحة التحكم والإحصائيات',
        'pos / sales': 'نقطة البيع السريعة (POS)',
        'pos': 'نقطة البيع السريعة (POS)',
        'products': 'إدارة المنتجات والأصناف',
        'products/write': 'إضافة وتعديل المنتجات',
        'products write': 'إضافة وتعديل المنتجات',
        'inventory': 'إدارة المخزون والمستودعات',
        'purchases': 'فواتير المشتريات',
        'suppliers': 'الموردون وحساباتهم',
        'returns': 'إدارة المرتجعات',
        'orders': 'سجل الطلبات والفواتير',
        'stock count': 'جلسات الجرد الدوري',
        'stock-count': 'جلسات الجرد الدوري',
        'stockcount': 'جلسات الجرد الدوري',
        'stock count write': 'تسجيل وإدخال الجرد',
        'stock-count/write': 'تسجيل وإدخال الجرد',
        'damages': 'سجل التلفيات والهوالك',
        'receivables': 'العملاء والذمم المدينة',
        'cashier shifts': 'متابعة وتقفيل الورديات',
        'all shifts': 'متابعة وتقفيل الورديات',
        'shifts': 'متابعة وتقفيل الورديات',
        'my shift': 'ورديتي الحالية',
        'myshift': 'ورديتي الحالية',
        'user management': 'المستخدمون وصلاحيات الأدوار',
        'users & permissions': 'المستخدمون وصلاحيات الأدوار',
        'users': 'المستخدمون وصلاحيات الأدوار',
        'pages management': 'إدارة شاشات النظام',
        'pages': 'إدارة شاشات النظام',
        'settings': 'إعدادات المتجر والطابعات',
        'expenses': 'سجل المصروفات والنثريات',
        'payroll': 'شؤون الموظفين والمرتبات',
        'hr': 'لوحة تحكم الموارد البشرية',
        'hr dashboard': 'لوحة تحكم الموارد البشرية',
        'hr/employees': 'سجل ودليل الموظفين',
        'employees directory': 'سجل ودليل الموظفين',
        'hr/payslips': 'مسير وقسائم الرواتب',
        'salary slips': 'مسير وقسائم الرواتب',
        'hr/adjustments': 'السلف والخصومات والمكافآت',
        'hr adjustments': 'السلف والخصومات والمكافآت',
        'hr/payments': 'سجل مدفوعات الموظفين',
        'hr payments history': 'سجل مدفوعات الموظفين',
        'reports': 'التقارير المالية والأرباح',
        'categories': 'أقسام المنتجات',
        'units': 'وحدات القياس',
        'rbac': 'إدارة الصلاحيات (RBAC)',
        'delivery': 'إدارة عمليات التوصيل والأسطول',
        'delivery operations': 'إدارة عمليات التوصيل والأسطول',
        'driver portal': 'تطبيق وبوابة الكابتن (الطيار)',
        'driver-portal': 'تطبيق وبوابة الكابتن (الطيار)',
        'shortages': 'كشكول النواقص',
        'supplier returns': 'مرتجعات الموردين',
        'supplier-returns': 'مرتجعات الموردين',
        'branches': 'إدارة الفروع والمستودعات',
        'branches/dashboard': 'لوحة تحكم الفروع',
        'branches dashboard': 'لوحة تحكم الفروع',
        'prescriptions': 'الروشتات الطبية',
        'pharmacy/directory': 'دليل الأدوية والأسعار',
        'drug directory': 'دليل الأدوية والأسعار',
        'patient profiles': 'الملفات الطبية للمرضى',
        'pharmacy/patients': 'الملفات الطبية للمرضى',
        'controlled substances': 'سجل أدوية الجدول والرقابة',
        'pharmacy/controlled-substances': 'سجل أدوية الجدول والرقابة',
        'drug recalls': 'سحب الأدوية والتشغيلات',
        'pharmacy/recalls': 'سحب الأدوية والتشغيلات',
        'notifications': 'مركز التنبيهات الذكي'
    };

    const lowerName = (name || '').toLowerCase().trim();
    if (map[lowerName]) return map[lowerName];
    const cleanPath = (path || '').replace(/^\//, '').toLowerCase().trim();
    if (map[cleanPath]) return map[cleanPath];

    return name || path || "";
};

const roleSeverity = (name) => {
    const map = { admin: 'warn', manager: 'info', cashier: 'success', driver: 'help' };
    return name ? (map[name.toLowerCase()] || 'secondary') : 'secondary';
};

const roleIcon = (name) => {
    if (!name) return Shield;
    const lowerName = name.toLowerCase();
    if (lowerName === 'admin') return Store;
    if (lowerName === 'manager') return ShieldCheck;
    if (lowerName.includes('driver') || lowerName.includes('طيار')) return Bike;
    if (lowerName === 'cashier') return UserCheck;
    return Shield;
};

const { t, locale } = useI18n();

const formatDate = (d) => {
    if (!d) return '—';
    return new Date(d).toLocaleDateString(locale.value === 'ar' ? 'ar-EG' : 'en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
    });
};

// ── Load Data ──
onMounted(async () => {
    await Promise.all([
        userStore.fetchUsers(),
        userStore.fetchRoles(),
        userStore.fetchAllPages(),
    ]);
    if (userStore.roles.length > 0) {
        selectRole(userStore.roles[0].id);
    }
});

// ── User CRUD ──
const openNewUser = () => {
    editingUser.value = null;
    userForm.value = { username: "", password: "", role: "Cashier" };
    showUserDialog.value = true;
};

const openEditUser = (user) => {
    editingUser.value = user;
    userForm.value = { username: user.username, password: "", role: user.role };
    showUserDialog.value = true;
};

const saveUser = async () => {
    if (!userForm.value.username || userForm.value.username.trim() === '') {
        useToastStore().addWarningToast("يرجى إدخال اسم المستخدم");
        return;
    }
    
    if (!editingUser.value && (!userForm.value.password || userForm.value.password.length < 4)) {
        useToastStore().addWarningToast("كلمة المرور يجب أن تكون 4 أحرف على الأقل");
        return;
    }

    try {
        if (editingUser.value) {
            await userStore.updateUser(editingUser.value.id, { ...userForm.value });
        } else {
            await userStore.createUser({ ...userForm.value });
        }
        showUserDialog.value = false;
    } catch (e) {
        console.error("Save user failed:", e);
    }
};

// ── Delete Confirmation Modal State ──
const deleteDialogVisible = ref(false);
const deleteDialogItemType = ref("");
const deleteDialogItemName = ref("");
const deleteTarget = ref(null);

const confirmDelete = (user) => {
    deleteTarget.value = { type: 'user', data: user };
    deleteDialogItemType.value = "المستخدم";
    deleteDialogItemName.value = user.username;
    deleteDialogVisible.value = true;
};

const openNewRole = () => {
    newRoleName.value = "";
    newRolePageIds.value = [];
    showRoleDialog.value = true;
};

const saveNewRole = async () => {
    if (!newRoleName.value || newRoleName.value.trim() === "") {
        useToastStore().addWarningToast("يرجى إدخال اسم الدور الوظيفي");
        return;
    }
    try {
        await userStore.createRole(newRoleName.value.trim(), newRolePageIds.value);
        showRoleDialog.value = false;
        const newRole = userStore.roles.find(r => r.name.toLowerCase() === newRoleName.value.trim().toLowerCase());
        if (newRole) selectRole(newRole.id);
    } catch (e) {
        // Handled in store
    }
};

const deleteCustomRole = (role) => {
    deleteTarget.value = { type: 'role', data: role };
    deleteDialogItemType.value = "الدور الوظيفي";
    deleteDialogItemName.value = role.name;
    deleteDialogVisible.value = true;
};

const executeDelete = async () => {
    if (!deleteTarget.value) return;
    try {
        if (deleteTarget.value.type === 'user') {
            await userStore.deleteUser(deleteTarget.value.data.id);
        } else if (deleteTarget.value.type === 'role') {
            const role = deleteTarget.value.data;
            await userStore.deleteRole(role.id);
            if (selectedRoleId.value === role.id) {
                if (userStore.roles.length > 0) {
                    selectRole(userStore.roles[0].id);
                } else {
                    selectedRoleId.value = null;
                }
            }
        }
    } catch (e) {
        console.error("Delete failed:", e);
    }
};

const toggleActive = async (user) => {
    try {
        await userStore.toggleUserActive(user.id);
    } catch {
        // Handled
    }
};

// ── Permissions Handlers ──
const selectRole = (roleId) => {
    selectedRoleId.value = roleId;
    const role = userStore.roles.find(r => r.id === roleId);
    editingPageIds.value = role ? role.pages.map(p => p.id) : [];
};

const togglePage = (pageId) => {
    if (isPageLockedInMarket(pageId)) {
        useToastStore().addWarningToast("هذه الصفحة غير مدمجة ضمن المزايا المتاحة لمحلّك من قبل Super Admin");
        return;
    }
    const idx = editingPageIds.value.indexOf(pageId);
    if (idx >= 0) {
        editingPageIds.value.splice(idx, 1);
    } else {
        editingPageIds.value.push(pageId);
    }
};

const isPageSelected = (pageId) => {
    return editingPageIds.value.includes(pageId);
};

const hasPermissionsChanged = computed(() => {
    if (!selectedRole.value) return false;
    const original = selectedRole.value.pages.map(p => p.id).sort();
    const current = [...editingPageIds.value].sort();
    if (original.length !== current.length) return true;
    return original.some((id, i) => id !== current[i]);
});

const savePermissions = async () => {
    if (!selectedRoleId.value) return;
    savingPermissions.value = true;
    try {
        await userStore.assignPagesToRole(selectedRoleId.value, editingPageIds.value);
        selectRole(selectedRoleId.value);
    } catch {
        // Handled
    } finally {
        savingPermissions.value = false;
    }
};

const selectAllPages = () => {
    editingPageIds.value = [...marketAllowedPageIds.value];
};

const deselectAllPages = () => {
    editingPageIds.value = [];
};

// ── Users Help Guide Content ──
const usersHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'إدارة المستخدمين وصلاحيات الأدوار' : 'Staff Accounts & Role Permissions',
            icon: Users,
            color: 'rgba(59, 130, 246, 0.12)',
            iconColor: '#3b82f6',
            steps: [
                {
                    title: isAr ? 'إنشاء حسابات الموظفين' : 'Employee Account Creation',
                    desc: isAr ? 'إضافة اسم المستخدم، البريد، كلمة المرور، وتعيين الدور الوظيفي (كاشير / صيدلي / مدير فرع).' : 'Create usernames, email, passwords, and assign system roles (Cashier / Pharmacist / Manager).'
                },
                {
                    title: isAr ? 'تخصيص صلاحيات الشاشات والعمليات' : 'Role Permissions & Access Matrix',
                    desc: isAr ? 'تحديد الشاشات والعمليات المسموح لكل دور بالوصول إليها داخل هذا الفرع فقط.' : 'Configure which screens, action buttons, and reports each role can access for this store.'
                }
            ]
        }
    ];
});

const usersHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك إيقاف أو تفعيل حساب أي موظف فوراً دون حذف بياناته وسجل عملياته السابقة.',
        'ينصح بمنح صلاحية تقفيل الورديات وإلغاء الفواتير للمشرفين والمدراء فقط.'
    ] : [
        'Instantly deactivate employee accounts without erasing their historical sales logs.',
        'Restrict order cancellation and shift overriding permissions to store managers only.'
    ];
});
</script>

<template>
    <div class="users-page">
        <!-- Header -->
        <div class="users-header">
            <div class="flex items-center gap-3">
                <div class="header-icon-wrap">
                    <Store :size="28" class="text-blue-500" />
                </div>
                <div>
                    <h1 class="users-title">{{ $t('users.title') }}</h1>
                    <p class="users-subtitle">{{ $t('users.subtitle') }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button class="help-icon-btn cursor-pointer" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
                <Button v-if="activeTab === 'users'" :label="$t('users.addUser')" @click="openNewUser">
                    <template #icon>
                        <Plus :size="18" />
                    </template>
                </Button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'إدارة مستخدمي وصلاحيات المحل' : 'Staff Users & Role Permissions'"
            :page-subtitle="locale === 'ar' ? 'إدارة حسابات الموظفين وتخصيص الصلاحيات المتاحة لمحلّك' : 'Manage employee logins, roles, and store-level screen permissions'"
            :page-icon="Store"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="usersHelpSections"
            :tips="usersHelpTips"
        />

        <!-- Tabs Container -->
        <div class="users-card">
            <Tabs v-model:value="activeTab" class="users-tabs">
                <TabList>
                    <Tab value="users">
                        <div class="tab-header-custom">
                            <Users :size="16" />
                            <span>{{ $t('users.title') }}</span>
                        </div>
                    </Tab>
                    <Tab value="permissions">
                        <div class="tab-header-custom">
                            <Shield :size="16" />
                            <span>{{ $t('users.permissions') }}</span>
                        </div>
                    </Tab>
                </TabList>

                <TabPanels>
                    <!-- ═══ Tab 1: Users ═══ -->
                    <TabPanel value="users">

                    <!-- Filter Bar -->
                    <div class="users-filter-bar">
                        <div class="relative w-full max-w-xs">
                            <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400 dark:text-surface-500" />
                            <InputText
                                v-model="filters.global.value"
                                :placeholder="$t('users.searchPlaceholder')"
                                class="ps-9 w-full"
                                autocomplete="off"
                                size="small"
                            />
                        </div>
                        <div class="users-count-badge">
                            <Users :size="14" />
                            <span>{{ userStore.users.length }} {{ locale === 'ar' ? 'موظف' : 'staff' }}</span>
                        </div>
                    </div>

                    <!-- Users Table -->
                    <DataTable
                        :value="userStore.users"
                        :loading="userStore.loading"
                        paginator
                        :rows="10"
                        :rowsPerPageOptions="[10, 15, 25, 50]"
                        v-model:filters="filters"
                        filterDisplay="row"
                        :globalFilterFields="['username', 'role']"
                        :emptyMessage="$t('common.noResults')"
                        stripedRows
                        removableSort
                        scrollable
                        class="users-table"
                    >
                        <Column field="id" header="#" sortable style="min-width: 80px">
                            <template #body="{ data }">
                                <span class="font-mono text-surface-400">{{ data.id }}</span>
                            </template>
                        </Column>
                        <Column field="username" :header="$t('users.username')" sortable style="min-width: 200px">
                            <template #body="{ data }">
                                <div class="flex items-center gap-2">
                                    <div class="user-avatar" :class="{ 'user-avatar-inactive': !data.isActive }">
                                        {{ data.username?.charAt(0)?.toUpperCase() || '?' }}
                                    </div>
                                    <span class="font-bold text-surface-800 dark:text-surface-100" :class="{ 'text-surface-400 dark:text-surface-600': !data.isActive }">
                                        {{ data.username }}
                                    </span>
                                </div>
                            </template>
                        </Column>
                        <Column field="role" :header="$t('users.role')" sortable style="min-width: 170px">
                            <template #body="{ data }">
                                <Tag
                                    :value="roleNameAr(data.role)"
                                    :severity="roleSeverity(data.role)"
                                    class="font-medium"
                                />
                            </template>
                        </Column>
                        <Column field="isActive" :header="$t('common.status')" style="min-width: 130px">
                            <template #body="{ data }">
                                <button
                                    class="status-toggle-btn cursor-pointer"
                                    :class="{ 'status-active': data.isActive, 'status-inactive': !data.isActive }"
                                    @click="toggleActive(data)"
                                    :title="data.isActive ? $t('common.deactivate') : $t('common.activate')"
                                >
                                    <component :is="data.isActive ? ToggleRight : ToggleLeft" :size="18" />
                                    <span>{{ data.isActive ? (locale === 'ar' ? 'نشط' : 'Active') : (locale === 'ar' ? 'معطّل' : 'Inactive') }}</span>
                                </button>
                            </template>
                        </Column>
                        <Column field="createdAt" :header="locale === 'ar' ? 'تاريخ الإنشاء' : 'Created Date'" sortable style="min-width: 140px">
                            <template #body="{ data }">
                                <span class="text-surface-500 text-sm font-mono">{{ formatDate(data.createdAt) }}</span>
                            </template>
                        </Column>
                        <Column :header="$t('common.actions')" style="min-width: 120px; text-align: center">
                            <template #body="{ data }">
                                <div class="flex gap-1 justify-center">
                                    <button class="action-edit-btn cursor-pointer" @click="openEditUser(data)" :title="$t('common.edit')">
                                        <Pencil :size="15" />
                                    </button>
                                    <button class="action-delete-btn cursor-pointer" @click="confirmDelete(data)" :title="$t('common.delete')">
                                        <Trash2 :size="15" />
                                    </button>
                                </div>
                            </template>
                        </Column>
                    </DataTable>
                </TabPanel>

                <!-- ═══ Tab 2: Staff Permissions ═══ -->
                <TabPanel value="permissions">

                    <!-- Scope Banner for Market Admin Mode -->
                    <div class="market-scope-banner">
                        <AlertCircle :size="20" class="text-blue-600 dark:text-blue-400 flex-shrink-0" />
                        <div class="text-sm">
                            <span class="font-bold text-blue-900 dark:text-blue-200">{{ $t('users.scopeNoticeTitle') }} </span>
                            <span class="text-blue-800 dark:text-blue-300">
                                {{ locale === 'ar' ? `يتوفر لمتجرك ${availableStorePages.length} شاشة وموديول مصرح بها من قبل مدير النظام. يمكنك تحديد صلاحيات الموظفين بحرية من ضمن هذه القائمة.` : `Your store has ${availableStorePages.length} screens & modules authorized by the System Administrator. You can assign staff permissions freely from this list.` }}
                            </span>
                        </div>
                    </div>

                    <div class="permissions-container">
                        <!-- Role Selector -->
                        <div class="permissions-sidebar">
                            <div class="flex justify-between items-center mb-4">
                                <h3 class="permissions-sidebar-title !mb-0">{{ $t('users.roles') }}</h3>
                                <Button size="small" icon="pi pi-plus" :label="$t('users.addRole')" outlined @click="openNewRole" />
                            </div>
                            <div class="role-list">
                                <button
                                    v-for="role in userStore.roles"
                                    :key="role.id"
                                    class="role-card"
                                    :class="{ 'role-card-selected': selectedRoleId === role.id }"
                                    @click="selectRole(role.id)"
                                >
                                    <div class="role-card-icon" :class="`role-icon-${role.name.toLowerCase()}`">
                                        <component :is="roleIcon(role.name)" :size="20" />
                                    </div>
                                    <div class="role-card-info flex-grow">
                                        <span class="role-card-name">{{ roleNameAr(role.name) }}</span>
                                        <span class="role-card-count">{{ getRoleAvailablePages(role).length }} {{ locale === 'ar' ? 'صفحة' : 'pages' }}</span>
                                    </div>
                                    <div v-if="!role.name || !['admin', 'manager', 'cashier'].includes(role.name.toLowerCase())" class="ms-auto" @click.stop>
                                        <button class="action-delete-btn cursor-pointer" @click.stop="deleteCustomRole(role)" :title="$t('common.delete')">
                                            <Trash2 :size="15" />
                                        </button>
                                    </div>
                                </button>
                            </div>
                        </div>

                        <!-- Pages Assignment -->
                        <div class="permissions-main">
                            <div v-if="selectedRole" class="permissions-content">
                                <div class="permissions-header-bar">
                                    <div>
                                        <h3 class="permissions-role-title">
                                            {{ $t('users.rolePermissions') }} <Tag :value="roleNameAr(selectedRole.name)" :severity="roleSeverity(selectedRole.name)" />
                                        </h3>
                                        <p class="permissions-role-desc">{{ $t('users.rolePermissionsDesc') }}</p>
                                    </div>
                                    <div class="flex gap-2">
                                        <Button :label="$t('users.selectAll')" size="small" outlined severity="secondary" @click="selectAllPages" />
                                        <Button :label="$t('users.deselectAll')" size="small" outlined severity="secondary" @click="deselectAllPages" />
                                    </div>
                                </div>

                                <div class="pages-grid">
                                    <button
                                        v-for="page in availableStorePages"
                                        :key="page.id"
                                        class="page-check-card"
                                        :class="{
                                            'page-check-selected': isPageSelected(page.id)
                                        }"
                                        @click="togglePage(page.id)"
                                    >
                                        <div class="page-check-indicator">
                                            <Check v-if="isPageSelected(page.id)" :size="14" />
                                        </div>
                                        <div class="page-check-info">
                                            <div class="flex items-center gap-1">
                                                <span class="page-check-name">
                                                    {{ pageNameAr(page) }}
                                                </span>
                                            </div>
                                            <code class="page-check-path">{{ page.path }}</code>
                                        </div>
                                    </button>
                                </div>

                                <!-- Save Bar -->
                                <div v-if="hasPermissionsChanged" class="permissions-save-bar">
                                    <span class="permissions-save-text">{{ $t('users.unsavedChanges') }}</span>
                                    <Button
                                        :label="$t('users.savePermissions')"
                                        @click="savePermissions"
                                        :loading="savingPermissions"
                                        size="small"
                                    >
                                        <template #icon>
                                            <ShieldCheck :size="16" />
                                        </template>
                                    </Button>
                                </div>
                            </div>
                            <div v-else class="permissions-empty">
                                <Shield :size="48" class="text-surface-300 dark:text-surface-600" />
                                <p>{{ $t('users.selectRolePrompt') }}</p>
                            </div>
                        </div>
                    </div>
                </TabPanel>
            </TabPanels>
        </Tabs>
    </div>

        <!-- User Dialog -->
        <Dialog
            v-model:visible="showUserDialog"
            :header="editingUser ? (locale === 'ar' ? 'تعديل بيانات الموظف' : 'Edit Employee') : (locale === 'ar' ? 'إضافة موظف جديد' : 'Add New Employee')"
            :style="{ width: '460px' }"
            modal
            dismissableMask
        >
            <div class="user-dialog-form">
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'اسم المستخدم' : 'Username' }}</label>
                    <InputText v-model="userForm.username" fluid placeholder="e.g. ahmad_pos" />
                </div>
                <div class="form-field">
                    <label :class="{ 'required': !editingUser }">
                        {{ editingUser ? (locale === 'ar' ? 'كلمة المرور الجديدة (اتركها فارغة لعدم التغيير)' : 'New Password (leave empty to keep unchanged)') : (locale === 'ar' ? 'كلمة المرور' : 'Password') }}
                    </label>
                    <InputText
                        v-model="userForm.password"
                        type="password"
                        fluid
                        :placeholder="locale === 'ar' ? 'أدخل كلمة المرور' : 'Enter password'"
                    />
                </div>
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'الدور الوظيفي' : 'Job Role' }}</label>
                    <Select
                        v-model="userForm.role"
                        :options="roleOptions"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                        :placeholder="locale === 'ar' ? 'اختر دور الموظف' : 'Select employee role'"
                    />
                </div>
            </div>
            <template #footer>
                <div class="flex gap-2 justify-end w-full">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showUserDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ الموظف' : 'Save Employee'" @click="saveUser" :loading="userStore.loading" />
                </div>
            </template>
        </Dialog>

        <!-- Add Role Dialog -->
        <Dialog
            v-model:visible="showRoleDialog"
            :header="locale === 'ar' ? 'إضافة دور وظيفي جديد' : 'Add New Role'"
            :style="{ width: '460px' }"
            modal
            dismissableMask
        >
            <div class="user-dialog-form">
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'اسم الدور' : 'Role Name' }}</label>
                    <InputText v-model="newRoleName" fluid :placeholder="locale === 'ar' ? 'مثال: محاسب، مشرف مستودع' : 'e.g. Accountant, Warehouse Supervisor'" />
                </div>
                <div class="form-field">
                    <label>{{ locale === 'ar' ? 'صلاحيات مبدئية (من المتاح لمحلّك)' : 'Initial Permissions (Store Available)' }}</label>
                    <div style="max-height: 250px; overflow-y: auto; border: 1px solid var(--p-surface-200); border-radius: 0.375rem; padding: 0.5rem;" class="dark:border-surface-700">
                        <div v-for="page in availableStorePages" :key="page.id" class="flex items-center gap-2 mb-2 last:mb-0">
                            <Checkbox v-model="newRolePageIds" :inputId="'page-' + page.id" name="pages" :value="page.id" />
                            <label :for="'page-' + page.id" class="text-sm cursor-pointer">
                                {{ pageNameAr(page) }}
                            </label>
                        </div>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex gap-2 justify-end w-full">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showRoleDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ الدور' : 'Save Role'" @click="saveNewRole" :loading="userStore.loading" />
                </div>
            </template>
        </Dialog>

        <!-- Delete Confirmation Dialog -->
        <DeleteDialog
            v-model="deleteDialogVisible"
            :itemType="deleteDialogItemType"
            :itemName="deleteDialogItemName"
            :confirm="executeDelete"
        />
    </div>
</template>

<style scoped>
.users-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

@media (max-width: 768px) {
    .users-page {
        padding: 0.75rem;
        gap: 1rem;
    }
}

/* Header */
.users-header {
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

.users-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}

.dark .users-title {
    color: var(--p-surface-0);
}

.users-subtitle {
    font-size: 0.875rem;
    color: var(--p-surface-500);
    margin: 0.125rem 0 0;
}

/* Card Wrapper */
.users-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    overflow: hidden;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.dark .users-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

/* Tab Header Custom */
.tab-header-custom {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-weight: 600;
    font-size: 0.875rem;
}

/* Filter Bar */
.users-filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
    gap: 1rem;
}

.dark .users-filter-bar {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

.users-count-badge {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--p-surface-500);
    background: var(--p-surface-100);
    padding: 0.375rem 0.75rem;
    border-radius: 2rem;
    white-space: nowrap;
}

.dark .users-count-badge {
    background: var(--p-surface-800);
    color: var(--p-surface-400);
}

/* User Avatar */
.user-avatar {
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.875rem;
    background: linear-gradient(135deg, var(--p-primary-400), var(--p-primary-600));
    color: white;
    flex-shrink: 0;
}

.user-avatar-inactive {
    background: var(--p-surface-300);
    color: var(--p-surface-500);
}

.dark .user-avatar-inactive {
    background: var(--p-surface-700);
    color: var(--p-surface-500);
}

/* Status Toggle Button */
.status-toggle-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.25rem 0.625rem;
    border-radius: 2rem;
    border: 1px solid transparent;
    font-size: 0.8125rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s ease;
}

.status-active {
    background: #dcfce7;
    color: #15803d;
    border-color: #bbf7d0;
}

.dark .status-active {
    background: rgba(34, 197, 94, 0.1);
    color: #4ade80;
    border-color: rgba(34, 197, 94, 0.25);
}

.status-inactive {
    background: #fee2e2;
    color: #dc2626;
    border-color: #fecaca;
}

.dark .status-inactive {
    background: rgba(239, 68, 68, 0.1);
    color: #f87171;
    border-color: rgba(239, 68, 68, 0.25);
}

.status-toggle-btn:hover {
    filter: brightness(0.95);
    transform: scale(1.02);
}

/* Action Buttons */
.action-edit-btn,
.action-delete-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.375rem;
    border: 1px solid var(--p-surface-300);
    background: var(--p-surface-0);
    cursor: pointer;
    transition: all 0.15s;
}

.action-edit-btn {
    color: var(--p-surface-650);
}

.dark .action-edit-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}

.action-edit-btn:hover {
    background: var(--p-primary-50);
    border-color: var(--p-primary-300);
    color: var(--p-primary-600);
}

.dark .action-edit-btn:hover {
    background: rgba(99, 102, 241, 0.15);
    border-color: rgba(99, 102, 241, 0.3);
    color: var(--p-primary-400);
}

.action-delete-btn {
    color: #ef4444;
    border-color: #fecaca;
    background: #fef2f2;
}

.dark .action-delete-btn {
    background: rgba(239, 68, 68, 0.1);
    border-color: rgba(239, 68, 68, 0.3);
    color: #fca5a5;
}

.action-delete-btn:hover {
    background: #fee2e2;
    border-color: #fca5a5;
}

.dark .action-delete-btn:hover {
    background: rgba(239, 68, 68, 0.2);
    border-color: #f87171;
}

/* ═══ Permissions Tab ═══ */
.permissions-container {
    display: flex;
    min-height: 500px;
    border-top: 1px solid var(--p-surface-200);
}

.dark .permissions-container {
    border-color: var(--p-surface-800);
}

@media (max-width: 768px) {
    .permissions-container {
        flex-direction: column;
        min-height: auto;
    }
}

/* Sidebar */
.permissions-sidebar {
    width: 240px;
    flex-shrink: 0;
    border-inline-end: 1px solid var(--p-surface-200);
    padding: 1rem;
    background: var(--p-surface-50);
}

.dark .permissions-sidebar {
    background: var(--p-surface-950);
    border-color: var(--p-surface-800);
}

@media (max-width: 768px) {
    .permissions-sidebar {
        width: 100%;
        border-inline-end: none;
        border-bottom: 1px solid var(--p-surface-200);
    }

    .dark .permissions-sidebar {
        border-bottom-color: var(--p-surface-800);
    }
}

.permissions-sidebar-title {
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin: 0 0 0.75rem;
}

.role-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

@media (max-width: 768px) {
    .role-list {
        flex-direction: row;
    }
}

.role-card {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem;
    border-radius: 0.75rem;
    border: 1.5px solid var(--p-surface-200);
    background: var(--p-surface-0);
    cursor: pointer;
    transition: all 0.2s ease;
    width: 100%;
    text-align: start;
}

.dark .role-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.role-card:hover {
    border-color: var(--p-primary-300);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.dark .role-card:hover {
    border-color: var(--p-primary-700);
}

.role-card-selected {
    border-color: var(--p-primary-500);
    background: var(--p-primary-50);
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
}

.dark .role-card-selected {
    border-color: var(--p-primary-500);
    background: rgba(99, 102, 241, 0.08);
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
}

.role-card-icon {
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.625rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.role-icon-admin {
    background: #fef3c7;
    color: #d97706;
}

.dark .role-icon-admin {
    background: rgba(217, 119, 6, 0.15);
    color: #fbbf24;
}

.role-icon-manager {
    background: #dbeafe;
    color: #2563eb;
}

.dark .role-icon-manager {
    background: rgba(37, 99, 235, 0.15);
    color: #60a5fa;
}

.role-icon-cashier {
    background: #dcfce7;
    color: #16a34a;
}

.dark .role-icon-cashier {
    background: rgba(22, 163, 74, 0.15);
    color: #4ade80;
}

.role-card-info {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.role-card-name {
    font-weight: 700;
    font-size: 0.875rem;
    color: var(--p-surface-800);
}

.dark .role-card-name {
    color: var(--p-surface-100);
}

.role-card-count {
    font-size: 0.75rem;
    color: var(--p-surface-500);
}

/* Main Content */
.permissions-main {
    flex: 1;
    padding: 1.25rem;
    min-width: 0;
}

.permissions-content {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.permissions-header-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
}

.permissions-role-title {
    font-size: 1rem;
    font-weight: 700;
    color: var(--p-surface-800);
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.dark .permissions-role-title {
    color: var(--p-surface-100);
}

.permissions-role-desc {
    font-size: 0.8125rem;
    color: var(--p-surface-500);
    margin: 0.25rem 0 0;
}

/* Pages Grid */
.pages-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 0.625rem;
}

@media (max-width: 640px) {
    .pages-grid {
        grid-template-columns: 1fr;
    }
}

.page-check-card {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.75rem;
    border-radius: 0.625rem;
    border: 1.5px solid var(--p-surface-200);
    background: var(--p-surface-0);
    cursor: pointer;
    transition: all 0.15s ease;
    text-align: start;
}

.dark .page-check-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.page-check-card:hover {
    border-color: var(--p-primary-300);
    transform: translateY(-1px);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
}

.dark .page-check-card:hover {
    border-color: var(--p-primary-600);
}

.page-check-selected {
    border-color: var(--p-primary-500);
    background: var(--p-primary-50);
}

.dark .page-check-selected {
    border-color: var(--p-primary-500);
    background: rgba(99, 102, 241, 0.08);
}

.page-check-indicator {
    width: 1.25rem;
    height: 1.25rem;
    border-radius: 0.375rem;
    border: 2px solid var(--p-surface-300);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: all 0.15s ease;
}

.dark .page-check-indicator {
    border-color: var(--p-surface-600);
}

.page-check-selected .page-check-indicator {
    background: var(--p-primary-500);
    border-color: var(--p-primary-500);
    color: white;
}

.page-check-info {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.page-check-name {
    font-weight: 600;
    font-size: 0.8125rem;
    color: var(--p-surface-800);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.dark .page-check-name {
    color: var(--p-surface-100);
}

.page-check-path {
    font-size: 0.6875rem;
    color: var(--p-surface-400);
    font-family: monospace;
}

/* Save Bar */
.permissions-save-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    border-radius: 0.75rem;
    background: var(--p-primary-50);
    border: 1px solid var(--p-primary-200);
    animation: slideUp 0.3s ease;
}

.dark .permissions-save-bar {
    background: rgba(99, 102, 241, 0.08);
    border-color: rgba(99, 102, 241, 0.25);
}

@keyframes slideUp {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: translateY(0); }
}

.permissions-save-text {
    font-size: 0.8125rem;
    font-weight: 600;
    color: var(--p-primary-700);
}

.dark .permissions-save-text {
    color: var(--p-primary-300);
}

/* Empty State */
.permissions-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    height: 100%;
    min-height: 300px;
    color: var(--p-surface-400);
    font-size: 0.875rem;
}

/* Dialog Form */
.user-dialog-form {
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

/* ═══ Dual Level Permissions Switcher ═══ */
.permission-mode-toggle-bar {
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
}

.dark .permission-mode-toggle-bar {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

.mode-buttons-group {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 0.75rem;
}

.mode-btn {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    padding: 0.875rem 1rem;
    border-radius: 0.75rem;
    border: 1.5px solid var(--p-surface-200);
    background: var(--p-surface-0);
    cursor: pointer;
    transition: all 0.2s ease;
}

.dark .mode-btn {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.mode-btn:hover {
    border-color: var(--p-primary-300);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
}

.mode-btn-active {
    border-color: var(--p-primary-500) !important;
    background: var(--p-primary-50) !important;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12) !important;
}

.dark .mode-btn-active {
    background: rgba(99, 102, 241, 0.12) !important;
}

.mode-title {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--p-surface-900);
}

.dark .mode-title {
    color: var(--p-surface-0);
}

.mode-desc {
    font-size: 0.75rem;
    color: var(--p-surface-500);
}

/* Market Scope Banner */
.market-scope-banner {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.875rem 1.25rem;
    background: #eff6ff;
    border-bottom: 1px solid #bfdbfe;
}

.dark .market-scope-banner {
    background: rgba(30, 58, 138, 0.2);
    border-bottom-color: rgba(30, 58, 138, 0.4);
}

/* Presets Bar */
.presets-bar {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem 0.875rem;
    border-radius: 0.625rem;
    background: var(--p-surface-100);
    border: 1px solid var(--p-surface-200);
    flex-wrap: wrap;
}

.dark .presets-bar {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
}

.presets-title {
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--p-surface-700);
}

.dark .presets-title {
    color: var(--p-surface-200);
}

.preset-chip {
    font-size: 0.75rem;
    font-weight: 600;
    padding: 0.35rem 0.75rem;
    border-radius: 2rem;
    border: 1px solid var(--p-surface-300);
    background: var(--p-surface-0);
    color: var(--p-surface-700);
    cursor: pointer;
    transition: all 0.15s ease;
}

.dark .preset-chip {
    background: var(--p-surface-900);
    border-color: var(--p-surface-600);
    color: var(--p-surface-200);
}

.preset-chip:hover {
    border-color: var(--p-primary-400);
    background: var(--p-primary-50);
    color: var(--p-primary-700);
}

.dark .preset-chip:hover {
    background: rgba(99, 102, 241, 0.2);
    color: var(--p-primary-300);
}

/* Locked Card in Market Scope */
.page-check-locked {
    opacity: 0.6;
    background: var(--p-surface-100) !important;
    border-color: var(--p-surface-200) !important;
    cursor: not-allowed !important;
}

.dark .page-check-locked {
    background: var(--p-surface-950) !important;
    border-color: var(--p-surface-800) !important;
}

.indicator-locked {
    background: var(--p-surface-200) !important;
    border-color: var(--p-surface-300) !important;
}

.dark .indicator-locked {
    background: var(--p-surface-800) !important;
    border-color: var(--p-surface-700) !important;
}
</style>
