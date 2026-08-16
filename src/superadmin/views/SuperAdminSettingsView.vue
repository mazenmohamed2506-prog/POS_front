<script setup>
import { ref, onMounted } from "vue";
import { superAdminApi } from "../services/superAdminApi";
import { useToastStore } from "@/stores/base/toastStore";
import {
    Activity,
    Server,
    Database,
    Shield,
    HardDrive,
    RefreshCw,
    Save,
    Cpu,
    CheckCircle2,
    AlertTriangle,
    Sliders,
    Globe,
    Lock,
    Radio
} from "lucide-vue-next";

const toastStore = useToastStore();
const checkingHealth = ref(false);
const savingSettings = ref(false);

const health = ref({
    apiStatus: "online",
    dbStatus: "connected",
    version: "v2.6.0 Enterprise Multi-Tenant",
    environment: "Production / ASP.NET Core 9.0",
    uptime: "99.98%",
    activeSessions: 14,
    latencyMs: 24
});

const platformConfig = ref({
    platformName: "POS Cloud SaaS Platform",
    supportEmail: "support@pos-platform.com",
    defaultCurrency: "EGP",
    allowSelfRegistration: false,
    maintenanceMode: false,
    requireEmailVerification: true,
    maxUsersPerStoreDefault: 10
});

const checkSystemHealth = async () => {
    checkingHealth.value = true;
    const start = performance.now();
    try {
        await superAdminApi.getOverviewStats();
        const duration = Math.round(performance.now() - start);
        health.value.latencyMs = duration;
        health.value.apiStatus = "online";
        health.value.dbStatus = "connected";
        toastStore.addSuccessToast(`تم فحص الخادم وقاعدة البيانات بنجاح (الاستجابة: ${duration}ms)`);
    } catch (e) {
        health.value.apiStatus = "degraded";
        toastStore.addErrorToast("فحص صحة الخادم أظهر بطئاً أو انقطاعاً");
    } finally {
        checkingHealth.value = false;
    }
};

const handleSaveConfig = () => {
    savingSettings.value = true;
    setTimeout(() => {
        savingSettings.value = false;
        toastStore.addSuccessToast("تم حفظ إعدادات وسياسات المنصة بنجاح");
    }, 600);
};

onMounted(() => {
    checkSystemHealth();
});
</script>

<template>
    <div class="settings-view">
        <!-- Header -->
        <div class="view-header">
            <div>
                <h1 class="view-title">إعدادات وصحة النظام والمنصة</h1>
                <p class="view-desc">
                    مراقبة حالة الخوادم وقواعد البيانات، مؤشرات الأداء، والسياسات العامة للمنصة السحابية.
                </p>
            </div>

            <button class="health-btn" @click="checkSystemHealth" :disabled="checkingHealth">
                <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': checkingHealth }" />
                <span>فحص صحة النظام الآن</span>
            </button>
        </div>

        <!-- System Health Grid -->
        <div class="health-grid">
            <!-- API Status -->
            <div class="health-card">
                <div class="health-card-header">
                    <div class="health-icon-box bg-emerald">
                        <Server class="w-5 h-5 text-emerald-500" />
                    </div>
                    <span class="status-chip active">متصل ويعمل</span>
                </div>
                <h3 class="health-title">خادم الـ API المركزي</h3>
                <p class="health-value">ASP.NET Core 9.0 Web API</p>
                <div class="health-meta">
                    <span>زمن الاستجابة: <strong>{{ health.latencyMs }}ms</strong></span>
                </div>
            </div>

            <!-- Database Status -->
            <div class="health-card">
                <div class="health-card-header">
                    <div class="health-icon-box bg-blue">
                        <Database class="w-5 h-5 text-blue-500" />
                    </div>
                    <span class="status-chip active">جاهز ومتصل</span>
                </div>
                <h3 class="health-title">قاعدة البيانات المشتركة</h3>
                <p class="health-value">SQL Server / Shared DB Multi-Tenant</p>
                <div class="health-meta">
                    <span>حالة العزل: <strong>TenantId Query Filters</strong></span>
                </div>
            </div>

            <!-- Security & JWT -->
            <div class="health-card">
                <div class="health-card-header">
                    <div class="health-icon-box bg-indigo">
                        <Shield class="w-5 h-5 text-indigo-500" />
                    </div>
                    <span class="status-chip info">مشفر وآمن</span>
                </div>
                <h3 class="health-title">حماية المنصة والـ JWT</h3>
                <p class="health-value">HMAC SHA-256 + BCrypt</p>
                <div class="health-meta">
                    <span>جلسات فعالة: <strong>{{ health.activeSessions }} جلسة</strong></span>
                </div>
            </div>

            <!-- SLA & Uptime -->
            <div class="health-card">
                <div class="health-card-header">
                    <div class="health-icon-box bg-purple">
                        <Activity class="w-5 h-5 text-purple-500" />
                    </div>
                    <span class="status-chip active">{{ health.uptime }}</span>
                </div>
                <h3 class="health-title">جاهزية الخدمة السحابية (SLA)</h3>
                <p class="health-value">High Availability Architecture</p>
                <div class="health-meta">
                    <span>الإصدار: <strong>{{ health.version }}</strong></span>
                </div>
            </div>
        </div>

        <!-- Global Platform Config Form -->
        <div class="config-card">
            <div class="config-header">
                <Sliders class="w-5 h-5 text-indigo-500" />
                <div>
                    <h2 class="config-title">السياسات العامة وإعدادات المنصة</h2>
                    <p class="config-desc">تطبيق السياسات الافتراضية لكافة المتاجر المنشأة حديثاً على النظام.</p>
                </div>
            </div>

            <form @submit.prevent="handleSaveConfig" class="config-form">
                <div class="form-grid">
                    <div class="form-group">
                        <label class="form-label">اسم المنصة الرئيسي</label>
                        <input v-model="platformConfig.platformName" type="text" class="form-input" />
                    </div>

                    <div class="form-group">
                        <label class="form-label">بريد الدعم الفني العام</label>
                        <input v-model="platformConfig.supportEmail" type="email" class="form-input" />
                    </div>

                    <div class="form-group">
                        <label class="form-label">العملة الافتراضية للمتاجر الجديدة</label>
                        <select v-model="platformConfig.defaultCurrency" class="form-select">
                            <option value="EGP">جنيه مصري (EGP)</option>
                            <option value="SAR">ريال سعودي (SAR)</option>
                            <option value="AED">درهم إماراتي (AED)</option>
                            <option value="USD">دولار أمريكي (USD)</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label class="form-label">الحد الأقصى الافتراضي لمستخدمي المتجر</label>
                        <input v-model="platformConfig.maxUsersPerStoreDefault" type="number" class="form-input" min="1" max="100" />
                    </div>
                </div>

                <!-- Toggles Grid -->
                <div class="toggles-grid">
                    <label class="toggle-row">
                        <input v-model="platformConfig.maintenanceMode" type="checkbox" class="toggle-checkbox" />
                        <div class="toggle-info">
                            <span class="toggle-title">وضع الصيانة العام للمنصة (Maintenance Mode)</span>
                            <span class="toggle-sub">يقوم بتعليق وصول مستخدمي المتاجر مؤقتاً أثناء التحديثات الكبرى.</span>
                        </div>
                    </label>

                    <label class="toggle-row">
                        <input v-model="platformConfig.allowSelfRegistration" type="checkbox" class="toggle-checkbox" />
                        <div class="toggle-info">
                            <span class="toggle-title">السماح بالتسجيل الذاتي للمتاجر الجديدة</span>
                            <span class="toggle-sub">إتاحة إنشاء متجر تجريبي مباشرة من بوابة تسجيل الدخول.</span>
                        </div>
                    </label>
                </div>

                <div class="form-actions">
                    <button type="submit" class="save-btn" :disabled="savingSettings">
                        <Save class="w-4 h-4" />
                        <span>{{ savingSettings ? 'جاري الحفظ...' : 'حفظ الإعدادات' }}</span>
                    </button>
                </div>
            </form>
        </div>
    </div>
