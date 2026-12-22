import { createRouter, createWebHashHistory } from "vue-router";
import { useAuthStore } from "@/stores/base/authStore";
import { useBaseStore } from "@/stores/base/baseStore";
import { isTokenValid } from "@/utilities/functions";

/**
 * Tenant routes. `meta.page` is the permission key (page path) the user needs with "view";
 * it defaults to the route path.
 */
const appRoutes = [
    { path: "dashboard", name: "Dashboard", component: () => import("@/modules/kaya/DashboardView.vue") },
    { path: "calendar", name: "Calendar", component: () => import("@/modules/kaya/CalendarView.vue") },
    { path: "quotations", name: "Quotations", component: () => import("@/modules/kaya/QuotationsView.vue") },
    { path: "quotations/:id(\\d+)", name: "QuotationDetail", component: () => import("@/modules/kaya/QuotationDetailView.vue"), meta: { page: "/quotations" } },
    { path: "events", name: "Events", component: () => import("@/modules/kaya/EventsView.vue") },
    { path: "events/:id(\\d+)", name: "EventDetail", component: () => import("@/modules/kaya/EventDetailView.vue"), meta: { page: "/events" } },
    { path: "clients", name: "Clients", component: () => import("@/modules/kaya/PartnersView.vue"), meta: { page: "/clients", kind: "client" } },
    { path: "clients/:id(\\d+)", name: "ClientDetail", component: () => import("@/modules/kaya/PartnerDetailView.vue"), meta: { page: "/clients", kind: "client" } },
    { path: "suppliers", name: "Suppliers", component: () => import("@/modules/kaya/PartnersView.vue"), meta: { page: "/suppliers", kind: "supplier" } },
    { path: "suppliers/:id(\\d+)", name: "SupplierDetail", component: () => import("@/modules/kaya/PartnerDetailView.vue"), meta: { page: "/suppliers", kind: "supplier" } },
    { path: "catalog", name: "Catalog", component: () => import("@/modules/kaya/CatalogView.vue") },
    { path: "rented-equipment", name: "RentedEquipment", component: () => import("@/modules/kaya/RentedEquipmentView.vue") },
    { path: "client-payments", name: "ClientPayments", component: () => import("@/modules/kaya/MoneyView.vue"), meta: { page: "/client-payments", kind: "client" } },
    { path: "supplier-payments", name: "SupplierPayments", component: () => import("@/modules/kaya/MoneyView.vue"), meta: { page: "/supplier-payments", kind: "supplier" } },
    { path: "expenses", name: "Expenses", component: () => import("@/modules/kaya/MoneyView.vue"), meta: { page: "/expenses", kind: "expense" } },
    { path: "custody", name: "Custody", component: () => import("@/modules/kaya/CustodyView.vue") },
    // An employee opens their own advance from the self-service portal; the API checks ownership.
    { path: "custody/:id(\\d+)", name: "CustodyDetail", component: () => import("@/modules/kaya/CustodyDetailView.vue"), meta: { page: ["/custody", "/hr/portal", "/permissions/approve-settlements", "/permissions/final-approve-settlements"] } },
    { path: "reports", name: "Reports", component: () => import("@/modules/kaya/ReportsView.vue") },
    { path: "settings/custom-fields", name: "CustomFields", component: () => import("@/modules/kaya/CustomFieldsView.vue"), meta: { page: "/settings" } },
    { path: "hr", name: "HrDashboard", component: () => import("@/modules/hr/views/HrDashboardView.vue") },
    { path: "hr/employees", name: "HrEmployees", component: () => import("@/modules/hr/views/EmployeesView.vue") },
    { path: "hr/payslips", name: "HrPayslips", component: () => import("@/modules/hr/views/PayslipsView.vue") },
    { path: "hr/adjustments", name: "HrAdjustments", component: () => import("@/modules/hr/views/AdjustmentsView.vue") },
    { path: "hr/payments", name: "HrPayments", component: () => import("@/modules/hr/views/PaymentsLogView.vue") },
    { path: "hr/attendance", name: "HrAttendance", component: () => import("@/modules/hr/views/AttendanceView.vue") },
    { path: "hr/leaves", name: "HrLeaves", component: () => import("@/modules/hr/views/LeavesView.vue") },
    { path: "hr/portal", name: "HrPortal", component: () => import("@/modules/hr/views/EssPortalView.vue") },
    { path: "payroll", name: "Payroll", component: () => import("@/modules/finance/views/PayrollView.vue") },
    { path: "users", name: "Users", component: () => import("@/modules/identity/views/UsersView.vue") },
    { path: "rbac", name: "Roles", component: () => import("@/modules/identity/views/RolesView.vue") },
    { path: "settings", name: "Settings", component: () => import("@/modules/settings/views/SettingsView.vue") },
    { path: "notifications", name: "Notifications", component: () => import("@/modules/settings/views/NotificationsView.vue") },
];

