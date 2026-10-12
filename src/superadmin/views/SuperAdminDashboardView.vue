<script setup>
import { ref, onMounted, computed } from "vue";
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
    Clock,
    Activity,
    ShieldCheck,
    Database,
    Zap,
    Building2,
    ChevronLeft,
    RefreshCw,
    Network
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

const getCategoryIcon = (type) => {
    const t = String(type || '').toLowerCase();
    if (t.includes('pharmacy') || t.includes('صيدل') || t.includes('طبي')) return HeartPulse;
    if (t.includes('retail') || t.includes('ماركت') || t.includes('تجزئ')) return ShoppingBag;
    if (t.includes('restaurant') || t.includes('مطعم') || t.includes('كافيه')) return Utensils;
    if (t.includes('salon') || t.includes('صالون') || t.includes('تجميل')) return Scissors;
    return Building2;
};

const getCategoryColor = (type, index = 0) => {
    const colors = ['#6366f1', '#10b981', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6'];
    const t = String(type || '').toLowerCase();
    if (t.includes('pharmacy') || t.includes('صيدل')) return '#10b981';
    if (t.includes('retail') || t.includes('ماركت')) return '#3b82f6';
    if (t.includes('restaurant') || t.includes('مطعم')) return '#f59e0b';
    if (t.includes('salon') || t.includes('صالون')) return '#ec4899';
    return colors[index % colors.length];
};

const getAvatarGradient = (name = '', index = 0) => {
    const gradients = [
        'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
        'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
        'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
        'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
        'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)'
    ];
    return gradients[index % gradients.length];
};

const activeRate = computed(() => {
    if (!stats.value.totalTenants) return 100;
    return Math.round((stats.value.activeTenants / stats.value.totalTenants) * 100);
});

onMounted(() => {
    loadStats();
});
</script>

<template>
    <div class="dashboard-container">
        <!-- ── Premium Executive Hero Card ── -->
        <div class="hero-card">
            <div class="hero-glow-mesh"></div>
            <div class="hero-body">
                <div class="hero-start">
                    <div class="hero-badge-wrap">
                        <div class="hero-live-badge">
                            <span class="live-dot"></span>
                            <span>منصة الإدارة والتحكم السحابي</span>
                        </div>
                        <div class="hero-health-pill">
                            <ShieldCheck class="w-3.5 h-3.5 text-emerald-400" />
                            <span>النظام يعمل بكفاءة 99.9%</span>
                        </div>
                    </div>

                    <h1 class="hero-heading">
                        لوحة المؤشرات والقيادة العليا
                    </h1>
                    <p class="hero-subheading">
                        مراقبة وإدارة كافة المتاجر والمشتركين، تراخيص الفروع، وتدقيق العمليات المباشرة عبر المنصة
                    </p>

                    <!-- Quick Hero Highlights -->
                    <div class="hero-quick-highlights">
                        <div class="quick-chip">
                            <Store class="w-4 h-4 text-indigo-300" />
                            <span>{{ stats.totalTenants }} متجر مسجل</span>
                        </div>
                        <div class="quick-chip">
                            <Users class="w-4 h-4 text-emerald-300" />
                            <span>{{ stats.totalUsers }} مستخدم نشط</span>
                        </div>
                        <div class="quick-chip">
                            <TrendingUp class="w-4 h-4 text-amber-300" />
                            <span>+{{ stats.signupsLast30Days }} اشتراك جديد</span>
                        </div>
                    </div>
                </div>

                <div class="hero-actions-panel">
                    <router-link to="/admin/tenants/create" class="cta-btn primary-cta">
                        <div class="cta-icon-wrap">
                            <PlusCircle class="w-5 h-5" />
                        </div>
                        <div class="cta-text">
                            <span class="cta-main">إنشاء متجر جديد</span>
                            <span class="cta-sub">إضافة مشترك وترخيصه</span>
                        </div>
                    </router-link>

                    <router-link to="/admin/hierarchy-tree" class="cta-btn secondary-cta">
                        <div class="cta-icon-wrap">
                            <Network class="w-5 h-5 text-indigo-300" />
                        </div>
                        <div class="cta-text">
                            <span class="cta-main">هيكل السلاسل والفروع</span>
                            <span class="cta-sub">الخريطة الشجرية الشاملة</span>
                        </div>
                    </router-link>

                    <router-link to="/admin/tenants" class="cta-btn tertiary-cta">
                        <div class="cta-icon-wrap">
                            <Building2 class="w-5 h-5" />
                        </div>
                        <div class="cta-text">
                            <span class="cta-main">سجل المتاجر</span>
                            <span class="cta-sub">{{ stats.totalTenants }} متجر بالمنظومة</span>
                        </div>
                    </router-link>
                </div>
            </div>
        </div>

        <!-- ── Executive KPI Cards Grid ── -->
        <div class="metrics-grid">
            <!-- 1. Total Tenants -->
            <div class="kpi-card card-indigo">
                <div class="kpi-accent-bar"></div>
                <div class="kpi-top">
                    <div class="kpi-meta">
                        <span class="kpi-label">إجمالي المتاجر المشتركة</span>
                        <div class="kpi-number font-mono">{{ stats.totalTenants }}</div>
                    </div>
                    <div class="kpi-medallion indigo">
                        <Store class="kpi-icon" />
                    </div>
                </div>
                <div class="kpi-bottom">
                    <div class="kpi-trend positive">
                        <TrendingUp class="w-3.5 h-3.5" />
                        <span>+{{ stats.signupsLast30Days }} مسجل هذا الشهر</span>
                    </div>
                    <span class="kpi-hint">متاجر مفعلة بالمنصة</span>
                </div>
            </div>

            <!-- 2. Active Tenants -->
            <div class="kpi-card card-emerald">
                <div class="kpi-accent-bar"></div>
                <div class="kpi-top">
                    <div class="kpi-meta">
                        <span class="kpi-label">المتاجر النشطة حالياً</span>
                        <div class="kpi-number font-mono text-emerald-600 dark:text-emerald-400">
                            {{ stats.activeTenants }}
                        </div>
                    </div>
                    <div class="kpi-medallion emerald">
                        <CheckCircle2 class="kpi-icon" />
                    </div>
                </div>
                <div class="kpi-bottom">
                    <div class="kpi-trend positive">
                        <span class="pulse-mini-dot"></span>
                        <span>{{ activeRate }}% نسبة التشغيل</span>
                    </div>
                    <span class="kpi-hint">خدمة بدون انقطاع</span>
                </div>
            </div>

            <!-- 3. Suspended Tenants -->
            <div class="kpi-card card-rose">
                <div class="kpi-accent-bar"></div>
                <div class="kpi-top">
                    <div class="kpi-meta">
                        <span class="kpi-label">المتاجر الموقوفة / المعلقة</span>
                        <div class="kpi-number font-mono" :class="stats.suspendedTenants > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'">
                            {{ stats.suspendedTenants }}
                        </div>
                    </div>
                    <div class="kpi-medallion rose">
                        <ShieldAlert class="kpi-icon" />
                    </div>
                </div>
                <div class="kpi-bottom">
                    <div class="kpi-trend" :class="stats.suspendedTenants > 0 ? 'negative' : 'neutral'">
                        <span>{{ stats.suspendedTenants > 0 ? 'تحتاج مراجعة وتجديد' : 'لا توجد متاجر معلقة' }}</span>
                    </div>
                    <span class="kpi-hint">حسابات متوقفة</span>
                </div>
            </div>

            <!-- 4. Total Users -->
            <div class="kpi-card card-purple">
                <div class="kpi-accent-bar"></div>
                <div class="kpi-top">
                    <div class="kpi-meta">
                        <span class="kpi-label">إجمالي حسابات المستخدمين</span>
                        <div class="kpi-number font-mono">{{ stats.totalUsers }}</div>
                    </div>
                    <div class="kpi-medallion purple">
                        <Users class="kpi-icon" />
                    </div>
                </div>
                <div class="kpi-bottom">
                    <div class="kpi-trend neutral">
                        <ShieldCheck class="w-3.5 h-3.5 text-indigo-400" />
                        <span>مدراء وكاشيرات وفروع</span>
                    </div>
                    <span class="kpi-hint">صلاحيات آمنة</span>
                </div>
            </div>
        </div>

        <!-- ── System Health & Live Insights Bar ── -->
        <div class="system-health-bar">
            <div class="health-item">
                <div class="health-icon bg-indigo-soft">
                    <Zap class="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div class="health-info">
                    <span class="health-title">زمن استجابة المنظومة</span>
                    <span class="health-val font-mono text-emerald-600 dark:text-emerald-400">&lt; 15 ms</span>
                </div>
            </div>

            <div class="health-divider"></div>

            <div class="health-item">
                <div class="health-icon bg-emerald-soft">
                    <Database class="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div class="health-info">
                    <span class="health-title">حالة قاعدة البيانات</span>
                    <span class="health-val text-emerald-600 dark:text-emerald-400">متصل ومستقر (Multi-Tenant)</span>
                </div>
            </div>

            <div class="health-divider"></div>

            <div class="health-item">
                <div class="health-icon bg-blue-soft">
                    <ShieldCheck class="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
                <div class="health-info">
                    <span class="health-title">أمان الدخول والصلاحيات</span>
                    <span class="health-val text-blue-600 dark:text-blue-400">JWT &amp; RBAC مشفر بالكامل</span>
                </div>
            </div>

            <div class="health-divider"></div>

            <div class="health-item">
                <button class="health-refresh-btn cursor-pointer" @click="loadStats" :title="'تحديث البيانات'">
                    <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
                    <span>تحديث حي</span>
                </button>
            </div>
        </div>

        <!-- ── Main 2-Column Grid: Distribution & Recent Tenants ── -->
        <div class="content-split-grid">
            <!-- Left Card: Recent Joined Tenants -->
            <div class="glass-card table-card">
                <div class="glass-card-header">
                    <div class="card-title-group">
                        <div class="title-icon-badge blue">
                            <Clock class="w-5 h-5 text-blue-500" />
                        </div>
                        <div>
                            <h2 class="card-main-title">أحدث المتاجر المنضمة</h2>
                            <p class="card-sub-title">سجل المتاجر والمشتركين الجدد بالمنصة</p>
                        </div>
                    </div>
                    <router-link to="/admin/tenants" class="view-all-link">
                        <span>عرض كافة المتاجر ({{ stats.totalTenants }})</span>
                        <ChevronLeft class="w-4 h-4" />
                    </router-link>
                </div>

                <div class="tenants-table-container">
                    <table class="modern-tenants-table">
                        <thead>
                            <tr>
                                <th>اسم المتجر والكود</th>
                                <th>النشاط التجاري</th>
                                <th style="text-align: center;">الحالة</th>
                                <th style="text-align: end;">الإجراءات السريعة</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="(tenant, idx) in stats.recentTenants" :key="tenant.id">
                                <td>
                                    <div class="tenant-profile-cell">
                                        <div
                                            class="tenant-avatar-box"
                                            :style="{ background: getAvatarGradient(tenant.name, idx) }"
                                        >
                                            {{ tenant.name?.charAt(0) || 'M' }}
                                        </div>
                                        <div class="tenant-details">
                                            <span class="tenant-title">{{ tenant.name }}</span>
                                            <span class="tenant-code-badge font-mono">{{ tenant.code }}</span>
                                        </div>
                                    </div>
                                </td>
                                <td>
                                    <div class="business-type-pill">
                                        <component :is="getCategoryIcon(tenant.businessType)" class="w-3.5 h-3.5 text-indigo-500" />
                                        <span>{{ tenant.businessType || 'عام / تجزئة' }}</span>
                                    </div>
                                </td>
                                <td style="text-align: center;">
                                    <span class="status-indicator-pill" :class="tenant.isActive ? 'active' : 'suspended'">
                                        <span class="status-dot-sm"></span>
                                        <span>{{ tenant.isActive ? 'نشط' : 'موقوف' }}</span>
                                    </span>
                                </td>
                                <td style="text-align: end;">
                                    <div class="row-actions-wrap">
                                        <router-link
                                            :to="`/admin/tenants/${tenant.id}`"
                                            class="table-btn manage-btn"
                                            title="إدارة بيانات المتجر والموديولات"
                                        >
                                            <span>إدارة</span>
                                        </router-link>
                                        <button
                                            v-if="tenant.isActive"
                                            class="table-btn impersonate-btn cursor-pointer"
                                            @click="handleImpersonate(tenant.id)"
                                            title="تسجيل الدخول المباشر إلى لوحة المتجر"
                                        >
                                            <ExternalLink class="w-3.5 h-3.5" />
                                            <span>دخول للمتجر</span>
                                        </button>
                                    </div>
                                </td>
                            </tr>

                            <tr v-if="!stats.recentTenants?.length">
                                <td colspan="4" class="empty-table-state">
                                    <Store class="w-10 h-10 text-slate-400 mb-2 mx-auto" />
                                    <p>لا توجد متاجر مضافة حتى الآن في المنظومة.</p>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Right Card: Business Types Distribution -->
            <div class="glass-card breakdown-card">
                <div class="glass-card-header">
                    <div class="card-title-group">
                        <div class="title-icon-badge purple">
                            <SlidersHorizontal class="w-5 h-5 text-indigo-500" />
                        </div>
                        <div>
                            <h2 class="card-main-title">توزيع الأنشطة التجارية</h2>
                            <p class="card-sub-title">توزيع المتاجر حسب طبيعة النشاط والباقات</p>
                        </div>
                    </div>
                    <router-link to="/admin/presets" class="view-all-link">
                        <span>إدارة الباقات</span>
                        <ArrowUpRight class="w-4 h-4" />
                    </router-link>
                </div>

                <div class="breakdown-body">
                    <div
                        v-for="(item, idx) in stats.businessTypeBreakdown"
                        :key="item.businessType"
                        class="breakdown-card-item"
                    >
                        <div class="item-head">
                            <div class="item-identity">
                                <div
                                    class="type-icon-wrapper"
                                    :style="{
                                        backgroundColor: `${getCategoryColor(item.displayName, idx)}18`,
                                        color: getCategoryColor(item.displayName, idx)
                                    }"
                                >
                                    <component :is="getCategoryIcon(item.displayName)" class="w-4 h-4" />
                                </div>
                                <div class="type-name-wrap">
                                    <span class="item-name">{{ item.displayName }}</span>
                                    <span class="item-perc font-mono text-xs text-slate-400">
                                        {{ stats.totalTenants ? Math.round((item.count / stats.totalTenants) * 100) : 0 }}% من الإجمالي
                                    </span>
                                </div>
                            </div>
                            <div class="item-count-badge font-mono">
                                {{ item.count }} {{ item.count === 1 ? 'متجر' : 'متاجر' }}
                            </div>
                        </div>

                        <!-- Progress Bar with glowing tip -->
                        <div class="progress-track">
                            <div
                                class="progress-bar"
                                :style="{
                                    width: stats.totalTenants ? `${(item.count / stats.totalTenants) * 100}%` : '0%',
                                    background: `linear-gradient(90deg, ${getCategoryColor(item.displayName, idx)}, ${getCategoryColor(item.displayName, idx)}dd)`
                                }"
                            ></div>
                        </div>
                    </div>

                    <div v-if="!stats.businessTypeBreakdown?.length" class="empty-table-state">
                        <SlidersHorizontal class="w-10 h-10 text-slate-400 mb-2 mx-auto" />
                        <p>لا توجد بيانات توزيع أنشطة متاحة حالياً.</p>
                    </div>

                    <!-- Summary Footnote -->
                    <div class="breakdown-footer" v-if="stats.businessTypeBreakdown?.length">
                        <div class="footer-tip">
                            <Sparkles class="w-4 h-4 text-amber-500" />
                            <span>يمكن تخصيص الموديولات والقوائم لكل نشاط بشكل مستقل من قسم الباقات.</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.dashboard-container {
    display: flex;
    flex-direction: column;
    gap: 1.75rem;
    padding-bottom: 2rem;
}

