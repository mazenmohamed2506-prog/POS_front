<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import { useI18n } from "vue-i18n";
import { useSuperAdminAuthStore } from "../stores/superAdminAuthStore";
import LanguageSwitch from "@/components/LanguageSwitch.vue";
import AppLogo from "@/components/common/AppLogo.vue";
import "../assets/superAdminTheme.css";
import {
    LayoutDashboard,
    Store,
    PlusCircle,
    SlidersHorizontal,
    FileText,
    LogOut,
    Shield,
    Activity,
    KeyRound,
    ExternalLink,
    ChevronLeft,
    Sparkles,
    Search,
    Bell,
    Globe,
    Sun,
    Moon,
    Download,
    Menu,
    X,
    Network
} from "lucide-vue-next";
import { usePwaInstall } from "@/composables/usePwaInstall";

const { isInstalled, openPrompt } = usePwaInstall();

const router = useRouter();
const route = useRoute();
const authStore = useSuperAdminAuthStore();
const { t, locale } = useI18n();

const isDarkMode = ref(localStorage.getItem("superAdminTheme") === "dark");
const isMobileSidebarOpen = ref(false);

watch(() => route.path, () => {
    isMobileSidebarOpen.value = false;
});

const applyTheme = (dark) => {
    if (dark) {
        document.documentElement.classList.add("dark", "sa-dark");
        document.body.classList.add("dark", "sa-dark");
    } else {
        document.documentElement.classList.remove("dark", "sa-dark");
        document.body.classList.remove("dark", "sa-dark");
    }
};

const toggleTheme = () => {
    isDarkMode.value = !isDarkMode.value;
    localStorage.setItem("superAdminTheme", isDarkMode.value ? "dark" : "light");
    applyTheme(isDarkMode.value);
};

onMounted(() => {
    applyTheme(isDarkMode.value);
});

const navigation = computed(() => [
    { name: t("superadmin.dashboard"), path: "/admin/dashboard", icon: LayoutDashboard },
    { name: t("superadmin.tenants"), path: "/admin/tenants", icon: Store },
    { name: locale.value === 'ar' ? 'هيكل السلاسل والفروع' : 'Chains & Branches Hierarchy', path: "/admin/hierarchy-tree", icon: Network },
    { name: t("superadmin.createTenant"), path: "/admin/tenants/create", icon: PlusCircle },
    { name: t("superadmin.users"), path: "/admin/users", icon: KeyRound },
    { name: t("superadmin.presets"), path: "/admin/presets", icon: SlidersHorizontal },
    { name: t("superadmin.auditLogs"), path: "/admin/audit-logs", icon: FileText },
    { name: t("superadmin.settings"), path: "/admin/settings", icon: Activity },
]);

const handleLogout = () => {
    authStore.logout();
    router.push("/admin/login");
};
</script>

