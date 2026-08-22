<script setup>
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { superAdminApi } from "../services/superAdminApi";
import { useSuperAdminAuthStore } from "../stores/superAdminAuthStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    Store,
    Users,
    TrendingUp,
    ShieldAlert,
    CheckCircle2,
    PlusCircle,
    SlidersHorizontal,
    FileText,
    ArrowUpRight,
    Sparkles,
    ShoppingBag,
    HeartPulse,
    Scissors,
    Utensils,
    ExternalLink,
    Clock
} from "lucide-vue-next";

const router = useRouter();
const authStore = useSuperAdminAuthStore();
const toastStore = useToastStore();

const loading = ref(true);
const stats = ref({
    totalTenants: 0,
    activeTenants: 0,
    suspendedTenants: 0,
    totalUsers: 0,
    totalProducts: 0,
    totalOrders: 0,
    signupsLast30Days: 0,
    businessTypeBreakdown: [],
    recentTenants: []
});

const loadStats = async () => {
    loading.value = true;
    try {
        const res = await superAdminApi.getOverviewStats();
        stats.value = res.data;
    } catch (e) {
        toastStore.addErrorToast("فشل تحميل إحصائيات المنصة");
    } finally {
        loading.value = false;
    }
};

const handleImpersonate = async (tenantId) => {
    try {
        await authStore.impersonateTenant(tenantId, router);
    } catch (e) {
        toastStore.addErrorToast("تعذر الدخول للمتجر المطلوب");
    }
};

onMounted(() => {
    loadStats();
});
</script>

