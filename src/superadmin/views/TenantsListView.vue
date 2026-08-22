<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useRouter } from "vue-router";
import { superAdminApi } from "../services/superAdminApi";
import { useSuperAdminAuthStore } from "../stores/superAdminAuthStore";
import { useToastStore } from "@/stores/base/toastStore";
import { exportToExcel as generateExcelFile } from "@/utilities/fileProcessor";
import { getProductImageUrl } from "@/utilities/functions";

const getLogoSrc = (path) => {
    if (!path) return "";
    return getProductImageUrl(path);
};
import {
    Store,
    PlusCircle,
    Search,
    Filter,
    ShieldAlert,
    CheckCircle2,
    SlidersHorizontal,
    ExternalLink,
    MoreVertical,
    Eye,
    Power,
    Users,
    Package,
    Receipt,
    Calendar,
    ChevronRight,
    ChevronLeft,
    AlertCircle,
    X,
    Building2,
    HeartPulse,
    ShoppingBag,
    Scissors,
    Utensils,
    Layers,
    LayoutGrid,
    Table as TableIcon,
    Plus,
    Sparkles,
    ChevronDown,
    ChevronUp,
    Download
} from "lucide-vue-next";

const router = useRouter();
const authStore = useSuperAdminAuthStore();
const toastStore = useToastStore();

const loading = ref(false);
const tenants = ref([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(50); // Larger page size so categorized grouping has all stores
const totalPages = ref(1);

// View Mode: 'grouped' (Categorized Sections) | 'table' (Unified Table)
const viewMode = ref("grouped");

// Active Category Tab: 'all' | 'pharmacy' | 'supermarket' | 'salon' | 'restaurant' | 'custom'
const selectedCategory = ref("all");
const search = ref("");
const selectedStatus = ref("all");
const presetsList = ref([]);

// Collapsed state for grouped sections
const collapsedCategories = ref({});

// Suspend/Reactivate Modal
const showStatusModal = ref(false);
const targetTenant = ref(null);
const suspendReason = ref("");
const statusSubmitting = ref(false);

// Category definitions with icons and colors
const categoryMeta = {
    all: { name: "جميع الأنشطة", icon: Store, color: "#6366f1", bg: "rgba(99, 102, 241, 0.12)" },
    pharmacy: { name: "الصيدليات والمراكز الطبية", icon: HeartPulse, color: "#10b981", bg: "rgba(16, 185, 129, 0.12)" },
    supermarket: { name: "السوبر ماركت والبقالة", icon: ShoppingBag, color: "#3b82f6", bg: "rgba(59, 130, 246, 0.12)" },
    salon: { name: "الصالونات ومراكز التجميل", icon: Scissors, color: "#ec4899", bg: "rgba(236, 72, 153, 0.12)" },
    restaurant: { name: "المطاعم والكافيهات", icon: Utensils, color: "#f59e0b", bg: "rgba(245, 158, 11, 0.12)" },
    retail: { name: "متاجر التجزئة العامة", icon: Building2, color: "#8b5cf6", bg: "rgba(139, 92, 246, 0.12)" },
    custom: { name: "أنشطة مخصصة", icon: SlidersHorizontal, color: "#64748b", bg: "rgba(100, 116, 139, 0.12)" }
};

const getCategoryMeta = (typeKey) => {
    if (!typeKey) return categoryMeta.custom;
    const key = typeKey.toLowerCase();
    return categoryMeta[key] || {
        name: typeKey,
        icon: Store,
        color: "#6366f1",
        bg: "rgba(99, 102, 241, 0.12)"
    };
};

const loadPresets = async () => {
    try {
        const res = await superAdminApi.getPresets();
        presetsList.value = res.data;
    } catch (e) {
        console.error(e);
    }
};

const loadTenants = async () => {
    loading.value = true;
    try {
        const res = await superAdminApi.getTenants({
            search: search.value || undefined,
            businessType: (selectedCategory.value !== "all" && viewMode.value === "table") ? selectedCategory.value : undefined,
            status: selectedStatus.value !== "all" ? selectedStatus.value : undefined,
            page: page.value,
            pageSize: pageSize.value
        });
        tenants.value = res.data.items || [];
        totalCount.value = res.data.totalCount || 0;
        totalPages.value = res.data.totalPages || 1;
    } catch (e) {
        toastStore.addErrorToast("فشل تحميل قائمة المتاجر");
    } finally {
        loading.value = false;
    }
};

// Compute categories stats from the loaded tenants
const categoryStats = computed(() => {
    const counts = {
        all: tenants.value.length,
        pharmacy: 0,
        supermarket: 0,
        salon: 0,
        restaurant: 0,
        retail: 0,
        custom: 0
    };

    tenants.value.forEach((t) => {
        const key = (t.businessType || "custom").toLowerCase();
        if (counts[key] !== undefined) {
            counts[key]++;
        } else {
            counts.custom++;
        }
    });

    return counts;
});

// Group tenants by Category
const groupedTenants = computed(() => {
    const groups = {};

    // First initialize known categories so they appear in nice order
    const knownKeys = ["pharmacy", "supermarket", "restaurant", "salon", "retail", "custom"];
    knownKeys.forEach((key) => {
        groups[key] = {
            key,
            meta: getCategoryMeta(key),
            items: []
        };
    });

    tenants.value.forEach((t) => {
        const key = (t.businessType || "custom").toLowerCase();
        if (!groups[key]) {
            groups[key] = {
                key,
                meta: getCategoryMeta(key),
                items: []
            };
        }
        groups[key].items.push(t);
    });

    // Filter by selected category tab if not 'all'
    let result = Object.values(groups);
    if (selectedCategory.value !== "all") {
        result = result.filter((g) => g.key === selectedCategory.value);
    } else {
        // Keep non-empty groups or known preset groups
        result = result.filter((g) => g.items.length > 0 || knownKeys.includes(g.key));
    }

    return result;
});

// Filtered tenants for table view
const filteredTableTenants = computed(() => {
    if (selectedCategory.value === "all") return tenants.value;
    return tenants.value.filter((t) => (t.businessType || "").toLowerCase() === selectedCategory.value);
});

// Debounce search
let searchTimer = null;
watch(search, () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
        page.value = 1;
        loadTenants();
    }, 300);
});

