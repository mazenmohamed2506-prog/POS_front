<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useOrderStore } from "@/modules/pos/stores/orderStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useBusinessContext } from "@/composables/useBusinessContext";
import { validateDateRange } from "@/utilities/functions";
import QZService from "@/utilities/qzService";
import {
    ClipboardList, Search, Eye, HelpCircle, Receipt, Calendar,
    DollarSign, CheckCircle2, Clock, XCircle, RotateCcw,
    CreditCard, Banknote, ShoppingBag, Hash, Package, User as UserIcon, Filter,
    Printer, Copy, Check, Pill, Stethoscope, ShieldAlert, Sparkles, AlertCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const orderStore = useOrderStore();
const posStore = usePosStore();
const { isPharmacy, posLabels } = useBusinessContext();

const copiedInvoice = ref(false);
const isPrinting = ref(false);

const copyInvoiceNumber = (num) => {
    if (!num) return;
    navigator.clipboard.writeText(num);
    copiedInvoice.value = true;
    setTimeout(() => {
        copiedInvoice.value = false;
    }, 2000);
};

const printOrderReceipt = async (order) => {
    if (!order) return;
    isPrinting.value = true;
    try {
        const htmlContent = QZService.generateReceiptHTML(order, posStore.settings || {});
        QZService.printViaBrowser(htmlContent);
    } catch (err) {
        console.error("Failed to print invoice receipt:", err);
    } finally {
        isPrinting.value = false;
    }
};

const showHelp = ref(false);

const searchQuery = ref("");
const selectedOrder = ref(null);
const showDetailDialog = ref(false);

// ── Date Filter ──
const dateFrom = ref("");
const dateTo = ref("");
const statusFilter = ref("all");

watch([dateFrom, dateTo], ([from, to], [oldFrom, oldTo]) => {
    if (from && to && !validateDateRange(from, to)) {
        if (from !== oldFrom) {
            dateFrom.value = oldFrom || "";
        } else if (to !== oldTo) {
            dateTo.value = oldTo || "";
        }
    }
});

onMounted(() => {
    orderStore.fetchOrders();
});

// ── Computed Stats ──
const orderStats = computed(() => {
    const orders = orderStore.orders;
    const totalOrders = orders.length;
    const totalSales = orders.reduce((sum, o) => sum + (o.total || 0), 0);
    const completedOrders = orders.filter(o => {
        const s = (o.status || "").toLowerCase();
        return s === "completed" || s === "paid";
    }).length;
    const pendingOrders = orders.filter(o => (o.status || "").toLowerCase() === "pending").length;
    const cancelledOrders = orders.filter(o => (o.status || "").toLowerCase() === "cancelled").length;
    const refundedOrders = orders.filter(o => (o.status || "").toLowerCase() === "refunded").length;
    const avgOrderValue = totalOrders > 0 ? totalSales / totalOrders : 0;
    return { totalOrders, totalSales, completedOrders, pendingOrders, cancelledOrders, refundedOrders, avgOrderValue };
});

// Filtered orders based on search query, date range, and status
const filteredOrders = computed(() => {
    let result = orderStore.orders;

    // Status filter
    if (statusFilter.value !== "all") {
        result = result.filter(o => {
            const s = (o.status || "").toLowerCase();
            if (statusFilter.value === "completed") return s === "completed" || s === "paid";
            return s === statusFilter.value;
        });
    }

    // Date filter
    if (dateFrom.value) {
        const from = new Date(dateFrom.value);
        from.setHours(0, 0, 0, 0);
        result = result.filter(o => o.date && new Date(o.date) >= from);
    }
    if (dateTo.value) {
        const to = new Date(dateTo.value);
        to.setHours(23, 59, 59, 999);
        result = result.filter(o => o.date && new Date(o.date) <= to);
    }

    // Search filter
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
        result = result.filter((o) =>
            (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
            (o.cashier && o.cashier.toLowerCase().includes(q)) ||
            (o.paymentMethod && o.paymentMethod.toLowerCase().includes(q))
        );
    }

    return result;
});

const clearFilters = () => {
    searchQuery.value = "";
    dateFrom.value = "";
    dateTo.value = "";
    statusFilter.value = "all";
};

const hasActiveFilters = computed(() => {
    return searchQuery.value || dateFrom.value || dateTo.value || statusFilter.value !== "all";
});

// Open detail dialog
const viewOrderDetails = (order) => {
    selectedOrder.value = order;
    showDetailDialog.value = true;
};

const { t, locale } = useI18n();

// Format currency
const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

// Format date
const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

// Status display
const getStatusConfig = (status) => {
    const s = (status || "").toLowerCase();
    if (s === "completed" || s === "paid") return { label: t('common.completed'), class: "status-success", icon: CheckCircle2 };
    if (s === "pending") return { label: t('common.pending'), class: "status-warning", icon: Clock };
    if (s === "cancelled") return { label: t('common.cancelled'), class: "status-danger", icon: XCircle };
    if (s === "refunded") return { label: t('common.refunded') || "Refunded", class: "status-refunded", icon: RotateCcw };
    return { label: status || "—", class: "status-info", icon: ClipboardList };
};

// Payment method display
const getPaymentConfig = (method) => {
    if (!method) return { label: "—", class: "payment-default", icon: DollarSign };
    const m = method.toLowerCase();
    if (m === "cash") return { label: t('pos.cash'), class: "payment-cash", icon: Banknote };
    if (m === "card") return { label: t('pos.card'), class: "payment-card", icon: CreditCard };
    return { label: method, class: "payment-default", icon: DollarSign };
};

// ── Orders Help Guide Content ──
const ordersHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'استعراض وأرشفة الفواتير' : 'Invoices Archive & Filtering',
            icon: ClipboardList,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'البحث والتصفية المتقدمة' : 'Advanced Search & Filtering',
                    desc: isAr ? 'ابحث برقم الفاتورة، اسم الكاشير، أو قم بالتصفية حسب حالة السداد والتاريخ وطريقة الدفع.' : 'Search by invoice #, cashier name, or filter by payment status, date, and method.'
                },
                {
                    title: isAr ? 'معاينة تفاصيل الفاتورة والأصناف' : 'Invoice Details & Items Inspection',
                    desc: isAr ? 'اضغط على زر (عرض التفاصيل) لمشاهدة تفاصيل الأصناف، الكميات، الخصومات، والروشتة الطبية المرتبطة.' : 'Click (View Details) to view sold items, quantities, discounts, and linked Rx.'
                }
            ]
        },
        {
            title: isAr ? 'الطباعة والمرتجعات' : 'Reprint & Returns Flow',
            icon: Printer,
            color: 'rgba(14, 165, 233, 0.12)',
            iconColor: '#0ea5e9',
            steps: [
                {
                    title: isAr ? 'إعادة طباعة الإيصال الحراري' : 'Thermal Receipt Reprint',
                    desc: isAr ? 'يمكنك إعادة طباعة أي فاتورة سابقة بضغطة زر مباشرة عبر الطابعة الحرارية.' : 'Instantly reprint any previous invoice directly via the thermal printer.'
                },
                {
                    title: isAr ? 'التحويل المباشر لمرتجع' : 'Direct Return Initiation',
                    desc: isAr ? 'يتيح النظام الانتقال المباشر لاسترجاع بنود الفاتورة وإعادتها للرف أو المستودع.' : 'Easily initiate partial or full returns to restock items onto shelves or warehouse.'
                }
            ]
        }
    ];
});

const ordersHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك تصدير قائمة الفواتير المفلترة إلى ملف Excel للمراجعة المحاسبية الدورية.',
        'تظهر الفواتير التي تحتوي على أدوية مقيدة ومراقبة بعلامة مميزة لتسهيل التدقيق الصيدلاني.',
        'انقر على أي سطر لفتح بطاقة الفاتورة المصغرة والاطلاع السريع على بيانات الدفع.'
    ] : [
        'You can export filtered invoices to Excel for accounting and auditing purposes.',
        'Invoices containing controlled drugs are flagged with prescription badges for easy auditing.',
        'Click on any invoice row to quickly preview the payment breakdown and cashier details.'
    ];
});
</script>

<template>
    <div class="orders-page">
        <!-- Header -->
        <div class="orders-header">
            <div class="header-start">
                <div class="header-icon-box">
                    <ClipboardList :size="24" />
                </div>
                <div>
                    <h1 class="orders-title">{{ $t('orders.title') }}</h1>
                    <p class="orders-subtitle">{{ $t('orders.subtitle') }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button class="help-icon-btn cursor-pointer" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'سجل الطلبيات والفواتير' : 'Sales Orders & Invoices Archive'"
            :page-subtitle="locale === 'ar' ? 'أرشيف فواتير البيع، تفاصيل الأدوية وإعادة الطباعة' : 'Sales invoices history, item details, and thermal reprinting'"
            :page-icon="ClipboardList"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="ordersHelpSections"
            :tips="ordersHelpTips"
        />

        <!-- Stats Cards -->
        <div class="orders-stats-grid">
            <div class="stat-card">
                <div class="stat-icon-circle blue">
                    <ClipboardList :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ orderStats.totalOrders }}</span>
                    <span class="stat-label">{{ $t('orders.title') }}</span>
                </div>
                <div class="stat-accent blue"></div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-circle green">
                    <DollarSign :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value font-mono">{{ formatCurrency(orderStats.totalSales) }}</span>
                    <span class="stat-label">{{ $t('common.netTotal') }}</span>
                </div>
                <div class="stat-accent green"></div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-circle emerald">
                    <CheckCircle2 :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ orderStats.completedOrders }}</span>
                    <span class="stat-label">{{ $t('common.paid') }}</span>
                </div>
                <div class="stat-accent emerald"></div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-circle orange">
                    <Clock :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ orderStats.pendingOrders }}</span>
                    <span class="stat-label">{{ $t('common.pending') }}</span>
                </div>
                <div class="stat-accent orange"></div>
            </div>
        </div>

        <!-- Table Container Card -->
        <div class="orders-card">
            <!-- Filter Bar -->
            <div class="orders-filter-bar">
                <div class="filter-row">
                    <div class="search-input-wrap">
                        <Search :size="16" class="search-icon" />
                        <InputText
                            v-model="searchQuery"
                            :placeholder="$t('orders.searchPlaceholder')"
                            class="ps-10 pe-4 w-full search-input"
                            autocomplete="off"
                            size="small"
                        />
                    </div>
                    <div class="filter-controls">
                        <div class="date-filter-group">
                            <Calendar :size="14" class="filter-icon" />
                            <input type="date" v-model="dateFrom" class="date-input" :placeholder="$t('common.from')" />
                            <span class="date-sep">—</span>
                            <input type="date" v-model="dateTo" class="date-input" :placeholder="$t('common.to')" />
                        </div>
                        <div class="w-36">
                            <Select
                                v-model="statusFilter"
                                :options="[
                                    { label: locale === 'ar' ? 'كل الحالات' : 'All Statuses', value: 'all' },
                                    { label: $t('common.completed'), value: 'completed' },
                                    { label: $t('common.pending'), value: 'pending' },
                                    { label: $t('common.cancelled'), value: 'cancelled' },
                                    { label: locale === 'ar' ? 'مسترد' : 'Refunded', value: 'refunded' }
                                ]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                size="small"
                                :placeholder="$t('common.status')"
                            />
                        </div>
                        <button v-if="hasActiveFilters" class="clear-filter-btn cursor-pointer" @click="clearFilters" :title="$t('common.clear')">
                            <XCircle :size="14" />
                            <span>{{ $t('common.clear') }}</span>
                        </button>
                    </div>
                </div>
                <div class="filter-results-info" v-if="hasActiveFilters">
                    <Filter :size="13" />
                    <span>{{ filteredOrders.length }} / {{ orderStore.orders.length }}</span>
                </div>
            </div>

            <!-- Orders Table -->
            <DataTable
                :value="filteredOrders"
                :loading="orderStore.loading"
                paginator
                :rows="10"
                :rowsPerPageOptions="[10, 15, 25, 50]"
                :emptyMessage="$t('common.noResults')"
                stripedRows
                removableSort
                class="orders-table"
            >
                <Column field="orderNumber" :header="$t('orders.orderNumber')" sortable style="width: 20%">
                    <template #body="{ data }">
                        <div class="inv-number-cell">
                            <div class="inv-number-icon">
                                <Receipt :size="14" />
                            </div>
                            <span class="inv-number-text font-mono">{{ data.orderNumber }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="date" :header="$t('orders.orderDate')" sortable style="width: 24%">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="text-xs font-semibold text-surface-800 dark:text-surface-200 font-mono">{{ formatDate(data.date) }}</span>
                            <span class="text-[11px] text-surface-500 flex items-center gap-1 mt-0.5">
                                <UserIcon :size="11" />
                                {{ data.cashier }}
                            </span>
                        </div>
                    </template>
                </Column>
                <Column field="total" :header="$t('common.total')" sortable style="width: 18%">
                    <template #body="{ data }">
                        <span class="total-cell font-mono font-bold">{{ formatCurrency(data.total) }}</span>
                    </template>
                </Column>
                <Column field="paymentMethod" :header="$t('orders.paymentMethod')" sortable style="width: 18%">
                    <template #body="{ data }">
                        <span class="payment-chip" :class="getPaymentConfig(data.paymentMethod).class">
                            <component :is="getPaymentConfig(data.paymentMethod).icon" :size="12" />
                            {{ getPaymentConfig(data.paymentMethod).label }}
                        </span>
                    </template>
                </Column>
                <Column field="status" :header="$t('common.status')" sortable style="width: 12%">
                    <template #body="{ data }">
                        <span class="status-chip" :class="getStatusConfig(data.status).class">
                            <component :is="getStatusConfig(data.status).icon" :size="12" />
                            {{ getStatusConfig(data.status).label }}
                        </span>
                    </template>
                </Column>
                <Column :header="$t('common.details')" style="width: 8%; text-align: center">
                    <template #body="{ data }">
                        <button class="act-btn act-view cursor-pointer" @click="viewOrderDetails(data)" :title="$t('common.details')">
                            <Eye :size="15" />
                        </button>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══ Order Detail Dialog (Ultra-Modern & Pharmacy Enhanced) ═══ -->
        <Dialog
            v-model:visible="showDetailDialog"
            :header="isPharmacy ? (locale === 'ar' ? 'تفاصيل فاتورة صرف الأدوية' : 'Prescription & Sale Details') : (locale === 'ar' ? 'تفاصيل فاتورة البيع' : 'Sale Invoice Details')"
            :style="{ width: '740px', maxWidth: '95vw' }"
            modal
            dismissableMask
            class="premium-detail-dialog"
        >
            <div class="dialog-body" v-if="selectedOrder">
                <!-- Invoice Header Card -->
                <div class="detail-header-card">
                    <div class="detail-header-top">
                        <div class="detail-invoice-icon" :class="{ 'pharmacy-theme': isPharmacy }">
                            <component :is="isPharmacy ? Pill : Receipt" :size="24" />
                        </div>
                        <div class="detail-invoice-info">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="detail-invoice-no font-mono font-bold">{{ selectedOrder.orderNumber }}</span>
                                <button
                                    type="button"
                                    class="copy-inv-btn cursor-pointer"
                                    @click="copyInvoiceNumber(selectedOrder.orderNumber)"
                                    :title="copiedInvoice ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : (locale === 'ar' ? 'نسخ رقم الفاتورة' : 'Copy Invoice #')"
                                >
                                    <Check v-if="copiedInvoice" :size="13" class="text-emerald-500" />
                                    <Copy v-else :size="13" />
                                    <span>{{ copiedInvoice ? (locale === 'ar' ? 'تم النسخ!' : 'Copied!') : (locale === 'ar' ? 'نسخ' : 'Copy') }}</span>
                                </button>
                                <span v-if="isPharmacy" class="pharmacy-badge-tag">
                                    <Sparkles :size="12" />
                                    <span>{{ locale === 'ar' ? 'صيدلية' : 'Pharmacy' }}</span>
                                </span>
                            </div>
                            <div class="detail-invoice-meta">
                                <span class="meta-pill">
                                    <UserIcon :size="13" />
                                    <span>{{ locale === 'ar' ? 'الكاشير:' : 'Cashier:' }} {{ selectedOrder.cashier || (locale === 'ar' ? 'عام' : 'General') }}</span>
                                </span>
                                <span class="meta-pill" v-if="selectedOrder.customerName || selectedOrder.patientName">
                                    <UserCheck :size="13" />
                                    <span>{{ isPharmacy ? (locale === 'ar' ? 'المريض/العميل:' : 'Patient/Customer:') : (locale === 'ar' ? 'العميل:' : 'Customer:') }} {{ selectedOrder.patientName || selectedOrder.customerName }}</span>
                                </span>
                            </div>
                        </div>
                        <span class="status-chip" :class="getStatusConfig(selectedOrder.status).class" style="margin-inline-start: auto;">
                            <component :is="getStatusConfig(selectedOrder.status).icon" :size="13" />
                            {{ getStatusConfig(selectedOrder.status).label }}
                        </span>
                    </div>

                    <div class="detail-meta-strip">
                        <div class="detail-meta-item">
                            <Calendar :size="14" class="text-surface-400" />
                            <span class="font-mono">{{ formatDate(selectedOrder.date) }}</span>
                        </div>
                        <div class="detail-meta-item">
                            <Package :size="14" class="text-surface-400" />
                            <span class="font-mono">{{ selectedOrder.items?.length || 0 }} {{ isPharmacy ? (locale === 'ar' ? 'أصناف دوائية' : 'pharma items') : (locale === 'ar' ? 'أصناف' : 'items') }}</span>
                        </div>
                        <div class="detail-meta-item">
                            <component :is="getPaymentConfig(selectedOrder.paymentMethod).icon" :size="14" class="text-primary-500" />
                            <span class="font-bold">{{ getPaymentConfig(selectedOrder.paymentMethod).label }}</span>
                        </div>
                    </div>
                </div>

                <!-- Pharmacy / Prescription Metadata Card (when available) -->
                <div
                    v-if="isPharmacy && (selectedOrder.prescriptionNumber || selectedOrder.doctorName || selectedOrder.patientName || selectedOrder.overrideReason)"
                    class="pharmacy-rx-card"
                >
                    <div class="rx-header">
                        <div class="flex items-center gap-2">
                            <Stethoscope :size="16" class="text-emerald-600 dark:text-emerald-400" />
                            <span class="font-bold text-xs text-surface-800 dark:text-surface-100">{{ locale === 'ar' ? 'بيانات الوصفة الطبية (الروشتة):' : 'Prescription Details (Rx):' }}</span>
                        </div>
                        <span v-if="selectedOrder.prescriptionNumber" class="rx-num-badge font-mono">
                            {{ locale === 'ar' ? 'روشتة رقم:' : 'Rx #:' }} {{ selectedOrder.prescriptionNumber }}
                        </span>
                    </div>
                    <div class="rx-grid">
                        <div class="rx-item" v-if="selectedOrder.doctorName">
                            <span class="rx-label">{{ locale === 'ar' ? 'الطبيب المعالج:' : 'Doctor:' }}</span>
                            <span class="rx-val">{{ locale === 'ar' ? 'د.' : 'Dr.' }} {{ selectedOrder.doctorName }}</span>
                        </div>
                        <div class="rx-item" v-if="selectedOrder.patientName">
                            <span class="rx-label">{{ locale === 'ar' ? 'اسم المريض:' : 'Patient:' }}</span>
                            <span class="rx-val">{{ selectedOrder.patientName }}</span>
                        </div>
                        <div class="rx-item col-span-full" v-if="selectedOrder.overrideReason">
                            <span class="rx-label text-amber-600 dark:text-amber-400 flex items-center gap-1">
                                <ShieldAlert :size="13" /> {{ locale === 'ar' ? 'سبب التخطي المصرح:' : 'Authorized Override Reason:' }}
                            </span>
                            <span class="rx-val text-amber-700 dark:text-amber-300">{{ selectedOrder.overrideReason }}</span>
                        </div>
                    </div>
                </div>

                <!-- Order Items List -->
                <div v-if="selectedOrder.items && selectedOrder.items.length > 0" class="items-section-wrap">
                    <div class="detail-section-title">
                        <component :is="isPharmacy ? Pill : ShoppingBag" :size="16" class="text-primary-500" />
                        <span>{{ isPharmacy ? (locale === 'ar' ? 'الأدوية والمستحضرات المصروفة' : 'Dispensed Medication & Items') : (locale === 'ar' ? 'أصناف ومحتويات الفاتورة' : 'Invoice Items') }}</span>
                        <span class="items-count-badge font-mono">({{ selectedOrder.items.length }})</span>
                    </div>
                    
                    <div class="detail-items-list">
                        <div v-for="(item, idx) in selectedOrder.items" :key="idx" class="detail-item-row">
                            <div class="detail-item-index font-mono">{{ idx + 1 }}</div>
                            <div class="detail-item-info">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <span class="detail-item-name font-bold">{{ item.name }}</span>
                                    <!-- Pharmacy Tags -->
                                    <span v-if="item.controlLevel === 'PrescriptionBound' || item.isControlled" class="controlled-drug-pill" :title="locale === 'ar' ? 'دواء جدول / رقابة' : 'Controlled Medication'">
                                        <ShieldAlert :size="11" /> {{ locale === 'ar' ? 'جدول 🔒' : 'Controlled 🔒' }}
                                    </span>
                                    <span v-if="item.dosageForm" class="dosage-form-pill">
                                        {{ item.dosageForm }}
                                    </span>
                                </div>
                                <div class="item-extra-meta" v-if="item.activeIngredient || item.batchNumber || item.expiryDate">
                                    <span v-if="item.activeIngredient" class="meta-sub">{{ locale === 'ar' ? 'المادة:' : 'Active:' }} {{ item.activeIngredient }}</span>
                                    <span v-if="item.batchNumber" class="meta-sub font-mono">{{ locale === 'ar' ? 'تشغيلة:' : 'Batch:' }} {{ item.batchNumber }}</span>
                                    <span v-if="item.expiryDate" class="meta-sub font-mono text-amber-600">{{ locale === 'ar' ? 'صلاحية:' : 'Exp:' }} {{ item.expiryDate }}</span>
                                </div>
                                <span class="detail-item-price-unit font-mono">{{ locale === 'ar' ? 'سعر الوحدة:' : 'Unit Price:' }} {{ formatCurrency(item.price) }}</span>
                            </div>

                            <div class="detail-item-qty font-mono">
                                <span class="qty-num">{{ item.qty }}</span>
                                <span class="qty-unit">{{ item.unitName || (isPharmacy ? (locale === 'ar' ? 'شريط/عبوة' : 'pack') : (locale === 'ar' ? 'وحدة' : 'unit')) }}</span>
                            </div>

                            <div class="detail-item-discount font-mono" v-if="item.discount > 0">
                                -{{ formatCurrency(item.discount) }}
                            </div>

                            <div class="detail-item-total font-mono font-bold">
                                {{ formatCurrency(item.total || (item.price * item.qty - (item.discount || 0))) }}
                            </div>
                        </div>
                    </div>
                </div>
                <div v-else class="detail-empty">
                    <Package :size="36" class="text-surface-300 dark:text-surface-600" />
                    <span>{{ locale === 'ar' ? 'لا تتوفر تفاصيل أصناف لهذه الفاتورة' : 'No items available for this invoice' }}</span>
                </div>

                <!-- Order Totals Card -->
                <div class="detail-totals-card">
                    <div class="totals-row">
                        <span class="totals-label">{{ locale === 'ar' ? 'المجموع الفرعي:' : 'Subtotal:' }}</span>
                        <span class="totals-value font-mono">{{ formatCurrency(selectedOrder.subtotal) }}</span>
                    </div>
                    <div class="totals-row totals-discount font-mono" v-if="selectedOrder.discount > 0">
                        <span class="totals-label">{{ locale === 'ar' ? 'الخصم الممنوح:' : 'Discount:' }}</span>
                        <span class="totals-value-discount">-{{ formatCurrency(selectedOrder.discount) }}</span>
                    </div>
                    <div class="totals-row font-mono" v-if="selectedOrder.tax > 0">
                        <span class="totals-label">{{ locale === 'ar' ? 'ضريبة القيمة المضافة:' : 'VAT Tax:' }}</span>
                        <span class="totals-value">{{ formatCurrency(selectedOrder.tax) }}</span>
                    </div>
                    <div class="totals-divider"></div>
                    <div class="totals-row totals-final">
                        <div class="flex items-center gap-2">
                            <span class="totals-label">{{ locale === 'ar' ? 'الإجمالي النهائي:' : 'Net Total:' }}</span>
                            <span class="payment-method-chip" :class="getPaymentConfig(selectedOrder.paymentMethod).class">
                                {{ getPaymentConfig(selectedOrder.paymentMethod).label }}
                            </span>
                        </div>
                        <span class="totals-value-final font-mono">{{ formatCurrency(selectedOrder.total) }}</span>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="dialog-footer-custom">
                    <div class="flex items-center gap-2">
                        <Button
                            :label="locale === 'ar' ? 'طباعة الفاتورة' : 'Print Receipt'"
                            severity="primary"
                            :loading="isPrinting"
                            @click="printOrderReceipt(selectedOrder)"
                        >
                            <template #icon><Printer :size="15" class="me-1.5" /></template>
                        </Button>
                        <Button
                            :label="locale === 'ar' ? 'نسخ الرقم' : 'Copy Number'"
                            severity="secondary"
                            outlined
                            @click="copyInvoiceNumber(selectedOrder?.orderNumber)"
                        >
                            <template #icon>
                                <Check v-if="copiedInvoice" :size="14" class="me-1 text-emerald-500" />
                                <Copy v-else :size="14" class="me-1" />
                            </template>
                        </Button>
                    </div>
                    <Button :label="$t('common.close')" severity="secondary" outlined @click="showDetailDialog = false" />
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
/* ─── Page Layout ───────────────────────────────────────── */
.orders-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

@media (max-width: 768px) {
    .orders-page {
        padding: 0.75rem;
        gap: 1rem;
    }
}

/* ─── Header ────────────────────────────────────────────── */
.orders-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
    width: 100%;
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
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 1rem;
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    color: white;
    box-shadow: 0 4px 12px rgba(var(--p-primary-500-rgb, 59, 130, 246), 0.3);
}

