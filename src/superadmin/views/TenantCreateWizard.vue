<script setup>
import { ref, onMounted, computed } from "vue";
import { useRoute, useRouter } from "vue-router";
import { superAdminApi } from "../services/superAdminApi";
import { useToastStore } from "@/stores/base/toastStore";
import { getProductImageUrl } from "@/utilities/functions";
import {
    Store,
    SlidersHorizontal,
    UserCheck,
    Rocket,
    ArrowRight,
    ArrowLeft,
    Check,
    ShoppingBag,
    HeartPulse,
    Scissors,
    Utensils,
    Building2,
    Shield,
    KeyRound,
    User,
    Sparkles,
    CheckCircle2,
    Layers,
    UploadCloud,
    Trash2,
    Link as LinkIcon,
    RefreshCw
} from "lucide-vue-next";

const route = useRoute();
const router = useRouter();
const toastStore = useToastStore();

const currentStep = ref(1);
const isSubmitting = ref(false);
const presets = ref([]);
const loadingPresets = ref(true);

// Logo Upload State
const isDragging = ref(false);
const uploadingLogo = ref(false);
const logoInputRef = ref(null);
const showUrlInput = ref(false);

const getLogoSrc = (path) => {
    if (!path) return "";
    return getProductImageUrl(path);
};

const processLogoFile = async (file) => {
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
        toastStore.addWarningToast("حجم الصورة يجب ألا يتجاوز 5 ميجابايت");
        return;
    }

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/svg+xml", "image/gif"];
    if (!validTypes.includes(file.type)) {
        toastStore.addWarningToast("صيغة الملف غير مدعومة. الرجاء اختيار صورة بصيغة PNG أو JPG أو WebP أو SVG.");
        return;
    }

    uploadingLogo.value = true;
    try {
        const res = await superAdminApi.uploadTenantLogo(file);
        if (res.data?.logoUrl) {
            form.value.logoUrl = res.data.logoUrl;
            toastStore.addSuccessToast("تم رفع وتعيين شعار المتجر بنجاح");
        }
    } catch (err) {
        console.error("Logo upload error:", err);
    } finally {
        uploadingLogo.value = false;
        isDragging.value = false;
        if (logoInputRef.value) {
            logoInputRef.value.value = "";
        }
    }
};

const handleFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
        await processLogoFile(file);
    }
};

const handleDrop = async (e) => {
    isDragging.value = false;
    const file = e.dataTransfer?.files?.[0];
    if (file) {
        await processLogoFile(file);
    }
};

const handleRemoveLogo = () => {
    form.value.logoUrl = "";
    toastStore.addSuccessToast("تمت إزالة الشعار");
};

const form = ref({
    name: "",
    businessName: "",
    code: "",
    subdomain: "",
    logoUrl: "",
    businessTypeKey: "retail",
    adminUsername: "admin",
    adminPassword: "",
    confirmPassword: "",
    selectedModules: []
});

const availableModules = [
    { key: "dashboard", name: "لوحة التحكم والإحصائيات" },
    { key: "pos", name: "نقطة البيع السريعة (POS)" },
    { key: "products", name: "إدارة المنتجات والأصناف" },
    { key: "inventory", name: "إدارة المخزون والمستودعات" },
    { key: "purchases", name: "فواتير المشتريات" },
    { key: "suppliers", name: "الموردون وسندات الصرف" },
    { key: "returns", name: "إدارة المرتجعات" },
    { key: "orders", name: "سجل الطلبات والمبيعات" },
    { key: "stock-count", name: "جلسات الجرد الدوري" },
    { key: "damages", name: "سجل التلفيات والهوالك" },
    { key: "prescriptions", name: "الروشتات الطبية (للصيدليات)" },
    { key: "appointments", name: "حجز المواعيد (للصالونات)" },
    { key: "receivables", name: "العملاء والذمم المدينة" },
    { key: "shifts", name: "تقفيل وتسليم الورديات" },
    { key: "delivery", name: "إدارة التوصيل والأسطول والدليفري" },
    { key: "payroll", name: "مسيرات الرواتب والموظفين" },
    { key: "expenses", name: "سجل المصروفات التشغيلية" },
    { key: "reports", name: "التقارير المالية والأرباح" },
    { key: "notifications", name: "مركز التنبيهات الذكي" },
    { key: "users", name: "إدارة المستخدمين" },
    { key: "rbac", name: "صلاحيات الأدوار والصفحات" },
    { key: "settings", name: "إعدادات المتجر والطابعات" }
];

