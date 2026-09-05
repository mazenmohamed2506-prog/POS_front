<script setup>
import { ref, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { superAdminApi } from "../services/superAdminApi";
import { useSuperAdminAuthStore } from "../stores/superAdminAuthStore";
import { useToastStore } from "@/stores/base/toastStore";
import { getProductImageUrl } from "@/utilities/functions";
import {
    Store,
    Layers,
    Users,
    ShieldAlert,
    FileText,
    Save,
    ExternalLink,
    Check,
    AlertCircle,
    CheckCircle2,
    Calendar,
    Package,
    Receipt,
    Globe,
    Building2,
    SlidersHorizontal,
    Sparkles,
    ArrowRight,
    KeyRound,
    UserPlus,
    Eye,
    EyeOff,
    Copy,
    Lock,
    X,
    UploadCloud,
    Image as ImageIcon,
    Trash2,
    Link as LinkIcon,
    RefreshCw,
    GitBranch,
    MapPin,
    Phone,
    Star,
    Network
} from "lucide-vue-next";

const route = useRoute();
const router = useRouter();
const authStore = useSuperAdminAuthStore();
const toastStore = useToastStore();

const tenantId = route.params.id;
const activeTab = ref("branding"); // 'branding' | 'branches' | 'modules' | 'users' | 'danger' | 'audit'

const handleImpersonateBranch = async (branchId = null) => {
    try {
        await authStore.impersonateTenant(tenantId, router, branchId);
    } catch (e) {
        toastStore.addErrorToast("تعذر الدخول للفرع المطلوب");
    }
};

const handleOpenBranchesManager = async () => {
    try {
        await authStore.impersonateTenant(tenantId, router, null, "/branches");
    } catch (e) {
        toastStore.addErrorToast("تعذر الانتقال لإدارة الفروع");
    }
};
const loading = ref(true);
const savingBranding = ref(false);
const savingModules = ref(false);

// Logo Upload State
const isDragging = ref(false);
const uploadingLogo = ref(false);
const logoInputRef = ref(null);
const showUrlInput = ref(false);

const getLogoSrc = (path) => {
    if (!path) return "";
    return getProductImageUrl(path);
};

const tenant = ref(null);
const presetsList = ref([]);
const auditLogs = ref([]);

// Available Modules for granular toggles
const availableModules = [
    { key: "dashboard", name: "لوحة التحكم", desc: "إحصائيات المبيعات والأداء اللحظي", category: "core" },
    { key: "pos", name: "نقطة البيع السريعة (POS)", desc: "واجهة الكاشير وإصدار الفواتير", category: "core" },
    { key: "products", name: "إدارة المنتجات والخدمات", desc: "دليل الأصناف والأسعار والوحدات", category: "core" },
    { key: "inventory", name: "إدارة المخزون والمستودعات", desc: "تتبع الكميات وحركات الصرف والإضافة", category: "inventory" },
    { key: "purchases", name: "فواتير المشتريات", desc: "تسجيل فواتير الشراء وتكلفة البضاعة", category: "inventory" },
    { key: "suppliers", name: "الموردون وحساباتهم", desc: "سندات الصرف ومستحقات الموردين", category: "inventory" },
    { key: "returns", name: "إدارة المرتجعات", desc: "مرتجعات المبيعات واسترداد المبالغ", category: "sales" },
    { key: "orders", name: "سجل الطلبات والفواتير", desc: "أرشيف الفواتير وإعادة الطباعة", category: "sales" },
    { key: "stock-count", name: "جلسات الجرد الدوري", desc: "مطابقة الرصيد الفعلي بالدفتري", category: "inventory" },
    { key: "damages", name: "سجل التلفيات والهوالك", desc: "إثبات البضاعة التالفة وخسائرها", category: "inventory" },
    { key: "prescriptions", name: "الروشتات الطبية", desc: "إدارة وتتبع الوصفات الطبية للصيدليات", category: "special" },
    { key: "appointments", name: "حجز المواعيد والخدمات", desc: "جدولة مواعيد العملاء والموظفين", category: "special" },
    { key: "receivables", name: "العملاء والذمم المدينة", desc: "البيع الآجل والتحصيلات", category: "finance" },
    { key: "shifts", name: "متابعة وتقفيل الورديات", desc: "عهدة الكاشير وتسليم الدرج", category: "operations" },
    { key: "delivery", name: "إدارة التوصيل والأسطول والدليفري", desc: "رادار الطيارين، مراقبة الرحلات وتصفية عهدة الكباتن", category: "operations" },
    { key: "expenses", name: "سجل المصروفات والنثريات", desc: "المصاريف التشغيلية والإيجارات", category: "finance" },
    { key: "payroll", name: "شؤون الموظفين والمرتبات", desc: "مسيرات الرواتب والسلف والمكافآت", category: "hr" },
    { key: "reports", name: "التقارير المالية والأرباح", desc: "قائمة الدخل والضرائب وحركة الصندوق", category: "finance" },
    { key: "notifications", name: "مركز التنبيهات الذكي", desc: "نواقص المخزون وتنبيهات السيولة", category: "core" },
    { key: "users", name: "إدارة المستخدمين", desc: "حسابات موظفي المتجر", category: "admin" },
    { key: "rbac", name: "صلاحيات الأدوار والصفحات", desc: "تحديد صلاحيات كل شاشة", category: "admin" },
    { key: "settings", name: "إعدادات المتجر والطابعات", desc: "الضريبة، الترويسة، والتخصيص", category: "admin" },
];

const brandingForm = ref({
    name: "",
    businessName: "",
    subdomain: "",
    logoUrl: "",
    businessType: "retail"
});

const modulesForm = ref({
    enabledModules: [],
    hasInventoryTracking: true,
    hasExpirationDates: true,
    hasPrescriptions: false,
    hasAppointments: false,
    hasTablesManagement: false,
    hasPayroll: true,
    hasDamages: true,
    hasStockCount: true,
    hasReceivables: true,
    hasExpenses: true,
    hasSuppliers: true,
    hasPurchases: true,
    hasReturns: true,
    hasShifts: true,
    hasReports: true
});

const suspendReasonInput = ref("");

// User Management Modals & Passwords
const visiblePasswords = ref({});
const togglePasswordVisibility = (userId) => {
    visiblePasswords.value[userId] = !visiblePasswords.value[userId];
};

const copyToClipboard = async (text, label = "كلمة المرور") => {
    try {
        await navigator.clipboard.writeText(text);
        toastStore.addSuccessToast(`تم نسخ ${label} إلى الحافظة`);
    } catch (e) {
        toastStore.addErrorToast("فشل النسخ إلى الحافظة");
    }
};

const showResetModal = ref(false);
const selectedUser = ref(null);
const newPasswordInput = ref("");
const resetSubmitting = ref(false);

const showAddUserModal = ref(false);
const addUserSubmitting = ref(false);
const newUserForm = ref({
    username: "",
    password: "",
    roleId: 2
});

// Delete User Modal
const showDeleteUserModal = ref(false);
const userToDelete = ref(null);
const deleteUserSubmitting = ref(false);

const openDeleteUserModal = (user) => {
    userToDelete.value = user;
    showDeleteUserModal.value = true;
};

const handleDeleteUser = async () => {
    if (!userToDelete.value) return;
    deleteUserSubmitting.value = true;
    try {
        await superAdminApi.deleteTenantUser(tenantId, userToDelete.value.id);
        toastStore.addSuccessToast(`تم حذف المستخدم '${userToDelete.value.username}' بنجاح`);
        showDeleteUserModal.value = false;
        userToDelete.value = null;
        loadTenantDetail();
    } catch (e) {
        // handled in axios interceptor
    } finally {
        deleteUserSubmitting.value = false;
    }
};

const openResetModal = (user) => {
    selectedUser.value = user;
    newPasswordInput.value = "";
    showResetModal.value = true;
};

const handleResetPassword = async () => {
    if (!selectedUser.value || !newPasswordInput.value) {
        toastStore.addWarningToast("يرجى كتابة كلمة المرور الجديدة");
        return;
    }
    if (newPasswordInput.value.length < 6) {
        toastStore.addWarningToast("يجب ألا تقل كلمة المرور عن 6 أحرف");
        return;
    }

    resetSubmitting.value = true;
    try {
        await superAdminApi.resetTenantUserPassword(tenantId, selectedUser.value.id, newPasswordInput.value);
        toastStore.addSuccessToast(`تمت إعادة تعيين كلمة مرور '${selectedUser.value.username}' بنجاح`);
        showResetModal.value = false;
    } catch (e) {
        // handled
    } finally {
        resetSubmitting.value = false;
    }
};

const openAddUserModal = () => {
    newUserForm.value = {
        username: "",
        password: "",
        roleId: 2
    };
    showAddUserModal.value = true;
};

const handleCreateUser = async () => {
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
        await superAdminApi.createTenantUser(tenantId, newUserForm.value);
        toastStore.addSuccessToast(`تم إنشاء حساب المستخدم '${newUserForm.value.username}' بنجاح`);
        showAddUserModal.value = false;
        loadTenantDetail();
    } catch (e) {
        // handled
    } finally {
        addUserSubmitting.value = false;
    }
};

// ── SuperAdmin Branch & Warehouse Management ──
const superBranchModalVisible = ref(false);
const editingSuperBranch = ref(null);
const superBranchForm = ref({ name: "", code: "", address: "", phone: "", isDefault: false });
const savingBranch = ref(false);