<template>
    <div class="dashboard-container">
        <!-- Welcome Hero Banner -->
        <div class="hero-banner">
            <div class="hero-content">
                <div class="hero-tag">
                    <Sparkles class="w-4 h-4 text-indigo-500" />
                    <span>{{ $t('superadmin.title') }}</span>
                </div>
                <h1 class="hero-title">{{ $t('superadmin.dashboard') }}</h1>
                <p class="hero-desc">
                    {{ $t('superadmin.subtitle') }}
                </p>
            </div>
            <div class="hero-actions">
                <router-link to="/admin/tenants/create" class="hero-btn primary">
                    <PlusCircle class="w-5 h-5" />
                    <span>{{ $t('superadmin.createTenant') }}</span>
                </router-link>
                <router-link to="/admin/tenants" class="hero-btn secondary">
                    <Store class="w-5 h-5" />
                    <span>{{ $t('superadmin.tenants') }}</span>
                </router-link>
            </div>
        </div>

        <!-- Metric KPI Cards -->
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="metric-header">
                    <span class="metric-title">{{ $t('superadmin.totalTenants') }}</span>
                    <div class="metric-icon-box bg-blue">
                        <Store class="w-5 h-5 text-blue-500" />
                    </div>
                </div>
                <div class="metric-value">{{ stats.totalTenants }}</div>
                <div class="metric-footer">
                    <span class="badge-growth">+{{ stats.signupsLast30Days }}</span>
                    <span class="metric-sub">{{ $t('reports.thisMonth') }}</span>
                </div>
            </div>

            <div class="metric-card">
                <div class="metric-header">
                    <span class="metric-title">{{ $t('superadmin.activeTenants') }}</span>
                    <div class="metric-icon-box bg-green">
                        <CheckCircle2 class="w-5 h-5 text-emerald-500" />
                    </div>
                </div>
                <div class="metric-value text-emerald-600 dark:text-emerald-400">{{ stats.activeTenants }}</div>
                <div class="metric-footer">
                    <span class="metric-sub">{{ $t('common.status') }}</span>
                </div>
            </div>

            <div class="metric-card">
                <div class="metric-header">
                    <span class="metric-title">{{ $t('superadmin.suspendedTenants') }}</span>
                    <div class="metric-icon-box bg-red">
                        <ShieldAlert class="w-5 h-5 text-rose-500" />
                    </div>
                </div>
                <div class="metric-value" :class="stats.suspendedTenants > 0 ? 'text-rose-500' : 'text-slate-400'">
                    {{ stats.suspendedTenants }}
                </div>
                <div class="metric-footer">
                    <span class="metric-sub">{{ $t('common.inactive') }}</span>
                </div>
            </div>

            <div class="metric-card">
                <div class="metric-header">
                    <span class="metric-title">{{ $t('superadmin.totalUsers') }}</span>
                    <div class="metric-icon-box bg-purple">
                        <Users class="w-5 h-5 text-indigo-500" />
                    </div>
                </div>
                <div class="metric-value">{{ stats.totalUsers }}</div>
                <div class="metric-footer">
                    <span class="metric-sub">{{ $t('users.title') }}</span>
                </div>
            </div>
        </div>

        <!-- Section Grid: Charts & Activity -->
        <div class="dashboard-grid">
            <!-- Business Type Distribution -->
            <div class="dash-card">
                <div class="card-header">
                    <div class="card-title-group">
                        <SlidersHorizontal class="w-5 h-5 text-indigo-500" />
                        <h2 class="card-title">توزيع الأنشطة التجارية للمتاجر</h2>
                    </div>
                    <router-link to="/admin/presets" class="card-link">
                        <span>إدارة الباقات</span>
                        <ArrowUpRight class="w-4 h-4" />
                    </router-link>
                </div>

                <div class="breakdown-list">
                    <div
                        v-for="item in stats.businessTypeBreakdown"
                        :key="item.businessType"
                        class="breakdown-item"
                    >
                        <div class="breakdown-info">
                            <span class="type-color-dot" :style="{ backgroundColor: item.color || '#3b82f6' }"></span>
                            <span class="type-name">{{ item.displayName }}</span>
                            <span class="type-count">{{ item.count }} متجر</span>
                        </div>
                        <div class="progress-bar-bg">
                            <div
                                class="progress-bar-fill"
                                :style="{
                                    width: stats.totalTenants ? `${(item.count / stats.totalTenants) * 100}%` : '0%',
                                    backgroundColor: item.color || '#3b82f6'
                                }"
                            ></div>
                        </div>
                    </div>

                    <div v-if="!stats.businessTypeBreakdown?.length" class="empty-state">
                        لا توجد بيانات متاحة حالياً
                    </div>
                </div>
            </div>

            <!-- Recent Stores Table -->
            <div class="dash-card">
                <div class="card-header">
                    <div class="card-title-group">
                        <Clock class="w-5 h-5 text-blue-500" />
                        <h2 class="card-title">أحدث المتاجر المنضمة</h2>
                    </div>
                    <router-link to="/admin/tenants" class="card-link">
                        <span>عرض الكل ({{ stats.totalTenants }})</span>
                        <ArrowUpRight class="w-4 h-4" />
                    </router-link>
                </div>

                <div class="table-wrapper">
                    <table class="recent-table">
                        <thead>
                            <tr>
                                <th>اسم المتجر</th>
                                <th>النوع</th>
                                <th>الحالة</th>
                                <th>إجراء</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="tenant in stats.recentTenants" :key="tenant.id">
                                <td>
                                    <div class="tenant-cell">
                                        <div class="tenant-avatar">
                                            {{ tenant.name?.charAt(0) || 'M' }}
                                        </div>
                                        <div class="tenant-info">
                                            <span class="tenant-name">{{ tenant.name }}</span>
                                            <span class="tenant-code">{{ tenant.code }}</span>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <span class="badge-type">{{ tenant.businessType }}</span>
                                </td>
                                <td>
                                    <span :class="tenant.isActive ? 'badge-active' : 'badge-suspended'">
                                        {{ tenant.isActive ? 'نشط' : 'موقوف' }}
                                    </span>
                                </td>
                                <td>
                                    <div class="table-actions">
                                        <router-link
                                            :to="`/admin/tenants/${tenant.id}`"
                                            class="action-btn"
                                            title="عرض التفاصيل والموديولات"
                                        >
                                            إدارة
                                        </router-link>
                                        <button
                                            v-if="tenant.isActive"
                                            class="action-btn impersonate"
                                            @click="handleImpersonate(tenant.id)"
                                            title="الدخول للمتجر"
                                        >
                                            <ExternalLink class="w-3.5 h-3.5" />
                                            <span>دخول</span>
                                        </button>
                                    </div>
                                </td>
                            </tr>

                            <tr v-if="!stats.recentTenants?.length">
                                <td colspan="4" class="empty-state">
                                    لا توجد متاجر مضافة بعد.
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.dashboard-container {
    display: flex;
    flex-direction: column;
    gap: 2rem;
}

/* Hero Banner */
.hero-banner {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 20px;
    padding: 2rem 2.5rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2rem;
    box-shadow: var(--sa-shadow-md);
}

.hero-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--sa-accent-light);
    border: 1px solid var(--sa-border);
    color: var(--sa-accent-text);
    padding: 0.35rem 0.85rem;
    border-radius: 9999px;
    font-size: 0.78rem;
    font-weight: 600;
    margin-bottom: 0.75rem;
}

.hero-title {
    font-size: 1.6rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0 0 0.5rem;
}

.hero-desc {
    font-size: 0.92rem;
    color: var(--sa-text-muted);
    margin: 0;
    max-width: 600px;
    line-height: 1.6;
}

.hero-actions {
    display: flex;
    gap: 1rem;
    flex-shrink: 0;
}

.hero-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.75rem 1.25rem;
    border-radius: 12px;
    font-size: 0.92rem;
    font-weight: 600;
    text-decoration: none;
    transition: all 0.2s ease;
}

.hero-btn.primary {
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    color: #fff;
    box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
}

.hero-btn.primary:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(99, 102, 241, 0.5);
}

.hero-btn.secondary {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-primary);
}

.hero-btn.secondary:hover {
    background: var(--sa-border);
}

/* Metrics Grid */
.metrics-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1.25rem;
}

.metric-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    padding: 1.5rem;
    box-shadow: var(--sa-shadow-sm);
}

