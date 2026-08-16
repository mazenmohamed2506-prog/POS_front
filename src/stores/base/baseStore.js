import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { LayoutDashboard, Package, Warehouse, Receipt, ShoppingCart, RotateCcw, ClipboardList, Clock, Settings, Users, Truck, ClipboardCheck, AlertTriangle, Wallet, Briefcase, Landmark, PieChart, Bell, Crown } from "lucide-vue-next";

export const useBaseStore = defineStore("base", () => {
    // ── State ──
    const user = ref(null);
    const entityConfiguration = ref({
        dateFormat: "dd/MM/yyyy",
        timeFormat: "HH:mm:ss",
        numberFormat: "#,##0.00",
        numberAppearance: "native",
    });

    // ── Sidebar Menu Model ──
    const menuModel = ref([
        {
            nameAr: "عمليات البيع والمخازن",
            nameEn: "Sales & Inventory",
            items: [
                {
                    nameAr: "لوحة التحكم",
                    nameEn: "Dashboard",
                    icon: LayoutDashboard,
                    to: "/dashboard",
                    module: "dashboard",
                },
                {
                    nameAr: "نقطة البيع",
                    nameEn: "POS",
                    icon: ShoppingCart,
                    to: "/pos",
                    module: "pos",
                },
                {
                    nameAr: "المنتجات",
                    nameEn: "Products",
                    icon: Package,
                    to: "/products",
                    module: "products",
                },
                {
                    nameAr: "المخزون",
                    nameEn: "Inventory",
                    icon: Warehouse,
                    to: "/inventory",
                    module: "inventory",
                },
                {
                    nameAr: "المشتريات",
                    nameEn: "Purchases",
                    icon: Receipt,
                    to: "/purchases",
                    module: "purchases",
                },
                {
                    nameAr: "الموردون",
                    nameEn: "Suppliers",
                    icon: Truck,
                    to: "/suppliers",
                    module: "suppliers",
                },
                {
                    nameAr: "المرتجعات",
                    nameEn: "Returns",
                    icon: RotateCcw,
                    to: "/returns",
                    module: "returns",
                },
                {
                    nameAr: "الطلبات",
                    nameEn: "Orders",
                    icon: ClipboardList,
                    to: "/orders",
                    module: "orders",
                },
                {
                    nameAr: "الجرد",
                    nameEn: "Stock Count",
                    icon: ClipboardCheck,
                    to: "/stock-count",
                    module: "stock-count",
                },
                {
                    nameAr: "التلفيات",
                    nameEn: "Damages",
                    icon: AlertTriangle,
                    to: "/damages",
                    module: "damages",
                },
                {
                    nameAr: "العملاء (ذمم مدينة)",
                    nameEn: "Receivables",
                    icon: Landmark,
                    to: "/receivables",
                    module: "receivables",
                },
            ],
        },
        {
            nameAr: "الإدارة والنظام",
            nameEn: "Administration & System",
            items: [
                {
                    nameAr: "تراخيص ومزايا المحلات",
                    nameEn: "System Permissions",
                    icon: Crown,
                    to: "/system-permissions",
                    module: "system-permissions",
                },
                {
                    nameAr: "متابعة الورديات",
                    nameEn: "All Shifts",
                    icon: Clock,
                    to: "/shifts",
                    module: "shifts",
                },
                {
                    nameAr: "ورديتي",
                    nameEn: "My Shift",
                    icon: Clock,
                    to: "/my-shift",
                    module: "shifts",
                },
                {
                    nameAr: "المستخدمون والصلاحيات",
                    nameEn: "Users & Permissions",
                    icon: Users,
                    to: "/users",
                    module: "users",
                },
                {
                    nameAr: "الإعدادات",
                    nameEn: "Settings",
                    icon: Settings,
                    to: "/settings",
                    module: "settings",
                },
                {
                    nameAr: "مركز التنبيهات",
                    nameEn: "Notifications Center",
                    icon: Bell,
                    to: "/notifications",
                    module: "notifications",
                },
                {
                    nameAr: "المصروفات",
                    nameEn: "Expenses",
                    icon: Wallet,
                    to: "/expenses",
                    module: "expenses",
                },
                {
                    nameAr: "المرتبات",
                    nameEn: "Payroll",
                    icon: Briefcase,
                    to: "/payroll",
                    module: "payroll",
                },
                {
                    nameAr: "التقارير المالية",
                    nameEn: "Reports",
                    icon: PieChart,
                    to: "/reports",
                    module: "reports",
                },
            ],
        },
    ]);

    // ── Getters ──
    const getMenuModel = computed(() => menuModel.value);

    // ── Actions ──
    function init() {
        // Load saved user from localStorage on app start
        const savedUser = localStorage.getItem("user");
        if (savedUser) {
            try {
                user.value = JSON.parse(savedUser);
            } catch {
                user.value = null;
            }
        }
    }

    function setUser(userData) {
        user.value = userData;
        if (userData) {
            localStorage.setItem("user", JSON.stringify(userData));
        } else {
            localStorage.removeItem("user");
        }
    }

    function setMenuModel(model) {
        menuModel.value = model;
    }

    /**
     * Build breadcrumb trail by walking the menu model for the given path.
     * Returns an array of { name, path } from the matched item up to the root.
     */
    function getBreadcrumbs(path, locale = "ar") {
        const crumbs = [];

        function search(items, trail) {
            if (!items) return false;
            for (const item of items) {
                const name = locale === "ar" ? (item.nameAr || item.nameEn || item.label) : (item.nameEn || item.nameAr || item.label);
                const current = [...trail, { name, path: item.to || null }];

                if (item.to === path) {
                    crumbs.push(...current);
                    return true;
                }
                if (item.items && search(item.items, current)) {
                    return true;
                }
            }
            return false;
        }

        search(menuModel.value, []);
        return crumbs;
    }

    return {
        user,
        entityConfiguration,
        menuModel,
        getMenuModel,
        init,
        setUser,
        setMenuModel,
        getBreadcrumbs,
    };
});