const loadPresets = async () => {
    loadingPresets.value = true;
    try {
        const res = await superAdminApi.getPresets();
        presets.value = res.data;
        if (presets.value.length > 0) {
            const queryType = route.query.type?.toLowerCase();
            const matched = queryType ? presets.value.find(p => p.businessTypeKey.toLowerCase() === queryType) : null;
            selectPreset(matched || presets.value[0]);
        }
    } catch (e) {
        toastStore.addErrorToast("فشل تحميل قوالب الأنشطة");
    } finally {
        loadingPresets.value = false;
    }
};

const selectPreset = (preset) => {
    form.value.businessTypeKey = preset.businessTypeKey;
    form.value.selectedModules = [...(preset.defaultModules || [])];
};

const toggleModule = (modKey) => {
    const list = form.value.selectedModules;
    const idx = list.indexOf(modKey);
    if (idx >= 0) {
        list.splice(idx, 1);
    } else {
        list.push(modKey);
    }
};

const selectedPresetObj = computed(() => {
    return presets.value.find(p => p.businessTypeKey === form.value.businessTypeKey);
});

// Auto-generate code & subdomain based on name
const onNameChange = () => {
    if (!form.value.businessName) {
        form.value.businessName = form.value.name;
    }
    if (!form.value.code) {
        form.value.code = "STORE_" + Math.floor(1000 + Math.random() * 9000);
    }
    if (!form.value.subdomain) {
        form.value.subdomain = form.value.name
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");
    }
};

const validateStep = (step) => {
    if (step === 1) {
        if (!form.value.name.trim()) {
            toastStore.addWarningToast("يرجى كتابة اسم المتجر");
            return false;
        }
        if (!form.value.code.trim()) {
            toastStore.addWarningToast("يرجى تحديد رمز فريد للمتجر");
            return false;
        }
    } else if (step === 2) {
        if (!form.value.selectedModules.length) {
            toastStore.addWarningToast("يرجى تفعيل موديول واحد على الأقل للمتجر");
            return false;
        }
    } else if (step === 3) {
        if (!form.value.adminUsername.trim()) {
            toastStore.addWarningToast("يرجى كتابة اسم مستخدم لمدير المتجر");
            return false;
        }
        if (!form.value.adminPassword || form.value.adminPassword.length < 6) {
            toastStore.addWarningToast("كلمة المرور يجب أن لا تقل عن 6 أحرف");
            return false;
        }
        if (form.value.adminPassword !== form.value.confirmPassword) {
            toastStore.addWarningToast("كلمة المرور وتأكيدها غير متطابقين");
            return false;
        }
    }
    return true;
};

const nextStep = () => {
    if (validateStep(currentStep.value)) {
        currentStep.value++;
    }
};

const prevStep = () => {
    if (currentStep.value > 1) {
        currentStep.value--;
    }
};

const handleCreateTenant = async () => {
    if (!validateStep(3)) return;

    isSubmitting.value = true;
    try {
        const payload = {
            name: form.value.name.trim(),
            businessName: form.value.businessName?.trim() || form.value.name.trim(),
            code: form.value.code.trim().toUpperCase(),
            subdomain: form.value.subdomain?.trim() || undefined,
            logoUrl: form.value.logoUrl?.trim() || undefined,
            businessTypeKey: form.value.businessTypeKey,
            adminUsername: form.value.adminUsername.trim(),
            adminPassword: form.value.adminPassword,
            customModules: form.value.selectedModules
        };

        const res = await superAdminApi.createTenant(payload);
        toastStore.addSuccessToast("تم إنشاء وتدشين المتجر وحساب المدير بنجاح!", "إطلاق المتجر");
        router.push(`/admin/tenants/${res.data.id}`);
    } catch (e) {
        // error handled by api interceptor
    } finally {
        isSubmitting.value = false;
    }
};

onMounted(() => {
    loadPresets();
});
</script>

