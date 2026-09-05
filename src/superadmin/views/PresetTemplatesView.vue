<script setup>
import { ref, onMounted } from "vue";
import { superAdminApi } from "../services/superAdminApi";
import { useToastStore } from "@/stores/base/toastStore";
import { useConfirmStore } from "@/stores/base/confirmStore";
import {
    SlidersHorizontal,
    PlusCircle,
    Pencil,
    Trash2,
    Shield,
    Sparkles,
    Check,
    X,
    Layers,
    Lock
} from "lucide-vue-next";

const toastStore = useToastStore();

const loading = ref(false);
const presets = ref([]);

// Preset Modal
const showModal = ref(false);
const isEditing = ref(false);
const isSubmitting = ref(false);
const currentPresetId = ref(null);

// Delete Modal State
const showDeleteModal = ref(false);
const presetToDelete = ref(null);
const deleteSubmitting = ref(false);

const form = ref({
    name: "",
    nameEn: "",
    businessTypeKey: "",
    iconName: "Store",
    color: "#3b82f6",
    description: "",
    defaultModules: []
});

const availableModules = [
    { key: "dashboard", name: "لوحة التحكم" },
    { key: "pos", name: "نقطة البيع السريعة" },
    { key: "products", name: "إدارة المنتجات" },
    { key: "inventory", name: "إدارة المخزون" },
    { key: "purchases", name: "فواتير المشتريات" },
    { key: "suppliers", name: "الموردون" },
    { key: "returns", name: "المرتجعات" },
    { key: "orders", name: "سجل الطلبات" },
    { key: "stock-count", name: "الجرد الدوري" },
    { key: "damages", name: "سجل التلفيات" },
    { key: "prescriptions", name: "الروشتات الطبية" },
    { key: "appointments", name: "المواعيد والخدمات" },
    { key: "receivables", name: "العملاء والذمم" },
    { key: "shifts", name: "متابعة الورديات" },
    { key: "delivery", name: "إدارة التوصيل والدليفري" },
    { key: "payroll", name: "المرتبات والموظفين" },
    { key: "expenses", name: "المصروفات" },
    { key: "reports", name: "التقارير المالية" },
    { key: "notifications", name: "التنبيهات الذكية" },
    { key: "users", name: "إدارة المستخدمين" },
    { key: "rbac", name: "الصلاحيات والأدوار" },
    { key: "settings", name: "إعدادات المتجر" },
];

const loadPresets = async () => {
    loading.value = true;
    try {
        const res = await superAdminApi.getPresets();
        presets.value = res.data;
    } catch (e) {
        toastStore.addErrorToast("فشل تحميل قوالب الأنشطة");
    } finally {
        loading.value = false;
    }
};

const openCreateModal = () => {
    isEditing.value = false;
    currentPresetId.value = null;
    form.value = {
        name: "",
        nameEn: "",
        businessTypeKey: "",
        iconName: "Store",
        color: "#3b82f6",
        description: "",
        defaultModules: ["dashboard", "pos", "products", "inventory", "orders", "shifts", "settings"]
    };
    showModal.value = true;
};

const openEditModal = (preset) => {
    isEditing.value = true;
    currentPresetId.value = preset.id;
    form.value = {
        name: preset.name,
        nameEn: preset.nameEn || "",
        businessTypeKey: preset.businessTypeKey,
        iconName: preset.iconName || "Store",
        color: preset.color || "#3b82f6",
        description: preset.description || "",
        defaultModules: [...(preset.defaultModules || [])]
    };
    showModal.value = true;
};

const toggleModule = (key) => {
    const list = form.value.defaultModules;
    const idx = list.indexOf(key);
    if (idx >= 0) {
        list.splice(idx, 1);
    } else {
        list.push(key);
    }
};

const handleSavePreset = async () => {
    if (!form.value.name.trim()) {
        toastStore.addWarningToast("يرجى كتابة اسم باقة النشاط");
        return;
    }
    if (!isEditing.value && !form.value.businessTypeKey.trim()) {
        toastStore.addWarningToast("يرجى كتابة مفتاح النشاط الفريد");
        return;
    }

    isSubmitting.value = true;
    try {
        if (isEditing.value) {
            await superAdminApi.updatePreset(currentPresetId.value, {
                name: form.value.name.trim(),
                nameEn: form.value.nameEn?.trim() || undefined,
                iconName: form.value.iconName,
                color: form.value.color,
                description: form.value.description.trim(),
                defaultModules: form.value.defaultModules
            });
            toastStore.addSuccessToast("تم تحديث باقة النشاط بنجاح");
        } else {
            await superAdminApi.createPreset({
                name: form.value.name.trim(),
                nameEn: form.value.nameEn?.trim() || undefined,
                businessTypeKey: form.value.businessTypeKey.trim().toLowerCase(),
                iconName: form.value.iconName,
                color: form.value.color,
                description: form.value.description.trim(),
                defaultModules: form.value.defaultModules
            });
            toastStore.addSuccessToast("تم إنشاء باقة النشاط الجديدة بنجاح");
        }
        showModal.value = false;
        loadPresets();
    } catch (e) {
        // handled
    } finally {
        isSubmitting.value = false;
    }
};

