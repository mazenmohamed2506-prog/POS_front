<template>
    <div class="pos-layout" :class="{ dark: isDark }">
        <!-- Offline Status Bar -->
        <OfflineStatusBar />

        <!-- Impersonation Warning Banner -->
        <div v-if="isImpersonated" class="impersonation-banner">
            <div class="impersonation-content">
                <span class="impersonation-badge">⚠️ وضع المدير العام</span>
                <span class="impersonation-text">
                    أنت تتصفح نقطة بيع متجر <strong>"{{ impersonatedStoreName }}"</strong> بصلاحيات محاكاة Super Admin.
                </span>
            </div>
            <button class="exit-impersonation-btn" @click="exitImpersonation">
                العودة للوحة تحكم المنصة &larr;
            </button>
        </div>

        <!-- Minimal top bar -->
        <header class="pos-topbar">
            <div class="pos-topbar-start min-w-0">
                <!-- Back to Dashboard / Sidebar Button -->
                <button
                    v-if="canGoToDashboard"
                    class="pos-back-dashboard-btn"
                    @click="goToDashboard"
                    title="الرجوع للوحة التحكم والصفحات الرئيسية"
                >
                    <ArrowRight :size="16" />
                    <span class="hidden sm:inline">لوحة التحكم</span>
                </button>

                <div class="flex items-center gap-2 min-w-0 ms-1">
                    <AppLogo variant="mark" :size="24" class="shrink-0" />
                    <span class="pos-store-name truncate">{{ posStore.settings?.storeName || 'نقطة البيع' }}</span>
                </div>
            </div>

            <div class="pos-topbar-center hidden md:flex">
                <span class="pos-clock">{{ currentTime }}</span>
            </div>

            <div class="pos-topbar-end">
                <!-- Prominent Shift Status Button -->
                <button 
                    class="pos-shift-badge-btn" 
                    :class="posStore.isShiftOpen ? 'shift-open' : 'shift-closed'" 
                    @click="goToShifts" 
                    :title="canAccessAllShifts ? 'متابعة الورديات' : (posStore.isShiftOpen ? 'الوردية مفتوحة - اضغط للإدارة' : 'الوردية مغلقة - اضغط لفتح وردية')"
                >
                    <span class="shift-pulse-dot" v-if="posStore.isShiftOpen"></span>
                    <Clock :size="15" />
                    <span class="font-bold text-xs">{{ posStore.isShiftOpen ? 'الوردية مفتوحة' : 'فتح وردية' }}</span>
                </button>

                <ThemeSwitch />

                <div class="pos-user-info">
                    <User :size="16" />
                    <span class="hidden sm:inline font-semibold">{{ posStore.user?.name }}</span>
                </div>

                <button class="pos-logout-btn" @click="posStore.logout()" title="تسجيل الخروج">
                    <LogOut :size="16" />
                </button>
            </div>
        </header>

        <!-- Main content -->
        <main class="pos-main">
            <router-view />
        </main>
    </div>
</template>


<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import { useDark } from "@vueuse/core";
import { usePosStore } from "@/modules/pos/stores/posStore";
import ThemeSwitch from "@/components/themeSwitch.vue";
import OfflineStatusBar from "@/components/OfflineStatusBar.vue";
import AppLogo from "@/components/common/AppLogo.vue";
import { Store, User, Clock, LogOut, ArrowRight, LayoutDashboard } from "lucide-vue-next";

const router = useRouter();
const posStore = usePosStore();
const isDark = useDark({ initialValue: 'light' });

const canGoToDashboard = computed(() => {
    const role = (posStore.role || '').toLowerCase();
    if (role === 'admin' || role === 'superadmin' || role === 'manager') return true;
    const authorizedPages = (posStore.pages || []).map(p => (p || '').toLowerCase());
    // If user has other pages authorized besides POS
    return authorizedPages.some(p => p && p !== '/pos' && p !== '/' && p !== '/login');
});

const goToDashboard = () => {
    router.push('/dashboard');
};

