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
 * Helper to extract a user-friendly error message from an API error response or Error object.
 */
export const getApiErrorMessage = (err, fallbackMessage = "حدث خطأ غير متوقع") => {
    if (!err) return fallbackMessage;
    if (typeof err === "string") return err;
    if (err.response?.data) {
        const data = err.response.data;
        if (typeof data === "string") return data;
        if (data.detail) return data.detail;
        if (data.message) return data.message;
        if (data.title) return data.title;
        if (data.errors && typeof data.errors === "object") {
            const firstKey = Object.keys(data.errors)[0];
            if (firstKey && Array.isArray(data.errors[firstKey]) && data.errors[firstKey].length > 0) {
                return data.errors[firstKey][0];
            }
        }
    }
    return err.message || fallbackMessage;
};