const openDeleteModal = (preset) => {
    presetToDelete.value = preset;
    showDeleteModal.value = true;
};

const openDeleteFromEdit = () => {
    if (!currentPresetId.value) return;
    const target = presets.value.find(p => p.id === currentPresetId.value);
    if (target) {
        showModal.value = false;
        openDeleteModal(target);
    }
};

const handleConfirmDelete = async () => {
    if (!presetToDelete.value) return;
    deleteSubmitting.value = true;
    try {
        await superAdminApi.deletePreset(presetToDelete.value.id);
        toastStore.addSuccessToast(`تم حذف باقة '${presetToDelete.value.name}' بنجاح`);
        showDeleteModal.value = false;
        presetToDelete.value = null;
        loadPresets();
    } catch (e) {
        // Handled in axios interceptor
    } finally {
        deleteSubmitting.value = false;
    }
};

onMounted(() => {
    loadPresets();
});
</script>

<template>
    <div class="presets-view">
        <!-- Header -->
        <div class="view-header">
            <div>
                <h1 class="view-title">باقات وقوالب الأنشطة التجارية</h1>
                <p class="view-desc">
                    التحكم في باقات الأنشطة (صيدلية، سوبرماركت، صالون، مطعم...)، إضافة باقات جديدة، أو تعديلها وحذفها بسهولة.
                </p>
            </div>

            <button class="add-preset-btn" @click="openCreateModal">
                <PlusCircle class="w-5 h-5" />
                <span>إضافة باقة نشاط جديدة</span>
            </button>
        </div>

        <!-- Presets Grid -->
        <div class="presets-grid">
            <div v-for="preset in presets" :key="preset.id" class="preset-card">
                <div class="preset-card-top">
                    <div class="preset-icon" :style="{ backgroundColor: preset.color || '#3b82f6' }">
                        <Sparkles class="w-5 h-5 text-white" />
                    </div>

                    <div class="preset-badges">
                        <span v-if="preset.isSystemDefault" class="badge-system">
                            <Lock class="w-3 h-3" />
                            <span>نظام أساسي</span>
                        </span>
                        <span class="badge-key">{{ preset.businessTypeKey }}</span>
                    </div>
                </div>

                <h3 class="preset-title">{{ preset.name }}</h3>
                <p class="preset-desc">{{ preset.description || 'لا يوجد وصف مضاف.' }}</p>

                <div class="preset-modules-preview">
                    <span class="modules-count-tag">
                        <Layers class="w-3.5 h-3.5" />
                        <span>{{ preset.defaultModules?.length || 0 }} موديول مفعل افتراضياً</span>
                    </span>
                </div>

                <div class="preset-card-footer">
                    <button class="action-btn edit" @click="openEditModal(preset)" title="تعديل خيارات وموديولات الباقة">
                        <Pencil class="w-4 h-4" />
                        <span>تعديل الخيارات</span>
                    </button>

                    <button
                        class="action-btn delete"
                        @click="openDeleteModal(preset)"
                        title="حذف هذه الباقة"
                    >
                        <Trash2 class="w-4 h-4" />
                        <span>حذف</span>
                    </button>
                </div>
            </div>
        </div>

        <!-- Create / Edit Modal -->
        <div v-if="showModal" class="modal-backdrop" @click.self="showModal = false">
            <div class="modal-card">
                <div class="modal-header">
                    <h3 class="modal-title">
                        {{ isEditing ? 'تعديل باقة النشاط' : 'إضافة باقة نشاط جديدة' }}
                    </h3>
                    <button class="modal-close" @click="showModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <form @submit.prevent="handleSavePreset" class="modal-form">
                    <div class="form-grid">
                        <div class="form-group">
                            <label class="form-label required">اسم الباقة (عربي)</label>
                            <input v-model="form.name" type="text" class="form-input" placeholder="مثال: مخبز وحلويات" required />
                        </div>

                        <div class="form-group">
                            <label class="form-label required">رمز نوع النشاط (Key)</label>
                            <input
                                v-model="form.businessTypeKey"
                                type="text"
                                class="form-input"
                                placeholder="bakery"
                                :disabled="isEditing"
                                required
                            />
                        </div>

                        <div class="form-group">
                            <label class="form-label">لون التمييز (HEX)</label>
                            <div class="color-input-wrapper">
                                <input v-model="form.color" type="color" class="color-picker" />
                                <input v-model="form.color" type="text" class="form-input" />
                            </div>
                        </div>

                        <div class="form-group col-span-2">
                            <label class="form-label">الوصف</label>
                            <input v-model="form.description" type="text" class="form-input" placeholder="وصف الباقة ومزاياها..." />
                        </div>
                    </div>

                    <!-- Default Modules Selector -->
                    <div class="modal-modules-section">
                        <label class="form-label">الموديولات الافتراضية المفعلة ({{ form.defaultModules.length }})</label>
                        <div class="modules-chip-grid">
                            <div
                                v-for="mod in availableModules"
                                :key="mod.key"
                                class="module-chip"
                                :class="{ 'is-active': form.defaultModules.includes(mod.key) }"
                                @click="toggleModule(mod.key)"
                            >
                                <Check v-if="form.defaultModules.includes(mod.key)" class="w-3.5 h-3.5" />
                                <span>{{ mod.name }}</span>
                            </div>
                        </div>
                    </div>

                    <div class="modal-actions">
                        <button
                            v-if="isEditing"
                            type="button"
                            class="modal-btn delete-btn"
                            @click="openDeleteFromEdit"
                        >
                            <Trash2 class="w-4 h-4" />
                            <span>حذف هذه الباقة</span>
                        </button>

                        <div class="flex items-center gap-2 mr-auto">
                            <button type="button" class="modal-btn cancel" @click="showModal = false">إلغاء</button>
                            <button type="submit" class="modal-btn confirm" :disabled="isSubmitting">
                                {{ isSubmitting ? 'جاري الحفظ...' : 'حفظ الباقة' }}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>

        <!-- Delete Preset Confirmation Modal -->
        <div v-if="showDeleteModal" class="modal-backdrop" @click.self="showDeleteModal = false">
            <div class="modal-card modal-delete-card">
                <div class="modal-header">
                    <div class="modal-icon bg-rose">
                        <Trash2 class="w-5 h-5 text-rose-600 dark:text-rose-400" />
                    </div>
                    <div class="modal-title-group">
                        <h3 class="modal-title text-rose-600 dark:text-rose-400">تأكيد حذف باقة النشاط</h3>
                        <p class="modal-subtitle">الباقة: {{ presetToDelete?.name }} ({{ presetToDelete?.businessTypeKey }})</p>
                    </div>
                    <button class="modal-close" @click="showDeleteModal = false">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="modal-body">
                    <div class="delete-warning-box">
                        <p class="delete-warning-text">
                            هل أنت متأكد من رغبتك في حذف باقة <span class="highlight-item">"{{ presetToDelete?.name }}"</span>؟
                        </p>
                        <p class="delete-warning-sub">
                            سيتم حذف هذه الباقة من قائمة قوالب الأنشطة المتاحة عند تدشين متاجر جديدة. في حال وجود متاجر مسجلة حالياً بهذا النشاط، سيعلمك النظام بنقل نشاطها قبل الحذف حفاظاً على تكامل البيانات.
                        </p>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="modal-btn cancel" @click="showDeleteModal = false" :disabled="deleteSubmitting">إلغاء</button>
                    <button
                        class="modal-btn confirm danger"
                        :disabled="deleteSubmitting"
                        @click="handleConfirmDelete"
                    >
                        {{ deleteSubmitting ? 'جاري الحذف...' : 'نعم، تأكيد حذف الباقة' }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.presets-view {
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

.add-preset-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
    color: #fff;
    padding: 0.65rem 1.25rem;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
    border: none;
    box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
}

/* Presets Grid */
.presets-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 1.25rem;
}

