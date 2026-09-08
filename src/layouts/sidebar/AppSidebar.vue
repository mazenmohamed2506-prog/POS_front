<script setup>
import { computed, reactive, watch, onMounted } from "vue";
import { useDark } from "@vueuse/core";
import AppSubMenuSimple from "./AppSubMenuSimple.vue";
import { useBaseStore } from "@/stores/base/baseStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useSidebar } from "./useSidebar";
import { Settings, X } from "lucide-vue-next";
import AppLogo from "@/components/common/AppLogo.vue";

// Use project's existing dark mode system
const isDark = useDark({ initialValue: 'light' });

const props = defineProps({
    isMobile: {
        type: Boolean,
        default: false,
    },
});

// Get menu model from store and filter dynamically by user role
const baseStore = useBaseStore();
const posStore = usePosStore();

onMounted(async () => {
    if (localStorage.getItem("accessToken")) {
        try {
            await posStore.fetchTenantFeatures();
        } catch (e) {
            console.warn("Failed to fetch tenant features on sidebar mount:", e);
        }
    }
});

const model = computed(() => {
    const rawRole = posStore.role || posStore.user?.role || localStorage.getItem("posRole") || localStorage.getItem("role") || "";
    const role = rawRole.toLowerCase(); 
    const isPlatformSuperAdmin = role === "superadmin";
    const authorizedPages = (posStore.pages || []).map(p => (p || "").toLowerCase().trim());

    const isPharm = isPlatformSuperAdmin ||
                    posStore.tenantFeatures?.businessType?.toLowerCase()?.includes("pharm") || 
                    posStore.tenantFeatures?.BusinessType?.toLowerCase()?.includes("pharm") ||
                    posStore.tenantFeatures?.businessType?.includes("صيدل") ||
                    posStore.tenantFeatures?.BusinessType?.includes("صيدل") ||
                    posStore.tenantFeatures?.hasPrescriptions ||
                    posStore.tenantFeatures?.HasPrescriptions ||
                    posStore.hasFeature("prescriptions") ||
                    posStore.hasFeature("hasPrescriptions") ||
                    posStore.hasModule("prescriptions") ||
                    posStore.user?.tenant?.businessType?.toLowerCase()?.includes("pharm") ||
                    posStore.user?.tenant?.name?.includes("صيدل") ||
                    posStore.user?.branch?.businessType?.toLowerCase()?.includes("pharm") ||
                    posStore.user?.branch?.name?.includes("صيدل") ||
                    posStore.user?.businessType?.toLowerCase()?.includes("pharm") ||
                    posStore.user?.businessType?.includes("صيدل") ||
                    localStorage.getItem("tenantBusinessType")?.toLowerCase()?.includes("pharm");

    return baseStore.menuModel.map((group) => {
        const isPharmacyGroup = group.nameAr === "قسم الصيدلية والرعاية" || group.nameEn === "Pharmacy & Healthcare";

        // If not a pharmacy store, hide the entire pharmacy section
        if (!isPharm && isPharmacyGroup) {
            return { ...group, items: [] };
        }

        const filteredItems = (group.items || []).filter((item) => {
            const itemPath = (item.to || "").toLowerCase().trim();

            // 1. Feature Flag & Tenant Module Check:
            if (isPharmacyGroup && isPharm) {
                // Keep all pharmacy tools available when store is configured as a Pharmacy
            } else {
                if (item.feature && !posStore.hasFeature(item.feature)) {
                    return false;
                }
                if (item.module && !posStore.hasModule(item.module)) {
                    return false;
                }
            }

            // Platform SuperAdmin has access to all pages
            if (isPlatformSuperAdmin) return true;

            // 2. Strict Role-based Page Permission Check against backend authorizedPages
            if (authorizedPages && authorizedPages.length > 0) {
                if (authorizedPages.includes(itemPath)) return true;

                // Special sub-path handling
                if (itemPath === "/my-shift") {
                    return authorizedPages.some(p => p.includes("/shifts") || p.includes("/pos") || p.includes("/my-shift"));
                }
                if ((itemPath.startsWith("/pharmacy") || itemPath === "/prescriptions") && authorizedPages.some(p => p.includes("/prescriptions") || p.includes("/pharmacy") || p.includes(itemPath))) {
                    return true;
                }
                if (itemPath.startsWith("/hr") && authorizedPages.some(p => p.includes("/hr") || p.includes("/payroll") || p.includes(itemPath))) {
                    return true;
                }
                if (itemPath.startsWith("/branches") && authorizedPages.some(p => p.includes("/branches") || p.includes("/settings") || p.includes(itemPath))) {
                    return true;
                }
                return false;
            }

            return true;
        });

        return {
            ...group,
            items: filteredItems,
        };
    }).filter((group) => group.items.length > 0);
});

// Mobile sidebar state
const { sidebarState: mobileSidebarState, closeMobile } = useSidebar();

