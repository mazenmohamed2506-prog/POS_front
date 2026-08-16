import axios from "axios";
import { useToastStore } from "@/stores/base/toastStore";

let refreshPromise = null;

const AUTH_BASE_URL = import.meta.env.VITE_API_URL || "";

const decodeJwt = (token) => {
    try {
        return JSON.parse(atob(token.split(".")[1]));
    } catch (err) {
        console.warn("Failed to decode token", err);
        return null;
    }
};

const isExpiringSoon = (token, skewSeconds = 45) => {
    const payload = decodeJwt(token);
    if (!payload?.exp) return false;
    const now = Date.now() / 1000;
    return payload.exp - now < skewSeconds;
};

const refreshAccessToken = async () => {
    // De-duplicate concurrent refresh calls
    if (refreshPromise) return refreshPromise;

    const storedRefreshToken = localStorage.getItem("refreshToken");
    if (!storedRefreshToken) throw new Error("No refresh token available");

    refreshPromise = axios
        .post(
            `${AUTH_BASE_URL}/TUser/refreshToken`,
            { refreshToken: storedRefreshToken },
            { headers: { Accept: "application/json" } }
        )
        .then((res) => {
            const data = res.data?.singleObject ?? res.data;
            const newAccess = data.token;
            const newRefresh = data.refreshToken;
            localStorage.setItem("accessToken", newAccess);
            if (newRefresh) localStorage.setItem("refreshToken", newRefresh);
            return newAccess;
        })
        .catch((err) => {
            console.error("Token refresh failed", err);
            // Clear tokens so the user is forced to login again
            ["accessToken", "refreshToken", "expiresAt", "userCode",
             "userName", "userDesc", "groupCode", "groupName", "role", "user"]
                .forEach((k) => localStorage.removeItem(k));
            throw err;
        })
        .finally(() => {
            refreshPromise = null;
        });

    return refreshPromise;
};

const ensureFreshToken = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) return null;
    if (isExpiringSoon(token)) {
        try {
            return await refreshAccessToken();
        } catch {
            return null;
        }
    }
    return token;
};

//const router = useRouter();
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
    async (config) => {
        let token = await ensureFreshToken();
        if (!token) {
            token = localStorage.getItem("accessToken");
        }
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

        const toastStore = useToastStore();

        if (status === 300) {
            const data = error?.response?.data;
            const msg = data?.detail || data?.message || data?.returnMessage || (isAr ? "تنبيه متعلق بقواعد العمل في النظام" : "Business rule notice");
            toastStore.addWarningToast(`${isAr ? 'السبب' : 'Reason'}: ${msg}`, isAr ? "تنبيه عملي" : "Notice");
            return Promise.reject(error);
        }

        if (status === 401) {
            const isLoginRequest = error.config?.url?.toLowerCase().includes("login");
            const onLoginPage = window.location.hash.includes("/login") || window.location.pathname === "/login" || window.location.pathname === "/";
            const originalRequest = error.config || {};
            if (isLoginRequest || onLoginPage) {
                return Promise.reject(error);
            }
            if (!originalRequest._retry) {
                originalRequest._retry = true;
                try {
                    const newToken = await refreshAccessToken();
                    if (newToken) {
                        originalRequest.headers = originalRequest.headers || {};
                        originalRequest.headers.Authorization = `Bearer ${newToken}`;
                        return apiClient(originalRequest);
                    }
                } catch (refreshErr) {
                    console.warn("Silent refresh failed", refreshErr);
                    [
                        "accessToken", "refreshToken", "expiresAt",
                        "userCode", "userName", "userDesc",
                        "groupCode", "groupName", "role", "user",
                    ].forEach((k) => localStorage.removeItem(k));
                    window.location.hash = "/login";
                    return Promise.reject(refreshErr);
                }
            }

            [
                "accessToken", "refreshToken", "expiresAt",
                "userCode", "userName", "userDesc",
                "groupCode", "groupName", "role", "user",
            ].forEach((k) => localStorage.removeItem(k));
            console.warn("Unauthorized access – redirecting to login");
            window.location.hash = "/login";
        } else if (status === 403) {
            toastStore.addErrorToast(
                isAr ? "السبب: ليس لديك الصلاحيات الكافية لتنفيذ هذا الإجراء." : "Reason: You do not have sufficient permissions to perform this action.",
                isAr ? "غير مصرح بالعملية" : "Forbidden"
            );
        } else if (status === 404) {
            toastStore.addErrorToast(
                isAr ? "السبب: السجل أو الصفحة المطلوبة غير موجودة بالخادم." : "Reason: The requested record or page was not found on the server.",
                isAr ? "العنصر غير موجود" : "Not Found"
            );
        } else if (status === 400) {
            const data = error?.response?.data;
            let reasonStr = isAr ? "خطأ في البيانات المدخلة" : "Input data validation error";
            if (data) {
                if (data.errors) {
                    const messages = Object.values(data.errors).flat();
                    reasonStr = messages.join(' \n ') || (isAr ? 'يرجى مراجعة الحقول والبيانات المدخلة' : 'Please check input fields');
                } else if (data.detail) {
                    reasonStr = data.detail;
                } else if (data.message) {
                    reasonStr = data.message;
                } else if (typeof data === 'string') {
                    reasonStr = data;
                }
            }
            toastStore.addErrorToast(`${isAr ? 'السبب' : 'Reason'}: ${reasonStr}`, isAr ? "خطأ في مدخلات البيانات" : "Validation Error");
        } else {
            const reasonStr = error?.response?.data?.detail 
                || error?.response?.data?.message 
                || (error.message === "Network Error" 
                    ? (isAr ? "تعذر الاتصال بالخادم، يرجى التأكد من تشغيل السيرفر أو الاتصال بالشبكة" : "Network error, please ensure server is running") 
                    : (isAr ? "حدث خطأ غير متوقع بالخادم أثناء الإجراء" : "An unexpected server error occurred"));
            toastStore.addErrorToast(`${isAr ? 'السبب' : 'Reason'}: ${reasonStr}`, isAr ? "خطأ في الاتصال / الخادم" : "Server Error");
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