const superWarehouseModalVisible = ref(false);
const editingSuperWarehouse = ref(null);
const superWarehouseForm = ref({ name: "", code: "", warehouseType: "Main", address: "", isDefault: false });
const savingWarehouse = ref(false);

const superLinkModalVisible = ref(false);
const targetBranchForLink = ref(null);
const superLinkForm = ref({ warehouseId: null, priority: 1, allowDirectSale: true });
const savingLink = ref(false);

const openCreateBranchModal = () => {
    editingSuperBranch.value = null;
    superBranchForm.value = {
        name: "",
        code: `BR-${((tenant.value?.branches?.length || 0) + 1).toString().padStart(2, "0")}`,
        address: "",
        phone: "",
        isDefault: !tenant.value?.branches?.length
    };
    superBranchModalVisible.value = true;
};

const openEditBranchModal = (branch) => {
    editingSuperBranch.value = branch;
    superBranchForm.value = {
        name: branch.name,
        code: branch.code,
        address: branch.address || "",
        phone: branch.phone || "",
        isDefault: branch.isDefault || false
    };
    superBranchModalVisible.value = true;
};

const handleSaveBranch = async () => {
    if (!superBranchForm.value.name) {
        toastStore.addWarningToast("يرجى كتابة اسم الفرع");
        return;
    }
    savingBranch.value = true;
    try {
        if (editingSuperBranch.value) {
            await superAdminApi.updateTenantBranch(tenantId, editingSuperBranch.value.id, superBranchForm.value);
            toastStore.addSuccessToast("تم تحديث بيانات الفرع بنجاح");
        } else {
            await superAdminApi.createTenantBranch(tenantId, superBranchForm.value);
            toastStore.addSuccessToast("تم إضافة الفرع الجديد للمتجر بنجاح");
        }
        superBranchModalVisible.value = false;
        loadTenantDetail();
    } catch (e) {
        // handled
    } finally {
        savingBranch.value = false;
    }
};

const openCreateWarehouseModal = () => {
    editingSuperWarehouse.value = null;
    superWarehouseForm.value = {
        name: "",
        code: `WH-${((tenant.value?.warehouses?.length || 0) + 1).toString().padStart(2, "0")}`,
        warehouseType: "Main",
        address: "",
        isDefault: !tenant.value?.warehouses?.length
    };
    superWarehouseModalVisible.value = true;
};

const openEditWarehouseModal = (wh) => {
    editingSuperWarehouse.value = wh;
    superWarehouseForm.value = {
        name: wh.name,
        code: wh.code,
        warehouseType: wh.warehouseType || "Main",
        address: wh.address || "",
        isDefault: wh.isDefault || false
    };
    superWarehouseModalVisible.value = true;
};

const handleSaveWarehouse = async () => {
    if (!superWarehouseForm.value.name) {
        toastStore.addWarningToast("يرجى كتابة اسم المستودع");
        return;
    }
    savingWarehouse.value = true;
    try {
        if (editingSuperWarehouse.value) {
            await superAdminApi.updateTenantWarehouse(tenantId, editingSuperWarehouse.value.id, superWarehouseForm.value);
            toastStore.addSuccessToast("تم تحديث بيانات المستودع بنجاح");
        } else {
            await superAdminApi.createTenantWarehouse(tenantId, superWarehouseForm.value);
            toastStore.addSuccessToast("تم إضافة المستودع الجديد للمتجر بنجاح");
        }
        superWarehouseModalVisible.value = false;
        loadTenantDetail();
    } catch (e) {
        // handled
    } finally {
        savingWarehouse.value = false;
    }
};

const openLinkWarehouseModal = (branch) => {
    targetBranchForLink.value = branch;
    superLinkForm.value = {
        warehouseId: tenant.value?.warehouses?.[0]?.id || null,
        priority: (branch.warehouses?.length || 0) + 1,
        allowDirectSale: true
    };
    superLinkModalVisible.value = true;
};

const handleSaveLink = async () => {
    if (!superLinkForm.value.warehouseId) {
        toastStore.addWarningToast("يرجى اختيار المستودع المراد ربطه");
        return;
    }
    savingLink.value = true;
    try {
        await superAdminApi.linkTenantWarehouse(tenantId, targetBranchForLink.value.id, superLinkForm.value);
        toastStore.addSuccessToast("تم ربط المستودع بالفرع وتحديد أولوية الصرف بنجاح");
        superLinkModalVisible.value = false;
        loadTenantDetail();
    } catch (e) {
        // handled
    } finally {
        savingLink.value = false;
    }
};

const handleUnlinkWarehouse = async (branchId, warehouseId) => {
    if (!confirm("هل أنت متأكد من إلغاء ربط هذا المستودع من هذا الفرع؟")) return;
    try {
        await superAdminApi.unlinkTenantWarehouse(tenantId, branchId, warehouseId);
        toastStore.addSuccessToast("تم إلغاء ربط المستودع بنجاح");
        loadTenantDetail();
    } catch (e) {
        // handled
    }
};

const loadTenantDetail = async () => {
    loading.value = true;
    try {
        const [tRes, pRes, aRes] = await Promise.all([
            superAdminApi.getTenantDetail(tenantId),
            superAdminApi.getPresets(),
            superAdminApi.getTenantAuditLogs(tenantId)
        ]);

        tenant.value = tRes.data;
        presetsList.value = pRes.data;
        auditLogs.value = aRes.data.items || [];

        // Fill branding
        brandingForm.value = {
            name: tenant.value.name,
            businessName: tenant.value.businessName || tenant.value.name,
            subdomain: tenant.value.subdomain || "",
            logoUrl: tenant.value.logoUrl || "",
            businessType: tenant.value.businessType || "retail"
        };

        // Fill modules
        modulesForm.value.enabledModules = [...(tenant.value.enabledModules || [])];
        if (tenant.value.features) {
            Object.assign(modulesForm.value, tenant.value.features);
        }

        suspendReasonInput.value = tenant.value.suspendedReason || "";
    } catch (e) {
        toastStore.addErrorToast("فشل تحميل بيانات المتجر");
    } finally {
        loading.value = false;
    }
};

const processLogoFile = async (file) => {
    if (!file) return;

    // Validate size (5MB)
    if (file.size > 5 * 1024 * 1024) {
        toastStore.addWarningToast("حجم الصورة يجب ألا يتجاوز 5 ميجابايت");
        return;
    }

    // Validate type
    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "image/gif"];
    if (!validTypes.includes(file.type)) {
        toastStore.addWarningToast("صيغة الملف غير مدعومة. الرجاء اختيار صورة بصيغة PNG أو JPG أو WebP أو SVG.");
        return;
    }

    uploadingLogo.value = true;
    try {
        const res = await superAdminApi.uploadTenantLogo(file, tenantId);
        if (res.data?.logoUrl) {
            brandingForm.value.logoUrl = res.data.logoUrl;
            if (tenant.value) {
                tenant.value.logoUrl = res.data.logoUrl;
            }
            toastStore.addSuccessToast("تم رفع وتعيين شعار المتجر بنجاح");
        }
    } catch (err) {
        console.error("Logo upload error:", err);
    } finally {
        uploadingLogo.value = false;
        isDragging.value = false;
        if (logoInputRef.value) {
            logoInputRef.value.value = "";
        }
    }
};

const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
        await processLogoFile(file);
    }
};

const handleDrop = async (e) => {
    isDragging.value = false;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
        await processLogoFile(file);
    }
};

const handleRemoveLogo = () => {
    brandingForm.value.logoUrl = "";
    if (tenant.value) {
        tenant.value.logoUrl = "";
    }
    toastStore.addSuccessToast("تمت إزالة الشعار. اضغط حفظ لتطبيق التغييرات.");
};

const handleSaveBranding = async () => {
    savingBranding.value = true;
    try {
        await superAdminApi.updateTenantBranding(tenantId, brandingForm.value);
        toastStore.addSuccessToast("تم حفظ بيانات وهوية المتجر بنجاح");
        loadTenantDetail();
    } catch (e) {
        // handled
    } finally {
        savingBranding.value = false;
    }
};

const toggleModule = (key) => {
    const list = modulesForm.value.enabledModules;
    const idx = list.indexOf(key);
    if (idx >= 0) {
        list.splice(idx, 1);
    } else {
        list.push(key);
    }
};

const handleSaveModules = async () => {
    savingModules.value = true;
    try {
        await superAdminApi.updateTenantModules(tenantId, modulesForm.value);
        toastStore.addSuccessToast("تم حفظ مصفوفة موديولات المتجر بنجاح");
        loadTenantDetail();
    } catch (e) {
        // handled
    } finally {
        savingModules.value = false;
    }
};

const handleStatusToggle = async () => {
    if (!tenant.value) return;
    const newActiveState = !tenant.value.isActive;

    try {
        await superAdminApi.toggleTenantStatus(tenantId, {
            isActive: newActiveState,
            reason: !newActiveState ? suspendReasonInput.value : undefined
        });

        toastStore.addSuccessToast(
            newActiveState ? "تمت إعادة تفعيل المتجر بنجاح" : "تم إيقاف اشتراك المتجر بنجاح",
            "حالة المتجر"
        );
        loadTenantDetail();
    } catch (e) {
        toastStore.addErrorToast("فشل تحديث حالة المتجر");
    }
};

