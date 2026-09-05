<template>
  <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
    <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] transition-all">
      
      <!-- Header -->
      <div class="px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-md">
            <Sparkles class="w-5 h-5 text-emerald-200" />
          </div>
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-lg font-bold text-white">محرك المثائل والبدائل الدوائية</h3>
              <span class="text-xs bg-emerald-500/30 text-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-400/20 font-mono">
                {{ targetDrug?.name || 'الدواء المختار' }}
              </span>
            </div>
            <p class="text-xs text-emerald-100/80 mt-0.5 flex items-center gap-2">
              <span v-if="targetDrugDetail?.activeIngredient">المادة الفعالة: <b class="text-white">{{ targetDrugDetail.activeIngredient }}</b></span>
              <span v-if="targetDrugDetail?.strength">• التركيز: <b class="text-white">{{ targetDrugDetail.strength }}</b></span>
              <span v-if="targetDrugDetail?.dosageForm">• الشكل: <b class="text-white">{{ targetDrugDetail.dosageForm }}</b></span>
            </p>
          </div>
        </div>
        <button @click="close" class="p-2 rounded-xl text-emerald-100 hover:text-white hover:bg-white/10 transition-colors">
          <X class="w-5 h-5" />
        </button>
      </div>

      <!-- Filters & Stats Bar -->
      <div class="p-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <!-- Search within substitutes -->
        <div class="relative flex-1 min-w-[240px]">
          <Search class="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="بحث في المثائل بالاسم أو الشركة المصنعة..."
            class="w-full pl-3 pr-9 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 dark:text-slate-100"
          />
        </div>

        <!-- Filter Tabs -->
        <div class="flex items-center gap-1.5 bg-slate-200/70 dark:bg-slate-800 p-1 rounded-lg text-xs">
          <button
            @click="activeFilter = 'all'"
            :class="activeFilter === 'all' ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'"
            class="px-3 py-1 rounded-md transition-all"
          >
            الكل ({{ filteredList.length }})
          </button>
          <button
            @click="activeFilter = 'exact'"
            :class="activeFilter === 'exact' ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'"
            class="px-3 py-1 rounded-md transition-all flex items-center gap-1"
          >
            <CheckCircle class="w-3 h-3 text-emerald-500" />
            مثائل متطابقة ({{ exactCount }})
          </button>
          <button
            @click="activeFilter = 'inStock'"
            :class="activeFilter === 'inStock' ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600 dark:text-emerald-400 font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'"
            class="px-3 py-1 rounded-md transition-all flex items-center gap-1"
          >
            <Layers class="w-3 h-3 text-teal-500" />
            المتوفر بالمخزن ({{ inStockCount }})
          </button>
        </div>
      </div>

      <!-- Content / List -->
      <div class="flex-1 overflow-y-auto p-4 space-y-3">
        <!-- Loading State -->
        <div v-if="loading" class="py-16 text-center text-slate-500">
          <div class="inline-block animate-spin w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full mb-3"></div>
          <p class="text-sm font-medium">جاري البحث ومطابقة المواد الفعالة والمثائل...</p>
        </div>

        <!-- Empty State -->
        <div v-else-if="filteredList.length === 0" class="py-16 text-center">
          <div class="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-3 text-slate-400">
            <Pill class="w-8 h-8" />
          </div>
          <h4 class="text-base font-semibold text-slate-700 dark:text-slate-300">لا توجد مثائل أو بدائل مسجلة مطابقة</h4>
          <p class="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            تأكد من تسجيل المادة الفعالة والتركيز في بيانات الأدوية للربط التلقائي.
          </p>
        </div>

        <!-- Substitutes Cards Grid -->
        <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div
            v-for="sub in filteredList"
            :key="sub.productId"
            class="p-4 rounded-xl border transition-all duration-200 flex flex-col justify-between"
            :class="[
              sub.totalStock > 0 
                ? 'bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 shadow-sm hover:border-emerald-500 hover:shadow-md' 
                : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 opacity-75'
            ]"
          >
            <div>
              <!-- Top tags -->
              <div class="flex items-center justify-between mb-2">
                <span
                  class="text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1"
                  :class="[
                    sub.isExactMatch 
                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : sub.matchType === 'DifferentStrength'
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                  ]"
                >
                  <CheckCircle v-if="sub.isExactMatch" class="w-3 h-3" />
                  {{ sub.isExactMatch ? 'مثيل متطابق (Same Strength)' : sub.matchType === 'DifferentStrength' ? 'تركيز مختلف' : 'بديل علاجي' }}
                </span>

                <!-- Stock Badge -->
                <span
                  class="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                  :class="sub.totalStock > 0 ? 'bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300' : 'bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'"
                >
                  {{ sub.totalStock > 0 ? `المتوفر: ${sub.totalStock} وحدة` : 'غير متوفر' }}
                </span>
              </div>

              <!-- Product Info -->
              <div class="flex items-start gap-3">
                <div class="w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-700/60 flex items-center justify-center shrink-0 border border-slate-200 dark:border-slate-600">
                  <Pill class="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div class="flex-1 min-w-0">
                  <h4 class="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">{{ sub.productName }}</h4>
                  <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <span v-if="sub.manufacturer" class="font-medium text-slate-700 dark:text-slate-300">{{ sub.manufacturer }}</span>
                    <span v-if="sub.strength"> • {{ sub.strength }}</span>
                    <span v-if="sub.dosageForm"> ({{ sub.dosageForm }})</span>
                  </p>
                  <p class="text-[11px] text-slate-400 mt-0.5 truncate">
                    المادة: {{ sub.activeIngredient }}
                  </p>
                </div>
              </div>

              <!-- Units & Pricing Chips -->
              <div v-if="sub.units && sub.units.length > 0" class="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-700/50">
                <div class="text-[11px] text-slate-500 mb-1.5 font-medium">الوحدات والأسعار المتاحة:</div>
                <div class="flex flex-wrap gap-1.5">
                  <button
                    v-for="u in sub.units"
                    :key="u.productUnitId"
                    @click="selectUnitForSub(sub, u)"
                    :class="selectedUnits[sub.productId]?.productUnitId === u.productUnitId ? 'bg-emerald-600 text-white font-bold shadow-sm' : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200'"
                    class="text-xs px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5"
                  >
                    <span>{{ u.unitName }}</span>
                    <span class="font-bold font-mono">{{ u.sellingPrice }} ج.م</span>
                  </button>
                </div>
              </div>
            </div>

            <!-- Action Button -->
            <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/50 flex items-center justify-between gap-2">
              <div class="text-xs">
                <span class="text-slate-400">السعر: </span>
                <span class="font-bold text-sm text-emerald-600 dark:text-emerald-400">
                  {{ getCurrentSelectedPrice(sub) }} ج.م
                </span>
              </div>
              <button
                @click="addSubstituteToCart(sub)"
                :disabled="sub.totalStock <= 0"
                class="px-4 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                :class="sub.totalStock > 0 ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer active:scale-95' : 'bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed'"
              >
                <Plus class="w-3.5 h-3.5" />
                إضافة للسلة
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="px-6 py-3 bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-500">
        <div>
          <span>💡 نصيحة: المثائل المتطابقة تحتوي على نفس التركيز والمادة الفعالة ويمكن صرفها كبديل مباشر بعد مراجعة الصيدلي.</span>
        </div>
        <button
          @click="close"
          class="px-4 py-1.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg font-medium hover:bg-slate-300 transition-colors"
        >
          إغلاق
        </button>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import { Sparkles, X, Search, CheckCircle, Layers, Pill, Plus } from "lucide-vue-next";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useToastStore } from "@/stores/base/toastStore";

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false
  },
  targetDrug: {
    type: Object,
    default: null
  }
});

