import axios from "axios";
import { useToastStore } from "@/stores/base/toastStore";
import { getApiErrorMessage } from "@/utilities/functions";

const apiClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || "",
    headers: {
        Accept: "application/json",
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0",
    },
});

apiClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("accessToken");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        config.headers["Accept-Language"] = localStorage.getItem("selectedLocale") || "ar";
        return config;
    },
    (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
    (response) => {
        const toastStore = useToastStore();
        if (response.config.method && response.config.method !== "get") {
            const disableToast = response.config.headers?.disableToast;

            if (!disableToast) {
                const isAr = (localStorage.getItem("selectedLocale") || "ar") === "ar";
                const msg = response.data?.returnMessage || response.data?.message;
                const method = response.config.method.toLowerCase();
                
                if (method === "post") {
                    const defaultMsg = isAr ? "تم إضافة وحفظ البيانات بنجاح في النظام" : "Data created and saved successfully";
                    const title = isAr ? "عملية إضافة ناجحة" : "Created Successfully";
                    toastStore.addSuccessToast(msg || defaultMsg, title);
                } else if (method === "put" || method === "patch") {
                    const defaultMsg = isAr ? "تم تحديث وحفظ التعديلات بنجاح" : "Modifications updated and saved successfully";
                    const title = isAr ? "عملية تعديل ناجحة" : "Updated Successfully";
                    toastStore.addSuccessToast(msg || defaultMsg, title);
                } else if (method === "delete") {
                    const defaultMsg = isAr ? "تم حذف البيانات وإلغاؤها بنجاح" : "Data deleted successfully";
                    const title = isAr ? "عملية حذف ناجحة" : "Deleted Successfully";
                    toastStore.addSuccessToast(msg || defaultMsg, title);
                }
            }
        }
        return response;
    },
    async (error) => {
        const config = error.config;
        const status = error?.response?.status ?? error.status ?? null;
        const isAr = (localStorage.getItem("selectedLocale") || "ar") === "ar";

        // Automatic retry logic for network errors (e.g., ERR_CONNECTION_REFUSED) or 5xx server errors
        const isNetworkOrServerError = !error.response || (status >= 500 && status < 600);
        if (config && isNetworkOrServerError) {
            config.__retryCount = config.__retryCount || 0;
            if (config.__retryCount < 3) {
                config.__retryCount += 1;
                // Wait between 1000ms and 1500ms silently before retrying
                const delay = Math.floor(Math.random() * (1500 - 1000 + 1)) + 1000;
                await new Promise(resolve => setTimeout(resolve, delay));
                return apiClient(config);
            }
        }

        const disableToast = config?.headers?.disableToast || config?.disableToast;
        const toastStore = useToastStore();

        if (status === 300) {
            const data = error?.response?.data;
            const msg = data?.detail || data?.message || data?.returnMessage || (isAr ? "تنبيه متعلق بقواعد العمل في النظام" : "Business rule notice");
            if (!disableToast) {
                toastStore.addWarningToast(msg, isAr ? "تنبيه عملي" : "Notice");
            }
            return Promise.reject(error);
        }

        if (status === 401) {
            const isLoginRequest = error.config?.url?.toLowerCase().includes("login");
            const onLoginPage = window.location.hash.includes("/login") || window.location.pathname === "/login" || window.location.pathname === "/";
            if (isLoginRequest || onLoginPage) {
                return Promise.reject(error);
            }

            // Session expired or token invalid – purge all store & admin session keys
            [
                "accessToken", "refreshToken", "expiresAt", "posUser", "posRole",
                "posPages", "posModules", "posFeatures", "posSettings", "posCart",
                "activeBranchId", "activeBranchName", "posCustomerId", "currentShift",
                "superAdminToken", "superAdminUser", "userCode", "userName", "user"
            ].forEach((k) => localStorage.removeItem(k));

            if (!window.location.hash.includes("/login")) {
                window.location.hash = "/login";
            }
            return Promise.reject(error);
        } else if (status === 403) {
            if (!disableToast) {
                toastStore.addErrorToast(
                    isAr ? "ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء" : "You do not have sufficient permissions to perform this action.",
                    isAr ? "غير مصرح بالعملية" : "Forbidden"
                );
            }
        } else if (status === 404) {
            if (!disableToast) {
                toastStore.addErrorToast(
                    isAr ? "السجل أو البيانات المطلوبة غير موجودة في النظام" : "The requested record was not found on the server.",
                    isAr ? "العنصر غير موجود" : "Not Found"
                );
            }
        } else if (status === 400) {
            if (!disableToast) {
                const errorMsg = getApiErrorMessage(error, isAr ? "يرجى مراجعة الحقول والبيانات المدخلة" : "Input data validation error");
                toastStore.addErrorToast(errorMsg, isAr ? "تنبيه في البيانات" : "Validation Error");
            }
        } else {
            if (!disableToast) {
                const defaultMsg = error.message === "Network Error"
                    ? (isAr ? "تعذر الاتصال بالخادم، يرجى التأكد من تشغيل السيرفر أو الاتصال بالشبكة" : "Network error, please ensure server is running")
                    : (isAr ? "حدث خطأ أثناء معالجة الطلب، يرجى المحاولة مرة أخرى" : "An unexpected server error occurred");
                const errorMsg = getApiErrorMessage(error, defaultMsg);
                toastStore.addErrorToast(errorMsg, isAr ? "خطأ في النظام" : "Server Error");
            }
        }
        return Promise.reject(error);
    }
);

export default apiClient;

// async function refreshAuthToken() {
//     try {
//         const response = await axios.post(`${import.meta.env.VITE_API}/auth/refresh`, {
//             token: getFromLocalStorage('refreshToken'),
//         });

//         const { token } = response.data;
//         if (token) {
//             localStorage.setItem('token', token);
//             return token;
//         }
//         return null;
//     } catch (error) {
//         console.error('Failed to refresh token:', error);
//         return null;
//     }
// }