const handleImpersonate = async (branchId = null) => {
    try {
        await authStore.impersonateTenant(tenantId, router, branchId);
    } catch (e) {
        toastStore.addErrorToast("فشل بدء جلسة المحاكاة");
    }
};

const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return d.toLocaleString("ar-EG", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
};

onMounted(() => {
    loadTenantDetail();
});
</script>

<template>
    <div v-if="tenant" class="tenant-detail-page">
        <!-- Top Back Bar & Action -->
        <div class="top-nav-bar">
            <router-link to="/admin/tenants" class="back-link">
                <ArrowRight class="w-4 h-4" />
                <span>العودة لقائمة المتاجر</span>
            </router-link>

            <div class="top-actions">
                <button
                    v-if="tenant.isActive"
                    class="impersonate-btn"
                    @click="handleImpersonate"
                >
                    <ExternalLink class="w-4 h-4" />
                    <span>الدخول كمدير لهذا المتجر (Impersonate)</span>
                </button>
            </div>
        </div>

        <!-- Store Overview Header Card -->
        <div class="store-hero-card">
            <div class="store-hero-main">
                <div class="store-hero-avatar" :style="(brandingForm.logoUrl || tenant.logoUrl) ? { backgroundImage: `url(${getLogoSrc(brandingForm.logoUrl || tenant.logoUrl)})` } : {}">
                    <span v-if="!brandingForm.logoUrl && !tenant.logoUrl">{{ tenant.name?.charAt(0) || 'S' }}</span>
                </div>

                <div class="store-hero-meta">
                    <div class="store-title-row">
                        <h1 class="store-hero-title">{{ tenant.businessName || tenant.name }}</h1>
                        <span :class="tenant.isActive ? 'badge-status active' : 'badge-status suspended'">
                            {{ tenant.isActive ? 'نشط' : 'موقوف' }}
                        </span>
                    </div>

                    <div class="store-badges-row">
                        <span class="store-badge code">{{ tenant.code }}</span>
                        <span class="store-badge type">{{ tenant.businessType }}</span>
                        <span v-if="tenant.subdomain" class="store-badge subdomain">{{ tenant.subdomain }}.yourpos.com</span>
                        <span class="store-date">تاريخ الانضمام: {{ formatDate(tenant.createdAt) }}</span>
                    </div>
                </div>
            </div>

            <!-- Mini stats row -->
            <div class="mini-stats-grid">
                <div class="mini-stat">
                    <Users class="w-4 h-4 text-indigo-500" />
                    <span class="mini-stat-val">{{ tenant.usersCount }}</span>
                    <span class="mini-stat-label">مستخدمين</span>
                </div>
                <div class="mini-stat">
                    <Package class="w-4 h-4 text-blue-500" />
                    <span class="mini-stat-val">{{ tenant.productsCount }}</span>
                    <span class="mini-stat-label">أصناف</span>
                </div>
                <div class="mini-stat">
                    <Receipt class="w-4 h-4 text-emerald-500" />
                    <span class="mini-stat-val">{{ tenant.ordersCount }}</span>
                    <span class="mini-stat-label">فواتير</span>
                </div>
                <div class="mini-stat">
                    <Layers class="w-4 h-4 text-purple-500" />
                    <span class="mini-stat-val">{{ tenant.enabledModules?.length || 0 }}</span>
                    <span class="mini-stat-label">موديولات</span>
                </div>
            </div>
        </div>

        <!-- Navigation Tabs -->
        <div class="tabs-bar">
            <button
                class="tab-btn"
                :class="{ 'is-active': activeTab === 'branding' }"
                @click="activeTab = 'branding'"
            >
                <Building2 class="w-4 h-4" />
                <span>الهوية والبيانات</span>
            </button>

            <button
                class="tab-btn"
                :class="{ 'is-active': activeTab === 'branches' }"
                @click="activeTab = 'branches'"
            >
                <GitBranch class="w-4 h-4" />
                <span>الفروع والمستودعات ({{ tenant.branches?.length || 0 }})</span>
            </button>

            <button
                class="tab-btn"
                :class="{ 'is-active': activeTab === 'modules' }"
                @click="activeTab = 'modules'"
            >
                <Layers class="w-4 h-4" />
                <span>الموديولات والمزايا ({{ modulesForm.enabledModules.length }})</span>
            </button>

            <button
                class="tab-btn"
                :class="{ 'is-active': activeTab === 'users' }"
                @click="activeTab = 'users'"
            >
                <Users class="w-4 h-4" />
                <span>المستخدمين ({{ tenant.users?.length || 0 }})</span>
            </button>

            <button
                class="tab-btn"
                :class="{ 'is-active': activeTab === 'audit' }"
                @click="activeTab = 'audit'"
            >
                <FileText class="w-4 h-4" />
                <span>سجل الرقابة للمتجر</span>
            </button>

            <button
                class="tab-btn danger"
                :class="{ 'is-active': activeTab === 'danger' }"
                @click="activeTab = 'danger'"
            >
                <ShieldAlert class="w-4 h-4" />
                <span>منطقة الخطر والتعليق</span>
            </button>
        </div>

        <!-- TAB 1: Branding Form -->
        <div v-if="activeTab === 'branding'" class="tab-card">
            <h3 class="tab-section-title">تعديل بيانات وهوية المتجر</h3>
            <form @submit.prevent="handleSaveBranding" class="branding-form">
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label required">اسم المتجر الأساسي</label>
                        <input v-model="brandingForm.name" type="text" class="form-input" required />
                    </div>

                    <div class="form-group">
                        <label class="form-label">الاسم التجاري المطبوع بالفواتير</label>
                        <input v-model="brandingForm.businessName" type="text" class="form-input" />
                    </div>

                    <div class="form-group">
                        <label class="form-label">النطاق الفرعي (Subdomain)</label>
                        <input v-model="brandingForm.subdomain" type="text" class="form-input" />
                    </div>

                    <div class="form-group">
                        <label class="form-label">نوع النشاط التجاري</label>
                        <select v-model="brandingForm.businessType" class="form-select">
                            <option v-for="p in presetsList" :key="p.id" :value="p.businessTypeKey">
                                {{ p.name }}
                            </option>
                        </select>
                    </div>

                    <!-- Modern Store Logo Uploader Section -->
                    <div class="form-group col-span-2 logo-uploader-field">
                        <label class="form-label">شعار وهوية المتجر (Store Logo)</label>

                        <div class="logo-uploader-card">
                            <!-- Preview Card when Logo exists -->
                            <div v-if="brandingForm.logoUrl" class="logo-preview-box">
                                <div class="logo-preview-media">
                                    <img :src="getLogoSrc(brandingForm.logoUrl)" alt="Logo Preview" class="logo-preview-img" />
                                </div>
                                <div class="logo-preview-info">
                                    <div class="logo-preview-meta">
                                        <span class="logo-badge-active">
                                            <CheckCircle2 class="w-3.5 h-3.5" />
                                            <span>تم تعيين الشعار بنجاح</span>
                                        </span>
                                        <span class="logo-path-text" :title="brandingForm.logoUrl">{{ brandingForm.logoUrl }}</span>
                                    </div>
                                    <div class="logo-preview-actions">
                                        <button 
                                            type="button" 
                                            class="btn-logo-action replace" 
                                            @click="logoInputRef?.click()" 
                                            :disabled="uploadingLogo"
                                        >
                                            <UploadCloud class="w-4 h-4" />
                                            <span>{{ uploadingLogo ? 'جاري الرفع...' : 'تغيير الشعار من الجهاز' }}</span>
                                        </button>
                                        <button 
                                            type="button" 
                                            class="btn-logo-action remove" 
                                            @click="handleRemoveLogo"
                                            :disabled="uploadingLogo"
                                        >
                                            <Trash2 class="w-4 h-4" />
                                            <span>إزالة الشعار</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <!-- Dropzone Box when no logo -->
                            <div 
                                v-else
                                class="logo-dropzone" 
                                :class="{ 'is-dragging': isDragging, 'is-loading': uploadingLogo }"
                                @dragover.prevent="isDragging = true"
                                @dragleave.prevent="isDragging = false"
                                @drop.prevent="handleDrop"
                                @click="logoInputRef?.click()"
                            >
                                <div v-if="uploadingLogo" class="logo-upload-loading">
                                    <RefreshCw class="w-8 h-8 text-indigo-400 animate-spin" />
                                    <span class="text-sm font-semibold text-slate-200">جاري رفع ومعالجة الشعار...</span>
                                </div>
                                <div v-else class="logo-dropzone-content">
                                    <div class="logo-icon-bubble">
                                        <UploadCloud class="w-7 h-7 text-indigo-400" />
                                    </div>
                                    <div class="logo-dropzone-text">
                                        <p class="logo-prompt">اسحب وأفلت صورة اللوجو هنا، أو <span class="highlight">تصفح من جهازك</span></p>
                                        <p class="logo-hint">يدعم PNG, JPG, SVG, WebP, GIF (الحد الأقصى 5 ميجابايت)</p>
                                    </div>
                                </div>
                            </div>

                            <!-- Hidden File Input for Device Browsing -->
                            <input 
                                ref="logoInputRef" 
                                type="file" 
                                accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml,image/gif" 
                                class="hidden" 
                                style="display: none;" 
                                @change="handleFileSelect" 
                            />

                            <!-- Optional URL manual input toggle -->
                            <div class="logo-url-toggle-row">
                                <button type="button" class="btn-toggle-url" @click="showUrlInput = !showUrlInput">
                                    <LinkIcon class="w-3.5 h-3.5" />
                                    <span>{{ showUrlInput ? 'إخفاء حقل الرابط المباشر' : 'أو إدخال رابط URL يدوي' }}</span>
                                </button>
                                <div v-if="showUrlInput" class="logo-url-input-wrap">
                                    <input 
                                        v-model="brandingForm.logoUrl" 
                                        type="url" 
                                        class="form-input text-xs" 
                                        placeholder="https://example.com/logo.png" 
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="form-actions">
                    <button type="submit" class="save-btn" :disabled="savingBranding">
                        <Save class="w-4 h-4" />
                        <span v-if="!savingBranding">حفظ تعديلات الهوية</span>
                        <span v-else>جاري الحفظ...</span>
                    </button>
                </div>
            </form>
        </div>

        <!-- TAB: Branches & Warehouses -->
        <div v-if="activeTab === 'branches'" class="tab-card">
            <div class="branches-tab-header">
                <div>
                    <h3 class="tab-section-title mb-1">هيكلة الفروع والمستودعات وسلاسل التوريد</h3>
                    <p class="tab-section-desc">
                        بصفتك مدير المنصة (Super Admin)، يمكنك إنشاء فروع هذا المتجر وتزويد مستودعاته وضبط شلال الصرف المخزني وفق خطة اشتراكه.
                    </p>
                </div>

                <div class="flex items-center gap-2 flex-wrap">
                    <button class="save-btn cursor-pointer" @click="openCreateBranchModal">
                        <Building2 class="w-4 h-4" />
                        <span>+ إضافة فرع لهذا المتجر</span>
                    </button>

                    <button class="action-outline-btn cursor-pointer bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" @click="openCreateWarehouseModal">
                        <Package class="w-4 h-4" />
                        <span>+ إضافة مستودع لهذا المتجر</span>
                    </button>

                    <router-link to="/admin/hierarchy-tree" class="action-outline-btn">
                        <Network class="w-4 h-4 text-indigo-500" />
                        <span>الهيكل الشجري</span>
                    </router-link>
                </div>
            </div>

            <!-- Branch & Warehouse Summary Cards -->
            <div class="branches-stats-row mb-6">
                <div class="branch-summary-pill">
                    <div class="pill-icon indigo"><Building2 class="w-4 h-4" /></div>
                    <div class="pill-data">
                        <span class="pill-val font-mono">{{ tenant.branches?.length || 0 }}</span>
                        <span class="pill-label">فروع معتمدة</span>
                    </div>
                </div>

                <div class="branch-summary-pill">
                    <div class="pill-icon emerald"><Package class="w-4 h-4" /></div>
                    <div class="pill-data">
                        <span class="pill-val font-mono">{{ tenant.warehouses?.length || 0 }}</span>
                        <span class="pill-label">مستودعات ومخازن</span>
                    </div>
                </div>

                <div class="branch-summary-pill">
                    <div class="pill-icon amber"><Star class="w-4 h-4" /></div>
                    <div class="pill-data">
                        <span class="pill-val">{{ tenant.branches?.find(b => b.isDefault)?.name || 'الفرع الرئيسي' }}</span>
                        <span class="pill-label">الفرع الافتراضي</span>
                    </div>
                </div>
            </div>

            <!-- Branches List -->
            <div class="branches-section-title mb-3 flex items-center justify-between">
                <h4 class="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <GitBranch class="w-4 h-4 text-indigo-500" />
                    <span>قائمة الفروع التشغيلية (Branches)</span>
                </h4>
                <button class="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer flex items-center gap-1" @click="openCreateBranchModal">
                    <span>+ فرع جديد</span>
                </button>
            </div>

            <div class="branches-grid mb-8">
                <div
                    v-for="branch in tenant.branches"
                    :key="branch.id"
                    class="branch-item-card"
                    :class="{ 'is-default': branch.isDefault }"
                >
                    <div v-if="branch.isDefault" class="default-branch-ribbon">
                        <Star class="w-3 h-3 fill-current" />
                        <span>الفرع الرئيسي الافتراضي</span>
                    </div>

                    <div class="branch-card-header">
                        <div class="branch-meta-block">
                            <h4 class="branch-name">{{ branch.name }}</h4>
                            <span class="branch-code font-mono">{{ branch.code }}</span>
                        </div>
                        <span class="branch-status-badge" :class="branch.isActive ? 'active' : 'inactive'">
                            <span class="dot-sm"></span>
                            <span>{{ branch.isActive ? 'نشط' : 'معطل' }}</span>
                        </span>
                    </div>

                    <div class="branch-card-details">
                        <div v-if="branch.address" class="detail-row">
                            <MapPin class="w-3.5 h-3.5 text-slate-400" />
                            <span>{{ branch.address }}</span>
                        </div>
                        <div v-if="branch.phone" class="detail-row">
                            <Phone class="w-3.5 h-3.5 text-slate-400" />
                            <span class="font-mono">{{ branch.phone }}</span>
                        </div>
                    </div>

                    <!-- Linked Warehouses -->
                    <div class="linked-warehouses-box">
                        <div class="flex items-center justify-between mb-1.5">
                            <span class="linked-wh-title">شلال أولويات الصرف المخزني:</span>
                            <button
                                class="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                                @click="openLinkWarehouseModal(branch)"
                            >
                                + ربط مخزن
                            </button>
                        </div>

                        <div v-if="branch.warehouses?.length" class="wh-chips-list">
                            <div
                                v-for="wh in branch.warehouses"
                                :key="wh.id"
                                class="wh-chip group/chip"
                            >
                                <span class="priority-num font-mono">{{ wh.priority }}</span>
                                <span class="wh-name">{{ wh.name }}</span>
                                <span v-if="wh.allowDirectSale" class="direct-sale-tag">بيع مباشر</span>
                                <button
                                    class="text-slate-400 hover:text-rose-500 transition-colors p-0.5 cursor-pointer ml-1"
                                    @click.stop="handleUnlinkWarehouse(branch.id, wh.id)"
                                    title="إلغاء ربط المستودع من هذا الفرع"
                                >
                                    <Trash2 class="w-3 h-3" />
                                </button>
                            </div>
                        </div>
                        <span v-else class="text-xs text-slate-400 italic">لا توجد مستودعات مخصصة لهذا الفرع حالياً</span>
                    </div>

                    <div class="branch-card-actions flex items-center justify-between gap-2">
                        <button
                            class="action-outline-btn text-xs py-1.5 px-2.5 cursor-pointer"
                            @click="openEditBranchModal(branch)"
                        >
                            <span>تعديل الفرع</span>
                        </button>

                        <button
                            class="impersonate-branch-btn cursor-pointer"
                            @click="handleImpersonateBranch(branch.id)"
                            :title="'الدخول الفوري بصفة ' + branch.name"
                        >
                            <ExternalLink class="w-3.5 h-3.5" />
                            <span>دخول بصفة الفرع</span>
                        </button>
                    </div>
                </div>

                <div v-if="!tenant.branches?.length" class="empty-branches-card col-span-2">
                    <Building2 class="w-10 h-10 text-slate-400 mb-2 mx-auto" />
                    <p class="text-sm font-semibold text-slate-600 dark:text-slate-300">لم يتم تسجيل فروع مخصصة بعد</p>
                    <p class="text-xs text-slate-400 mt-1">اضغط على زر "+ إضافة فرع لهذا المتجر" لإنشاء فرعه الأول.</p>
                </div>
            </div>

            <!-- Warehouses Section -->
            <div class="branches-section-title mb-3 flex items-center justify-between">
                <h4 class="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                    <Package class="w-4 h-4 text-emerald-500" />
                    <span>سجل المستودعات والمخازن التابعة للمتجر (Warehouses)</span>
                </h4>
                <button class="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer flex items-center gap-1" @click="openCreateWarehouseModal">
                    <span>+ مستودع جديد</span>
                </button>
            </div>

            <div class="warehouses-grid mb-6">
                <div
                    v-for="wh in tenant.warehouses"
                    :key="wh.id"
                    class="warehouse-item-card"
                >
                    <div class="wh-card-top flex items-start justify-between">
                        <div class="flex items-center gap-3">
                            <div class="wh-icon-box">
                                <Package class="w-5 h-5 text-emerald-500" />
                            </div>
                            <div class="wh-meta">
                                <span class="wh-title">{{ wh.name }}</span>
                                <span class="wh-code font-mono text-xs text-slate-400">{{ wh.code }}</span>
                            </div>
                        </div>
                        <button
                            class="text-xs text-slate-400 hover:text-indigo-500 transition-colors p-1"
                            @click="openEditWarehouseModal(wh)"
                            title="تعديل المستودع"
                        >
                            <SlidersHorizontal class="w-3.5 h-3.5" />
                        </button>
                    </div>
                    <div class="wh-tags-row">
                        <span class="tag-pill central" v-if="wh.warehouseType === 'Central' || wh.warehouseType === 'Main'">مستودع مركزي</span>
                        <span class="tag-pill local" v-else-if="wh.warehouseType === 'Local'">مستودع محلي</span>
                        <span class="tag-pill danger" v-else-if="wh.warehouseType === 'Quarantine'">حجر صحي وتوالف</span>
                        <span class="tag-pill default" v-if="wh.isDefault">مستودع افتراضي</span>
                    </div>
                </div>

                <div v-if="!tenant.warehouses?.length" class="empty-branches-card col-span-3">
                    <Package class="w-8 h-8 text-slate-400 mb-1 mx-auto" />
                    <p class="text-xs text-slate-400">لا توجد مستودعات مسجلة. اضغط "+ إضافة مستودع لهذا المتجر" لإنشاء مستودع.</p>
                </div>
            </div>

            <!-- How It Works Callout -->
            <div class="multi-branch-guide-box">
                <div class="guide-icon-wrap">
                    <Sparkles class="w-5 h-5 text-indigo-500" />
                </div>
                <div class="guide-text-wrap">
                    <h5 class="guide-title">💡 سياسة إدارة المنصة للفروع والمستودعات:</h5>
                    <p class="guide-desc">
                        1. أنت كـ <strong>Super Admin</strong> تملك حصرياً صلاحية تزويد وإنشاء وتعديل الفروع والمستودعات لكل متجر بحسب باقة اشتراكه.<br />
                        2. صاحب المتجر ومدير الفروع يتابع الفروع ومبيعاتها ووردياتها اللحظية عبر <strong>"لوحة تحكم الفروع"</strong> دون إمكانية تجاوز حصة الفروع المخصصة له.<br />
                        3. شلال أولويات الصرف (Priority 1, 2, 3) يحدد للمتجر ترتيب سحب البضاعة آلياً في نقاط البيع (POS).
                    </p>
                </div>
            </div>
        </div>

        <!-- TAB 2: Modules Toggle Matrix -->
        <div v-if="activeTab === 'modules'" class="tab-card">
            <div class="modules-header">
                <div>
                    <h3 class="tab-section-title mb-1">التحكم بالموديولات والمزايا التنافسية</h3>
                    <p class="tab-section-desc">
                        قم بتفعيل أو تعطيل أي موديول لهذا المتجر تحديداً. الموديول المعطل يختفي من القائمة الجانبية وتُحظر الـ APIs الخاصة به تلقائياً.
                    </p>
                </div>

                <button class="save-btn" :disabled="savingModules" @click="handleSaveModules">
                    <Save class="w-4 h-4" />
                    <span v-if="!savingModules">حفظ إعدادات الموديولات</span>
                    <span v-else>جاري الحفظ...</span>
                </button>
            </div>

            <div class="modules-matrix-grid">
                <div
                    v-for="mod in availableModules"
                    :key="mod.key"
                    class="module-matrix-card"
                    :class="{ 'is-active': modulesForm.enabledModules.includes(mod.key) }"
                    @click="toggleModule(mod.key)"
                >
                    <div class="matrix-card-top">
                        <div class="matrix-checkbox">
                            <Check v-if="modulesForm.enabledModules.includes(mod.key)" class="w-4 h-4 text-white" />
                        </div>
                        <span class="matrix-badge">{{ mod.category }}</span>
                    </div>

                    <h4 class="matrix-name">{{ mod.name }}</h4>
                    <p class="matrix-desc">{{ mod.desc }}</p>
                </div>
            </div>
        </div>

        <!-- TAB 3: Users List -->
        <div v-if="activeTab === 'users'" class="tab-card">
            <div class="users-header">
                <div>
                    <h3 class="tab-section-title mb-1">مستخدمو المتجر وموظفوه</h3>
                    <p class="tab-section-desc">
                        يمكنك إدارة حسابات الموظفين، إنشاء حسابات إدارية جديدة، أو إعادة تعيين كلمات المرور مباشرة.
                    </p>
                </div>

                <button class="add-user-btn" @click="openAddUserModal">
                    <UserPlus class="w-4 h-4" />
                    <span>إضافة مستخدم جديد</span>
                </button>
            </div>

            <div class="table-wrapper mt-4">
                <table class="users-table">
                    <thead>
                        <tr>
                            <th>اسم المستخدم</th>
                            <th>الدور الوظيفي</th>
                            <th>كلمة المرور الحالية</th>
                            <th>الحالة</th>
                            <th>تاريخ التسجيل</th>
                            <th class="text-center">إجراءات الأمان</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="u in tenant.users" :key="u.id">
                            <td>
                                <div class="flex items-center gap-2">
                                    <div class="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950/60 flex items-center justify-center text-xs font-bold text-indigo-600 dark:text-indigo-400">
                                        {{ u.username?.charAt(0)?.toUpperCase() }}
                                    </div>
                                    <span class="font-bold text-sa-primary">{{ u.username }}</span>
                                </div>
                            </td>
                            <td>
                                <span class="badge-role">{{ u.roleName }}</span>
                            </td>
                            <td>
                                <div class="cred-pass-box">
                                    <span class="font-mono text-sm tracking-wide">
                                        {{ visiblePasswords[u.id] ? (u.plainPasswordHint || '••••••••') : '••••••••' }}
                                    </span>
                                    <button
                                        class="cred-icon-btn"
                                        @click="togglePasswordVisibility(u.id)"
                                        :title="visiblePasswords[u.id] ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'"
                                    >
                                        <EyeOff v-if="visiblePasswords[u.id]" class="w-3.5 h-3.5 text-indigo-500" />
                                        <Eye v-else class="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        class="cred-icon-btn"
                                        @click="copyToClipboard(u.plainPasswordHint || '', 'كلمة المرور')"
                                        title="نسخ كلمة المرور"
                                    >
                                        <Copy class="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </td>
                            <td>
                                <span :class="u.isActive ? 'badge-status active' : 'badge-status suspended'">
                                    {{ u.isActive ? 'نشط' : 'معطل' }}
                                </span>
                            </td>
                            <td>
                                <span class="text-date">{{ formatDate(u.createdAt) }}</span>
                            </td>
                            <td>
                                <div class="flex items-center justify-center gap-2">
                                    <button
                                        class="user-action-btn reset"
                                        @click="openResetModal(u)"
                                        title="إعادة تعيين كلمة المرور لهذا المستخدم"
                                    >
                                        <KeyRound class="w-3.5 h-3.5" />
                                        <span>تغيير كلمة المرور</span>
                                    </button>
                                    <button
                                        class="user-action-btn delete"
                                        @click="openDeleteUserModal(u)"
                                        title="حذف هذا الحساب نهائياً"
                                    >
                                        <Trash2 class="w-3.5 h-3.5" />
                                        <span>حذف</span>
                                    </button>
                                </div>
                            </td>
                        </tr>
                        <tr v-if="!tenant.users?.length">
                            <td colspan="6" class="empty-state">لا يوجد مستخدمون مسجلون في هذا المتجر</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <!-- TAB 4: Store Audit Logs -->
        <div v-if="activeTab === 'audit'" class="tab-card">
            <h3 class="tab-section-title">سجل العمليات والرقابة على هذا المتجر</h3>
            <div class="audit-timeline">
                <div v-for="log in auditLogs" :key="log.id" class="audit-item">
                    <div class="audit-dot"></div>
                    <div class="audit-content">
                        <div class="audit-header">
                            <span class="audit-action-badge">{{ log.actionName || log.action }}</span>
                            <span class="audit-user">بواسطة: {{ log.superAdminUsername }}</span>
                            <span class="audit-time">{{ formatDate(log.timestamp) }}</span>
                        </div>
                        <div v-if="log.details" class="audit-details">
                            <code>{{ log.details }}</code>
                        </div>
                    </div>
                </div>

                <div v-if="!auditLogs.length" class="empty-state">
                    لا توجد سجلات رقابة لهذا المتجر حتى الآن.
                </div>
            </div>
        </div>

        <!-- TAB 5: Danger Zone -->
        <div v-if="activeTab === 'danger'" class="tab-card danger-card">
            <div class="danger-header">
                <ShieldAlert class="w-7 h-7 text-rose-500" />
                <div>
                    <h3 class="danger-title">منطقة العمليات الحساسة وإيقاف الاشتراك</h3>
                    <p class="danger-desc">
                        يمكنك تعليق المتجر مؤقتاً أو إعادة تفعيله. تعليق المتجر هو إجراء آمن وقابل للتراجع في أي وقت دون فقدان البيانات.
                    </p>
                </div>
            </div>

            <div class="danger-body">
                <div class="danger-status-box" :class="tenant.isActive ? 'is-active' : 'is-suspended'">
                    <div>
                        <h4 class="font-bold mb-1">
                            حالة المتجر الحالية: {{ tenant.isActive ? 'نشط ويعمل' : 'موقوف مؤقتاً' }}
                        </h4>
                        <p v-if="!tenant.isActive && tenant.suspendedReason" class="text-sm text-sa-muted">
                            سبب الإيقاف: {{ tenant.suspendedReason }}
                        </p>
                    </div>

                    <button
                        class="toggle-status-btn"
                        :class="tenant.isActive ? 'btn-suspend' : 'btn-activate'"
                        @click="handleStatusToggle"
                    >
                        {{ tenant.isActive ? 'إيقاف اشتراك هذا المتجر الآن' : 'إعادة تفعيل المتجر واستئناف العمل' }}
                    </button>
                </div>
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
                        <h3 class="modal-title">إعادة تعيين كلمة مرور المستخدم</h3>
                        <p class="modal-subtitle">المستخدم: {{ selectedUser?.username }} ({{ selectedUser?.roleName }})</p>
                    </div>
                    <button class="modal-close" @click="showResetModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body">
                    <div class="form-group">
                        <label class="form-label required">كلمة المرور الجديدة</label>
                        <input
                            v-model="newPasswordInput"
                            type="password"
                            class="form-input"
                            placeholder="أدخل 6 أحرف على الأقل..."
                            autocomplete="new-password"
                        />
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="showResetModal = false">إلغاء</button>
                    <button
                        class="modal-btn confirm primary"
                        :disabled="resetSubmitting"
                        @click="handleResetPassword"
                    >
                        {{ resetSubmitting ? 'جاري الحفظ...' : 'تحديث كلمة المرور' }}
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
                        <p class="modal-subtitle">سيتم إنشاء الحساب وربطه فوراً بمتجر: {{ tenant.name }}</p>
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
                            placeholder="مثال: cashier_1"
                            autocomplete="username"
                        />
                    </div>

                    <div class="form-group mb-3">
                        <label class="form-label required">كلمة المرور</label>
                        <input
                            v-model="newUserForm.password"
                            type="password"
                            class="form-input"
                            placeholder="••••••••"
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
        <div v-if="showDeleteUserModal" class="modal-backdrop" @click.self="showDeleteUserModal = false">
            <div class="modal-card modal-delete-card">
                <div class="modal-header">
                    <div class="modal-icon bg-rose">
                        <Trash2 class="w-5 h-5 text-rose-600 dark:text-rose-400" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title text-rose-600 dark:text-rose-400">تأكيد حذف المستخدم</h3>
                        <p class="modal-subtitle">المتجر: {{ tenant.name }} ({{ tenant.code }})</p>
                    </div>
                    <button class="modal-close" @click="showDeleteUserModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body">
                    <div class="delete-warning-box">
                        <p class="delete-warning-text">
                            هل أنت متأكد من رغبتك في حذف حساب المستخدم <span class="highlight-user">"{{ userToDelete?.username }}"</span>؟
                        </p>
                        <p class="delete-warning-sub">
                            سيتم إزالة حساب المستخدم نهائياً. في حال وجود فواتير أو ورديات مسجلة باسمه، سيوجهك النظام لتعطيل الحساب بدلاً من الحذف لضمان السلامة المحاسبية.
                        </p>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="showDeleteUserModal = false" :disabled="deleteUserSubmitting">إلغاء</button>
                    <button
                        class="modal-btn confirm danger"
                        :disabled="deleteUserSubmitting"
                        @click="handleDeleteUser"
                    >
                        {{ deleteUserSubmitting ? 'جاري الحذف...' : 'نعم، حذف المستخدم' }}
                    </button>
                </div>
            </div>
        </div>

        <!-- SuperAdmin Branch Modal -->
        <div v-if="superBranchModalVisible" class="modal-backdrop" @click.self="superBranchModalVisible = false">
            <div class="modal-card">
                <div class="modal-header">
                    <div class="modal-icon bg-indigo">
                        <Building2 class="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title">{{ editingSuperBranch ? 'تعديل بيانات الفرع' : 'إضافة فرع جديد للمتجر' }}</h3>
                        <p class="modal-subtitle">المتجر: {{ tenant.name }} ({{ tenant.code }})</p>
                    </div>
                    <button class="modal-close" @click="superBranchModalVisible = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body space-y-4">
                    <div class="form-group">
                        <label class="form-label">اسم الفرع <span class="text-rose-500">*</span></label>
                        <input
                            v-model="superBranchForm.name"
                            type="text"
                            class="form-input"
                            placeholder="مثال: فرع المعادي، فرع المهندسين..."
                        />
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div class="form-group">
                            <label class="form-label">كود الفرع</label>
                            <input
                                v-model="superBranchForm.code"
                                type="text"
                                class="form-input font-mono"
                                placeholder="BR-01"
                            />
                        </div>
                        <div class="form-group">
                            <label class="form-label">رقم الهاتف</label>
                            <input
                                v-model="superBranchForm.phone"
                                type="text"
                                class="form-input font-mono"
                                placeholder="010XXXXXXXX"
                            />
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label">العنوان الجغرافي</label>
                        <input
                            v-model="superBranchForm.address"
                            type="text"
                            class="form-input"
                            placeholder="المدينة، الشارع، رقم المبنى"
                        />
                    </div>

                    <div class="flex items-center gap-2 pt-2">
                        <input
                            id="superBranchDefault"
                            v-model="superBranchForm.isDefault"
                            type="checkbox"
                            class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <label for="superBranchDefault" class="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                            تعيين كفرع رئيسي افتراضي للمتجر (Default HQ)
                        </label>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="superBranchModalVisible = false" :disabled="savingBranch">إلغاء</button>
                    <button
                        class="modal-btn confirm primary"
                        :disabled="savingBranch"
                        @click="handleSaveBranch"
                    >
                        {{ savingBranch ? 'جاري الحفظ...' : (editingSuperBranch ? 'حفظ التعديلات' : 'إنشاء الفرع') }}
                    </button>
                </div>
            </div>
        </div>

        <!-- SuperAdmin Warehouse Modal -->
        <div v-if="superWarehouseModalVisible" class="modal-backdrop" @click.self="superWarehouseModalVisible = false">
            <div class="modal-card">
                <div class="modal-header">
                    <div class="modal-icon bg-emerald">
                        <Package class="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title">{{ editingSuperWarehouse ? 'تعديل بيانات المستودع' : 'إضافة مستودع جديد للمتجر' }}</h3>
                        <p class="modal-subtitle">المتجر: {{ tenant.name }} ({{ tenant.code }})</p>
                    </div>
                    <button class="modal-close" @click="superWarehouseModalVisible = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body space-y-4">
                    <div class="form-group">
                        <label class="form-label">اسم المستودع <span class="text-rose-500">*</span></label>
                        <input
                            v-model="superWarehouseForm.name"
                            type="text"
                            class="form-input"
                            placeholder="مثال: المستودع المركزي الرئيسي، مخزن أرفف الصيدلية..."
                        />
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div class="form-group">
                            <label class="form-label">كود المستودع</label>
                            <input
                                v-model="superWarehouseForm.code"
                                type="text"
                                class="form-input font-mono"
                                placeholder="WH-01"
                            />
                        </div>
                        <div class="form-group">
                            <label class="form-label">نوع المستودع</label>
                            <select v-model="superWarehouseForm.warehouseType" class="form-input">
                                <option value="Main">📦 مستودع مركزي رئيسي</option>
                                <option value="Local">🏬 مستودع محلي للفرع</option>
                                <option value="Quarantine">🛡️ مستودع حجر أدوية وتوالف</option>
                            </select>
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label">العنوان أو الوصف</label>
                        <input
                            v-model="superWarehouseForm.address"
                            type="text"
                            class="form-input"
                            placeholder="مكان المستودع"
                        />
                    </div>

                    <div class="flex items-center gap-2 pt-2">
                        <input
                            id="superWarehouseDefault"
                            v-model="superWarehouseForm.isDefault"
                            type="checkbox"
                            class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <label for="superWarehouseDefault" class="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                            تعيين كمستودع رئيسي افتراضي للمتجر
                        </label>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="superWarehouseModalVisible = false" :disabled="savingWarehouse">إلغاء</button>
                    <button
                        class="modal-btn confirm primary"
                        :disabled="savingWarehouse"
                        @click="handleSaveWarehouse"
                    >
                        {{ savingWarehouse ? 'جاري الحفظ...' : (editingSuperWarehouse ? 'حفظ التعديلات' : 'إنشاء المستودع') }}
                    </button>
                </div>
            </div>
        </div>

        <!-- SuperAdmin Link Warehouse to Branch Modal -->
        <div v-if="superLinkModalVisible" class="modal-backdrop" @click.self="superLinkModalVisible = false">
            <div class="modal-card">
                <div class="modal-header">
                    <div class="modal-icon bg-indigo">
                        <LinkIcon class="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title">ربط مستودع بالفرع: {{ targetBranchForLink?.name }}</h3>
                        <p class="modal-subtitle">تحديد أولوية الصرف المخزني التلقائي (FEFO Waterfall)</p>
                    </div>
                    <button class="modal-close" @click="superLinkModalVisible = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body space-y-4">
                    <div class="form-group">
                        <label class="form-label">اختر المستودع <span class="text-rose-500">*</span></label>
                        <select v-model="superLinkForm.warehouseId" class="form-input">
                            <option v-for="wh in tenant.warehouses" :key="wh.id" :value="wh.id">
                                {{ wh.name }} ({{ wh.code }}) - {{ wh.warehouseType }}
                            </option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label class="form-label">رتبة أولوية الصرف (Priority)</label>
                        <input
                            v-model.number="superLinkForm.priority"
                            type="number"
                            min="1"
                            max="20"
                            class="form-input font-mono"
                        />
                        <span class="text-[11px] text-slate-400 mt-1 block">الأولوية 1 يتم السحب منها أولاً، تليها 2 ثم 3 عند نفاد الرصيد.</span>
                    </div>

                    <div class="flex items-center gap-2 pt-1">
                        <input
                            id="superLinkDirect"
                            v-model="superLinkForm.allowDirectSale"
                            type="checkbox"
                            class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <label for="superLinkDirect" class="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                            السماح بالصرف المباشر لنقاط البيع (Direct POS Sale)
                        </label>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="superLinkModalVisible = false" :disabled="savingLink">إلغاء</button>
                    <button
                        class="modal-btn confirm primary"
                        :disabled="savingLink"
                        @click="handleSaveLink"
                    >
                        {{ savingLink ? 'جاري الحفظ...' : 'تأكيد ربط المستودع' }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.tenant-detail-page {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

/* Top Nav Bar */
.top-nav-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.back-link {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    color: var(--sa-text-muted);
    text-decoration: none;
    font-size: 0.88rem;
    font-weight: 500;
    transition: color 0.15s;
}

.back-link:hover {
    color: var(--sa-text-primary);
}

.impersonate-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--sa-accent-light);
    border: 1px solid rgba(99, 102, 241, 0.35);
    color: var(--sa-accent-text);
    padding: 0.6rem 1.1rem;
    border-radius: 10px;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.2s;
}