<template>
    <div class="wizard-page">
        <!-- Header -->
        <div class="wizard-header">
            <h1 class="wizard-title">معالج إنشاء وتدشين متجر جديد</h1>
            <p class="wizard-desc">
                قم بإعداد هوية المتجر، اختيار باقة النشاط والموديولات، وتعيين حساب المدير الأول في خطوات متسلسلة وسلسة.
            </p>
        </div>

        <!-- Stepper -->
        <div class="stepper-bar">
            <div class="step-item" :class="{ 'is-active': currentStep === 1, 'is-completed': currentStep > 1 }">
                <div class="step-circle">
                    <Check v-if="currentStep > 1" class="w-4 h-4" />
                    <span v-else>1</span>
                </div>
                <div class="step-meta">
                    <span class="step-name">هوية وبيانات المتجر</span>
                    <span class="step-sub">الاسم، الرمز، والشعار</span>
                </div>
            </div>

            <div class="step-line" :class="{ 'is-filled': currentStep > 1 }"></div>

            <div class="step-item" :class="{ 'is-active': currentStep === 2, 'is-completed': currentStep > 2 }">
                <div class="step-circle">
                    <Check v-if="currentStep > 2" class="w-4 h-4" />
                    <span v-else>2</span>
                </div>
                <div class="step-meta">
                    <span class="step-name">باقة النشاط والموديولات</span>
                    <span class="step-sub">المزايا المفعلة للمتجر</span>
                </div>
            </div>

            <div class="step-line" :class="{ 'is-filled': currentStep > 2 }"></div>

            <div class="step-item" :class="{ 'is-active': currentStep === 3, 'is-completed': currentStep > 3 }">
                <div class="step-circle">
                    <Check v-if="currentStep > 3" class="w-4 h-4" />
                    <span v-else>3</span>
                </div>
                <div class="step-meta">
                    <span class="step-name">حساب مدير المتجر</span>
                    <span class="step-sub">بيانات تسجيل الدخول</span>
                </div>
            </div>

            <div class="step-line" :class="{ 'is-filled': currentStep > 3 }"></div>

            <div class="step-item" :class="{ 'is-active': currentStep === 4 }">
                <div class="step-circle">4</div>
                <div class="step-meta">
                    <span class="step-name">المراجعة والإطلاق</span>
                    <span class="step-sub">تأكيد التدشين</span>
                </div>
            </div>
        </div>

        <!-- Wizard Card -->
        <div class="wizard-card">
            <!-- STEP 1: Store Info -->
            <div v-if="currentStep === 1" class="step-content">
                <h2 class="step-card-title">
                    <Building2 class="w-5 h-5 text-indigo-400" />
                    <span>بيانات وهوية المتجر الجديد</span>
                </h2>

                <div class="form-grid">
                    <div class="form-group col-span-2">
                        <label class="form-label required">اسم المتجر / الشركة</label>
                        <input
                            v-model="form.name"
                            @input="onNameChange"
                            type="text"
                            placeholder="مثال: صيدلية الأمل، سوبرماركت الخير..."
                            class="form-input"
                            required
                        />
                    </div>

                    <div class="form-group">
                        <label class="form-label">الاسم التجاري المطبوع في الفواتير</label>
                        <input
                            v-model="form.businessName"
                            type="text"
                            placeholder="الاسم الرسمي أو اسم العلامة"
                            class="form-input"
                        />
                    </div>

                    <div class="form-group">
                        <label class="form-label required">رمز المتجر الفريد (Store Code)</label>
                        <input
                            v-model="form.code"
                            type="text"
                            placeholder="STORE_01"
                            class="form-input text-uppercase"
                            required
                        />
                        <span class="form-hint">يستخدم للتعريف والربط الفريد في قاعدة البيانات</span>
                    </div>

                    <div class="form-group">
                        <label class="form-label">النطاق الفرعي (Subdomain)</label>
                        <div class="input-addon-wrapper">
                            <input
                                v-model="form.subdomain"
                                type="text"
                                placeholder="alamal"
                                class="form-input"
                            />
                            <span class="input-addon">.yourpos.com</span>
                        </div>
                    </div>

                    <div class="form-group col-span-2 logo-uploader-field">
                        <label class="form-label">شعار المتجر (Store Logo)</label>

                        <div class="logo-uploader-card">
                            <!-- Preview Box when Logo exists -->
                            <div v-if="form.logoUrl" class="logo-preview-box">
                                <div class="logo-preview-media">
                                    <img :src="getLogoSrc(form.logoUrl)" alt="Logo Preview" class="logo-preview-img" />
                                </div>
                                <div class="logo-preview-info">
                                    <div class="logo-preview-meta">
                                        <span class="logo-badge-active">
                                            <CheckCircle2 class="w-3.5 h-3.5" />
                                            <span>تم تعيين الشعار بنجاح</span>
                                        </span>
                                        <span class="logo-path-text" :title="form.logoUrl">{{ form.logoUrl }}</span>
                                    </div>
                                    <div class="logo-preview-actions">
                                        <button 
                                            type="button" 
                                            class="btn-logo-action replace" 
                                            @click="logoInputRef?.click()" 
                                            :disabled="uploadingLogo"
                                        >
                                            <UploadCloud class="w-4 h-4" />
                                            <span>{{ uploadingLogo ? 'جاري الرفع...' : 'تغيير الشعار من الجهاز' }}</span>
                                        </button>
                                        <button 
                                            type="button" 
                                            class="btn-logo-action remove" 
                                            @click="handleRemoveLogo"
                                            :disabled="uploadingLogo"
                                        >
                                            <Trash2 class="w-4 h-4" />
                                            <span>إزالة الشعار</span>
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <!-- Dropzone Box when no logo -->
                            <div 
                                v-else
                                class="logo-dropzone" 
                                :class="{ 'is-dragging': isDragging, 'is-loading': uploadingLogo }"
                                @dragover.prevent="isDragging = true"
                                @dragleave.prevent="isDragging = false"
                                @drop.prevent="handleDrop"
                                @click="logoInputRef?.click()"
                            >
                                <div v-if="uploadingLogo" class="logo-upload-loading">
                                    <RefreshCw class="w-8 h-8 text-indigo-400 animate-spin" />
                                    <span class="text-sm font-semibold text-slate-200">جاري رفع ومعالجة الشعار...</span>
                                </div>
                                <div v-else class="logo-dropzone-content">
                                    <div class="logo-icon-bubble">
                                        <UploadCloud class="w-7 h-7 text-indigo-400" />
                                    </div>
                                    <div class="logo-dropzone-text">
                                        <p class="logo-prompt">اسحب وأفلت صورة اللوجو هنا، أو <span class="highlight">تصفح من جهازك</span></p>
                                        <p class="logo-hint">يدعم PNG, JPG, SVG, WebP, GIF (الحد الأقصى 5 ميجابايت)</p>
                                    </div>
                                </div>
                            </div>

                            <!-- Hidden File Input -->
                            <input 
                                ref="logoInputRef" 
                                type="file" 
                                accept="image/png,image/jpeg,image/jpg,image/webp,image/svg+xml,image/gif" 
                                class="hidden" 
                                style="display: none;" 
                                @change="handleFileSelect" 
                            />

                            <!-- Optional URL manual input toggle -->
                            <div class="logo-url-toggle-row">
                                <button type="button" class="btn-toggle-url" @click="showUrlInput = !showUrlInput">
                                    <LinkIcon class="w-3.5 h-3.5" />
                                    <span>{{ showUrlInput ? 'إخفاء حقل الرابط المباشر' : 'أو إدخال رابط URL يدوي' }}</span>
                                </button>
                                <div v-if="showUrlInput" class="logo-url-input-wrap">
                                    <input 
                                        v-model="form.logoUrl" 
                                        type="url" 
                                        class="form-input text-xs" 
                                        placeholder="https://example.com/logo.png" 
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- STEP 2: Presets & Modules -->
            <div v-if="currentStep === 2" class="step-content">
                <h2 class="step-card-title">
                    <SlidersHorizontal class="w-5 h-5 text-indigo-400" />
                    <span>اختر نوع نشاط المتجر والباقة المناسبة</span>
                </h2>

                <!-- Preset Cards Grid -->
                <div class="presets-grid">
                    <div
                        v-for="preset in presets"
                        :key="preset.id"
                        class="preset-card"
                        :class="{ 'is-selected': form.businessTypeKey === preset.businessTypeKey }"
                        @click="selectPreset(preset)"
                    >
                        <div class="preset-card-header">
                            <div class="preset-icon-badge" :style="{ backgroundColor: preset.color || '#3b82f6' }">
                                <Sparkles class="w-5 h-5 text-white" />
                            </div>
                            <div class="preset-check" v-if="form.businessTypeKey === preset.businessTypeKey">
                                <Check class="w-4 h-4 text-indigo-400" />
                            </div>
                        </div>

                        <h3 class="preset-title">{{ preset.name }}</h3>
                        <p class="preset-desc">{{ preset.description }}</p>
                        <div class="preset-meta">
                            <span>{{ preset.defaultModules?.length || 0 }} موديول مفعل</span>
                        </div>
                    </div>
                </div>

                <!-- Granular Module Toggles Accordion / Grid -->
                <div class="modules-section">
                    <h3 class="modules-title">
                        <Layers class="w-4 h-4 text-indigo-400" />
                        <span>تخصيص الموديولات المفعلة لهذا المتجر ({{ form.selectedModules.length }} مفعل)</span>
                    </h3>

                    <div class="modules-grid">
                        <div
                            v-for="mod in availableModules"
                            :key="mod.key"
                            class="module-chip"
                            :class="{ 'is-enabled': form.selectedModules.includes(mod.key) }"
                            @click="toggleModule(mod.key)"
                        >
                            <div class="module-check-box">
                                <Check v-if="form.selectedModules.includes(mod.key)" class="w-3.5 h-3.5" />
                            </div>
                            <span class="module-name">{{ mod.name }}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- STEP 3: Admin Account -->
            <div v-if="currentStep === 3" class="step-content">
                <h2 class="step-card-title">
                    <UserCheck class="w-5 h-5 text-indigo-400" />
                    <span>إنشاء حساب مدير المتجر الأول (Store Administrator)</span>
                </h2>
                <p class="step-subtitle">
                    هذا الحساب يتبع هذا المتجر فقط ويمتلك صلاحيات المدير لإدارة المنتجات، الموظفين، ونقاط البيع الخاصة به.
                </p>

                <div class="form-grid max-w-lg">
                    <div class="form-group">
                        <label class="form-label required">اسم المستخدم للمدير</label>
                        <div class="input-icon-box">
                            <User class="field-icon" />
                            <input
                                v-model="form.adminUsername"
                                type="text"
                                placeholder="admin"
                                class="form-input"
                                required
                            />
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label required">كلمة المرور</label>
                        <div class="input-icon-box">
                            <KeyRound class="field-icon" />
                            <input
                                v-model="form.adminPassword"
                                type="password"
                                placeholder="••••••••••••"
                                class="form-input"
                                required
                            />
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label required">تأكيد كلمة المرور</label>
                        <div class="input-icon-box">
                            <KeyRound class="field-icon" />
                            <input
                                v-model="form.confirmPassword"
                                type="password"
                                placeholder="••••••••••••"
                                class="form-input"
                                required
                            />
                        </div>
                    </div>
                </div>
            </div>

            <!-- STEP 4: Review & Confirm -->
            <div v-if="currentStep === 4" class="step-content">
                <h2 class="step-card-title">
                    <Rocket class="w-5 h-5 text-indigo-400" />
                    <span>مراجعة البيانات وتدشين المتجر</span>
                </h2>

                <div class="review-grid">
                    <div class="review-box">
                        <h4 class="review-box-title">🏬 هوية المتجر</h4>
                        <div class="review-row">
                            <span class="review-label">اسم المتجر:</span>
                            <span class="review-val font-bold">{{ form.name }}</span>
                        </div>
                        <div class="review-row">
                            <span class="review-label">الرمز:</span>
                            <span class="review-val">{{ form.code }}</span>
                        </div>
                        <div class="review-row" v-if="form.subdomain">
                            <span class="review-label">النطاق:</span>
                            <span class="review-val">{{ form.subdomain }}.yourpos.com</span>
                        </div>
                    </div>

                    <div class="review-box">
                        <h4 class="review-box-title">📦 النشاط والموديولات</h4>
                        <div class="review-row">
                            <span class="review-label">نوع النشاط:</span>
                            <span class="review-val text-indigo-400 font-bold">{{ selectedPresetObj?.name || form.businessTypeKey }}</span>
                        </div>
                        <div class="review-row">
                            <span class="review-label">الموديولات المفعلة:</span>
                            <span class="review-val text-emerald-400 font-bold">{{ form.selectedModules.length }} موديول</span>
                        </div>
                    </div>

                    <div class="review-box col-span-2">
                        <h4 class="review-box-title">👤 حساب المدير الأول</h4>
                        <div class="review-row">
                            <span class="review-label">اسم المستخدم:</span>
                            <span class="review-val font-bold">{{ form.adminUsername }}</span>
                        </div>
                        <div class="review-row">
                            <span class="review-label">الصلاحية:</span>
                            <span class="review-val">مدير المتجر (Store Admin)</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Wizard Navigation Buttons -->
            <div class="wizard-actions">
                <button
                    v-if="currentStep > 1"
                    type="button"
                    class="btn-nav prev"
                    @click="prevStep"
                    :disabled="isSubmitting"
                >
                    <ArrowRight class="w-4 h-4" />
                    <span>السابق</span>
                </button>

                <button
                    v-if="currentStep < 4"
                    type="button"
                    class="btn-nav next"
                    @click="nextStep"
                >
                    <span>المتابعة</span>
                    <ArrowLeft class="w-4 h-4" />
                </button>

                <button
                    v-if="currentStep === 4"
                    type="button"
                    class="btn-nav deploy"
                    :disabled="isSubmitting"
                    @click="handleCreateTenant"
                >
                    <Rocket class="w-4 h-4" />
                    <span v-if="!isSubmitting">تدشين وإطلاق المتجر الآن</span>
                    <span v-else>جاري إنشاء وتدشين المتجر في النظام...</span>
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.wizard-page {
    display: flex;
    flex-direction: column;
    gap: 1.75rem;
}

