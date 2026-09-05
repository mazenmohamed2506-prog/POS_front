<template>
  <div class="p-6 space-y-6 max-w-7xl mx-auto">
    <!-- Header -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
      <div>
        <h1 class="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
          <i class="pi pi-tags text-primary-500 text-3xl"></i>
          إدارة تسعير الفروع المخصص (Branch Pricing)
        </h1>
        <p class="text-gray-500 dark:text-gray-400 mt-1 text-sm">
          تخصيص أسعار بيع المنتجات لكل فرع بشكل مستقل مع الرجوع التلقائي للسعر الأساسي عند عدم وجود تخصيص
        </p>
      </div>

      <!-- Branch Selector & Actions -->
      <div class="flex items-center gap-3">
        <button
          class="p-2.5 rounded-xl border border-gray-200 dark:border-gray-700 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer"
          @click="showHelp = true"
          title="دليل تسعير الفروع المخصص"
        >
          <i class="pi pi-question-circle text-lg"></i>
        </button>
        <label class="text-sm font-semibold text-gray-700 dark:text-gray-300">اختر الفرع:</label>
        <Dropdown
          v-model="selectedBranchId"
          :options="branches"
          optionLabel="name"
          optionValue="id"
          placeholder="اختر الفرع"
          class="w-64"
          @change="loadBranchPrices"
        />
      </div>
    </div>

    <!-- Help Drawer -->
    <HelpDrawer
      v-model="showHelp"
      :page-title="locale === 'en' ? 'Branch-Specific Pricing Guide' : 'دليل تسعير الفروع المخصص'"
      :page-subtitle="locale === 'en' ? 'Configure localized pricing per branch with automatic base-price fallback' : 'تخصيص أسعار المنتجات والوحدات لكل فرع مع التراجع التلقائي للسعر الأساسي'"
      :page-icon="TagIcon"
      header-gradient="linear-gradient(135deg, #101828 0%, #0284c7 100%)"
      :sections="helpSections"
      :tips="helpTips"
    />

    <!-- Pricing Table Card -->
    <div class="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-6 space-y-4">
      <div class="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div class="relative w-full sm:w-80">
          <i class="pi pi-search absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"></i>
          <InputText
            v-model="searchQuery"
            placeholder="بحث بالاسم أو الباركود أو SKU..."
            class="w-full pr-10"
          />
        </div>
        <Button
          label="إضافة تسعير مخصص لمنتج"
          icon="pi pi-plus"
          class="p-button-primary"
          :disabled="!selectedBranchId"
          @click="openAddPriceModal"
        />
      </div>

      <!-- DataTable -->
      <DataTable
        :value="filteredPrices"
        :loading="loading"
        stripedRows
        paginator
        :rows="10"
        responsiveLayout="scroll"
        class="p-datatable-sm"
      >
        <template #empty>
          <div class="text-center py-8 text-gray-400">
            <i class="pi pi-info-circle text-2xl mb-2"></i>
            <p>لا توجد أسعار مخصصة لهذا الفرع. يتم تطبيق الأسعار الأساسية لجميع المنتجات.</p>
          </div>
        </template>

        <Column field="productName" header="اسم المنتج">
          <template #body="{ data }">
            <div class="font-bold text-gray-900 dark:text-white">{{ data.productName }}</div>
            <div class="text-xs text-gray-400 font-mono">{{ data.productSku }}</div>
          </template>
        </Column>

        <Column field="unitName" header="الوحدة">
          <template #body="{ data }">
            <Tag :value="data.unitName || 'الأساسية'" severity="info" />
          </template>
        </Column>

        <Column field="baseSellingPrice" header="السعر الأساسي">
          <template #body="{ data }">
            <span class="text-gray-500 line-through">{{ data.baseSellingPrice }} ج.م</span>
          </template>
        </Column>

        <Column field="customSellingPrice" header="سعر الفرع المخصص">
          <template #body="{ data }">
            <span class="font-bold text-primary-600 dark:text-primary-400 text-base">
              {{ data.customSellingPrice }} ج.م
            </span>
          </template>
        </Column>

        <Column field="isActive" header="الحالة">
          <template #body="{ data }">
            <Tag :value="data.isActive ? 'مفعّل' : 'معطل'" :severity="data.isActive ? 'success' : 'secondary'" />
          </template>
        </Column>

        <Column header="الإجراءات" headerStyle="width: 120px">
          <template #body="{ data }">
            <div class="flex items-center gap-2">
              <Button
                icon="pi pi-pencil"
                class="p-button-text p-button-sm p-button-warning"
                title="تعديل السعر"
                @click="editPrice(data)"
              />
              <Button
                icon="pi pi-trash"
                class="p-button-text p-button-sm p-button-danger"
                title="حذف والعودة للسعر الأساسي"
                @click="deletePrice(data.id)"
              />
            </div>
          </template>
        </Column>
      </DataTable>
    </div>

    <!-- Modal to Set Custom Price -->
    <Dialog v-model:visible="priceModalVisible" header="تحديد سعر بيع مخصص للفرع" modal class="w-full max-w-md">
      <div class="space-y-4 py-2">
        <div v-if="!editingPriceId">
          <label class="block text-xs font-semibold mb-1 text-gray-700 dark:text-gray-300">المنتج والوحدة *</label>
          <Dropdown
            v-model="priceForm.productUnitId"
            :options="availableProductUnits"
            optionLabel="displayName"
            optionValue="id"
            filter
            placeholder="ابحث واختر المنتج..."
            class="w-full"
            @change="onProductUnitSelected"
          />
        </div>

        <div v-if="selectedUnitInfo" class="bg-gray-50 dark:bg-gray-900 p-3 rounded-xl text-xs space-y-1">
          <div class="flex justify-between">
            <span class="text-gray-500">السعر الأساسي الحالي:</span>
            <span class="font-bold">{{ selectedUnitInfo.sellingPrice }} ج.م</span>
          </div>
          <div class="flex justify-between">
            <span class="text-gray-500">سعر التكلفة:</span>
            <span class="text-gray-700 dark:text-gray-300">{{ selectedUnitInfo.costPrice }} ج.م</span>
          </div>
        </div>

        <div>
          <label class="block text-xs font-semibold mb-1 text-gray-700 dark:text-gray-300">سعر البيع المخصص لهذا الفرع (ج.م) *</label>
          <InputNumber
            v-model="priceForm.customSellingPrice"
            mode="currency"
            currency="EGP"
            locale="ar-EG"
            class="w-full"
            :min="0"
          />
        </div>

        <div class="pt-2">
          <label class="flex items-center gap-2 cursor-pointer text-sm">
            <Checkbox v-model="priceForm.isActive" :binary="true" />
            <span>تفعيل السعر المخصص</span>
          </label>
        </div>
      </div>

      <template #footer>
        <Button label="إلغاء" class="p-button-text" @click="priceModalVisible = false" />
        <Button label="حفظ السعر" icon="pi pi-check" class="p-button-primary" @click="savePrice" :loading="saving" />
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
import { Tag as TagIcon, DollarSign, Store, ArrowDownLeft } from "lucide-vue-next";
import Button from "primevue/button";
import InputText from "primevue/inputtext";
import InputNumber from "primevue/inputnumber";
import DataTable from "primevue/datatable";
import Column from "primevue/column";
import Dialog from "primevue/dialog";
import Dropdown from "primevue/dropdown";
import Checkbox from "primevue/checkbox";
import Tag from "primevue/tag";

