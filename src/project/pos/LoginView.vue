<script setup>
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { usePosStore } from "@/stores/pos/posStore";
import { useToastStore } from "@/stores/base/toastStore";
import axios from "axios";
import {
    ShoppingBag,
    User,
    Lock,
    AlertCircle,
    Eye,
    EyeOff,
    Sparkles,
    Store,
    X,
    CheckCircle2,
    Building2,
    Phone,
    ArrowLeft
} from "lucide-vue-next";

const router = useRouter();
const posStore = usePosStore();
const toastStore = useToastStore();

const username = ref("");
const password = ref("");
const rememberMe = ref(true);
const isCapsLock = ref(false);
const error = ref("");
const loading = ref(false);
const showPassword = ref(false);

// Platform Policy: Allow Self Registration
const allowSelfRegistration = ref(false);
const showRegisterModal = ref(false);
const regLoading = ref(false);
const regError = ref("");
const regShowPassword = ref(false);
const regForm = ref({
    storeName: "",
    businessType: "retail",
    username: "",
    password: "",
    phone: ""
});

const businessTypes = [
    { key: "retail", name: "سوبرماركت / تجزئة", desc: "باركود، مخزون، نقاط بيع سريعة" },
    { key: "pharmacy", name: "صيدلية ومستلزمات", desc: "صلاحيات الأدوية، والروشتات" },
    { key: "restaurant", name: "مطعم / كافيه", desc: "طاولات، وجبات، وطلبات سريعة" },
    { key: "salon", name: "صالون وتجميل", desc: "مواعيد وخدمات وموظفين" },
];

let rawBase = import.meta.env.VITE_API_URL || "https://localhost:7142/api";
if (!rawBase.endsWith("/api") && !rawBase.endsWith("/api/")) {
    rawBase = rawBase.replace(/\/+$/, "") + "/api";
}
const API_BASE_URL = rawBase.replace(/\/+$/, "");

const checkPlatformPolicies = () => {
    try {
        const saved = localStorage.getItem("pos_platform_policies");
        if (saved) {
            const parsed = JSON.parse(saved);
            allowSelfRegistration.value = !!parsed.allowSelfRegistration;
        }
    } catch (e) {
        allowSelfRegistration.value = false;
    }
};

const handleKeyDown = (e) => {
    if (e.getModifierState) {
        isCapsLock.value = e.getModifierState("CapsLock");
    }
};

const handleLogin = async () => {
    error.value = "";
    if (!username.value || !password.value) {
        error.value = "يرجى إدخال اسم المستخدم وكلمة المرور";
        return;
    }

    if (rememberMe.value) {
        localStorage.setItem("pos_remembered_username", username.value);
    } else {
        localStorage.removeItem("pos_remembered_username");
    }

    loading.value = true;
    try {
        const user = await posStore.login(username.value, password.value);
        // Redirect based on role
        if (user.role === "Cashier") {
            router.push("/pos");
        } else {
            router.push("/dashboard");
        }
    } catch (err) {
        error.value = err.message || "فشل تسجيل الدخول";
    } finally {
        loading.value = false;
    }
};

const handleSelfRegister = async () => {
    regError.value = "";
    if (!regForm.value.storeName.trim()) {
        regError.value = "يرجى كتابة اسم المتجر";
        return;
    }
    if (!regForm.value.username.trim()) {
        regError.value = "يرجى كتابة اسم المستخدم للمدير";
        return;
    }
    if (!regForm.value.password || regForm.value.password.length < 6) {
        regError.value = "كلمة المرور يجب أن تكون 6 أحرف على الأقل";
        return;
    }

    regLoading.value = true;
    try {
        const res = await axios.post(`${API_BASE_URL}/auth/register-tenant`, regForm.value);
        const data = res.data;

        if (data && data.token) {
            localStorage.setItem("accessToken", data.token);
            localStorage.setItem("TenantId", data.tenantId);
            localStorage.setItem("userRole", data.role);
            localStorage.setItem("username", data.username);
            if (data.enabledModules) {
                localStorage.setItem("enabledModules", JSON.stringify(data.enabledModules));
            }
            posStore.token = data.token;
            posStore.tenantId = data.tenantId;
            posStore.role = data.role;
            posStore.user = data.username;
            posStore.enabledModules = data.enabledModules || [];

            toastStore.addSuccessToast("🎉 تم تدشين متجرك بنجاح! مرحباً بك في المنصة.");
            showRegisterModal.value = false;
            router.push("/dashboard");
        }
    } catch (err) {
        regError.value = err?.response?.data?.message || "حدث خطأ أثناء إنشاء المتجر. يرجى المحاولة لاحقاً.";
    } finally {
        regLoading.value = false;
    }
};