.preset-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    box-shadow: var(--sa-shadow-sm);
}

.preset-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1rem;
}

.preset-icon {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.preset-badges {
    display: flex;
    align-items: center;
    gap: 0.4rem;
}

.badge-system {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
    font-size: 0.72rem;
    font-weight: 600;
}

.badge-key {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
    font-size: 0.72rem;
}

.preset-title {
    font-size: 1.15rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.4rem;
}

.preset-desc {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
    line-height: 1.5;
    margin: 0 0 1rem;
    flex: 1;
}

.preset-modules-preview {
    margin-bottom: 1.25rem;
}

.modules-count-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
    padding: 0.3rem 0.65rem;
    border-radius: 6px;
    font-size: 0.78rem;
    font-weight: 600;
}

.preset-card-footer {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    border-top: 1px solid var(--sa-border-subtle);
    padding-top: 1rem;
}

.action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.45rem 0.85rem;
    border-radius: 8px;
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    border: 1px solid transparent;
    transition: all 0.15s;
}

.action-btn.edit {
    flex: 1;
    justify-content: center;
    background: var(--sa-surface-hover);
    border-color: var(--sa-border);
    color: var(--sa-text-secondary);
}

.action-btn.edit:hover {
    background: var(--sa-border);
    color: var(--sa-text-primary);
}