<template>
    <div class="admin-shell" :class="{ 'sa-dark': isDarkMode }">
        <!-- Backdrop for mobile drawer -->
        <Transition name="fade">
            <div
                v-if="isMobileSidebarOpen"
                class="sidebar-backdrop"
                @click="isMobileSidebarOpen = false"
            ></div>
        </Transition>

        <!-- Sidebar -->
        <aside class="admin-sidebar" :class="{ 'is-open': isMobileSidebarOpen }">
            <div class="sidebar-brand">
                <div class="brand-badge">
                    <AppLogo variant="mark" :size="26" theme="dark" />
                </div>
                <div class="brand-meta">
                    <span class="brand-title">{{ $t('superadmin.title') }}</span>
                    <span class="brand-sub">{{ $t('superadmin.subtitle') }}</span>
                </div>
                <!-- Close Button on Mobile Drawer -->
                <button
                    class="mobile-close-sidebar-btn"
                    @click="isMobileSidebarOpen = false"
                    aria-label="Close menu"
                >
                    <X class="w-5 h-5" />
                </button>
            </div>

            <!-- Server Status Pill -->
            <div class="status-pill">
                <span class="status-dot"></span>
                <span class="status-text">{{ $t('superadmin.serverOnline') }}</span>
            </div>

            <!-- Nav Links -->
            <nav class="sidebar-nav">
                <router-link
                    v-for="item in navigation"
                    :key="item.path"
                    :to="item.path"
                    class="nav-item"
                    :class="{ 'active': route.path === item.path }"
                >
                    <component :is="item.icon" class="nav-icon" />
                    <span class="nav-label">{{ item.name }}</span>
                    <ChevronLeft class="nav-chevron" />
                </router-link>

                <div class="nav-divider"></div>

                <!-- Back to POS App -->
                <router-link to="/pos" class="nav-item return-link">
                    <ExternalLink class="nav-icon" />
                    <span class="nav-label">{{ $t('superadmin.returnToPos') }}</span>
                </router-link>
            </nav>

            <!-- Sidebar Footer -->
            <div class="sidebar-footer">
                <div class="user-card">
                    <div class="user-avatar">
                        <Shield class="w-4 h-4 text-white" />
                    </div>
                    <div class="user-info">
                        <span class="user-name">{{ authStore.user?.username || 'SuperAdmin' }}</span>
                        <span class="user-role">{{ $t('superadmin.platformOwner') }}</span>
                    </div>
                </div>

                <button class="logout-btn" @click="handleLogout" :title="$t('auth.logout')">
                    <LogOut class="w-4 h-4" />
                </button>
            </div>
        </aside>

        <!-- Main Wrapper -->
        <div class="admin-main-wrapper">
            <!-- Header -->
            <header class="admin-header">
                <div class="header-left">
                    <!-- Mobile Hamburger Menu Button -->
                    <button
                        class="mobile-toggle-btn"
                        @click="isMobileSidebarOpen = !isMobileSidebarOpen"
                        aria-label="Toggle navigation menu"
                    >
                        <Menu class="w-5 h-5" />
                    </button>

                    <div class="header-breadcrumb">
                        <span class="text-muted hidden sm:inline">{{ $t('superadmin.mainPlatform') }}</span>
                        <span class="separator hidden sm:inline">/</span>
                        <span class="current-crumb">
                            {{
                                route.meta?.title ||
                                (route.path.includes("create") ? $t('superadmin.createTenant') :
                                 route.path.includes("tenants") ? $t('superadmin.tenants') :
                                 route.path.includes("presets") ? $t('superadmin.presets') :
                                 route.path.includes("audit") ? $t('superadmin.auditLogs') : $t('superadmin.dashboard'))
                            }}
                        </span>
                    </div>
                </div>

                <div class="header-right">
                    <!-- PWA Install Button -->
                    <button
                        v-if="!isInstalled"
                        class="pwa-sa-btn"
                        @click="openPrompt"
                        title="تثبيت لوحة التحكم كتطبيق (PWA)"
                    >
                        <Download class="w-4 h-4 text-emerald-500" />
                        <span class="hidden sm:inline">تثبيت التطبيق</span>
                    </button>

                    <!-- Language Switch -->
                    <LanguageSwitch />

                    <!-- Theme Mode Toggle -->
                    <button class="theme-toggle-btn" @click="toggleTheme" :title="isDarkMode ? $t('superadmin.lightMode') : $t('superadmin.darkMode')">
                        <Sun v-if="isDarkMode" class="w-4 h-4 text-amber-400" />
                        <Moon v-else class="w-4 h-4 text-slate-600" />
                        <span class="hidden md:inline">{{ isDarkMode ? $t('superadmin.lightMode') : $t('superadmin.darkMode') }}</span>
                    </button>

                    <router-link to="/admin/tenants/create" class="header-cta-btn">
                        <PlusCircle class="btn-icon" />
                        <span class="hidden sm:inline">{{ $t('superadmin.createTenant') }}</span>
                    </router-link>

                    <div class="header-profile hidden sm:flex">
                        <div class="shield-tag">
                            <Shield class="w-3.5 h-3.5" />
                            <span>{{ $t('superadmin.platformOwner') }}</span>
                        </div>
                    </div>
                </div>
            </header>

            <!-- Page View Content -->
            <main class="admin-content">
                <router-view />
            </main>
        </div>
    </div>
</template>