.impersonate-btn:hover {
    background: rgba(99, 102, 241, 0.25);
}

/* Store Hero Card */
.store-hero-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 20px;
    padding: 2rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2rem;
    box-shadow: var(--sa-shadow-md);
}

.store-hero-main {
    display: flex;
    align-items: center;
    gap: 1.5rem;
}

.store-hero-avatar {
    width: 72px;
    height: 72px;
    background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%);
    background-size: cover;
    background-position: center;
    border-radius: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 800;
    font-size: 1.75rem;
    color: #fff;
    border: 2px solid rgba(255, 255, 255, 0.2);
    box-shadow: 0 8px 24px rgba(79, 70, 229, 0.25);
}

.store-title-row {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    margin-bottom: 0.5rem;
}

.store-hero-title {
    font-size: 1.55rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0;
}

.store-badges-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
}

.store-badge {
    padding: 0.2rem 0.6rem;
    border-radius: 6px;
    font-size: 0.76rem;
    font-weight: 600;
}

.store-badge.code {
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
}

.store-badge.type {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
}

.store-badge.subdomain {
    background: rgba(59, 130, 246, 0.12);
    color: #2563eb;
}

.store-date {
    font-size: 0.78rem;
    color: var(--sa-text-muted);
    margin-right: 0.5rem;
}