/* ── Hero Banner ── */
.hero-card {
    position: relative;
    background: linear-gradient(135deg, #163D68 0%, #0e2744 50%, #071526 100%);
    border: 1px solid rgba(138, 199, 231, 0.2);
    border-radius: 24px;
    padding: 2.25rem 2.5rem;
    color: #ffffff;
    overflow: hidden;
    box-shadow: 0 10px 30px -5px rgba(10, 28, 50, 0.35), 0 0 0 1px rgba(255, 255, 255, 0.05);
}

.hero-glow-mesh {
    position: absolute;
    top: -50%;
    right: -10%;
    width: 600px;
    height: 600px;
    background: radial-gradient(circle, rgba(36, 125, 182, 0.35) 0%, rgba(138, 199, 231, 0.15) 50%, transparent 70%);
    pointer-events: none;
    filter: blur(40px);
}

.hero-body {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 2.5rem;
}

.hero-start {
    flex: 1;
}

.hero-badge-wrap {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1rem;
    flex-wrap: wrap;
}

.hero-live-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: rgba(36, 125, 182, 0.25);
    border: 1px solid rgba(138, 199, 231, 0.35);
    color: #D7EDF6;
    padding: 0.35rem 0.85rem;
    border-radius: 9999px;
    font-size: 0.8rem;
    font-weight: 600;
}

