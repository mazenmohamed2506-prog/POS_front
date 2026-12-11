<script setup>
import { ref, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/base/authStore";
import AppLogo from "@/components/common/AppLogo.vue";
import LanguageSwitch from "@/components/LanguageSwitch.vue";
import { User, Lock, AlertCircle, Eye, EyeOff } from "lucide-vue-next";

const router = useRouter();
const auth = useAuthStore();

const REMEMBER_KEY = "kaya_remembered_username";

const username = ref("");
const password = ref("");
const rememberMe = ref(true);
const isCapsLock = ref(false);
const error = ref("");
const loading = ref(false);
const showPassword = ref(false);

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
        localStorage.setItem(REMEMBER_KEY, username.value);
    } else {
        localStorage.removeItem(REMEMBER_KEY);
    }

    loading.value = true;
    try {
        await auth.login(username.value, password.value);
        // The landing route sends the user to the first page they are allowed to open.
        router.push("/");
    } catch (err) {
        error.value = err?.response?.data?.message || err.message || "فشل تسجيل الدخول";
    } finally {
        loading.value = false;
    }
};

onMounted(() => {
    const savedUser = localStorage.getItem(REMEMBER_KEY);
    if (savedUser) {
        username.value = savedUser;
    }
});
</script>

<template>
    <div class="login-page">
        <!-- ==================== HERO PANEL ==================== -->
        <div class="login-hero">
            <div class="hero-gradient"></div>

            <div class="hero-particles">
                <span v-for="i in 16" :key="i" class="particle" :style="{
                    '--x': Math.random() * 100 + '%',
                    '--y': Math.random() * 100 + '%',
                    '--size': (Math.random() * 3 + 2) + 'px',
                    '--duration': (Math.random() * 20 + 15) + 's',
                    '--delay': (Math.random() * -20) + 's',
                }"></span>
            </div>

            <div class="hero-grid"></div>

            <div class="hero-content">
                <div class="hero-top-row">
                    <span class="badge-saas">SAAS V2.0</span>
                    <div class="hero-brand-title-wrap">
                        <span class="hero-brand-name">شغال</span>
                        <span class="hero-brand-sub">منظومة إدارة الفعاليات والمعارض</span>
                    </div>
                    <div class="hero-brand-logo-icon">
                        <AppLogo variant="mark" :size="38" theme="white" />
                    </div>
                </div>

                <div class="hero-center-box">
                    <div class="hero-badge-pill">
                        <span>منظومة شغال</span>
                    </div>
                    <h1 class="hero-main-heading">
                        كل فعالياتك،<br />
                        من عرض السعر<br />
                        حتى الإقفال المالي
                    </h1>
                    <p class="hero-main-desc">
                        تابع العملاء والفعاليات وبنود التوريد والموردين، وحصّل الدفعات، وراقب المصروفات والعُهد، واعرف ربح كل فعالية في مكان واحد.
                    </p>
                </div>

                <div class="hero-feature-cards">
                    <div class="feature-card">
                        <div class="feature-card-header">
                            <span class="feature-dot"></span>
                            <span class="feature-title">عروض أسعار ذكية</span>
                        </div>
                        <p class="feature-desc">بناء عرض السعر بالبنود والمراجعات وتحويله إلى فعالية مؤكدة</p>
                    </div>

                    <div class="feature-card">
                        <div class="feature-card-header">
                            <span class="feature-dot"></span>
                            <span class="feature-title">أرصدة واضحة</span>
                        </div>
                        <p class="feature-desc">مستحقات العملاء والموردين والدفعات الجزئية لحظة بلحظة</p>
                    </div>

                    <div class="feature-card">
                        <div class="feature-card-header">
                            <span class="feature-dot"></span>
                            <span class="feature-title">العُهد والمصروفات</span>
                        </div>
                        <p class="feature-desc">سلف وتسويات باعتماد متعدد المستويات وربط كل مصروف بفعاليته</p>
                    </div>
                </div>
            </div>

            <div class="hero-ring hero-ring-1"></div>
            <div class="hero-ring hero-ring-2"></div>
        </div>

        <!-- ==================== FORM PANEL ==================== -->
        <div class="login-form-panel">
            <div class="form-panel-top-bar">
                <LanguageSwitch />
            </div>

            <div class="login-card-wrapper">
                <div class="form-brand-section">
                    <div class="brand-logo-center">
                        <AppLogo variant="mark" :size="54" />
                        <span class="brand-logo-wordmark">Shaghal</span>
                    </div>
                    <div class="brand-system-badge">
                        <span>منظومة شغال</span>
                        <span class="badge-dot">·</span>
                        <span>Event Management</span>
                    </div>
                </div>

                <div class="login-greeting">
                    <h2 class="greeting-title">تسجيل الدخول</h2>
                    <p class="greeting-sub">أدخل بيانات حسابك للوصول إلى لوحة إدارة الفعاليات</p>
                </div>

                <form @submit.prevent="handleLogin" class="login-form">
                    <div class="form-group">
                        <label for="username" class="form-label">اسم المستخدم</label>
                        <div class="input-wrapper">
                            <input
                                id="username"
                                v-model="username"
                                type="text"
                                placeholder="username"
                                class="login-input"
                                autocomplete="username"
                                required
                            />
                            <div class="input-icon-box">
                                <User :size="18" />
                            </div>
                        </div>
                    </div>

                    <div class="form-group">
                        <div class="password-label-row">
                            <label for="password" class="form-label">كلمة المرور</label>
                            <span v-if="isCapsLock" class="caps-warning">⚠️ Caps Lock مفعل</span>
                        </div>
                        <div class="input-wrapper">
                            <input
                                id="password"
                                v-model="password"
                                :type="showPassword ? 'text' : 'password'"
                                placeholder="••••••••"
                                class="login-input"
                                autocomplete="current-password"
                                @keydown="handleKeyDown"
                                @keyup="handleKeyDown"
                                required
                            />
                            <div class="input-icon-box">
                                <Lock :size="18" />
                            </div>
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

                    <div class="options-row">
                        <label class="remember-label">
                            <input v-model="rememberMe" type="checkbox" class="remember-checkbox" />
                            <span>تذكرني على هذا الجهاز</span>
                        </label>
                    </div>

                    <Transition name="shake-in">
                        <div v-if="error" class="login-error">
                            <AlertCircle :size="16" />
                            <span>{{ error }}</span>
                        </div>
                    </Transition>

                    <button type="submit" :disabled="loading" class="login-submit-btn">
                        <span class="btn-content">
                            <span>{{ loading ? "جاري الدخول..." : "دخول" }}</span>
                        </span>
                    </button>
                </form>

                <p class="login-footer">
                    {{ $t('common.appName') }} · 2026
                </p>
            </div>
        </div>
    </div>