.wizard-header {
    margin-bottom: 0.5rem;
}

.wizard-title {
    font-size: 1.55rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0 0 0.35rem;
}

.wizard-desc {
    font-size: 0.88rem;
    color: var(--sa-text-muted);
    margin: 0;
}

/* Stepper Bar */
.stepper-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    padding: 1.25rem 2rem;
    box-shadow: var(--sa-shadow-sm);
}

.step-item {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    opacity: 0.6;
    transition: opacity 0.2s;
}

.step-item.is-active,
.step-item.is-completed {
    opacity: 1;
}

.step-circle {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background: var(--sa-surface-hover);
    border: 2px solid var(--sa-border);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.9rem;
    color: var(--sa-text-secondary);
}

.step-item.is-active .step-circle {
    background: #6366f1;
    border-color: #818cf8;
    color: #fff;
    box-shadow: 0 0 12px rgba(99, 102, 241, 0.5);
}

.step-item.is-completed .step-circle {
    background: #10b981;
    border-color: #34d399;
    color: #fff;
}

.step-meta {
    display: flex;
    flex-direction: column;
}

.step-name {
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--sa-text-primary);
}

.step-sub {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
}

.step-line {
    flex: 1;
    height: 2px;
    background: var(--sa-border);
    margin: 0 1.25rem;
    transition: background 0.3s;
}

