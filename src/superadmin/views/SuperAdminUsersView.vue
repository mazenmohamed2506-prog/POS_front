<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { superAdminApi } from "../services/superAdminApi";
import { useSuperAdminAuthStore } from "../stores/superAdminAuthStore";
import { useToastStore } from "@/stores/base/toastStore";
import { exportToExcel as generateExcelFile } from "@/utilities/fileProcessor";
import {
    Users,
    KeyRound,
    Search,
    Shield,
    Eye,
    EyeOff,
    Copy,
    ExternalLink,
    Store,
    HeartPulse,
    ShoppingBag,
    Scissors,
    Utensils,
    Layers,
    Download,
    CheckCircle2,
    RefreshCw,
    X,
    ChevronDown,
    ChevronUp,
    UserPlus,
    Maximize2,
    Minimize2,
    Trash2
} from "lucide-vue-next";

const router = useRouter();
const authStore = useSuperAdminAuthStore();
const toastStore = useToastStore();

const loading = ref(false);
const usersList = ref([]);
const searchQuery = ref("");
const selectedType = ref("all");
const selectedRole = ref("all");
const showAllPasswords = ref(false);
const visiblePasswords = ref({});
const expandedStores = ref({});


// Add User to Store Modal
const showAddUserModal = ref(false);
const selectedStoreForAdd = ref(null);
const addUserSubmitting = ref(false);
const newUserForm = ref({
    username: "",
    password: "",
    roleId: 2
});

// Delete User Modal
const showDeleteModal = ref(false);
const userToDelete = ref(null);
const deleteSecurityPassword = ref("");
const showDeleteSecurityPw = ref(false);
const deleteSubmitting = ref(false);

const openDeleteModal = (user) => {
    userToDelete.value = user;
    deleteSecurityPassword.value = "";
    showDeleteSecurityPw.value = false;
    showDeleteModal.value = true;
};

const handleDeleteUser = async () => {
    if (!userToDelete.value) return;
    
    // If user is a superadmin, require the security password
    if (userToDelete.value.isSuperAdmin || !userToDelete.value.tenantId) {
        if (!deleteSecurityPassword.value) {
            toastStore.addWarningToast("يرجى إدخال كلمة مرور أمان حذف مدراء المنصة");
            return;
        }
    }

    deleteSubmitting.value = true;
    try {
        if (userToDelete.value.tenantId) {
            await superAdminApi.deleteTenantUser(userToDelete.value.tenantId, userToDelete.value.id);
        } else {
            await superAdminApi.deletePlatformUser(userToDelete.value.id, deleteSecurityPassword.value);
        }
        toastStore.addSuccessToast(`تم حذف المستخدم '${userToDelete.value.username}' بنجاح`);
        showDeleteModal.value = false;
        userToDelete.value = null;
        deleteSecurityPassword.value = "";
        loadUsers();
    } catch (e) {
        // Handled in axios interceptor
    } finally {
        deleteSubmitting.value = false;
    }
};

const loadUsers = async () => {
    loading.value = true;
    try {
        const res = await superAdminApi.getAllPlatformUsers({
            search: searchQuery.value || undefined,
            businessType: selectedType.value !== "all" ? selectedType.value : undefined,
            pageSize: 250
        });
        usersList.value = res.data.items || [];
    } catch (e) {
        toastStore.addErrorToast("فشل تحميل قائمة الحسابات");
    } finally {
        loading.value = false;
    }
};

// Master-Detail Grouping: Group Users by Store
const groupedStores = computed(() => {
    const query = searchQuery.value.trim().toLowerCase();
    const map = new Map();

    usersList.value.forEach(u => {
        // Filter by role
        if (selectedRole.value !== "all") {
            const role = u.roleName?.toLowerCase() || "";
            if (selectedRole.value === "admin" && !role.includes("admin")) return;
            if (selectedRole.value === "cashier" && !role.includes("cashier")) return;
        }

        const key = u.tenantId ? u.tenantId : "platform_superadmin";
        if (!map.has(key)) {
            map.set(key, {
                key,
                id: u.tenantId,
                isSuperAdmin: u.isSuperAdmin,
                name: u.tenantName,
                code: u.tenantCode,
                businessType: u.businessType,
                users: []
            });
        }
        map.get(key).users.push(u);
    });

    let list = Array.from(map.values());

    // Filter by business type
    if (selectedType.value !== "all") {
        list = list.filter(s => (s.businessType || "").toLowerCase() === selectedType.value.toLowerCase());
    }

    // Filter by search query (match store name, code, or user username)
    if (query) {
        list = list.filter(s => {
            const matchStore = s.name?.toLowerCase().includes(query) || s.code?.toLowerCase().includes(query);
            const matchUser = s.users.some(u => u.username?.toLowerCase().includes(query));
            return matchStore || matchUser;
        });
    }

    // Sort platform super admin first, then others by name
    list.sort((a, b) => {
        if (a.isSuperAdmin) return -1;
        if (b.isSuperAdmin) return 1;
        return (a.name || "").localeCompare(b.name || "", "ar");
    });

    return list;
});

// Stats Counters
const stats = computed(() => {
    const all = usersList.value;
    const storesCount = new Set(all.filter(u => u.tenantId).map(u => u.tenantId)).size;
    return {
        stores: storesCount,
        total: all.length,
        admins: all.filter(u => u.roleName?.toLowerCase().includes("admin")).length,
        cashiers: all.filter(u => u.roleName?.toLowerCase().includes("cashier")).length,
        active: all.filter(u => u.isActive).length
    };
});