watch([selectedStatus], () => {
    page.value = 1;
    loadTenants();
});

const toggleCategoryCollapse = (catKey) => {
    collapsedCategories.value[catKey] = !collapsedCategories.value[catKey];
};

const openStatusModal = (tenant) => {
    targetTenant.value = tenant;
    suspendReason.value = tenant.suspendedReason || "";
    showStatusModal.value = true;
};

const handleStatusToggle = async () => {
    if (!targetTenant.value) return;
    statusSubmitting.value = true;

    const newActiveState = !targetTenant.value.isActive;

    try {
        await superAdminApi.toggleTenantStatus(targetTenant.value.id, {
            isActive: newActiveState,
            reason: !newActiveState ? suspendReason.value : undefined
        });

        toastStore.addSuccessToast(
            newActiveState ? "تمت إعادة تفعيل المتجر بنجاح" : "تم إيقاف اشتراك المتجر بنجاح",
            "حالة المتجر"
        );

        showStatusModal.value = false;
        loadTenants();
    } catch (e) {
        toastStore.addErrorToast("فشل تحديث حالة المتجر");
    } finally {
        statusSubmitting.value = false;
    }
};

const handleImpersonate = async (tenant) => {
    if (!tenant.isActive) {
        toastStore.addWarningToast("لا يمكن الدخول لمتجر موقوف");
        return;
    }

    try {
        await authStore.impersonateTenant(tenant.id, router);
    } catch (e) {
        toastStore.addErrorToast("فشل بدء جلسة المحاكاة");
    }
};

const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return d.toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" });
};

const exportToExcel = () => {
    if (!tenants.value.length) {
        toastStore.addWarningToast("لا توجد بيانات متاجر للتصدير");
        return;
    }

    const dataToExport = tenants.value.map((t, idx) => ({
        "#": idx + 1,
        "اسم المتجر": t.name,
        "الاسم التجاري": t.businessName || t.name,
        "الرمز": t.code,
        "النطاق الفرعي": t.subdomain ? `${t.subdomain}.app` : "-",
        "النشاط التجاري": getCategoryMeta(t.businessType).name,
        "المستخدمين": t.usersCount || 0,
        "المنتجات": t.productsCount || 0,
        "الفواتير": t.ordersCount || 0,
        "تاريخ الإنشاء": formatDate(t.createdAt),
        "الحالة": t.isActive ? "نشط" : "موقوف"
    }));

    const dateStr = new Date().toISOString().slice(0, 10);
    generateExcelFile(dataToExport, `tenants_report_${dateStr}.xlsx`, "المتاجر");
    toastStore.addSuccessToast("تم تصدير ملف المتاجر بنجاح");
};

onMounted(() => {
    loadPresets();
    loadTenants();
});
</script>