.orders-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}
.dark .orders-title { color: var(--p-surface-0); }

.orders-subtitle {
    font-size: 0.875rem;
    color: var(--p-surface-500);
    margin: 0.125rem 0 0;
}

/* ─── Stats Cards Grid ──────────────────────────────────── */
.orders-stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
}

@media (max-width: 1024px) {
    .orders-stats-grid {
        grid-template-columns: repeat(2, 1fr);
    }
}

@media (max-width: 480px) {
    .orders-stats-grid {
        grid-template-columns: 1fr;
    }
}

.stat-card {
    position: relative;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1.25rem;
    border-radius: 1rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
    overflow: hidden;
    transition: all 0.2s ease;
}
.stat-card:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
    transform: translateY(-1px);
}
.dark .stat-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}
.dark .stat-card:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

.stat-icon-circle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.75rem;
    flex-shrink: 0;
}

.stat-icon-circle.blue {
    background: #dbeafe;
    color: #2563eb;
}
.dark .stat-icon-circle.blue {
    background: rgba(37, 99, 235, 0.15);
    color: #60a5fa;
}

.stat-icon-circle.green {
    background: #dcfce7;
    color: #16a34a;
}
.dark .stat-icon-circle.green {
    background: rgba(22, 163, 74, 0.15);
    color: #4ade80;
}