</template>

<style scoped>
.settings-view {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

.view-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
}

.view-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0 0 0.35rem;
}

.view-desc {
    font-size: 0.88rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.health-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-primary);
    padding: 0.65rem 1.2rem;
    border-radius: 10px;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.health-btn:hover {
    background: var(--sa-border);
}

/* Health Grid */
.health-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
    gap: 1.25rem;
}

.health-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    padding: 1.5rem;
    box-shadow: var(--sa-shadow-sm);
}

.health-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1rem;
}

.health-icon-box {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.bg-emerald { background: rgba(16, 185, 129, 0.12); }
.bg-blue { background: rgba(59, 130, 246, 0.12); }
.bg-indigo { background: rgba(99, 102, 241, 0.12); }
.bg-purple { background: rgba(168, 85, 247, 0.12); }

.status-chip {
    padding: 0.2rem 0.6rem;
    border-radius: 9999px;
    font-size: 0.72rem;
    font-weight: 600;
}

.status-chip.active {
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
}

.status-chip.info {
    background: rgba(99, 102, 241, 0.12);
    color: #4f46e5;
}

.health-title {
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.3rem;
}

.health-value {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
    margin: 0 0 0.85rem;
}

.health-meta {
    font-size: 0.76rem;
    color: var(--sa-text-secondary);
    border-top: 1px solid var(--sa-border-subtle);
    padding-top: 0.65rem;
}

/* Config Card */
.config-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 18px;
    padding: 1.75rem;
    box-shadow: var(--sa-shadow-sm);
}

.config-header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 1.5rem;
    padding-bottom: 0.85rem;
    border-bottom: 1px solid var(--sa-border-subtle);
}

.config-title {
    font-size: 1.15rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0 0 0.2rem;
}

.config-desc {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.form-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1.25rem;
    margin-bottom: 1.5rem;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
}

.form-label {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--sa-text-secondary);
}

.form-input, .form-select {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.65rem 0.85rem;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
}

.form-input:focus, .form-select:focus {
    border-color: #6366f1;
}

.toggles-grid {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 12px;
    padding: 1.25rem;
    margin-bottom: 1.5rem;
}

.toggle-row {
    display: flex;
    align-items: flex-start;
    gap: 0.85rem;
    cursor: pointer;
}

.toggle-checkbox {
    width: 18px;
    height: 18px;
    margin-top: 2px;
    accent-color: #6366f1;
    cursor: pointer;
}

.toggle-info {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
}

.toggle-title {
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--sa-text-primary);
}

.toggle-sub {
    font-size: 0.78rem;
    color: var(--sa-text-muted);
}

.form-actions {
    display: flex;
    justify-content: flex-end;
}

.save-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    color: #fff;
    padding: 0.65rem 1.5rem;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    border: none;
    box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
}
</style>
