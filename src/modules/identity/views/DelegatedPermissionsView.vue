<template>
  <div class="p-6 space-y-6 max-w-7xl mx-auto">
    <!-- Header -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
      <div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
          <i class="pi pi-shield text-primary-500 text-3xl"></i>
          نظام تفويض الصلاحيات وعزل الفروع (Delegated Access Control)
        </h1>
        <p class="text-gray-500 dark:text-gray-400 mt-1 text-sm">
          تفويض صلاحيات الوصول للفروع وضبط استثناءات الشاشات والإجراءات مع حماية صارمة ضد تصعيد الامتيازات (Anti-Privilege Escalation)
        </p>
      </div>

      <div class="flex items-center gap-3">
        <button
          class="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer"
          @click="showHelp = true"
          title="دليل تفويض الصلاحيات"
        >
          <i class="pi pi-question-circle text-lg"></i>
        </button>
        <label class="text-sm font-semibold text-gray-700 dark:text-gray-300">المستخدم المستهدف:</label>
        <Dropdown
          v-model="selectedUserId"
          :options="users"
          optionLabel="username"
          optionValue="id"
          placeholder="اختر المستخدم"
          class="w-64"
          @change="loadUserDetails"
        />
      </div>
    </div>

    <!-- Help Drawer -->
    <HelpDrawer
      v-model="showHelp"
      :page-title="locale === 'en' ? 'Delegated Access Control Guide' : 'دليل تفويض الصلاحيات وعزل الفروع'"
      :page-subtitle="locale === 'en' ? 'Branch-level access delegation, screen overrides, and anti-escalation security' : 'تفويض الوصول للفروع، استثناءات الشاشات، وحماية احتواء الصلاحيات'"
      :page-icon="ShieldCheckIcon"
      header-gradient="linear-gradient(135deg, #101828 0%, #3b82f6 100%)"
      :sections="helpSections"
      :tips="helpTips"
    />

    <!-- Main Content -->
    <div v-if="selectedUser" class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <!-- 1. User Profile & Summary Card -->
      <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-100 dark:border-gray-700 shadow-sm space-y-4">
        <div class="flex items-center gap-3 pb-4 border-b border-gray-100 dark:border-gray-700">
          <div class="w-12 h-12 rounded-full bg-primary-100 text-primary-700 font-bold flex items-center justify-center text-lg">
            {{ selectedUser.username.slice(0, 2).toUpperCase() }}
          </div>
          <div>
            <h3 class="text-lg font-bold text-gray-900 dark:text-white">{{ selectedUser.username }}</h3>
            <span class="text-xs px-2.5 py-0.5 rounded-full bg-primary-50 text-primary-700 font-semibold border border-primary-200">
              الدور الأساسي: {{ selectedUser.role || 'كاشير' }}
            </span>
          </div>
        </div>

        <!-- Protection Banner -->
        <div class="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 p-3.5 rounded-xl text-xs text-amber-800 dark:text-amber-300 space-y-1">
          <div class="font-bold flex items-center gap-1.5">
            <i class="pi pi-lock"></i> نظام الحماية واحتواء الصلاحيات نشط
          </div>
          <p>
            لا يمكنك منح صلاحية على فرع أو مستوى تحكم أعلى من الصلاحيات الممنوحة لحسابك الشخصي.
          </p>
        </div>

        <div class="space-y-2 pt-2">
          <h4 class="text-xs font-bold text-gray-500 uppercase tracking-wider">الفروع المتاحة لك للتفويض:</h4>
          <div class="flex flex-wrap gap-1.5">
            <Tag
              v-for="b in granterAllowedBranches"
              :key="b.id"
              :value="b.name"
              severity="info"
              class="text-xs"
            />
          </div>
        </div>
      </div>

      <!-- 2. Branch Access List -->
      <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-100 dark:border-gray-700 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <i class="pi pi-building text-primary-500"></i>
            الفروع المصرح بها ({{ selectedUser.branchAccesses?.length || 0 }})
          </h3>
          <Button
            label="منح فرع"
            icon="pi pi-plus"
            class="p-button-sm p-button-outlined"
            :disabled="!granterAllowedBranches || granterAllowedBranches.length === 0"
            :title="(!granterAllowedBranches || granterAllowedBranches.length === 0) ? 'لا تملك صلاحية على أي فرع لتفويضه' : 'منح وصول لفرع'"
            @click="openGrantBranchModal"
          />
        </div>

        <div v-if="selectedUser.branchAccesses && selectedUser.branchAccesses.length > 0" class="space-y-2">
          <div
            v-for="ba in selectedUser.branchAccesses"
            :key="ba.branchId"
            class="flex items-center justify-between p-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50"
          >
            <div>
              <div class="font-bold text-sm text-gray-900 dark:text-white flex items-center gap-2">
                {{ ba.branchName }}
                <Tag v-if="ba.isDefault" value="افتراضي" severity="warning" class="text-[10px]" />
              </div>
              <span class="text-xs text-gray-400 font-mono">{{ ba.branchCode }}</span>
            </div>

            <div class="flex items-center gap-1">
              <Button
                v-if="!ba.isDefault"
                label="تعيين كافتراضي"
                class="p-button-text p-button-xs text-gray-500 hover:text-primary-600"
                @click="setDefaultBranch(ba.branchId)"
              />
              <Button
                icon="pi pi-times"
                class="p-button-text p-button-sm p-button-danger"
                title="إلغاء الوصول"
                @click="revokeBranchAccess(ba.branchId)"
              />
            </div>
          </div>
        </div>
        <div v-else class="text-center py-6 text-xs text-gray-400">
          لا توجد فروع مخصصة (يتم استخدام الفرع الافتراضي للمتجر)
        </div>
      </div>

      <!-- 3. Permission Overrides -->
      <div class="bg-white dark:bg-gray-800 rounded-2xl p-6 border border-gray-100 dark:border-gray-700 shadow-sm space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <i class="pi pi-sliders-h text-primary-500"></i>
            استثناءات الشاشات والإجراءات
          </h3>
          <Button
            label="إضافة استثناء"
            icon="pi pi-plus"
            class="p-button-sm p-button-outlined"
            @click="openSetOverrideModal"
          />
        </div>

        <div v-if="selectedUser.permissionOverrides && selectedUser.permissionOverrides.length > 0" class="space-y-2">
          <div
            v-for="po in selectedUser.permissionOverrides"
            :key="po.id"
            class="p-3 rounded-xl border border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 flex items-center justify-between"
          >
            <div>
              <div class="font-bold text-sm text-gray-900 dark:text-white">{{ po.pageName }}</div>
              <div class="flex items-center gap-2 mt-1">
                <Tag
                  :value="getActionLevelLabel(po.actionLevel, po.isDenied)"
                  :severity="po.isDenied ? 'danger' : getActionLevelSeverity(po.actionLevel)"
                  class="text-[10px]"
                />
                <span class="text-xs text-gray-400 font-mono">{{ po.pagePath }}</span>
              </div>
            </div>

            <Button
              icon="pi pi-trash"
              class="p-button-text p-button-sm p-button-danger"
              @click="removeOverride(po.pageId, po.branchId)"
            />
          </div>
        </div>
        <div v-else class="text-center py-6 text-xs text-gray-400">
          لا توجد استثناءات مخصصة (تطبق صلاحيات الدور الأساسي)
        </div>
      </div>
    </div>

    <!-- Grant Branch Modal -->
    <Dialog v-model:visible="grantBranchModalVisible" header="منح صلاحية الوصول لفرع" modal class="w-full max-w-md">
      <div class="space-y-4 py-2">
        <div>
          <label class="block text-xs font-semibold mb-1 text-gray-700 dark:text-gray-300">الفرع المراد منحه *</label>
          <Dropdown
            v-model="grantBranchForm.branchId"
            :options="granterAllowedBranches"
            optionLabel="name"
            optionValue="id"
            placeholder="اختر الفرع المصرح لك به"
            class="w-full"
          />
        </div>
        <div class="pt-2">
          <label class="flex items-center gap-2 cursor-pointer text-sm">
            <Checkbox v-model="grantBranchForm.isDefault" :binary="true" />
            <span>تعيين كفرع افتراضي للمستخدم</span>
          </label>
        </div>
      </div>
      <template #footer>
        <Button label="إلغاء" class="p-button-text" @click="grantBranchModalVisible = false" />
        <Button label="منح الصلاحية" icon="pi pi-check" class="p-button-primary" @click="submitGrantBranch" :loading="saving" />
      </template>
    </Dialog>

    <!-- Set Override Modal -->
    <Dialog v-model:visible="overrideModalVisible" header="تخصيص صلاحية شاشة للمستخدم" modal class="w-full max-w-md">
      <div class="space-y-4 py-2">
        <div>
          <label class="block text-xs font-semibold mb-1 text-gray-700 dark:text-gray-300">الشاشة / المورد *</label>
          <Dropdown
            v-model="overrideForm.pageId"
            :options="availablePages"
            optionLabel="name"
            optionValue="id"
            placeholder="اختر الشاشة"
            class="w-full"
          />
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1 text-gray-700 dark:text-gray-300">مستوى الإجراء (Action Level) *</label>
          <Dropdown
            v-model="overrideForm.actionLevel"
            :options="actionLevelOptions"
            optionLabel="label"
            optionValue="value"
            class="w-full"
          />
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1 text-gray-700 dark:text-gray-300">تقييد بفرع محدد (اختياري)</label>
          <Dropdown
            v-model="overrideForm.branchId"
            :options="[{ id: null, name: 'كافة الفروع المتاحة للمستخدم' }, ...granterAllowedBranches]"
            optionLabel="name"
            optionValue="id"
            class="w-full"
          />
        </div>

        <div class="pt-2">
          <label class="flex items-center gap-2 cursor-pointer text-sm text-red-600">
            <Checkbox v-model="overrideForm.isDenied" :binary="true" />
            <span>حظر صريح للوصول (Explicit Deny)</span>
          </label>
        </div>
      </div>
      <template #footer>
        <Button label="إلغاء" class="p-button-text" @click="overrideModalVisible = false" />
        <Button label="حفظ الاستثناء" icon="pi pi-check" class="p-button-primary" @click="submitSetOverride" :loading="saving" />
      </template>
    </Dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { apiGet, apiPost, apiDelete } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { ShieldCheck as ShieldCheckIcon, Lock, Building, Eye, Slash } from "lucide-vue-next";