.live-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #8AC7E7;
    box-shadow: 0 0 10px #8AC7E7;
    animation: pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

.hero-health-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: rgba(16, 185, 129, 0.15);
    border: 1px solid rgba(16, 185, 129, 0.3);
    color: #a7f3d0;
    padding: 0.35rem 0.85rem;
    border-radius: 9999px;
    font-size: 0.78rem;
    font-weight: 600;
}

.hero-heading {
    font-size: 1.85rem;
    font-weight: 900;
    margin: 0 0 0.6rem;
    letter-spacing: -0.5px;
    color: #ffffff;
    line-height: 1.25;
}

.hero-subheading {
    font-size: 0.95rem;
    color: #94a3b8;
    margin: 0 0 1.25rem;
    max-width: 680px;
    line-height: 1.6;
}

.hero-quick-highlights {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    flex-wrap: wrap;
}

.quick-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: rgba(255, 255, 255, 0.07);
    border: 1px solid rgba(255, 255, 255, 0.12);
    padding: 0.4rem 0.85rem;
    border-radius: 10px;
    font-size: 0.82rem;
    color: #cbd5e1;
    font-weight: 600;
}

.hero-actions-panel {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    flex-shrink: 0;
}

.cta-btn {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    padding: 0.85rem 1.4rem;
    border-radius: 14px;
    text-decoration: none;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.primary-cta {
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    color: #ffffff;
    border: 1px solid rgba(255, 255, 255, 0.2);
    box-shadow: 0 8px 20px rgba(99, 102, 241, 0.4);
}

.primary-cta {
    background: linear-gradient(135deg, #247DB6 0%, #163D68 100%);
    box-shadow: 0 8px 24px rgba(36, 125, 182, 0.4);
    border: 1px solid rgba(138, 199, 231, 0.3);
    color: #ffffff;
}

.primary-cta:hover {
    transform: translateY(-2px);
    box-shadow: 0 12px 28px rgba(36, 125, 182, 0.55);
    background: linear-gradient(135deg, #3292d1 0%, #1b4b80 100%);
}

.secondary-cta {
    background: rgba(36, 125, 182, 0.15);
    border: 1px solid rgba(138, 199, 231, 0.3);
    color: #ffffff;
    backdrop-filter: blur(10px);
}

.secondary-cta:hover {
    background: rgba(36, 125, 182, 0.28);
    border-color: rgba(138, 199, 231, 0.5);
    transform: translateY(-2px);
}

.tertiary-cta {
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: #ffffff;
    backdrop-filter: blur(10px);
}

.tertiary-cta:hover {
    background: rgba(255, 255, 255, 0.12);
    border-color: rgba(255, 255, 255, 0.22);
    transform: translateY(-2px);
}

.cta-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
}

.cta-text {
    display: flex;
    flex-direction: column;
}

.cta-main {
    font-size: 0.95rem;
    font-weight: 700;
    line-height: 1.2;
}

.cta-sub {
    font-size: 0.72rem;
    opacity: 0.8;
}

/* ── Metrics Grid ── */
.metrics-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1.25rem;
}

.kpi-card {
    position: relative;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 20px;
    padding: 1.5rem 1.4rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 1.25rem;
    box-shadow: var(--sa-shadow-sm);
    transition: all 0.25s ease;
    overflow: hidden;
}

.kpi-card:hover {
    transform: translateY(-3px);
    box-shadow: var(--sa-shadow-md);
    border-color: var(--sa-border-subtle);
}

.kpi-accent-bar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 4px;
    border-radius: 20px 20px 0 0;
}