<style scoped>
.admin-shell {
    display: flex;
    min-height: 100vh;
    background-color: var(--sa-bg);
    color: var(--sa-text-primary);
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    transition: background-color 0.2s, color 0.2s;
}

/* Sidebar */
.admin-sidebar {
    width: 280px;
    background: var(--sa-sidebar-bg);
    border-left: 1px solid var(--sa-sidebar-border);
    display: flex;
    flex-direction: column;
    padding: 1.5rem 1rem;
    flex-shrink: 0;
    position: sticky;
    top: 0;
    height: 100vh;
    box-sizing: border-box;
    box-shadow: var(--sa-shadow-sm);
    transition: background 0.2s, border-color 0.2s;
}

.sidebar-brand {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid var(--sa-sidebar-border);
    margin-bottom: 1.25rem;
}

.brand-badge {
    width: 44px;
    height: 44px;
    background: linear-gradient(135deg, #163D68 0%, #247DB6 100%);
    border: 1px solid rgba(138, 199, 231, 0.35);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 16px rgba(36, 125, 182, 0.35);
    flex-shrink: 0;
}

.brand-icon {
    width: 22px;
    height: 22px;
}

.brand-meta {
    display: flex;
    flex-direction: column;
}

.brand-title {
    font-size: 1.05rem;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: -0.2px;
}

.brand-sub {
    font-size: 0.72rem;
    color: var(--sa-sidebar-text-muted);
    font-weight: 500;
}

.status-pill {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: rgba(16, 185, 129, 0.12);
    border: 1px solid rgba(16, 185, 129, 0.25);
    padding: 0.4rem 0.85rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    color: #34d399;
    font-weight: 600;
    margin-bottom: 1.5rem;
}

.status-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #10b981;
    box-shadow: 0 0 8px #10b981;
}

/* Nav */
.sidebar-nav {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    flex: 1;
}

.nav-item {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    padding: 0.75rem 1rem;
    border-radius: 10px;
    color: var(--sa-sidebar-text);
    text-decoration: none;
    font-size: 0.92rem;
    font-weight: 500;
    transition: all 0.2s ease;
}

.nav-item:hover {
    background: var(--sa-sidebar-hover-bg);
    color: #ffffff;
}

.nav-item.active {
    background: var(--sa-sidebar-active-bg);
    color: var(--sa-sidebar-text-active);
    font-weight: 700;
    box-shadow: var(--sa-sidebar-active-shadow);
}

.nav-icon {
    width: 19px;
    height: 19px;
    flex-shrink: 0;
}

.nav-label {
    flex: 1;
}

.nav-chevron {
    width: 15px;
    height: 15px;
    opacity: 0.4;
    transition: transform 0.2s ease, opacity 0.2s ease;
}

.nav-item:hover .nav-chevron,
.nav-item.active .nav-chevron {
    opacity: 1;
    transform: translateX(-3px);
}

.nav-divider {
    height: 1px;
    background: var(--sa-sidebar-border);
    margin: 0.75rem 0;
}

.return-link {
    color: #38bdf8;
}

.return-link:hover {
    color: #7dd3fc;
    background: rgba(56, 189, 248, 0.1);
}

/* Footer */
.sidebar-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 1rem;
    border-top: 1px solid var(--sa-sidebar-border);
}

.user-card {
    display: flex;
    align-items: center;
    gap: 0.65rem;
}

.user-avatar {
    width: 36px;
    height: 36px;
    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.9rem;
    color: #fff;
    box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
}

.user-info {
    display: flex;
    flex-direction: column;
}

.user-name {
    font-size: 0.88rem;
    font-weight: 600;
    color: #ffffff;
}

.user-role {
    font-size: 0.72rem;
    color: var(--sa-sidebar-text-muted);
    font-weight: 500;
}

.logout-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 36px;
    height: 36px;
    background: rgba(239, 68, 68, 0.12);
    border: 1px solid rgba(239, 68, 68, 0.25);
    color: #f87171;
    border-radius: 10px;
    cursor: pointer;
    transition: all 0.2s;
}