<template>
    <div class="tenants-view">
        <!-- Header -->
        <div class="view-header">
            <div>
                <h1 class="view-title">{{ $t('superadmin.tenants') }}</h1>
                <p class="view-desc">
                    {{ $t('superadmin.subtitle') }}
                </p>
            </div>

            <div class="view-header-actions">
                <button class="export-excel-btn" @click="exportToExcel" :title="$t('common.exportExcel')">
                    <Download class="w-4 h-4" />
                    <span>{{ $t('common.exportExcel') }}</span>
                </button>

                <router-link to="/admin/tenants/create" class="add-tenant-btn">
                    <PlusCircle class="w-5 h-5" />
                    <span>{{ $t('superadmin.createTenant') }}</span>
                </router-link>
            </div>
        </div>

        <!-- Category Filter Cards Bar -->
        <div class="category-cards-bar">
            <!-- All -->
            <button
                class="category-card-btn"
                :class="{ 'is-active': selectedCategory === 'all' }"
                @click="selectedCategory = 'all'"
            >
                <div class="cat-icon-box" style="background: rgba(99, 102, 241, 0.15); color: #6366f1;">
                    <Store class="w-5 h-5" />
                </div>
                <div class="cat-text-group">
                    <span class="cat-label">{{ $t('superadmin.allActivities') }}</span>
                    <span class="cat-counter">{{ categoryStats.all }} {{ $t('common.storeCount') }}</span>
                </div>
            </button>

            <!-- Pharmacies -->
            <button
                class="category-card-btn"
                :class="{ 'is-active': selectedCategory === 'pharmacy' }"
                @click="selectedCategory = 'pharmacy'"
            >
                <div class="cat-icon-box" style="background: rgba(16, 185, 129, 0.15); color: #10b981;">
                    <HeartPulse class="w-5 h-5" />
                </div>
                <div class="cat-text-group">
                    <span class="cat-label">الصيدليات</span>
                    <span class="cat-counter">{{ categoryStats.pharmacy }} صيدلية</span>
                </div>
            </button>

            <!-- Supermarkets -->
            <button
                class="category-card-btn"
                :class="{ 'is-active': selectedCategory === 'supermarket' }"
                @click="selectedCategory = 'supermarket'"
            >
                <div class="cat-icon-box" style="background: rgba(59, 130, 246, 0.15); color: #3b82f6;">
                    <ShoppingBag class="w-5 h-5" />
                </div>
                <div class="cat-text-group">
                    <span class="cat-label">السوبر ماركت</span>
                    <span class="cat-counter">{{ categoryStats.supermarket }} ماركت</span>
                </div>
            </button>

            <!-- Restaurants -->
            <button
                class="category-card-btn"
                :class="{ 'is-active': selectedCategory === 'restaurant' }"
                @click="selectedCategory = 'restaurant'"
            >
                <div class="cat-icon-box" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b;">
                    <Utensils class="w-5 h-5" />
                </div>
                <div class="cat-text-group">
                    <span class="cat-label">المطاعم والكافيهات</span>
                    <span class="cat-counter">{{ categoryStats.restaurant }} متجر</span>
                </div>
            </button>

            <!-- Salons -->
            <button
                class="category-card-btn"
                :class="{ 'is-active': selectedCategory === 'salon' }"
                @click="selectedCategory = 'salon'"
            >
                <div class="cat-icon-box" style="background: rgba(236, 72, 153, 0.15); color: #ec4899;">
                    <Scissors class="w-5 h-5" />
                </div>
                <div class="cat-text-group">
                    <span class="cat-label">الصالونات والتجميل</span>
                    <span class="cat-counter">{{ categoryStats.salon }} صالون</span>
                </div>
            </button>

            <!-- Custom / Retail -->
            <button
                class="category-card-btn"
                :class="{ 'is-active': selectedCategory === 'custom' || selectedCategory === 'retail' }"
                @click="selectedCategory = 'custom'"
            >
                <div class="cat-icon-box" style="background: rgba(139, 92, 246, 0.15); color: #8b5cf6;">
                    <Building2 class="w-5 h-5" />
                </div>
                <div class="cat-text-group">
                    <span class="cat-label">أنشطة أخرى</span>
                    <span class="cat-counter">{{ categoryStats.custom + categoryStats.retail }} متجر</span>
                </div>
            </button>
        </div>

        <!-- Filter & Control Bar -->
        <div class="filters-bar">
            <div class="search-box">
                <Search class="search-icon" />
                <input
                    v-model="search"
                    type="text"
                    placeholder="بحث باسم المتجر، الرمز، أو النطاق..."
                    class="search-input"
                />
            </div>

            <div class="filters-group">
                <!-- Status Filter -->
                <div class="select-box">
                    <select v-model="selectedStatus" class="filter-select">
                        <option value="all">كل الحالات</option>
                        <option value="active">المتاجر النشطة فقط</option>
                        <option value="suspended">المتاجر الموقوفة</option>
                    </select>
                </div>

                <!-- View Mode Switcher (Grouped vs Table) -->
                <div class="view-mode-toggle">
                    <button
                        class="toggle-view-btn"
                        :class="{ 'is-active': viewMode === 'grouped' }"
                        @click="viewMode = 'grouped'"
                        title="عرض مبوب ومقسم حسب النشاط"
                    >
                        <LayoutGrid class="w-4 h-4" />
                        <span>مقسم حسب النشاط</span>
                    </button>
                    <button
                        class="toggle-view-btn"
                        :class="{ 'is-active': viewMode === 'table' }"
                        @click="viewMode = 'table'"
                        title="عرض جدول موحد"
                    >
                        <TableIcon class="w-4 h-4" />
                        <span>جدول موحد</span>
                    </button>
                </div>
            </div>
        </div>

        <!-- VIEW MODE 1: Grouped Categorized Sections -->
        <div v-if="viewMode === 'grouped'" class="categorized-sections-container">
            <div
                v-for="group in groupedTenants"
                :key="group.key"
                class="category-section-card"
            >
                <!-- Category Section Header -->
                <div class="cat-section-header" @click="toggleCategoryCollapse(group.key)">
                    <div class="cat-header-main">
                        <div class="cat-badge-icon" :style="{ backgroundColor: group.meta.bg, color: group.meta.color }">
                            <component :is="group.meta.icon" class="w-5 h-5" />
                        </div>
                        <div>
                            <h2 class="cat-header-title">{{ group.meta.name }}</h2>
                            <p class="cat-header-subtitle">
                                إجمالي المتاجر المسجلة: <strong>{{ group.items.length }}</strong>
                            </p>
                        </div>
                    </div>

                    <div class="cat-header-actions" @click.stop>
                        <router-link
                            :to="`/admin/tenants/create?type=${group.key}`"
                            class="cat-add-btn"
                            :title="`إضافة ${group.meta.name} جديدة`"
                        >
                            <Plus class="w-4 h-4" />
                            <span>إضافة متجر</span>
                        </router-link>

                        <button
                            class="collapse-btn"
                            @click="toggleCategoryCollapse(group.key)"
                            :title="collapsedCategories[group.key] ? 'توسيع القسم' : 'طي القسم'"
                        >
                            <ChevronDown v-if="collapsedCategories[group.key]" class="w-5 h-5" />
                            <ChevronUp v-else class="w-5 h-5" />
                        </button>
                    </div>
                </div>

                <!-- Category Items Grid / Table -->
                <div v-show="!collapsedCategories[group.key]" class="cat-section-body">
                    <div v-if="group.items.length > 0" class="tenants-mini-grid">
                        <div
                            v-for="t in group.items"
                            :key="t.id"
                            class="tenant-mini-card"
                            :class="{ 'is-suspended': !t.isActive }"
                        >
                            <div class="mini-card-top">
                                <div class="mini-avatar" :style="t.logoUrl ? { backgroundImage: `url(${getLogoSrc(t.logoUrl)})` } : {}">
                                    <span v-if="!t.logoUrl">{{ t.name?.charAt(0) || 'S' }}</span>
                                </div>
                                <div class="mini-meta">
                                    <router-link :to="`/admin/tenants/${t.id}`" class="mini-title">
                                        {{ t.businessName || t.name }}
                                    </router-link>
                                    <div class="mini-badges">
                                        <span class="mini-code">{{ t.code }}</span>
                                        <span v-if="t.subdomain" class="mini-sub">{{ t.subdomain }}.app</span>
                                    </div>
                                </div>
                                <span :class="t.isActive ? 'badge-status active' : 'badge-status suspended'">
                                    {{ t.isActive ? 'نشط' : 'موقوف' }}
                                </span>
                            </div>

                            <!-- Metrics pills -->
                            <div class="mini-metrics-row">
                                <div class="mini-metric" title="عدد المستخدمين">
                                    <Users class="w-3.5 h-3.5 text-indigo-500" />
                                    <span>{{ t.usersCount }} مستخدم</span>
                                </div>
                                <div class="mini-metric" title="عدد الأصناف">
                                    <Package class="w-3.5 h-3.5 text-blue-500" />
                                    <span>{{ t.productsCount }} صنف</span>
                                </div>
                                <div class="mini-metric" title="عدد الفواتير">
                                    <Receipt class="w-3.5 h-3.5 text-emerald-500" />
                                    <span>{{ t.ordersCount }} فاتورة</span>
                                </div>
                            </div>

                            <!-- Actions Row -->
                            <div class="mini-card-actions">
                                <router-link :to="`/admin/tenants/${t.id}`" class="mini-btn view">
                                    <Eye class="w-3.5 h-3.5" />
                                    <span>إدارة المتجر</span>
                                </router-link>

                                <button
                                    v-if="t.isActive"
                                    class="mini-btn impersonate"
                                    @click="handleImpersonate(t)"
                                    title="الدخول بصلاحية مدير المتجر"
                                >
                                    <ExternalLink class="w-3.5 h-3.5" />
                                    <span>دخول</span>
                                </button>

                                <button
                                    class="mini-btn status"
                                    :class="t.isActive ? 'btn-suspend' : 'btn-activate'"
                                    @click="openStatusModal(t)"
                                >
                                    <Power class="w-3.5 h-3.5" />
                                    <span>{{ t.isActive ? 'إيقاف' : 'تفعيل' }}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <div v-else class="cat-empty-state">
                        <p class="text-sm text-sa-muted mb-2">لا توجد متاجر مضافة تحت هذا النشاط حالياً.</p>
                        <router-link
                            :to="`/admin/tenants/create?type=${group.key}`"
                            class="cat-empty-add-link"
                        >
                            <Plus class="w-4 h-4" />
                            <span>إنشاء أول متجر في قسم {{ group.meta.name }}</span>
                        </router-link>
                    </div>
                </div>
            </div>
        </div>

        <!-- VIEW MODE 2: Unified Table View -->
        <div v-else class="table-card">
            <div class="table-wrapper">
                <table class="tenants-table">
                    <thead>
                        <tr>
                            <th>المتجر والهوية</th>
                            <th>النشاط التجاري</th>
                            <th>المستخدمين</th>
                            <th>المنتجات</th>
                            <th>الفواتير</th>
                            <th>تاريخ الإنشاء</th>
                            <th>الحالة</th>
                            <th class="text-center">الإجراءات</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="t in filteredTableTenants" :key="t.id" :class="{ 'row-suspended': !t.isActive }">
                            <!-- Store Info -->
                            <td>
                                <div class="store-cell">
                                    <div class="store-avatar" :style="t.logoUrl ? { backgroundImage: `url(${getLogoSrc(t.logoUrl)})` } : {}">
                                        <span v-if="!t.logoUrl">{{ t.name?.charAt(0) || 'S' }}</span>
                                    </div>
                                    <div class="store-meta">
                                        <router-link :to="`/admin/tenants/${t.id}`" class="store-name-link">
                                            {{ t.businessName || t.name }}
                                        </router-link>
                                        <div class="store-badges">
                                            <span class="store-code">{{ t.code }}</span>
                                            <span v-if="t.subdomain" class="store-subdomain">{{ t.subdomain }}.app</span>
                                        </div>
                                    </div>
                                </div>
                            </td>

                            <!-- Business Type with Category Badge -->
                            <td>
                                <span class="badge-type">
                                    <component :is="getCategoryMeta(t.businessType).icon" class="w-3.5 h-3.5" :style="{ color: getCategoryMeta(t.businessType).color }" />
                                    <span>{{ getCategoryMeta(t.businessType).name }}</span>
                                </span>
                            </td>

                            <!-- Counts -->
                            <td>
                                <div class="count-pill">
                                    <Users class="w-3.5 h-3.5 text-indigo-500" />
                                    <span>{{ t.usersCount }}</span>
                                </div>
                            </td>
                            <td>
                                <div class="count-pill">
                                    <Package class="w-3.5 h-3.5 text-blue-500" />
                                    <span>{{ t.productsCount }}</span>
                                </div>
                            </td>
                            <td>
                                <div class="count-pill">
                                    <Receipt class="w-3.5 h-3.5 text-emerald-500" />
                                    <span>{{ t.ordersCount }}</span>
                                </div>
                            </td>

                            <!-- Created At -->
                            <td>
                                <span class="text-date">{{ formatDate(t.createdAt) }}</span>
                            </td>

                            <!-- Status -->
                            <td>
                                <span :class="t.isActive ? 'badge-status active' : 'badge-status suspended'">
                                    {{ t.isActive ? 'نشط' : 'موقوف' }}
                                </span>
                            </td>

                            <!-- Actions -->
                            <td>
                                <div class="row-actions">
                                    <router-link
                                        :to="`/admin/tenants/${t.id}`"
                                        class="table-btn view"
                                        title="تعديل وهوية والموديولات"
                                    >
                                        <Eye class="w-4 h-4" />
                                        <span>إدارة</span>
                                    </router-link>

                                    <button
                                        v-if="t.isActive"
                                        class="table-btn impersonate"
                                        @click="handleImpersonate(t)"
                                        title="الدخول بصلاحية مدير المتجر"
                                    >
                                        <ExternalLink class="w-3.5 h-3.5" />
                                        <span>دخول</span>
                                    </button>

                                    <button
                                        class="table-btn status"
                                        :class="t.isActive ? 'btn-suspend' : 'btn-activate'"
                                        @click="openStatusModal(t)"
                                        :title="t.isActive ? 'إيقاف المتجر مؤقتاً' : 'إعادة تفعيل المتجر'"
                                    >
                                        <Power class="w-3.5 h-3.5" />
                                        <span>{{ t.isActive ? 'إيقاف' : 'تفعيل' }}</span>
                                    </button>
                                </div>
                            </td>
                        </tr>

                        <tr v-if="!filteredTableTenants.length && !loading">
                            <td colspan="8" class="empty-state">
                                لا توجد نتائج مطابقة لخيارات البحث الحالية.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- Pagination -->
            <div class="pagination-footer">
                <div class="pagination-info">
                    عرض {{ filteredTableTenants.length }} من إجمالي {{ totalCount }} متجر
                </div>

                <div class="pagination-controls" v-if="totalPages > 1">
                    <button
                        class="page-btn"
                        :disabled="page <= 1"
                        @click="page--; loadTenants()"
                    >
                        <ChevronRight class="w-4 h-4" />
                        <span>السابق</span>
                    </button>

                    <span class="page-current">صفحة {{ page }} من {{ totalPages }}</span>

                    <button
                        class="page-btn"
                        :disabled="page >= totalPages"
                        @click="page++; loadTenants()"
                    >
                        <span>التالي</span>
                        <ChevronLeft class="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>

        <!-- Suspend / Reactivate Modal -->
        <div v-if="showStatusModal" class="modal-backdrop" @click.self="showStatusModal = false">
            <div class="modal-card">
                <div class="modal-header">
                    <div class="modal-icon" :class="targetTenant?.isActive ? 'bg-red' : 'bg-green'">
                        <ShieldAlert v-if="targetTenant?.isActive" class="w-6 h-6 text-rose-500" />
                        <CheckCircle2 v-else class="w-6 h-6 text-emerald-500" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title">
                            {{ targetTenant?.isActive ? 'إيقاف اشتراك متجر مؤقتاً' : 'إعادة تفعيل المتجر' }}
                        </h3>
                        <p class="modal-subtitle">
                            {{ targetTenant?.name }} ({{ targetTenant?.code }})
                        </p>
                    </div>
                    <button class="modal-close" @click="showStatusModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body">
                    <p v-if="targetTenant?.isActive" class="modal-warning">
                        ⚠️ عند إيقاف المتجر، سيتم حظر كافة عمليات تسجيل الدخول والـ APIs فوراً لكافة موظفي المتجر دون حذف أي بيانات (Soft Suspend).
                    </p>
                    <p v-else class="modal-info">
                        ✅ ستتم استعادة صلاحيات العمل والـ APIs بالكامل لجميع مستخدمي المتجر فوراً.
                    </p>

                    <div v-if="targetTenant?.isActive" class="form-group mt-4">
                        <label class="form-label">سبب الإيقاف (سيظهر للمستخدمين عند محاولة الدخول)</label>
                        <textarea
                            v-model="suspendReason"
                            class="form-textarea"
                            placeholder="مثال: انتهاء فترة الاشتراك، مراجعة الحساب..."
                            rows="3"
                        ></textarea>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="showStatusModal = false">إلغاء</button>
                    <button
                        class="modal-btn confirm"
                        :class="targetTenant?.isActive ? 'danger' : 'success'"
                        :disabled="statusSubmitting"
                        @click="handleStatusToggle"
                    >
                        {{ targetTenant?.isActive ? 'تأكيد إيقاف المتجر' : 'تأكيد إعادة التفعيل' }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.tenants-view {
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

.view-header-actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-shrink: 0;
}

.export-excel-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-primary);
    padding: 0.65rem 1.1rem;
    border-radius: 10px;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
}