// Expand / Collapse State Management
const isStoreExpanded = (storeKey) => {
    if (expandedStores.value[storeKey] === undefined) {
        return true; // Default open
    }
    return expandedStores.value[storeKey];
};

const toggleStoreExpand = (storeKey) => {
    expandedStores.value[storeKey] = !isStoreExpanded(storeKey);
};

const expandAll = () => {
    groupedStores.value.forEach(s => {
        expandedStores.value[s.key] = true;
    });
};

const collapseAll = () => {
    groupedStores.value.forEach(s => {
        expandedStores.value[s.key] = false;
    });
};

const togglePasswordVisibility = (userId) => {
    visiblePasswords.value[userId] = !visiblePasswords.value[userId];
};

const copyToClipboard = async (text, label = "القيمة") => {
    if (!text) {
        toastStore.addWarningToast("لا توجد قيمة للنسخ");
        return;
    }
    try {
        await navigator.clipboard.writeText(text);
        toastStore.addSuccessToast(`تم نسخ ${label} بنجاح`);
    } catch (e) {
        toastStore.addErrorToast("فشل النسخ إلى الحافظة");
    }
};

// Reset Password Modal
const showResetModal = ref(false);
const targetUser = ref(null);
const newPasswordInput = ref("");
const showNewPasswordInput = ref(false);
const editSecurityPassword = ref("");
const showEditSecurityPw = ref(false);
const resetSubmitting = ref(false);

const openResetModal = (user) => {
    targetUser.value = user;
    newPasswordInput.value = "";
    showNewPasswordInput.value = false;
    editSecurityPassword.value = "";
    showEditSecurityPw.value = false;
    showResetModal.value = true;
};

const handleResetPassword = async () => {
    if (!targetUser.value || !newPasswordInput.value) {
        toastStore.addWarningToast("يرجى كتابة كلمة المرور الجديدة");
        return;
    }
    if (newPasswordInput.value.length < 6) {
        toastStore.addWarningToast("يجب ألا تقل كلمة المرور عن 6 أحرف");
        return;
    }

    // If target is SuperAdmin, require security password
    if (targetUser.value.isSuperAdmin || !targetUser.value.tenantId) {
        if (!editSecurityPassword.value) {
            toastStore.addWarningToast("يرجى إدخال كلمة مرور أمان العمليات الحساسة");
            return;
        }
    }

    resetSubmitting.value = true;
    try {
        if (!targetUser.value.tenantId) {
            // SuperAdmin password change
            await superAdminApi.changeSuperAdminPassword(newPasswordInput.value, editSecurityPassword.value);
            targetUser.value.plainPasswordHint = newPasswordInput.value;
            toastStore.addSuccessToast("تم تغيير كلمة مرور مدير المنصة بنجاح");
        } else {
            // Tenant user password reset
            await superAdminApi.resetTenantUserPassword(
                targetUser.value.tenantId,
                targetUser.value.id,
                newPasswordInput.value
            );
            targetUser.value.plainPasswordHint = newPasswordInput.value;
            toastStore.addSuccessToast(`تم تحديث كلمة مرور '${targetUser.value.username}' بنجاح`);
        }

        showResetModal.value = false;
        loadUsers();
    } catch (e) {
        // handled
    } finally {
        resetSubmitting.value = false;
    }
};

const openAddUserModal = (store) => {
    selectedStoreForAdd.value = store;
    newUserForm.value = {
        username: "",
        password: "",
        roleId: store.id ? 2 : 1
    };
    showAddUserModal.value = true;
};

const handleCreateUser = async () => {
    if (!selectedStoreForAdd.value) return;
    if (!newUserForm.value.username || !newUserForm.value.password) {
        toastStore.addWarningToast("يرجى كتابة اسم المستخدم وكلمة المرور");
        return;
    }
    if (newUserForm.value.password.length < 6) {
        toastStore.addWarningToast("يجب ألا تقل كلمة المرور عن 6 أحرف");
        return;
    }

    addUserSubmitting.value = true;
    try {
        if (selectedStoreForAdd.value.id) {
            await superAdminApi.createTenantUser(selectedStoreForAdd.value.id, newUserForm.value);
            toastStore.addSuccessToast(`تمت إضافة المستخدم '${newUserForm.value.username}' للمتجر بنجاح`);
        } else {
            await superAdminApi.createPlatformUser(newUserForm.value);
            toastStore.addSuccessToast(`تمت إضافة مدير المنصة '${newUserForm.value.username}' بنجاح`);
        }
        showAddUserModal.value = false;
        loadUsers();
    } catch (e) {
        // handled
    } finally {
        addUserSubmitting.value = false;
    }
};

const handleImpersonate = async (store) => {
    if (!store.id) {
        toastStore.addInfoToast("أنت بالفعل في جلسة مالك المنصة");
        return;
    }
    try {
        await authStore.impersonateTenant(store.id, router);
    } catch (e) {
        toastStore.addErrorToast("فشل بدء جلسة المحاكاة");
    }
};

