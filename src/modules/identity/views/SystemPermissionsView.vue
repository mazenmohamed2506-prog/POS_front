<script setup>
import { ref, onMounted, computed } from "vue";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useUserStore } from "@/modules/identity/stores/userStore";
import { useToastStore } from "@/stores/base/toastStore";
import { apiGet, apiPost, apiDelete } from "@/utilities/fetchApi";
import {
    Crown, ShieldCheck, ShieldAlert, Plus, Pencil, Trash2, Search, HelpCircle, Shield,
    Check, Sparkles, AlertCircle, Building, Settings2, ShoppingBag, Store, HeartPulse,
    Scissors, Utensils, LayoutGrid, ToggleLeft, ToggleRight, Database, FileText, Layers, CheckCircle2
} from "lucide-vue-next";
import { useI18n } from "vue-i18n";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { t, locale } = useI18n();
const posStore = usePosStore();
const userStore = useUserStore();
const toastStore = useToastStore();

// ── Active Tab ──
const activeTab = ref("modules"); // 'modules' | 'roles' | 'custom_fields'

// ── Help Drawer ──
const showHelp = ref(false);
const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'إدارة تراخيص المزايا والموديولات' : 'Feature Licensing & Modules Matrix',
            icon: Crown,
            color: 'rgba(245, 158, 11, 0.12)',
            iconColor: '#f59e0b',
            steps: [
                {
                    title: isAr ? 'تحديد باقة نشاط المتجر (Business Preset)' : 'Select Business Preset',
                    desc: isAr ? 'اختر نوع نشاط المتجر (صيدلية / سوبرماركت / عام) لتفعيل باقة الموديولات المتوافقة فوراً.' : 'Choose business type (Pharmacy / Supermarket / General Retail) to activate tailored feature packages.'
                },
                {
                    title: isAr ? 'التحكم الدقيق في الموديولات (Granular Toggles)' : 'Granular Module Toggles',
                    desc: isAr ? 'تفعيل أو تعطيل أي موديول (كالروشتات، الرواتب، أو الجرد) بشكل فوري ومستقل.' : 'Enable or disable individual modules (Prescriptions, Payroll, Inventory Audits) dynamically.'
                },
                {
                    title: isAr ? 'الحقول الديناميكية المخصصة (Custom Fields)' : 'Dynamic Custom Fields',
                    desc: isAr ? 'إضافة حقول إضافية للمنتجات أو العملاء دون الحاجة لتعديل قاعدة البيانات.' : 'Extend product or customer data with custom attributes without changing database schemas.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'أي موديول يتم تعطيله يختفي فوراً من القائمة الجانبية ويتم حظر الـ APIs الخاصة به تلقائياً.',
        'تعديل الصلاحيات والموديولات ينعكس فوراً على واجهة الموظفين دون الحاجة لإعادة تشغيل السيرفر.'
    ] : [
        'Disabled modules are immediately hidden from the sidebar and their backend APIs are restricted.',
        'Feature toggles and permission adjustments take effect instantly across all client sessions.'
    ];
});

// ═══════════════════════════════════════════
//  TAB 1: TENANT MODULES & PRESETS
// ═══════════════════════════════════════════
const loadingFeatures = ref(false);
const savingFeatures = ref(false);
const currentFeatures = ref({
    businessType: "Retail",
    hasInventoryTracking: true,
    hasExpirationDates: true,
    hasPrescriptions: false,
    hasAppointments: false,
    hasTablesManagement: false,
    hasPayroll: true,
    hasDamages: true,
    hasStockCount: true,
    hasReceivables: true,
    hasExpenses: true,
    hasSuppliers: true,
    hasPurchases: true,
    hasReturns: true,
    hasShifts: true,
    hasReports: true,
    enabledModules: []
});