</template>

<style scoped>
/* =========================================================
   VARIABLES
   ========================================================= */
:root {
    --login-accent: #247DB6;
    --login-accent-light: #8AC7E7;
    --login-accent-dark: #163D68;
    --login-ice: #D7EDF6;
}

/* =========================================================
   PAGE LAYOUT — split screen
   ========================================================= */
.login-page {
    display: flex;
    min-height: 100vh;
    direction: rtl;
    font-family: 'Cairo', 'Segoe UI', system-ui, sans-serif;
}

/* =========================================================
   RIGHT HERO PANEL (Deep Navy #0B1727 to #163D68)
   ========================================================= */
.login-hero {
    position: relative;
    flex: 0 0 52%;
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    background: #0B1727;
}

.login-hero::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(160deg, #0B1727 0%, #163D68 55%, rgba(36, 125, 182, 0.45) 100%);
    z-index: 1;
}

.hero-gradient {
    position: absolute;
    inset: 0;
    background:
        radial-gradient(ellipse 80% 80% at 30% 20%, rgba(215, 237, 246, 0.08) 0%, transparent 60%),
        radial-gradient(ellipse 60% 50% at 80% 80%, rgba(36, 125, 182, 0.28) 0%, transparent 60%);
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
    background: rgba(138, 199, 231, 0.4);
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
        linear-gradient(rgba(215, 237, 246, 0.03) 1px, transparent 1px),
        linear-gradient(90deg, rgba(215, 237, 246, 0.03) 1px, transparent 1px);
    background-size: 48px 48px;
    z-index: 1;
}