const exportToExcel = () => {
    if (!usersList.value.length) {
        toastStore.addWarningToast("لا توجد بيانات للتصدير");
        return;
    }

    const dataToExport = [];
    groupedStores.value.forEach(store => {
        store.users.forEach((u) => {
            dataToExport.push({
                "المتجر": store.name,
                "رمز المتجر": store.code,
                "نوع النشاط": getCategoryMeta(store.businessType).name,
                "اسم المستخدم": u.username,
                "كلمة المرور": u.plainPasswordHint || "-",
                "الدور الوظيفي": u.roleName,
                "الحالة": u.isActive ? "نشط" : "معطل",
                "تاريخ الإنشاء": formatDate(u.createdAt)
            });
        });
    });

    const dateStr = new Date().toISOString().slice(0, 10);
    generateExcelFile(dataToExport, `stores_users_credentials_${dateStr}.xlsx`, "دليل الحسابات");
    toastStore.addSuccessToast("تم تصدير ملف الحسابات وكلمات المرور بنجاح");
};

const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return d.toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" });
};

const getCategoryMeta = (type) => {
    const key = (type || "").toLowerCase();
    if (key === "pharmacy") return { name: "صيدلية", color: "#10b981", icon: HeartPulse };
    if (key === "supermarket") return { name: "سوبر ماركت", color: "#3b82f6", icon: ShoppingBag };
    if (key === "restaurant") return { name: "مطعم / كافيه", color: "#f59e0b", icon: Utensils };
    if (key === "salon") return { name: "صالون / عناية", color: "#ec4899", icon: Scissors };
    if (key === "platform") return { name: "مالك المنصة", color: "#6366f1", icon: Shield };
    return { name: "تجاري عام", color: "#8b5cf6", icon: Layers };
};

onMounted(() => {
    loadUsers();
});
</script>