const businessPresets = [
    {
        key: "retail",
        name: "سوبر ماركت / تجزئة",
        nameEn: "Supermarket & Retail",
        icon: ShoppingBag,
        color: "#3b82f6",
        desc: "نقطة بيع سريعة، تتبع المخزون، المشتريات، الموردين، الجرد والتلفيات."
    },
    {
        key: "pharmacy",
        name: "صيدلية ومستلزمات طبية",
        nameEn: "Pharmacy",
        icon: HeartPulse,
        color: "#10b981",
        desc: "تتبع تواريخ الصلاحية، الروشتات الطبية، التشغيلات، والمخزون الصيدلي."
    },
    {
        key: "salon",
        name: "صالون حلاقة وتجميل",
        nameEn: "Salon & Barbershop",
        icon: Scissors,
        color: "#8b5cf6",
        desc: "حجز مواعيد وخدمات، حساب المرتبات والعمولات، مصروفات، بدون مخزون معقد."
    },
    {
        key: "restaurant",
        name: "مطعم / كافيه",
        nameEn: "Restaurant & Cafe",
        icon: Utensils,
        color: "#f59e0b",
        desc: "إدارة الطاولات، مبيعات الصالة والدليفري، تتبع المواد الخام والمصروفات."
    }
];

const availableModules = [
    { key: "dashboard", name: "لوحة التحكم", desc: "إحصائيات المبيعات والأداء اللحظي", category: "core" },
    { key: "pos", name: "نقطة البيع السريعة", desc: "واجهة الكاشير وإصدار الفواتير", category: "core" },
    { key: "products", name: "إدارة المنتجات والخدمات", desc: "دليل الأصناف والأسعار والوحدات", category: "core" },
    { key: "inventory", name: "إدارة المخزون والمستودعات", desc: "تتبع الكميات وحركات الصرف والإضافة", category: "inventory" },
    { key: "purchases", name: "فواتير المشتريات", desc: "تسجيل فواتير الشراء وتكلفة البضاعة", category: "inventory" },
    { key: "suppliers", name: "الموردون وحساباتهم", desc: "سندات الصرف ومستحقات الموردين", category: "inventory" },
    { key: "returns", name: "إدارة المرتجعات", desc: "مرتجعات المبيعات واسترداد المبالغ", category: "sales" },
    { key: "orders", name: "سجل الطلبات والفواتير", desc: "أرشيف الفواتير وإعادة الطباعة", category: "sales" },
    { key: "stock-count", name: "جلسات الجرد الدوري", desc: "مطابقة الرصيد الفعلي بالدفتري", category: "inventory" },
    { key: "damages", name: "سجل التلفيات والهوالك", desc: "إثبات البضاعة التالفة وخسائرها", category: "inventory" },
    { key: "receivables", name: "العملاء والذمم المدينة", desc: "البيع الآجل والتحصيلات", category: "finance" },
    { key: "shifts", name: "متابعة وتقفيل الورديات", desc: "عهدة الكاشير وتسليم الدرج", category: "operations" },
    { key: "delivery", name: "إدارة التوصيل والأسطول والدليفري", desc: "رادار الطيارين، مراقبة الرحلات وتصفية عهدة الكباتن", category: "operations" },
    { key: "expenses", name: "سجل المصروفات والنثريات", desc: "المصاريف التشغيلية والإيجارات", category: "finance" },
    { key: "payroll", name: "شؤون الموظفين والمرتبات", desc: "مسيرات الرواتب والسلف والمكافآت", category: "hr" },
    { key: "reports", name: "التقارير المالية والأرباح", desc: "قائمة الدخل والضرائب وحركة الصندوق", category: "finance" },
    { key: "notifications", name: "مركز التنبيهات الذكي", desc: "نواقص المخزون وتنبيهات السيولة", category: "core" },
];

const isModuleEnabled = (modKey) => {
    return currentFeatures.value.enabledModules?.includes(modKey);
};

const toggleModule = (modKey) => {
    const list = [...(currentFeatures.value.enabledModules || [])];
    const idx = list.indexOf(modKey);
    if (idx >= 0) {
        list.splice(idx, 1);
    } else {
        list.push(modKey);
    }
    currentFeatures.value.enabledModules = list;
};