.step-line.is-filled {
    background: #10b981;
}

/* Wizard Card */
.wizard-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 20px;
    padding: 2rem;
    box-shadow: var(--sa-shadow-md);
}

.step-card-title {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 1.5rem;
    padding-bottom: 0.85rem;
    border-bottom: 1px solid var(--sa-border-subtle);
}

.step-subtitle {
    font-size: 0.85rem;
    color: var(--sa-text-muted);
    margin: -1rem 0 1.5rem;
}

/* Form Grid */
.form-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1.25rem;
}

.col-span-2 {
    grid-column: span 2;
}

.max-w-lg {
    max-width: 550px;
}

.form-group {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
}

.form-label {
    font-size: 0.82rem;
    font-weight: 600;
    color: var(--sa-text-secondary);
}

.form-label.required::after {
    content: " *";
    color: #f87171;
}

.form-input {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 10px;
    padding: 0.75rem 1rem;
    color: var(--sa-text-primary);
    font-size: 0.9rem;
    outline: none;
    box-sizing: border-box;
    transition: all 0.2s;
}

.form-input:focus {
    border-color: #6366f1;
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.15);
}

.text-uppercase {
    text-transform: uppercase;
}

.form-hint {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
}

.input-addon-wrapper {
    display: flex;
    align-items: center;
}