<template>
    <div class="credentials-view">
        <!-- Header -->
        <div class="view-header">
            <div>
                <h1 class="view-title">{{ $t('superadmin.users') }} (Master-Detail)</h1>
                <p class="view-desc">
                    {{ $t('superadmin.subtitle') }}
                </p>
            </div>

            <div class="header-actions">
                <button class="action-header-btn" @click="expandAll" :title="$t('common.expandAll')">
                    <Maximize2 class="w-4 h-4" />
                    <span>{{ $t('common.expandAll') }}</span>
                </button>
                <button class="action-header-btn" @click="collapseAll" :title="$t('common.collapseAll')">
                    <Minimize2 class="w-4 h-4" />
                    <span>{{ $t('common.collapseAll') }}</span>
                </button>
                <button class="export-btn" @click="exportToExcel" :title="$t('common.exportExcel')">
                    <Download class="w-4 h-4" />
                    <span>{{ $t('common.exportExcel') }}</span>
                </button>
                <button class="refresh-btn" @click="loadUsers" :disabled="loading" :title="$t('common.refresh')">
                    <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
                </button>
            </div>
        </div>

        <!-- Stats Grid -->
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(99, 102, 241, 0.12); color: #6366f1;">
                    <Store class="w-5 h-5" />
                </div>
                <div>
                    <div class="stat-val">{{ stats.stores }}</div>
                    <div class="stat-lbl">{{ $t('superadmin.totalTenants') }}</div>
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(59, 130, 246, 0.12); color: #3b82f6;">
                    <Users class="w-5 h-5" />
                </div>
                <div>
                    <div class="stat-val">{{ stats.total }}</div>
                    <div class="stat-lbl">{{ $t('superadmin.totalUsers') }}</div>
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(245, 158, 11, 0.12); color: #f59e0b;">
                    <Shield class="w-5 h-5" />
                </div>
                <div>
                    <div class="stat-val">{{ stats.admins }}</div>
                    <div class="stat-lbl">{{ $t('superadmin.storeManagers') }}</div>
                </div>
            </div>

            <div class="stat-card">
                <div class="stat-icon" style="background: rgba(16, 185, 129, 0.12); color: #10b981;">
                    <CheckCircle2 class="w-5 h-5" />
                </div>
                <div>
                    <div class="stat-val">{{ stats.active }}</div>
                    <div class="stat-lbl">{{ $t('superadmin.activeUsers') }}</div>
                </div>
            </div>
        </div>

        <!-- Filter Controls Bar -->
        <div class="controls-card">
            <div class="search-box">
                <Search class="w-4 h-4 text-sa-muted" />
                <input
                    v-model="searchQuery"
                    type="text"
                    :placeholder="$t('superadmin.searchStoreOrUser')"
                />
            </div>

            <div class="filter-group">
                <select v-model="selectedType" class="control-select">
                    <option value="all">{{ $t('superadmin.allActivities') }}</option>
                    <option value="pharmacy">💊 Pharmacy</option>
                    <option value="supermarket">🛒 Supermarket</option>
                    <option value="restaurant">☕ Restaurant / Cafe</option>
                    <option value="salon">💇‍♂️ Salon & Spa</option>
                    <option value="retail">🛍️ Retail Store</option>
                </select>

                <select v-model="selectedRole" class="control-select">
                    <option value="all">{{ $t('superadmin.allRoles') }}</option>
                    <option value="admin">{{ $t('superadmin.storeManagers') }}</option>
                    <option value="cashier">Cashiers / Staff</option>
                </select>
            </div>

            <div class="master-toggle-box">
                <label class="toggle-label">
                    <input type="checkbox" v-model="showAllPasswords" />
                    <span>{{ $t('superadmin.showAllPasswords') }}</span>
                </label>
            </div>
        </div>

        <!-- Master-Detail Store Accordions -->
        <div class="stores-container">
            <div
                v-for="store in groupedStores"
                :key="store.key"
                class="store-master-card"
                :class="{ 'is-superadmin': store.isSuperAdmin, 'is-expanded': isStoreExpanded(store.key) }"
            >
                <!-- MASTER HEADER -->
                <div class="master-header" @click="toggleStoreExpand(store.key)">
                    <div class="master-left">
                        <button class="expand-icon-btn" :title="isStoreExpanded(store.key) ? 'Collapse' : 'Expand'">
                            <ChevronDown v-if="isStoreExpanded(store.key)" class="w-5 h-5 text-sa-muted" />
                            <ChevronUp v-else class="w-5 h-5 text-sa-muted" />
                        </button>

                        <div
                            class="master-avatar"
                            :style="{ background: `${getCategoryMeta(store.businessType).color}15`, color: getCategoryMeta(store.businessType).color }"
                        >
                            <component :is="getCategoryMeta(store.businessType).icon" class="w-5 h-5" />
                        </div>

                        <div class="master-info">
                            <div class="flex items-center gap-2">
                                <h3 class="master-name">{{ store.name }}</h3>
                                <span class="master-code-badge">{{ store.code }}</span>
                            </div>
                            <div class="master-sub">
                                <span
                                    class="master-cat-tag"
                                    :style="{ color: getCategoryMeta(store.businessType).color }"
                                >
                                    {{ getCategoryMeta(store.businessType).name }}
                                </span>
                                <span class="master-dot">•</span>
                                <span class="master-users-count">
                                    <Users class="w-3.5 h-3.5 inline ml-1" />
                                    {{ store.users.length }} {{ $t('superadmin.registeredUsers') }}
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Header Actions -->
                    <div class="master-actions" @click.stop>
                        <button
                            class="master-btn add-user"
                            @click="openAddUserModal(store)"
                            :title="store.id ? $t('superadmin.addUser') : 'إضافة مدير منصة جديد'"
                        >
                            <UserPlus class="w-3.5 h-3.5" />
                            <span>+ {{ store.id ? $t('superadmin.addUser') : 'إضافة مدير منصة' }}</span>
                        </button>

                        <button
                            v-if="store.id"
                            class="master-btn impersonate"
                            @click="handleImpersonate(store)"
                            :title="$t('superadmin.enterStore')"
                        >
                            <ExternalLink class="w-3.5 h-3.5" />
                            <span>{{ $t('superadmin.enterStore') }}</span>
                        </button>

                        <router-link
                            v-if="store.id"
                            :to="`/admin/tenants/${store.id}`"
                            class="master-btn detail"
                            :title="$t('superadmin.storeProfile')"
                        >
                            <span>{{ $t('superadmin.storeProfile') }}</span>
                        </router-link>
                    </div>
                </div>

                <!-- DETAIL USERS SUB-TABLE -->
                <div v-show="isStoreExpanded(store.key)" class="detail-body">
                    <div class="detail-table-wrapper">
                        <table class="detail-table">
                            <thead>
                                <tr>
                                    <th>{{ $t('auth.username') }}</th>
                                    <th>{{ $t('superadmin.jobRole') }}</th>
                                    <th>{{ $t('superadmin.currentPassword') }}</th>
                                    <th>{{ $t('common.status') }}</th>
                                    <th>{{ $t('superadmin.registrationDate') }}</th>
                                    <th class="text-center">{{ $t('superadmin.securityActions') }}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="u in store.users" :key="u.id" :class="{ 'row-active-user': u.isActive }">
                                    <!-- Username -->
                                    <td>
                                        <div class="user-name-box">
                                            <div class="user-avatar-circle">
                                                {{ u.username?.charAt(0)?.toUpperCase() }}
                                            </div>
                                            <span class="user-username">{{ u.username }}</span>
                                            <button
                                                class="mini-copy-btn"
                                                @click="copyToClipboard(u.username, 'اسم المستخدم')"
                                                title="نسخ اسم المستخدم"
                                            >
                                                <Copy class="w-3 h-3" />
                                            </button>
                                        </div>
                                    </td>

                                    <!-- Role -->
                                    <td>
                                        <span class="badge-role" :class="{ 'superadmin': u.isSuperAdmin, 'admin': u.roleName?.includes('Admin') }">
                                            {{ u.roleName }}
                                        </span>
                                    </td>

                                    <!-- Password -->
                                    <td>
                                        <div class="cred-pass-pill">
                                            <span class="font-mono text-sm tracking-wider font-semibold">
                                                {{ (showAllPasswords || visiblePasswords[u.id]) ? (u.plainPasswordHint || '••••••••') : '••••••••' }}
                                            </span>

                                            <div class="pass-actions">
                                                <button
                                                    class="pass-icon-btn"
                                                    @click="togglePasswordVisibility(u.id)"
                                                    :title="visiblePasswords[u.id] ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'"
                                                >
                                                    <EyeOff v-if="visiblePasswords[u.id] || showAllPasswords" class="w-3.5 h-3.5 text-indigo-500" />
                                                    <Eye v-else class="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    class="pass-icon-btn"
                                                    @click="copyToClipboard(u.plainPasswordHint || '', 'كلمة المرور')"
                                                    title="نسخ كلمة المرور"
                                                >
                                                    <Copy class="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    </td>

                                    <!-- Status -->
                                    <td>
                                        <span :class="u.isActive ? 'badge-status active' : 'badge-status suspended'">
                                            {{ u.isActive ? 'نشط' : 'معطل' }}
                                        </span>
                                    </td>

                                    <!-- Created At -->
                                    <td>
                                        <span class="text-date">{{ formatDate(u.createdAt) }}</span>
                                    </td>

                                    <!-- Actions -->
                                    <td>
                                        <div class="table-actions">
                                            <button
                                                class="user-action-btn reset"
                                                @click="openResetModal(u)"
                                                title="تغيير كلمة المرور لهذا المستخدم"
                                            >
                                                <KeyRound class="w-3.5 h-3.5" />
                                                <span>تغيير كلمة المرور</span>
                                            </button>
                                            <button
                                                class="user-action-btn delete"
                                                @click="openDeleteModal(u)"
                                                :title="u.isSuperAdmin ? 'حذف حساب مدير المنصة' : 'حذف هذا الحساب نهائياً'"
                                            >
                                                <Trash2 class="w-3.5 h-3.5" />
                                                <span>حذف</span>
                                            </button>
                                        </div>
                                    </td>
                                </tr>

                                <tr v-if="!store.users.length">
                                    <td colspan="6" class="empty-state">
                                        لا توجد حسابات مسجلة في هذا المتجر.
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Empty State -->
            <div v-if="!groupedStores.length && !loading" class="empty-card">
                <Store class="w-12 h-12 text-sa-muted mb-2 mx-auto" />
                <p>لا توجد متاجر أو حسابات مطابقة لمعايير البحث الحالية.</p>
            </div>
        </div>

        <!-- Reset Password Modal -->
        <div v-if="showResetModal" class="modal-backdrop" @click.self="showResetModal = false">
            <div class="modal-card">
                <div class="modal-header">
                    <div class="modal-icon bg-indigo">
                        <KeyRound class="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title">تغيير كلمة مرور المستخدم</h3>
                        <p class="modal-subtitle">المتجر: {{ targetUser?.tenantName }} | الحساب: {{ targetUser?.username }}</p>
                    </div>
                    <button class="modal-close" @click="showResetModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body">
                    <div v-if="targetUser?.isSuperAdmin || !targetUser?.tenantId" class="delete-warning-box mb-4">
                        <p class="delete-warning-text text-indigo-600 dark:text-indigo-400 font-bold">
                            🛡️ تعديل كلمة مرور مدير المنصة (Super Admin)
                        </p>
                        <p class="delete-warning-sub">
                            لتعديل كلمة مرور حساب مدير المنصة، يتطلب النظام إدخال كلمة مرور الأمان والعمليات الحساسة.
                        </p>
                    </div>

                    <div class="form-group mb-4">
                        <label class="form-label required">كلمة المرور الجديدة</label>
                        <div class="input-with-icon">
                            <input
                                v-model="newPasswordInput"
                                :type="showNewPasswordInput ? 'text' : 'password'"
                                class="form-input"
                                placeholder="أدخل كلمة المرور الجديدة (6 أحرف فأكثر)..."
                                autocomplete="new-password"
                            />
                            <button
                                type="button"
                                class="toggle-pw-btn"
                                @click="showNewPasswordInput = !showNewPasswordInput"
                                :title="showNewPasswordInput ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'"
                            >
                                <EyeOff v-if="showNewPasswordInput" class="w-4 h-4 text-indigo-500" />
                                <Eye v-else class="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    <!-- Security Password for SuperAdmin Reset -->
                    <div v-if="targetUser?.isSuperAdmin || !targetUser?.tenantId" class="form-group">
                        <label class="form-label required text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1.5">
                            <Lock class="w-4 h-4" />
                            كلمة مرور الأمان والعمليات الحساسة
                        </label>
                        <div class="input-with-icon">
                            <input
                                v-model="editSecurityPassword"
                                :type="showEditSecurityPw ? 'text' : 'password'"
                                class="form-input border-rose-300 dark:border-rose-700/50 focus:border-rose-500"
                                placeholder="أدخل كلمة مرور الأمان والعمليات الحساسة..."
                                autocomplete="current-password"
                                @keyup.enter="handleResetPassword"
                            />
                            <button
                                type="button"
                                class="toggle-pw-btn"
                                @click="showEditSecurityPw = !showEditSecurityPw"
                                :title="showEditSecurityPw ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'"
                            >
                                <EyeOff v-if="showEditSecurityPw" class="w-4 h-4 text-rose-500" />
                                <Eye v-else class="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="showResetModal = false">إلغاء</button>
                    <button
                        class="modal-btn confirm primary"
                        :disabled="resetSubmitting"
                        @click="handleResetPassword"
                    >
                        {{ resetSubmitting ? 'جاري الحفظ...' : 'تحديث وتأكيد' }}
                    </button>
                </div>
            </div>
        </div>

        <!-- Add User Modal -->
        <div v-if="showAddUserModal" class="modal-backdrop" @click.self="showAddUserModal = false">
            <div class="modal-card">
                <div class="modal-header">
                    <div class="modal-icon bg-blue">
                        <UserPlus class="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title">إضافة مستخدم جديد للمتجر</h3>
                        <p class="modal-subtitle">سيتم إنشاء الحساب وربطه فوراً بمتجر: {{ selectedStoreForAdd?.name }}</p>
                    </div>
                    <button class="modal-close" @click="showAddUserModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body">
                    <div class="form-group mb-3">
                        <label class="form-label required">اسم المستخدم (Username)</label>
                        <input
                            v-model="newUserForm.username"
                            type="text"
                            class="form-input"
                            placeholder="مثال: ahmed_pos"
                            autocomplete="off"
                        />
                    </div>

                    <div class="form-group mb-3">
                        <label class="form-label required">كلمة المرور الأولية</label>
                        <input
                            v-model="newUserForm.password"
                            type="password"
                            class="form-input"
                            placeholder="6 أحرف أو أرقام على الأقل..."
                            autocomplete="new-password"
                        />
                    </div>

                    <div class="form-group">
                        <label class="form-label">الدور والصلاحيات</label>
                        <select v-model="newUserForm.roleId" class="form-select">
                            <option :value="2">مدير متجر (Store Admin)</option>
                            <option :value="3">مدير إداري (Manager)</option>
                            <option :value="4">كاشير (Cashier)</option>
                        </select>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="showAddUserModal = false">إلغاء</button>
                    <button
                        class="modal-btn confirm primary"
                        :disabled="addUserSubmitting"
                        @click="handleCreateUser"
                    >
                        {{ addUserSubmitting ? 'جاري الإنشاء...' : 'إنشاء المستخدم' }}
                    </button>
                </div>
            </div>
        </div>

        <!-- Delete User Modal -->
        <div v-if="showDeleteModal" class="modal-backdrop" @click.self="showDeleteModal = false">
            <div class="modal-card modal-delete-card">
                <div class="modal-header">
                    <div class="modal-icon bg-rose">
                        <Trash2 class="w-5 h-5 text-rose-600 dark:text-rose-400" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title text-rose-600 dark:text-rose-400">تأكيد حذف المستخدم</h3>
                        <p class="modal-subtitle">المتجر: {{ userToDelete?.tenantName }} ({{ userToDelete?.tenantCode }})</p>
                    </div>
                    <button class="modal-close" @click="showDeleteModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body">
                    <div class="delete-warning-box">
                        <p class="delete-warning-text">
                            هل أنت متأكد من رغبتك في حذف حساب المستخدم <span class="highlight-user">"{{ userToDelete?.username }}"</span>؟
                        </p>
                        <p v-if="userToDelete?.isSuperAdmin || !userToDelete?.tenantId" class="delete-warning-sub text-rose-600 font-semibold mt-2">
                            ⚠️ هذا الحساب هو حساب مدير منصة رئيسي (Super Admin). يتطلب الحذف إدخال كلمة مرور الأمان والعمليات الحساسة.
                        </p>
                        <p v-else class="delete-warning-sub">
                            سيتم حذف الحساب بالكامل من المتجر. في حال وجود فواتير أو ورديات سابقة مرتبطة به، سيوجهك النظام لتعطيل الحساب بدلاً من حذفه لضمان سلامة العمليات المحاسبية.
                        </p>
                    </div>

                    <!-- Security Password Input for SuperAdmin Deletion -->
                    <div v-if="userToDelete?.isSuperAdmin || !userToDelete?.tenantId" class="form-group mt-4">
                        <label class="form-label required text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1.5">
                            <Lock class="w-4 h-4" />
                            كلمة مرور تأكيد حذف مدير المنصة
                        </label>
                        <div class="input-with-icon">
                            <input
                                v-model="deleteSecurityPassword"
                                :type="showDeleteSecurityPw ? 'text' : 'password'"
                                class="form-input border-rose-300 dark:border-rose-700/50 focus:border-rose-500"
                                placeholder="أدخل كلمة مرور الأمان والعمليات الحساسة..."
                                autocomplete="current-password"
                                @keyup.enter="handleDeleteUser"
                            />
                            <button
                                type="button"
                                class="toggle-pw-btn"
                                @click="showDeleteSecurityPw = !showDeleteSecurityPw"
                            >
                                <EyeOff v-if="showDeleteSecurityPw" class="w-4 h-4 text-rose-500" />
                                <Eye v-else class="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="showDeleteModal = false" :disabled="deleteSubmitting">إلغاء</button>
                    <button
                        class="modal-btn confirm danger"
                        :disabled="deleteSubmitting"
                        @click="handleDeleteUser"
                    >
                        {{ deleteSubmitting ? 'جاري الحذف...' : 'نعم، حذف المستخدم' }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.credentials-view {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

/* Header */
.view-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
}

.view-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0 0 0.35rem;
}