const applyPreset = async (presetKey) => {
    savingFeatures.value = true;
    try {
        const res = await posStore.applyTenantPreset(presetKey);
        if (res) {
            currentFeatures.value = { ...res };
            toastStore.addSuccessToast(`تم تطبيق باقة "${presetKey}" بنجاح وتحديث النظام.`);
        }
    } catch (e) {
        toastStore.addErrorToast("فشل تطبيق الباقة");
    } finally {
        savingFeatures.value = false;
    }
};

const saveModulesConfiguration = async () => {
    savingFeatures.value = true;
    try {
        const res = await posStore.updateTenantFeatures({
            businessType: currentFeatures.value.businessType,
            enabledModules: currentFeatures.value.enabledModules
        });
        if (res) {
            currentFeatures.value = { ...res };
            toastStore.addSuccessToast("تم حفظ إعدادات الموديولات وتحديث القائمة الجانبية بنجاح.");
        }
    } catch (e) {
        toastStore.addErrorToast("فشل حفظ التعديلات");
    } finally {
        savingFeatures.value = false;
    }
};

// ═══════════════════════════════════════════
//  TAB 2: ROLE PERMISSIONS
// ═══════════════════════════════════════════
const selectedRoleId = ref(null);
const editingPageIds = ref([]);
const savingPermissions = ref(false);

const selectedRole = computed(() => {
    return userStore.roles.find(r => r.id === selectedRoleId.value) || null;
});

const selectRole = (roleId) => {
    selectedRoleId.value = roleId;
    const role = userStore.roles.find(r => r.id === roleId);
    editingPageIds.value = role ? role.pages.map(p => p.id) : [];
};

const togglePage = (pageId) => {
    const idx = editingPageIds.value.indexOf(pageId);
    if (idx >= 0) {
        editingPageIds.value.splice(idx, 1);
    } else {
        editingPageIds.value.push(pageId);
    }
};

const isPageSelected = (pageId) => {
    return editingPageIds.value.includes(pageId);
};

const savePermissions = async () => {
    if (!selectedRoleId.value) return;
    savingPermissions.value = true;
    try {
        await userStore.assignPagesToRole(selectedRoleId.value, editingPageIds.value);
        toastStore.addSuccessToast("تم حفظ صلاحيات الدور بنجاح.");
    } catch {
        // Handled in store
    } finally {
        savingPermissions.value = false;
    }
};

// ═══════════════════════════════════════════
//  TAB 3: CUSTOM DYNAMIC FIELDS
// ═══════════════════════════════════════════
const customFields = ref([]);
const loadingFields = ref(false);
const showFieldDialog = ref(false);
const newField = ref({
    entityType: "Product",
    fieldName: "",
    fieldLabel: "",
    fieldType: "text",
    isRequired: false
});

const fetchCustomFields = async () => {
    loadingFields.value = true;
    try {
        const res = await apiGet("/CustomFields");
        customFields.value = res.data || [];
    } catch (e) {
        console.error("Failed to load custom fields", e);
    } finally {
        loadingFields.value = false;
    }
};

const saveCustomField = async () => {
    if (!newField.value.fieldName || !newField.value.fieldLabel) {
        toastStore.addWarningToast("يرجى إدخال اسم الحقل والتسمية المعروضة");
        return;
    }

    try {
        const res = await apiPost("/CustomFields", newField.value);
        toastStore.addSuccessToast("تم إضافة الحقل المخصص بنجاح");
        showFieldDialog.value = false;
        newField.value = { entityType: "Product", fieldName: "", fieldLabel: "", fieldType: "text", isRequired: false };
        await fetchCustomFields();
    } catch (e) {
        toastStore.addErrorToast(e.response?.data?.message || "فشل إضافة الحقل");
    }
};

const deleteCustomField = (id) => {
    useConfirmStore().confirmDelete({
        itemType: "الحقل المخصص",
        message: "هل أنت متأكد من رغبتك في حذف هذا الحقل المخصص؟ لا يمكن التراجع عن هذا الإجراء.",
        onConfirm: async () => {
            try {
                await apiDelete(`/CustomFields/${id}`);
                toastStore.addSuccessToast("تم حذف الحقل المخصص بنجاح");
                await fetchCustomFields();
            } catch (e) {
                toastStore.addErrorToast("فشل حذف الحقل");
            }
        }
    });
};