.stat-icon-circle.emerald {
    background: #d1fae5;
    color: #059669;
}
.dark .stat-icon-circle.emerald {
    background: rgba(5, 150, 105, 0.15);
    color: #34d399;
}

.stat-icon-circle.orange {
    background: #fef3c7;
    color: #d97706;
}
.dark .stat-icon-circle.orange {
    background: rgba(217, 119, 6, 0.15);
    color: #fbbf24;
}

.stat-body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.stat-value {
    font-size: 1.25rem;
    font-weight: 850;
    color: var(--p-surface-900);
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dark .stat-value { color: var(--p-surface-50); }

.stat-label {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.02em;
}

.stat-accent {
    position: absolute;
    top: 0;
    inset-inline-start: 0;
    width: 4px;
    height: 100%;
    border-radius: 0 4px 4px 0;
}

.stat-accent.blue { background: linear-gradient(to bottom, #3b82f6, #2563eb); }
.stat-accent.green { background: linear-gradient(to bottom, #22c55e, #16a34a); }
.stat-accent.emerald { background: linear-gradient(to bottom, #10b981, #059669); }
.stat-accent.orange { background: linear-gradient(to bottom, #f59e0b, #d97706); }

/* ─── Table Card ────────────────────────────────────────── */
.orders-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    overflow: hidden;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}
.dark .orders-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

/* ─── Filter Bar ────────────────────────────────────────── */
.orders-filter-bar {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
}
.dark .orders-filter-bar {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

.filter-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
}

.search-input-wrap {
    position: relative;
    flex: 1;
    min-width: 220px;
}

.search-icon {
    position: absolute;
    inset-inline-start: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--p-surface-400);
    pointer-events: none;
}
.dark .search-icon { color: var(--p-surface-500); }

.search-input {
    padding-inline-start: 2.25rem !important;
}

.filter-controls {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    flex-wrap: wrap;
}

.date-filter-group {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.25rem 0.625rem;
    border-radius: 0.5rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
}
.dark .date-filter-group {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
}

.filter-icon {
    color: var(--p-surface-400);
    flex-shrink: 0;
}

.date-input {
    border: none;
    background: transparent;
    font-size: 0.8rem;
    font-weight: 500;
    color: var(--p-surface-700);
    padding: 0.3rem 0.25rem;
    width: 120px;
    outline: none;
}
.dark .date-input {
    color: var(--p-surface-200);
    color-scheme: dark;
}

.date-sep {
    font-size: 0.75rem;
    color: var(--p-surface-400);
}

.status-select {
    border: 1px solid var(--p-surface-200);
    border-radius: 0.5rem;
    background: var(--p-surface-0);
    padding: 0.4rem 0.75rem;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--p-surface-700);
    outline: none;
    cursor: pointer;
    transition: border-color 0.15s;
}
.status-select:focus { border-color: var(--p-primary-400); }
.dark .status-select {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-200);
}

.clear-filter-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.375rem 0.625rem;
    border-radius: 0.5rem;
    border: 1px solid #fecaca;
    background: #fef2f2;
    color: #ef4444;
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}
.clear-filter-btn:hover { background: #fee2e2; border-color: #fca5a5; }
.dark .clear-filter-btn {
    background: rgba(239, 68, 68, 0.08);
    border-color: rgba(239, 68, 68, 0.25);
    color: #fca5a5;
}

.filter-results-info {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-primary-600);
    padding: 0.25rem 0;
}
.dark .filter-results-info { color: var(--p-primary-400); }

/* ─── Table Cell Styles ─────────────────────────────────── */
.inv-number-cell {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.inv-number-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
    background: var(--p-primary-50);
    color: var(--p-primary-500);
    flex-shrink: 0;
}
.dark .inv-number-icon {
    background: rgba(var(--p-primary-500-rgb, 59, 130, 246), 0.12);
    color: var(--p-primary-400);
}

.inv-number-text {
    font-size: 0.875rem;
    font-weight: 800;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-primary-600);
}
.dark .inv-number-text { color: var(--p-primary-400); }

.date-cell {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--p-surface-600);
}
.dark .date-cell { color: var(--p-surface-350); }
.date-icon { color: var(--p-surface-400); flex-shrink: 0; }

.cashier-cell {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}
.cashier-icon { color: var(--p-surface-400); flex-shrink: 0; }
.cashier-name {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--p-surface-700);
}
.dark .cashier-name { color: var(--p-surface-200); }

.items-count-chip {
    display: inline-flex;
    padding: 0.25rem 0.625rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 700;
    background: #ddf8ea;
    color: #14573a;
    border: 1px solid #bbf1d5;
}
.dark .items-count-chip {
    background: rgba(33, 200, 122, 0.15);
    color: #4bd48f;
    border-color: rgba(33, 200, 122, 0.3);
}

.amount-cell {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--p-surface-700);
}
.dark .amount-cell { color: var(--p-surface-250); }