.export-excel-btn:hover {
    background: var(--sa-border);
    border-color: #6366f1;
}

.add-tenant-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    color: #fff;
    padding: 0.65rem 1.25rem;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 600;
    text-decoration: none;
    box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
    transition: transform 0.2s, box-shadow 0.2s;
    flex-shrink: 0;
}

.add-tenant-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.45);
}

/* Category Cards Bar */
.category-cards-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
    gap: 0.85rem;
}

.category-card-btn {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 0.9rem 1.1rem;
    cursor: pointer;
    text-align: right;
    transition: all 0.2s ease;
    box-shadow: var(--sa-shadow-sm);
}

.category-card-btn:hover {
    border-color: #6366f1;
    transform: translateY(-2px);
    box-shadow: var(--sa-shadow-md);
}

.category-card-btn.is-active {
    border-color: #6366f1;
    background: var(--sa-accent-light);
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.25);
}

.cat-icon-box {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.cat-text-group {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
}

.cat-label {
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--sa-text-primary);
}

.cat-counter {
    font-size: 0.75rem;
    color: var(--sa-text-muted);
}

/* Filters Bar */
.filters-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 0.85rem 1.25rem;
    box-shadow: var(--sa-shadow-sm);
}

.search-box {
    position: relative;
    flex: 1;
    max-width: 380px;
}

