import { useBaseStore } from "@/stores/base/baseStore";

const monthNamesAr = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const monthNamesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthShortEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const toArabicNumerals = (str) => {
    const arabicNumerals = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return String(str).split('').map(char => {
        const digit = parseInt(char);
        return isNaN(digit) ? char : arabicNumerals[digit];
    }).join('');
};

const getEffectiveLocale = () => {
    return localStorage.getItem("selectedLocale") || "ar";
};

export const formatDate = (date, formatStringInput = null, localeInput = null) => {
    if (!date) return '';
    const d = new Date(date);
    const locale = localeInput || getEffectiveLocale();
    const baseStore = useBaseStore();
    let formatString = formatStringInput || baseStore.entityConfiguration?.dateFormat || "dd/MM/yyyy";

    if (locale === "ar" && !formatString.includes(' ')) {
        formatString = formatString.split('').reverse().join('');
    }

    const day = d.getDate();
    const month = d.getMonth() + 1;
    const monthIndex = d.getMonth();
    const year = d.getFullYear();

    const monthLong = locale === "ar" ? monthNamesAr[monthIndex] : monthNamesEn[monthIndex];
    const monthShort = locale === "ar" ? monthNamesAr[monthIndex] : monthShortEn[monthIndex];

    let result = formatString
        .replace('MMMM', monthLong)
        .replace('MMM', monthShort)
        .replace('dd', String(day).padStart(2, '0'))
        .replace('d', String(day))
        .replace('MM', String(month).padStart(2, '0'))
        .replace('M', String(month))
        .replace('yyyy', String(year))
        .replace('yy', String(year).slice(-2));

    if (locale === "ar") {
        result = toArabicNumerals(result);
        result = result.replace(/,/g, '،');
    }
    return result;
};

export const formatTime = (date, formatStringInput = null) => {
    if (!date) return '';

    const d = new Date(date);
    const locale = getEffectiveLocale();
    const baseStore = useBaseStore();
    const formatString = formatStringInput || baseStore.entityConfiguration?.timeFormat || "HH:mm:ss";

    const hours24 = d.getHours();
    const hours12 = hours24 % 12 || 12;
    const minutes = d.getMinutes();
    const seconds = d.getSeconds();
    const ampmAr = hours24 >= 12 ? 'م' : 'ص';
    const ampm = hours24 >= 12 ? 'PM' : 'AM';

    let result = formatString
        .replace('HH', String(hours24).padStart(2, '0'))
        .replace('hh', String(hours12).padStart(2, '0'))
        .replace('mm', String(minutes).padStart(2, '0'))
        .replace('ss', String(seconds).padStart(2, '0'))
        .replace('tt', locale === "ar" ? ampmAr : ampm);

    if (locale === "ar") {
        result = toArabicNumerals(result);
    }
    return result;
};

export const formatNumber = (number) => {
    if (number === null || number === undefined || number === '') return '';

    const n = parseFloat(number);
    if (isNaN(n)) return '';

    const locale = getEffectiveLocale();
    const formatString = "#,##0.00";

    const hasThousandsSeparator = formatString.includes(',') || formatString.includes(' ');
    const thousandsSeparator = formatString.includes(',') ? ',' : ' ';
    const decimalCount = formatString.includes('.')
        ? formatString.split('.')[1]?.replace(/[^0#]/g, '').length || 0
        : 0;

    const parts = Math.abs(n).toFixed(decimalCount).split('.');
    let integerPart = parts[0];
    const decimalPart = parts[1];

    if (hasThousandsSeparator) {
        integerPart = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, thousandsSeparator);
    }

    let result = decimalCount > 0 ? `${integerPart}.${decimalPart}` : integerPart;

    if (n < 0) result = `-${result}`;

    if (locale === "ar") {
        result = toArabicNumerals(result);
        if (thousandsSeparator === ',') {
            result = result.replace(/,/g, '،');
        }
    }

    return result;
};

export const extractBirthDateFromNationalId = (nationalId) => {
    if (!nationalId || nationalId.length !== 14) return null;

    const century = nationalId.charAt(0);
    const year = nationalId.substring(1, 3);
    const month = nationalId.substring(3, 5);
    const day = nationalId.substring(5, 7);

    // Check century (2 = 1900-1999, 3 = 2000-2099)
    if (century !== '2' && century !== '3') return null;

    const fullYear = (century === '2' ? 1900 : 2000) + parseInt(year);
    const monthIndex = parseInt(month) - 1;
    const dayNum = parseInt(day);

    // Strict date validation
    const date = new Date(fullYear, monthIndex, dayNum);
    if (
        !isNaN(date.getTime()) &&
        date.getFullYear() === fullYear &&
        date.getMonth() === monthIndex &&
        date.getDate() === dayNum
    ) {
        return date;
    }

    return null;
};

export const extractGenderFromNationalId = (nationalId) => {
    if (!nationalId || nationalId.length !== 14) return null;

    const genderDigit = parseInt(nationalId.charAt(12));
    if (isNaN(genderDigit)) return null;

    // Odd = Male (1), Even = Female (2)
    return genderDigit % 2 !== 0 ? 1 : 2;
};

export const getFullName = (entity) => {
    if (!entity) return "";
    return [entity.firstName, entity.middleName, entity.lastName].filter(Boolean).join(" ");
};

/**
 * Unified helper to resolve product image URL to absolute backend asset URL.
 */
export const getProductImageUrl = (path) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:') || path.startsWith('blob:')) {
        return path;
    }
    const apiUrl = import.meta.env.VITE_API_URL || '';
    const baseOrigin = apiUrl.replace(/\/api\/?$/, '');
    return `${baseOrigin}${path.startsWith('/') ? '' : '/'}${path}`;
};