onMounted(() => {
    checkPlatformPolicies();
    const savedUser = localStorage.getItem("pos_remembered_username");
    if (savedUser) {
        username.value = savedUser;
    }
});
</script>

<template>
    <div class="login-page">
        <!-- ==================== LEFT HERO PANEL ==================== -->
        <div class="login-hero">
            <!-- Animated gradient mesh -->
            <div class="hero-gradient"></div>

            <!-- Floating particles -->
            <div class="hero-particles">
                <span v-for="i in 20" :key="i" class="particle" :style="{
                    '--x': Math.random() * 100 + '%',
                    '--y': Math.random() * 100 + '%',
                    '--size': (Math.random() * 4 + 2) + 'px',
                    '--duration': (Math.random() * 20 + 15) + 's',
                    '--delay': (Math.random() * -20) + 's',
                }"></span>
            </div>

            <!-- Grid pattern overlay -->
            <div class="hero-grid"></div>

            <!-- Hero content -->
            <div class="hero-content">
                <div class="hero-icon-wrap">
                    <div class="hero-icon-ring"></div>
                    <div class="hero-icon-bg">
                        <ShoppingBag :size="44" />
                    </div>
                </div>
                <h1 class="hero-title">{{ $t('common.appName') }}</h1>
                <p class="hero-desc">{{ $t('auth.loginSubtitle') }}</p>

                <!-- Feature pills -->
                <div class="hero-features">
                    <div class="feature-pill">
                        <span class="pill-dot"></span>
                        <span>{{ $t('nav.reports') }}</span>
                    </div>
                    <div class="feature-pill">
                        <span class="pill-dot"></span>
                        <span>{{ $t('nav.inventory') }}</span>
                    </div>
                    <div class="feature-pill">
                        <span class="pill-dot"></span>
                        <span>{{ $t('nav.pos') }}</span>
                    </div>
                </div>
            </div>

            <!-- Decorative rings -->
            <div class="hero-ring hero-ring-1"></div>
            <div class="hero-ring hero-ring-2"></div>
        </div>

        <!-- ==================== RIGHT FORM PANEL ==================== -->
        <div class="login-form-panel">
            <!-- Subtle background pattern -->
            <div class="form-panel-bg-dots"></div>

            <div class="login-card-wrapper">
                <!-- Mobile logo (hidden on desktop) -->
                <div class="mobile-logo">
                    <div class="mobile-logo-icon">
                        <ShoppingBag :size="28" />
                    </div>
                    <span class="mobile-logo-text">{{ $t('common.appName') }}</span>
                </div>

                <!-- Greeting -->
                <div class="login-greeting">
                    <h2 class="greeting-title">{{ $t('auth.loginTitle') }} 👋</h2>
                    <p class="greeting-sub">{{ $t('auth.loginSubtitle') }}</p>
                </div>

                <!-- Form -->
                <form @submit.prevent="handleLogin" class="login-form">
                    <!-- Username -->
                    <div class="form-group">
                        <label for="username" class="form-label">{{ $t('auth.username') }}</label>
                        <div class="input-wrapper">
                            <div class="input-icon-box">
                                <User :size="18" />
                            </div>
                            <input
                                id="username"
                                v-model="username"
                                type="text"
                                :placeholder="$t('auth.usernamePlaceholder')"
                                class="login-input"
                                autocomplete="username"
                                required
                            />
                        </div>
                    </div>

                    <!-- Password -->
                    <div class="form-group">
                        <div class="password-label-row">
                            <label for="password" class="form-label">{{ $t('auth.password') }}</label>
                            <span v-if="isCapsLock" class="caps-warning">⚠️ Caps Lock مفعل</span>
                        </div>
                        <div class="input-wrapper">
                            <div class="input-icon-box">
                                <Lock :size="18" />
                            </div>
                            <input
                                id="password"
                                v-model="password"
                                :type="showPassword ? 'text' : 'password'"
                                :placeholder="$t('auth.passwordPlaceholder')"
                                class="login-input"
                                autocomplete="current-password"
                                @keydown="handleKeyDown"
                                @keyup="handleKeyDown"
                                required
                            />
                            <button
                                type="button"
                                class="password-toggle"
                                @click="showPassword = !showPassword"
                                :title="showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'"
                                tabindex="-1"
                            >
                                <EyeOff v-if="showPassword" :size="18" />
                                <Eye v-else :size="18" />
                            </button>
                        </div>
                    </div>

                    <!-- Remember Me Option -->
                    <div class="remember-row">
                        <label class="remember-label">
                            <input v-model="rememberMe" type="checkbox" class="remember-checkbox" />
                            <span>تذكر اسم المستخدم</span>
                        </label>
                    </div>

                    <!-- Error -->
                    <Transition name="shake-in">
                        <div v-if="error" class="login-error">
                            <AlertCircle :size="16" />
                            <span>{{ error }}</span>
                        </div>
                    </Transition>

                    <!-- Submit -->
                    <button
                        type="submit"
                        :disabled="loading"
                        class="login-submit-btn"
                    >
                        <span v-if="!loading" class="btn-content">
                            <Lock :size="18" />
                            <span>{{ $t('auth.signIn') }}</span>
                        </span>
                        <span v-else class="btn-content">
                            <span>جاري تسجيل الدخول...</span>
                        </span>
                    </button>
                </form>


                <!-- Self Registration Callout Banner (Only when allowed by Super Admin) -->
                <div v-if="allowSelfRegistration" class="self-register-callout">
                    <div class="self-register-info">
                        <div class="self-register-icon">
                            <Sparkles class="w-4 h-4 text-amber-500" />
                        </div>
                        <div>
                            <h4 class="self-register-title">ليس لديك حساب متجر بعد؟</h4>
                            <p class="self-register-sub">ابدأ تجربتك المجانية وأنشئ متجرك في لحظات</p>
                        </div>
                    </div>
                    <button type="button" class="self-register-btn" @click="showRegisterModal = true">
                        <Store class="w-4 h-4" />
                        <span>✨ تسجيل متجر جديد الآن</span>
                    </button>
                </div>

                <!-- Footer -->
                <p class="login-footer">
                    {{ $t('common.appName') }} · 2026
                </p>
            </div>
        </div>

        <!-- ==================== SELF REGISTRATION MODAL ==================== -->
        <div v-if="showRegisterModal" class="modal-backdrop" @click.self="showRegisterModal = false">
            <div class="register-modal-card">
                <div class="register-modal-header">
                    <div class="reg-icon-box">
                        <Store class="w-6 h-6 text-indigo-600" />
                    </div>
                    <div>
                        <h3 class="register-modal-title">إنشاء متجر جديد (تجربة مجانية)</h3>
                        <p class="register-modal-desc">أدخل بيانات متجرك وحساب المدير لبدء الاستخدام الفوري</p>
                    </div>
                    <button class="modal-close-btn" @click="showRegisterModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <form @submit.prevent="handleSelfRegister" class="register-modal-form">
                    <!-- Error box -->
                    <div v-if="regError" class="reg-error-box">
                        <AlertCircle class="w-4 h-4 flex-shrink-0" />
                        <span>{{ regError }}</span>
                    </div>

                    <div class="reg-form-group">
                        <label class="reg-label required">اسم المتجر / النشاط</label>
                        <input
                            v-model="regForm.storeName"
                            type="text"
                            class="reg-input"
                            placeholder="مثال: صيدلية الأمل أو سوبرماركت النور"
                            required
                        />
                    </div>

                    <div class="reg-form-group">
                        <label class="reg-label required">نوع النشاط التجاري</label>
                        <div class="business-type-selector">
                            <label
                                v-for="bt in businessTypes"
                                :key="bt.key"
                                class="bt-card"
                                :class="{ selected: regForm.businessType === bt.key }"
                            >
                                <input
                                    type="radio"
                                    v-model="regForm.businessType"
                                    :value="bt.key"
                                    class="hidden"
                                />
                                <span class="bt-name">{{ bt.name }}</span>
                                <span class="bt-desc">{{ bt.desc }}</span>
                            </label>
                        </div>
                    </div>

                    <div class="reg-grid-2">
                        <div class="reg-form-group">
                            <label class="reg-label required">اسم المستخدم للمدير (Username)</label>
                            <input
                                v-model="regForm.username"
                                type="text"
                                class="reg-input"
                                placeholder="مثال: store_admin"
                                required
                            />
                        </div>

                        <div class="reg-form-group">
                            <label class="reg-label required">كلمة المرور</label>
                            <div class="reg-password-wrapper">
                                <input
                                    v-model="regForm.password"
                                    :type="regShowPassword ? 'text' : 'password'"
                                    class="reg-input"
                                    placeholder="6 أحرف على الأقل..."
                                    required
                                />
                                <button type="button" class="reg-pw-toggle" @click="regShowPassword = !regShowPassword">
                                    <Eye v-if="!regShowPassword" class="w-4 h-4" />
                                    <EyeOff v-else class="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>

                    <div class="reg-form-group">
                        <label class="reg-label">رقم الهاتف (اختياري)</label>
                        <input
                            v-model="regForm.phone"
                            type="tel"
                            class="reg-input"
                            placeholder="010xxxxxxxx"
                        />
                    </div>

                    <div class="reg-modal-actions">
                        <button type="button" class="reg-cancel-btn" @click="showRegisterModal = false" :disabled="regLoading">
                            إلغاء
                        </button>
                        <button type="submit" class="reg-submit-btn" :disabled="regLoading">
                            <span v-if="!regLoading">🚀 تدشين المتجر والدخول الفوري</span>
                            <span v-else>جاري إنشاء وتدشين المتجر...</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</template>


