<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { superAdminApi } from "../services/superAdminApi";
import { useToastStore } from "@/stores/base/toastStore";
import { validateDateRange } from "@/utilities/functions";
import {
    FileText,
    Search,
    Filter,
    Calendar,
    ChevronRight,
    ChevronLeft,
    Shield,
    Store,
    User,
    Clock,
    RefreshCw,
    Activity,
    Eye,
    UserPlus,
    KeyRound,
    Power,
    Palette,
    LayoutGrid,
    Trash2,
    Sparkles,
    PenLine,
    Globe,
    ChevronDown,
    X,
    Info,
    Copy
} from "lucide-vue-next";

const toastStore = useToastStore();

const loading = ref(false);
const logs = ref([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(20);
const totalPages = ref(1);

// Stats
const stats = ref({ totalLogs: 0, todayCount: 0, weekCount: 0, actionBreakdown: [] });

// Filters
const searchQuery = ref("");
const selectedAction = ref("all");
const selectedTenantId = ref("");
const dateFrom = ref("");
const dateTo = ref("");
const showFilters = ref(false);
const tenantsList = ref([]);

// Detail drawer
const expandedLogId = ref(null);

// Action type metadata for coloring and labeling
const actionMeta = {
    Created: { label: "تدشين متجر", icon: "Store", color: "#10b981", bg: "rgba(16, 185, 129, 0.12)" },
    BrandingChanged: { label: "تعديل هوية", icon: "Palette", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.12)" },
    ModulesChanged: { label: "تحديث موديولات", icon: "LayoutGrid", color: "#6366f1", bg: "rgba(99, 102, 241, 0.12)" },
    Suspended: { label: "إيقاف متجر", icon: "Power", color: "#ef4444", bg: "rgba(239, 68, 68, 0.12)" },
    Reactivated: { label: "إعادة تفعيل", icon: "Power", color: "#10b981", bg: "rgba(16, 185, 129, 0.12)" },
    Impersonated: { label: "دخول كمتجر", icon: "Eye", color: "#8b5cf6", bg: "rgba(139, 92, 246, 0.12)" },
    PresetCreated: { label: "إنشاء باقة", icon: "Sparkles", color: "#3b82f6", bg: "rgba(59, 130, 246, 0.12)" },
    PresetUpdated: { label: "تعديل باقة", icon: "PenLine", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.12)" },
    PresetDeleted: { label: "حذف باقة", icon: "Trash2", color: "#ef4444", bg: "rgba(239, 68, 68, 0.12)" },
    StoreAdminCreated: { label: "إنشاء مستخدم", icon: "UserPlus", color: "#0ea5e9", bg: "rgba(14, 165, 233, 0.12)" },
    StoreAdminReset: { label: "إعادة تعيين كلمة مرور", icon: "KeyRound", color: "#f97316", bg: "rgba(249, 115, 22, 0.12)" },
    UserDeleted: { label: "حذف مستخدم", icon: "Trash2", color: "#ef4444", bg: "rgba(239, 68, 68, 0.12)" },
};

const getActionMeta = (action) => actionMeta[action] || { label: action, color: "#6b7280", bg: "rgba(107, 114, 128, 0.12)" };

const iconComponents = { Store, Palette, LayoutGrid, Power, Eye, Sparkles, PenLine, Trash2, UserPlus, KeyRound };

const actionTypes = [
    { value: "all", label: "كل العمليات" },
    { value: "Created", label: "تدشين متجر" },
    { value: "BrandingChanged", label: "تعديل هوية" },
    { value: "ModulesChanged", label: "تحديث موديولات" },
    { value: "Suspended", label: "إيقاف متجر" },
    { value: "Reactivated", label: "إعادة تفعيل" },
    { value: "Impersonated", label: "دخول كمتجر" },
    { value: "PresetCreated", label: "إنشاء باقة" },
    { value: "PresetUpdated", label: "تعديل باقة" },
    { value: "PresetDeleted", label: "حذف باقة" },
    { value: "StoreAdminCreated", label: "إنشاء مستخدم" },
    { value: "StoreAdminReset", label: "إعادة تعيين كلمة مرور" },
    { value: "UserDeleted", label: "حذف مستخدم" },
];

const activeFiltersCount = computed(() => {
    let count = 0;
    if (selectedAction.value !== "all") count++;
    if (selectedTenantId.value) count++;
    if (dateFrom.value) count++;
    if (dateTo.value) count++;
    return count;
});

const loadTenants = async () => {
    try {
        const res = await superAdminApi.getTenants({ pageSize: 200 });
        tenantsList.value = res.data.items || [];
    } catch (e) {
        console.error(e);
    }
};

const loadStats = async () => {
    try {
        const res = await superAdminApi.getAuditStats();
        stats.value = res.data;
    } catch (e) {
        // silent
    }
};

const loadLogs = async () => {
    loading.value = true;
    try {
        const params = {
            page: page.value,
            pageSize: pageSize.value
        };
        if (searchQuery.value) params.search = searchQuery.value;
        if (selectedAction.value !== "all") params.action = selectedAction.value;
        if (selectedTenantId.value) params.tenantId = selectedTenantId.value;
        if (dateFrom.value) params.dateFrom = dateFrom.value;
        if (dateTo.value) params.dateTo = dateTo.value;

        const res = await superAdminApi.getAuditLogs(params);
        logs.value = res.data.items;
        totalCount.value = res.data.totalCount;
        totalPages.value = res.data.totalPages || Math.ceil(res.data.totalCount / pageSize.value) || 1;
    } catch (e) {
        toastStore.addErrorToast("فشل تحميل سجل الرقابة والعمليات");
    } finally {
        loading.value = false;
    }
};

const clearFilters = () => {
    selectedAction.value = "all";
    selectedTenantId.value = "";
    dateFrom.value = "";
    dateTo.value = "";
    searchQuery.value = "";
    page.value = 1;
    loadLogs();
};

const toggleExpand = (id) => {
    expandedLogId.value = expandedLogId.value === id ? null : id;
};

const copyDetails = (details) => {
    navigator.clipboard.writeText(details);
    toastStore.addSuccessToast("تم نسخ التفاصيل");
};

let timer = null;
watch(searchQuery, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        page.value = 1;
        loadLogs();
    }, 400);
});

