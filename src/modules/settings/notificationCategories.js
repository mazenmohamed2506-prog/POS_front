import { PartyPopper, FileSignature, HandCoins, WalletCards, BriefcaseBusiness, ShieldAlert } from "lucide-vue-next";

/** Notification categories; the key matches Notification.Category on the backend. */
export const NOTIFICATION_CATEGORIES = [
    { key: "events", ar: "الفعاليات", en: "Events", icon: PartyPopper },
    { key: "quotations", ar: "عروض الأسعار", en: "Quotations", icon: FileSignature },
    { key: "payments", ar: "المدفوعات والمستحقات", en: "Payments & dues", icon: HandCoins },
    { key: "custody", ar: "العهد والتسويات", en: "Custody", icon: WalletCards },
    { key: "hr", ar: "الموارد البشرية", en: "HR", icon: BriefcaseBusiness },
    { key: "system", ar: "النظام", en: "System", icon: ShieldAlert },
];

export function categoryOptions(locale = "ar") {
    return [
        { key: "all", label: locale === "ar" ? "الكل" : "All" },
        ...NOTIFICATION_CATEGORIES.map(c => ({ key: c.key, label: locale === "ar" ? c.ar : c.en })),
    ];
}

export function categoryIcon(category) {
    return NOTIFICATION_CATEGORIES.find(c => c.key === category?.toLowerCase())?.icon ?? ShieldAlert;
}