<style scoped>
/* =========================================================
   VARIABLES
   ========================================================= */
:root {
    --login-accent: #6366f1;
    --login-accent-light: #818cf8;
    --login-accent-dark: #4f46e5;
}

/* =========================================================
   PAGE LAYOUT — split screen
   ========================================================= */
.login-page {
    display: flex;
    min-height: 100vh;
    direction: rtl;
    font-family: 'Segoe UI', 'Cairo', system-ui, sans-serif;
}

/* =========================================================
   LEFT HERO PANEL
   ========================================================= */
.login-hero {
    position: relative;
    flex: 0 0 48%;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    background: url('/login-bg.png') center/cover no-repeat;
}

.login-hero::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(160deg, rgba(79, 70, 229, 0.7) 0%, rgba(99, 102, 241, 0.6) 30%, rgba(124, 58, 237, 0.7) 70%, rgba(168, 85, 247, 0.8) 100%);
    z-index: 1;
}

.hero-gradient {
    position: absolute;
    inset: 0;
    background:
        radial-gradient(ellipse 80% 80% at 30% 20%, rgba(255,255,255,0.12) 0%, transparent 60%),
        radial-gradient(ellipse 60% 50% at 80% 80%, rgba(168,85,247,0.35) 0%, transparent 60%);
    animation: gradientShift 12s ease-in-out infinite alternate;
    z-index: 1;
}