watch([selectedAction, selectedTenantId, dateFrom, dateTo], ([act, tid, from, to], [oact, otid, ofrom, oto]) => {
    if (from && to && !validateDateRange(from, to)) {
        if (from !== ofrom) dateFrom.value = ofrom || "";
        else if (to !== oto) dateTo.value = oto || "";
        return;
    }
    page.value = 1;
    loadLogs();
});

const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return d.toLocaleString("ar-EG", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
};

const formatRelativeTime = (dateStr) => {
    if (!dateStr) return "";
    const now = new Date();
    const d = new Date(dateStr);
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "الآن";
    if (diffMins < 60) return `منذ ${diffMins} دقيقة`;
    if (diffHours < 24) return `منذ ${diffHours} ساعة`;
    if (diffDays < 7) return `منذ ${diffDays} يوم`;
    return formatDate(dateStr);
};

const tryParseDetails = (details) => {
    if (!details) return null;
    try {
        return JSON.parse(details);
    } catch {
        return null;
    }
};

const goToPage = (p) => {
    page.value = p;
    loadLogs();
};

onMounted(() => {
    loadTenants();
    loadStats();
    loadLogs();
});
</script>

<template>
    <div class="audit-view">
        <!-- Header -->
        <div class="view-header">
            <div>
                <h1 class="view-title">
                    <Activity class="w-7 h-7 text-indigo-500" />
                    سجل الرقابة والعمليات
                </h1>
                <p class="view-desc">
                    تتبع كافة العمليات الإدارية التي يقوم بها مديرو المنصة على المتاجر والمشتركين والباقات
                </p>
            </div>

            <button class="refresh-btn" @click="loadLogs(); loadStats();" :disabled="loading">
                <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
                <span>تحديث</span>
            </button>
        </div>

        <!-- Stats Cards -->
        <div class="stats-row">
            <div class="stat-card">
                <div class="stat-icon-box blue">
                    <FileText class="w-5 h-5" />
                </div>
                <div>
                    <div class="stat-value">{{ stats.totalLogs?.toLocaleString('ar-EG') || 0 }}</div>
                    <div class="stat-label">إجمالي العمليات المسجلة</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-box green">
                    <Calendar class="w-5 h-5" />
                </div>
                <div>
                    <div class="stat-value">{{ stats.todayCount?.toLocaleString('ar-EG') || 0 }}</div>
                    <div class="stat-label">عمليات اليوم</div>
                </div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-box violet">
                    <Activity class="w-5 h-5" />
                </div>
                <div>
                    <div class="stat-value">{{ stats.weekCount?.toLocaleString('ar-EG') || 0 }}</div>
                    <div class="stat-label">عمليات هذا الأسبوع</div>
                </div>
            </div>
            <div class="stat-card wide" v-if="stats.actionBreakdown?.length">
                <div class="stat-icon-box amber">
                    <Shield class="w-5 h-5" />
                </div>
                <div class="breakdown-chips">
                    <span
                        v-for="ab in stats.actionBreakdown.slice(0, 5)"
                        :key="ab.action"
                        class="breakdown-chip"
                        :style="{ background: getActionMeta(ab.action).bg, color: getActionMeta(ab.action).color }"
                    >
                        {{ getActionMeta(ab.action).label }}: {{ ab.count }}
                    </span>
                </div>
            </div>
        </div>

        <!-- Search & Filters -->
        <div class="filters-section">
            <div class="filters-main-row">
                <div class="search-box">
                    <Search class="search-icon" />
                    <input
                        v-model="searchQuery"
                        type="text"
                        placeholder="بحث في السجلات (اسم المسؤول، المتجر، التفاصيل...)"
                        class="search-input"
                    />
                    <button v-if="searchQuery" class="search-clear" @click="searchQuery = ''">
                        <X class="w-3.5 h-3.5" />
                    </button>
                </div>

                <div class="quick-action-filter">
                    <select v-model="selectedAction" class="filter-select">
                        <option v-for="at in actionTypes" :key="at.value" :value="at.value">
                            {{ at.label }}
                        </option>
                    </select>
                </div>

                <button class="filter-toggle-btn" @click="showFilters = !showFilters" :class="{ active: showFilters || activeFiltersCount > 0 }">
                    <Filter class="w-4 h-4" />
                    <span>فلاتر متقدمة</span>
                    <span v-if="activeFiltersCount" class="filter-badge">{{ activeFiltersCount }}</span>
                    <ChevronDown class="w-3.5 h-3.5 chevron" :class="{ rotated: showFilters }" />
                </button>
            </div>

            <!-- Expanded Filters -->
            <transition name="slide">
                <div v-if="showFilters" class="filters-expanded">
                    <div class="filter-group">
                        <label class="filter-label">المتجر</label>
                        <select v-model="selectedTenantId" class="filter-select full">
                            <option value="">كل المتاجر</option>
                            <option v-for="t in tenantsList" :key="t.id" :value="t.id">
                                {{ t.name }} ({{ t.code }})
                            </option>
                        </select>
                    </div>
                    <div class="filter-group">
                        <label class="filter-label">من تاريخ</label>
                        <input v-model="dateFrom" type="date" class="filter-input" />
                    </div>
                    <div class="filter-group">
                        <label class="filter-label">إلى تاريخ</label>
                        <input v-model="dateTo" type="date" class="filter-input" />
                    </div>
                    <button v-if="activeFiltersCount > 0" class="clear-filters-btn" @click="clearFilters">
                        <X class="w-3.5 h-3.5" />
                        مسح الكل
                    </button>
                </div>
            </transition>
        </div>

        <!-- Timeline / Log List -->
        <div class="logs-container">
            <!-- Loading Skeleton -->
            <div v-if="loading && !logs.length" class="loading-skeletons">
                <div v-for="i in 5" :key="i" class="skeleton-item">
                    <div class="skeleton-dot"></div>
                    <div class="skeleton-content">
                        <div class="skeleton-line w60"></div>
                        <div class="skeleton-line w40"></div>
                    </div>
                </div>
            </div>

            <!-- Timeline -->
            <div v-else-if="logs.length" class="timeline">
                <div
                    v-for="log in logs"
                    :key="log.id"
                    class="timeline-item"
                    :class="{ expanded: expandedLogId === log.id }"
                    @click="toggleExpand(log.id)"
                >
                    <!-- Action indicator -->
                    <div class="timeline-indicator" :style="{ background: getActionMeta(log.action).color }"></div>

                    <!-- Main content -->
                    <div class="timeline-body">
                        <div class="timeline-top">
                            <!-- Action badge -->
                            <span
                                class="action-badge"
                                :style="{ background: getActionMeta(log.action).bg, color: getActionMeta(log.action).color }"
                            >
                                <component
                                    :is="iconComponents[getActionMeta(log.action).icon] || Shield"
                                    class="w-3.5 h-3.5"
                                />
                                {{ getActionMeta(log.action).label }}
                            </span>

                            <!-- Tenant info -->
                            <span v-if="log.tenantName && log.tenantId" class="tenant-tag">
                                <Store class="w-3 h-3" />
                                {{ log.tenantName }}
                                <span v-if="log.tenantCode" class="tenant-code-mini">{{ log.tenantCode }}</span>
                            </span>
                            <span v-else class="tenant-tag platform">
                                <Globe class="w-3 h-3" />
                                منصة عامة
                            </span>

                            <!-- Time -->
                            <span class="time-tag">
                                <Clock class="w-3 h-3" />
                                {{ formatRelativeTime(log.timestamp) }}
                            </span>
                        </div>

                        <div class="timeline-bottom">
                            <div class="admin-info">
                                <Shield class="w-3.5 h-3.5 text-indigo-500" />
                                <span class="admin-name">{{ log.superAdminUsername }}</span>
                            </div>

                            <span v-if="log.ipAddress" class="ip-tag">
                                <Globe class="w-3 h-3" />
                                {{ log.ipAddress }}
                            </span>

                            <span v-if="log.details" class="has-details-tag">
                                <Info class="w-3 h-3" />
                                يحتوي على تفاصيل
                            </span>
                        </div>

                        <!-- Expanded details -->
                        <transition name="expand">
                            <div v-if="expandedLogId === log.id" class="timeline-details" @click.stop>
                                <div class="detail-header">
                                    <span class="detail-title">معلومات تفصيلية</span>
                                    <span class="detail-timestamp">{{ formatDate(log.timestamp) }}</span>
                                </div>

                                <div class="detail-grid">
                                    <div class="detail-item">
                                        <span class="detail-label">المسؤول</span>
                                        <span class="detail-value">{{ log.superAdminUsername }}</span>
                                    </div>
                                    <div class="detail-item">
                                        <span class="detail-label">نوع العملية</span>
                                        <span class="detail-value">{{ log.actionName || log.action }}</span>
                                    </div>
                                    <div v-if="log.tenantName" class="detail-item">
                                        <span class="detail-label">المتجر</span>
                                        <span class="detail-value">{{ log.tenantName }} {{ log.tenantCode ? `(${log.tenantCode})` : '' }}</span>
                                    </div>
                                    <div v-if="log.ipAddress" class="detail-item">
                                        <span class="detail-label">عنوان IP</span>
                                        <span class="detail-value mono">{{ log.ipAddress }}</span>
                                    </div>
                                </div>

                                <div v-if="log.details" class="detail-payload">
                                    <div class="payload-header">
                                        <span>البيانات المسجلة (JSON)</span>
                                        <button class="copy-btn" @click.stop="copyDetails(log.details)">
                                            <Copy class="w-3.5 h-3.5" />
                                            نسخ
                                        </button>
                                    </div>
                                    <!-- Parsed JSON view -->
                                    <div v-if="tryParseDetails(log.details)" class="parsed-json">
                                        <div v-for="(val, key) in tryParseDetails(log.details)" :key="key" class="json-row">
                                            <span class="json-key">{{ key }}</span>
                                            <span class="json-value">{{ typeof val === 'object' ? JSON.stringify(val) : val }}</span>
                                        </div>
                                    </div>
                                    <pre v-else class="raw-json">{{ log.details }}</pre>
                                </div>
                            </div>
                        </transition>
                    </div>
                </div>
            </div>

            <!-- Empty State -->
            <div v-else class="empty-state">
                <FileText class="w-12 h-12 text-sa-muted" style="opacity: 0.3" />
                <p class="empty-title">لا توجد سجلات مطابقة</p>
                <p class="empty-desc">جرب تغيير الفلاتر أو نطاق التاريخ للبحث في سجلات أخرى</p>
                <button v-if="activeFiltersCount > 0" class="clear-filters-btn" @click="clearFilters">
                    مسح كل الفلاتر
                </button>
            </div>
        </div>

        <!-- Pagination -->
        <div v-if="logs.length" class="pagination-footer">
            <div class="pagination-info">
                عرض {{ (page - 1) * pageSize + 1 }} - {{ Math.min(page * pageSize, totalCount) }} من {{ totalCount.toLocaleString('ar-EG') }} عملية
            </div>

            <div class="pagination-controls" v-if="totalPages > 1">
                <button class="page-btn" :disabled="page <= 1" @click="goToPage(page - 1)">
                    <ChevronRight class="w-4 h-4" />
                    <span>السابق</span>
                </button>

                <!-- Page numbers -->
                <div class="page-numbers">
                    <button
                        v-for="p in Math.min(totalPages, 5)"
                        :key="p"
                        class="page-num"
                        :class="{ active: p === page }"
                        @click="goToPage(p)"
                    >
                        {{ p }}
                    </button>
                    <span v-if="totalPages > 5" class="page-dots">...</span>
                    <button
                        v-if="totalPages > 5"
                        class="page-num"
                        :class="{ active: totalPages === page }"
                        @click="goToPage(totalPages)"
                    >
                        {{ totalPages }}
                    </button>
                </div>

                <button class="page-btn" :disabled="page >= totalPages" @click="goToPage(page + 1)">
                    <span>التالي</span>
                    <ChevronLeft class="w-4 h-4" />
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.audit-view {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

/* Header */
.view-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
}