// ── Lifecycle ──
onMounted(async () => {
    loadingFeatures.value = true;
    try {
        const [featuresRes] = await Promise.all([
            posStore.fetchTenantFeatures(),
            userStore.fetchRoles(),
            userStore.fetchAllPages(),
            fetchCustomFields()
        ]);
        if (featuresRes) {
            currentFeatures.value = { ...featuresRes };
        }
        if (userStore.roles.length > 0) {
            selectRole(userStore.roles[0].id);
        }
    } finally {
        loadingFeatures.value = false;
    }
});
</script>

<template>
    <div class="system-permissions-page">
        <!-- ════════════════ HEADER ════════════════ -->
        <div class="page-header">
            <div class="header-content">
                <div class="header-icon-wrap">
                    <Crown :size="28" class="text-amber-500" />
                </div>
                <div>
                    <h1 class="header-title">مركز إدارة تراخيص وموديولات النظام</h1>
                    <p class="header-desc">تخصيص نشاط المحل، تفعيل/تعطيل الموديولات، وإدارة الصلاحيات (Configuration over Customization)</p>
                </div>
            </div>
            <div class="header-actions">
                <button class="btn-help" @click="showHelp = true">
                    <HelpCircle :size="18" />
                    <span>دليل الموديولات</span>
                </button>
            </div>
        </div>

        <!-- ════════════════ NAVIGATION TABS ════════════════ -->
        <div class="tabs-container">
            <button 
                class="tab-btn" 
                :class="{ active: activeTab === 'modules' }"
                @click="activeTab = 'modules'"
            >
                <Store :size="18" />
                <span>نشاط المحل والموديولات المفعلة</span>
                <span class="badge-count">{{ currentFeatures.enabledModules?.length || 0 }}</span>
            </button>
            <button 
                class="tab-btn" 
                :class="{ active: activeTab === 'roles' }"
                @click="activeTab = 'roles'"
            >
                <ShieldCheck :size="18" />
                <span>صلاحيات الأدوار والصفحات</span>
            </button>
            <button 
                class="tab-btn" 
                :class="{ active: activeTab === 'custom_fields' }"
                @click="activeTab = 'custom_fields'"
            >
                <Database :size="18" />
                <span>الحقول المخصصة (Custom Fields)</span>
                <span class="badge-count">{{ customFields.length }}</span>
            </button>
        </div>

        <!-- ════════════════ TAB 1: MODULES & PRESETS ════════════════ -->
        <div v-if="activeTab === 'modules'" class="tab-content">
            <!-- Business Preset Selector -->
            <div class="section-card">
                <div class="section-header">
                    <div class="section-icon-wrap bg-blue-50 text-blue-600 dark:bg-blue-900/30">
                        <Sparkles :size="20" />
                    </div>
                    <div>
                        <h2 class="section-title">باقات الأنشطة التجارية الجاهزة (Business Presets)</h2>
                        <p class="section-desc">اختر نشاط متجرك لتفعيل باقة الموديولات المناسبة فوراً</p>
                    </div>
                </div>

                <div class="presets-grid">
                    <div 
                        v-for="preset in businessPresets" 
                        :key="preset.key"
                        class="preset-card"
                        :class="{ 'preset-active': currentFeatures.businessType?.toLowerCase() === preset.key }"
                        @click="applyPreset(preset.key)"
                    >
                        <div class="preset-top">
                            <div class="preset-icon" :style="{ backgroundColor: preset.color + '15', color: preset.color }">
                                <component :is="preset.icon" :size="24" />
                            </div>
                            <span v-if="currentFeatures.businessType?.toLowerCase() === preset.key" class="preset-badge">
                                <CheckCircle2 :size="14" />
                                <span>النشاط الحالي</span>
                            </span>
                        </div>
                        <h3 class="preset-title">{{ preset.name }}</h3>
                        <p class="preset-subtitle">{{ preset.nameEn }}</p>
                        <p class="preset-desc">{{ preset.desc }}</p>
                        <button class="preset-btn" :disabled="savingFeatures">
                            <span>تطبيق الباقة</span>
                        </button>
                    </div>
                </div>
            </div>

            <!-- Granular Module Toggles -->
            <div class="section-card mt-6">
                <div class="section-header flex justify-between items-center">
                    <div class="flex items-center gap-3">
                        <div class="section-icon-wrap bg-emerald-50 text-emerald-600 dark:bg-emerald-900/30">
                            <LayoutGrid :size="20" />
                        </div>
                        <div>
                            <h2 class="section-title">التحكم الدقيق في الموديولات (Granular Module Toggles)</h2>
                            <p class="section-desc">فعل أو عطل أي موديول حسب حاجة المتجر واشتراكه</p>
                        </div>
                    </div>
                    <button class="btn-primary" :disabled="savingFeatures" @click="saveModulesConfiguration">
                        <Check :size="18" />
                        <span>{{ savingFeatures ? 'جاري الحفظ...' : 'حفظ التعديلات' }}</span>
                    </button>
                </div>

                <div class="modules-grid">
                    <div 
                        v-for="mod in availableModules" 
                        :key="mod.key"
                        class="module-card"
                        :class="{ 'module-active': isModuleEnabled(mod.key) }"
                        @click="toggleModule(mod.key)"
                    >
                        <div class="module-info">
                            <div class="module-header">
                                <h4 class="module-name">{{ mod.name }}</h4>
                                <span class="module-key-tag">/{{ mod.key }}</span>
                            </div>
                            <p class="module-desc">{{ mod.desc }}</p>
                        </div>
                        <div class="module-toggle">
                            <span class="toggle-track" :class="{ on: isModuleEnabled(mod.key) }">
                                <span class="toggle-thumb"></span>
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- ════════════════ TAB 2: ROLES & PAGES ════════════════ -->
        <div v-else-if="activeTab === 'roles'" class="tab-content">
            <div class="roles-layout">
                <!-- Roles Sidebar -->
                <div class="roles-sidebar section-card">
                    <h3 class="subsection-title">الأدوار الرئيسية</h3>
                    <div class="roles-list">
                        <button 
                            v-for="role in userStore.roles" 
                            :key="role.id"
                            class="role-item-btn"
                            :class="{ active: selectedRoleId === role.id }"
                            @click="selectRole(role.id)"
                        >
                            <div class="flex items-center gap-2">
                                <Shield :size="16" />
                                <span>{{ role.name }}</span>
                            </div>
                            <span class="role-pages-count">{{ role.pages?.length || 0 }} صفحة</span>
                        </button>
                    </div>
                </div>

                <!-- Role Pages Grid -->
                <div class="pages-panel section-card">
                    <div class="flex justify-between items-center mb-6">
                        <div>
                            <h3 class="section-title">صلاحيات الدور: {{ selectedRole?.name }}</h3>
                            <p class="section-desc">حدد الشاشات المصرح لهذا الدور بالوصول إليها</p>
                        </div>
                        <button class="btn-primary" :disabled="savingPermissions" @click="savePermissions">
                            <Check :size="18" />
                            <span>{{ savingPermissions ? 'جاري الحفظ...' : 'حفظ الصلاحيات' }}</span>
                        </button>
                    </div>

                    <div class="pages-grid">
                        <div 
                            v-for="page in userStore.allPages" 
                            :key="page.id"
                            class="page-card"
                            :class="{ selected: isPageSelected(page.id) }"
                            @click="togglePage(page.id)"
                        >
                            <div class="page-checkbox">
                                <Check v-if="isPageSelected(page.id)" :size="14" />
                            </div>
                            <div class="page-meta">
                                <div class="page-name">{{ page.name }}</div>
                                <div class="page-path">{{ page.path }}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- ════════════════ TAB 3: CUSTOM FIELDS ════════════════ -->
        <div v-else-if="activeTab === 'custom_fields'" class="tab-content">
            <div class="section-card">
                <div class="section-header flex justify-between items-center">
                    <div class="flex items-center gap-3">
                        <div class="section-icon-wrap bg-purple-50 text-purple-600 dark:bg-purple-900/30">
                            <Database :size="20" />
                        </div>
                        <div>
                            <h2 class="section-title">حقول البيانات المخصصة (Custom Fields)</h2>
                            <p class="section-desc">أضف حقولاً مخصصة لكل متجر (مثل تاريخ الصلاحية، بلد المنشأ، رقم التشغيلة)</p>
                        </div>
                    </div>
                    <button class="btn-primary" @click="showFieldDialog = true">
                        <Plus :size="18" />
                        <span>إضافة حقل جديد</span>
                    </button>
                </div>

                <div v-if="customFields.length === 0" class="empty-state">
                    <Layers :size="48" class="text-slate-300 dark:text-slate-600" />
                    <p class="empty-text">لا توجد حقول مخصصة مضافة حالياً</p>
                    <button class="btn-secondary" @click="showFieldDialog = true">إضافة حقل أول</button>
                </div>

                <div v-else class="custom-fields-table-wrap">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>الكيان التابع له</th>
                                <th>اسم الحقل البرمجي</th>
                                <th>التسمية المعروضة</th>
                                <th>نوع البيانات</th>
                                <th>إلزامي</th>
                                <th>إجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="field in customFields" :key="field.id">
                                <td><span class="badge-entity">{{ field.entityType }}</span></td>
                                <td class="font-mono text-xs">{{ field.fieldName }}</td>
                                <td class="font-bold">{{ field.fieldLabel }}</td>
                                <td><span class="badge-type">{{ field.fieldType }}</span></td>
                                <td>{{ field.isRequired ? 'نعم' : 'لا' }}</td>
                                <td>
                                    <button class="btn-delete-icon" @click="deleteCustomField(field.id)">
                                        <Trash2 :size="16" />
                                    </button>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- ════════════════ ADD CUSTOM FIELD DIALOG ════════════════ -->
        <div v-if="showFieldDialog" class="modal-backdrop" @click.self="showFieldDialog = false">
            <div class="modal-card">
                <h3 class="modal-title">إضافة حقل مخصص جديد</h3>
                <div class="modal-body">
                    <div class="form-group">
                        <label>الكيان المستهدف</label>
                        <select v-model="newField.entityType" class="form-control">
                            <option value="Product">المنتجات (Product)</option>
                            <option value="Customer">العملاء (Customer)</option>
                            <option value="Order">الفواتير والطلبات (Order)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>اسم الحقل البرمجي (Field Name - بالإنجليزية)</label>
                        <input v-model="newField.fieldName" placeholder="expiry_date, origin_country..." class="form-control" />
                    </div>
                    <div class="form-group">
                        <label>التسمية المعروضة في الواجهة (Label)</label>
                        <input v-model="newField.fieldLabel" placeholder="تاريخ انتهاء الصلاحية..." class="form-control" />
                    </div>
                    <div class="form-group">
                        <label>نوع الحقل</label>
                        <select v-model="newField.fieldType" class="form-control">
                            <option value="text">نص (Text)</option>
                            <option value="number">رقم (Number)</option>
                            <option value="date">تاريخ (Date)</option>
                            <option value="boolean">نعم / لا (Boolean)</option>
                        </select>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-secondary" @click="showFieldDialog = false">إلغاء</button>
                    <button class="btn-primary" @click="saveCustomField">إضافة الحقل</button>
                </div>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'مركز إدارة تراخيص وموديولات النظام' : 'System Modules & Features Center'"
            :page-subtitle="locale === 'ar' ? 'تخصيص نشاط المتجر، تفعيل الموديولات، والحقول المخصصة' : 'Business presets, module toggles, and dynamic custom fields'"
            :page-icon="Crown"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />
    </div>