.metric-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.75rem;
}

.metric-title {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--sa-text-muted);
}

.metric-icon-box {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.bg-blue { background: rgba(59, 130, 246, 0.12); }
.bg-green { background: rgba(16, 185, 129, 0.12); }
.bg-red { background: rgba(244, 63, 94, 0.12); }
.bg-purple { background: rgba(99, 102, 241, 0.12); }

.metric-value {
    font-size: 2rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin-bottom: 0.5rem;
    line-height: 1;
}

.metric-footer {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.78rem;
}

.badge-growth {
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
    font-weight: 600;
}

.metric-sub {
    color: var(--sa-text-muted);
}

/* Dashboard Grid */
.dashboard-grid {
    display: grid;
    grid-template-columns: 1fr 1.3fr;
    gap: 1.5rem;
}

@media (max-width: 1024px) {
    .dashboard-grid {
        grid-template-columns: 1fr;
    }
}

.dash-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 18px;
    padding: 1.5rem;
    box-shadow: var(--sa-shadow-sm);
}

.card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.5rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid var(--sa-border-subtle);
}

.card-title-group {
    display: flex;
    align-items: center;
    gap: 0.65rem;
}

.card-title {
    font-size: 1.05rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0;
}

.card-link {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    color: #6366f1;
    text-decoration: none;
    font-size: 0.82rem;
    font-weight: 600;
}

.card-link:hover {
    color: #4f46e5;
}

/* Breakdown List */
.breakdown-list {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.breakdown-item {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
}

.breakdown-info {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.88rem;
}

.type-color-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-left: 0.5rem;
}

.type-name {
    flex: 1;
    font-weight: 500;
    color: var(--sa-text-primary);
}

.type-count {
    font-weight: 700;
    color: var(--sa-text-muted);
}

.progress-bar-bg {
    width: 100%;
    height: 8px;
    background: var(--sa-surface-hover);
    border-radius: 9999px;
    overflow: hidden;
}

.progress-bar-fill {
    height: 100%;
    border-radius: 9999px;
    transition: width 0.5s ease;
}

/* Recent Table */
.table-wrapper {
    overflow-x: auto;
}

.recent-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
}

.recent-table th {
    text-align: right;
    padding: 0.65rem 0.75rem;
    color: var(--sa-text-muted);
    font-weight: 600;
    border-bottom: 1px solid var(--sa-border);
}

.recent-table td {
    padding: 0.85rem 0.75rem;
    border-bottom: 1px solid var(--sa-border-subtle);
}

.tenant-cell {
    display: flex;
    align-items: center;
    gap: 0.65rem;
}

.tenant-avatar {
    width: 32px;
    height: 32px;
    background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.82rem;
    color: #fff;
}

.tenant-name {
    display: block;
    font-weight: 600;
    color: var(--sa-text-primary);
}

.tenant-code {
    display: block;
    font-size: 0.72rem;
    color: var(--sa-text-muted);
}

.badge-type {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    padding: 0.25rem 0.55rem;
    border-radius: 6px;
    font-size: 0.76rem;
    color: var(--sa-text-secondary);
}

.badge-active {
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
    padding: 0.25rem 0.55rem;
    border-radius: 6px;
    font-size: 0.76rem;
    font-weight: 600;
}

.badge-suspended {
    background: rgba(239, 68, 68, 0.12);
    color: #dc2626;
    padding: 0.25rem 0.55rem;
    border-radius: 6px;
    font-size: 0.76rem;
    font-weight: 600;
}

.table-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
}

.action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.35rem 0.65rem;
    border-radius: 6px;
    font-size: 0.78rem;
    text-decoration: none;
    cursor: pointer;
    transition: all 0.15s;
}

.action-btn:hover {
    background: var(--sa-border);
    color: var(--sa-text-primary);
}

.action-btn.impersonate {
    background: var(--sa-accent-light);
    border-color: rgba(99, 102, 241, 0.3);
    color: var(--sa-accent-text);
}

.action-btn.impersonate:hover {
    background: rgba(99, 102, 241, 0.25);
}

.empty-state {
    text-align: center;
    padding: 2rem;
    color: var(--sa-text-muted);
    font-size: 0.85rem;
}

@media (max-width: 768px) {
    .dashboard-container {
        gap: 1.25rem;
    }

    .hero-banner {
        padding: 1.25rem;
        flex-direction: column;
        align-items: stretch;
        gap: 1.25rem;
    }

    .hero-title {
        font-size: 1.3rem;
    }

    .hero-actions {
        flex-direction: column;
        gap: 0.6rem;
    }

    .hero-btn {
        justify-content: center;
        width: 100%;
    }

    .metrics-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 0.75rem;
    }

    .metric-card {
        padding: 1rem;
    }

    .metric-value {
        font-size: 1.5rem;
    }

    .dash-card {
        padding: 1rem;
    }

    .table-wrapper {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }
}

@media (max-width: 480px) {
    .metrics-grid {
        grid-template-columns: 1fr;
    }
}
</style>
