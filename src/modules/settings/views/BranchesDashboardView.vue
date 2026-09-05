<template>
  <div class="branches-dashboard-root p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
    <!-- ── 1. Executive Hero Header ── -->
    <div class="hero-header-card">
      <div class="hero-content">
        <div class="hero-icon-wrap">
          <Network class="w-7 h-7 text-indigo-500" />
        </div>
        <div>
          <div class="flex items-center gap-2.5 flex-wrap">
            <h1 class="hero-title">لوحة تحكم مدير الفروع وسلاسل الإمداد</h1>
            <span class="hero-badge">Multi-Branch Live Control</span>
            <span v-if="activeBranchName" class="active-context-badge">
              الفرع الحالي النشط: {{ activeBranchName }}
            </span>
          </div>
          <p class="hero-subtitle">
            متابعة لحظية شاملة لمبيعات الفروع، الورديات المفتوحة، أرصدة المستودعات، ومقارنة أداء منافذ البيع
          </p>
        </div>
      </div>

      <!-- Hero Actions & Period Filters -->
      <div class="hero-actions">
        <!-- Period Switcher -->
        <div class="period-toggle-group">
          <button
            v-for="p in periodOptions"
            :key="p.value"
            class="period-btn"
            :class="{ 'is-active': selectedPeriod === p.value }"
            @click="changePeriod(p.value)"
          >
            {{ p.label }}
          </button>
        </div>

        <button
          class="btn-icon-secondary"
          @click="showHelp = true"
          title="دليل لوحة الفروع"
        >
          <HelpCircle class="w-5 h-5" />
        </button>

        <button
          class="btn-icon-secondary"
          @click="fetchDashboardData"
          :disabled="loading"
          title="تحديث البيانات اللحظية"
        >
          <RefreshCw class="w-5 h-5" :class="{ 'animate-spin': loading }" />
        </button>

        <router-link
          to="/branches"
          class="btn-secondary-link"
        >
          <Settings2 class="w-4 h-4" />
          <span>هيكل الفروع والمستودعات</span>
        </router-link>
      </div>
    </div>

    <!-- ── 2. Top Network Metrics Row ── -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div class="kpi-metric-card card-indigo">
        <div class="kpi-icon-box indigo">
          <TrendingUp class="w-5 h-5" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">مبيعات الشبكة ({{ getPeriodLabel(selectedPeriod) }})</span>
          <span class="kpi-val font-mono">{{ formatCurrency(networkData.totalSales) }}</span>
          <span class="kpi-subtext font-mono">{{ networkData.totalOrders }} فاتورة صادرة</span>
        </div>
      </div>

      <div class="kpi-metric-card card-emerald">
        <div class="kpi-icon-box emerald">
          <Coins class="w-5 h-5" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">مبيعات اليوم اللحظية</span>
          <span class="kpi-val font-mono text-emerald-600 dark:text-emerald-400">
            {{ formatCurrency(networkData.todaySales) }}
          </span>
          <span class="kpi-subtext">تحديث مباشر للفواتير</span>
        </div>
      </div>

      <div class="kpi-metric-card card-amber">
        <div class="kpi-icon-box amber">
          <Users class="w-5 h-5" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">الورديات المفتوحة الآن</span>
          <div class="flex items-center gap-2">
            <span class="kpi-val font-mono">{{ networkData.activeShiftsCount }}</span>
            <span class="status-indicator-pulse"></span>
          </div>
          <span class="kpi-subtext font-mono">{{ networkData.activeBranches }} فروع قيد التشغيل</span>
        </div>
      </div>

      <div class="kpi-metric-card card-purple">
        <div class="kpi-icon-box purple">
          <PackageCheck class="w-5 h-5" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">قيمة المخزون بالشبكة</span>
          <span class="kpi-val font-mono text-purple-600 dark:text-purple-400">
            {{ formatCurrency(networkData.totalInventoryValue) }}
          </span>
          <span class="kpi-subtext font-mono">{{ networkData.totalBatchesCount }} تشغيلة متاحة</span>
        </div>
      </div>
    </div>

    <!-- ── 3. Loading State ── -->
    <div v-if="loading && branches.length === 0" class="empty-state-card">
      <RefreshCw class="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-3" />
      <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">جاري تجميع بيانات شبكة الفروع...</p>
    </div>

    <!-- ── 4. Live Branch Performance Cards Grid ── -->
    <div v-else class="space-y-6">
      <div class="section-heading-row">
        <div class="flex items-center gap-2">
          <BuildingIcon class="w-5 h-5 text-indigo-500" />
          <h2 class="text-lg font-bold text-slate-900 dark:text-white">متابعة الفروع التشغيلية اللحظية ({{ branches.length }})</h2>
        </div>
        <span class="text-xs text-slate-500">انقر على "تبديل إلى الفرع" للعمل بسياقه فوراً</span>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div
          v-for="branch in branches"
          :key="branch.id"
          class="branch-monitor-card"
          :class="{
            'is-active-context': isCurrentActiveBranch(branch.id),
            'is-default-hq': branch.isDefault
          }"
        >
          <!-- Current Active Context Indicator -->
          <div v-if="isCurrentActiveBranch(branch.id)" class="active-context-ribbon">
            <CheckCircle2 class="w-3 h-3" />
            <span>الفرع النشط الحالي</span>
          </div>
          <div v-else-if="branch.isDefault" class="default-hq-ribbon">
            <Star class="w-3 h-3 fill-current" />
            <span>الفرع الرئيسي (HQ)</span>
          </div>

          <div class="branch-monitor-body">
            <!-- Header: Name, Code, Live Status -->
            <div class="flex items-start justify-between gap-2 pt-2">
              <div>
                <h3 class="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  {{ branch.name }}
                  <span class="branch-code-chip font-mono">{{ branch.code }}</span>
                </h3>
                <p class="text-xs text-slate-500 mt-1 flex items-center gap-1.5" v-if="branch.address">
                  <MapPin class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span class="truncate max-w-[200px]">{{ branch.address }}</span>
                </p>
              </div>

              <!-- Live Shift Badge -->
              <span
                class="shift-status-badge"
                :class="branch.hasActiveShift ? 'open' : 'closed'"
              >
                <span class="pulse-dot" v-if="branch.hasActiveShift"></span>
                <span>{{ branch.hasActiveShift ? 'وردية مفتوحة' : 'مغلق حالياً' }}</span>
              </span>
            </div>

            <!-- Active Cashier Bar (if open) -->
            <div v-if="branch.hasActiveShift" class="cashier-live-bar">
              <User class="w-3.5 h-3.5 text-emerald-500" />
              <span class="text-xs text-slate-600 dark:text-slate-300">
                الكاشير: <strong class="font-bold text-slate-900 dark:text-white">{{ branch.activeShiftCashier }}</strong>
              </span>
            </div>

            <!-- Performance Metrics Box -->
            <div class="metrics-inner-box">
              <div class="flex items-center justify-between">
                <span class="text-xs text-slate-500">مبيعات {{ getPeriodLabel(selectedPeriod) }}:</span>
                <span class="font-mono font-bold text-sm text-slate-900 dark:text-white">
                  {{ formatCurrency(branch.totalSales) }}
                </span>
              </div>

              <!-- Sales Share Percentage Bar -->
              <div class="space-y-1">
                <div class="flex items-center justify-between text-[11px]">
                  <span class="text-slate-400">حصة الفرع من مبيعات الشبكة:</span>
                  <span class="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                    {{ branch.salesSharePercentage }}%
                  </span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    class="h-full rounded-full bg-indigo-500 transition-all duration-500"
                    :style="{ width: `${Math.min(branch.salesSharePercentage, 100)}%` }"
                  ></div>
                </div>
              </div>

              <div class="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800 text-xs">
                <div>
                  <span class="text-slate-400 block text-[10px]">عدد الفواتير:</span>
                  <span class="font-mono font-bold text-slate-800 dark:text-slate-200">{{ branch.ordersCount }} فاتورة</span>
                </div>
                <div>
                  <span class="text-slate-400 block text-[10px]">قيمة المخزون:</span>
                  <span class="font-mono font-bold text-slate-800 dark:text-slate-200 truncate block">
                    {{ formatCurrency(branch.inventoryValue) }}
                  </span>
                </div>
              </div>
            </div>

            <!-- Linked Warehouses Info -->
            <div class="flex items-center justify-between text-xs text-slate-500 px-1">
              <span class="flex items-center gap-1">
                <Box class="w-3.5 h-3.5 text-slate-400" />
                <span>المستودعات المربوطة: <strong class="font-bold text-slate-700 dark:text-slate-300 font-mono">{{ branch.linkedWarehousesCount }}</strong></span>
              </span>
              <span class="font-mono text-slate-400 text-[11px]">{{ branch.totalUnitsInStock }} وحدة متاحة</span>
            </div>
          </div>

          <!-- Bottom Action Footer -->
          <div class="branch-monitor-footer">
            <button
              v-if="!isCurrentActiveBranch(branch.id)"
              class="btn-switch-branch"
              @click="switchActiveBranch(branch)"
            >
              <ArrowRightLeft class="w-3.5 h-3.5" />
              <span>تبديل إلى هذا الفرع</span>
            </button>
            <span v-else class="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 class="w-4 h-4" />
              <span>أنت تعمل في هذا الفرع الآن</span>
            </span>

            <router-link
              to="/branch-pricing"
              class="btn-icon-subtle"
              title="تسعير أصناف الفرع"
            >
              <DollarSign class="w-4 h-4" />
            </router-link>
          </div>
        </div>
      </div>

      <!-- ── 5. Network Comparative Table & Recent Orders Grid ── -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        <!-- Sales Share Ranking (2 Cols) -->
        <div class="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <BarChart3 class="w-5 h-5 text-indigo-500" />
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">ترتيب مساهمة الفروع في مبيعات الشبكة</h3>
            </div>
            <span class="text-xs text-slate-400">الفترة: {{ getPeriodLabel(selectedPeriod) }}</span>
          </div>

          <div class="space-y-3">
            <div
              v-for="(b, idx) in sortedBranchesBySales"
              :key="b.id"
              class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-4"
            >
              <div class="flex items-center gap-3 min-w-0">
                <span
                  class="w-6 h-6 rounded-full font-mono text-xs font-bold flex items-center justify-center shrink-0"
                  :class="idx === 0 ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'"
                >
                  {{ idx + 1 }}
                </span>
                <div class="min-w-0">
                  <div class="font-bold text-xs text-slate-900 dark:text-white truncate">{{ b.name }}</div>
                  <div class="text-[11px] text-slate-400 font-mono">{{ b.ordersCount }} فاتورة</div>
                </div>
              </div>

              <div class="flex items-center gap-4 shrink-0">
                <div class="w-24 md:w-36 h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    class="h-full bg-gradient-to-r from-indigo-500 to-indigo-600 rounded-full"
                    :style="{ width: `${Math.min(b.salesSharePercentage, 100)}%` }"
                  ></div>
                </div>
                <div class="text-right min-w-[70px]">
                  <div class="font-mono font-bold text-xs text-slate-900 dark:text-white">{{ formatCurrency(b.totalSales) }}</div>
                  <div class="font-mono text-[10px] text-indigo-500">{{ b.salesSharePercentage }}%</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Recent Network Transactions (1 Col) -->
        <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <Clock class="w-5 h-5 text-emerald-500" />
              <h3 class="text-sm font-bold text-slate-900 dark:text-white">آخر فواتير الشبكة اللحظية</h3>
            </div>
            <span class="status-indicator-pulse"></span>
          </div>

          <div v-if="recentOrders.length > 0" class="space-y-2.5">
            <div
              v-for="order in recentOrders"
              :key="order.id"
              class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs"
            >
              <div class="min-w-0">
                <div class="font-bold text-slate-800 dark:text-slate-200 truncate">{{ order.branchName }}</div>
                <div class="text-[10px] font-mono text-slate-400">#{{ order.invoiceNumber }} • {{ formatTime(order.orderDate) }}</div>
              </div>
              <div class="text-right shrink-0">
                <div class="font-mono font-bold text-emerald-600 dark:text-emerald-400">{{ formatCurrency(order.finalAmount) }}</div>
                <div class="text-[10px] text-slate-400">{{ order.paymentMethod }}</div>
              </div>
            </div>
          </div>

          <div v-else class="text-center py-8 text-xs text-slate-400 italic">
            لا توجد فواتير مسجلة في هذه الفترة
          </div>
        </div>
      </div>
    </div>

    <!-- ── 6. Help Drawer ── -->
    <HelpDrawer
      v-model="showHelp"
      :page-title="locale === 'en' ? 'Branches Executive Dashboard Guide' : 'دليل لوحة تحكم مدير الفروع'"
      :page-subtitle="locale === 'en' ? 'Cross-branch monitoring, shift tracking, stock valuation, and context switching' : 'متابعة شاملة لشبكة الفروع، الورديات اللحظية، تقييم المخزون، والتبديل السريع لسياق الفرع'"
      :page-icon="Network"
      header-gradient="linear-gradient(135deg, #1e1b4b 0%, #4f46e5 100%)"
      :sections="helpSections"
      :tips="helpTips"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { apiGet } from "@/utilities/fetchApi";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useToastStore } from "@/stores/base/toastStore";
