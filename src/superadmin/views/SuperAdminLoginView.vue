<script setup>
import { ref, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useSuperAdminAuthStore } from "../stores/superAdminAuthStore";
import { useToastStore } from "@/stores/base/toastStore";
import AppLogo from "@/components/common/AppLogo.vue";
import { Shield, Lock, User, KeyRound, AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-vue-next";

const route = useRoute();
const router = useRouter();
const authStore = useSuperAdminAuthStore();
const toastStore = useToastStore();

const username = ref("platform_owner");
const password = ref("");
const showPassword = ref(false);
const isCapsLock = ref(false);
const errorMessage = ref("");
const isSubmitting = ref(false);

const handleKeyDown = (e) => {
    if (e.getModifierState) {
        isCapsLock.value = e.getModifierState("CapsLock");
    }
};

const handleLogin = async () => {
    if (!username.value || !password.value) {
        errorMessage.value = "يرجى كتابة اسم المستخدم وكلمة المرور";
        return;
    }

    errorMessage.value = "";
    isSubmitting.value = true;

    try {
        await authStore.login(username.value, password.value);
        toastStore.addSuccessToast("مرحباً بك في منصة التحكم المركزية", "تم الدخول بنجاح");
        const target = (route.query.redirect && typeof route.query.redirect === 'string')
            ? route.query.redirect
            : "/admin/tenants/create";
        router.push(target);
    } catch (err) {
        const msg = err?.response?.data?.message || "فشل تسجيل الدخول. تأكد من البيانات المدخلة.";
        errorMessage.value = msg;
    } finally {
        isSubmitting.value = false;
    }
};
</script>

<template>
    <div class="login-page" dir="rtl">
        <!-- Ambient Glow -->
        <div class="glow-orb glow-1"></div>
        <div class="glow-orb glow-2"></div>

        <div class="login-card">
            <!-- Header -->
            <div class="login-header">
                <div class="logo-box">
                    <AppLogo variant="mark" :size="36" theme="dark" />
                </div>
                <h1 class="portal-title">بوابة مالك المنصة</h1>
                <p class="portal-subtitle">Platform Owner Console • Super Admin</p>
                <div class="badge-isolation">
                    <span>بيئة تشغيل معزولة بالكامل عن المتاجر</span>
                </div>
            </div>

            <!-- Error Banner -->
            <div v-if="errorMessage" class="error-banner">
                <AlertCircle class="error-icon" />
                <span>{{ errorMessage }}</span>
            </div>

            <!-- Form -->
            <form @submit.prevent="handleLogin" class="login-form">
                <div class="form-group">
                    <label class="form-label">اسم مدير المنصة</label>
                    <div class="input-wrapper">
                        <User class="field-icon" />
                        <input
                            v-model="username"
                            type="text"
                            placeholder="platform_owner"
                            class="form-input"
                            autocomplete="username"
                            required
                        />
                    </div>
                </div>

                <div class="form-group">
                    <div class="password-label-row">
                        <label class="form-label">كلمة المرور السرية</label>
                        <span v-if="isCapsLock" class="caps-warning">⚠️ Caps Lock مفعل</span>
                    </div>
                    <div class="input-wrapper">
                        <KeyRound class="field-icon" />
                        <input
                            v-model="password"
                            :type="showPassword ? 'text' : 'password'"
                            placeholder="••••••••••••"
                            class="form-input has-toggle"
                            autocomplete="current-password"
                            @keydown="handleKeyDown"
                            @keyup="handleKeyDown"
                            required
                        />
                        <button
                            type="button"
                            class="password-toggle-btn"
                            @click="showPassword = !showPassword"
                            :title="showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'"
                            tabindex="-1"
                        >
                            <EyeOff v-if="showPassword" class="w-4 h-4" />
                            <Eye v-else class="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <button type="submit" class="submit-btn" :disabled="isSubmitting">
                    <span v-if="!isSubmitting">تسجيل الدخول للمنصة</span>
                    <span v-else class="flex items-center gap-2">جاري التحقق والمصادقة...</span>
                </button>
            </form>

            <!-- Bottom Disclaimer -->
            <div class="login-footer">
                <p class="security-notice">
                    🔒 الوصول مقتصر حصراً على مالك النظام والمصرح لهم. يتم تسجيل ومراقبة جميع عناوين IP والعمليات للأمان.
                </p>
            </div>
        </div>
    </div>
</template>

<style scoped>
.login-page {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f1f5f9;
    background: radial-gradient(circle at 50% 20%, #e0e7ff 0%, #f1f5f9 60%, #e2e8f0 100%);
    position: relative;
    overflow: hidden;
    padding: 1.5rem;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    color: #0f172a;
}

:global(.sa-dark) .login-page {
    background: radial-gradient(circle at 50% 20%, #1e1b4b 0%, #090d16 60%, #030712 100%);
    color: #e2e8f0;
}

/* Ambient Glow */
.glow-orb {
    position: absolute;
    width: 450px;
    height: 450px;
    border-radius: 50%;
    filter: blur(120px);
    opacity: 0.35;
    pointer-events: none;
}

.glow-1 {
    top: 10%;
    left: 20%;
    background: #21c87a;
}

.glow-2 {
    bottom: 10%;
    right: 20%;
    background: #ddf8ea;
}

:global(.sa-dark) .glow-orb {
    opacity: 0.25;
}

:global(.sa-dark) .glow-1 {
    background: #21c87a;
}

:global(.sa-dark) .glow-2 {
    background: #178553;
}

/* Login Card */
.login-card {
    width: 100%;
    max-width: 440px;
    background: rgba(255, 255, 255, 0.95);
    backdrop-filter: blur(20px);
    border: 1px solid #e4e7ec;
    border-radius: 20px;
    padding: 2.5rem 2rem;
    box-shadow: 0 20px 40px -15px rgba(16, 24, 40, 0.1), 0 0 25px rgba(33, 200, 122, 0.1);
    position: relative;
    z-index: 10;
}

:global(.sa-dark) .login-card {
    background: rgba(16, 24, 40, 0.9);
    border-color: rgba(255, 255, 255, 0.1);
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6), 0 0 30px rgba(33, 200, 122, 0.15);
}

.login-header {
    text-align: center;
    margin-bottom: 1.75rem;
}

.logo-box {
    width: 58px;
    height: 58px;
    background: linear-gradient(135deg, #101828 0%, #178553 100%);
    border-radius: 16px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #21c87a;
    box-shadow: 0 8px 20px rgba(33, 200, 122, 0.3);
    margin-bottom: 1rem;
}

.logo-icon {
    width: 30px;
    height: 30px;
}

.portal-title {
    font-size: 1.45rem;
    font-weight: 800;
    color: #0f172a;
    margin: 0 0 0.35rem;
    letter-spacing: -0.3px;
}

:global(.sa-dark) .portal-title {
    color: #f8fafc;
}

.portal-subtitle {
    font-size: 0.85rem;
    color: #64748b;
    margin: 0 0 1rem;
}

:global(.sa-dark) .portal-subtitle {
    color: #94a3b8;
}

.badge-isolation {
    display: inline-block;
    background: rgba(99, 102, 241, 0.08);
    border: 1px solid rgba(99, 102, 241, 0.25);
    color: #4f46e5;
    padding: 0.3rem 0.8rem;
    border-radius: 9999px;
    font-size: 0.74rem;
    font-weight: 600;
}

:global(.sa-dark) .badge-isolation {
    background: rgba(99, 102, 241, 0.12);
    border-color: rgba(99, 102, 241, 0.3);
    color: #a5b4fc;
}

/* Error Banner */
.error-banner {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    background: rgba(239, 68, 68, 0.08);
    border: 1px solid rgba(239, 68, 68, 0.25);
    color: #dc2626;
    padding: 0.75rem 1rem;
    border-radius: 10px;
    font-size: 0.85rem;
    margin-bottom: 1.25rem;
}

.error-icon {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
}

/* Form */
.login-form {
    display: flex;
    flex-direction: column;
    gap: 1.2rem;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
}

.form-label {
    font-size: 0.82rem;
    font-weight: 600;
    color: #334155;
}

:global(.sa-dark) .form-label {
    color: #cbd5e1;
}

.password-label-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.caps-warning {
    font-size: 0.72rem;
    color: #f59e0b;
    font-weight: 600;
}

.input-wrapper {
    position: relative;
    display: flex;
    align-items: center;
}

.field-icon {
    position: absolute;
    right: 14px;
    width: 18px;
    height: 18px;
    color: #94a3b8;
}

.form-input {
    width: 100%;
    background: #ffffff;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 0.75rem 2.75rem 0.75rem 1rem;
    color: #0f172a;
    font-size: 0.92rem;
    outline: none;
    transition: all 0.2s ease;
    box-sizing: border-box;
}

.form-input.has-toggle {
    padding-left: 2.75rem;
}

.password-toggle-btn {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    color: #94a3b8;
    cursor: pointer;
    padding: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: color 0.15s;
}

.password-toggle-btn:hover {
    color: #21c87a;
}

:global(.sa-dark) .form-input {
    background: rgba(16, 24, 40, 0.6);
    border-color: rgba(255, 255, 255, 0.1);
    color: #f8fafc;
}

.form-input:focus {
    border-color: #21c87a;
    box-shadow: 0 0 0 3px rgba(33, 200, 122, 0.2);
}

.submit-btn {
    margin-top: 0.5rem;
    background: #21c87a;
    border: none;
    color: #fff;
    padding: 0.85rem;
    border-radius: 10px;
    font-size: 0.95rem;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(33, 200, 122, 0.35);
    transition: all 0.2s ease;
}

.submit-btn:hover:not(:disabled) {
    background: #19a865;
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(33, 200, 122, 0.45);
}

.submit-btn:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

/* Footer */
.login-footer {
    margin-top: 1.75rem;
    text-align: center;
    border-top: 1px solid #e2e8f0;
    padding-top: 1.25rem;
}

:global(.sa-dark) .login-footer {
    border-color: rgba(255, 255, 255, 0.08);
}

.security-notice {
    font-size: 0.72rem;
    color: #64748b;
    line-height: 1.5;
    margin: 0 0 0.8rem;
}

.back-link {
    color: #4f46e5;
    text-decoration: none;
    font-size: 0.82rem;
    font-weight: 600;
    transition: color 0.2s;
}

:global(.sa-dark) .back-link {
    color: #818cf8;
}

.back-link:hover {
    text-decoration: underline;
}
</style>