.view-desc {
    font-size: 0.88rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.header-actions {
    display: flex;
    align-items: center;
    gap: 0.65rem;
}

.action-header-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.6rem 0.95rem;
    border-radius: 10px;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.action-header-btn:hover {
    background: var(--sa-surface-hover);
    color: var(--sa-text-primary);
}

.export-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-primary);
    padding: 0.6rem 1.1rem;
    border-radius: 10px;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.export-btn:hover {
    border-color: #6366f1;
}

.refresh-btn {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
}

/* Stats */
.stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
}

.stat-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1.1rem;
    display: flex;
    align-items: center;
    gap: 1rem;
    box-shadow: var(--sa-shadow-sm);
}

.stat-icon {
    width: 46px;
    height: 46px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.stat-val {
    font-size: 1.4rem;
    font-weight: 800;
    color: var(--sa-text-primary);
}

.stat-lbl {
    font-size: 0.8rem;
    color: var(--sa-text-muted);
}

/* Controls */
.controls-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1rem 1.25rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
}

.search-box {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.5rem 0.85rem;
    flex: 1;
    min-width: 260px;
}

.search-box input {
    background: transparent;
    border: none;
    outline: none;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    width: 100%;
}

.filter-group {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.control-select {
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    color: var(--sa-text-primary);
    padding: 0.5rem 0.85rem;
    border-radius: 8px;
    font-size: 0.85rem;
    outline: none;
}

.master-toggle-box {
    display: flex;
    align-items: center;
}

.toggle-label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--sa-text-primary);
    cursor: pointer;
    background: var(--sa-surface-hover);
    padding: 0.45rem 0.85rem;
    border-radius: 8px;
    border: 1px solid var(--sa-border);
}