import HelpDrawer from "@/components/HelpDrawer.vue";
import {
  Network,
  Building2 as BuildingIcon,
  TrendingUp,
  Coins,
  Users,
  PackageCheck,
  HelpCircle,
  RefreshCw,
  Settings2,
  MapPin,
  CheckCircle2,
  Star,
  User,
  Box,
  ArrowRightLeft,
  DollarSign,
  BarChart3,
  Clock
} from "lucide-vue-next";

const { locale } = useI18n();
const posStore = usePosStore();
const toastStore = useToastStore();

const loading = ref(false);
const showHelp = ref(false);
const selectedPeriod = ref("today"); // 'today' | 'week' | 'month' | 'all'

const networkData = ref({
  totalBranches: 0,
  activeBranches: 0,
  totalWarehouses: 0,
  totalSales: 0,
  todaySales: 0,
  totalOrders: 0,
  activeShiftsCount: 0,
  totalInventoryValue: 0,
  totalBatchesCount: 0
});

const branches = ref([]);
const recentOrders = ref([]);

const periodOptions = [
  { label: "اليوم", value: "today" },
  { label: "هذا الأسبوع", value: "week" },
  { label: "هذا الشهر", value: "month" },
  { label: "الكل", value: "all" }
];

const activeBranchName = computed(() => {
  return posStore.activeBranchName || "الفرع الرئيسي الافتراضي";
});