.search-icon {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    width: 17px;
    height: 17px;
    color: var(--sa-text-muted);
}

.search-input {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.6rem 2.4rem 0.6rem 0.85rem;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
}

.search-input:focus {
    border-color: #6366f1;
}

.filters-group {
    display: flex;
    align-items: center;
    gap: 0.85rem;
}

.filter-select {
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.55rem 1rem;
    color: var(--sa-text-secondary);
    font-size: 0.85rem;
    outline: none;
    cursor: pointer;
}

.view-mode-toggle {
    display: flex;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 8px;
    padding: 2px;
}

.toggle-view-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: transparent;
    border: none;
    color: var(--sa-text-secondary);
    padding: 0.45rem 0.75rem;
    border-radius: 6px;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.toggle-view-btn.is-active {
    background: var(--sa-surface);
    color: var(--sa-accent-text);
    box-shadow: var(--sa-shadow-sm);
}

/* Categorized Sections View */
.categorized-sections-container {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

.category-section-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: var(--sa-shadow-sm);
}

.cat-section-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.5rem;
    background: var(--sa-surface-hover);
    border-bottom: 1px solid var(--sa-border);
    cursor: pointer;
    user-select: none;
}

.cat-header-main {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.cat-badge-icon {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.cat-header-title {
    font-size: 1.15rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0 0 0.2rem;
}

.cat-header-subtitle {
    font-size: 0.8rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.cat-header-actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.cat-add-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--sa-accent-light);
    border: 1px solid rgba(99, 102, 241, 0.3);
    color: var(--sa-accent-text);
    padding: 0.4rem 0.85rem;
    border-radius: 8px;
    font-size: 0.8rem;
    font-weight: 600;
    text-decoration: none;
    transition: all 0.15s;
}

.cat-add-btn:hover {
    background: rgba(99, 102, 241, 0.25);
}

.collapse-btn {
    background: transparent;
    border: none;
    color: var(--sa-text-muted);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.25rem;
}

.cat-section-body {
    padding: 1.25rem;
}

/* Mini Cards Grid */
.tenants-mini-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
    gap: 1rem;
}