/**
 * Helper to clean and translate technical errors into human-friendly messages.
 */
export const sanitizeErrorString = (str) => {
    if (!str || typeof str !== "string") return "";
    let clean = str.trim();

    // Clean JSON parser / .NET deserialization errors
    if (clean.includes("The JSON value could not be converted") || clean.includes("BytePositionInLine") || clean.includes("Path: $.")) {
        return "تنسيق البيانات المدخلة غير صحيح أو غير متوافق مع النظام";
    }
    if (clean.includes("The dto field is required") || clean.includes("One or more validation errors occurred")) {
        return "يرجى التأكد من استكمال كافة الحقول والبيانات المطلوبة";
    }
    if (clean.includes("EXPIRED_BATCH")) {
        return "تاريخ صلاحية الدفعة منتهي، لا يمكن إتمام العملية";
    }
    if (clean.toLowerCase().includes("insufficient stock")) {
        return "الرصيد المتاح بالمخزن غير كافٍ لتنفيذ هذا الإجراء";
    }

    // Remove leading/trailing technical noise
    clean = clean.replace(/^[.\s:]+/, "").replace(/[.\s:]+$/, "");
    return clean;
};

/**
 * Helper to extract a user-friendly error message from an API error response or Error object.
 */
export const getApiErrorMessage = (err, fallbackMessage = "حدث خطأ أثناء تنفيذ العملية") => {
    if (!err) return fallbackMessage;
    if (typeof err === "string") return sanitizeErrorString(err) || fallbackMessage;
    
    if (err.response?.data) {
        const data = err.response.data;
        if (typeof data === "string") {
            const sanitized = sanitizeErrorString(data);
            return sanitized || fallbackMessage;
        }
        if (data.detail) {
            const sanitized = sanitizeErrorString(data.detail);
            if (sanitized) return sanitized;
        }
        if (data.message) {
            const sanitized = sanitizeErrorString(data.message);
            if (sanitized) return sanitized;
        }
        if (data.errors && typeof data.errors === "object") {
            const messages = Object.values(data.errors).flat().map(sanitizeErrorString).filter(Boolean);
            if (messages.length > 0) {
                return messages.join(" • ");
            }
        }
        if (data.title && !data.title.includes("One or more validation errors")) {
            const sanitized = sanitizeErrorString(data.title);
            if (sanitized) return sanitized;
        }
    }
    
    if (err.message && err.message !== "Network Error" && !err.message.includes("status code")) {
        return sanitizeErrorString(err.message) || fallbackMessage;
    }
    
    return fallbackMessage;
};

/**
 * Generates an RFC4122 version 4 compliant UUID.
 * Works seamlessly across all environments (HTTP, HTTPS, non-secure contexts, older browsers).
 */
export const generateUUID = () => {
    // 1. Try native crypto.randomUUID if available (Secure contexts / HTTPS / modern Node)
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        try {
            return crypto.randomUUID();
        } catch {
            // Fall through to manual generation
        }
    }

    // 2. Try crypto.getRandomValues if available
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        try {
            const bytes = new Uint8Array(16);
            crypto.getRandomValues(bytes);
            bytes[6] = (bytes[6] & 0x0f) | 0x40; // Version 4
            bytes[8] = (bytes[8] & 0x3f) | 0x80; // Variant 10xx
            const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
            return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
        } catch {
            // Fall through to Math.random fallback
        }
    }

    // 3. Robust fallback using timestamp, performance.now, and Math.random
    let d = new Date().getTime();
    let d2 = (typeof performance !== 'undefined' && performance.now && performance.now() * 1000) || 0;
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        let r = Math.random() * 16;
        if (d > 0) {
            r = (d + r) % 16 | 0;
            d = Math.floor(d / 16);
        } else if (d2 > 0) {
            r = (d2 + r) % 16 | 0;
            d2 = Math.floor(d2 / 16);
        } else {
            r = r | 0;
        }
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
};