.action-btn.delete {
    background: rgba(239, 68, 68, 0.1);
    border-color: rgba(239, 68, 68, 0.25);
    color: #dc2626;
}

.action-btn.delete:hover {
    background: rgba(239, 68, 68, 0.2);
}

/* Modal */
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.6);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 50;
    padding: 1rem;
}

.modal-card {
    width: 100%;
    max-width: 600px;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 18px;
    padding: 1.75rem;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: var(--sa-shadow-lg);
    color: var(--sa-text-primary);
}

.modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 1.25rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid var(--sa-border-subtle);
}

.modal-title {
    font-size: 1.2rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0;
}

.modal-close {
    background: transparent;
    border: none;
    color: var(--sa-text-muted);
    cursor: pointer;
}

.form-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
}

.col-span-2 {
    grid-column: span 2;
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

.form-label.required::after {
    content: " *";
    color: #f87171;
}

.form-input {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.6rem 0.85rem;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
}

.color-input-wrapper {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.color-picker {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    border: none;
    cursor: pointer;
    background: transparent;
}

.modal-modules-section {
    margin-top: 1.25rem;
}

.modules-chip-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 0.5rem;
    margin-top: 0.5rem;
    max-height: 200px;
    overflow-y: auto;
    padding-right: 0.25rem;
}

.module-chip {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    border-radius: 6px;
    padding: 0.4rem 0.6rem;
    font-size: 0.78rem;
    color: var(--sa-text-secondary);
    cursor: pointer;
    user-select: none;
}

.module-chip.is-active {
    background: var(--sa-accent-light);
    border-color: rgba(99, 102, 241, 0.4);
    color: var(--sa-accent-text);
    font-weight: 600;
}

.modal-actions {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-top: 1.5rem;
    padding-top: 1rem;
    border-top: 1px solid var(--sa-border-subtle);
}

.modal-btn {
    padding: 0.6rem 1.25rem;
    border-radius: 8px;
    font-size: 0.88rem;
    font-weight: 600;
    cursor: pointer;
    border: none;
}

.modal-btn.cancel {
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
}

.modal-btn.confirm {
    background: #6366f1;
    color: #fff;
}

.modal-btn.confirm.danger {
    background: #ef4444;
    color: #fff;
}

.modal-btn.confirm.danger:hover {
    background: #dc2626;
}

.modal-btn.delete-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: rgba(239, 68, 68, 0.1);
    border: 1px solid rgba(239, 68, 68, 0.25);
    color: #ef4444;
    margin-inline-end: auto;
}

.modal-btn.delete-btn:hover {
    background: rgba(239, 68, 68, 0.2);
    color: #dc2626;
}

/* Delete Modal Styling */
.modal-delete-card {
    max-width: 480px;
}

.modal-icon {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.bg-rose {
    background: rgba(244, 63, 94, 0.12);
}

.modal-title-group {
    flex: 1;
    text-align: right;
    margin-right: 0.75rem;
}

.modal-subtitle {
    font-size: 0.78rem;
    color: var(--sa-text-muted);
    margin: 0.2rem 0 0;
}

.delete-warning-box {
    background: rgba(239, 68, 68, 0.08);
    border: 1px solid rgba(239, 68, 68, 0.2);
    border-radius: 12px;
    padding: 1.2rem;
    margin-bottom: 0.5rem;
}

.delete-warning-text {
    font-size: 0.95rem;
    font-weight: 700;
    color: var(--sa-text-primary);
    margin: 0 0 0.5rem;
    line-height: 1.5;
}

.highlight-item {
    color: #ef4444;
}

.delete-warning-sub {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
    margin: 0;
    line-height: 1.5;
}

@media (max-width: 768px) {
    .view-header {
        flex-direction: column;
        align-items: stretch;
        gap: 1rem;
    }

    .add-btn {
        width: 100%;
        justify-content: center;
    }

    .presets-grid {
        grid-template-columns: 1fr;
    }

    .form-grid {
        grid-template-columns: 1fr;
    }

    .col-span-2 {
        grid-column: span 1;
    }
}
</style>