</template>

<style scoped>
.system-permissions-page {
    padding: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    direction: rtl;
}

/* Header */
.page-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.5rem;
}
.header-content {
    display: flex;
    align-items: center;
    gap: 1rem;
}
.header-icon-wrap {
    width: 52px;
    height: 52px;
    border-radius: 14px;
    background: linear-gradient(135deg, #fef3c7 0%, #fde68a 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(217, 119, 6, 0.15);
}
.header-title {
    font-size: 1.4rem;
    font-weight: 800;
    color: var(--color-text, #1e293b);
    margin-bottom: 0.2rem;
}
.header-desc {
    font-size: 0.88rem;
    color: #64748b;
}

.btn-help {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.6rem 1.1rem;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: white;
    font-weight: 600;
    color: #475569;
    cursor: pointer;
    transition: all 0.2s;
}
.btn-help:hover {
    background: #f8fafc;
    border-color: #cbd5e1;
}

/* Tabs */
.tabs-container {
    display: flex;
    gap: 0.75rem;
    border-bottom: 2px solid #e2e8f0;
    margin-bottom: 1.5rem;
}
.tab-btn {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.85rem 1.25rem;
    border: none;
    background: transparent;
    font-size: 0.95rem;
    font-weight: 700;
    color: #64748b;
    cursor: pointer;
    border-bottom: 3px solid transparent;
    margin-bottom: -2px;
    transition: all 0.2s;
}
.tab-btn.active {
    color: #2563eb;
    border-bottom-color: #2563eb;
}
.badge-count {
    padding: 0.15rem 0.5rem;
    border-radius: 12px;
    font-size: 0.75rem;
    background: #e2e8f0;
    color: #475569;
}
.tab-btn.active .badge-count {
    background: #dbeafe;
    color: #1e40af;
}

/* Section Card */
.section-card {
    background: white;
    border-radius: 16px;
    padding: 1.5rem;
    border: 1px solid #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}
.section-header {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1.25rem;
}
.section-icon-wrap {
    width: 42px;
    height: 42px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
}
.section-title {
    font-size: 1.15rem;
    font-weight: 800;
    color: #1e293b;
}
.section-desc {
    font-size: 0.84rem;
    color: #64748b;
}

/* Presets Grid */
.presets-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 1rem;
}
.preset-card {
    border: 2px solid #e2e8f0;
    border-radius: 14px;
    padding: 1.25rem;
    cursor: pointer;
    transition: all 0.2s;
    display: flex;
    flex-direction: column;
    position: relative;
    background: #ffffff;
}
.preset-card:hover {
    border-color: #93c5fd;
    transform: translateY(-2px);
    box-shadow: 0 6px 16px rgba(0, 0, 0, 0.06);
}
.preset-card.preset-active {
    border-color: #2563eb;
    background: #f8faff;
}
.preset-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
}
.preset-icon {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
}
.preset-badge {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.25rem 0.6rem;
    border-radius: 8px;
    font-size: 0.75rem;
    font-weight: 700;
    background: #dbeafe;
    color: #1e40af;
}
.preset-title {
    font-size: 1.05rem;
    font-weight: 800;
    color: #0f172a;
    margin-bottom: 0.15rem;
}
.preset-subtitle {
    font-size: 0.78rem;
    color: #64748b;
    margin-bottom: 0.6rem;
}
.preset-desc {
    font-size: 0.84rem;
    color: #475569;
    line-height: 1.4;
    flex-grow: 1;
    margin-bottom: 1rem;
}
.preset-btn {
    width: 100%;
    padding: 0.55rem;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    background: white;
    font-size: 0.84rem;
    font-weight: 700;
    color: #334155;
    cursor: pointer;
    transition: all 0.15s;
}
.preset-card.preset-active .preset-btn {
    background: #2563eb;
    border-color: #2563eb;
    color: white;
}

/* Modules Grid */
.modules-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: 0.85rem;
}
.module-card {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    cursor: pointer;
    transition: all 0.2s;
    background: #ffffff;
}
.module-card:hover {
    border-color: #cbd5e1;
    background: #f8fafc;
}
.module-card.module-active {
    border-color: #10b981;
    background: #f0fdf4;
}
.module-header {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin-bottom: 0.2rem;
}
.module-name {
    font-size: 0.92rem;
    font-weight: 700;
    color: #0f172a;
}
.module-key-tag {
    font-family: monospace;
    font-size: 0.72rem;
    color: #64748b;
    background: #f1f5f9;
    padding: 0.1rem 0.35rem;
    border-radius: 4px;
}
.module-desc {
    font-size: 0.78rem;
    color: #64748b;
}