/* Mini Stats Grid */
.mini-stats-grid {
    display: flex;
    align-items: center;
    gap: 1.5rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 0.85rem 1.5rem;
}

.mini-stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.2rem;
}

.mini-stat-val {
    font-size: 1.25rem;
    font-weight: 800;
    color: var(--sa-text-primary);
}

.mini-stat-label {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
}

/* Tabs */
.tabs-bar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    border-bottom: 1px solid var(--sa-border);
    padding-bottom: 0.5rem;
}

.tab-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: transparent;
    border: none;
    color: var(--sa-text-secondary);
    padding: 0.65rem 1.2rem;
    border-radius: 10px;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.tab-btn:hover {
    color: var(--sa-text-primary);
    background: var(--sa-surface-hover);
}

.tab-btn.is-active {
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
}

.tab-btn.danger {
    margin-right: auto;
    color: #dc2626;
}

.tab-btn.danger.is-active {
    background: rgba(239, 68, 68, 0.12);
    color: #dc2626;
}

/* Tab Card */
.tab-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 18px;
    padding: 1.75rem;
    box-shadow: var(--sa-shadow-md);
}

.tab-section-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.5rem;
}

.tab-section-desc {
    font-size: 0.85rem;
    color: var(--sa-text-muted);
    margin: 0;
}