.view-title {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 1.45rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0 0 0.35rem;
}

.view-desc {
    font-size: 0.85rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.refresh-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-primary);
    padding: 0.6rem 1.1rem;
    border-radius: 10px;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.refresh-btn:hover {
    background: var(--sa-border);
}

.animate-spin {
    animation: spin 1s linear infinite;
}

@keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
}

/* Stats Row */
.stats-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 1rem;
}

.stat-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1.1rem 1.25rem;
    display: flex;
    align-items: center;
    gap: 1rem;
    box-shadow: var(--sa-shadow-sm);
    transition: transform 0.15s, box-shadow 0.15s;
}

.stat-card:hover {
    transform: translateY(-2px);
    box-shadow: var(--sa-shadow-md);
}

.stat-card.wide {
    grid-column: span 2;
    flex-wrap: wrap;
}

.stat-icon-box {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.stat-icon-box.blue { background: rgba(59, 130, 246, 0.12); color: #3b82f6; }
.stat-icon-box.green { background: rgba(16, 185, 129, 0.12); color: #10b981; }
.stat-icon-box.violet { background: rgba(139, 92, 246, 0.12); color: #8b5cf6; }
.stat-icon-box.amber { background: rgba(245, 158, 11, 0.12); color: #f59e0b; }

.stat-value {
    font-size: 1.35rem;
    font-weight: 800;
    color: var(--sa-text-primary);
}

.stat-label {
    font-size: 0.76rem;
    color: var(--sa-text-muted);
    margin-top: 0.1rem;
}

.breakdown-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
}

.breakdown-chip {
    padding: 0.25rem 0.6rem;
    border-radius: 6px;
    font-size: 0.72rem;
    font-weight: 600;
    white-space: nowrap;
}

/* Filters */
.filters-section {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1rem 1.25rem;
    box-shadow: var(--sa-shadow-sm);
}

.filters-main-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.search-box {
    position: relative;
    flex: 1;
}

.search-icon {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    width: 17px;
    height: 17px;
    color: var(--sa-text-muted);
    pointer-events: none;
}

.search-input {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 10px;
    padding: 0.65rem 2.4rem 0.65rem 2rem;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
    transition: border-color 0.15s;
}

.search-input:focus {
    border-color: #6366f1;
}

.search-clear {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    background: var(--sa-surface-hover);
    border: none;
    border-radius: 50%;
    width: 22px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--sa-text-muted);
    cursor: pointer;
}

.quick-action-filter {
    min-width: 160px;
}

.filter-select {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 10px;
    padding: 0.65rem 1rem;
    color: var(--sa-text-secondary);
    font-size: 0.85rem;
    outline: none;
    cursor: pointer;
}

.filter-select:focus {
    border-color: #6366f1;
}

.filter-select.full {
    min-width: 200px;
}

.filter-toggle-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.65rem 1rem;
    border-radius: 10px;
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
    white-space: nowrap;
}

.filter-toggle-btn.active {
    border-color: #6366f1;
    color: #6366f1;
    background: rgba(99, 102, 241, 0.08);
}

.filter-badge {
    background: #6366f1;
    color: #fff;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    font-size: 0.68rem;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
}

.chevron {
    transition: transform 0.2s;
}

.chevron.rotated {
    transform: rotate(180deg);
}

.filters-expanded {
    display: flex;
    align-items: flex-end;
    gap: 1rem;
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid var(--sa-border-subtle);
    flex-wrap: wrap;
}

.filter-group {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    min-width: 160px;
}

.filter-label {
    font-size: 0.76rem;
    font-weight: 600;
    color: var(--sa-text-muted);
}

.filter-input {
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 10px;
    padding: 0.6rem 0.85rem;
    color: var(--sa-text-primary);
    font-size: 0.85rem;
    outline: none;
}

.filter-input:focus {
    border-color: #6366f1;
}

.clear-filters-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.25);
    color: #ef4444;
    padding: 0.55rem 1rem;
    border-radius: 8px;
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.clear-filters-btn:hover {
    background: rgba(239, 68, 68, 0.18);
}

/* Slide transition */
.slide-enter-active, .slide-leave-active {
    transition: all 0.25s ease;
    overflow: hidden;
}
.slide-enter-from, .slide-leave-to {
    max-height: 0;
    opacity: 0;
    margin-top: 0;
    padding-top: 0;
}
.slide-enter-to, .slide-leave-from {
    max-height: 200px;
    opacity: 1;
}

/* Timeline */
.logs-container {
    min-height: 200px;
}

.timeline {
    display: flex;
    flex-direction: column;
    gap: 0;
}

.timeline-item {
    display: flex;
    gap: 0;
    position: relative;
    cursor: pointer;
    transition: background 0.15s;
}

.timeline-item:hover {
    background: var(--sa-surface-hover);
}

.timeline-item:hover .timeline-body {
    border-color: rgba(99, 102, 241, 0.3);
}

.timeline-indicator {
    width: 4px;
    min-height: 100%;
    border-radius: 4px;
    flex-shrink: 0;
    margin-left: 1rem;
    transition: width 0.15s;
}

.timeline-item:hover .timeline-indicator {
    width: 6px;
}

.timeline-body {
    flex: 1;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 12px;
    padding: 1rem 1.25rem;
    margin-bottom: 0.5rem;
    transition: all 0.15s;
    box-shadow: var(--sa-shadow-sm);
}

.timeline-item.expanded .timeline-body {
    border-color: rgba(99, 102, 241, 0.4);
    box-shadow: 0 4px 20px rgba(99, 102, 241, 0.1);
}

.timeline-top {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
    margin-bottom: 0.5rem;
}

.action-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.7rem;
    border-radius: 8px;
    font-size: 0.78rem;
    font-weight: 700;
    white-space: nowrap;
}

