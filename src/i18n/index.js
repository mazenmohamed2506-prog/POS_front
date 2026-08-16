import { createI18n } from "vue-i18n";
import ar from "./locales/ar.json";
import en from "./locales/en.json";

const savedLocale = localStorage.getItem("selectedLocale") || "ar";

export const primeVueLocales = {
    ar: {
        startsWith: "يبدأ بـ",
        contains: "يحتوي على",
        notContains: "لا يحتوي على",
        endsWith: "ينتهي بـ",
        equals: "يساوي",
        notEquals: "لا يساوي",
        noFilter: "بدون تصفية",
        lt: "أقل من",
        lte: "أقل من أو يساوي",
        gt: "أكبر من",
        gte: "أكبر من أو يساوي",
        dateIs: "التاريخ هو",
        dateIsNot: "التاريخ ليس",
        dateBefore: "التاريخ قبل",
        dateAfter: "التاريخ بعد",
        clear: "مسح",
        apply: "تطبيق",
        matchAll: "مطابقة الكل",
        matchAny: "مطابقة أي",
        addRule: "إضافة شرط",
        removeRule: "حذف الشرط",
        accept: "نعم",
        reject: "لا",
        choose: "اختيار",
        upload: "رفع",
        cancel: "إلغاء",
        dayNames: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"],
        dayNamesShort: ["أحد", "إثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"],
        dayNamesMin: ["ح", "ن", "ث", "ر", "خ", "ج", "س"],
        monthNames: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
        monthNamesShort: ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
        today: "اليوم",
        weekHeader: "أسبوع",
        firstDayOfWeek: 6,
        dateFormat: "dd/mm/yy",
        weak: "ضعيف",
        medium: "متوسط",
        strong: "قوي",
        passwordPrompt: "أدخل كلمة المرور",
        emptyFilterMessage: "لا توجد نتائج",
        emptyMessage: "لا توجد خيارات متاحة",
        aria: {
            trueLabel: "صحيح",
            falseLabel: "خطأ",
            nullLabel: "غير محدد",
            star: "1 نجمة",
            stars: "{star} نجوم",
            selectAll: "تحديد كل العناصر",
            unselectAll: "إلغاء تحديد كل العناصر",
            close: "إغلاق",
            previous: "السابق",
            next: "التالي",
            pageLabel: "صفحة {page}",
            firstPageLabel: "الصفحة الأولى",
            lastPageLabel: "الصفحة الأخيرة",
            rowsPerPageLabel: "صفوف لكل صفحة",
            jumpToPageDropdownLabel: "الانتقال إلى قائمة الصفحة المنسدلة",
            jumpToPageInputLabel: "الانتقال إلى حقل إدخال الصفحة",
            selectRow: "تم تحديد الصف",
            unselectRow: "تم إلغاء تحديد الصف",
            expandRow: "تم توسيع الصف",
            collapseRow: "تم طي الصف",
            showFilterMenu: "عرض قائمة التصفية",
            hideFilterMenu: "إخفاء قائمة التصفية",
            filterOperator: "عامل التصفية",
            filterConstraint: "قيد التصفية",
            editRow: "تعديل الصف",
            saveEdit: "حفظ التعديل",
            cancelEdit: "إلغاء التعديل",
            listView: "عرض كقائمة",
            gridView: "عرض كشبكة",
            slide: "شريحة",
            slideNumber: "{slideNumber}",
            zoomImage: "تكبير الصورة",
            zoomIn: "تكبير",
            zoomOut: "تصغير",
            rotateRight: "تدوير لليمين",
            rotateLeft: "تدوير لليسار"
        }
    },
    en: {
        startsWith: "Starts with",
        contains: "Contains",
        notContains: "Not contains",
        endsWith: "Ends with",
        equals: "Equals",
        notEquals: "Not equals",
        noFilter: "No Filter",
        lt: "Less than",
        lte: "Less than or equal to",
        gt: "Greater than",
        gte: "Greater than or equal to",
        dateIs: "Date is",
        dateIsNot: "Date is not",
        dateBefore: "Date is before",
        dateAfter: "Date is after",
        clear: "Clear",
        apply: "Apply",
        matchAll: "Match All",
        matchAny: "Match Any",
        addRule: "Add Rule",
        removeRule: "Remove Rule",
        accept: "Yes",
        reject: "No",
        choose: "Choose",
        upload: "Upload",
        cancel: "Cancel",
        dayNames: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
        dayNamesShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        dayNamesMin: ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"],
        monthNames: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
        monthNamesShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        today: "Today",
        weekHeader: "Wk",
        firstDayOfWeek: 0,
        dateFormat: "dd/mm/yy",
        weak: "Weak",
        medium: "Medium",
        strong: "Strong",
        passwordPrompt: "Enter a password",
        emptyFilterMessage: "No results found",
        emptyMessage: "No available options",
        aria: {
            trueLabel: "True",
            falseLabel: "False",
            nullLabel: "Not Selected",
            star: "1 star",
            stars: "{star} stars",
            selectAll: "All items selected",
            unselectAll: "All items unselected",
            close: "Close",
            previous: "Previous",
            next: "Next",
            pageLabel: "Page {page}",
            firstPageLabel: "First Page",
            lastPageLabel: "Last Page",
            rowsPerPageLabel: "Rows per page",
            jumpToPageDropdownLabel: "Jump to Page Dropdown",
            jumpToPageInputLabel: "Jump to Page Input",
            selectRow: "Row Selected",
            unselectRow: "Row Unselected",
            expandRow: "Row Expanded",
            collapseRow: "Row Collapsed",
            showFilterMenu: "Show Filter Menu",
            hideFilterMenu: "Hide Filter Menu",
            filterOperator: "Filter Operator",
            filterConstraint: "Filter Constraint",
            editRow: "Row Edit",
            saveEdit: "Save Edit",
            cancelEdit: "Cancel Edit",
            listView: "List View",
            gridView: "Grid View",
            slide: "Slide",
            slideNumber: "{slideNumber}",
            zoomImage: "Zoom Image",
            zoomIn: "Zoom In",
            zoomOut: "Zoom Out",
            rotateRight: "Rotate Right",
            rotateLeft: "Rotate Left"
        }
    }
};

export const i18n = createI18n({
    legacy: false,
    locale: savedLocale,
    fallbackLocale: "ar",
    globalInjection: true,
    messages: {
        ar,
        en
    }
});

export function applyLocaleAttributes(locale) {
    document.documentElement.setAttribute("dir", locale === "ar" ? "rtl" : "ltr");
    document.documentElement.setAttribute("lang", locale);
}

export function setAppLocale(locale, primeVueInstance = null) {
    i18n.global.locale.value = locale;
    localStorage.setItem("selectedLocale", locale);
    applyLocaleAttributes(locale);

    if (primeVueInstance && primeVueInstance.config) {
        primeVueInstance.config.locale = primeVueLocales[locale] || primeVueLocales.ar;
    }
}

export default i18n;