.tenant-mini-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 12px;
    padding: 1.1rem;
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    transition: all 0.2s ease;
}

.tenant-mini-card:hover {
    border-color: #6366f1;
    box-shadow: var(--sa-shadow-md);
    transform: translateY(-2px);
}

.tenant-mini-card.is-suspended {
    opacity: 0.8;
    background: rgba(239, 68, 68, 0.03);
    border-color: rgba(239, 68, 68, 0.25);
}

.mini-card-top {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
}

.mini-avatar {
    width: 42px;
    height: 42px;
    background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%);
    background-size: cover;
    background-position: center;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    color: #fff;
    flex-shrink: 0;
}

.mini-meta {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
}

.mini-title {
    font-weight: 700;
    font-size: 0.95rem;
    color: var(--sa-text-primary);
    text-decoration: none;
    transition: color 0.15s;
}

.mini-title:hover {
    color: #6366f1;
}

.mini-badges {
    display: flex;
    align-items: center;
    gap: 0.4rem;
}

.mini-code {
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
    padding: 0.1rem 0.45rem;
    border-radius: 4px;
    font-size: 0.72rem;
    font-weight: 600;
}

.mini-sub {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
}

.mini-metrics-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 8px;
    padding: 0.45rem 0.75rem;
    font-size: 0.76rem;
    color: var(--sa-text-secondary);
}

