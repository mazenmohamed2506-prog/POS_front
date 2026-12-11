import { defineStore } from "pinia";
import { ref, computed } from "vue";
import {
    LayoutDashboard, CalendarDays, FileSignature, PartyPopper, Building2,
    Truck, FolderTree, PackageCheck,
    HandCoins, Banknote, Receipt, WalletCards, ChartPie,
    BriefcaseBusiness, Users, Layers, Coins, TrendingUp, Clock, FileText, CircleUser,
    ShieldCheck, KeyRound, Settings, Bell,
} from "lucide-vue-next";

/** Sidebar structure (spec section 10). Every item has its own icon. */
export const KAYA_MENU = [
    {
        nameAr: "الفعاليات والعملاء",
        nameEn: "Events & Clients",
        items: [
            { nameAr: "لوحة التحكم", nameEn: "Dashboard", icon: LayoutDashboard, to: "/dashboard" },
            { nameAr: "التقويم", nameEn: "Calendar", icon: CalendarDays, to: "/calendar" },
            { nameAr: "عروض الأسعار", nameEn: "Quotations", icon: FileSignature, to: "/quotations" },
            { nameAr: "الفعاليات", nameEn: "Events", icon: PartyPopper, to: "/events" },
            { nameAr: "العملاء", nameEn: "Clients", icon: Building2, to: "/clients" },
        ],
    },
    {
        nameAr: "الموردون والأصناف",
        nameEn: "Suppliers & Items",
        items: [
            { nameAr: "الموردون", nameEn: "Suppliers", icon: Truck, to: "/suppliers" },
            { nameAr: "دليل الأصناف والتصنيفات", nameEn: "Item Catalog & Categories", icon: FolderTree, to: "/catalog" },
            { nameAr: "المعدات المستأجرة", nameEn: "Rented Equipment", icon: PackageCheck, to: "/rented-equipment" },
        ],
    },
    {
        nameAr: "المالية",
        nameEn: "Finance",
        items: [
            { nameAr: "مدفوعات العملاء", nameEn: "Client Payments", icon: HandCoins, to: "/client-payments" },
            { nameAr: "مدفوعات الموردين", nameEn: "Supplier Payments", icon: Banknote, to: "/supplier-payments" },
            { nameAr: "المصروفات التشغيلية", nameEn: "Operating Expenses", icon: Receipt, to: "/expenses" },
            { nameAr: "العهد والتسويات", nameEn: "Custody Advances & Settlements", icon: WalletCards, to: "/custody" },
            { nameAr: "التقارير المالية", nameEn: "Financial Reports", icon: ChartPie, to: "/reports" },
        ],
    },
    {
        nameAr: "الموارد البشرية",
        nameEn: "Human Resources",
        items: [
            { nameAr: "لوحة الموارد البشرية", nameEn: "HR Dashboard", icon: BriefcaseBusiness, to: "/hr" },
            { nameAr: "دليل الموظفين", nameEn: "Employees Directory", icon: Users, to: "/hr/employees" },
            { nameAr: "مسير وقسائم الرواتب", nameEn: "Salary Slips", icon: Layers, to: "/hr/payslips" },
            { nameAr: "السلف والخصومات والمكافآت", nameEn: "Advances & Bonuses", icon: Coins, to: "/hr/adjustments" },
            { nameAr: "سجل المدفوعات", nameEn: "Payments History", icon: TrendingUp, to: "/hr/payments" },
            { nameAr: "الحضور والانصراف", nameEn: "Time & Attendance", icon: Clock, to: "/hr/attendance" },
            { nameAr: "الإجازات والعقود", nameEn: "Leaves & Contracts", icon: FileText, to: "/hr/leaves" },
            { nameAr: "بوابة الموظف (ESS)", nameEn: "Employee Self-Service", icon: CircleUser, to: "/hr/portal" },
        ],
    },
    {
        nameAr: "الإدارة والنظام",
        nameEn: "Administration & System",
        items: [
            { nameAr: "المستخدمون", nameEn: "Users", icon: ShieldCheck, to: "/users" },
            { nameAr: "الأدوار والصلاحيات", nameEn: "Roles & Permissions", icon: KeyRound, to: "/rbac" },
            { nameAr: "الإعدادات", nameEn: "Settings", icon: Settings, to: "/settings" },
            { nameAr: "مركز التنبيهات", nameEn: "Notification Center", icon: Bell, to: "/notifications" },
        ],
    },
];

export const useBaseStore = defineStore("base", () => {
    const entityConfiguration = ref({
        dateFormat: "dd/MM/yyyy",
        timeFormat: "HH:mm:ss",
        numberFormat: "#,##0.00",
        numberAppearance: "native",
    });

    const menuModel = ref(KAYA_MENU);
    const getMenuModel = computed(() => menuModel.value);

    /** Breadcrumb trail ({ name, path }) for a route path, walking the menu model. */
    function getBreadcrumbs(path, locale = "ar") {
        const crumbs = [];

        function search(items, trail) {
            if (!items) return false;
            for (const item of items) {
                const name = locale === "ar" ? (item.nameAr || item.nameEn) : (item.nameEn || item.nameAr);
                const current = [...trail, { name, path: item.to || null }];
                if (item.to === path) {
                    crumbs.push(...current);
                    return true;
                }
                if (item.items && search(item.items, current)) return true;
            }
            return false;
        }

        search(menuModel.value, []);
        return crumbs;
    }

    return { entityConfiguration, menuModel, getMenuModel, getBreadcrumbs };
});