const sortedBranchesBySales = computed(() => {
  return [...branches.value].sort((a, b) => b.totalSales - a.totalSales);
});

const isCurrentActiveBranch = (branchId) => {
  return posStore.activeBranchId === branchId;
};

const formatCurrency = (val) => {
  if (val == null || isNaN(val)) return "0.00 ج.م";
  return Number(val).toLocaleString(locale.value === 'ar' ? 'ar-EG' : 'en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }) + " ج.م";
};

const formatTime = (dateStr) => {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  return d.toLocaleTimeString(locale.value === 'ar' ? 'ar-EG' : 'en-US', {
    hour: "2-digit",
    minute: "2-digit"
  });
};

const getPeriodLabel = (p) => {
  switch (p) {
    case "today": return "اليوم";
    case "week": return "هذا الأسبوع";
    case "month": return "هذا الشهر";
    default: return "الفترة المحددة";
  }
};

async function fetchDashboardData() {
  loading.value = true;
  try {
    const res = await apiGet(`/branches/dashboard-overview?period=${selectedPeriod.value}`);
    if (res.data) {
      networkData.value = res.data.network || {};
      branches.value = Array.isArray(res.data.branches) ? res.data.branches : [];
      recentOrders.value = Array.isArray(res.data.recentOrders) ? res.data.recentOrders : [];
    }
  } catch (err) {
    console.error("Failed to load multi-branch dashboard", err);
    toastStore.addErrorToast(err.response?.data?.message || "تعذر تحميل لوحة تحكم الفروع");
  } finally {
    loading.value = false;
  }
}

function changePeriod(period) {
  selectedPeriod.value = period;
  fetchDashboardData();
}

function switchActiveBranch(branch) {
  posStore.activeBranchId = branch.id;
  posStore.activeBranchName = branch.name;
  localStorage.setItem("activeBranchId", branch.id.toString());
  localStorage.setItem("activeBranchName", branch.name);
  toastStore.addSuccessToast(`تم تبديل سياق العمل بنجاح إلى: (${branch.name})`);
}

const helpSections = computed(() => {
  const isAr = locale.value !== "en";
  return [
    {
      title: isAr ? "إدارة ومراقبة شبكة الفروع" : "Multi-Branch Management",
      icon: Network,
      color: "rgba(99, 102, 241, 0.12)",
      iconColor: "#6366f1",
      steps: [
        {
          title: isAr ? "مؤشرات المبيعات والورديات" : "Live Shifts & Sales",
          desc: isAr
            ? "تعرض البطاقات حالة الوردية اللحظية واسم الكاشير ومجموع المبيعات لكل فرع."
            : "Monitor real-time cashier shift states, active operators, and branch revenue."
        },
        {
          title: isAr ? "التبديل السريع لسياق الفرع" : "Context Switching",
          desc: isAr
            ? "الضغط على 'تبديل إلى هذا الفرع' يغير سياق النظام بالكامل لعرض فواتير ومخازن ذلك الفرع."
            : "Click 'Switch to Branch' to instantly set your operational POS context to that store."
        }
      ]
    },
    {
      title: isAr ? "مقارنة المساهمة والأداء" : "Network Performance",
      icon: BarChart3,
      color: "rgba(16, 185, 129, 0.12)",
      iconColor: "#10b981",
      steps: [
        {
          title: isAr ? "نسبة المساهمة" : "Sales Share",
          desc: isAr
            ? "شريط تقدم يوضح نسبة مساهمة كل فرع من إجمالي مبيعات شبكة المتجر."
            : "Visual progress bar showing each branch's share of total company revenue."
        }
      ]
    }
  ];
});

const helpTips = computed(() => {
  return locale.value !== "en"
    ? [
        "الفرع الذي تعمل به حالياً يظهر بشارة خضراء أعلى بطاقته.",
        "تغيير الفرع النشط يغير تلقائياً المخزن الافتراضي لنقاط البيع والفواتير.",
        "يمكنك ضبط أسعار مخصصة لكل فرع من خلال أيقونة الدولار بجانب بطاقة الفرع."
      ]
    : [
        "Your active operational branch is highlighted with a green badge.",
        "Switching branches updates the default warehouse allocation for POS checkout.",
        "Custom price tiers per branch can be adjusted via the pricing shortcut."
      ];
});

onMounted(() => {
  fetchDashboardData();
});
</script>

<style scoped>
/* ── Theme & Layout Variables ── */
.branches-dashboard-root {
  font-family: inherit;
  color: var(--color-text-main, #0f172a);
}

/* ── Hero Header ── */
.hero-header-card {
  background: var(--color-card-bg, #ffffff);
  border: 1px solid var(--color-border-subtle, rgba(226, 232, 240, 0.8));
  border-radius: 20px;
  padding: 1.5rem 1.75rem;
  box-shadow: 0 4px 20px -4px rgba(0, 0, 0, 0.05);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  flex-wrap: wrap;
}

:global(.dark) .hero-header-card {
  background: #1e293b;
  border-color: rgba(51, 65, 85, 0.8);
}

.hero-content {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.hero-icon-wrap {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(79, 70, 229, 0.1) 100%);
  border: 1px solid rgba(99, 102, 241, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hero-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  line-height: 1.3;
}

:global(.dark) .hero-title {
  color: #f8fafc;
}

.hero-badge {
  font-size: 0.7rem;
  font-weight: 700;
  font-family: monospace;
  background: rgba(99, 102, 241, 0.1);
  color: #6366f1;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  border: 1px solid rgba(99, 102, 241, 0.25);
}

.active-context-badge {
  font-size: 0.72rem;
  font-weight: 700;
  background: rgba(16, 185, 129, 0.1);
  color: #059669;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  border: 1px solid rgba(16, 185, 129, 0.25);
}

:global(.dark) .active-context-badge {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
}

.hero-subtitle {
  font-size: 0.78rem;
  color: #64748b;
  margin-top: 0.25rem;
}

:global(.dark) .hero-subtitle {
  color: #94a3b8;
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

/* ── Period Switcher ── */
.period-toggle-group {
  display: flex;
  background: #f1f5f9;
  padding: 0.25rem;
  border-radius: 12px;
  gap: 0.2rem;
}

:global(.dark) .period-toggle-group {
  background: #0f172a;
}

.period-btn {
  padding: 0.4rem 0.8rem;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #64748b;
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .period-btn {
  color: #94a3b8;
}

.period-btn.is-active {
  background: #ffffff;
  color: #4f46e5;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
}

:global(.dark) .period-btn.is-active {
  background: #1e293b;
  color: #818cf8;
}

.btn-icon-secondary {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
}

:global(.dark) .btn-icon-secondary {
  background: #0f172a;
  border-color: #334155;
  color: #94a3b8;
}

.btn-icon-secondary:hover {
  background: #e2e8f0;
  color: #0f172a;
}

:global(.dark) .btn-icon-secondary:hover {
  background: #1e293b;
  color: #ffffff;
}

.btn-secondary-link {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1.15rem;
  border-radius: 12px;
  font-size: 0.82rem;
  font-weight: 700;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #334155;
  text-decoration: none;
  transition: all 0.2s ease;
}

:global(.dark) .btn-secondary-link {
  background: #0f172a;
  border-color: #334155;
  color: #cbd5e1;
}

.btn-secondary-link:hover {
  background: #e2e8f0;
  color: #0f172a;
}

:global(.dark) .btn-secondary-link:hover {
  background: #1e293b;
  color: #ffffff;
}

/* ── KPI Metric Cards ── */
.kpi-metric-card {
  background: var(--color-card-bg, #ffffff);
  border: 1px solid var(--color-border-subtle, rgba(226, 232, 240, 0.8));
  border-radius: 18px;
  padding: 1.15rem 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
}

:global(.dark) .kpi-metric-card {
  background: #1e293b;
  border-color: rgba(51, 65, 85, 0.8);
}

.kpi-icon-box {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.kpi-icon-box.indigo { background: rgba(99, 102, 241, 0.12); color: #6366f1; }
.kpi-icon-box.emerald { background: rgba(16, 185, 129, 0.12); color: #10b981; }
.kpi-icon-box.amber { background: rgba(245, 158, 11, 0.12); color: #f59e0b; }
.kpi-icon-box.purple { background: rgba(168, 85, 247, 0.12); color: #a855f7; }

.kpi-info {
  display: flex;
  flex-direction: column;
}

.kpi-label {
  font-size: 0.72rem;
  color: #64748b;
  font-weight: 600;
}

:global(.dark) .kpi-label {
  color: #94a3b8;
}

.kpi-val {
  font-size: 1.25rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.2;
}

:global(.dark) .kpi-val {
  color: #f8fafc;
}

.kpi-subtext {
  font-size: 0.68rem;
  color: #94a3b8;
  margin-top: 0.15rem;
}

.status-indicator-pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.2);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
  70% { transform: scale(1); box-shadow: 0 0 0 6px rgba(16, 185, 129, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
}

/* ── Section Heading Row ── */
.section-heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
}

/* ── Branch Monitor Cards ── */
.branch-monitor-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  transition: all 0.25s ease;
}

:global(.dark) .branch-monitor-card {
  background: #1e293b;
  border-color: #334155;
}

.branch-monitor-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.07);
}

.branch-monitor-card.is-active-context {
  border-color: #10b981;
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.12);
}

.branch-monitor-card.is-default-hq {
  border-color: rgba(245, 158, 11, 0.4);
}

.active-context-ribbon {
  position: absolute;
  top: 0;
  left: 0;
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.25rem 0.75rem;
  border-radius: 0 0 12px 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
}

.default-hq-ribbon {
  position: absolute;
  top: 0;
  left: 0;
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.25rem 0.75rem;
  border-radius: 0 0 12px 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  box-shadow: 0 2px 8px rgba(245, 158, 11, 0.3);
}

.branch-monitor-body {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.branch-code-chip {
  font-size: 0.72rem;
  padding: 0.15rem 0.5rem;
  border-radius: 6px;
  background: #f1f5f9;
  color: #475569;
}

:global(.dark) .branch-code-chip {
  background: #334155;
  color: #cbd5e1;
}

.shift-status-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.72rem;
  font-weight: 700;
  shrink: 0;
}

.shift-status-badge.open {
  background: rgba(16, 185, 129, 0.1);
  color: #059669;
}

:global(.dark) .shift-status-badge.open {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
}

.shift-status-badge.closed {
  background: rgba(148, 163, 184, 0.15);
  color: #64748b;
}

:global(.dark) .shift-status-badge.closed {
  background: rgba(51, 65, 85, 0.5);
  color: #94a3b8;
}

.pulse-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #10b981;
  animation: pulse 1.5s infinite;
}

.cashier-live-bar {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.75rem;
  background: rgba(16, 185, 129, 0.06);
  border: 1px solid rgba(16, 185, 129, 0.15);
  border-radius: 10px;
}

:global(.dark) .cashier-live-bar {
  background: rgba(16, 185, 129, 0.1);
  border-color: rgba(16, 185, 129, 0.25);
}

.metrics-inner-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 0.9rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

:global(.dark) .metrics-inner-box {
  background: #0f172a;
  border-color: #334155;
}

.branch-monitor-footer {
  padding: 0.85rem 1.5rem;
  border-top: 1px solid #f1f5f9;
  background: #fafafa;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

:global(.dark) .branch-monitor-footer {
  border-color: #334155;
  background: #192231;
}

.btn-switch-branch {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.85rem;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #4f46e5;
  background: rgba(99, 102, 241, 0.1);
  border: 1px solid rgba(99, 102, 241, 0.2);
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .btn-switch-branch {
  background: rgba(99, 102, 241, 0.2);
  color: #a5b4fc;
}

.btn-switch-branch:hover {
  background: #4f46e5;
  color: #ffffff;
}

.btn-icon-subtle {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: transparent;
  border: 1px solid #e2e8f0;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  transition: all 0.15s ease;
}

:global(.dark) .btn-icon-subtle {
  border-color: #334155;
  color: #94a3b8;
}

.btn-icon-subtle:hover {
  background: #e2e8f0;
  color: #0f172a;
}

:global(.dark) .btn-icon-subtle:hover {
  background: #334155;
  color: #ffffff;
}

/* ── Empty State ── */
.empty-state-card {
  text-align: center;
  padding: 4rem 2rem;
  background: #ffffff;
  border: 2px dashed #cbd5e1;
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
}

:global(.dark) .empty-state-card {
  background: #1e293b;
  border-color: #475569;
}
</style>