/* Forms */
.form-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1.25rem;
    margin-top: 1.25rem;
}

.col-span-2 {
    grid-column: span 2;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
}

.form-label {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--sa-text-secondary);
}

.form-label.required::after {
    content: " *";
    color: #f87171;
}

.form-input, .form-select {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 10px;
    padding: 0.7rem 1rem;
    color: var(--sa-text-primary);
    font-size: 0.9rem;
    outline: none;
    box-sizing: border-box;
}

.form-input:focus, .form-select:focus {
    border-color: #6366f1;
}

.form-actions {
    margin-top: 1.5rem;
    display: flex;
    justify-content: flex-end;
}

.save-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    color: #fff;
    padding: 0.65rem 1.5rem;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    border: none;
    box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
}

/* Modules Matrix */
.modules-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1.5rem;
}

.modules-matrix-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 1rem;
}

.module-matrix-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1.25rem;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: var(--sa-shadow-sm);
}

.module-matrix-card:hover {
    border-color: rgba(99, 102, 241, 0.5);
    transform: translateY(-2px);
    box-shadow: var(--sa-shadow-md);
}

.module-matrix-card.is-active {
    background: var(--sa-accent-light);
    border-color: #6366f1;
    box-shadow: 0 0 16px rgba(99, 102, 241, 0.2);
}