.amount-cell-secondary {
    font-size: 0.825rem;
    font-weight: 500;
    color: var(--p-surface-500);
}
.dark .amount-cell-secondary { color: var(--p-surface-400); }

.discount-active {
    font-size: 0.85rem;
    font-weight: 700;
    color: #ef4444;
}
.dark .discount-active { color: #f87171; }

.discount-none {
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--p-surface-400);
}

.total-cell {
    font-size: 0.9rem;
    font-weight: 850;
    color: var(--p-surface-900);
}
.dark .total-cell { color: var(--p-surface-50); }

/* ─── Status & Payment Chips ────────────────────────────── */
.status-chip, .payment-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.3rem 0.75rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 700;
    border: 1px solid;
    white-space: nowrap;
}

.status-success {
    background: #ddf8ea; color: #14573a; border-color: #bbf1d5;
}
.dark .status-success {
    background: rgba(33, 200, 122, 0.15); color: #4bd48f; border-color: rgba(33, 200, 122, 0.3);
}

.status-warning {
    background: #fef3c7; color: #d97706; border-color: #fde68a;
}
.dark .status-warning {
    background: rgba(245, 158, 11, 0.1); color: #fbbf24; border-color: rgba(245, 158, 11, 0.25);
}

.status-danger {
    background: #fef2f2; color: #dc2626; border-color: #fecaca;
}
.dark .status-danger {
    background: rgba(239, 68, 68, 0.1); color: #f87171; border-color: rgba(239, 68, 68, 0.25);
}