import Button from "primevue/button";
import Dropdown from "primevue/dropdown";
import Dialog from "primevue/dialog";
import Checkbox from "primevue/checkbox";
import Tag from "primevue/tag";

const { locale } = useI18n();
const toastStore = useToastStore();
const users = ref([]);
const selectedUserId = ref(null);
const selectedUser = ref(null);
const granterAllowedBranches = ref([]);
const availablePages = ref([]);
const saving = ref(false);
const showHelp = ref(false);

const helpSections = computed(() => {
  const isAr = locale.value !== 'en';
  return [
    {
      title: isAr ? 'تفويض الوصول للفروع' : 'Branch Access Delegation',
      icon: Building,
      color: 'rgba(59, 130, 246, 0.12)',
      iconColor: '#3b82f6',
      steps: [
        {
          title: isAr ? 'منح الفرع' : 'Grant Branch Access',
          desc: isAr ? 'تحديد الفروع المصرح للمستخدم بإجراء المبيعات وإدارة المخازن عليها.' : 'Assign the physical branch facilities the user is authorized to operate within.'
        },
        {
          title: isAr ? 'الفرع الافتراضي' : 'Default Branch',
          desc: isAr ? 'تحديد الفرع التلقائي الذي يفتح عليه الكاشير وجلسات العمل للمستخدم.' : 'Set the primary default branch loaded automatically during login.'
        }
      ]
    },
    {
      title: isAr ? 'استثناءات الشاشات ومستويات التحكم' : 'Granular Page Overrides & Security',
      icon: Lock,
      color: 'rgba(239, 68, 68, 0.12)',
      iconColor: '#ef4444',
      steps: [
        {
          title: isAr ? 'تخصيص الصلاحيات الدقيقة' : 'Page Action Overrides',
          desc: isAr ? 'منح صلاحية لشاشة معينة وتحديد مستوى الإجراء (عرض فقط Level 2، تعديل Level 3، تحكم كامل Level 4).' : 'Override permissions on a per-page level (View Only, Add/Edit, or Full Control).'
        },
        {
          title: isAr ? 'حماية احتواء الصلاحيات (Anti-Escalation)' : 'Anti-Privilege Escalation',
          desc: isAr ? 'حماية أمنية مشددة تمنع أي مفوّض من إعطاء صلاحيات تفوق الصلاحيات الممنوحة لحسابه الشخصي.' : 'Guaranteed safety guard ensuring no administrator can delegate permissions beyond their own personal scope.'
        }
      ]
    }
  ];
});