.toggle-label input {
    cursor: pointer;
    accent-color: #6366f1;
}

/* Master-Detail Container */
.stores-container {
    display: flex;
    flex-direction: column;
    gap: 1.15rem;
}

.store-master-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: var(--sa-shadow-sm);
    transition: all 0.2s ease;
}

.store-master-card.is-superadmin {
    border-color: rgba(99, 102, 241, 0.4);
    background: linear-gradient(180deg, var(--sa-surface) 0%, rgba(99, 102, 241, 0.03) 100%);
}

.store-master-card:hover {
    box-shadow: var(--sa-shadow-md);
    border-color: rgba(99, 102, 241, 0.3);
}

/* MASTER HEADER */
.master-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.1rem 1.35rem;
    cursor: pointer;
    background: var(--sa-surface);
    border-bottom: 1px solid transparent;
    user-select: none;
    transition: background 0.15s;
    gap: 1rem;
}

.store-master-card.is-expanded .master-header {
    border-bottom-color: var(--sa-border);
    background: var(--sa-surface-hover);
}

.master-left {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.expand-icon-btn {
    background: transparent;
    border: none;
    cursor: pointer;
    padding: 0;
    display: flex;
    align-items: center;
    justify-content: center;
}

.master-avatar {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.master-info {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.master-name {
    font-size: 1.05rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0;
}

.master-code-badge {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-muted);
    font-family: monospace;
    font-size: 0.75rem;
    padding: 0.1rem 0.45rem;
    border-radius: 6px;
    font-weight: 700;
}

.master-sub {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.8rem;
}

.master-cat-tag {
    font-weight: 700;
}

.master-dot {
    color: var(--sa-text-muted);
}

.master-users-count {
    color: var(--sa-text-muted);
    font-weight: 600;
}

/* Master Actions */
.master-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.master-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.45rem 0.85rem;
    border-radius: 8px;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    text-decoration: none;
    border: 1px solid var(--sa-border);
    background: var(--sa-surface);
    color: var(--sa-text-secondary);
    transition: all 0.15s;
}

.master-btn.add-user {
    background: rgba(99, 102, 241, 0.1);
    color: #4f46e5;
    border-color: rgba(99, 102, 241, 0.3);
}

.master-btn.add-user:hover {
    background: #6366f1;
    color: #fff;
}

.master-btn.impersonate {
    background: rgba(245, 158, 11, 0.1);
    color: #d97706;
    border-color: rgba(245, 158, 11, 0.3);
}

.master-btn.impersonate:hover {
    background: #f59e0b;
    color: #fff;
}

.master-btn.detail:hover {
    background: var(--sa-surface-hover);
    color: var(--sa-text-primary);
}

/* DETAIL BODY */
.detail-body {
    background: var(--sa-surface);
}

.detail-table-wrapper {
    overflow-x: auto;
}

.detail-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
}