.status-refunded {
    background: #fff7ed; color: #c2410c; border-color: #ffedd5;
}
.dark .status-refunded {
    background: rgba(249, 115, 22, 0.1); color: #fb923c; border-color: rgba(249, 115, 22, 0.25);
}

.status-info {
    background: #eff6ff; color: #2563eb; border-color: #bfdbfe;
}
.dark .status-info {
    background: rgba(37, 99, 235, 0.1); color: #60a5fa; border-color: rgba(37, 99, 235, 0.25);
}

.payment-cash {
    background: #ddf8ea; color: #14573a; border-color: #bbf1d5;
}
.dark .payment-cash {
    background: rgba(33, 200, 122, 0.15); color: #4bd48f; border-color: rgba(33, 200, 122, 0.3);
}

.payment-card {
    background: #dbeafe; color: #2563eb; border-color: #93c5fd;
}
.dark .payment-card {
    background: rgba(37, 99, 235, 0.1); color: #60a5fa; border-color: rgba(37, 99, 235, 0.25);
}

.payment-default {
    background: var(--p-surface-100); color: var(--p-surface-600); border-color: var(--p-surface-200);
}
.dark .payment-default {
    background: var(--p-surface-800); color: var(--p-surface-400); border-color: var(--p-surface-700);
}