const helpTips = computed(() => {
  return locale.value !== 'en' ? [
    'استخدم خيار (حظر صريح للوصول Explicit Deny) لحجب شاشات معينة تماماً عن المستخدم.',
    'تنعكس استثناءات وتفويضات الفروع فوراً على جلسة المستخدم بمجرد حفظها.',
    'الفروع المتاحة لك للتفويض محكومة بصلاحياتك الشخصية المعتمدة في النظام.'
  ] : [
    'Enable "Explicit Deny" to strictly block access to sensitive screens regardless of base role.',
    'Branch delegations and screen overrides synchronize immediately with user sessions.',
    'The branches you are allowed to delegate are bounded by your own granted administrative footprint.'
  ];
});

const actionLevelOptions = [
  { label: "قراءة وعرض فقط (View Only - Level 2)", value: 2 },
  { label: "تعديل وإضافة (Edit & Add - Level 3)", value: 3 },
  { label: "تحكم كامل وحذف (Full Control - Level 4)", value: 4 }
];

const grantBranchModalVisible = ref(false);
const grantBranchForm = ref({ branchId: null, isDefault: false });

const overrideModalVisible = ref(false);
const overrideForm = ref({ pageId: null, branchId: null, actionLevel: 2, isDenied: false });

async function loadInitialData() {
  try {
    const [uRes, pRes] = await Promise.all([
      apiGet("/users"),
      apiGet("/rbac/pages").catch(() => ({ data: [] }))
    ]);
    users.value = uRes.data || [];
    availablePages.value = pRes.data || [];

    if (users.value.length > 0) {
      selectedUserId.value = users.value[0].id;
      await loadUserDetails();
    }
  } catch (err) {
    console.error("Failed to load initial users data", err);
    toastStore.addErrorToast("فشل تحميل قائمة المستخدمين");
  }
}

