<script setup>
import { ref, onMounted, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useDashboardStore } from "@/modules/analytics/stores/dashboardStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { validateDateRange } from "@/utilities/functions";
import {
    LayoutDashboard, DollarSign, ShoppingCart, Package, TrendingUp,
    TrendingDown, AlertTriangle, RotateCcw, CreditCard, Banknote,
    Truck, Clock, RefreshCw, ArrowUpRight, ArrowDownRight, HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { locale, t } = useI18n();
const dashboardStore = useDashboardStore();
const posStore = usePosStore();

const isArabic = computed(() => locale.value === "ar");
const showHelp = ref(false);

const helpSections = computed(() => {
    const isAr = isArabic.value;
    return [
        {
            title: isAr ? 'مؤشرات الأداء والمبيعات (KPIs)' : 'Key Performance Indicators',
            icon: TrendingUp,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'صافي المبيعات والأرباح' : 'Net Sales & Gross Profit',
                    desc: isAr ? 'متابعة إجمالي المبيعات بعد استبعاد المرتجعات وحساب هامش الربح المحقق.' : 'Track total sales minus refunds and analyze realized profit margins.'
                },
                {
                    title: isAr ? 'متوسط قيمة السلة' : 'Average Basket Value',
                    desc: isAr ? 'مؤشر لقياس متوسط إنفاق العميل في كل عملية شراء.' : 'Calculates the average spend per checkout transaction.'
                }
            ]
        },
        {
            title: isAr ? 'طرق الدفع والتدفقات النقدية' : 'Payment Breakdown & Cash Flow',
            icon: CreditCard,
            color: 'rgba(99, 102, 241, 0.12)',
            iconColor: '#6366f1',
            steps: [
                {
                    title: isAr ? 'توزيع المدفوعات' : 'Payment Distribution',
                    desc: isAr ? 'مقارنة حجم المبيعات النقدية بالبطاقات الإلكترونية والآجل.' : 'Compare cash vs credit card vs on-account receivable sales.'
                },
                {
                    title: isAr ? 'المصروفات والتحصيلات' : 'Expenses & Collections',
                    desc: isAr ? 'متابعة المصروفات التشغيلية والمسحوبات والمبالغ المحصلة من العملاء.' : 'Monitor operational payouts, cash withdrawals, and customer debt collections.'
                }
            ]
        },
        {
            title: isAr ? 'حركة الأصناف وتنبيهات المخزون' : 'Top Items & Stock Alerts',
            icon: Package,
            color: 'rgba(245, 158, 11, 0.12)',
            iconColor: '#f59e0b',
            steps: [
                {
                    title: isAr ? 'الأصناف الأكثر مبيعاً' : 'Top Performing Products',
                    desc: isAr ? 'المنتجات الأعلى تحقيقاً للإيرادات لضمان توفير رصيد كافٍ منها.' : 'Fast-moving products driving the highest revenue and volume.'
                },
                {
                    title: isAr ? 'تنبيهات انخفاض وصلاحية المخزون' : 'Low Stock & Expiry Alerts',
                    desc: isAr ? 'إشعارات سريعة بالأصناف التي أوشكت على النفاد أو تقترب صلاحيتها من الانتهاء.' : 'Immediate alerts for depleted inventory and batches nearing expiration.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return isArabic.value ? [
        'يمكنك تغيير الفترة الزمنية من شريط التاريخ في الأعلى لتحديث كافة الرسوم البيانية والمؤشرات.',
        'اضغط على زر التحديث في أي وقت لمزامنة أحدث فواتير تم إتمامها من نقاط البيع.',
        'يمكنك الاطلاع على تفاصيل أكثر تخصصاً من خلال صفحة التقارير التحليلية.'
    ] : [
        'Adjust the date range picker at the top to recompute all charts and executive metrics.',
        'Click Refresh at any moment to fetch real-time transactions from all active POS terminals.',
        'For granular analysis, check out the dedicated Analytics & Reports module.'
    ];
});

const isRefreshing = ref(false);
const dateRange = ref({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
});

watch(() => [dateRange.value.startDate, dateRange.value.endDate], ([start, end], [oldStart, oldEnd]) => {
    if (start && end && !validateDateRange(start, end)) {
        if (start !== oldStart) {
            dateRange.value.startDate = oldStart || end;
        } else if (end !== oldEnd) {
            dateRange.value.endDate = oldEnd || start;
        }
    }
});

onMounted(async () => {
    await loadDashboard();
});

async function loadDashboard() {
    if (!validateDateRange(dateRange.value.startDate, dateRange.value.endDate)) {
        return;
    }
    isRefreshing.value = true;
    try {
        const start = new Date(dateRange.value.startDate).toISOString();
        const end = new Date(dateRange.value.endDate + "T23:59:59").toISOString();
        await dashboardStore.fetchAll(start, end);
    } finally {
        isRefreshing.value = false;
    }
}

const s = computed(() => dashboardStore.stats || {});

const formatCurrency = (val) =>
    new Intl.NumberFormat(isArabic.value ? "ar-EG" : "en-EG", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);

const formatNumber = (val) =>
    new Intl.NumberFormat(isArabic.value ? "ar-EG" : "en-US").format(val || 0);

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(isArabic.value ? "ar-EG" : "en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};
</script>

<template>
    <div class="dashboard-page">
        <!-- Header -->
        <div class="dashboard-header">
            <div class="header-start">
                <div class="header-icon-wrap">
                    <LayoutDashboard :size="26" />
                </div>
                <div class="header-text">
                    <h1 class="dashboard-title">{{ isArabic ? "لوحة التحكم" : "Dashboard" }}</h1>
                    <p class="dashboard-subtitle">
                        {{ isArabic ? "نظرة شاملة على أداء المتجر والمؤشرات المالية" : "Comprehensive overview of store performance and financial indicators" }}
                    </p>
                </div>
            </div>
            <div class="header-actions">
                <button
                    class="help-btn p-2 rounded-xl border border-surface-200 dark:border-surface-700 text-surface-500 hover:text-surface-800 dark:text-surface-400 dark:hover:text-surface-100 hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors cursor-pointer"
                    @click="showHelp = true"
                    :aria-label="$t('common.info')"
                    :title="$t('common.info')"
                >
                    <HelpCircle :size="18" />
                </button>
                <div class="date-range-group">
                    <InputText type="date" v-model="dateRange.startDate" class="date-input" size="small" />
                    <span class="date-sep">{{ isArabic ? "إلى" : "to" }}</span>
                    <InputText type="date" v-model="dateRange.endDate" class="date-input" size="small" />
                </div>
                <Button
                    :label="isRefreshing ? (isArabic ? 'جاري التحديث...' : 'Refreshing...') : (isArabic ? 'تحديث' : 'Refresh')"
                    @click="loadDashboard"
                    :loading="isRefreshing"
                    size="small"
                    severity="primary"
                >
                    <template #icon><RefreshCw :size="16" class="me-1.5" /></template>
                </Button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="isArabic ? 'دليل لوحة التحكم والمؤشرات' : 'Executive Dashboard Guide'"
            :page-subtitle="isArabic ? 'فهم المؤشرات المالية والتشغيلية، حركة المبيعات وتنبيهات المخزون' : 'Understand financial & operational KPIs, revenue flow, and stock alerts'"
            :page-icon="LayoutDashboard"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />

        <!-- Loading Skeleton -->
        <div v-if="dashboardStore.isLoading && !dashboardStore.stats" class="skeleton-grid">
            <Skeleton v-for="n in 8" :key="n" height="120px" borderRadius="16px" />
        </div>

        <!-- Main KPI Cards Grid -->
        <div v-else class="kpi-grid">
            <!-- Net Sales -->
            <div class="kpi-card kpi-primary">
                <div class="kpi-icon-pill green">
                    <DollarSign :size="20" />
                </div>
                <div class="kpi-content">
                    <span class="kpi-label">{{ isArabic ? "صافي المبيعات" : "Net Sales" }}</span>
                    <span class="kpi-value text-emerald">{{ formatCurrency(s.netSales) }}</span>
                    <span class="kpi-sub">{{ formatNumber(s.salesCount) }} {{ isArabic ? "عملية بيع" : "sales" }}</span>
                </div>
            </div>

            <!-- Gross Profit -->
            <div class="kpi-card">
                <div class="kpi-icon-pill blue">
                    <TrendingUp :size="20" />
                </div>
                <div class="kpi-content">
                    <span class="kpi-label">{{ isArabic ? "إجمالي الربح" : "Gross Profit" }}</span>
                    <span class="kpi-value text-blue">{{ formatCurrency(s.grossProfit) }}</span>
                    <span class="kpi-sub">
                        {{ isArabic ? "هامش الربح:" : "Margin:" }}
                        <strong class="kpi-margin">{{ (s.profitMarginPercentage || 0).toFixed(1) }}%</strong>
                    </span>
                </div>
            </div>

            <!-- Net Profit -->
            <div class="kpi-card">
                <div class="kpi-icon-pill" :class="(s.netProfit || 0) >= 0 ? 'green' : 'red'">
                    <component :is="(s.netProfit || 0) >= 0 ? ArrowUpRight : ArrowDownRight" :size="20" />
                </div>
                <div class="kpi-content">
                    <span class="kpi-label">{{ isArabic ? "صافي الربح" : "Net Profit" }}</span>
                    <span class="kpi-value" :class="(s.netProfit || 0) >= 0 ? 'text-emerald' : 'text-red'">
                        {{ formatCurrency(s.netProfit) }}
                    </span>
                    <span class="kpi-sub">{{ isArabic ? "بعد خصم المصاريف والتوالف" : "After expenses & damages" }}</span>
                </div>
            </div>

            <!-- Purchases -->
            <div class="kpi-card">
                <div class="kpi-icon-pill purple">
                    <Truck :size="20" />
                </div>
                <div class="kpi-content">
                    <span class="kpi-label">{{ isArabic ? "المشتريات" : "Purchases" }}</span>
                    <span class="kpi-value text-purple">{{ formatCurrency(s.purchasesTotal) }}</span>
                    <span class="kpi-sub">{{ formatNumber(s.purchasesCount) }} {{ isArabic ? "فاتورة شراء" : "invoices" }}</span>
                </div>
            </div>

            <!-- Returns -->
            <div class="kpi-card">
                <div class="kpi-icon-pill amber">
                    <RotateCcw :size="20" />
                </div>
                <div class="kpi-content">
                    <span class="kpi-label">{{ isArabic ? "المرتجعات" : "Returns" }}</span>
                    <span class="kpi-value text-amber">{{ formatCurrency(s.totalReturns) }}</span>
                    <span class="kpi-sub">{{ formatNumber(s.returnsCount) }} {{ isArabic ? "عملية مرتجع" : "returns" }}</span>
                </div>
            </div>

            <!-- Cash Sales -->
            <div class="kpi-card">
                <div class="kpi-icon-pill teal">
                    <Banknote :size="20" />
                </div>
                <div class="kpi-content">
                    <span class="kpi-label">{{ isArabic ? "مبيعات نقدية" : "Cash Sales" }}</span>
                    <span class="kpi-value text-teal">{{ formatCurrency(s.cashSalesTotal) }}</span>
                    <span class="kpi-sub">{{ formatNumber(s.cashSalesCount) }} {{ isArabic ? "عملية" : "txns" }}</span>
                </div>
            </div>

            <!-- Card Sales -->
            <div class="kpi-card">
                <div class="kpi-icon-pill indigo">
                    <CreditCard :size="20" />
                </div>
                <div class="kpi-content">
                    <span class="kpi-label">{{ isArabic ? "مبيعات بالبطاقة" : "Card Sales" }}</span>
                    <span class="kpi-value text-indigo">{{ formatCurrency(s.cardSalesTotal) }}</span>
                    <span class="kpi-sub">{{ formatNumber(s.cardSalesCount) }} {{ isArabic ? "عملية" : "txns" }}</span>
                </div>
            </div>

            <!-- Damages -->
            <div class="kpi-card">
                <div class="kpi-icon-pill red">
                    <AlertTriangle :size="20" />
                </div>
                <div class="kpi-content">
                    <span class="kpi-label">{{ isArabic ? "خسائر التوالف" : "Damages & Losses" }}</span>
                    <span class="kpi-value text-red">{{ formatCurrency(s.damagedLossTotal) }}</span>
                    <span class="kpi-sub">{{ isArabic ? "منتجات تالفة ومنتهية" : "Damaged/expired items" }}</span>
                </div>
            </div>
        </div>

        <!-- Second Row: Inventory Alerts + Financials -->
        <div v-if="dashboardStore.stats" class="dashboard-panels">
            <!-- Inventory Alerts Panel -->
            <div class="panel-card">
                <div class="panel-header">
                    <div class="panel-header-start">
                        <Package :size="18" class="panel-icon text-blue-500" />
                        <span class="panel-title">{{ isArabic ? "حالة المخزون" : "Inventory Status" }}</span>
                    </div>
                </div>
                <div class="inventory-alerts-grid">
                    <div class="alert-chip">
                        <span class="alert-chip-value">{{ formatNumber(s.totalProducts) }}</span>
                        <span class="alert-chip-label">{{ isArabic ? "إجمالي المنتجات" : "Total Products" }}</span>
                    </div>
                    <div class="alert-chip warn">
                        <span class="alert-chip-value">{{ formatNumber(s.outOfStockCount) }}</span>
                        <span class="alert-chip-label">{{ isArabic ? "نفذ المخزون" : "Out of Stock" }}</span>
                    </div>
                    <div class="alert-chip amber">
                        <span class="alert-chip-value">{{ formatNumber(s.expiringSoonProductsCount) }}</span>
                        <span class="alert-chip-label">{{ isArabic ? "تنتهي قريباً" : "Expiring Soon" }}</span>
                    </div>
                    <div class="alert-chip danger">
                        <span class="alert-chip-value">{{ formatNumber(s.expiredProductsCount) }}</span>
                        <span class="alert-chip-label">{{ isArabic ? "منتهية الصلاحية" : "Expired" }}</span>
                    </div>
                </div>

                <!-- Low Stock Items -->
                <div v-if="s.lowStockItems && s.lowStockItems.length > 0" class="low-stock-section">
                    <h4 class="low-stock-title">
                        <AlertTriangle :size="14" class="text-amber-500" />
                        {{ isArabic ? "أصناف منخفضة المخزون" : "Low Stock Items" }}
                    </h4>
                    <div class="low-stock-list">
                        <div v-for="item in s.lowStockItems.slice(0, 6)" :key="item.productId" class="low-stock-item">
                            <span class="low-stock-name">{{ item.productName }}</span>
                            <div class="low-stock-badges">
                                <span class="stock-badge shelf">{{ isArabic ? "رف: " : "Shelf: " }}{{ item.shelfStock }}</span>
                                <span class="stock-badge warehouse">{{ isArabic ? "مستودع: " : "Whse: " }}{{ item.warehouseStock }}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Financial Summary Panel -->
            <div class="panel-card">
                <div class="panel-header">
                    <div class="panel-header-start">
                        <DollarSign :size="18" class="panel-icon text-emerald-500" />
                        <span class="panel-title">{{ isArabic ? "الملخص المالي" : "Financial Summary" }}</span>
                    </div>
                </div>
                <div class="financial-rows">
                    <div class="fin-row">
                        <span class="fin-label">{{ isArabic ? "المصروفات" : "Expenses" }}</span>
                        <span class="fin-value text-red">{{ formatCurrency(s.expensesTotal) }}</span>
                    </div>
                    <div class="fin-row">
                        <span class="fin-label">{{ isArabic ? "مستحقات الموردين" : "Payable to Suppliers" }}</span>
                        <span class="fin-value text-amber">{{ formatCurrency(dashboardStore.outstandingBalance) }}</span>
                    </div>
                    <div class="fin-row">
                        <span class="fin-label">{{ isArabic ? "مدفوعات الموردين" : "Paid to Suppliers" }}</span>
                        <span class="fin-value text-emerald">{{ formatCurrency(dashboardStore.totalPaidSuppliers) }}</span>
                    </div>
                    <div class="fin-row">
                        <span class="fin-label">{{ isArabic ? "فواتير غير مدفوعة" : "Unpaid Purchases" }}</span>
                        <span class="fin-value text-red">{{ formatCurrency(dashboardStore.totalUnpaidPurchases) }}</span>
                    </div>
                    <div class="fin-row">
                        <span class="fin-label">{{ isArabic ? "فواتير مدفوعة جزئياً" : "Partially Paid Purchases" }}</span>
                        <span class="fin-value text-amber">{{ formatCurrency(dashboardStore.totalPartiallyPaidPurchases) }}</span>
                    </div>
                    <div class="fin-row">
                        <span class="fin-label">{{ isArabic ? "حسابات القبض المعلقة" : "Outstanding Receivables" }}</span>
                        <span class="fin-value text-blue">{{ formatCurrency(s.outstandingReceivables) }}</span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Third Row: Recent Orders + Top Products -->
        <div v-if="dashboardStore.stats" class="dashboard-panels">
            <!-- Recent Orders -->
            <div class="panel-card">
                <div class="panel-header">
                    <div class="panel-header-start">
                        <Clock :size="18" class="panel-icon text-indigo-500" />
                        <span class="panel-title">{{ isArabic ? "أحدث العمليات" : "Recent Transactions" }}</span>
                    </div>
                </div>
                <div v-if="s.recentOrders && s.recentOrders.length > 0" class="recent-orders-list">
                    <div v-for="order in s.recentOrders" :key="order.id" class="order-row">
                        <div class="order-info">
                            <span class="order-number">#{{ order.orderNumber || order.id }}</span>
                            <span class="order-type-badge" :class="order.type === 'return' ? 'return' : 'sale'">
                                {{ order.type === "return" ? (isArabic ? "مرتجع" : "Return") : (isArabic ? "بيع" : "Sale") }}
                            </span>
                        </div>
                        <div class="order-meta">
                            <span class="order-total">{{ formatCurrency(order.total) }}</span>
                            <span class="order-date">{{ formatDate(order.date) }}</span>
                        </div>
                    </div>
                </div>
                <div v-else class="empty-panel-msg">
                    <ShoppingCart :size="28" class="text-surface-300" />
                    <span>{{ isArabic ? "لا توجد عمليات مسجلة في هذه الفترة" : "No recorded transactions in this period" }}</span>
                </div>
            </div>

            <!-- Top Products -->
            <div class="panel-card">
                <div class="panel-header">
                    <div class="panel-header-start">
                        <TrendingUp :size="18" class="panel-icon text-emerald-500" />
                        <span class="panel-title">{{ isArabic ? "الأصناف الأكثر مبيعاً" : "Top Selling Products" }}</span>
                    </div>
                </div>
                <div v-if="s.topProducts && s.topProducts.length > 0" class="top-products-list">
                    <div v-for="(prod, idx) in s.topProducts" :key="idx" class="top-product-row">
                        <div class="top-product-rank">{{ idx + 1 }}</div>
                        <div class="top-product-info">
                            <span class="top-product-name">{{ prod.name }}</span>
                            <span class="top-product-qty">{{ formatNumber(prod.qty) }} {{ isArabic ? "وحدة مباعة" : "units sold" }}</span>
                        </div>
                        <span class="top-product-revenue">{{ formatCurrency(prod.revenue) }}</span>
                    </div>
                </div>
                <div v-else class="empty-panel-msg">
                    <Package :size="28" class="text-surface-300" />
                    <span>{{ isArabic ? "لا توجد بيانات مبيعات في هذه الفترة" : "No sales data in this period" }}</span>
                </div>
            </div>
        </div>

        <!-- Suppliers with Outstanding Balances -->
        <div v-if="dashboardStore.suppliersWithBalances.length > 0" class="panel-card full-width">
            <div class="panel-header">
                <div class="panel-header-start">
                    <Truck :size="18" class="panel-icon text-purple-500" />
                    <span class="panel-title">{{ isArabic ? "أرصدة الموردين المعلقة" : "Suppliers Outstanding Balances" }}</span>
                </div>
                <span class="panel-badge">{{ dashboardStore.suppliersWithBalances.length }} {{ isArabic ? "مورد" : "suppliers" }}</span>
            </div>
            <DataTable
                :value="dashboardStore.suppliersWithBalances"
                :paginator="dashboardStore.suppliersWithBalances.length > 10"
                :rows="10"
                stripedRows
                class="clean-suppliers-table"
            >
                <Column field="supplierName" :header="isArabic ? 'المورد' : 'Supplier'" sortable style="width: 55%">
                    <template #body="{ data }">
                        <span class="font-bold text-surface-800 dark:text-surface-100">{{ data.supplierName || data.name }}</span>
                    </template>
                </Column>
                <Column field="outstandingBalance" :header="isArabic ? 'الرصيد المعلق' : 'Outstanding Balance'" sortable style="width: 45%; text-align: end">
                    <template #body="{ data }">
                        <span class="font-bold text-red-500">
                            {{ formatCurrency(data.outstandingBalance || data.balance) }}
                        </span>
                    </template>
                </Column>
            </DataTable>
        </div>
    </div>
</template>

<style scoped>
/* ─── Page Layout ───────────────────────────────────────── */
.dashboard-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

@media (max-width: 768px) {
    .dashboard-page {
        padding: 0.75rem;
        gap: 1rem;
    }
}

/* ─── Header ────────────────────────────────────────────── */
.dashboard-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    flex-wrap: wrap;
    gap: 1rem;
}

.header-start {
    display: flex;
    align-items: center;
    gap: 0.875rem;
}

.header-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3rem;
    height: 3rem;
    border-radius: 0.875rem;
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    color: white;
    box-shadow: 0 4px 12px rgba(59, 130, 246, 0.25);
}

.header-text {
    display: flex;
    flex-direction: column;
}

.dashboard-title {
    font-size: 1.4rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
    line-height: 1.2;
}
.dark .dashboard-title { color: var(--p-surface-0); }

.dashboard-subtitle {
    font-size: 0.825rem;
    color: var(--p-surface-450);
    margin: 0.125rem 0 0;
    font-weight: 500;
}

.header-actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
}