/* Hero content */
.hero-content {
    position: relative;
    z-index: 2;
    color: #fff;
    padding: 3rem 3.5rem;
    max-width: 640px;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 2rem;
}

/* Top brand row */
.hero-top-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
}

.badge-saas {
    display: inline-flex;
    align-items: center;
    padding: 0.25rem 0.75rem;
    background: rgba(36, 125, 182, 0.2);
    border: 1px solid rgba(138, 199, 231, 0.35);
    border-radius: 9999px;
    color: #8AC7E7;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.05em;
}

.hero-brand-title-wrap {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
}

.hero-brand-name {
    font-size: 1.5rem;
    font-weight: 900;
    color: #ffffff;
    line-height: 1.2;
}

.hero-brand-sub {
    font-size: 0.8rem;
    color: #8AC7E7;
    opacity: 0.9;
}

.hero-brand-logo-icon {
    display: flex;
    align-items: center;
    justify-content: center;
}

/* Center pitch */
.hero-center-box {
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.hero-badge-pill {
    align-self: flex-start;
    padding: 0.35rem 1rem;
    background: rgba(36, 125, 182, 0.25);
    border: 1px solid rgba(138, 199, 231, 0.3);
    border-radius: 9999px;
    color: #8AC7E7;
    font-size: 0.85rem;
    font-weight: 700;
}

.hero-main-heading {
    font-size: 2.4rem;
    font-weight: 900;
    line-height: 1.35;
    letter-spacing: -0.02em;
    color: #ffffff;
    margin: 0;
}

.hero-main-desc {
    font-size: 0.95rem;
    color: #d0e2ec;
    line-height: 1.75;
    margin: 0;
    opacity: 0.95;
}

/* Feature cards */
.hero-feature-cards {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    margin-top: 0.5rem;
}

.feature-card {
    background: rgba(22, 61, 104, 0.65);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(138, 199, 231, 0.2);
    border-radius: 14px;
    padding: 0.95rem 1.25rem;
    transition: all 0.25s ease;
}

.feature-card:hover {
    background: rgba(22, 61, 104, 0.85);
    border-color: rgba(138, 199, 231, 0.4);
    transform: translateX(-4px);
}

.feature-card-header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.3rem;
}

.feature-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #8AC7E7;
    box-shadow: 0 0 8px rgba(138, 199, 231, 0.8);
}

.feature-title {
    font-size: 0.95rem;
    font-weight: 800;
    color: #ffffff;
}

.feature-desc {
    font-size: 0.82rem;
    color: #b5ddf0;
    margin: 0;
    line-height: 1.5;
}

/* Decorative ambient rings */
.hero-ring {
    position: absolute;
    border: 1px solid rgba(138, 199, 231, 0.08);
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
   LEFT FORM PANEL (White #ffffff)
   ========================================================= */
.login-form-panel {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    padding: 2.5rem 2rem;
    background: #ffffff;
    overflow-y: auto;
}

.dark .login-form-panel {
    background: #0e2744;
}

.form-panel-top-bar {
    position: absolute;
    top: 1.5rem;
    inset-inline-end: 1.75rem;
    z-index: 10;
}

/* Card wrapper */
.login-card-wrapper {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 440px;
    background: #ffffff;
    display: flex;
    flex-direction: column;
}

.dark .login-card-wrapper {
    background: transparent;
}

/* Brand header */
.form-brand-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    margin-bottom: 1.75rem;
}

.brand-logo-center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
}

.brand-logo-wordmark {
    font-size: 1.35rem;
    font-weight: 800;
    color: #247DB6;
    letter-spacing: -0.02em;
}

.brand-system-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.35rem 0.95rem;
    background: #D7EDF6;
    border: 1px solid #b5ddf0;
    border-radius: 9999px;
    color: #163D68;
    font-size: 0.8rem;
    font-weight: 700;
}

.badge-dot {
    opacity: 0.6;
}

/* Greeting */
.login-greeting {
    text-align: center;
    margin-bottom: 2rem;
}

.greeting-title {
    font-size: 1.85rem;
    font-weight: 900;
    color: #163D68;
    margin: 0 0 0.5rem;
    letter-spacing: -0.02em;
}