.input-addon-wrapper .form-input {
    border-radius: 0 10px 10px 0;
}

.input-addon {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-input-border);
    border-right: none;
    padding: 0.75rem 1rem;
    border-radius: 10px 0 0 10px;
    font-size: 0.85rem;
    color: var(--sa-text-muted);
}

.input-icon-box {
    position: relative;
    display: flex;
    align-items: center;
}

.input-icon-box .field-icon {
    position: absolute;
    right: 14px;
    width: 17px;
    height: 17px;
    color: var(--sa-text-muted);
}

.input-icon-box .form-input {
    padding-right: 2.75rem;
}

/* Presets Grid */
.presets-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 1rem;
    margin-bottom: 2rem;
}

.preset-card {
    background: var(--sa-surface);
    border: 2px solid var(--sa-border);
    border-radius: 14px;
    padding: 1.25rem;
    cursor: pointer;
    transition: all 0.2s ease;
    box-shadow: var(--sa-shadow-sm);
}

.preset-card:hover {
    border-color: rgba(99, 102, 241, 0.5);
    transform: translateY(-2px);
    box-shadow: var(--sa-shadow-md);
}

.preset-card.is-selected {
    border-color: #6366f1;
    background: var(--sa-accent-light);
    box-shadow: 0 0 20px rgba(99, 102, 241, 0.2);
}