.matrix-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.75rem;
}

.matrix-checkbox {
    width: 22px;
    height: 22px;
    border-radius: 6px;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    display: flex;
    align-items: center;
    justify-content: center;
}

.module-matrix-card.is-active .matrix-checkbox {
    background: #6366f1;
    border-color: #818cf8;
}

.matrix-badge {
    font-size: 0.7rem;
    color: var(--sa-text-muted);
    text-transform: uppercase;
}

.matrix-name {
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.35rem;
}

.matrix-desc {
    font-size: 0.78rem;
    color: var(--sa-text-muted);
    line-height: 1.4;
    margin: 0;
}

/* Danger Zone */
.danger-card {
    border-color: rgba(239, 68, 68, 0.25);
}

.danger-header {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 1.5rem;
}

.danger-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: #dc2626;
    margin: 0 0 0.35rem;
}

.danger-desc {
    font-size: 0.85rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.danger-status-box {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 12px;
    padding: 1.5rem;
}

.toggle-status-btn {
    padding: 0.75rem 1.5rem;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 700;
    cursor: pointer;
    border: none;
    transition: all 0.2s;
}

.toggle-status-btn.btn-suspend {
    background: #ef4444;
    color: #fff;
}

.toggle-status-btn.btn-activate {
    background: #10b981;
    color: #fff;
}

/* Audit Timeline */
.audit-timeline {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    margin-top: 1rem;
}

.audit-item {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    padding: 0.85rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 10px;
}

.audit-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #6366f1;
    margin-top: 6px;
}

.audit-content {
    flex: 1;
}

.audit-header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    font-size: 0.85rem;
}

.audit-action-badge {
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    font-weight: 600;
    font-size: 0.75rem;
}

.audit-user {
    color: var(--sa-text-primary);
    font-weight: 500;
}

.audit-time {
    color: var(--sa-text-muted);
    margin-right: auto;
    font-size: 0.75rem;
}

.audit-details {
    margin-top: 0.5rem;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    padding: 0.4rem 0.6rem;
    border-radius: 6px;
    font-size: 0.75rem;
    color: var(--sa-text-secondary);
    overflow-x: auto;
}

.badge-status {
    padding: 0.25rem 0.65rem;
    border-radius: 6px;
    font-size: 0.76rem;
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

.empty-state {
    text-align: center;
    padding: 2rem;
    color: var(--sa-text-muted);
    font-size: 0.85rem;
}

/* Users Tab Styles */
.users-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
    margin-bottom: 1.25rem;
}

.add-user-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--sa-accent-light);
    border: 1px solid rgba(99, 102, 241, 0.35);
    color: var(--sa-accent-text);
    padding: 0.5rem 1rem;
    border-radius: 8px;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.add-user-btn:hover {
    background: rgba(99, 102, 241, 0.25);
}

.users-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
}

.users-table th {
    text-align: right;
    padding: 0.75rem 1rem;
    color: var(--sa-text-muted);
    font-weight: 600;
    background: var(--sa-surface-hover);
    border-bottom: 1px solid var(--sa-border);
}