.mini-metric {
    display: flex;
    align-items: center;
    gap: 0.3rem;
}

.mini-card-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding-top: 0.35rem;
}

.mini-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.3rem;
    padding: 0.35rem 0.65rem;
    border-radius: 6px;
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    transition: all 0.15s;
    border: 1px solid transparent;
}

.mini-btn.view {
    flex: 1;
    background: var(--sa-surface-hover);
    border-color: var(--sa-border);
    color: var(--sa-text-secondary);
}

.mini-btn.view:hover {
    background: var(--sa-border);
    color: var(--sa-text-primary);
}

.mini-btn.impersonate {
    background: var(--sa-accent-light);
    border-color: rgba(99, 102, 241, 0.3);
    color: var(--sa-accent-text);
}

.mini-btn.impersonate:hover {
    background: rgba(99, 102, 241, 0.25);
}

.mini-btn.status {
    padding: 0.35rem 0.55rem;
}

.mini-btn.btn-suspend {
    background: rgba(239, 68, 68, 0.1);
    border-color: rgba(239, 68, 68, 0.25);
    color: #dc2626;
}

.mini-btn.btn-suspend:hover {
    background: rgba(239, 68, 68, 0.2);
}

.mini-btn.btn-activate {
    background: rgba(16, 185, 129, 0.1);
    border-color: rgba(16, 185, 129, 0.25);
    color: #059669;
}

.mini-btn.btn-activate:hover {
    background: rgba(16, 185, 129, 0.2);
}

.cat-empty-state {
    text-align: center;
    padding: 1.5rem;
    background: var(--sa-surface-hover);
    border: 1px dashed var(--sa-border);
    border-radius: 12px;
}

.cat-empty-add-link {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    color: #6366f1;
    font-size: 0.85rem;
    font-weight: 600;
    text-decoration: none;
}

.cat-empty-add-link:hover {
    text-decoration: underline;
}

/* Table View Styles */
.table-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: var(--sa-shadow-md);
}

.table-wrapper {
    overflow-x: auto;
}

.tenants-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
}

.tenants-table th {
    text-align: right;
    padding: 0.85rem 1rem;
    color: var(--sa-text-muted);
    font-weight: 600;
    background: var(--sa-surface-hover);
    border-bottom: 1px solid var(--sa-border);
}

