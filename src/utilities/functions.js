import { useBaseStore } from "@/stores/base/baseStore";
import { useToastStore } from "@/stores/base/toastStore";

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
 * Helper to clean and translate technical errors into human-friendly Arabic messages.
 */
export const sanitizeErrorString = (str) => {
    if (!str || typeof str !== "string") return "";
    let clean = str.trim();

    // If it contains Arabic characters, it is already localized
    // We just clean off technical prefixes like "Error: ", "Exception: ", etc.
    const hasArabic = /[\u0600-\u06FF]/.test(clean);
    if (hasArabic) {
        clean = clean
            .replace(/^(error|exception|system\.exception|validation error)\s*:\s*/i, "")
            .replace(/^[.\s:]+/, "")
            .replace(/[.\s:]+$/, "");
        return clean;
    }

    const lower = clean.toLowerCase();

    // 1. Network & Connectivity
    if (lower.includes("network error") || lower.includes("failed to fetch") || lower.includes("err_connection_refused") || lower.includes("econnrefused")) {
        return "تعذر الاتصال بالخادم، يرجى التأكد من اتصال الإنترنت أو تشغيل السيرفر";
    }
    if (lower.includes("timeout") || lower.includes("econnaborted") || lower.includes("request timed out")) {
        return "استغرقت الاستجابة وقتاً أطول من المتوقع، يرجى إعادة المحاولة";
    }

    // 2. Database / EF Core / SQL Server Constraints
    if (lower.includes("foreign key") || lower.includes("reference constraint") || lower.includes("conflicted with the reference constraint")) {
        return "لا يمكن حذف هذا السجل لارتباطه ببيانات وعمليات أخرى في النظام";
    }
    if (lower.includes("duplicate key") || lower.includes("unique key") || lower.includes("already exists") || lower.includes("unique constraint") || lower.includes("ix_")) {
        return "هذا السجل أو الاسم أو الكود مسجل بالفعل في النظام ولا يمكن تكراره";
    }
    if (lower.includes("concurrency") || lower.includes("dbupdateconcurrencyexception")) {
        return "تم تعديل هذه البيانات بواسطة مستخدم آخر، يرجى تحديث الصفحة والمحاولة مجدداً";
    }
    if (lower.includes("string or binary data would be truncated")) {
        return "القيمة المدخلة في أحد الحقول تتجاوز الحد الأقصى المسموح به";
    }

    // 3. Validation & Model Binding
    if (lower.includes("the json value could not be converted") || lower.includes("bytepositioninline") || lower.includes("path: $.")) {
        return "تنسيق البيانات المدخلة غير صحيح أو غير متوافق مع النظام";
    }
    if (lower.includes("cost price must be greater than zero") || (lower.includes("cost") && lower.includes("greater than")) || lower.includes("costprice")) {
        return "سعر الشراء (التكلفة) يجب أن يكون أكبر من الصفر";
    }
    if (lower.includes("quantity must be greater than zero") || (lower.includes("quantity") && lower.includes("greater than"))) {
        return "الكمية يجب أن تكون أكبر من الصفر";
    }
    if (lower.includes("supplier id is required") || lower.includes("supplier is required") || lower.includes("supplierid")) {
        return "يرجى اختيار المورد أولاً";
    }
    if (lower.includes("at least one purchase item is required") || lower.includes("at least one item")) {
        return "يجب إضافة صنف واحد على الأقل في الفاتورة";
    }
    if (lower.includes("total amount is required") || (lower.includes("total amount") && lower.includes("greater than"))) {
        return "إجمالي الفاتورة يجب أن يكون أكبر من الصفر";
    }
    if (lower.includes("payment status is required")) {
        return "يرجى تحديد حالة الدفع";
    }
    if (lower.includes("must be greater than zero") || lower.includes("must be greater than")) {
        return "يجب إدخال قيمة صحيحة أكبر من الصفر";
    }
    if (lower.includes("is required") || lower.includes("the dto field is required") || lower.includes("one or more validation errors")) {
        return "يرجى التأكد من ملء جميع الحقول والبيانات المطلوبة بشكل صحيح";
    }
    if (lower.includes("invalid email") || lower.includes("not a valid email")) {
        return "عنوان البريد الإلكتروني المدخل غير صالح";
    }
    if (lower.includes("invalid phone")) {
        return "رقم الهاتف المدخل غير صالح";
    }

    // 4. Identity & Authentication / Authorization
    if (lower.includes("unauthorized") || lower.includes("token expired") || lower.includes("invalid token")) {
        return "انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول للمتابعة";
    }
    if (lower.includes("forbidden") || lower.includes("not authorized") || lower.includes("permission denied") || lower.includes("do not have permission")) {
        return "ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء";
    }
    if (lower.includes("invalid username or password") || lower.includes("invalid credentials") || lower.includes("incorrect password")) {
        return "اسم المستخدم أو كلمة المرور غير صحيحة";
    }
    if (lower.includes("locked out") || lower.includes("user is locked")) {
        return "تم قفل الحساب مؤقتاً بسبب تكرار محاولات تسجيل الدخول الخاطئة";
    }

    // 5. Business Logic / Inventory / POS / Pharmacy
    if (lower.includes("expired_batch") || lower.includes("batch expired") || lower.includes("is expired")) {
        return "تاريخ صلاحية الدفعة منتهي، لا يمكن إتمام العملية";
    }
    if (lower.includes("insufficient stock") || lower.includes("out of stock") || lower.includes("not enough quantity")) {
        return "الرصيد المتاح بالمخزن غير كافٍ لتنفيذ هذا الإجراء";
    }
    if (lower.includes("barcode is already") || lower.includes("barcode already")) {
        return "رمز الباركود مسجل بالفعل لمنتج آخر";
    }
    if (lower.includes("session is closed") || lower.includes("already completed")) {
        return "جلسة الجرد مغلقة أو مكتملة ولا يمكن التعديل عليها";
    }
    if (lower.includes("insufficient balance") || lower.includes("payment failed")) {
        return "الرصيد غير كافٍ أو فشلت عملية الدفع";
    }
    if (lower.includes("cannot delete active")) {
        return "لا يمكن حذف هذا العنصر وهو في حالة نشطة، يرجى تعطيله أولاً";
    }

    // 6. Generic HTTP status texts & Axios status code strings
    if (lower.includes("status code 400") || lower.includes("bad request")) {
        return "بيانات الطلب غير صحيحة، يرجى التأكد من ملء جميع الحقول والأسعار المطلوبة";
    }
    if (lower.includes("status code 404") || lower.includes("not found")) {
        return "السجل أو البيانات المطلوبة غير موجودة في النظام";
    }
    if (lower.includes("status code 403")) {
        return "ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء";
    }
    if (lower.includes("status code 401")) {
        return "انتهت صلاحية الجلسة، يرجى إعادة تسجيل الدخول";
    }
    if (lower.includes("internal server error") || lower.includes("server error") || lower.includes("status code 500")) {
        return "حدث خطأ غير متوقع في الخادم، يرجى المحاولة مرة أخرى لاحقاً";
    }
    if (lower.includes("bad gateway") || lower.includes("service unavailable") || lower.includes("status code 502") || lower.includes("status code 503")) {
        return "خدمة الخادم غير متوفرة حالياً، يرجى المحاولة بعد قليل";
    }
    if (lower.includes("request failed with status code")) {
        return "فشلت العملية، يرجى مراجعة البيانات المدخلة والمحاولة مجدداً";
    }

    // 7. Technical exception fallback
    if (lower.includes("exception") || lower.includes("nullreference") || lower.includes("at ") || lower.includes("error occurred")) {
        return "حدث خطأ أثناء معالجة الطلب، يرجى المحاولة مرة أخرى";
    }

    // Clean remaining technical punctuation
    clean = clean.replace(/^[.\s:]+/, "").replace(/[.\s:]+$/, "");
    return clean || "حدث خطأ أثناء تنفيذ العملية";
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
        if (data.errors && typeof data.errors === "object") {
            const messages = Object.values(data.errors).flat().map(sanitizeErrorString).filter(Boolean);
            if (messages.length > 0) {
                return messages.join(" • ");
            }
        }
        if (data.detail) {
            const sanitized = sanitizeErrorString(data.detail);
            if (sanitized) return sanitized;
        }
        if (data.message) {
            const sanitized = sanitizeErrorString(data.message);
            if (sanitized) return sanitized;
        }
        if (data.title && !data.title.includes("One or more validation errors")) {
            const sanitized = sanitizeErrorString(data.title);
            if (sanitized) return sanitized;
        }
    }
    
    if (err.message) {
        const sanitized = sanitizeErrorString(err.message);
        if (sanitized) return sanitized;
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

/**
 * Safely decodes the payload of a JWT token.
 * Returns null if the token is missing, invalid, or malformed.
 */
export const decodeJwtPayload = (token) => {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    try {
        const base64Url = parts[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const jsonPayload = decodeURIComponent(
            atob(base64)
                .split("")
                .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                .join("")
        );
        return JSON.parse(jsonPayload);
    } catch {
        try {
            return JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
        } catch {
            return null;
        }
    }
};

/**
 * Checks if a JWT token is structurally valid and has not expired.
 * @param {string|null|undefined} token
 * @param {number} skewSeconds - Grace period in seconds (default: 15s)
 * @returns {boolean} True if the token is valid and active
 */
export const isTokenValid = (token, skewSeconds = 15) => {
    if (!token) return false;
    const payload = decodeJwtPayload(token);
    if (!payload || !payload.exp) return false;
    const nowInSeconds = Math.floor(Date.now() / 1000);
    return payload.exp > nowInSeconds + skewSeconds;
};

/**
 * Validates that startDate is not after endDate.
 * If invalid:
 * - Shows an error toast with the reason
 * - Returns false
 * If valid:
 * - Returns true
 */
export const validateDateRange = (startDate, endDate, options = {}) => {
    if (!startDate || !endDate) return true;

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) return true;

    // Compare date parts only (year, month, day)
    const sDate = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
    const eDate = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();

    if (sDate > eDate) {
        try {
            const toastStore = useToastStore();
            const isAr = (localStorage.getItem("selectedLocale") || "ar") === "ar";
            const message = options.message || (isAr
                ? "تاريخ البدء لا يمكن أن يكون بعد تاريخ الانتهاء، يرجى تحديد فترة زمنية صحيحة"
                : "Start date cannot be after end date. Please select a valid date range.");
            const title = options.title || (isAr ? "خطأ في تحديد الفترة" : "Invalid Date Range");
            toastStore.addErrorToast(message, title);
        } catch (e) {
            console.warn("Could not dispatch toast from validateDateRange:", e);
        }
        return false;
    }

    return true;
};

