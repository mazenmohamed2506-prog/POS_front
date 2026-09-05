import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { LayoutDashboard, Package, Warehouse, Receipt, ShoppingCart, RotateCcw, ClipboardList, Clock, Settings, Users, User, Calendar, Truck, ClipboardCheck, AlertTriangle, Wallet, Briefcase, Landmark, PieChart, Bell, Crown, FileText, HeartPulse, ShieldAlert, AlertOctagon, BookOpen, Pill, Building2, Layers, Coins, TrendingUp, DollarSign, UserCheck, GitBranch, Network, Bike, Radio, Navigation, MapPin } from "lucide-vue-next";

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
            nameAr: "قسم الصيدلية والرعاية",
            nameEn: "Pharmacy & Healthcare",
            items: [
                {
                    nameAr: "دليل الأدوية والأسعار",
                    nameEn: "Drug Directory",
                    icon: Pill,
                    to: "/pharmacy/directory",
                    module: "prescriptions",
                    feature: "hasPrescriptions",
                },
                {
                    nameAr: "الروشتات والوصفات الطبية",
                    nameEn: "Prescriptions",
                    icon: FileText,
                    to: "/prescriptions",
                    module: "prescriptions",
                    feature: "hasPrescriptions",
                },
                {
                    nameAr: "الملفات الطبية للمرضى",
                    nameEn: "Patient Profiles",
                    icon: HeartPulse,
                    to: "/pharmacy/patients",
                    module: "patientProfiles",
                    feature: "hasPatientProfiles",
                },
                {
                    nameAr: "سجل أدوية الجدول والرقابة",
                    nameEn: "Controlled Substances",
                    icon: ShieldAlert,
                    to: "/pharmacy/controlled-substances",
                    module: "controlledSubstances",
                    feature: "hasControlledSubstances",
                },
                {
                    nameAr: "سحب الأدوية والتشغيلات",
                    nameEn: "Drug Recalls",
                    icon: AlertOctagon,
                    to: "/pharmacy/recalls",
                    module: "drugRecalls",
                    feature: "hasDrugRecalls",
                },
            ],
        },
        {
            nameAr: "عمليات البيع والمخازن",
            nameEn: "Sales & Inventory",
            navKey: "salesGroup",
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
                    navKey: "products",
                },
                {
                    nameAr: "المخزون",
                    nameEn: "Inventory",
                    icon: Warehouse,
                    to: "/inventory",
                    module: "inventory",
                    navKey: "inventory",
                },
                {
                    nameAr: "المشتريات",
                    nameEn: "Purchases",
                    icon: Receipt,
                    to: "/purchases",
                    module: "purchases",
                    navKey: "purchases",
                },
                {
                    nameAr: "كشكول النواقص",
                    nameEn: "Want Book / Shortages",
                    icon: BookOpen,
                    to: "/shortages",
                    module: "inventory",
                    navKey: "shortages",
                },
                {
                    nameAr: "الموردون",
                    nameEn: "Suppliers",
                    icon: Truck,
                    to: "/suppliers",
                    module: "suppliers",
                    navKey: "suppliers",
                },
                {
                    nameAr: "مرتجعات الموردين",
                    nameEn: "Vendor Returns",
                    icon: RotateCcw,
                    to: "/supplier-returns",
                    module: "purchases",
                    navKey: "supplierReturns",
                },
                {
                    nameAr: "المرتجعات",
                    nameEn: "Returns",
                    icon: RotateCcw,
                    to: "/returns",
                    module: "returns",
                    navKey: "returns",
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
                    navKey: "stockCount",
                },
                {
                    nameAr: "التلفيات",
                    nameEn: "Damages",
                    icon: AlertTriangle,
                    to: "/damages",
                    module: "damages",
                    navKey: "damages",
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
            nameAr: "قسم التوصيل والدليفري والأسطول",
            nameEn: "Delivery & Fleet Operations",
            navKey: "deliveryGroup",
            items: [
                {
                    nameAr: "إدارة عمليات التوصيل والأسطول",
                    nameEn: "Delivery & Fleet Management",
                    icon: Bike,
                    to: "/delivery",
                    module: "delivery",
                },
                {
                    nameAr: "بوابة وتطبيق الكابتن",
                    nameEn: "Driver Mobile Portal",
                    icon: Navigation,
                    to: "/driver-portal",
                    module: "delivery",
                },
            ],
        },
        {
            nameAr: "الموارد البشرية والموظفين",
            nameEn: "Human Resources & Staff",
            navKey: "hrGroup",
            items: [
                {
                    nameAr: "لوحة تحكم الموارد البشرية",
                    nameEn: "HR Dashboard",
                    icon: Building2,
                    to: "/hr",
                    module: "hr",
                    navKey: "hrDashboard",
                },
                {
                    nameAr: "سجل ودليل الموظفين",
                    nameEn: "Employees Directory",
                    icon: Users,
                    to: "/hr/employees",
                    module: "hr",
                    navKey: "hrEmployees",
                },
                {
                    nameAr: "مسير وقسائم الرواتب",
                    nameEn: "Salary Slips",
                    icon: Layers,
                    to: "/hr/payslips",
                    module: "hr",
                    navKey: "hrPayslips",
                },
                {
                    nameAr: "السلف والخصومات والمكافآت",
                    nameEn: "Advances & Bonuses",
                    icon: Coins,
                    to: "/hr/adjustments",
                    module: "hr",
                    navKey: "hrAdjustments",
                },
                {
                    nameAr: "سجل المدفوعات والتقارير",
                    nameEn: "Payments History",
                    icon: TrendingUp,
                    to: "/hr/payments",
                    module: "hr",
                    navKey: "hrPayments",
                },
                {
                    nameAr: "الحضور والانصراف والمناوبات",
                    nameEn: "Time & Attendance",
                    icon: Clock,
                    to: "/hr/attendance",
                    module: "hr",
                    navKey: "hrAttendance",
                },
                {
                    nameAr: "الإجازات والعقود والوثائق",
                    nameEn: "Leaves & Contracts",
                    icon: Calendar,
                    to: "/hr/leaves",
                    module: "hr",
                    navKey: "hrLeaves",
                },
                {
                    nameAr: "بوابة الموظف الذاتية (ESS)",
                    nameEn: "Employee Self Service",
                    icon: User,
                    to: "/hr/portal",
                    module: "hr",
                    navKey: "hrPortal",
                },
            ],
        },
        {
            nameAr: "الإدارة والنظام",
            nameEn: "Administration & System",
            items: [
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
                    nameAr: "لوحة تحكم الفروع",
                    nameEn: "Branches Dashboard",
                    icon: Network,
                    to: "/branches/dashboard",
                    module: "settings",
                },
                {
                    nameAr: "الفروع والمستودعات",
                    nameEn: "Branches & Warehouses",
                    icon: GitBranch,
                    to: "/branches",
                    module: "settings",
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