.preset-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.85rem;
}

.preset-icon-badge {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.preset-check {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: rgba(99, 102, 241, 0.2);
    display: flex;
    align-items: center;
    justify-content: center;
}

.preset-title {
    font-size: 1rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.4rem;
}

.preset-desc {
    font-size: 0.78rem;
    color: var(--sa-text-muted);
    line-height: 1.4;
    margin: 0 0 0.85rem;
    min-height: 35px;
}

.preset-meta {
    font-size: 0.72rem;
    color: #6366f1;
    font-weight: 600;
}

/* Modules Section */
.modules-section {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1.25rem;
}

.modules-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 1rem;
}

.modules-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 0.65rem;
}

.module-chip {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 8px;
    padding: 0.55rem 0.75rem;
    cursor: pointer;
    font-size: 0.82rem;
    color: var(--sa-text-secondary);
    transition: all 0.15s;
    user-select: none;
}

.module-chip:hover {
    background: var(--sa-surface-hover);
    color: var(--sa-text-primary);
}

.module-chip.is-enabled {
    background: var(--sa-accent-light);
    border-color: rgba(99, 102, 241, 0.4);
    color: var(--sa-accent-text);
    font-weight: 600;
}

.module-check-box {
    width: 18px;
    height: 18px;
    border-radius: 4px;
    background: var(--sa-border);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
}

.module-chip.is-enabled .module-check-box {
    background: #6366f1;
}

/* Review Grid */
.review-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1.25rem;
}

.review-box {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 12px;
    padding: 1.25rem;
}

.review-box-title {
    font-size: 0.92rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.85rem;
    padding-bottom: 0.5rem;
    border-bottom: 1px solid var(--sa-border-subtle);
}

.review-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 0.85rem;
    padding: 0.35rem 0;
}

.review-label {
    color: var(--sa-text-muted);
}

.review-val {
    color: var(--sa-text-primary);
}

/* Wizard Actions */
.wizard-actions {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 2rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--sa-border-subtle);
}

.btn-nav {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.7rem 1.5rem;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: all 0.2s;
}

.btn-nav.prev {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
}

.btn-nav.prev:hover {
    background: var(--sa-border);
    color: var(--sa-text-primary);
}

.btn-nav.next {
    background: #6366f1;
    color: #fff;
    margin-right: auto;
}

.btn-nav.next:hover {
    background: #4f46e5;
}

.btn-nav.deploy {
    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
    color: #fff;
    margin-right: auto;
    box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
}

.btn-nav.deploy:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(16, 185, 129, 0.45);
}

.btn-nav.deploy:disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

/* ─── Logo Uploader Styles ─── */
.logo-uploader-field {
    margin-top: 0.5rem;
}