const canAccessAllShifts = computed(() => {
    const role = (posStore.role || '').toLowerCase();
    if (role === 'admin' || role === 'superadmin' || role === 'manager') return true;
    const authorizedPages = (posStore.pages || []).map(p => (p || '').toLowerCase());
    return authorizedPages.some(p => p.includes('/shifts'));
});

const goToShifts = () => {
    if (canAccessAllShifts.value) {
        router.push('/shifts');
    } else {
        router.push('/my-shift');
    }
};

const isImpersonated = ref(sessionStorage.getItem("isImpersonated") === "true");
const impersonatedStoreName = ref(sessionStorage.getItem("impersonatedTenantName") || "المتجر");

const exitImpersonation = () => {
    sessionStorage.removeItem("isImpersonated");
    sessionStorage.removeItem("impersonatedTenantName");
    sessionStorage.removeItem("impersonatedTenantId");
    router.push("/admin/tenants");
};

const currentTime = ref("");
let timeInterval = null;

const updateTime = () => {
    const now = new Date();
    currentTime.value = now.toLocaleTimeString("ar-EG", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    });
};

onMounted(() => {
    updateTime();
    timeInterval = setInterval(updateTime, 1000);
});

onUnmounted(() => {
    if (timeInterval) clearInterval(timeInterval);
});
</script>

<style scoped>
.pos-layout {
    display: flex;
    flex-direction: column;
    height: 100vh;
    height: 100dvh;
    min-height: 100dvh;
    width: 100%;
    max-width: 100vw;
    background-color: var(--p-surface-50);
    overflow: hidden;
}

.impersonation-banner {
    background: linear-gradient(90deg, #b45309 0%, #d97706 50%, #b45309 100%);
    color: #fff;
    padding: 0.4rem 1.25rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.82rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
    z-index: 1000;
    flex-wrap: wrap;
    gap: 0.5rem;
}

.impersonation-content {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex: 1;
    min-width: 200px;
}

.impersonation-badge {
    background: rgba(0, 0, 0, 0.25);
    padding: 0.15rem 0.45rem;
    border-radius: 4px;
    font-weight: 700;
    font-size: 0.75rem;
}

.exit-impersonation-btn {
    background: #1e1b4b;
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #fff;
    padding: 0.25rem 0.75rem;
    border-radius: 6px;
    font-size: 0.76rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s;
    white-space: nowrap;
}

.exit-impersonation-btn:hover {
    background: #0f172a;
}

.dark .pos-layout {
    background-color: var(--p-surface-950);
}

/* ── Top Bar ── */
.pos-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: calc(0.4rem + env(safe-area-inset-top, 0px)) 0.75rem 0.4rem 0.75rem;
    background: var(--p-surface-0);
    border-bottom: 1px solid var(--p-surface-200);
    flex-shrink: 0;
    gap: 0.5rem;
    max-width: 100vw;
    width: 100%;
}

.dark .pos-topbar {
    background: var(--p-surface-900);
    border-color: var(--p-surface-700);
}

.pos-topbar-start,
.pos-topbar-center,
.pos-topbar-end {
    display: flex;
    align-items: center;
    gap: 0.35rem;
}

.pos-store-name {
    font-weight: 700;
    font-size: 0.95rem;
    color: var(--p-surface-900);
    max-width: 140px;
}

@media screen and (min-width: 640px) {
    .pos-topbar {
        padding: 0.5rem 1rem;
        gap: 1rem;
    }
    .pos-topbar-start,
    .pos-topbar-center,
    .pos-topbar-end {
        gap: 0.5rem;
    }
    .pos-store-name {
        font-size: 1.05rem;
        max-width: 250px;
    }
}

.dark .pos-store-name {
    color: var(--p-surface-0);
}

.pos-clock {
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--p-surface-500);
    font-variant-numeric: tabular-nums;
}

.pos-user-info {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.875rem;
    color: var(--p-surface-600);
    padding: 0.25rem 0.5rem;
    border-radius: 0.5rem;
    background: var(--p-surface-50);
}