.tenant-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    color: var(--sa-text-secondary);
    font-size: 0.78rem;
    font-weight: 500;
}

.tenant-tag.platform {
    color: var(--sa-text-muted);
}

.tenant-code-mini {
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
    padding: 0.05rem 0.35rem;
    border-radius: 4px;
    font-size: 0.68rem;
    font-weight: 600;
}

.time-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    color: var(--sa-text-muted);
    font-size: 0.75rem;
    margin-right: auto;
}

.timeline-bottom {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
}

.admin-info {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
}

.admin-name {
    font-weight: 600;
    font-size: 0.82rem;
    color: var(--sa-text-primary);
}

.ip-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-family: "JetBrains Mono", monospace;
    font-size: 0.72rem;
    color: var(--sa-text-muted);
    background: var(--sa-surface-hover);
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    border: 1px solid var(--sa-border-subtle);
}

.has-details-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.72rem;
    color: #6366f1;
    cursor: pointer;
}

/* Expanded Details */
.expand-enter-active, .expand-leave-active {
    transition: all 0.25s ease;
    overflow: hidden;
}
.expand-enter-from, .expand-leave-to {
    max-height: 0;
    opacity: 0;
}
.expand-enter-to, .expand-leave-from {
    max-height: 600px;
    opacity: 1;
}