@keyframes gradientShift {
    0%   { opacity: 0.8; transform: scale(1)   rotate(0deg); }
    100% { opacity: 1;   transform: scale(1.1) rotate(3deg); }
}

/* Floating particles */
.hero-particles {
    position: absolute;
    inset: 0;
    overflow: hidden;
    z-index: 1;
}

.particle {
    position: absolute;
    left: var(--x);
    top: var(--y);
    width: var(--size);
    height: var(--size);
    background: rgba(255, 255, 255, 0.35);
    border-radius: 50%;
    animation: float var(--duration) ease-in-out var(--delay) infinite;
}

@keyframes float {
    0%, 100% { transform: translate(0, 0) scale(1);   opacity: 0.3; }
    25%      { transform: translate(30px, -50px) scale(1.4); opacity: 0.7; }
    50%      { transform: translate(-20px, -90px) scale(0.8); opacity: 0.4; }
    75%      { transform: translate(50px, -40px) scale(1.2); opacity: 0.6; }
}

/* Grid overlay */
.hero-grid {
    position: absolute;
    inset: 0;
    background-image:
        linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px);
    background-size: 48px 48px;
    z-index: 1;
}

/* Hero content */
.hero-content {
    position: relative;
    z-index: 2;
    text-align: center;
    color: #fff;
    padding: 2rem;
}