const { locale } = useI18n();
const toastStore = useToastStore();
const branches = ref([]);
const selectedBranchId = ref(null);
const branchPrices = ref([]);
const allProducts = ref([]);
const loading = ref(false);
const saving = ref(false);
const searchQuery = ref("");
const showHelp = ref(false);

const helpSections = computed(() => {
  const isAr = locale.value !== 'en';
  return [
    {
      title: isAr ? 'مفهوم التسعير المخصص للفروع' : 'Branch Pricing Concept',
      icon: Store,
      color: 'rgba(2, 132, 199, 0.12)',
      iconColor: '#0284c7',
      steps: [
        {
          title: isAr ? 'تخصيص الأسعار حسب الفرع' : 'Branch-Specific Overrides',
          desc: isAr ? 'تحديد سعر بيع مختلف لمنتج أو وحدة معينة في فرع محدد لمراعاة تكاليف التشغيل أو المنافسة المحلية.' : 'Set distinct retail prices per branch/unit to reflect regional overheads or local market conditions.'
        },
        {
          title: isAr ? 'الرجوع التلقائي للسعر الأساسي' : 'Automatic Base Fallback',
          desc: isAr ? 'إذا لم يتم تخصيص سعر للمنتج في الفرع، يعتمد الكاشير السعر الأساسي الافتراضي للمنتج تلقائياً دون أي تعطل.' : 'Uncustomized products automatically fall back to their standard catalog base price.'
        }
      ]
    },
    {
      title: isAr ? 'إدارة الوحدات والتفعيل' : 'Unit-Level Overrides & Status',
      icon: TagIcon,
      color: 'rgba(16, 185, 129, 0.12)',
      iconColor: '#10b981',
      steps: [
        {
          title: isAr ? 'تسعير الوحدات الفرعية' : 'Sub-Unit Pricing',
          desc: isAr ? 'يمكنك تخصيص السعر للعلبة أو الشريط أو الكرتونة بشكل منفصل لكل فرع.' : 'Apply overrides specifically to base boxes, strips, or bulk carton pack units.'
        },
        {
          title: isAr ? 'التعطيل والحذف' : 'Deactivation & Revert',
          desc: isAr ? 'تعطيل السعر مؤقتاً أو حذفه يعيد فوراً تطبيق السعر الأساسي العام.' : 'Deactivating or deleting an override instantaneously restores the global base price.'
        }
      ]
    }
  ];
});