async function loadUserDetails() {
  if (!selectedUserId.value) return;
  try {
    const res = await apiGet(`/permissions/user/${selectedUserId.value}`);
    selectedUser.value = res.data;
    granterAllowedBranches.value = res.data.granterAllowedBranches || [];
  } catch (err) {
    console.error("Failed to load user permissions", err);
    toastStore.addErrorToast("فشل استرجاع صلاحيات المستخدم");
  }
}

function openGrantBranchModal() {
  grantBranchForm.value = {
    branchId: granterAllowedBranches.value.length > 0 ? granterAllowedBranches.value[0].id : null,
    isDefault: false
  };
  grantBranchModalVisible.value = true;
}

async function submitGrantBranch() {
  if (!grantBranchForm.value.branchId) {
    toastStore.addWarningToast("يرجى اختيار الفرع");
    return;
  }
  saving.value = true;
  try {
    await apiPost("/permissions/grant-branch", {
      targetUserId: selectedUserId.value,
      branchId: grantBranchForm.value.branchId,
      isDefault: grantBranchForm.value.isDefault
    });
    toastStore.addSuccessToast("تم منح صلاحية الفرع بنجاح");
    grantBranchModalVisible.value = false;
    await loadUserDetails();
  } catch (err) {
    toastStore.addErrorToast(err.response?.data?.message || "فشلت عملية منح صلاحية الفرع (تحقق من تصعيد الصلاحيات)");
  } finally {
    saving.value = false;
  }
}

async function setDefaultBranch(branchId) {
  try {
    await apiPost("/permissions/grant-branch", {
      targetUserId: selectedUserId.value,
      branchId,
      isDefault: true
    });
    toastStore.addSuccessToast("تم تعيين الفرع كافتراضي");
    await loadUserDetails();
  } catch (err) {
    toastStore.addErrorToast("فشل تعيين الفرع كافتراضي");
  }
}

async function revokeBranchAccess(branchId) {
  try {
    await apiPost("/permissions/revoke-branch", {
      targetUserId: selectedUserId.value,
      branchId
    });
    toastStore.addSuccessToast("تم إلغاء صلاحية الوصول للفرع");
    await loadUserDetails();
  } catch (err) {
    toastStore.addErrorToast("فشل إلغاء صلاحية الفرع");
  }
}

function openSetOverrideModal() {
  overrideForm.value = {
    pageId: availablePages.value.length > 0 ? availablePages.value[0].id : null,
    branchId: null,
    actionLevel: 2,
    isDenied: false
  };
  overrideModalVisible.value = true;
}

async function submitSetOverride() {
  if (!overrideForm.value.pageId) {
    toastStore.addWarningToast("يرجى اختيار الشاشة");
    return;
  }
  saving.value = true;
  try {
    await apiPost("/permissions/set-override", {
      targetUserId: selectedUserId.value,
      pageId: overrideForm.value.pageId,
      branchId: overrideForm.value.branchId,
      actionLevel: overrideForm.value.actionLevel,
      isDenied: overrideForm.value.isDenied
    });
    toastStore.addSuccessToast("تم حفظ استثناء الصلاحية بنجاح");
    overrideModalVisible.value = false;
    await loadUserDetails();
  } catch (err) {
    toastStore.addErrorToast(err.response?.data?.message || "فشل حفظ الاستثناء (منع تصعيد الامتيازات)");
  } finally {
    saving.value = false;
  }
}

async function removeOverride(pageId, branchId) {
  try {
    await apiDelete(`/permissions/override?targetUserId=${selectedUserId.value}&pageId=${pageId}${branchId ? `&branchId=${branchId}` : ''}`);
    toastStore.addSuccessToast("تم حذف الاستثناء بنجاح");
    await loadUserDetails();
  } catch (err) {
    toastStore.addErrorToast("فشل حذف الاستثناء");
  }
}

function getActionLevelLabel(level, isDenied) {
  if (isDenied) return "محظور (Denied)";
  if (level >= 4) return "تحكم كامل (Full Control)";
  if (level === 3) return "تعديل وإضافة (Edit)";
  return "عرض فقط (View)";
}

function getActionLevelSeverity(level) {
  if (level >= 4) return "danger";
  if (level === 3) return "warning";
  return "info";
}

onMounted(() => {
  loadInitialData();
});
</script>