.timeline-details {
    margin-top: 0.85rem;
    padding-top: 0.85rem;
    border-top: 1px solid var(--sa-border-subtle);
}

.detail-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.75rem;
}

.detail-title {
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--sa-text-primary);
}

.detail-timestamp {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
}

.detail-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 0.65rem;
    margin-bottom: 0.85rem;
}

.detail-item {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
}

.detail-label {
    font-size: 0.72rem;
    font-weight: 600;
    color: var(--sa-text-muted);
}

.detail-value {
    font-size: 0.85rem;
    color: var(--sa-text-primary);
    font-weight: 500;
}

.detail-value.mono {
    font-family: "JetBrains Mono", monospace;
}

.detail-payload {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 10px;
    overflow: hidden;
}

.payload-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.6rem 0.85rem;
    border-bottom: 1px solid var(--sa-border-subtle);
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--sa-text-secondary);
}

.copy-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    background: transparent;
    border: 1px solid var(--sa-border);
    color: var(--sa-text-muted);
    padding: 0.2rem 0.55rem;
    border-radius: 6px;
    font-size: 0.72rem;
    cursor: pointer;
    transition: all 0.15s;
}

.copy-btn:hover {
    border-color: #6366f1;
    color: #6366f1;
}

.parsed-json {
    padding: 0.6rem 0.85rem;
}