// Local sidebar state
const sidebarState = reactive({
    sidebarActive: false,
    anchored: typeof window !== 'undefined' ? localStorage.getItem('sidebarAnchored') === 'true' : false,
});

// Timers for hover intent
let expandTimeout = null;
let collapseTimeout = null;

// Check if we're on mobile using VueUse

function onMouseEnter() {
    // Only expand on hover if not mobile and not anchored
    if (!props.isMobile && !sidebarState.anchored) {
        // Cancel any pending collapse
        if (collapseTimeout) {
            clearTimeout(collapseTimeout);
            collapseTimeout = null;
        }
        
        // Add delay before expanding to prevent accidental triggering
        if (!sidebarState.sidebarActive) {
            expandTimeout = setTimeout(() => {
                sidebarState.sidebarActive = true;
            }, 300); // 300ms delay for intent detection
        }
    }
}

function onMouseLeave() {
    // Cancel pending expansion if mouse leaves quickly
    if (expandTimeout) {
        clearTimeout(expandTimeout);
        expandTimeout = null;
    }

    // Only collapse on mouse leave if not mobile and not anchored
    if (!props.isMobile && !sidebarState.anchored) {
        if (!collapseTimeout) {
            collapseTimeout = setTimeout(() => (sidebarState.sidebarActive = false), 300);
        }
    }
}

function onAnchorToggle() {
    sidebarState.anchored = !sidebarState.anchored;
    if (typeof window !== 'undefined') {
        localStorage.setItem('sidebarAnchored', sidebarState.anchored);
    }
    // Try to ensure sidebar stays open if we just anchored it
    if (sidebarState.anchored) {
        sidebarState.sidebarActive = true; 
    }
}

// Computed for sidebar classes
const sidebarClass = computed(() => {
    const isExpanded = props.isMobile 
        ? mobileSidebarState.mobileOpen 
        : sidebarState.sidebarActive || sidebarState.anchored;
    
    return {
        "sidebar-expanded": isExpanded,
        "sidebar-anchored": sidebarState.anchored,
        "mobile-open": props.isMobile && mobileSidebarState.mobileOpen,
    };
});

// Auto-close mobile menu on desktop transition
watch(() => props.isMobile, (newValue) => {
    if (!newValue && mobileSidebarState.mobileOpen) {
        closeMobile();
    }
});


</script>

<template>
    <!-- Mobile Mask/Backdrop -->
    <div
        v-if="isMobile && mobileSidebarState.mobileOpen"
        class="sidebar-mask"
        @click="closeMobile"
        aria-hidden="true"
    ></div>
    
    <div 
        class="app-sidebar-container" 
        :class="{ 
            'is-mobile': isMobile,
            'mobile-open': isMobile && mobileSidebarState.mobileOpen 
        }"
    >
        <aside
            class="app-sidebar"
            :class="sidebarClass"
            @mouseenter="onMouseEnter"
            @mouseleave="onMouseLeave"
            aria-label="Main Sidebar"
            :aria-expanded="isMobile ? mobileSidebarState.mobileOpen : sidebarState.sidebarActive || sidebarState.anchored"
        >
            <!-- Header with Logo -->
            <div class="sidebar-header">
                <router-link to="/" class="app-logo" aria-label="Go to Homepage">
                    <!-- Full Logo (shown when expanded) -->
                    <div class="app-logo-normal flex items-center gap-2.5">
                        <AppLogo variant="mark" :size="32" theme="dark" />
                        <span class="font-extrabold tracking-tight text-lg whitespace-nowrap text-white">{{ $t('common.appName') }}</span>
                    </div>
                    <!-- Small Logo (shown when collapsed) -->
                    <div class="app-logo-small flex items-center justify-center">
                        <AppLogo variant="mark" :size="26" theme="dark" />
                    </div>
                </router-link>

                <!-- Mobile Close Button -->
                <button
                    class="mobile-close-btn"
                    :class="{ 'mobile-close-btn-visible': isMobile }"
                    type="button"
                    @click="closeMobile"
                    title="Close sidebar"
                    aria-label="Close sidebar"
                >
                    <X :size="20" />
                </button>

                <!-- Anchor/Pin button (desktop only) -->
                <button
                    class="layout-sidebar-anchor"
                    :class="{ 'layout-sidebar-anchor-hidden': isMobile }"
                    type="button"
                    @click="onAnchorToggle"
                    :title="sidebarState.anchored ? 'Unpin sidebar' : 'Pin sidebar'"
                    :aria-label="sidebarState.anchored ? 'Unpin sidebar' : 'Pin sidebar'"
                    :aria-pressed="sidebarState.anchored"
                ></button>
            </div>
            <!-- Menu Container -->
            <nav class="layout-menu-container" aria-label="Main Navigation">
                <AppSubMenuSimple :model="model" />
            </nav>
        </aside>
    </div>
</template>

<style>
@import "@/assets/sidebar-component.css";
</style>