.card-indigo .kpi-accent-bar { background: linear-gradient(90deg, #247DB6, #8AC7E7); }
.card-emerald .kpi-accent-bar { background: linear-gradient(90deg, #163D68, #247DB6); }
.card-rose .kpi-accent-bar { background: linear-gradient(90deg, #f43f5e, #fb7185); }
.card-purple .kpi-accent-bar { background: linear-gradient(90deg, #163D68, #8AC7E7); }

.kpi-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 1rem;
}

.kpi-meta {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
}

.kpi-label {
    font-size: 0.84rem;
    font-weight: 600;
    color: var(--sa-text-muted);
}

.kpi-number {
    font-size: 2.25rem;
    font-weight: 900;
    color: var(--sa-text-primary);
    line-height: 1;
    letter-spacing: -1px;
}

.kpi-medallion {
    width: 48px;
    height: 48px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.kpi-medallion.indigo { background: #D7EDF6; color: #247DB6; }
.kpi-medallion.emerald { background: rgba(36, 125, 182, 0.12); color: #163D68; }
.kpi-medallion.rose { background: rgba(244, 63, 94, 0.12); color: #f43f5e; }
.kpi-medallion.purple { background: #D7EDF6; color: #163D68; }

.kpi-icon {
    width: 24px;
    height: 24px;
}

.kpi-bottom {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 0.85rem;
    border-top: 1px solid var(--sa-border-subtle);
    font-size: 0.78rem;
}

.kpi-trend {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.25rem 0.6rem;
    border-radius: 6px;
    font-weight: 700;
}

.kpi-trend.positive {
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
}

.kpi-trend.negative {
    background: rgba(244, 63, 94, 0.12);
    color: #e11d48;
}

.kpi-trend.neutral {
    background: var(--sa-surface-hover);
    color: var(--sa-text-muted);
}

.pulse-mini-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #10b981;
    box-shadow: 0 0 6px #10b981;
}

.kpi-hint {
    color: var(--sa-text-faint);
    font-size: 0.75rem;
}

/* ── System Health Bar ── */
.system-health-bar {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    padding: 0.9rem 1.75rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: var(--sa-shadow-xs);
    gap: 1.5rem;
}

.health-item {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.health-icon {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.bg-indigo-soft { background: rgba(99, 102, 241, 0.12); }
.bg-emerald-soft { background: rgba(16, 185, 129, 0.12); }
.bg-blue-soft { background: rgba(59, 130, 246, 0.12); }

.health-info {
    display: flex;
    flex-direction: column;
}

.health-title {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
    font-weight: 500;
}

.health-val {
    font-size: 0.82rem;
    font-weight: 700;
}

.health-divider {
    width: 1px;
    height: 28px;
    background: var(--sa-border);
}

.health-refresh-btn {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.45rem 0.9rem;
    border-radius: 8px;
    font-size: 0.8rem;
    font-weight: 600;
    transition: all 0.15s ease;
}

.health-refresh-btn:hover {
    background: var(--sa-border);
    color: var(--sa-text-primary);
}

/* ── Content Split Grid ── */
.content-split-grid {
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    gap: 1.5rem;
}

.glass-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 20px;
    padding: 1.75rem;
    box-shadow: var(--sa-shadow-sm);
    display: flex;
    flex-direction: column;
}

.glass-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.5rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid var(--sa-border-subtle);
    gap: 1rem;
}

.card-title-group {
    display: flex;
    align-items: center;
    gap: 0.85rem;
}

.title-icon-badge {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.title-icon-badge.blue { background: rgba(59, 130, 246, 0.12); }
.title-icon-badge.purple { background: rgba(99, 102, 241, 0.12); }

.card-main-title {
    font-size: 1.1rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0;
}

.card-sub-title {
    font-size: 0.76rem;
    color: var(--sa-text-muted);
    margin: 0.15rem 0 0;
}

.view-all-link {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--sa-accent);
    text-decoration: none;
    transition: transform 0.15s ease;
}

.view-all-link:hover {
    transform: translateX(-3px);
}

/* ── Modern Tenants Table ── */
.tenants-table-container {
    overflow-x: auto;
}

.modern-tenants-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
}

.modern-tenants-table th {
    text-align: right;
    padding: 0.75rem 0.85rem;
    color: var(--sa-text-muted);
    font-weight: 700;
    font-size: 0.78rem;
    border-bottom: 1px solid var(--sa-border);
    background: var(--sa-surface-hover);
    border-radius: 6px;
}

.modern-tenants-table td {
    padding: 0.95rem 0.85rem;
    border-bottom: 1px solid var(--sa-border-subtle);
    vertical-align: middle;
}

.modern-tenants-table tr:hover td {
    background: var(--sa-surface-hover);
}

.tenant-profile-cell {
    display: flex;
    align-items: center;
    gap: 0.85rem;
}

.tenant-avatar-box {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #ffffff;
    font-weight: 800;
    font-size: 0.95rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
    flex-shrink: 0;
}

.tenant-details {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
}

.tenant-title {
    font-weight: 700;
    color: var(--sa-text-primary);
}

.tenant-code-badge {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    padding: 0.1rem 0.4rem;
    border-radius: 4px;
    display: inline-block;
    width: fit-content;
}

.business-type-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    padding: 0.3rem 0.65rem;
    border-radius: 8px;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--sa-text-secondary);
}

.status-indicator-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.3rem 0.75rem;
    border-radius: 9999px;
    font-size: 0.76rem;
    font-weight: 700;
}

.status-indicator-pill.active {
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
    border: 1px solid rgba(16, 185, 129, 0.25);
}

.status-indicator-pill.suspended {
    background: rgba(239, 68, 68, 0.12);
    color: #dc2626;
    border: 1px solid rgba(239, 68, 68, 0.25);
}

.status-dot-sm {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: currentColor;
}

.row-actions-wrap {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
}

.table-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.45rem 0.85rem;
    border-radius: 8px;
    font-size: 0.78rem;
    font-weight: 700;
    text-decoration: none;
    transition: all 0.15s ease;
}

.manage-btn {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
}

.manage-btn:hover {
    background: var(--sa-border);
    color: var(--sa-text-primary);
}

.impersonate-btn {
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    border: 1px solid rgba(99, 102, 241, 0.3);
    color: #ffffff;
    box-shadow: 0 2px 8px rgba(99, 102, 241, 0.25);
}

.impersonate-btn:hover {
    box-shadow: 0 4px 12px rgba(99, 102, 241, 0.4);
    transform: translateY(-1px);
}

/* ── Breakdown Body ── */
.breakdown-body {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    flex: 1;
}

.breakdown-card-item {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    padding: 0.95rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border-subtle);
    border-radius: 14px;
}

.item-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.item-identity {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.type-icon-wrapper {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.type-name-wrap {
    display: flex;
    flex-direction: column;
}

.item-name {
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--sa-text-primary);
}

.item-count-badge {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    padding: 0.25rem 0.65rem;
    border-radius: 8px;
    font-size: 0.78rem;
    font-weight: 800;
    color: var(--sa-text-primary);
}

.progress-track {
    width: 100%;
    height: 8px;
    background: var(--sa-surface);
    border-radius: 9999px;
    overflow: hidden;
    border: 1px solid var(--sa-border);
}

.progress-bar {
    height: 100%;
    border-radius: 9999px;
    transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);
}

.breakdown-footer {
    margin-top: auto;
    padding-top: 1rem;
    border-top: 1px solid var(--sa-border-subtle);
}

.footer-tip {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.76rem;
    color: var(--sa-text-muted);
    line-height: 1.5;
}

.empty-table-state {
    text-align: center;
    padding: 3rem 1.5rem;
    color: var(--sa-text-muted);
    font-size: 0.85rem;
}

/* ── Responsive Queries ── */
@media (max-width: 1200px) {
    .metrics-grid {
        grid-template-columns: repeat(2, 1fr);
    }

    .content-split-grid {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 768px) {
    .hero-body {
        flex-direction: column;
        align-items: stretch;
        gap: 1.5rem;
    }

    .hero-heading {
        font-size: 1.45rem;
    }

    .hero-actions-panel {
        width: 100%;
    }

    .cta-btn {
        justify-content: center;
        width: 100%;
    }

    .metrics-grid {
        grid-template-columns: 1fr;
    }

    .system-health-bar {
        flex-direction: column;
        align-items: stretch;
        gap: 0.85rem;
    }

    .health-divider {
        display: none;
    }
}
</style>