.json-row {
    display: flex;
    align-items: flex-start;
    gap: 0.65rem;
    padding: 0.35rem 0;
    border-bottom: 1px solid var(--sa-border-subtle);
    font-size: 0.8rem;
}

.json-row:last-child {
    border-bottom: none;
}

.json-key {
    color: #6366f1;
    font-weight: 600;
    min-width: 80px;
    font-family: "JetBrains Mono", monospace;
    font-size: 0.76rem;
}

.json-value {
    color: var(--sa-text-primary);
    word-break: break-all;
}

.raw-json {
    padding: 0.75rem 0.85rem;
    margin: 0;
    font-size: 0.78rem;
    color: var(--sa-text-secondary);
    white-space: pre-wrap;
    word-break: break-all;
    font-family: "JetBrains Mono", monospace;
}

/* Loading Skeleton */
.loading-skeletons {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.skeleton-item {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 12px;
}

.skeleton-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--sa-surface-hover);
    animation: pulse 1.5s ease-in-out infinite;
}

.skeleton-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.skeleton-line {
    height: 12px;
    border-radius: 6px;
    background: var(--sa-surface-hover);
    animation: pulse 1.5s ease-in-out infinite;
}

.skeleton-line.w60 { width: 60%; }
.skeleton-line.w40 { width: 40%; }