.detail-table th {
    text-align: right;
    padding: 0.75rem 1.25rem;
    color: var(--sa-text-muted);
    font-weight: 600;
    background: var(--sa-surface-hover);
    border-bottom: 1px solid var(--sa-border);
    font-size: 0.8rem;
}

.detail-table td {
    padding: 0.85rem 1.25rem;
    border-bottom: 1px solid var(--sa-border-subtle);
    vertical-align: middle;
}

.detail-table tr:last-child td {
    border-bottom: none;
}

.user-name-box {
    display: flex;
    align-items: center;
    gap: 0.6rem;
}

.user-avatar-circle {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.8rem;
    flex-shrink: 0;
}

.user-username {
    font-weight: 700;
    color: var(--sa-text-primary);
}

.mini-copy-btn {
    background: transparent;
    border: none;
    color: var(--sa-text-muted);
    cursor: pointer;
    padding: 0.15rem;
    border-radius: 4px;
    display: flex;
    align-items: center;
}

.mini-copy-btn:hover {
    color: var(--sa-text-primary);
    background: var(--sa-border);
}

/* Password Pill */
.cred-pass-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    padding: 0.25rem 0.7rem;
    border-radius: 8px;
    color: var(--sa-text-primary);
}

.pass-actions {
    display: flex;
    align-items: center;
    gap: 0.2rem;
}

.pass-icon-btn {
    background: transparent;
    border: none;
    color: var(--sa-text-muted);
    cursor: pointer;
    padding: 0.15rem;
    border-radius: 4px;
    display: flex;
    align-items: center;
}

.pass-icon-btn:hover {
    color: var(--sa-text-primary);
    background: var(--sa-border);
}

.badge-role {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.2rem 0.55rem;
    border-radius: 6px;
    font-size: 0.76rem;
    font-weight: 600;
}

.badge-role.superadmin {
    background: rgba(99, 102, 241, 0.15);
    border-color: rgba(99, 102, 241, 0.3);
    color: #6366f1;
}

.badge-role.admin {
    background: rgba(59, 130, 246, 0.12);
    border-color: rgba(59, 130, 246, 0.25);
    color: #2563eb;
}

.badge-status {
    padding: 0.2rem 0.55rem;
    border-radius: 6px;
    font-size: 0.75rem;
    font-weight: 600;
}

.badge-status.active {
    background: rgba(16, 185, 129, 0.15);
    color: #059669;
}

.badge-status.suspended {
    background: rgba(239, 68, 68, 0.15);
    color: #dc2626;
}