.hero-icon-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 2rem;
}

.hero-icon-ring {
    position: absolute;
    width: 110px;
    height: 110px;
    border: 2px solid rgba(255,255,255,0.15);
    border-radius: 50%;
    animation: pulseRing 3s ease-in-out infinite;
}

@keyframes pulseRing {
    0%, 100% { transform: scale(1);   opacity: 0.4; }
    50%      { transform: scale(1.25); opacity: 0; }
}

.hero-icon-bg {
    width: 88px;
    height: 88px;
    border-radius: 1.5rem;
    background: rgba(255,255,255,0.15);
    backdrop-filter: blur(12px);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 8px 32px rgba(0,0,0,0.15);
    border: 1px solid rgba(255,255,255,0.2);
}

.hero-title {
    font-size: 2.5rem;
    font-weight: 900;
    letter-spacing: -0.02em;
    margin: 0 0 0.75rem;
    text-shadow: 0 2px 20px rgba(0,0,0,0.15);
}

.hero-desc {
    font-size: 1.05rem;
    opacity: 0.85;
    margin: 0 0 2.5rem;
    letter-spacing: 0.08em;
}

/* Feature pills */
.hero-features {
    display: flex;
    gap: 0.75rem;
    justify-content: center;
    flex-wrap: wrap;
}

.feature-pill {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1.1rem;
    background: rgba(255,255,255,0.1);
    backdrop-filter: blur(8px);
    border: 1px solid rgba(255,255,255,0.15);
    border-radius: 100px;
    font-size: 0.82rem;
    font-weight: 600;
    color: rgba(255,255,255,0.92);
    transition: background 0.3s, transform 0.3s;
}

.feature-pill:hover {
    background: rgba(255,255,255,0.2);
    transform: translateY(-2px);
}

.pill-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #34d399;
    box-shadow: 0 0 8px rgba(52,211,153,0.6);
}

/* Decorative rings */
.hero-ring {
    position: absolute;
    border: 1px solid rgba(255,255,255,0.06);
    border-radius: 50%;
    pointer-events: none;
}

.hero-ring-1 {
    width: 500px;
    height: 500px;
    top: -120px;
    right: -180px;
    animation: spinSlow 60s linear infinite;
}

.hero-ring-2 {
    width: 350px;
    height: 350px;
    bottom: -80px;
    left: -120px;
    animation: spinSlow 45s linear infinite reverse;
}

@keyframes spinSlow {
    from { transform: rotate(0deg); }
    to   { transform: rotate(360deg); }
}

/* =========================================================
   RIGHT FORM PANEL
   ========================================================= */
.login-form-panel {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    padding: 2rem;
    background: #f3f4f6;
    overflow: hidden;
}

.dark .login-form-panel {
    background: #0c0f1a;
}

/* Subtle dot grid */
.form-panel-bg-dots {
    position: absolute;
    inset: 0;
    background-image: radial-gradient(circle, rgba(99,102,241,0.06) 1px, transparent 1px);
    background-size: 28px 28px;
    pointer-events: none;
}

.dark .form-panel-bg-dots {
    background-image: radial-gradient(circle, rgba(99,102,241,0.08) 1px, transparent 1px);
}

/* Card wrapper */
.login-card-wrapper {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 440px;
    background: #ffffff;
    padding: 2.5rem;
    border-radius: 1.5rem;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.08);
}
.dark .login-card-wrapper {
    background: #1e1e2d;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
}