.dark .greeting-title {
    color: #f0f7fc;
}

.greeting-sub {
    font-size: 0.9rem;
    color: #577893;
    margin: 0;
    line-height: 1.6;
}

.dark .greeting-sub {
    color: #8AC7E7;
}

/* Form Options */
.options-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.85rem;
}

.remember-label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    color: #577893;
    cursor: pointer;
    user-select: none;
}

.remember-checkbox {
    width: 17px;
    height: 17px;
    accent-color: #247DB6;
    border-radius: 4px;
    cursor: pointer;
}

.forgot-link {
    color: #247DB6;
    font-weight: 700;
    text-decoration: none;
    transition: color 0.2s;
}

.forgot-link:hover {
    color: #163D68;
    text-decoration: underline;
}

.greeting-title {
    font-size: 1.75rem;
    font-weight: 800;
    color: #101828;
    margin: 0 0 0.5rem;
}

.dark .greeting-title {
    color: #f7f9fc;
}

.greeting-sub {
    font-size: 0.95rem;
    color: #667085;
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
    color: #101828;
    letter-spacing: 0.01em;
}

.dark .form-label {
    color: #f7f9fc;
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
    color: #667085;
    cursor: pointer;
    user-select: none;
}

.dark .remember-label {
    color: #98a2b3;
}

.remember-checkbox {
    width: 16px;
    height: 16px;
    accent-color: #247DB6;
    cursor: pointer;
}

/* Input wrapper */
.input-wrapper {
    position: relative;
    display: flex;
    align-items: center;
    background: #fff;
    border: 1.5px solid #d5e3ed;
    border-radius: 0.875rem;
    transition: border-color 0.25s, box-shadow 0.25s;
    overflow: hidden;
}

.dark .input-wrapper {
    background: rgba(255,255,255,0.04);
    border-color: #1d4670;
}

.input-wrapper:focus-within {
    border-color: #247DB6;
    box-shadow: 0 0 0 3px rgba(36, 125, 182, 0.18);
}

.dark .input-wrapper:focus-within {
    border-color: #8AC7E7;
    box-shadow: 0 0 0 3px rgba(138, 199, 231, 0.25);
}

.input-icon-box {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    flex-shrink: 0;
    color: #84a5be;
    transition: color 0.25s;
}

.input-wrapper:focus-within .input-icon-box {
    color: #247DB6;
}

.dark .input-wrapper:focus-within .input-icon-box {
    color: #8AC7E7;
}

.login-input {
    flex: 1;
}

.input-wrapper :deep(input) {
    border: none !important;
    background: transparent !important;
    box-shadow: none !important;
    outline: none !important;
    padding: 0.85rem 0.75rem 0.85rem 0;
    font-size: 0.95rem;
    width: 100%;
    color: #163D68;
}

.dark .input-wrapper :deep(input) {
    color: #f0f7fc;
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
    color: #84a5be;
    cursor: pointer;
    transition: color 0.2s;
    padding: 0;
}

.password-toggle:hover {
    color: #247DB6;
}

.dark .password-toggle:hover {
    color: #8AC7E7;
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
    padding: 0.95rem 1.5rem !important;
    border-radius: 0.875rem !important;
    font-size: 1rem !important;
    font-weight: 800 !important;
    background: #247DB6 !important;
    border: none !important;
    color: #ffffff !important;
    cursor: pointer;
    position: relative;
    overflow: hidden;
    transition: transform 0.2s, box-shadow 0.2s, background-color 0.2s;
    box-shadow: 0 4px 16px rgba(36, 125, 182, 0.35);
}

.login-submit-btn:hover {
    background: #1b689a !important;
    transform: translateY(-1px);
    box-shadow: 0 8px 24px rgba(36, 125, 182, 0.45);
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
    color: #667085;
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
    background: #ddf8ea;
    border: 1px solid #bbf1d5;
    border-radius: 8px;
    color: #14573a;
    text-decoration: none;
    font-size: 0.84rem;
    font-weight: 600;
    transition: all 0.2s;
}

.superadmin-link:hover {
    background: #bbf1d5;
    color: #0a3121;
}
</style>