.tenants-table td {
    padding: 1rem;
    border-bottom: 1px solid var(--sa-border-subtle);
}

.row-suspended {
    opacity: 0.75;
    background: rgba(239, 68, 68, 0.04);
}

.store-cell {
    display: flex;
    align-items: center;
    gap: 0.85rem;
}

.store-avatar {
    width: 40px;
    height: 40px;
    background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%);
    background-size: cover;
    background-position: center;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    color: #fff;
    flex-shrink: 0;
}

.store-meta {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
}

.store-name-link {
    font-weight: 600;
    color: var(--sa-text-primary);
    text-decoration: none;
    transition: color 0.15s;
}

.store-name-link:hover {
    color: #6366f1;
}

.store-badges {
    display: flex;
    align-items: center;
    gap: 0.4rem;
}

.store-code {
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
    padding: 0.15rem 0.45rem;
    border-radius: 4px;
    font-size: 0.72rem;
    font-weight: 600;
}

.store-subdomain {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
}

.badge-type {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    padding: 0.25rem 0.6rem;
    border-radius: 6px;
    font-size: 0.78rem;
    color: var(--sa-text-secondary);
}

.count-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    padding: 0.25rem 0.55rem;
    border-radius: 6px;
    font-size: 0.8rem;
    color: var(--sa-text-secondary);
}

.text-date {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
}

.badge-status {
    display: inline-block;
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

.row-actions {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
}

.table-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.35rem 0.65rem;
    border-radius: 6px;
    font-size: 0.78rem;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    transition: all 0.15s;
    border: 1px solid transparent;
}

.table-btn.view {
    background: var(--sa-surface-hover);
    border-color: var(--sa-border);
    color: var(--sa-text-secondary);
}

.table-btn.view:hover {
    background: var(--sa-border);
    color: var(--sa-text-primary);
}

.table-btn.impersonate {
    background: var(--sa-accent-light);
    border-color: rgba(99, 102, 241, 0.3);
    color: var(--sa-accent-text);
}

.table-btn.impersonate:hover {
    background: rgba(99, 102, 241, 0.25);
}

.table-btn.btn-suspend {
    background: rgba(239, 68, 68, 0.1);
    border-color: rgba(239, 68, 68, 0.25);
    color: #dc2626;
}

.table-btn.btn-suspend:hover {
    background: rgba(239, 68, 68, 0.2);
}

.table-btn.btn-activate {
    background: rgba(16, 185, 129, 0.1);
    border-color: rgba(16, 185, 129, 0.25);
    color: #059669;
}

.table-btn.btn-activate:hover {
    background: rgba(16, 185, 129, 0.2);
}

.pagination-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-top: 1px solid var(--sa-border-subtle);
}

.pagination-info {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
}

.pagination-controls {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.page-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    font-size: 0.8rem;
    cursor: pointer;
}

.page-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.page-current {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
}

/* Modal */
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
    max-width: 480px;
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

.modal-icon.bg-red {
    background: rgba(239, 68, 68, 0.15);
}

.modal-icon.bg-green {
    background: rgba(16, 185, 129, 0.15);
}

.modal-title-group {
    flex: 1;
}

.modal-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.25rem;
}

.modal-subtitle {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.modal-close {
    background: transparent;
    border: none;
    color: var(--sa-text-muted);
    cursor: pointer;
}

.modal-warning {
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.25);
    color: #dc2626;
    padding: 0.85rem;
    border-radius: 8px;
    font-size: 0.85rem;
    line-height: 1.5;
    margin: 0;
}

.modal-info {
    background: rgba(16, 185, 129, 0.1);
    border: 1px solid rgba(16, 185, 129, 0.25);
    color: #059669;
    padding: 0.85rem;
    border-radius: 8px;
    font-size: 0.85rem;
    line-height: 1.5;
    margin: 0;
}

.form-label {
    display: block;
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--sa-text-secondary);
    margin-bottom: 0.4rem;
}

.form-textarea {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.65rem 0.85rem;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
    font-family: inherit;
}

.form-textarea:focus {
    border-color: #6366f1;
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

.modal-btn.confirm.danger {
    background: #ef4444;
    color: #fff;
}

.modal-btn.confirm.success {
    background: #10b981;
    color: #fff;
}

@media (max-width: 768px) {
    .view-header {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
    }

    .view-header-actions {
        flex-direction: column;
        width: 100%;
    }

    .export-excel-btn,
    .add-tenant-btn {
        width: 100%;
        justify-content: center;
    }

    .category-cards-bar {
        grid-template-columns: repeat(2, 1fr);
        gap: 0.6rem;
    }

    .category-card-btn {
        padding: 0.65rem 0.85rem;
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

    .table-wrapper {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }
}

@media (max-width: 480px) {
    .category-cards-bar {
        grid-template-columns: 1fr;
    }
}
</style>