/* Toggle Switch */
.toggle-track {
    width: 42px;
    height: 24px;
    border-radius: 12px;
    background: #cbd5e1;
    display: inline-block;
    position: relative;
    transition: background 0.2s;
}
.toggle-track.on {
    background: #10b981;
}
.toggle-thumb {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: white;
    position: absolute;
    top: 3px;
    right: 3px;
    transition: transform 0.2s;
}
.toggle-track.on .toggle-thumb {
    transform: translateX(-18px);
}

/* Buttons */
.btn-primary {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.65rem 1.25rem;
    border-radius: 10px;
    border: none;
    background: #2563eb;
    color: white;
    font-weight: 700;
    font-size: 0.9rem;
    cursor: pointer;
    transition: all 0.15s;
}
.btn-primary:hover {
    background: #1d4ed8;
}
.btn-secondary {
    padding: 0.65rem 1.25rem;
    border-radius: 10px;
    border: 1px solid #cbd5e1;
    background: white;
    color: #334155;
    font-weight: 700;
    cursor: pointer;
}

/* Roles Layout */
.roles-layout {
    display: grid;
    grid-template-columns: 260px 1fr;
    gap: 1rem;
}
.role-item-btn {
    width: 100%;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.75rem 1rem;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: white;
    cursor: pointer;
    margin-bottom: 0.5rem;
    font-weight: 700;
    color: #334155;
}
.role-item-btn.active {
    border-color: #2563eb;
    background: #eff6ff;
    color: #1e40af;
}
.role-pages-count {
    font-size: 0.75rem;
    color: #64748b;
}