/* Mobile logo — visible only on small screens */
.mobile-logo {
    display: none;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    margin-bottom: 2rem;
}

.mobile-logo-icon {
    width: 48px;
    height: 48px;
    border-radius: 0.875rem;
    background: linear-gradient(135deg, #6366f1, #7c3aed);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    box-shadow: 0 4px 16px rgba(99,102,241,0.3);
}

.mobile-logo-text {
    font-size: 1.35rem;
    font-weight: 800;
    color: var(--p-surface-900);
}

.dark .mobile-logo-text {
    color: var(--p-surface-0);
}

/* Greeting */
.login-greeting {
    margin-bottom: 2rem;
}

.greeting-title {
    font-size: 1.75rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0 0 0.5rem;
}

.dark .greeting-title {
    color: #f1f5f9;
}

.greeting-sub {
    font-size: 0.95rem;
    color: var(--p-surface-500);
    margin: 0;
    line-height: 1.6;
}

/* =========================================================
   FORM
   ========================================================= */
.login-form {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.form-label {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--p-surface-700);
    letter-spacing: 0.01em;
}

.dark .form-label {
    color: var(--p-surface-300);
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

.remember-row {
    display: flex;
    align-items: center;
    justify-content: flex-start;
}

.remember-label {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 0.82rem;
    color: var(--p-surface-600);
    cursor: pointer;
    user-select: none;
}

.dark .remember-label {
    color: var(--p-surface-400);
}

.remember-checkbox {
    width: 16px;
    height: 16px;
    accent-color: #6366f1;
    cursor: pointer;
}

/* Input wrapper */
.input-wrapper {
    position: relative;
    display: flex;
    align-items: center;
    background: #fff;
    border: 1.5px solid var(--p-surface-200);
    border-radius: 0.875rem;
    transition: border-color 0.25s, box-shadow 0.25s;
    overflow: hidden;
}

.dark .input-wrapper {
    background: rgba(255,255,255,0.04);
    border-color: rgba(255,255,255,0.08);
}

.input-wrapper:focus-within {
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99,102,241,0.1);
}

.dark .input-wrapper:focus-within {
    border-color: #818cf8;
    box-shadow: 0 0 0 3px rgba(129,140,248,0.12);
}

.input-icon-box {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    flex-shrink: 0;
    color: var(--p-surface-400);
    transition: color 0.25s;
}

.input-wrapper:focus-within .input-icon-box {
    color: #6366f1;
}

.dark .input-wrapper:focus-within .input-icon-box {
    color: #818cf8;
}

.login-input {
    flex: 1;
}

.input-wrapper :deep(input) {
    border: none !important;
    background: transparent !important;
    box-shadow: none !important;
    outline: none !important;
    padding: 0.8rem 0.75rem 0.8rem 0;
    font-size: 0.95rem;
    width: 100%;
}

.dark .input-wrapper :deep(input) {
    color: #f1f5f9;
}

/* Password toggle */
.password-toggle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 100%;
    background: none;
    border: none;
    color: var(--p-surface-400);
    cursor: pointer;
    transition: color 0.2s;
    padding: 0;
}

.password-toggle:hover {
    color: #6366f1;
}

.dark .password-toggle:hover {
    color: #818cf8;
}

/* =========================================================
   ERROR MESSAGE
   ========================================================= */
.login-error {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.65rem 1rem;
    background: linear-gradient(135deg, #fef2f2, #fff1f2);
    border: 1px solid #fecaca;
    border-radius: 0.75rem;
    color: #dc2626;
    font-size: 0.85rem;
    font-weight: 600;
}

.dark .login-error {
    background: rgba(239,68,68,0.08);
    border-color: rgba(239,68,68,0.2);
    color: #fca5a5;
}

/* =========================================================
   SUBMIT BUTTON
   ========================================================= */
.login-submit-btn {
    width: 100%;
    padding: 0.9rem 1.5rem !important;
    border-radius: 0.875rem !important;
    font-size: 1rem !important;
    font-weight: 700 !important;
    background: linear-gradient(135deg, #6366f1 0%, #7c3aed 100%) !important;
    border: none !important;
    color: #fff !important;
    cursor: pointer;
    position: relative;
    overflow: hidden;
    transition: transform 0.2s, box-shadow 0.2s;
    box-shadow: 0 4px 20px rgba(99,102,241,0.35);
}

.login-submit-btn::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(255,255,255,0.15) 0%, transparent 60%);
    opacity: 0;
    transition: opacity 0.3s;
}