.date-range-group {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.date-input {
    max-width: 155px;
}

.date-sep {
    font-size: 0.8rem;
    color: var(--p-surface-400);
}

/* ─── Skeleton Grid ─────────────────────────────────────── */
.skeleton-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 1rem;
}

/* ─── KPI Cards Grid ────────────────────────────────────── */
.kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
    gap: 1rem;
}

.kpi-card {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: 1rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-100);
    transition: all 0.25s ease;
    position: relative;
    overflow: hidden;
}
.dark .kpi-card {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
}

.kpi-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
}
.dark .kpi-card:hover {
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.3);
}

.kpi-icon-pill {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.875rem;
    flex-shrink: 0;
}
.kpi-icon-pill.green { background: #d1fae5; color: #059669; }
.kpi-icon-pill.blue { background: #dbeafe; color: #2563eb; }
.kpi-icon-pill.purple { background: #ede9fe; color: #7c3aed; }
.kpi-icon-pill.amber { background: #fef3c7; color: #d97706; }
.kpi-icon-pill.red { background: #fee2e2; color: #dc2626; }
.kpi-icon-pill.teal { background: #ccfbf1; color: #0d9488; }
.kpi-icon-pill.indigo { background: #e0e7ff; color: #4f46e5; }
.dark .kpi-icon-pill.green { background: rgba(5, 150, 105, 0.15); }
.dark .kpi-icon-pill.blue { background: rgba(37, 99, 235, 0.15); }
.dark .kpi-icon-pill.purple { background: rgba(124, 58, 237, 0.15); }
.dark .kpi-icon-pill.amber { background: rgba(217, 119, 6, 0.15); }
.dark .kpi-icon-pill.red { background: rgba(220, 38, 38, 0.15); }
.dark .kpi-icon-pill.teal { background: rgba(13, 148, 136, 0.15); }
.dark .kpi-icon-pill.indigo { background: rgba(79, 70, 229, 0.15); }

.kpi-content {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
}

.kpi-label {
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.025em;
}

.kpi-value {
    font-size: 1.35rem;
    font-weight: 800;
    line-height: 1.2;
}
.kpi-value.text-emerald { color: #059669; }
.kpi-value.text-blue { color: #2563eb; }
.kpi-value.text-purple { color: #7c3aed; }
.kpi-value.text-amber { color: #d97706; }
.kpi-value.text-red { color: #dc2626; }
.kpi-value.text-teal { color: #0d9488; }
.kpi-value.text-indigo { color: #4f46e5; }
.dark .kpi-value.text-emerald { color: #34d399; }
.dark .kpi-value.text-blue { color: #60a5fa; }
.dark .kpi-value.text-purple { color: #a78bfa; }
.dark .kpi-value.text-amber { color: #fbbf24; }
.dark .kpi-value.text-red { color: #f87171; }
.dark .kpi-value.text-teal { color: #2dd4bf; }
.dark .kpi-value.text-indigo { color: #818cf8; }

.kpi-sub {
    font-size: 0.725rem;
    color: var(--p-surface-400);
    font-weight: 500;
}

.kpi-margin {
    color: var(--p-primary-600);
}
.dark .kpi-margin {
    color: var(--p-primary-400);
}

/* ─── Panel Cards ───────────────────────────────────────── */
.dashboard-panels {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1rem;
}

@media (max-width: 900px) {
    .dashboard-panels {
        grid-template-columns: 1fr;
    }
}

.panel-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-100);
    border-radius: 1rem;
    overflow: hidden;
}
.dark .panel-card {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
}

.panel-card.full-width {
    grid-column: 1 / -1;
}

.panel-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-100);
}
.dark .panel-header {
    border-bottom-color: var(--p-surface-700);
}

.panel-header-start {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.panel-title {
    font-size: 0.925rem;
    font-weight: 700;
    color: var(--p-surface-800);
}
.dark .panel-title {
    color: var(--p-surface-100);
}

.panel-badge {
    font-size: 0.7rem;
    font-weight: 600;
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    background: var(--p-surface-100);
    color: var(--p-surface-500);
}
.dark .panel-badge {
    background: var(--p-surface-700);
    color: var(--p-surface-400);
}

/* ─── Inventory Alerts ──────────────────────────────────── */
.inventory-alerts-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
    gap: 0.75rem;
    padding: 1rem 1.25rem;
}

.alert-chip {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding: 0.875rem 0.5rem;
    border-radius: 0.75rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-100);
    text-align: center;
}
.dark .alert-chip {
    background: var(--p-surface-900);
    border-color: var(--p-surface-700);
}
.alert-chip.warn { border-color: #fbbf24; background: #fffbeb; }
.alert-chip.amber { border-color: #f59e0b; background: #fef3c7; }
.alert-chip.danger { border-color: #f87171; background: #fef2f2; }
.dark .alert-chip.warn { background: rgba(251, 191, 36, 0.08); }
.dark .alert-chip.amber { background: rgba(245, 158, 11, 0.08); }
.dark .alert-chip.danger { background: rgba(248, 113, 113, 0.08); }

.alert-chip-value {
    font-size: 1.4rem;
    font-weight: 800;
    color: var(--p-surface-900);
}
.dark .alert-chip-value { color: var(--p-surface-100); }
.alert-chip.warn .alert-chip-value { color: #b45309; }
.alert-chip.amber .alert-chip-value { color: #d97706; }
.alert-chip.danger .alert-chip-value { color: #dc2626; }
.dark .alert-chip.warn .alert-chip-value { color: #fbbf24; }
.dark .alert-chip.amber .alert-chip-value { color: #f59e0b; }
.dark .alert-chip.danger .alert-chip-value { color: #f87171; }

.alert-chip-label {
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--p-surface-500);
}

/* ─── Low Stock ─────────────────────────────────────────── */
.low-stock-section {
    padding: 0 1.25rem 1rem;
}

.low-stock-title {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--p-surface-700);
    margin: 0 0 0.625rem;
}
.dark .low-stock-title { color: var(--p-surface-300); }

.low-stock-list {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
}

.low-stock-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-100);
}
.dark .low-stock-item {
    background: var(--p-surface-900);
    border-color: var(--p-surface-700);
}

.low-stock-name {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--p-surface-800);
}
.dark .low-stock-name { color: var(--p-surface-200); }

.low-stock-badges {
    display: flex;
    gap: 0.375rem;
}

.stock-badge {
    font-size: 0.675rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
}
.stock-badge.shelf { background: #dbeafe; color: #1d4ed8; }
.stock-badge.warehouse { background: #e0e7ff; color: #4338ca; }
.dark .stock-badge.shelf { background: rgba(59, 130, 246, 0.15); color: #60a5fa; }
.dark .stock-badge.warehouse { background: rgba(99, 102, 241, 0.15); color: #818cf8; }

/* ─── Financial Rows ────────────────────────────────────── */
.financial-rows {
    display: flex;
    flex-direction: column;
    padding: 0.5rem 0;
}

.fin-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-50);
    transition: background 0.15s ease;
}
.dark .fin-row {
    border-bottom-color: var(--p-surface-800);
}
.fin-row:last-child { border-bottom: none; }
.fin-row:hover {
    background: var(--p-surface-50);
}
.dark .fin-row:hover {
    background: var(--p-surface-900);
}

.fin-label {
    font-size: 0.825rem;
    font-weight: 600;
    color: var(--p-surface-600);
}
.dark .fin-label { color: var(--p-surface-400); }

.fin-value {
    font-size: 0.9rem;
    font-weight: 700;
}
.fin-value.text-red { color: #dc2626; }
.fin-value.text-amber { color: #d97706; }
.fin-value.text-emerald { color: #059669; }
.fin-value.text-blue { color: #2563eb; }
.dark .fin-value.text-red { color: #f87171; }
.dark .fin-value.text-amber { color: #fbbf24; }
.dark .fin-value.text-emerald { color: #34d399; }
.dark .fin-value.text-blue { color: #60a5fa; }

/* ─── Recent Orders ─────────────────────────────────────── */
.recent-orders-list {
    display: flex;
    flex-direction: column;
}

.order-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-50);
    transition: background 0.15s ease;
}
.dark .order-row {
    border-bottom-color: var(--p-surface-800);
}
.order-row:last-child { border-bottom: none; }
.order-row:hover { background: var(--p-surface-50); }
.dark .order-row:hover { background: var(--p-surface-900); }

.order-info {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.order-number {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--p-surface-800);
    font-variant-numeric: tabular-nums;
}
.dark .order-number { color: var(--p-surface-200); }

.order-type-badge {
    font-size: 0.65rem;
    font-weight: 700;
    padding: 0.125rem 0.5rem;
    border-radius: 999px;
    text-transform: uppercase;
}
.order-type-badge.sale { background: #d1fae5; color: #059669; }
.order-type-badge.return { background: #fef3c7; color: #b45309; }
.dark .order-type-badge.sale { background: rgba(5, 150, 105, 0.15); }
.dark .order-type-badge.return { background: rgba(180, 83, 9, 0.15); }

.order-meta {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.1rem;
}

.order-total {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--p-surface-800);
}
.dark .order-total { color: var(--p-surface-200); }

.order-date {
    font-size: 0.7rem;
    color: var(--p-surface-400);
}

/* ─── Top Products ──────────────────────────────────────── */
.top-products-list {
    display: flex;
    flex-direction: column;
}

.top-product-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-50);
    transition: background 0.15s ease;
}
.dark .top-product-row {
    border-bottom-color: var(--p-surface-800);
}
.top-product-row:last-child { border-bottom: none; }
.top-product-row:hover { background: var(--p-surface-50); }
.dark .top-product-row:hover { background: var(--p-surface-900); }

.top-product-rank {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.5rem;
    background: var(--p-primary-50);
    color: var(--p-primary-600);
    font-size: 0.75rem;
    font-weight: 800;
    flex-shrink: 0;
}
.dark .top-product-rank {
    background: rgba(var(--p-primary-500-rgb, 59, 130, 246), 0.15);
    color: var(--p-primary-400);
}

.top-product-info {
    display: flex;
    flex-direction: column;
    gap: 0.05rem;
    flex: 1;
    min-width: 0;
}

.top-product-name {
    font-size: 0.825rem;
    font-weight: 700;
    color: var(--p-surface-800);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dark .top-product-name { color: var(--p-surface-200); }

.top-product-qty {
    font-size: 0.7rem;
    color: var(--p-surface-400);
}

.top-product-revenue {
    font-size: 0.85rem;
    font-weight: 700;
    color: #059669;
    white-space: nowrap;
}
.dark .top-product-revenue { color: #34d399; }

/* ─── Empty Panel ───────────────────────────────────────── */
.empty-panel-msg {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 2.5rem 1rem;
    color: var(--p-surface-400);
    font-size: 0.8rem;
}
</style>