.users-table td {
    padding: 0.85rem 1rem;
    border-bottom: 1px solid var(--sa-border-subtle);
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

.cred-pass-box {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    padding: 0.25rem 0.65rem;
    border-radius: 8px;
    color: var(--sa-text-primary);
}

.cred-icon-btn {
    background: transparent;
    border: none;
    padding: 0.15rem;
    border-radius: 4px;
    color: var(--sa-text-muted);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.15s;
}

.cred-icon-btn:hover {
    color: var(--sa-text-primary);
    background: var(--sa-border);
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

.modal-delete-card {
    border-color: rgba(239, 68, 68, 0.3);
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

/* ─── Logo Uploader Styles ─── */
.logo-uploader-field {
    margin-top: 0.5rem;
}

.logo-uploader-card {
    background: rgba(15, 23, 42, 0.4);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.logo-dropzone {
    border: 2px dashed rgba(99, 102, 241, 0.35);
    background: rgba(99, 102, 241, 0.03);
    border-radius: 12px;
    padding: 2rem 1.5rem;
    text-align: center;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    display: flex;
    align-items: center;
    justify-content: center;
}

.logo-dropzone:hover,
.logo-dropzone.is-dragging {
    border-color: #6366f1;
    background: rgba(99, 102, 241, 0.08);
    transform: translateY(-1px);
}

.logo-dropzone.is-loading {
    cursor: wait;
    opacity: 0.8;
}

.logo-dropzone-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
}

.logo-icon-bubble {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: rgba(99, 102, 241, 0.12);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.25s ease;
}

.logo-dropzone:hover .logo-icon-bubble {
    transform: scale(1.08);
}

.logo-prompt {
    font-size: 0.92rem;
    font-weight: 600;
    color: var(--sa-text-primary);
    margin: 0 0 0.25rem 0;
}

.logo-prompt .highlight {
    color: #818cf8;
    text-decoration: underline;
    text-underline-offset: 3px;
}

.logo-hint {
    font-size: 0.75rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.logo-upload-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    padding: 1rem;
}

/* Preview Box */
.logo-preview-box {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    background: rgba(30, 41, 59, 0.4);
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 12px;
    padding: 1rem;
}

.logo-preview-media {
    width: 80px;
    height: 80px;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.8);
    border: 1px solid rgba(255, 255, 255, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
    padding: 6px;
}

.logo-preview-img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
}

.logo-preview-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    min-width: 0;
}

.logo-preview-meta {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.logo-badge-active {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.78rem;
    font-weight: 700;
    color: #34d399;
}

.logo-path-text {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    direction: ltr;
    text-align: right;
}

.logo-preview-actions {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
}

.btn-logo-action {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.85rem;
    border-radius: 8px;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: all 0.2s ease;
}

.btn-logo-action.replace {
    background: rgba(99, 102, 241, 0.15);
    color: #a5b4fc;
    border-color: rgba(99, 102, 241, 0.3);
}

.btn-logo-action.replace:hover {
    background: rgba(99, 102, 241, 0.25);
    color: #fff;
}

.btn-logo-action.remove {
    background: rgba(239, 68, 68, 0.1);
    color: #f87171;
    border-color: rgba(239, 68, 68, 0.25);
}

.btn-logo-action.remove:hover {
    background: rgba(239, 68, 68, 0.2);
    color: #ef4444;
}

/* URL Toggle */
.logo-url-toggle-row {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding-top: 0.5rem;
    border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.btn-toggle-url {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: transparent;
    border: none;
    color: var(--sa-text-muted);
    font-size: 0.76rem;
    cursor: pointer;
    padding: 0;
    transition: color 0.2s;
}

.btn-toggle-url:hover {
    color: #818cf8;
}

.logo-url-input-wrap {
    margin-top: 0.25rem;
}

@media (max-width: 768px) {
    .tenant-detail-page {
        gap: 1rem;
    }

    .top-nav-bar {
        flex-direction: column;
        align-items: stretch;
        gap: 0.75rem;
    }

    .impersonate-btn {
        width: 100%;
        justify-content: center;
    }

    .store-hero-card {
        padding: 1.25rem;
        flex-direction: column;
        gap: 1.25rem;
    }

    .store-hero-main {
        flex-direction: column;
        align-items: center;
        text-align: center;
    }

    .store-badges-row {
        justify-content: center;
        flex-wrap: wrap;
    }

    .mini-stats-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 0.6rem;
    }

    .tabs-bar {
        overflow-x: auto;
        flex-wrap: nowrap;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        padding-bottom: 0.75rem;
    }

    .tabs-bar::-webkit-scrollbar {
        display: none;
    }

    .tab-btn {
        flex-shrink: 0;
        padding: 0.5rem 0.85rem;
        font-size: 0.82rem;
    }

    .tab-card {
        padding: 1.25rem;
    }

    .form-grid {
        grid-template-columns: 1fr;
    }

    .col-span-2 {
        grid-column: span 1;
    }

    .modules-header {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
    }

    .modules-matrix-grid {
        grid-template-columns: 1fr;
    }

    .table-wrapper {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }

    .danger-status-box {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
    }

    .toggle-status-btn {
        width: 100%;
    }
}

/* ── Branches & Warehouses Tab Styles ── */
.branches-tab-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-bottom: 1.5rem;
    border-bottom: 1px solid var(--sa-border-subtle);
    margin-bottom: 1.5rem;
    gap: 1.5rem;
    flex-wrap: wrap;
}

.action-outline-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.65rem 1.15rem;
    border-radius: 10px;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    font-size: 0.85rem;
    font-weight: 700;
    text-decoration: none;
    transition: all 0.15s ease;
}

.action-outline-btn:hover {
    background: var(--sa-border);
    color: var(--sa-text-primary);
}

.branches-stats-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
}

.branch-summary-pill {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding: 1rem 1.25rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border-subtle);
    border-radius: 14px;
}

.pill-icon {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.pill-icon.indigo { background: rgba(99, 102, 241, 0.12); color: #6366f1; }
.pill-icon.emerald { background: rgba(16, 185, 129, 0.12); color: #10b981; }
.pill-icon.amber { background: rgba(245, 158, 11, 0.12); color: #f59e0b; }

.pill-data {
    display: flex;
    flex-direction: column;
}

.pill-val {
    font-size: 1.15rem;
    font-weight: 800;
    color: var(--sa-text-primary);
}

.pill-label {
    font-size: 0.74rem;
    color: var(--sa-text-muted);
}

.branches-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 1.25rem;
}

.branch-item-card {
    position: relative;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    padding: 1.4rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    transition: all 0.2s ease;
}

.branch-item-card.is-default {
    border-color: rgba(245, 158, 11, 0.4);
    background: rgba(245, 158, 11, 0.03);
}

.default-branch-ribbon {
    position: absolute;
    top: 0;
    left: 0;
    background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
    color: #ffffff;
    font-size: 0.7rem;
    font-weight: 700;
    padding: 0.2rem 0.6rem;
    border-radius: 0 0 10px 0;
    display: flex;
    align-items: center;
    gap: 0.3rem;
}

.branch-card-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
    padding-top: 0.25rem;
}

.branch-meta-block {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
}

.branch-name {
    font-size: 1rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0;
}

.branch-code {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
}

.branch-status-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.2rem 0.55rem;
    border-radius: 9999px;
    font-size: 0.72rem;
    font-weight: 700;
}

.branch-status-badge.active {
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
}

.branch-status-badge.inactive {
    background: rgba(239, 68, 68, 0.12);
    color: #dc2626;
}

.dot-sm {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: currentColor;
}

.branch-card-details {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    font-size: 0.78rem;
    color: var(--sa-text-secondary);
}

.detail-row {
    display: flex;
    align-items: center;
    gap: 0.45rem;
}

.linked-warehouses-box {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border-subtle);
    border-radius: 10px;
    padding: 0.75rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.linked-wh-title {
    font-size: 0.72rem;
    font-weight: 700;
    color: var(--sa-text-muted);
}

.wh-chips-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
}

.wh-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    padding: 0.2rem 0.45rem;
    border-radius: 6px;
    font-size: 0.72rem;
}

.priority-num {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: rgba(99, 102, 241, 0.15);
    color: #6366f1;
    font-weight: 800;
    font-size: 0.65rem;
    display: flex;
    align-items: center;
    justify-content: center;
}

.direct-sale-tag {
    font-size: 0.62rem;
    color: #059669;
    font-weight: 700;
}

.branch-card-actions {
    margin-top: auto;
    padding-top: 0.5rem;
}

.impersonate-branch-btn {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.45rem;
    padding: 0.55rem;
    border-radius: 8px;
    background: var(--sa-accent-light);
    border: 1px solid rgba(99, 102, 241, 0.3);
    color: var(--sa-accent-text);
    font-size: 0.8rem;
    font-weight: 700;
    transition: all 0.15s ease;
}

.impersonate-branch-btn:hover {
    background: rgba(99, 102, 241, 0.25);
    transform: translateY(-1px);
}

/* ── Warehouses Grid ── */
.warehouses-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 1rem;
}

.warehouse-item-card {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 12px;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.wh-card-top {
    display: flex;
    align-items: center;
    gap: 0.65rem;
}

.wh-icon-box {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    background: rgba(16, 185, 129, 0.12);
    display: flex;
    align-items: center;
    justify-content: center;
}

.wh-meta {
    display: flex;
    flex-direction: column;
}

.wh-title {
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--sa-text-primary);
}

.wh-tags-row {
    display: flex;
    gap: 0.35rem;
    flex-wrap: wrap;
}

.tag-pill {
    font-size: 0.68rem;
    padding: 0.15rem 0.45rem;
    border-radius: 4px;
    font-weight: 600;
}

.tag-pill.central { background: rgba(99, 102, 241, 0.12); color: #6366f1; }
.tag-pill.local { background: var(--sa-surface); border: 1px solid var(--sa-border); color: var(--sa-text-muted); }
.tag-pill.direct { background: rgba(16, 185, 129, 0.12); color: #059669; }

/* ── Multi-Branch Guide Box ── */
.multi-branch-guide-box {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    background: linear-gradient(135deg, rgba(99, 102, 241, 0.06) 0%, rgba(59, 130, 246, 0.04) 100%);
    border: 1px solid rgba(99, 102, 241, 0.2);
    border-radius: 14px;
    padding: 1.25rem 1.5rem;
}

.guide-icon-wrap {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: rgba(99, 102, 241, 0.15);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.guide-text-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
}

.guide-title {
    font-size: 0.92rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0;
}

.guide-desc {
    font-size: 0.8rem;
    color: var(--sa-text-secondary);
    line-height: 1.6;
    margin: 0;
}

.empty-branches-card {
    text-align: center;
    padding: 2rem;
    background: var(--sa-surface-hover);
    border: 1px dashed var(--sa-border);
    border-radius: 14px;
}
</style>