.login-submit-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 8px 30px rgba(99,102,241,0.45);
}

.login-submit-btn:hover::before {
    opacity: 1;
}

.login-submit-btn:active {
    transform: translateY(0) scale(0.98);
}

.btn-content {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
}

/* =========================================================
   FOOTER
   ========================================================= */
.login-footer {
    text-align: center;
    margin-top: 2.25rem;
    font-size: 0.78rem;
    color: var(--p-surface-400);
    letter-spacing: 0.02em;
}

/* =========================================================
   TRANSITIONS
   ========================================================= */
.shake-in-enter-active {
    animation: shakeIn 0.45s ease-out;
}

.shake-in-leave-active {
    transition: opacity 0.25s ease, transform 0.25s ease;
}

.shake-in-enter-from,
.shake-in-leave-to {
    opacity: 0;
    transform: translateY(-8px);
}

@keyframes shakeIn {
    0%   { opacity: 0; transform: translateX(0); }
    20%  { opacity: 1; transform: translateX(-8px); }
    40%  { transform: translateX(6px); }
    60%  { transform: translateX(-4px); }
    80%  { transform: translateX(2px); }
    100% { transform: translateX(0); }
}

/* =========================================================
   RESPONSIVE
   ========================================================= */
@media (max-width: 900px) {
    .login-page {
        flex-direction: column;
    }

    .login-hero {
        flex: none;
        min-height: 0;
        padding: 0;
        display: none;
    }

    .login-form-panel {
        min-height: 100vh;
    }

    .mobile-logo {
        display: flex;
    }
}

@media (max-width: 480px) {
    .login-form-panel {
        padding: 1.25rem;
    }

    .greeting-title {
        font-size: 1.4rem;
    }

    .login-card-wrapper {
        max-width: 100%;
    }
}

.superadmin-link-wrapper {
    margin-top: 1.25rem;
    text-align: center;
}

.superadmin-link {
    display: inline-block;
    padding: 0.6rem 1rem;
    background: rgba(99, 102, 241, 0.1);
    border: 1px solid rgba(99, 102, 241, 0.25);
    border-radius: 8px;
    color: #4f46e5;
    text-decoration: none;
    font-size: 0.84rem;
    font-weight: 600;
    transition: all 0.2s;
}

.superadmin-link:hover {
    background: rgba(99, 102, 241, 0.2);
    color: #4338ca;
}

/* =========================================================
   SELF REGISTRATION CALLOUT & MODAL
   ========================================================= */
.self-register-callout {
    margin-top: 1.5rem;
    padding: 1.15rem;
    border-radius: 1rem;
    background: linear-gradient(135deg, rgba(99, 102, 241, 0.08) 0%, rgba(245, 158, 11, 0.08) 100%);
    border: 1.5px dashed rgba(99, 102, 241, 0.35);
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    text-align: right;
}

.self-register-info {
    display: flex;
    align-items: flex-start;
    gap: 0.65rem;
}

.self-register-icon {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    background: rgba(245, 158, 11, 0.15);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.self-register-title {
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--p-surface-900);
    margin: 0;
}

.dark .self-register-title {
    color: #f1f5f9;
}

.self-register-sub {
    font-size: 0.78rem;
    color: var(--p-surface-500);
    margin: 0.15rem 0 0;
}

.self-register-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    width: 100%;
    padding: 0.7rem 1rem;
    border-radius: 0.75rem;
    background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%);
    color: #fff;
    font-size: 0.88rem;
    font-weight: 700;
    cursor: pointer;
    border: none;
    box-shadow: 0 4px 14px rgba(79, 70, 229, 0.3);
    transition: all 0.2s;
}

.self-register-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(79, 70, 229, 0.4);
}

/* Modal */
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.65);
    backdrop-filter: blur(6px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 999;
    padding: 1rem;
    direction: rtl;
}