const helpTips = computed(() => {
  return locale.value !== 'en' ? [
    'لست بحاجة لتسعير كافة المنتجات؛ أضف فقط المنتجات التي يختلف سعرها في هذا الفرع.',
    'عند فتح الكاشير (POS)، يتم استرجاع الأسعار المخصصة لفرع الكاشير وتطبيقها تلقائياً.',
    'يمكنك تعديل السعر المخصص في أي وقت وتنعكس التغييرات فوراً على شاشات البيع.'
  ] : [
    'You only need to add overrides for items whose price deviates in this particular branch.',
    'POS terminals automatically detect the active terminal branch and apply tailored price lists.',
    'Modifying a branch override takes effect immediately across all cashier sessions.'
  ];
});

const priceModalVisible = ref(false);
const editingPriceId = ref(null);
const selectedUnitInfo = ref(null);
const priceForm = ref({
  branchId: null,
  productUnitId: null,
  customSellingPrice: 0,
  isActive: true
});

const availableProductUnits = computed(() => {
  const units = [];
  for (const p of allProducts.value) {
    if (p.productUnits && p.productUnits.length > 0) {
      for (const u of p.productUnits) {
        units.push({
          id: u.id,
          displayName: `${p.name} - ${u.unitName || 'أساسي'} (${u.sellingPrice} ج.م)`,
          sellingPrice: u.sellingPrice,
          costPrice: u.costPrice,
          productName: p.name
        });
      }
    }
  }
  return units;
});

const filteredPrices = computed(() => {
  if (!searchQuery.value) return branchPrices.value;
  const q = searchQuery.value.toLowerCase();
  return branchPrices.value.filter(p =>
    p.productName?.toLowerCase().includes(q) ||
    p.productSku?.toLowerCase().includes(q)
  );
});

async function loadInitialData() {
  try {
    const [bRes, pRes] = await Promise.all([
      apiGet("/branches"),
      apiGet("/products")
    ]);
    branches.value = bRes.data || [];
    allProducts.value = pRes.data || [];

    if (branches.value.length > 0) {
      const defaultB = branches.value.find(b => b.isDefault) || branches.value[0];
      selectedBranchId.value = defaultB.id;
      await loadBranchPrices();
    }
  } catch (err) {
    console.error("Failed to load initial pricing data", err);
    toastStore.addErrorToast("فشل تحميل بيانات الفروع والمنتجات");
  }
}

async function loadBranchPrices() {
  if (!selectedBranchId.value) return;
  loading.value = true;
  try {
    const res = await apiGet(`/branch-pricing?branchId=${selectedBranchId.value}`);
    branchPrices.value = res.data || [];
  } catch (err) {
    console.error("Failed to load branch prices", err);
    toastStore.addErrorToast("فشل تحميل أسعار الفرع");
  } finally {
    loading.value = false;
  }
}

function openAddPriceModal() {
  editingPriceId.value = null;
  selectedUnitInfo.value = null;
  priceForm.value = {
    branchId: selectedBranchId.value,
    productUnitId: null,
    customSellingPrice: 0,
    isActive: true
  };
  priceModalVisible.value = true;
}

function onProductUnitSelected() {
  selectedUnitInfo.value = availableProductUnits.value.find(u => u.id === priceForm.value.productUnitId);
  if (selectedUnitInfo.value) {
    priceForm.value.customSellingPrice = selectedUnitInfo.value.sellingPrice;
  }
}

function editPrice(priceItem) {
  editingPriceId.value = priceItem.id;
  selectedUnitInfo.value = {
    sellingPrice: priceItem.baseSellingPrice,
    costPrice: priceItem.baseCostPrice
  };
  priceForm.value = {
    branchId: priceItem.branchId,
    productUnitId: priceItem.productUnitId,
    customSellingPrice: priceItem.customSellingPrice,
    isActive: priceItem.isActive
  };
  priceModalVisible.value = true;
}

async function savePrice() {
  if (!priceForm.value.productUnitId || priceForm.value.customSellingPrice < 0) {
    toastStore.addWarningToast("يرجى إدخال بيانات السعر بشكل صحيح");
    return;
  }
  saving.value = true;
  try {
    await apiPost("/branch-pricing", priceForm.value);
    toastStore.addSuccessToast("تم حفظ السعر المخصص للفرع بنجاح");
    priceModalVisible.value = false;
    await loadBranchPrices();
  } catch (err) {
    toastStore.addErrorToast(err.response?.data?.message || "فشلت عملية حفظ السعر");
  } finally {
    saving.value = false;
  }
}

async function deletePrice(id) {
  try {
    await apiDelete(`/branch-pricing/${id}`);
    toastStore.addSuccessToast("تم حذف السعر المخصص والرجوع للسعر الأساسي");
    await loadBranchPrices();
  } catch (err) {
    toastStore.addErrorToast("فشل حذف السعر المخصص");
  }
}

onMounted(() => {
  loadInitialData();
});
</script>
