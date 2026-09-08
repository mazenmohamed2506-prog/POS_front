<template>
    <div class="main-layout">
        <!-- Offline Status Bar -->
        <OfflineStatusBar />

        <!-- Impersonation Warning Banner -->
        <div v-if="isImpersonated" class="impersonation-banner">
            <div class="impersonation-content">
                <span class="impersonation-badge">⚠️ وضع المدير العام</span>
                <span class="impersonation-text">
                    أنت تتصفح متجر <strong>"{{ impersonatedStoreName }}"</strong> بصلاحيات محاكاة Super Admin.
                </span>
            </div>
            <button class="exit-impersonation-btn" @click="exitImpersonation">
                العودة للوحة تحكم المنصة &larr;
            </button>
        </div>

        <div class="layout-body">
            <!-- Sidebar on the left -->
            <div class="sidebar-wrapper">
                <AppSidebar :isMobile="isMobile" />
            </div>
            
            <!-- Main content area with TopBar and router-view -->
            <div class="content-area">
                <TopBar :isMobile="isMobile" />
                <div class="content-scroll">
                    <router-view />
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { useWindowSize } from "@vueuse/core";
import TopBar from "./topBar.vue";
import AppSidebar from "./sidebar/AppSidebar.vue";
import OfflineStatusBar from "@/components/OfflineStatusBar.vue";

const router = useRouter();
const isImpersonated = ref(sessionStorage.getItem("isImpersonated") === "true");
const impersonatedStoreName = ref(sessionStorage.getItem("impersonatedTenantName") || "المتجر");

const exitImpersonation = () => {
    sessionStorage.removeItem("isImpersonated");
    sessionStorage.removeItem("impersonatedTenantName");
    sessionStorage.removeItem("impersonatedTenantId");
    router.push("/admin/tenants");
};

const { width: windowWidth } = useWindowSize();

const getOperatingSystem = () => {
    if (typeof window === 'undefined') return 'unknown';
    const userAgent = window.navigator.userAgent;
    if (/Win/i.test(userAgent)) return 'Windows';
    if (/Android/i.test(userAgent)) return 'Android';
    if (/Mac/i.test(userAgent)) return 'MacOS';
    if (/Linux/i.test(userAgent)) return 'Linux';    
    if (/iPhone|iPad|iPod/i.test(userAgent)) return 'iOS';
    return 'Unknown';
};

const currentOS = getOperatingSystem();
const isMobile = computed(() => windowWidth.value <= 1024 || ['Android', 'iOS'].includes(currentOS));

</script>

<style scoped>
.main-layout {
    display: flex;
    flex-direction: column;
    height: 100vh;
    height: 100dvh;
    min-height: 100dvh;
    width: 100%;
    max-width: 100vw;
    overflow-x: hidden;
    background-color: var(--p-surface-50);
}

.layout-body {
    display: flex;
    flex-direction: row;
    flex: 1;
    min-height: 0;
    min-width: 0;
    width: 100%;
    max-width: 100vw;
    overflow: hidden;
}

.dark .main-layout {
    background-color: var(--p-surface-950);
}

.impersonation-banner {
    background: linear-gradient(90deg, #b45309 0%, #d97706 50%, #b45309 100%);
    color: #fff;
    padding: 0.5rem 1.5rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.85rem;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
    z-index: 1000;
}

.impersonation-content {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.impersonation-badge {
    background: rgba(0, 0, 0, 0.25);
    padding: 0.2rem 0.5rem;
    border-radius: 4px;
    font-weight: 700;
    font-size: 0.78rem;
}

.exit-impersonation-btn {
    background: #1e1b4b;
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #fff;
    padding: 0.35rem 0.85rem;
    border-radius: 6px;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s;
}

.exit-impersonation-btn:hover {
    background: #0f172a;
}

.sidebar-wrapper {
    flex-shrink: 0;
    padding: 0;
}

@media screen and (max-width: 1024px) {
    .sidebar-wrapper {
        position: fixed;
        top: 0;
        inset-inline-start: 0;
        z-index: 1000;
        width: 0;
        height: 0;
        overflow: visible;
    }
}

.content-area {
    display: flex;
    flex-direction: column;
    gap: 0rem;
    flex: 1;
    min-width: 0;
    max-width: 100%;
    width: 100%;
    overflow-x: hidden;
}

.content-scroll {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    width: 100%;
    max-width: 100%;
    -webkit-overflow-scrolling: touch;
    padding-left: 0.5rem;
    padding-right: 0.5rem;
    padding-bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));
}
</style>