.logo-uploader-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.logo-dropzone {
    border: 2px dashed rgba(99, 102, 241, 0.35);
    background: rgba(99, 102, 241, 0.03);
    border-radius: 12px;
    padding: 2rem 1.5rem;
    text-align: center;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    display: flex;
    align-items: center;
    justify-content: center;
}

.logo-dropzone:hover,
.logo-dropzone.is-dragging {
    border-color: #6366f1;
    background: rgba(99, 102, 241, 0.08);
    transform: translateY(-1px);
}

.logo-dropzone.is-loading {
    cursor: wait;
    opacity: 0.8;
}

.logo-dropzone-content {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
}

.logo-icon-bubble {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: rgba(99, 102, 241, 0.12);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.25s ease;
}

.logo-dropzone:hover .logo-icon-bubble {
    transform: scale(1.08);
}

.logo-prompt {
    font-size: 0.92rem;
    font-weight: 600;
    color: var(--sa-text-primary);
    margin: 0 0 0.25rem 0;
}

.logo-prompt .highlight {
    color: #818cf8;
    text-decoration: underline;
    text-underline-offset: 3px;
}

.logo-hint {
    font-size: 0.75rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.logo-upload-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    padding: 1rem;
}

/* Preview Box */
.logo-preview-box {
    display: flex;
    align-items: center;
    gap: 1.25rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 12px;
    padding: 1rem;
}

.logo-preview-media {
    width: 80px;
    height: 80px;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.8);
    border: 1px solid rgba(255, 255, 255, 0.1);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    flex-shrink: 0;
    padding: 6px;
}

.logo-preview-img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
}

.logo-preview-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    min-width: 0;
}

.logo-preview-meta {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.logo-badge-active {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.78rem;
    font-weight: 700;
    color: #34d399;
}

.logo-path-text {
    font-size: 0.72rem;
    color: var(--sa-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    direction: ltr;
    text-align: right;
}

.logo-preview-actions {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
}

.btn-logo-action {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.85rem;
    border-radius: 8px;
    font-size: 0.78rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: all 0.2s ease;
}

.btn-logo-action.replace {
    background: rgba(99, 102, 241, 0.15);
    color: #a5b4fc;
    border-color: rgba(99, 102, 241, 0.3);
}

.btn-logo-action.replace:hover {
    background: rgba(99, 102, 241, 0.25);
    color: #fff;
}

.btn-logo-action.remove {
    background: rgba(239, 68, 68, 0.1);
    color: #f87171;
    border-color: rgba(239, 68, 68, 0.25);
}

.btn-logo-action.remove:hover {
    background: rgba(239, 68, 68, 0.2);
    color: #ef4444;
}

/* URL Toggle */
.logo-url-toggle-row {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    padding-top: 0.5rem;
    border-top: 1px solid rgba(255, 255, 255, 0.05);
}

.btn-toggle-url {
    align-self: flex-start;
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: transparent;
    border: none;
    color: var(--sa-text-muted);
    font-size: 0.76rem;
    cursor: pointer;
    padding: 0;
    transition: color 0.2s;
}

.btn-toggle-url:hover {
    color: #818cf8;
}

.logo-url-input-wrap {
    margin-top: 0.25rem;
}

@media (max-width: 768px) {
    .wizard-page {
        gap: 1.25rem;
    }

    .stepper-bar {
        padding: 0.85rem 1rem;
        overflow-x: auto;
        flex-wrap: nowrap;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: none;
        gap: 0.75rem;
    }

    .stepper-bar::-webkit-scrollbar {
        display: none;
    }

    .step-item {
        flex-shrink: 0;
    }

    .step-meta {
        display: none;
    }

    .wizard-card {
        padding: 1.25rem;
    }

    .presets-grid {
        grid-template-columns: 1fr;
    }

    .modules-grid {
        grid-template-columns: 1fr;
    }

    .form-grid {
        grid-template-columns: 1fr;
    }

    .col-span-2 {
        grid-column: span 1;
    }

    .review-grid {
        grid-template-columns: 1fr;
    }

    .wizard-actions {
        flex-direction: column-reverse;
        gap: 0.75rem;
    }

    .btn-nav {
        width: 100%;
        justify-content: center;
    }
}
</style>