.register-modal-card {
    width: 100%;
    max-width: 540px;
    background: #fff;
    border-radius: 1.25rem;
    padding: 1.75rem;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
    max-height: 90vh;
    overflow-y: auto;
    color: #1e293b;
}

.dark .register-modal-card {
    background: #1e1e2d;
    color: #f1f5f9;
}

.register-modal-header {
    display: flex;
    align-items: flex-start;
    gap: 0.85rem;
    position: relative;
    padding-bottom: 1rem;
    border-bottom: 1px solid rgba(0, 0, 0, 0.08);
    margin-bottom: 1.25rem;
}

.dark .register-modal-header {
    border-bottom-color: rgba(255, 255, 255, 0.08);
}

.reg-icon-box {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: rgba(99, 102, 241, 0.12);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.register-modal-title {
    font-size: 1.15rem;
    font-weight: 800;
    margin: 0;
}

.register-modal-desc {
    font-size: 0.8rem;
    color: #64748b;
    margin: 0.2rem 0 0;
}

.dark .register-modal-desc {
    color: #94a3b8;
}

.modal-close-btn {
    position: absolute;
    left: 0;
    top: 0;
    background: transparent;
    border: none;
    color: #94a3b8;
    cursor: pointer;
    padding: 4px;
}

.register-modal-form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.reg-form-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
}

.reg-grid-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.85rem;
}

@media (max-width: 480px) {
    .reg-grid-2 {
        grid-template-columns: 1fr;
    }
}

.reg-label {
    font-size: 0.82rem;
    font-weight: 700;
}

.reg-label.required::after {
    content: " *";
    color: #ef4444;
}

.reg-input {
    width: 100%;
    padding: 0.65rem 0.85rem;
    border-radius: 0.75rem;
    border: 1.5px solid #e2e8f0;
    background: #f8fafc;
    color: #1e293b;
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
    transition: border-color 0.2s;
}

.dark .reg-input {
    background: rgba(255, 255, 255, 0.05);
    border-color: rgba(255, 255, 255, 0.1);
    color: #f1f5f9;
}

.reg-input:focus {
    border-color: #6366f1;
}

.reg-password-wrapper {
    position: relative;
}

.reg-pw-toggle {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    background: transparent;
    border: none;
    color: #94a3b8;
    cursor: pointer;
}

.business-type-selector {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
}

.bt-card {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    padding: 0.65rem 0.85rem;
    border-radius: 0.75rem;
    border: 1.5px solid #e2e8f0;
    background: #f8fafc;
    cursor: pointer;
    transition: all 0.15s;
}

.dark .bt-card {
    background: rgba(255, 255, 255, 0.04);
    border-color: rgba(255, 255, 255, 0.08);
}

.bt-card.selected {
    border-color: #6366f1;
    background: rgba(99, 102, 241, 0.08);
}

.bt-name {
    font-size: 0.82rem;
    font-weight: 700;
}

.bt-desc {
    font-size: 0.7rem;
    color: #64748b;
}

.dark .bt-desc {
    color: #94a3b8;
}

.reg-error-box {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.65rem 0.85rem;
    border-radius: 0.65rem;
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.25);
    color: #ef4444;
    font-size: 0.82rem;
    font-weight: 600;
}

.reg-modal-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid rgba(0, 0, 0, 0.08);
}

.dark .reg-modal-actions {
    border-top-color: rgba(255, 255, 255, 0.08);
}

.reg-cancel-btn {
    padding: 0.65rem 1.25rem;
    border-radius: 0.75rem;
    background: #f1f5f9;
    color: #64748b;
    border: none;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
}

.dark .reg-cancel-btn {
    background: rgba(255, 255, 255, 0.08);
    color: #94a3b8;
}

.reg-submit-btn {
    padding: 0.65rem 1.5rem;
    border-radius: 0.75rem;
    background: linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%);
    color: #fff;
    border: none;
    font-size: 0.88rem;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 4px 14px rgba(79, 70, 229, 0.35);
}

.reg-submit-btn:disabled {
    opacity: 0.7;
    cursor: not-allowed;
}
</style>

