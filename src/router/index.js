import { createRouter, createWebHashHistory } from "vue-router";
import { usePosStore } from "@/stores/pos/posStore";

const router = createRouter({
    history: createWebHashHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: "/login",
            name: "login",
            component: () => import("@/project/pos/LoginView.vue"),
        },
        // ── Full-screen POS (Cashier) ──
        {
            path: "/pos",
            component: () => import("@/layouts/posLayout.vue"),
            children: [
                {
                    path: "",
                    name: "POS",
                    component: () => import("@/project/pos/PosView.vue"),
                    meta: { roles: ["Manager", "Cashier", "Admin", "SuperAdmin"], module: "pos" },
                },
            ],
        },
        // ── Manager pages (with sidebar) ──
        {
            path: "/",
            name: "main",
            component: () => import("@/layouts/mainLayoutWithSidebar.vue"),
            children: [
                {
                    path: "",
                    name: "Landing",
                    redirect: () => {
                        const posStore = usePosStore();
                        return posStore.role === "Cashier" ? "/pos" : "/dashboard";
                    },
                },
                {
                    path: "dashboard",
                    name: "Dashboard",
                    component: () => import("@/project/pos/DashboardView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "dashboard" },
                },
                {
                    path: "products",
                    name: "Products",
                    component: () => import("@/project/pos/ProductsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "products" },
                },
                {
                    path: "inventory",
                    name: "Inventory",
                    component: () => import("@/project/pos/InventoryView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "inventory" },
                },
                {
                    path: "purchases",
                    name: "Purchases",
                    component: () => import("@/project/pos/PurchasesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "purchases" },
                },
                {
                    path: "suppliers",
                    name: "Suppliers",
                    component: () => import("@/project/pos/SuppliersView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "suppliers" },
                },
                {
                    path: "returns",
                    name: "Returns",
                    component: () => import("@/project/pos/ReturnsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "returns" },
                },
                {
                    path: "orders",
                    name: "Orders",
                    component: () => import("@/project/pos/OrdersView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "orders" },
                },
                {
                    path: "shifts",
                    name: "AllShifts",
                    component: () => import("@/project/pos/AllShiftsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "shifts" },
                },
                {
                    path: "my-shift",
                    name: "MyShift",
                    component: () => import("@/project/pos/ShiftView.vue"),
                    meta: { roles: ["Manager", "Cashier", "Admin", "SuperAdmin"], module: "shifts" },
                },
                {
                    path: "settings",
                    name: "Settings",
                    component: () => import("@/project/pos/SettingsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "settings" },
                },
                {
                    path: "users",
                    name: "Users",
                    component: () => import("@/project/pos/UsersView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "users" },
                },
                {
                    path: "stock-count",
                    name: "StockCount",
                    component: () => import("@/project/pos/StockCountView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "stock-count" },
                },
                {
                    path: "damages",
                    name: "Damages",
                    component: () => import("@/project/pos/DamagesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "damages" },
                },
                {
                    path: "receivables",
                    name: "Receivables",
                    component: () => import("@/project/pos/ReceivablesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "receivables" },
                },
                {
                    path: "expenses",
                    name: "Expenses",
                    component: () => import("@/project/pos/ExpensesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "expenses" },
                },
                {
                    path: "payroll",
                    name: "Payroll",
                    component: () => import("@/project/pos/PayrollView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "payroll" },
                },
                {
                    path: "reports",
                    name: "Reports",
                    component: () => import("@/project/pos/ReportsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "reports" },
                },
                {
                    path: "notifications",
                    name: "Notifications",
                    component: () => import("@/project/pos/NotificationsView.vue"),
                    meta: { roles: ["Manager", "Cashier", "Admin", "SuperAdmin"], module: "notifications" },
                },
            ],
        },
        // ── Super Admin Portal (Platform Owner Console) ──
        {
            path: "/admin/login",
            name: "superAdminLogin",
            component: () => import("@/superadmin/views/SuperAdminLoginView.vue"),
            meta: { title: "تسجيل دخول منصة الإدارة" }
        },
        {
            path: "/admin",
            component: () => import("@/superadmin/layouts/SuperAdminLayout.vue"),
            meta: { requiresSuperAdmin: true },
            children: [
                {
                    path: "",
                    redirect: "/admin/dashboard",
                },
                {
                    path: "dashboard",
                    name: "superAdminDashboard",
                    component: () => import("@/superadmin/views/SuperAdminDashboardView.vue"),
                    meta: { title: "لوحة مؤشرات المنصة" }
                },
                {
                    path: "tenants",
                    name: "superAdminTenants",
                    component: () => import("@/superadmin/views/TenantsListView.vue"),
                    meta: { title: "إدارة المتاجر والمشتركين" }
                },
                {
                    path: "tenants/create",
                    name: "superAdminTenantCreate",
                    component: () => import("@/superadmin/views/TenantCreateWizard.vue"),
                    meta: { title: "إنشاء وتدشين متجر جديد" }
                },
                {
                    path: "tenants/:id",
                    name: "superAdminTenantDetail",
                    component: () => import("@/superadmin/views/TenantDetailView.vue"),
                    meta: { title: "تفاصيل وإعدادات المتجر" }
                },
                {
                    path: "presets",
                    name: "superAdminPresets",
                    component: () => import("@/superadmin/views/PresetTemplatesView.vue"),
                    meta: { title: "باقات وقوالب الأنشطة" }
                },
                {
                    path: "audit-logs",
                    name: "superAdminAuditLogs",
                    component: () => import("@/superadmin/views/AuditLogsView.vue"),
                    meta: { title: "سجل الرقابة والعمليات" }
                },
                {
                    path: "users",
                    name: "superAdminUsers",
                    component: () => import("@/superadmin/views/SuperAdminUsersView.vue"),
                    meta: { title: "دليل الحسابات وكلمات المرور" }
                },
                {
                    path: "settings",
                    name: "superAdminSettings",
                    component: () => import("@/superadmin/views/SuperAdminSettingsView.vue"),
                    meta: { title: "صحة وإعدادات المنصة" }
                },
            ]
        },
        // ── 404 ──
        {
            path: "/:pathMatch(.*)*",
            name: "NotFound",
            component: () => import("@/project/NotFound.vue"),
        },
    ],
});

// ── Navigation Guards ──
router.beforeEach(async (to, from, next) => {
    // ═════════════════════════════════════════════════════
    // 1. Independent Super Admin Guard (/admin/*)
    // ═════════════════════════════════════════════════════
    if (to.path.startsWith("/admin")) {
        const superAdminToken = localStorage.getItem("superAdminToken");
        const isSuperAdminLogin = to.path === "/admin/login";

        if (isSuperAdminLogin) {
            if (superAdminToken) {
                const target = to.query.redirect || "/admin/tenants/create";
                return next(target);
            }
            return next();
        }

        if (!superAdminToken) {
            return next({ path: "/admin/login", query: { redirect: to.fullPath } });
        }

        return next();
    }

    // ═════════════════════════════════════════════════════
    // 2. Tenant Store App Guard (Standard POS system)
    // ═════════════════════════════════════════════════════
    const hasToken = !!localStorage.getItem("accessToken");
    const posStore = usePosStore();
    const isAuthenticated = posStore.isAuthenticated && hasToken;

    // Public routes
    if (to.name === "login" || to.name === "NotFound") {
        if (isAuthenticated && to.name === "login") {
            // Redirect logged-in users to their default page
            return next(posStore.role === "Cashier" ? "/pos" : "/dashboard");
        }
        return next();
    }

    // Require authentication
    if (!hasToken || !isAuthenticated) {
        return next({ name: "login" });
    }

    // Tenant Module Guard: Block routes whose module is disabled for the store
    if (to.meta && to.meta.module) {
        if (!posStore.hasModule(to.meta.module)) {
            return next(posStore.role === "Cashier" ? "/pos" : "/dashboard");
        }
    }

    // Dynamic Role-based Page Access for non-admins
    const normalizedRole = (posStore.role || "").toLowerCase();
    if (normalizedRole !== "admin" && normalizedRole !== "superadmin") {
        const authorizedPages = (posStore.pages || []).map(p => (p || "").toLowerCase());
        const isPublicPath = to.path === "/" || to.name === "login" || to.name === "NotFound";

        if (!isPublicPath) {
            const targetPath = to.path.toLowerCase();
            let hasAccess = authorizedPages.includes(targetPath);

            // Allow /my-shift if user has access to /shifts or /pos
            if (targetPath === '/my-shift' || targetPath === '/my-shift/') {
                hasAccess = authorizedPages.some(p => p.includes('/shifts') || p.includes('/pos'));
            }

            // If user is Manager, allow pages designated for Manager in route meta
            if (!hasAccess && normalizedRole === 'manager' && to.meta?.roles) {
                const allowedRoles = (to.meta.roles || []).map(r => r.toLowerCase());
                if (allowedRoles.includes('manager')) {
                    hasAccess = true;
                }
            }

            if (!hasAccess) {
                if (authorizedPages.length > 0) {
                    return next(authorizedPages[0]);
                }
                return next(normalizedRole === "cashier" ? "/pos" : "/dashboard");
            }
        }
    }

    next();
});

export default router;