/* ─── Action Button ─────────────────────────────────────── */
.act-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
    border: 1px solid;
    cursor: pointer;
    transition: all 0.2s ease;
    background: transparent;
}

.act-btn.act-view {
    color: #178553;
    border-color: #bbf1d5;
    background: #ddf8ea;
}
.dark .act-btn.act-view {
    background: rgba(33, 200, 122, 0.15);
    border-color: rgba(33, 200, 122, 0.3);
    color: #4bd48f;
}
.act-btn.act-view:hover {
    background: #ede9fe;
    border-color: #c4b5fd;
    transform: scale(1.05);
}
.dark .act-btn.act-view:hover { background: rgba(124, 58, 237, 0.2); }

/* ─── Dialog Body ───────────────────────────────────────── */
.dialog-body {
    display: flex;
    flex-direction: column;
    gap: 1.125rem;
    padding: 0.25rem 0;
}

.dialog-footer {
    display: flex;
    gap: 0.625rem;
    justify-content: flex-end;
    width: 100%;
}

/* ─── Premium Detail Dialog ─────────────────────────────── */
.dialog-body {
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.detail-header-card {
    padding: 1.25rem;
    border-radius: 1rem;
    background: linear-gradient(135deg, rgba(248, 250, 252, 0.9) 0%, rgba(241, 245, 249, 0.6) 100%);
    border: 1px solid rgba(226, 232, 240, 0.9);
    display: flex;
    flex-direction: column;
    gap: 1rem;
    box-shadow: 0 4px 16px -4px rgba(0, 0, 0, 0.04);
}
.dark .detail-header-card {
    background: linear-gradient(135deg, rgba(15, 23, 42, 0.7) 0%, rgba(30, 41, 59, 0.5) 100%);
    border-color: rgba(51, 65, 85, 0.7);
    box-shadow: 0 4px 16px -4px rgba(0, 0, 0, 0.3);
}

.detail-header-top {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.detail-invoice-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 0.875rem;
    background: linear-gradient(135deg, #2563eb, #1d4ed8);
    color: white;
    flex-shrink: 0;
    box-shadow: 0 6px 14px -3px rgba(37, 99, 235, 0.35);
}

.detail-invoice-icon.pharmacy-theme {
    background: linear-gradient(135deg, #10b981, #059669);
    box-shadow: 0 6px 14px -3px rgba(16, 185, 129, 0.35);
}

.detail-invoice-info {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    flex: 1;
    min-width: 0;
}

.detail-invoice-no {
    font-size: 1.15rem;
    font-weight: 800;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-surface-900);
    letter-spacing: -0.02em;
}
.dark .detail-invoice-no { color: var(--p-surface-50); }

.copy-inv-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.2rem 0.55rem;
    border-radius: 0.5rem;
    font-size: 0.725rem;
    font-weight: 600;
    background: var(--p-surface-100);
    border: 1px solid var(--p-surface-250);
    color: var(--p-surface-600);
    cursor: pointer;
    transition: all 0.15s ease;
}
.dark .copy-inv-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}
.copy-inv-btn:hover {
    background: var(--p-primary-50);
    border-color: var(--p-primary-300);
    color: var(--p-primary-600);
}

.pharmacy-badge-tag {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.2rem 0.55rem;
    border-radius: 0.5rem;
    font-size: 0.725rem;
    font-weight: 700;
    background: rgba(16, 185, 129, 0.12);
    border: 1px solid rgba(16, 185, 129, 0.25);
    color: #059669;
}
.dark .pharmacy-badge-tag {
    background: rgba(16, 185, 129, 0.2);
    border-color: rgba(16, 185, 129, 0.4);
    color: #34d399;
}

.detail-invoice-meta {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
}

.meta-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--p-surface-500);
}
.dark .meta-pill { color: var(--p-surface-400); }

.detail-meta-strip {
    display: flex;
    gap: 1.25rem;
    padding-top: 0.75rem;
    border-top: 1px solid var(--p-surface-200);
    flex-wrap: wrap;
}
.dark .detail-meta-strip { border-color: var(--p-surface-750); }

.detail-meta-item {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.8rem;
    font-weight: 550;
    color: var(--p-surface-600);
}
.dark .detail-meta-item { color: var(--p-surface-300); }

/* ─── Pharmacy RX Card ──────────────────────────────────── */
.pharmacy-rx-card {
    padding: 0.875rem 1rem;
    border-radius: 0.875rem;
    background: rgba(16, 185, 129, 0.06);
    border: 1px solid rgba(16, 185, 129, 0.2);
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
}
.dark .pharmacy-rx-card {
    background: rgba(16, 185, 129, 0.1);
    border-color: rgba(16, 185, 129, 0.25);
}

.rx-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
}

.rx-num-badge {
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.75rem;
    font-weight: 800;
    padding: 0.15rem 0.5rem;
    border-radius: 0.375rem;
    background: rgba(16, 185, 129, 0.15);
    color: #047857;
}
.dark .rx-num-badge {
    background: rgba(16, 185, 129, 0.25);
    color: #6ee7b7;
}

.rx-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 0.5rem;
}

.rx-item {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.775rem;
}

.rx-label {
    font-weight: 600;
    color: var(--p-surface-500);
}
.dark .rx-label { color: var(--p-surface-400); }

.rx-val {
    font-weight: 700;
    color: var(--p-surface-800);
}
.dark .rx-val { color: var(--p-surface-100); }

/* ─── Items Section ─────────────────────────────────────── */
.items-section-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
}

.detail-section-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.85rem;
    font-weight: 800;
    color: var(--p-surface-700);
}
.dark .detail-section-title { color: var(--p-surface-200); }