const emit = defineEmits(["close", "added"]);

const pharmacyStore = usePharmacyStore();
const posStore = usePosStore();
const toastStore = useToastStore();

const loading = ref(false);
const substitutesList = ref([]);
const targetDrugDetail = ref(null);
const searchQuery = ref("");
const activeFilter = ref("all"); // 'all' | 'exact' | 'inStock'
const selectedUnits = ref({}); // { [productId]: selectedUnitObj }

watch(() => props.isOpen, async (open) => {
  if (open && props.targetDrug) {
    await loadSubstitutes();
  } else {
    substitutesList.value = [];
    targetDrugDetail.value = null;
    searchQuery.value = "";
    selectedUnits.value = {};
  }
});

async function loadSubstitutes() {
  if (!props.targetDrug?.id) return;
  loading.value = true;
  try {
    const [detail, subs] = await Promise.all([
      pharmacyStore.fetchDrugDetail(props.targetDrug.id),
      pharmacyStore.fetchSubstitutes(props.targetDrug.id)
    ]);
    targetDrugDetail.value = detail;
    substitutesList.value = subs || [];

    // Pre-select default base unit for each sub
    subs.forEach(s => {
      const defUnit = s.units?.find(u => u.isBaseUnit) || s.units?.[0];
      if (defUnit) {
        selectedUnits.value[s.productId] = defUnit;
      }
    });
  } catch (err) {
    console.error("Failed to load substitutes", err);
    toastStore.addErrorToast("فشل تحميل قائمة البدائل والمثائل");
  } finally {
    loading.value = false;
  }
}

function selectUnitForSub(sub, unit) {
  selectedUnits.value[sub.productId] = unit;
}

function getCurrentSelectedPrice(sub) {
  const selUnit = selectedUnits.value[sub.productId];
  return selUnit ? selUnit.sellingPrice : sub.basePrice;
}

const exactCount = computed(() => substitutesList.value.filter(s => s.isExactMatch).length);
const inStockCount = computed(() => substitutesList.value.filter(s => s.totalStock > 0).length);

const filteredList = computed(() => {
  let list = substitutesList.value;

  if (activeFilter.value === "exact") {
    list = list.filter(s => s.isExactMatch);
  } else if (activeFilter.value === "inStock") {
    list = list.filter(s => s.totalStock > 0);
  }

  if (searchQuery.value.trim()) {
    const q = searchQuery.value.trim().toLowerCase();
    list = list.filter(s =>
      s.productName.toLowerCase().includes(q) ||
      (s.manufacturer && s.manufacturer.toLowerCase().includes(q)) ||
      (s.activeIngredient && s.activeIngredient.toLowerCase().includes(q))
    );
  }

  return list;
});

function addSubstituteToCart(sub) {
  const chosenUnit = selectedUnits.value[sub.productId] || sub.units?.[0];
  const prodObj = {
    id: sub.productId,
    name: sub.productName,
    sku: sub.productSku,
    price: chosenUnit ? chosenUnit.sellingPrice : sub.basePrice,
    unit: chosenUnit ? chosenUnit.unitName : "علبة",
    selectedUnitId: chosenUnit?.productUnitId,
    units: sub.units,
    isActive: true
  };

  posStore.addToCart(prodObj);
  toastStore.addSuccessToast(`تمت إضافة المثيل "${sub.productName}" إلى سلة البيع بنجاح`);
  emit("added", prodObj);
  close();
}

function close() {
  emit("close");
}
</script>

<style scoped>
.animate-fade-in {
  animation: fadeIn 0.2s ease-out;
}
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: scale(0.98);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
</style>
