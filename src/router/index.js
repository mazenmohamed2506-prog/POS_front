import { createRouter, createWebHashHistory } from "vue-router";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { isTokenValid } from "@/utilities/functions";

const router = createRouter({
    history: createWebHashHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: "/login",
            name: "login",
            component: () => import("@/modules/identity/views/LoginView.vue"),
        },
        // ── Full-screen POS (Cashier) ──
        {
            path: "/pos",
            component: () => import("@/layouts/posLayout.vue"),
            children: [
                {
                    path: "",
                    name: "POS",
                    component: () => import("@/modules/pos/views/PosView.vue"),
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
                        const token = localStorage.getItem("accessToken");
                        const posStore = usePosStore();
                        if (!isTokenValid(token) || !posStore.user) {
                            return "/login";
                        }
                        return posStore.role === "Cashier" ? "/pos" : "/dashboard";
                    },
                },
                {
                    path: "dashboard",
                    name: "Dashboard",
                    component: () => import("@/modules/analytics/views/DashboardView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "dashboard" },
                },
                {
                    path: "products",
                    name: "Products",
                    component: () => import("@/modules/catalog/views/ProductsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "products" },
                },
                {
                    path: "inventory",
                    name: "Inventory",
                    component: () => import("@/modules/inventory/views/InventoryView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "inventory" },
                },
                {
                    path: "purchases",
                    name: "Purchases",
                    component: () => import("@/modules/purchases/views/PurchasesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "purchases" },
                },
                {
                    path: "suppliers",
                    name: "Suppliers",
                    component: () => import("@/modules/purchases/views/SuppliersView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "suppliers" },
                },
                {
                    path: "supplier-returns",
                    name: "SupplierReturns",
                    component: () => import("@/modules/purchases/views/SupplierReturnsView.vue"),
                    meta: { roles: ["Manager", "Admin", "Pharmacist", "SuperAdmin"], module: "purchases" },
                },
                {
                    path: "returns",
                    name: "Returns",
                    component: () => import("@/modules/pos/views/ReturnsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "returns" },
                },
                {
                    path: "orders",
                    name: "Orders",
                    component: () => import("@/modules/pos/views/OrdersView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "orders" },
                },
                {
                    path: "delivery",
                    name: "Delivery",
                    component: () => import("@/modules/pos/views/DeliveryView.vue"),
                    meta: { roles: ["Cashier", "Manager", "Admin", "SuperAdmin"], module: "delivery" },
                },
                {
                    path: "driver-portal",
                    name: "DriverPortal",
                    component: () => import("@/modules/pos/views/DriverPortalView.vue"),
                    meta: { roles: ["Driver", "Cashier", "Manager", "Admin", "SuperAdmin"], module: "delivery" },
                },
                {
                    path: "shifts",
                    name: "AllShifts",
                    component: () => import("@/modules/pos/views/AllShiftsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "shifts" },
                },
                {
                    path: "my-shift",
                    name: "MyShift",
                    component: () => import("@/modules/pos/views/ShiftView.vue"),
                    meta: { roles: ["Manager", "Cashier", "Admin", "SuperAdmin"], module: "shifts" },
                },
                {
                    path: "settings",
                    name: "Settings",
                    component: () => import("@/modules/settings/views/SettingsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "settings" },
                },
                {
                    path: "users",
                    name: "Users",
                    component: () => import("@/modules/identity/views/UsersView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "users" },
                },
                {
                    path: "stock-count",
                    name: "StockCount",
                    component: () => import("@/modules/inventory/views/StockCountView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "stock-count" },
                },
                {
                    path: "damages",
                    name: "Damages",
                    component: () => import("@/modules/inventory/views/DamagesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "damages" },
                },
                {
                    path: "shortages",
                    name: "Shortages",
                    component: () => import("@/modules/inventory/views/ShortagesView.vue"),
                    meta: { roles: ["Manager", "Admin", "Pharmacist", "SuperAdmin", "Cashier"], module: "inventory" },
                },
                {
                    path: "receivables",
                    name: "Receivables",
                    component: () => import("@/modules/customers/views/ReceivablesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "receivables" },
                },
                {
                    path: "expenses",
                    name: "Expenses",
                    component: () => import("@/modules/finance/views/ExpensesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "expenses" },
                },
                {
                    path: "payroll",
                    name: "Payroll",
                    redirect: "/hr",
                },
                // ── HR Module Routes ──
                {
                    path: "hr",
                    name: "HrDashboard",
                    component: () => import("@/modules/hr/views/HrDashboardView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "hr" },
                },
                {
                    path: "hr/employees",
                    name: "HrEmployees",
                    component: () => import("@/modules/hr/views/EmployeesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "hr" },
                },
                {
                    path: "hr/payslips",
                    name: "HrPayslips",
                    component: () => import("@/modules/hr/views/PayslipsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "hr" },
                },
                {
                    path: "hr/adjustments",
                    name: "HrAdjustments",
                    component: () => import("@/modules/hr/views/AdjustmentsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "hr" },
                },
                {
                    path: "hr/payments",
                    name: "HrPayments",
                    component: () => import("@/modules/hr/views/PaymentsLogView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "hr" },
                },
                {
                    path: "hr/attendance",
                    name: "HrAttendance",
                    component: () => import("@/modules/hr/views/AttendanceView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "hr" },
                },
                {
                    path: "hr/leaves",
                    name: "HrLeaves",
                    component: () => import("@/modules/hr/views/LeavesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "hr" },
                },
                {
                    path: "hr/portal",
                    name: "HrPortal",
                    component: () => import("@/modules/hr/views/EssPortalView.vue"),
                    meta: { roles: ["Cashier", "Delivery", "Pharmacist", "Doctor", "Accountant", "HR", "Manager", "Admin", "SuperAdmin"], module: "hr" },
                },
                {
                    path: "reports",
                    name: "Reports",
                    component: () => import("@/modules/analytics/views/ReportsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "reports" },
                },
                {
                    path: "notifications",
                    name: "Notifications",
                    component: () => import("@/modules/settings/views/NotificationsView.vue"),
                    meta: { roles: ["Manager", "Cashier", "Admin", "SuperAdmin"], module: "notifications" },
                },
                // ── Pharmacy Module Routes ──
                {
                    path: "prescriptions",
                    name: "Prescriptions",
                    component: () => import("@/modules/pharmacy/views/PrescriptionsView.vue"),
                    meta: { roles: ["Manager", "Cashier", "Admin", "SuperAdmin"], module: "prescriptions", feature: "hasPrescriptions" },
                },
                {
                    path: "pharmacy/patients",
                    name: "PatientProfiles",
                    component: () => import("@/modules/pharmacy/views/PatientProfilesView.vue"),
                    meta: { roles: ["Manager", "Cashier", "Admin", "SuperAdmin"], module: "patientProfiles", feature: "hasPatientProfiles" },
                },
                {
                    path: "pharmacy/controlled-substances",
                    name: "ControlledSubstances",
                    component: () => import("@/modules/pharmacy/views/ControlledSubstancesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "controlledSubstances", feature: "hasControlledSubstances" },
                },
                {
                    path: "pharmacy/recalls",
                    name: "DrugRecalls",
                    component: () => import("@/modules/pharmacy/views/DrugRecallsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "drugRecalls", feature: "hasDrugRecalls" },
                },
                {
                    path: "pharmacy/directory",
                    name: "DrugDirectory",
                    component: () => import("@/modules/pharmacy/views/DrugDirectoryView.vue"),
                    meta: { roles: ["Manager", "Cashier", "Admin", "Pharmacist", "SuperAdmin"], module: "prescriptions", feature: "hasPrescriptions" },
                },
                // ── Multi-Branch & Permissions Routes ──
                {
                    path: "branches/dashboard",
                    alias: ["branches-dashboard"],
                    name: "BranchesDashboard",
                    component: () => import("@/modules/settings/views/BranchesDashboardView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "settings" },
                },
                {
                    path: "branches",
                    alias: ["settings/branches"],
                    name: "Branches",
                    component: () => import("@/modules/settings/views/BranchesView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "settings" },
                },
                {
                    path: "settings/branches",
                    redirect: "/branches",
                },
                {
                    path: "branch-pricing",
                    name: "BranchPricing",
                    component: () => import("@/modules/catalog/views/BranchPricingView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "products" },
                },
                {
                    path: "delegated-permissions",
                    name: "DelegatedPermissions",
                    component: () => import("@/modules/identity/views/DelegatedPermissionsView.vue"),
                    meta: { roles: ["Manager", "Admin", "SuperAdmin"], module: "users" },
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
                    path: "hierarchy-tree",
                    name: "superAdminHierarchyTree",
                    component: () => import("@/superadmin/views/SuperAdminHierarchyTreeView.vue"),
                    meta: { title: "الهيكل الشجري للمنظومة" }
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
            component: () => import("@/modules/identity/views/NotFound.vue"),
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
        const isSuperTokenLive = isTokenValid(superAdminToken);
        const isSuperAdminLogin = to.path === "/admin/login";

        if (isSuperAdminLogin) {
            if (isSuperTokenLive) {
                const target = to.query.redirect || "/admin/tenants/create";
                return next(target);
            }
            return next();
        }

        if (!isSuperTokenLive) {
            localStorage.removeItem("superAdminToken");
            localStorage.removeItem("superAdminUser");
            return next({ path: "/admin/login", query: { redirect: to.fullPath } });
        }

        return next();
    }

    // ═════════════════════════════════════════════════════
    // 2. Tenant Store App Guard (Standard POS system)
    // ═════════════════════════════════════════════════════
    const token = localStorage.getItem("accessToken");
    const posStore = usePosStore();
    const isTokenLive = isTokenValid(token);

    if (!isTokenLive && (token || posStore.user)) {
        // Token has expired or is invalid! Clear all stale session data cleanly
        posStore.logout();
    }

    const isAuthenticated = isTokenLive && !!posStore.user;

    // Public routes
    if (to.name === "login" || to.name === "NotFound") {
        if (isAuthenticated && to.name === "login") {
            // Redirect logged-in users to their default page
            return next(posStore.role === "Cashier" ? "/pos" : "/dashboard");
        }
        return next();
    }

    // Require authentication
    if (!isAuthenticated) {
        return next({ name: "login", query: to.fullPath && to.fullPath !== "/" ? { redirect: to.fullPath } : undefined });
    }

    // Feature Flag Guard: Block routes whose feature is disabled for the store
    if (to.meta && to.meta.feature) {
        const isPharm = posStore.tenantFeatures?.businessType?.toLowerCase()?.includes("pharm") || 
                        posStore.tenantFeatures?.BusinessType?.toLowerCase()?.includes("pharm") ||
                        posStore.tenantFeatures?.businessType === "صيدلية" ||
                        posStore.tenantFeatures?.BusinessType === "صيدلية" ||
                        posStore.hasFeature("prescriptions");
        if (isPharm && ["hasPrescriptions", "hasPatientProfiles", "hasControlledSubstances", "hasDrugRecalls"].includes(to.meta.feature)) {
            // Pharmacy routes allowed for pharmacy store
        } else if (!posStore.hasFeature(to.meta.feature)) {
            return next(posStore.role === "Cashier" ? "/pos" : "/dashboard");
        }
    }

    // Tenant Module Guard: Block routes whose module is disabled for the store
    // Skip if the route already has a feature flag (feature guard above already validated)
    if (to.meta && to.meta.module && !to.meta.feature) {
        if (!posStore.hasModule(to.meta.module)) {
            return next(posStore.role === "Cashier" ? "/pos" : "/dashboard");
        }
    }

    // Dynamic Role-based Page Access (strictly for ALL store roles based on backend RBAC)
    const normalizedRole = (posStore.role || posStore.user?.role || localStorage.getItem("posRole") || "").toLowerCase();
    const isPlatformSuperAdmin = normalizedRole === "superadmin";

    if (!isPlatformSuperAdmin) {
        const authorizedPages = (posStore.pages || []).map(p => (p || "").toLowerCase().trim());
        const isPublicPath = to.path === "/" || to.name === "login" || to.name === "NotFound";

        if (!isPublicPath && authorizedPages.length > 0) {
            const targetPath = to.path.toLowerCase().trim();
            let hasAccess = authorizedPages.includes(targetPath);

            // Allow /my-shift if user has access to /shifts or /pos
            if (targetPath === '/my-shift' || targetPath === '/my-shift/') {
                hasAccess = authorizedPages.some(p => p.includes('/shifts') || p.includes('/pos') || p.includes('/my-shift'));
            }

            // Allow sub-pages if parent module route is authorized
            if (targetPath.startsWith('/pharmacy/') && authorizedPages.some(p => p.includes('/prescriptions') || p.includes(targetPath))) {
                hasAccess = true;
            }
            if (targetPath.startsWith('/hr/') && authorizedPages.some(p => p.includes('/hr') || p.includes('/payroll') || p.includes(targetPath))) {
                hasAccess = true;
            }
            if (targetPath.startsWith('/branches/') && authorizedPages.some(p => p.includes('/branches') || p.includes('/settings') || p.includes(targetPath))) {
                hasAccess = true;
            }

            if (!hasAccess) {
                const fallbackRoute = authorizedPages.includes("/pos") ? "/pos" : (authorizedPages[0] || "/pos");
                return next(fallbackRoute);
            }
        }
    }

    next();
});

export default router;