/* Pages Grid */
.pages-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: 0.75rem;
}
.page-card {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    cursor: pointer;
    background: white;
}
.page-card.selected {
    border-color: #2563eb;
    background: #eff6ff;
}
.page-checkbox {
    width: 20px;
    height: 20px;
    border-radius: 6px;
    border: 2px solid #cbd5e1;
    display: flex;
    align-items: center;
    justify-content: center;
    background: white;
}
.page-card.selected .page-checkbox {
    background: #2563eb;
    border-color: #2563eb;
    color: white;
}
.page-name {
    font-size: 0.85rem;
    font-weight: 700;
    color: #0f172a;
}
.page-path {
    font-size: 0.72rem;
    color: #64748b;
    font-family: monospace;
}

/* Custom Fields Table */
.data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
}
.data-table th {
    background: #f8fafc;
    padding: 0.75rem 1rem;
    text-align: right;
    color: #475569;
    font-weight: 700;
    border-bottom: 1px solid #e2e8f0;
}
.data-table td {
    padding: 0.75rem 1rem;
    border-bottom: 1px solid #f1f5f9;
}
.badge-entity {
    background: #f1f5f9;
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
    font-weight: 700;
    font-size: 0.75rem;
}
.badge-type {
    background: #ede9fe;
    color: #6d28d9;
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
    font-weight: 700;
    font-size: 0.75rem;
}
.btn-delete-icon {
    border: none;
    background: transparent;
    color: #ef4444;
    cursor: pointer;
    padding: 0.3rem;
    border-radius: 6px;
}
.btn-delete-icon:hover {
    background: #fee2e2;
}

/* Modal */
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 50;
}
.modal-card {
    background: white;
    border-radius: 16px;
    padding: 1.5rem;
    width: 90%;
    max-width: 480px;
    box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.1);
}
.modal-title {
    font-size: 1.15rem;
    font-weight: 800;
    margin-bottom: 1rem;
    color: #1e293b;
}
.form-group {
    margin-bottom: 1rem;
}
.form-group label {
    display: block;
    font-size: 0.84rem;
    font-weight: 700;
    color: #334155;
    margin-bottom: 0.35rem;
}
.form-control {
    width: 100%;
    padding: 0.6rem 0.85rem;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    font-size: 0.88rem;
}
.modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-top: 1.25rem;
}

/* Empty State */
.empty-state {
    text-align: center;
    padding: 3rem 1rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
}
.empty-text {
    font-size: 0.92rem;
    color: #64748b;
}
</style>