const router = createRouter({
    history: createWebHashHistory(import.meta.env.BASE_URL),
    routes: [
        {
            path: "/login",
            name: "login",
            component: () => import("@/modules/identity/views/LoginView.vue"),
        },
        {
            path: "/",
            name: "main",
            component: () => import("@/layouts/mainLayoutWithSidebar.vue"),
            children: [
                { path: "", name: "Landing", redirect: () => firstAllowedPath() },
                ...appRoutes,
            ],
        },
        // ── Platform super-admin console ──
        {
            path: "/admin/login",
            name: "superAdminLogin",
            component: () => import("@/superadmin/views/SuperAdminLoginView.vue"),
            meta: { title: "تسجيل دخول منصة الإدارة" },
        },
        {
            path: "/admin",
            component: () => import("@/superadmin/layouts/SuperAdminLayout.vue"),
            meta: { requiresSuperAdmin: true },
            children: [
                { path: "", redirect: "/admin/dashboard" },
                { path: "dashboard", name: "superAdminDashboard", component: () => import("@/superadmin/views/SuperAdminDashboardView.vue"), meta: { title: "لوحة مؤشرات المنصة" } },
                { path: "tenants", name: "superAdminTenants", component: () => import("@/superadmin/views/TenantsListView.vue"), meta: { title: "إدارة الشركات" } },
                { path: "tenants/create", name: "superAdminTenantCreate", component: () => import("@/superadmin/views/TenantCreateWizard.vue"), meta: { title: "إنشاء شركة جديدة" } },
                { path: "tenants/:id", name: "superAdminTenantDetail", component: () => import("@/superadmin/views/TenantDetailView.vue"), meta: { title: "تفاصيل الشركة" } },
                { path: "audit-logs", name: "superAdminAuditLogs", component: () => import("@/superadmin/views/AuditLogsView.vue"), meta: { title: "سجل الرقابة والعمليات" } },
                { path: "users", name: "superAdminUsers", component: () => import("@/superadmin/views/SuperAdminUsersView.vue"), meta: { title: "دليل الحسابات" } },
                { path: "settings", name: "superAdminSettings", component: () => import("@/superadmin/views/SuperAdminSettingsView.vue"), meta: { title: "صحة وإعدادات المنصة" } },
            ],
        },
        {
            path: "/:pathMatch(.*)*",
            name: "NotFound",
            component: () => import("@/modules/identity/views/NotFound.vue"),
        },
    ],
});

/** The first sidebar page the user may open; the 404 page when there is none. */
function firstAllowedPath() {
    const auth = useAuthStore();
    const base = useBaseStore();
    for (const group of base.getMenuModel) {
        for (const item of group.items) {
            if (auth.hasPage(item.to) && router.resolve(item.to).name !== "NotFound") return item.to;
        }
    }
    return "/no-access"; // public 404 page; avoids redirect loops for users without any page
}

router.beforeEach((to) => {
    // 1. Platform super-admin console (/admin/*) has its own token.
    if (to.path.startsWith("/admin")) {
        const live = isTokenValid(localStorage.getItem("superAdminToken"));
        if (to.path === "/admin/login") return live ? (to.query.redirect || "/admin/dashboard") : true;
        if (!live) {
            localStorage.removeItem("superAdminToken");
            localStorage.removeItem("superAdminUser");
            return { path: "/admin/login", query: { redirect: to.fullPath } };
        }
        return true;
    }

    // 2. Tenant app.
    const auth = useAuthStore();
    const tokenLive = isTokenValid(localStorage.getItem("accessToken"));
    if (!tokenLive && auth.user) auth.logout();
    const signedIn = tokenLive && !!auth.user;

    if (to.name === "login") return signedIn ? firstAllowedPath() : true;
    if (to.name === "NotFound") return true;
    if (!signedIn) {
        return { name: "login", query: to.fullPath && to.fullPath !== "/" ? { redirect: to.fullPath } : undefined };
    }

    if (to.name === "Landing") return true;

    const page = to.meta.page ?? to.matched[to.matched.length - 1]?.path;
    if (![page].flat().some((p) => auth.hasPage(p))) return firstAllowedPath();
    return true;
});

export default router;