.items-count-badge {
    font-size: 0.775rem;
    font-weight: 700;
    color: var(--p-primary-600);
}

.detail-items-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    max-height: 260px;
    overflow-y: auto;
    padding-inline-end: 0.25rem;
}

.detail-item-row {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    padding: 0.75rem 1rem;
    border-radius: 0.75rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    transition: all 0.15s ease;
}
.dark .detail-item-row {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}
.detail-item-row:hover {
    background: var(--p-surface-50);
    border-color: var(--p-surface-300);
}
.dark .detail-item-row:hover {
    background: var(--p-surface-850);
    border-color: var(--p-surface-700);
}

.detail-item-index {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.5rem;
    background: var(--p-surface-100);
    color: var(--p-surface-500);
    font-size: 0.75rem;
    font-weight: 800;
    flex-shrink: 0;
}
.dark .detail-item-index { background: var(--p-surface-800); color: var(--p-surface-400); }

.detail-item-info {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    flex: 1;
    min-width: 0;
}

.detail-item-name {
    font-size: 0.875rem;
    font-weight: 750;
    color: var(--p-surface-900);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dark .detail-item-name { color: var(--p-surface-50); }

.controlled-drug-pill {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.1rem 0.45rem;
    border-radius: 0.375rem;
    font-size: 0.675rem;
    font-weight: 800;
    background: rgba(239, 68, 68, 0.12);
    border: 1px solid rgba(239, 68, 68, 0.25);
    color: #dc2626;
}
.dark .controlled-drug-pill {
    background: rgba(239, 68, 68, 0.2);
    border-color: rgba(239, 68, 68, 0.35);
    color: #f87171;
}

.dosage-form-pill {
    padding: 0.1rem 0.45rem;
    border-radius: 0.375rem;
    font-size: 0.675rem;
    font-weight: 700;
    background: var(--p-surface-100);
    border: 1px solid var(--p-surface-200);
    color: var(--p-surface-600);
}
.dark .dosage-form-pill {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}

.item-extra-meta {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    flex-wrap: wrap;
    font-size: 0.7rem;
    color: var(--p-surface-500);
}

.meta-sub {
    font-weight: 600;
}

.detail-item-price-unit {
    font-size: 0.75rem;
    font-weight: 550;
    color: var(--p-surface-450);
}

.detail-item-qty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 0.25rem 0.65rem;
    border-radius: 0.5rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-200);
    min-width: 3.5rem;
}
.dark .detail-item-qty {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
}

.qty-num {
    font-size: 0.9rem;
    font-weight: 850;
    color: var(--p-surface-800);
}
.dark .qty-num { color: var(--p-surface-100); }

.qty-unit {
    font-size: 0.675rem;
    font-weight: 600;
    color: var(--p-surface-450);
}

.detail-item-discount {
    font-size: 0.775rem;
    font-weight: 800;
    color: #ef4444;
    white-space: nowrap;
    padding: 0.2rem 0.5rem;
    border-radius: 0.375rem;
    background: rgba(239, 68, 68, 0.08);
}
.dark .detail-item-discount {
    color: #f87171;
    background: rgba(239, 68, 68, 0.15);
}

.detail-item-total {
    font-size: 0.95rem;
    font-weight: 900;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-surface-900);
    white-space: nowrap;
    text-align: end;
    min-width: 4.5rem;
}
.dark .detail-item-total { color: var(--p-surface-0); }

.detail-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.625rem;
    padding: 2.5rem;
    color: var(--p-surface-400);
    text-align: center;
    font-size: 0.875rem;
    font-weight: 600;
}

/* ─── Totals Card ───────────────────────────────────────── */
.detail-totals-card {
    padding: 1.125rem 1.25rem;
    border-radius: 0.875rem;
    background: linear-gradient(135deg, rgba(248, 250, 252, 0.9) 0%, rgba(241, 245, 249, 0.7) 100%);
    border: 1px solid rgba(226, 232, 240, 0.9);
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
}
.dark .detail-totals-card {
    background: linear-gradient(135deg, rgba(15, 23, 42, 0.8) 0%, rgba(30, 41, 59, 0.6) 100%);
    border-color: rgba(51, 65, 85, 0.8);
}

.totals-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.totals-label {
    font-size: 0.85rem;
    font-weight: 650;
    color: var(--p-surface-500);
}
.dark .totals-label { color: var(--p-surface-400); }

.totals-value {
    font-size: 0.9rem;
    font-weight: 800;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-surface-800);
}
.dark .totals-value { color: var(--p-surface-200); }

.totals-value-discount {
    font-size: 0.9rem;
    font-weight: 800;
    font-family: 'JetBrains Mono', monospace;
    color: #ef4444;
}
.dark .totals-value-discount { color: #f87171; }

.totals-divider {
    border-top: 1px dashed var(--p-surface-300);
    margin: 0.35rem 0;
}
.dark .totals-divider { border-color: var(--p-surface-700); }

.totals-final {
    padding-top: 0.25rem;
}

.totals-final .totals-label {
    font-size: 1.05rem;
    font-weight: 900;
    color: var(--p-surface-900);
}
.dark .totals-final .totals-label { color: var(--p-surface-50); }

.payment-method-chip {
    font-size: 0.725rem;
    font-weight: 700;
    padding: 0.15rem 0.5rem;
    border-radius: 0.375rem;
    border: 1px solid;
}

.totals-value-final {
    font-size: 1.35rem;
    font-weight: 950;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-primary-600);
    letter-spacing: -0.02em;
}
.dark .totals-value-final { color: var(--p-primary-400); }

/* ─── Footer Custom ─────────────────────────────────────── */
.dialog-footer-custom {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    gap: 0.75rem;
}

/* ─── Deep Overrides ────────────────────────────────────── */
:deep(.p-datatable-tbody > tr > td) {
    border-bottom: none !important;
}
</style>