.text-date {
    font-size: 0.8rem;
    color: var(--sa-text-muted);
}

.table-actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
}

.user-action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.35rem 0.75rem;
    border-radius: 6px;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.user-action-btn.reset:hover {
    background: rgba(99, 102, 241, 0.15);
    color: #4f46e5;
    border-color: #6366f1;
}

.user-action-btn.delete {
    color: #ef4444;
}

.user-action-btn.delete:hover {
    background: rgba(239, 68, 68, 0.12);
    color: #dc2626;
    border-color: rgba(239, 68, 68, 0.4);
}

.empty-state {
    text-align: center;
    padding: 1.75rem;
    color: var(--sa-text-muted);
    font-size: 0.85rem;
}

.empty-card {
    text-align: center;
    padding: 3.5rem;
    background: var(--sa-surface);
    border: 1px dashed var(--sa-border);
    border-radius: 16px;
    color: var(--sa-text-muted);
}

/* Modals */
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 50;
    padding: 1rem;
}

.modal-card {
    width: 100%;
    max-width: 460px;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 18px;
    padding: 1.75rem;
    box-shadow: var(--sa-shadow-lg);
    color: var(--sa-text-primary);
}

.modal-delete-card {
    border-color: rgba(239, 68, 68, 0.3);
}

.modal-header {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 1.25rem;
    position: relative;
}

.modal-icon {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.modal-icon.bg-indigo {
    background: rgba(99, 102, 241, 0.12);
}

.modal-icon.bg-blue {
    background: rgba(59, 130, 246, 0.12);
}

.modal-icon.bg-rose {
    background: rgba(239, 68, 68, 0.12);
}

.modal-title-group {
    flex: 1;
}

.modal-title {
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.2rem;
}

.modal-subtitle {
    font-size: 0.8rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.modal-close {
    background: transparent;
    border: none;
    color: var(--sa-text-muted);
    cursor: pointer;
}

.delete-warning-box {
    background: rgba(239, 68, 68, 0.06);
    border: 1px solid rgba(239, 68, 68, 0.2);
    border-radius: 12px;
    padding: 1rem 1.15rem;
}

.delete-warning-text {
    font-size: 0.95rem;
    color: var(--sa-text-primary);
    margin: 0 0 0.5rem;
    line-height: 1.5;
}

.delete-warning-text .highlight-user {
    font-weight: 800;
    color: #ef4444;
}

.delete-warning-sub {
    font-size: 0.8rem;
    color: var(--sa-text-muted);
    margin: 0;
    line-height: 1.5;
}

.form-label {
    display: block;
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--sa-text-secondary);
    margin-bottom: 0.4rem;
}

.form-input {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.65rem 0.85rem;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
}

.form-select {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.65rem 0.85rem;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
}

.modal-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-top: 1.5rem;
}

.modal-btn {
    padding: 0.6rem 1.25rem;
    border-radius: 8px;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: all 0.15s;
}

.modal-btn.cancel {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
}

.modal-btn.confirm.primary {
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    color: #fff;
}

.modal-btn.confirm.danger {
    background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
    color: #fff;
}

.modal-btn.confirm.danger:hover {
    box-shadow: 0 4px 12px rgba(239, 68, 68, 0.35);
}

@media (max-width: 768px) {
    .view-header {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
    }

    .header-actions {
        flex-wrap: wrap;
        width: 100%;
    }

    .action-header-btn,
    .export-btn {
        flex: 1;
        justify-content: center;
        min-width: 120px;
    }

    .stats-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 0.6rem;
    }

    .stat-card {
        padding: 0.85rem;
    }

    .controls-card {
        flex-direction: column;
        align-items: stretch;
        gap: 0.75rem;
    }

    .search-box {
        width: 100%;
        min-width: unset;
    }

    .filter-group {
        flex-wrap: wrap;
        width: 100%;
    }

    .control-select {
        flex: 1;
        min-width: 130px;
    }

    .master-header {
        flex-direction: column;
        align-items: stretch;
        gap: 0.85rem;
    }

    .master-actions {
        width: 100%;
        flex-wrap: wrap;
    }

    .master-btn {
        flex: 1;
        justify-content: center;
        min-width: 100px;
    }

    .detail-table-wrapper {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }
}

@media (max-width: 480px) {
    .stats-grid {
        grid-template-columns: 1fr;
    }
}

/* Modal Form Inputs & Eye Toggle Styling */
.form-group {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    width: 100%;
}

.form-label {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--sa-text-primary, #334155);
}

.form-label.required::after {
    content: " *";
    color: #ef4444;
}

.input-with-icon {
    position: relative;
    display: flex;
    align-items: center;
    width: 100%;
}

.form-input {
    width: 100%;
    padding: 0.72rem 1rem 0.72rem 2.85rem;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    background: #ffffff;
    color: #0f172a;
    font-size: 0.92rem;
    outline: none;
    transition: all 0.2s ease;
    box-sizing: border-box;
}

:global(.sa-dark) .form-input {
    background: rgba(30, 41, 59, 0.7);
    border-color: rgba(255, 255, 255, 0.12);
    color: #f8fafc;
}

.form-input:focus {
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}

.toggle-pw-btn {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    color: #94a3b8;
    cursor: pointer;
    padding: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    transition: all 0.15s ease;
    z-index: 2;
}

.toggle-pw-btn:hover {
    color: #6366f1;
    background: rgba(99, 102, 241, 0.08);
}
</style>