@keyframes pulse {
    0%, 100% { opacity: 0.5; }
    50% { opacity: 1; }
}

/* Empty State */
.empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 3rem;
    text-align: center;
}

.empty-title {
    font-size: 1.1rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 1rem 0 0.3rem;
}

.empty-desc {
    font-size: 0.85rem;
    color: var(--sa-text-muted);
    margin: 0 0 1rem;
}

/* Pagination */
.pagination-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 0.5rem;
    border-top: 1px solid var(--sa-border-subtle);
}

.pagination-info {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
}

.pagination-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.page-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.45rem 0.85rem;
    border-radius: 8px;
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.page-btn:hover:not(:disabled) {
    background: var(--sa-border);
}

.page-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.page-numbers {
    display: flex;
    align-items: center;
    gap: 0.25rem;
}

.page-num {
    width: 32px;
    height: 32px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    border: 1px solid transparent;
    background: transparent;
    color: var(--sa-text-secondary);
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.page-num:hover {
    background: var(--sa-surface-hover);
}

.page-num.active {
    background: #6366f1;
    color: #fff;
    border-color: #6366f1;
}

.page-dots {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
    padding: 0 0.25rem;
}

/* Responsive */
@media (max-width: 768px) {
    .view-header {
        flex-direction: column;
        align-items: stretch;
    }

    .stats-row {
        grid-template-columns: 1fr 1fr;
    }

    .stat-card.wide {
        grid-column: span 2;
    }

    .filters-main-row {
        flex-direction: column;
        align-items: stretch;
    }

    .quick-action-filter {
        min-width: auto;
    }

    .filters-expanded {
        flex-direction: column;
    }

    .filter-group {
        min-width: auto;
        width: 100%;
    }

    .timeline-top {
        flex-direction: column;
        align-items: flex-start;
    }

    .time-tag {
        margin-right: 0;
    }

    .pagination-footer {
        flex-direction: column;
        gap: 0.75rem;
        align-items: center;
    }
}
</style>