.dark .pos-user-info {
    color: var(--p-surface-300);
    background: var(--p-surface-800);
}

.pos-back-dashboard-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.35rem 0.75rem;
    border-radius: 0.65rem;
    font-size: 0.78rem;
    font-weight: 700;
    color: var(--p-surface-700);
    background: var(--p-surface-100);
    border: 1px solid var(--p-surface-200);
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    white-space: nowrap;
}

.pos-back-dashboard-btn:hover {
    background: var(--p-primary-50);
    color: var(--p-primary-700);
    border-color: var(--p-primary-300);
    transform: translateY(-1px);
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.05);
}

.dark .pos-back-dashboard-btn {
    color: var(--p-surface-200);
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
}

.dark .pos-back-dashboard-btn:hover {
    background: var(--p-primary-950);
    color: var(--p-primary-300);
    border-color: var(--p-primary-800);
}

/* ── Shift Badge Button ── */
.pos-shift-badge-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.35rem 0.75rem;
    border-radius: 0.65rem;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    white-space: nowrap;
    border-width: 1px;
    border-style: solid;
}

.pos-shift-badge-btn.shift-open {
    background: #ecfdf5;
    color: #047857;
    border-color: #a7f3d0;
}

.pos-shift-badge-btn.shift-open:hover {
    background: #d1fae5;
    border-color: #6ee7b7;
    transform: translateY(-1px);
    box-shadow: 0 2px 6px rgba(16, 185, 129, 0.15);
}

.dark .pos-shift-badge-btn.shift-open {
    background: rgba(16, 185, 129, 0.12);
    color: #34d399;
    border-color: rgba(16, 185, 129, 0.25);
}

.dark .pos-shift-badge-btn.shift-open:hover {
    background: rgba(16, 185, 129, 0.2);
    border-color: rgba(16, 185, 129, 0.4);
}

.pos-shift-badge-btn.shift-closed {
    background: #fffbeb;
    color: #b45309;
    border-color: #fde68a;
}

.pos-shift-badge-btn.shift-closed:hover {
    background: #fef3c7;
    border-color: #fcd34d;
    transform: translateY(-1px);
    box-shadow: 0 2px 6px rgba(245, 158, 11, 0.15);
}

.dark .pos-shift-badge-btn.shift-closed {
    background: rgba(245, 158, 11, 0.12);
    color: #fbbf24;
    border-color: rgba(245, 158, 11, 0.25);
}

.shift-pulse-dot {
    width: 0.45rem;
    height: 0.45rem;
    border-radius: 9999px;
    background: #10b981;
    box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
    animation: shift-pulse 2s infinite;
}

@keyframes shift-pulse {
    0% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
    }
    70% {
        transform: scale(1);
        box-shadow: 0 0 0 5px rgba(16, 185, 129, 0);
    }
    100% {
        transform: scale(0.95);
        box-shadow: 0 0 0 0 rgba(16, 185, 129, 0);
    }
}

.pos-nav-btn,
.pos-logout-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.375rem;
    border: 1px solid var(--p-surface-200);
    background: transparent;
    color: var(--p-surface-500);
    cursor: pointer;
    transition: all 0.15s;
}

.dark .pos-nav-btn,
.dark .pos-logout-btn {
    border-color: var(--p-surface-700);
    color: var(--p-surface-400);
}

.pos-nav-btn:hover {
    background: var(--p-surface-100);
    color: var(--p-primary-500);
}

.dark .pos-nav-btn:hover {
    background: var(--p-surface-800);
}

.pos-logout-btn:hover {
    background: #fef2f2;
    color: #ef4444;
    border-color: #fecaca;
}

.dark .pos-logout-btn:hover {
    background: rgba(239, 68, 68, 0.1);
    border-color: rgba(239, 68, 68, 0.3);
}

/* ── Main ── */
.pos-main {
    flex: 1;
    overflow: auto;
    padding: 0;
}
</style>
