import { KAYA_MENU } from "@/stores/base/baseStore";
import { PERMISSION_KEYS } from "@/stores/base/authStore";

/** The five actions a page permission can grant, in display order. */
export const ACTIONS = [
    { key: "view", ar: "عرض", en: "View" },
    { key: "create", ar: "إضافة", en: "Create" },
    { key: "edit", ar: "تعديل", en: "Edit" },
    { key: "delete", ar: "حذف", en: "Delete" },
    { key: "approve", ar: "اعتماد", en: "Approve" },
];

/** Pages that are only permission switches (no screen): they grant or deny a capability. */
const SPECIAL_PERMISSIONS = {
    nameAr: "صلاحيات خاصة",
    nameEn: "Special permissions",
    items: [
        { to: PERMISSION_KEYS.viewCosts, nameAr: "عرض التكلفة والأرباح", nameEn: "View costs & profits", switchOnly: true },
        { to: PERMISSION_KEYS.approveSettlements, nameAr: "اعتماد التسويات (المستوى الأول)", nameEn: "Approve settlements (first level)", switchOnly: true },
        { to: PERMISSION_KEYS.finalApproveSettlements, nameAr: "الاعتماد النهائي للتسويات", nameEn: "Final settlement approval", switchOnly: true },
        { to: PERMISSION_KEYS.overrideOpenAdvance, nameAr: "صرف عهدة مع وجود عهدة مفتوحة", nameEn: "Issue advance while one is open", switchOnly: true },
    ],
};

/** Pages that exist in the backend but are not sidebar items. */
const EXTRA_PAGES = [{ to: "/payroll", nameAr: "الرواتب", nameEn: "Payroll", group: "الموارد البشرية" }];

/**
 * Groups of permission rows for the matrix, joined to the backend page catalog (id + path).
 * Pages the backend does not know are dropped; backend pages missing here land in "Other".
 */
export function buildPermissionGroups(pages, locale = "ar") {
    const byPath = new Map(pages.map(p => [p.path.toLowerCase(), p]));
    const used = new Set();
    const label = (o) => (locale === "ar" ? o.nameAr : o.nameEn);

    const toRow = (item) => {
        const page = byPath.get(item.to.toLowerCase());
        if (!page) return null;
        used.add(page.id);
        return { pageId: page.id, path: page.path, label: label(item), switchOnly: !!item.switchOnly };
    };

    const groups = [...KAYA_MENU, SPECIAL_PERMISSIONS].map(group => {
        const extras = EXTRA_PAGES.filter(e => e.group === group.nameAr);
        return {
            label: label(group),
            rows: [...group.items, ...extras].map(toRow).filter(Boolean),
        };
    });

    const others = pages.filter(p => !used.has(p.id)).map(p => ({ pageId: p.id, path: p.path, label: p.name, switchOnly: false }));
    if (others.length) groups.push({ label: locale === "ar" ? "أخرى" : "Other", rows: others });

    return groups.filter(g => g.rows.length);
}

export function roleLabel(name, locale = "ar") {
    const ar = { Admin: "مدير النظام", Manager: "مدير", Accountant: "محاسب", Employee: "موظف" };
    return locale === "ar" ? ar[name] ?? name : name;
}