.logout-btn:hover {
    background: rgba(239, 68, 68, 0.25);
    color: #fca5a5;
    transform: scale(1.05);
}

.btn-icon {
    width: 15px;
    height: 15px;
}

/* Main Content Wrapper */
.admin-main-wrapper {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.admin-header {
    height: 68px;
    background: var(--sa-header-bg);
    backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--sa-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 2rem;
    position: sticky;
    top: 0;
    z-index: 20;
    box-shadow: var(--sa-shadow-sm);
    transition: background 0.2s, border-color 0.2s;
}

.header-breadcrumb {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.9rem;
}

.text-muted {
    color: var(--sa-text-muted);
}

.separator {
    color: var(--sa-text-faint);
}

.current-crumb {
    color: var(--sa-text-primary);
    font-weight: 600;
}

.header-right {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.theme-toggle-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.45rem 0.85rem;
    border-radius: 8px;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
}

.theme-toggle-btn:hover {
    background: var(--sa-border-subtle);
    color: var(--sa-text-primary);
}

.pwa-sa-btn {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    background: rgba(16, 185, 129, 0.1);
    border: 1px solid rgba(16, 185, 129, 0.3);
    color: var(--sa-text-primary);
    padding: 0.45rem 0.8rem;
    border-radius: 8px;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
}

.pwa-sa-btn:hover {
    background: rgba(16, 185, 129, 0.2);
    border-color: rgba(16, 185, 129, 0.5);
    transform: translateY(-1px);
}

.header-cta-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%);
    color: #fff;
    padding: 0.5rem 1rem;
    border-radius: 8px;
    text-decoration: none;
    font-size: 0.85rem;
    font-weight: 600;
    box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
    transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.header-cta-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 16px rgba(79, 70, 229, 0.4);
}

.shield-tag {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--sa-accent-light);
    border: 1px solid var(--sa-border);
    color: var(--sa-accent-text);
    padding: 0.35rem 0.75rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 600;
}

.admin-content {
    flex: 1;
    padding: 2rem;
    max-width: 1400px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
}

/* Mobile Drawer & Responsive CSS */
.sidebar-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(4px);
    z-index: 90;
}

.mobile-toggle-btn {
    display: none;
    align-items: center;
    justify-content: center;
    width: 38px;
    height: 38px;
    border-radius: 8px;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-primary);
    cursor: pointer;
    transition: all 0.15s ease;
}

.mobile-toggle-btn:hover {
    background: var(--sa-border-subtle);
}

.mobile-close-sidebar-btn {
    display: none;
    align-items: center;
    justify-content: center;
    margin-inline-start: auto;
    width: 32px;
    height: 32px;
    border-radius: 6px;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-muted);
    cursor: pointer;
    transition: all 0.15s ease;
}

.mobile-close-sidebar-btn:hover {
    color: var(--sa-text-primary);
    background: var(--sa-border);
}

@media (max-width: 1024px) {
    .admin-sidebar {
        position: fixed;
        top: 0;
        bottom: 0;
        right: 0;
        z-index: 100;
        height: 100vh;
        transform: translateX(100%);
        box-shadow: var(--sa-shadow-lg);
        transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    [dir="ltr"] .admin-sidebar {
        right: auto;
        left: 0;
        transform: translateX(-100%);
    }

    .admin-sidebar.is-open {
        transform: translateX(0) !important;
    }

    .mobile-toggle-btn {
        display: flex;
    }

    .mobile-close-sidebar-btn {
        display: flex;
    }

    .admin-header {
        padding: 0 1rem;
        height: 60px;
    }

    .admin-content {
        padding: 1.25rem 1rem;
    }
}

@media (max-width: 640px) {
    .admin-header {
        padding: 0 0.75rem;
        height: 56px;
    }

    .header-right {
        gap: 0.4rem;
    }

    .admin-content {
        padding: 0.85rem 0.65rem;
    }

    .header-cta-btn {
        padding: 0.4rem 0.65rem;
    }

    .theme-toggle-btn {
        padding: 0.4rem 0.55rem;
    }

    .pwa-sa-btn {
        padding: 0.4rem 0.55rem;
    }
}
</style>
