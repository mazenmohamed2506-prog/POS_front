<script setup>
import { ref, onMounted, computed, nextTick } from "vue";
import { useI18n } from "vue-i18n";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useToastStore } from "@/stores/base/toastStore";
import { usePaymentMethodStore } from "@/modules/pos/stores/paymentMethodStore";
import { useInventoryStore } from "@/modules/inventory/stores/inventoryStore";
import { useDamageStore } from "@/modules/inventory/stores/damageStore";
import {
    RotateCcw, Search, HelpCircle, Store, Archive, Trash2, AlertCircle,
    Info, Eye, Printer, Download, RefreshCw, CheckCircle2, ArrowRightLeft,
    Package, Calendar, DollarSign, Receipt, ShoppingCart, User, Copy, Check, Pill, Sparkles
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import QZService from "@/utilities/qzService";
import { useBusinessContext } from "@/composables/useBusinessContext";

const { returnLabels, isPharmacy } = useBusinessContext();

const posStore = usePosStore();
const toastStore = useToastStore();
const paymentMethodStore = usePaymentMethodStore();
const inventoryStore = useInventoryStore();
const damageStore = useDamageStore();

// ── Search & Filter State ──
const searchQuery = ref("");
const statusFilter = ref("all"); // 'all' | 'full' | 'partial'

// ── Dialogs State ──
const showDetailsDialog = ref(false);
const selectedReturnOrder = ref(null);
const actionStates = ref({}); // item.id -> { action: 'shelf'|'warehouse'|'damaged', damageReason: '', isDone: false }

const showVoucherModal = ref(false);
const voucherOrder = ref(null);
const isPrintingVoucher = ref(false);

// ── Help Drawer State ──
const showHelp = ref(false);

onMounted(async () => {
    await Promise.all([
        posStore.fetchOrders(),
        paymentMethodStore.fetchPaymentMethods('pos_sale'),
        inventoryStore.fetchInventory()
    ]);
});

const refreshData = async () => {
    await posStore.fetchOrders();
    toastStore.addInfoToast("تم تحديث سجل المرتجعات");
};

// ── Helper functions ──
const { t, locale } = useI18n();

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
    });
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: posStore.settings.currency || "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const getPaymentMethodLabel = (method, order = null) => {
    if (order?.paymentMethodName) return order.paymentMethodName;
    return paymentMethodStore.getLabel(method);
};

const getOrderReturnedItems = (order) => {
    if (!order || !order.items) return [];
    return order.items.filter(i => (i.returnedQuantity || 0) > 0);
};

const getOrderRefundTotal = (order) => {
    const retItems = getOrderReturnedItems(order);
    if (retItems.length === 0) {
        if (order.status === 'FullyReturned') return order.total || 0;
        return 0;
    }
    return retItems.reduce((sum, item) => {
        const unitPrice = Number(item.price || item.unitPrice || 0);
        const itemDiscount = item.quantity > 0 ? (Number(item.discount || 0) / Number(item.quantity)) : 0;
        const netPrice = Math.max(0, unitPrice - itemDiscount);
        return sum + (netPrice * Number(item.returnedQuantity || 0));
    }, 0);
};

// ── Returned Orders Computed ──
const returnedOrders = computed(() => {
    return (posStore.orders || []).filter(o =>
        o.type === "return" ||
        o.status === "FullyReturned" ||
        o.status === "PartiallyReturned" ||
        (o.items && o.items.some(i => (i.returnedQuantity || 0) > 0))
    );
});

const filteredReturnedOrders = computed(() => {
    const q = searchQuery.value.trim().toLowerCase();
    let list = returnedOrders.value;

    if (statusFilter.value === "full") {
        list = list.filter(o => o.status === "FullyReturned");
    } else if (statusFilter.value === "partial") {
        list = list.filter(o => o.status === "PartiallyReturned" || (o.items && o.items.some(i => (i.returnedQuantity || 0) > 0 && i.returnedQuantity < i.quantity)));
    }

    if (!q) return list;
    return list.filter((o) =>
        (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
        (o.cashier && String(o.cashier).toLowerCase().includes(q)) ||
        (o.items && o.items.some(i => i.name && i.name.toLowerCase().includes(q)))
    );
});

// ── KPI Summary Stats ──
const summaryStats = computed(() => {
    const list = returnedOrders.value;
    const totalInvoices = list.length;
    const totalRefund = list.reduce((sum, o) => sum + getOrderRefundTotal(o), 0);
    const totalUnits = list.reduce((sum, o) => {
        const items = getOrderReturnedItems(o);
        return sum + items.reduce((s, i) => s + Number(i.returnedQuantity || 0), 0);
    }, 0);

    const todayStr = new Date().toISOString().split('T')[0];
    const todayInvoices = list.filter(o => o.date && o.date.startsWith(todayStr)).length;

    return {
        totalInvoices,
        totalRefund,
        totalUnits,
        todayInvoices
    };
});

// ── Details & Stock Action Dialog ──
const resolveItemProductId = (item) => {
    if (item.productId && item.productId > 0) return item.productId;
    // Fallback: match by product name in inventoryStore
    const cleanName = (item.name || item.productName || "").trim().toLowerCase();
    if (cleanName && inventoryStore.inventory) {
        const found = inventoryStore.inventory.find(b =>
            (b.productName && b.productName.trim().toLowerCase() === cleanName) ||
            (b.name && b.name.trim().toLowerCase() === cleanName)
        );
        if (found && found.productId) return found.productId;
    }
    // Fallback: match in posStore.products
    if (cleanName && posStore.products) {
        const pFound = posStore.products.find(p => p.name && p.name.trim().toLowerCase() === cleanName);
        if (pFound && pFound.id) return pFound.id;
    }
    return item.productId || item.productUnitId || null;
};

const getItemBatches = (item) => {
    const pId = resolveItemProductId(item);
    if (!pId) return [];
    return (inventoryStore.inventory || []).filter(b => b.productId === pId);
};

const openDetails = (order) => {
    selectedReturnOrder.value = order;
    const initialActions = {};
    (order.items || []).forEach(item => {
        if ((item.returnedQuantity || 0) > 0) {
            const pId = resolveItemProductId(item);
            initialActions[item.id] = {
                action: 'shelf',
                productId: pId,
                selectedBatchId: item.batchId || null,
                selectedBatchNumber: item.batchNumber || '',
                targetBatchNumber: item.batchNumber || '',
                damageReason: 'تالف / مكسور',
                customDamageReason: '',
                isApplied: false,
                loading: false
            };
        }
    });
    actionStates.value = initialActions;
    showDetailsDialog.value = true;
};

const applyItemStockAction = async (item) => {
    const state = actionStates.value[item.id];
    if (!state) return;

    state.loading = true;
    try {
        const prodId = resolveItemProductId(item);
        if (!prodId) {
            toastStore.addErrorToast(`تعذر تحديد كود المنتج للصنف "${item.name}"`);
            return;
        }
        const qty = Number(item.returnedQuantity || 0);

        if (state.action === 'warehouse') {
            await inventoryStore.transferStock(prodId, qty, 'StoreShelf', 'BackWarehouse', state.selectedBatchId || null);
            const batchInfo = state.selectedBatchId
                ? ` (تم التوجيه للتشغيلة المحددة)`
                : (item.batchNumber ? ` (تشغيلة: ${item.batchNumber})` : '');
            toastStore.addSuccessToast(`تم نقل ${qty} قطعة من "${item.name}" إلى المستودع الخلفي بنجاح${batchInfo}`);
            state.isApplied = true;
            await Promise.all([
                inventoryStore.fetchInventory(),
                posStore.fetchOrders()
            ]);
        } else if (state.action === 'damaged') {
            const reason = state.damageReason === 'سبب آخر' ? (state.customDamageReason?.trim() || 'تالف مرتجع') : state.damageReason;
            await damageStore.addDamage({
                productId: prodId,
                quantity: qty,
                damageReason: reason,
                notes: `إعدام مرتجع فاتورة رقم ${selectedReturnOrder.value.orderNumber}${item.batchNumber ? ' - تشغيلة ' + item.batchNumber : ''}`,
                inventoryStockId: state.selectedBatchId || item.batchId || null
            });
            toastStore.addSuccessToast(`تم ترحيل ${qty} قطعة من "${item.name}" إلى سجل التوالف بنجاح`);
            state.isApplied = true;
            await Promise.all([
                inventoryStore.fetchInventory(),
                posStore.fetchOrders()
            ]);
        } else {
            toastStore.addInfoToast(`الصنف "${item.name}" محفوظ على الرف للبيع المباشر`);
            state.isApplied = true;
        }
    } catch (err) {
        console.error("Failed to apply stock action:", err);
    } finally {
        state.loading = false;
    }
};

// ── Print Voucher & Export CSV ──
const openVoucherModal = (order) => {
    voucherOrder.value = order;
    showVoucherModal.value = true;
};

const printVoucher = async () => {
    if (!voucherOrder.value) return;
    const htmlContent = QZService.generateReceiptHTML(voucherOrder.value, posStore.settings || {});
    QZService.printViaBrowser(htmlContent);
};

const exportCsv = () => {
    const items = filteredReturnedOrders.value;
    if (items.length === 0) return;

    let csvContent = "\uFEFFرقم الفاتورة,التاريخ,الكاشير,طريقة الدفع,الأصناف المرتجعة,إجمالي المبلغ المسترد\n";
    items.forEach(o => {
        const orderNo = `"${(o.orderNumber || '').replace(/"/g, '""')}"`;
        const date = `"${formatDate(o.date).replace(/"/g, '""')}"`;
        const cashier = `"${(o.cashier || '—').replace(/"/g, '""')}"`;
        const method = `"${getPaymentMethodLabel(o.paymentMethod, o).replace(/"/g, '""')}"`;
        const retItems = getOrderReturnedItems(o).map(i => `${i.name} (${i.returnedQuantity})`).join(' - ');
        const retItemsStr = `"${retItems.replace(/"/g, '""')}"`;
        const refund = getOrderRefundTotal(o);
        csvContent += `${orderNo},${date},${cashier},${method},${retItemsStr},${refund}\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `سجل_المرتجعات_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

// ── Returns Help Guide Content ──
const returnsHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'خيارات وأماكن توجيه المخزون (أين تذهب البضاعة المرتجعة؟)' : 'Stock Routing Destinations (Where Do Returned Items Go?)',
            icon: ArrowRightLeft,
            color: 'rgba(245, 158, 11, 0.12)',
            iconColor: '#f59e0b',
            steps: [
                {
                    title: isAr ? '🏪 خيار الرف (Store Shelf) — إعادة للبيع الفوري' : '🏪 Store Shelf — Instant Resale Ready',
                    desc: isAr
                        ? 'مفتوح ومتاح لك مثلاً إذا أخذ العميل الصنف بالخطأ وتراجع فوراً أثناء الشراء، أو إذا كانت السلعة بحالتها السليمة والجديدة تماماً دون أي فتح أو عيب وصالحة للبيع المباشر دون الحاجة لنقلها للمستودع. عند اختياره، يظل الصنف فوراً في رصيد رف البيع ويكون متاحاً للكاشير لبيعه للعملاء التاليين في نفس اللحظة.'
                        : 'Ideal when a customer picked an item by mistake and returned it immediately, or whenever an item is unopened and in pristine condition. It stays on the active store shelf ready for the cashier to sell immediately.'
                },
                {
                    title: isAr ? '📦 خيار المستودع (Warehouse) — حفظ بالمخزن الخلفي' : '📦 Back Warehouse — Storage & Restocking',
                    desc: isAr
                        ? 'يُستخدم إذا خلاص مش عايزين نرجعها الرف فوراً (مثلاً: رصيد الرف مكتمل، أو صنف يحتاج فرزاً وتخزيناً بالمخزن الرئيسي، أو كميات فائضة لحفظها، أو لعزل البضاعة بغرض إعادتها لاحقاً للمورد). يقوم النظام تلقائياً بنقل الرصيد من صالة العرض إلى المستودع الخلفي بنقرة زر.'
                        : 'Use when you do not want to keep the product on the shelf right away (e.g. shelf is fully stocked, excess quantity, requires inspection, or held to return to supplier). The system automatically transfers stock from the shelf to the back warehouse.'
                },
                {
                    title: isAr ? '🗑️ خيار تالف / إعدام (Damaged / Disposal) — إثبات الهالك' : '🗑️ Damaged / Disposal — Scrap & Shrinkage',
                    desc: isAr
                        ? 'يُختار إذا كانت السلعة تالفة، مكسورة، بها عيب مصنعي، عبوتها مفتوحة أو متضررة، أو دواءً منتهي الصلاحية أو فسد بسوء التخزين. عند اختياره لا يعود الصنف نهائياً إلى المخزون القابل للبيع، بل يتم ترحيله تلقائياً إلى سجل التوالف لحساب خسارته وإثبات الهالك محاسبياً.'
                        : 'Select if the product is broken, unsealed, defective, or expired. It will NOT return to salable inventory; instead, it is logged into the Damages system to properly account for inventory shrinkage and financial loss.'
                }
            ]
        },
        {
            title: isAr ? 'خطوات ودورة حياة عملية المرتجع بالنظام' : 'Returns Step-by-Step Lifecycle & Workflow',
            icon: RotateCcw,
            color: 'rgba(59, 130, 246, 0.12)',
            iconColor: '#3b82f6',
            steps: [
                {
                    title: isAr ? '1. فتح الفاتورة وتحديد بنود المرتجع' : '1. Open Invoice & Specify Quantities',
                    desc: isAr
                        ? 'يتم البحث عن الفاتورة الأصلية برقمها أو عبر سجل المبيعات، وتحديد الكميات المراد إرجاعها بدقة؛ يدعم النظام الإرجاع الجزئي (إرجاع بعض الأصناف أو جزء من الكمية) أو الإرجاع الكلي للفاتورة.'
                        : 'Locate the original sale by invoice number, then select the items and quantities to refund. The system fully supports both partial and full returns.'
                },
                {
                    title: isAr ? '2. معاينة السلعة وتحديد الوجهة (رف / مستودع / تالف)' : '2. Physical Inspection & Destination Choice',
                    desc: isAr
                        ? 'يقوم المسؤول بمعاينة الصنف: إن كان سليماً أُخذ بالخطأ يوجه لـ (الرف)، وإن رغب في تخزينه يوجه لـ (المستودع)، وإن كان معيباً يوجه لـ (تالف/إعدام).'
                        : 'Inspect the item condition: route intact goods to the shelf, excess storage to warehouse, and defective items to damages.'
                },
                {
                    title: isAr ? '3. النقر على «تطبيق التوجيه» لتحديث المخزون' : '3. Click "Apply Routing" to Update Stock',
                    desc: isAr
                        ? 'من خلال الضغط على زر «إدارة» في جدول المرتجعات، تظهر تفاصيل كل صنف مسترجع؛ اختر الوجهة ثم انقر «تطبيق التوجيه» ليتم ضبط وتحديث المخزون آلياً دون أخطاء جردية.'
                        : 'In the return order details, choose the target destination for each line item and click "Apply Routing" to execute inventory transfers.'
                },
                {
                    title: isAr ? '4. رد المبلغ المالي وطباعة سند الإرجاع' : '4. Financial Refund & Voucher Printing',
                    desc: isAr
                        ? 'يتم رد القيمة المالية المستحقة للعميل (نقداً، بطاقة، أو رصيد) استناداً إلى صافي السعر بعد الخصم، مع طباعة «سند استرجاع مبيعات» معتمد لتسوية درج الكاشير محاسبياً.'
                        : 'Refund the customer per the payment method and print an official Sales Return Voucher to balance cashier drawer cash.'
                }
            ]
        },
        {
            title: isAr ? 'ضوابط خاصة وإرشادات السلامة والرقابة' : 'Quality, Regulatory & Safety Guidelines',
            icon: AlertCircle,
            color: 'rgba(16, 185, 129, 0.12)',
            iconColor: '#10b981',
            steps: [
                {
                    title: isAr ? 'الضوابط الدوائية والصيدلانية (الأدوية وسلسلة التبريد)' : 'Pharmacy Standards & Cold Chain',
                    desc: isAr
                        ? 'في الأنشطة الصيدلانية، يتم فحص رقم التشغيلة (Batch) وتاريخ الصلاحية. الأدوية المبردة (أنسولين، قطرات، لقاحات) التي خرجت من الصيدلية وتغيرت حرارتها يجب توجيهها فوراً لـ (تالف/إعدام) لحماية أرواح المرضى.'
                        : 'In pharmacies, inspect batch numbers and expiry. Cold-chain medications (insulin, refrigerated drops) that left the pharmacy must be routed to disposal if cooling was interrupted.'
                },
                {
                    title: isAr ? 'منع تكرار الإرجاع وضبط الكميات المتبقية' : 'Over-Return Prevention & Audit Trail',
                    desc: isAr
                        ? 'يقوم النظام بحساب الكميات المتبقية والمسترجعة لكل بند لمنع تكرار الإرجاع أكثر من الكمية المباعة الأصلية، مع تسجيل اسم الكاشير وتاريخ ووقت العملية.'
                        : 'The system strictly tracks remaining returnable quantities to prevent exceeding original sales quantities, logging cashier identity and timestamps.'
                },
                {
                    title: isAr ? 'المطابقة اليومية والتقارير المالية (CSV)' : 'Daily Reconciliation & CSV Audit',
                    desc: isAr
                        ? 'تخصم مبالغ المرتجعات تلقائياً من إجمالي الدرج النقدي اليومي لنهاية الوردية، ويمكنك في أي وقت تنزيل تقرير كامل بصيغة CSV لمراجعة المرتجعات وتدقيقها محاسبياً.'
                        : 'Refunds deduct from cash drawer totals. You can export complete CSV audit files at any time for accounting reconciliation.'
                }
            ]
        }
    ];
});

const returnsHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'أخذ الصنف بالخطأ؟ إذا أرجع العميل المنتج فوراً وهو بحالته السليمة والمغلقة، اختر «🏪 الرف» ليعود فوراً لمخزون البيع المباشر للكاشير.',
        'المستودع الخلفي: خيار ممتاز عندما يكون رف العرض ممتلئاً، أو إذا كنت لا تريد إبقاء الصنف على الرف، أو لعزل البضاعة بغرض إعادتها للمورد.',
        'لا تساوم في التالف: إذا لاحظت كسراً، عيباً مصنعياً، أو عبوة مفتوحة، اختر «🗑️ تالف» حتى لا تباع لعميل آخر بالخطأ وتثبت الخسارة بالنظام.',
        'طباعة سند الاسترجاع: احرص دائماً على طباعة سند الإرجاع ووضع نسخة في درج النقدية لتبرير نقص المبلغ المسترد عند إغلاق اليومية (Z-Report).',
        'التصدير المحاسبي: يتيح لك زر «تصدير CSV» تصدير كافة عمليات المرتجعات وتفاصيل الأصناف والمبالغ بنقرة زر لمطابقتها في برنامج الحسابات.'
    ] : [
        'Mistaken purchase? If a customer returns an intact, sealed product right away, select "🏪 Store Shelf" for instant resale availability.',
        'Back Warehouse: Perfect when the sales shelf is already full, or if you prefer to hold the item in storage or return it to the vendor.',
        'Never compromise on damaged goods: Broken, expired, or opened products must be routed to "🗑️ Damaged" to log shrinkage properly.',
        'Print return vouchers: Always print the return voucher and keep a signed copy in the cash drawer to balance daily drawer closing.',
        'CSV Export: Download detailed sales return spreadsheets anytime for audits and financial reconciliations with a single click.'
    ];
});
</script>

<template>
    <div class="returns-page">
        <!-- Page Header -->
        <div class="returns-header flex items-center justify-between">
            <div class="flex items-center gap-3">
                <div class="header-icon-wrap">
                    <RotateCcw :size="26" class="text-amber-600 dark:text-amber-400" />
                </div>
                <div>
                    <h1 class="returns-title">{{ $t('returns.title') }}</h1>
                    <p class="returns-subtitle">{{ $t('returns.subtitle') }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button class="help-icon-btn cursor-pointer" @click="showHelp = true" :title="$t('common.help')">
                    <HelpCircle :size="18" />
                </button>
                <Button :label="$t('common.refresh')" outlined severity="secondary" @click="refreshData">
                    <template #icon><RefreshCw :size="16" class="me-1" /></template>
                </Button>
                <Button :label="locale === 'ar' ? 'تصدير CSV' : 'Export CSV'" outlined severity="secondary" @click="exportCsv" :disabled="filteredReturnedOrders.length === 0">
                    <template #icon><Download :size="16" class="me-1" /></template>
                </Button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'إدارة سجل المرتجعات' : 'Sales Returns Log & Disposition'"
            :page-subtitle="locale === 'ar' ? 'معالجة وتوجيه البضاعة المرتجعة وطباعة السندات' : 'Process return vouchers, restock routing, and refunds'"
            :page-icon="RotateCcw"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="returnsHelpSections"
            :tips="returnsHelpTips"
        />

        <!-- KPI Summary Cards -->
        <div class="returns-kpi-grid">
            <div class="returns-kpi-card">
                <div class="kpi-icon-circle amber">
                    <Receipt :size="22" />
                </div>
                <div class="kpi-body">
                    <span class="kpi-value font-mono">{{ summaryStats.totalInvoices }}</span>
                    <span class="kpi-label">{{ $t('returns.totalReturnInvoices') }}</span>
                </div>
                <div class="kpi-accent amber"></div>
            </div>

            <div class="returns-kpi-card">
                <div class="kpi-icon-circle red">
                    <DollarSign :size="22" />
                </div>
                <div class="kpi-body">
                    <span class="kpi-value font-mono">{{ formatCurrency(summaryStats.totalRefund) }}</span>
                    <span class="kpi-label">{{ $t('returns.totalRefundAmount') }}</span>
                </div>
                <div class="kpi-accent red"></div>
            </div>

            <div class="returns-kpi-card">
                <div class="kpi-icon-circle blue">
                    <Package :size="22" />
                </div>
                <div class="kpi-body">
                    <span class="kpi-value font-mono">{{ summaryStats.totalUnits }} {{ locale === 'ar' ? 'قطعة' : 'items' }}</span>
                    <span class="kpi-label">{{ $t('returns.totalReturnedItems') }}</span>
                </div>
                <div class="kpi-accent blue"></div>
            </div>

            <div class="returns-kpi-card">
                <div class="kpi-icon-circle emerald">
                    <Calendar :size="22" />
                </div>
                <div class="kpi-body">
                    <span class="kpi-value font-mono">{{ summaryStats.todayInvoices }}</span>
                    <span class="kpi-label">{{ $t('returns.todayReturns') }}</span>
                </div>
                <div class="kpi-accent emerald"></div>
            </div>
        </div>

        <!-- Main Returns Table Card -->
        <div class="returns-main-card">
            <!-- Toolbar -->
            <div class="returns-toolbar">
                <div class="flex items-center gap-2">
                    <button
                        class="status-filter-btn cursor-pointer"
                        :class="{ active: statusFilter === 'all' }"
                        @click="statusFilter = 'all'"
                    >
                        <span>{{ $t('returns.all') }}</span>
                        <span class="badge font-mono">{{ returnedOrders.length }}</span>
                    </button>
                    <button
                        class="status-filter-btn cursor-pointer"
                        :class="{ active: statusFilter === 'full' }"
                        @click="statusFilter = 'full'"
                    >
                        <span>{{ $t('returns.fullReturn') }}</span>
                        <span class="badge font-mono">{{ returnedOrders.filter(o => o.status === 'FullyReturned').length }}</span>
                    </button>
                    <button
                        class="status-filter-btn cursor-pointer"
                        :class="{ active: statusFilter === 'partial' }"
                        @click="statusFilter = 'partial'"
                    >
                        <span>{{ $t('returns.partialReturn') }}</span>
                        <span class="badge font-mono">{{ returnedOrders.filter(o => o.status === 'PartiallyReturned' || o.items?.some(i => i.returnedQuantity > 0 && i.returnedQuantity < i.quantity)).length }}</span>
                    </button>
                </div>

                <div class="relative w-full max-w-sm">
                    <Search :size="16" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <InputText
                        v-model="searchQuery"
                        :placeholder="$t('returns.searchPlaceholder')"
                        class="ps-9 w-full"
                        size="small"
                    />
                </div>
            </div>

            <!-- Returns Table -->
            <DataTable
                :value="filteredReturnedOrders"
                :loading="posStore.loading"
                paginator
                :rows="10"
                :rowsPerPageOptions="[10, 20, 50]"
                stripedRows
                removableSort
                class="clean-returns-datatable"
            >
                <template #empty>
                    <div class="empty-returns-state py-12 text-center">
                        <div class="empty-icon-wrap mx-auto mb-3">
                            <RotateCcw :size="48" class="text-surface-300 dark:text-surface-600" />
                        </div>
                        <h3 class="text-base font-bold text-surface-800 dark:text-surface-200">{{ $t('returns.noReturnsFound') }}</h3>
                        <p class="text-xs text-surface-500 max-w-md mx-auto mt-1">
                            {{ $t('returns.noReturnsSubtitle') }}
                        </p>
                    </div>
                </template>

                <Column field="orderNumber" :header="$t('returns.invoiceNumber')" sortable style="width: 18%">
                    <template #body="{ data }">
                        <div class="flex items-center gap-1.5">
                            <Receipt :size="14" class="text-primary-500 flex-shrink-0" />
                            <span class="font-mono font-bold text-primary-600 dark:text-primary-400 text-xs">{{ data.orderNumber }}</span>
                        </div>
                    </template>
                </Column>

                <Column field="date" :header="$t('returns.dateAndCashier')" sortable style="width: 22%">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="text-xs font-semibold text-surface-800 dark:text-surface-200 font-mono">{{ formatDate(data.date) }}</span>
                            <span class="text-[11px] text-surface-500 flex items-center gap-1 mt-0.5">
                                <User :size="11" />
                                {{ data.cashier || (locale === 'ar' ? 'كاشير عام' : 'General Cashier') }}
                            </span>
                        </div>
                    </template>
                </Column>

                <Column :header="$t('returns.returnedItems')" style="width: 25%">
                    <template #body="{ data }">
                        <div class="flex flex-wrap gap-1 py-0.5">
                            <span
                                v-for="(item, idx) in getOrderReturnedItems(data).slice(0, 2)"
                                :key="idx"
                                class="returned-item-tag"
                            >
                                <strong>{{ item.name }}</strong> × <span class="font-mono">{{ item.returnedQuantity }}</span>
                            </span>
                            <span v-if="getOrderReturnedItems(data).length > 2" class="text-[11px] font-bold text-surface-500 px-1.5 py-0.5 bg-surface-100 dark:bg-surface-800 rounded font-mono">
                                +{{ getOrderReturnedItems(data).length - 2 }} {{ locale === 'ar' ? 'أصناف' : 'more' }}
                            </span>
                            <span v-if="getOrderReturnedItems(data).length === 0" class="text-xs text-surface-400">
                                {{ locale === 'ar' ? 'استرجاع عام للطلب' : 'General Order Return' }}
                            </span>
                        </div>
                    </template>
                </Column>

                <Column :header="$t('returns.amountAndMethod')" sortable style="width: 20%">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="font-mono font-black text-rose-600 dark:text-rose-400 text-sm">
                                {{ formatCurrency(getOrderRefundTotal(data)) }}
                            </span>
                            <span class="text-[11px] text-surface-500 font-semibold">
                                {{ getPaymentMethodLabel(data.paymentMethod, data) }}
                            </span>
                        </div>
                    </template>
                </Column>

                <Column :header="$t('returns.actions')" style="width: 15%; text-align: center">
                    <template #body="{ data }">
                        <div class="flex items-center justify-center gap-1">
                            <Button
                                size="small"
                                :label="locale === 'ar' ? 'إدارة' : 'Manage'"
                                severity="warn"
                                outlined
                                @click="openDetails(data)"
                                title="معاينة تفاصيل المرتجع وتوجيه البضاعة للرف أو المستودع"
                            >
                                <template #icon><Eye :size="13" class="me-1" /></template>
                            </Button>
                            <Button
                                size="small"
                                severity="secondary"
                                text
                                rounded
                                @click="openVoucherModal(data)"
                                title="طباعة سند المرتجع"
                            >
                                <template #icon><Printer :size="14" /></template>
                            </Button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══ DETAILS & STOCK DISPOSITION DIALOG (Ultra-Modern & Pharmacy Enhanced) ═══ -->
        <Dialog
            v-model:visible="showDetailsDialog"
            :header="isPharmacy ? (locale === 'ar' ? 'تفاصيل مرتجع الأدوية وتوجيه المخزون' : 'Pharmacy Return Details & Stock Routing') : (locale === 'ar' ? 'تفاصيل المرتجع وتوجيه المخزون' : 'Return Details & Stock Routing')"
            :style="{ width: '760px', maxWidth: '95vw' }"
            modal
            dismissableMask
            class="premium-detail-dialog"
        >
            <div class="dialog-body" v-if="selectedReturnOrder">
                <!-- Info Banner Header Card -->
                <div class="detail-header-card">
                    <div class="detail-header-top">
                        <div class="detail-invoice-icon" :class="{ 'pharmacy-theme': isPharmacy }" style="background: linear-gradient(135deg, #f59e0b, #d97706); box-shadow: 0 6px 14px -3px rgba(245, 158, 11, 0.35);">
                            <component :is="isPharmacy ? Pill : RotateCcw" :size="24" />
                        </div>
                        <div class="detail-invoice-info">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="detail-invoice-no font-mono font-bold">{{ selectedReturnOrder.orderNumber }}</span>
                                <span v-if="isPharmacy" class="pharmacy-badge-tag">
                                    <Sparkles :size="12" />
                                    <span>{{ locale === 'ar' ? 'مرتجع دوائي' : 'Pharma Return' }}</span>
                                </span>
                            </div>
                            <div class="detail-invoice-meta">
                                <span class="meta-pill">
                                    <User :size="13" />
                                    <span>{{ locale === 'ar' ? 'الكاشير:' : 'Cashier:' }} {{ selectedReturnOrder.cashier || (locale === 'ar' ? 'عام' : 'General') }}</span>
                                </span>
                                <span class="meta-pill">
                                    <Calendar :size="13" />
                                    <span class="font-mono">{{ formatDate(selectedReturnOrder.date) }}</span>
                                </span>
                            </div>
                        </div>
                        <div class="p-2.5 px-4 rounded-xl bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200/90 dark:border-rose-800/80 text-end ms-auto">
                            <span class="text-[11px] font-bold text-surface-500 block">{{ locale === 'ar' ? 'إجمالي المسترد:' : 'Total Refund:' }}</span>
                            <span class="text-base font-black font-mono text-rose-600 dark:text-rose-400">
                                {{ formatCurrency(getOrderRefundTotal(selectedReturnOrder)) }}
                            </span>
                        </div>
                    </div>
                </div>

                <!-- Stock Destination Guidance Banner -->
                <div class="routing-guide-banner">
                    <div class="flex items-center justify-between gap-2 mb-2">
                        <span class="font-bold text-xs flex items-center gap-1.5 text-surface-700 dark:text-surface-200">
                            <Info :size="15" class="text-amber-500 flex-shrink-0" />
                            <span>{{ locale === 'ar' ? 'دليل توجيه المخزون السريع (أين توجه البضاعة المسترجعة؟):' : 'Quick Stock Routing Guide (Where To Send Returned Stock):' }}</span>
                        </span>
                        <button
                            type="button"
                            class="text-xs text-primary-600 dark:text-primary-400 hover:underline flex items-center gap-1 font-bold cursor-pointer transition-colors"
                            @click="showHelp = true"
                        >
                            <HelpCircle :size="13" />
                            <span>{{ locale === 'ar' ? 'عرض الشرح والتعليمات الكاملة' : 'View Full Guide' }}</span>
                        </button>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div class="routing-guide-card guide-shelf">
                            <div class="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400 mb-1">
                                <Store :size="13" />
                                <span>{{ locale === 'ar' ? '🏪 الرف (للبيع الفوري)' : '🏪 Shelf (Immediate Resale)' }}</span>
                            </div>
                            <p class="text-surface-600 dark:text-surface-400 text-[11px] leading-relaxed m-0">
                                {{ locale === 'ar' ? 'مفتوح لك مثلاً لو العميل أخذ الصنف بالخطأ وأرجعه فوراً سليم، ليعود للرف مباشرة للبيع.' : 'Taken by mistake or in mint condition; goes right back to sales shelf for resale.' }}
                            </p>
                        </div>
                        <div class="routing-guide-card guide-wh">
                            <div class="flex items-center gap-1.5 font-bold text-blue-700 dark:text-blue-400 mb-1">
                                <Archive :size="13" />
                                <span>{{ locale === 'ar' ? '📦 المستودع (المخزن)' : '📦 Warehouse (Storage)' }}</span>
                            </div>
                            <p class="text-surface-600 dark:text-surface-400 text-[11px] leading-relaxed m-0">
                                {{ locale === 'ar' ? 'لو خلاص مش عايزين نرجعها الرف، أو الرف ممتلئ، أو لحفظها بالمخزن أو إعادتها للمورد.' : 'Excess stock, shelf is full, or held in back warehouse to return to supplier.' }}
                            </p>
                        </div>
                        <div class="routing-guide-card guide-damage">
                            <div class="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-400 mb-1">
                                <Trash2 :size="13" />
                                <span>{{ locale === 'ar' ? '🗑️ تالف (إعدام وهالك)' : '🗑️ Damaged (Scrap)' }}</span>
                            </div>
                            <p class="text-surface-600 dark:text-surface-400 text-[11px] leading-relaxed m-0">
                                {{ locale === 'ar' ? 'لو السلعة تالفة أو مكسورة أو منتهية الصلاحية؛ تسجل في التوالف ولا تعود للبيع.' : 'Broken, opened, defective, or expired; logged as shrinkage, not for sale.' }}
                            </p>
                        </div>
                    </div>
                </div>

                <!-- Returned Items List & Actions -->
                <div class="items-section-wrap">
                    <div class="detail-section-title">
                        <Package :size="16" class="text-primary-500" />
                        <span>{{ isPharmacy ? (locale === 'ar' ? 'الأدوية المسترجعة وتحديد وجهة التخزين أو الإعدام:' : 'Returned Medication & Storage/Disposal Routing:') : (locale === 'ar' ? 'الأصناف المسترجعة وتحديد وجهة التخزين:' : 'Returned Items & Stock Routing:') }}</span>
                    </div>

                    <div class="space-y-3">
                        <div
                            v-for="item in getOrderReturnedItems(selectedReturnOrder)"
                            :key="item.id"
                            class="p-3.5 rounded-xl border border-surface-200 dark:border-surface-800 bg-surface-0 dark:bg-surface-900 flex flex-col gap-3 transition-all hover:border-surface-300"
                        >
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <div class="flex items-center gap-2">
                                        <span class="font-bold text-sm text-surface-900 dark:text-surface-100">{{ item.name }}</span>
                                        <span v-if="isPharmacy && item.batchNumber" class="text-[11px] font-mono px-1.5 py-0.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-600">
                                            {{ locale === 'ar' ? 'تشغيلة:' : 'Batch:' }} {{ item.batchNumber }}
                                        </span>
                                    </div>
                                    <span class="text-xs text-surface-500 block mt-0.5">
                                        {{ locale === 'ar' ? `الكمية المباعة: ${item.quantity}` : `Sold Qty: ${item.quantity}` }} · <strong class="text-rose-600 font-bold font-mono">{{ locale === 'ar' ? `الكمية المرتجعة: ${item.returnedQuantity}` : `Returned Qty: ${item.returnedQuantity}` }}</strong>
                                    </span>
                                </div>
                                <span class="font-mono font-black text-sm text-surface-900 dark:text-surface-100">
                                    {{ formatCurrency((item.price || 0) * (item.returnedQuantity || 0)) }}
                                </span>
                            </div>

                            <!-- Disposition Destination Selector & Explanation -->
                            <div class="flex flex-col gap-2 pt-2 border-t border-surface-100 dark:border-surface-800" v-if="actionStates[item.id]">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                    <div class="flex items-center gap-1.5 flex-wrap">
                                        <span class="text-xs font-semibold text-surface-600 dark:text-surface-400">{{ locale === 'ar' ? 'وجهة الصنف:' : 'Item Destination:' }}</span>
                                        <button
                                            type="button"
                                            class="action-pill-btn cursor-pointer"
                                            :class="actionStates[item.id].action === 'shelf' ? 'active-shelf' : ''"
                                            @click="actionStates[item.id].action = 'shelf'"
                                        >
                                            <Store :size="13" />
                                            <span>{{ locale === 'ar' ? '🏪 الرف (للبيع)' : '🏪 Store Shelf' }}</span>
                                        </button>
                                        <button
                                            type="button"
                                            class="action-pill-btn cursor-pointer"
                                            :class="actionStates[item.id].action === 'warehouse' ? 'active-wh' : ''"
                                            @click="actionStates[item.id].action = 'warehouse'"
                                        >
                                            <Archive :size="13" />
                                            <span>{{ locale === 'ar' ? '📦 المستودع' : '📦 Warehouse' }}</span>
                                        </button>
                                        <button
                                            type="button"
                                            class="action-pill-btn cursor-pointer"
                                            :class="actionStates[item.id].action === 'damaged' ? 'active-damage' : ''"
                                            @click="actionStates[item.id].action = 'damaged'"
                                        >
                                            <Trash2 :size="13" />
                                            <span>{{ isPharmacy ? (locale === 'ar' ? '🗑️ إعدام دوائي (تالف)' : '🗑️ Pharma Disposal') : (locale === 'ar' ? '🗑️ تالف (إعدام)' : '🗑️ Damaged / Discard') }}</span>
                                        </button>
                                    </div>

                                    <Button
                                        size="small"
                                        :label="actionStates[item.id].isApplied ? (locale === 'ar' ? 'تم التوجيه بنجاح' : 'Routed Successfully') : (locale === 'ar' ? 'تطبيق التوجيه' : 'Apply Routing')"
                                        :severity="actionStates[item.id].isApplied ? 'success' : 'primary'"
                                        :loading="actionStates[item.id].loading"
                                        :disabled="actionStates[item.id].isApplied"
                                        @click="applyItemStockAction(item)"
                                    >
                                        <template #icon>
                                            <CheckCircle2 v-if="actionStates[item.id].isApplied" :size="14" class="me-1" />
                                            <ArrowRightLeft v-else :size="14" class="me-1" />
                                        </template>
                                    </Button>
                                </div>

                                <!-- Dynamic Contextual Help Hint for Selected Action -->
                                <div class="destination-hint-box" :class="'hint-' + actionStates[item.id].action">
                                    <span v-if="actionStates[item.id].action === 'shelf'">
                                        {{ locale === 'ar' ? '🏪 سيبقى الصنف في رصيد الرف ومتاحاً فوراً للبيع للكاشير (مثال: أُخذ بالخطأ وأُرجع سليماً بحالته الأصلية).' : '🏪 Item stays in store shelf stock and is immediately ready for resale (e.g. taken by mistake and returned pristine).' }}
                                    </span>
                                    <span v-else-if="actionStates[item.id].action === 'warehouse'">
                                        {{ locale === 'ar' ? '📦 سيتم نقل الصنف آلياً إلى المستودع الخلفي (إذا كنت لا تريد إبقاءه على الرف، أو الرف ممتلئ، أو لإعادته للمورد).' : '📦 Item will be transferred to back warehouse (if you don\'t want it on shelf, shelf is full, or returning to supplier).' }}
                                    </span>
                                    <span v-else-if="actionStates[item.id].action === 'damaged'">
                                        {{ locale === 'ar' ? '🗑️ سيتم ترحيل الصنف لسجل التوالف وإثباته كخسارة/هالك ولن يعود للرصيد القابل للبيع نهائياً (للأصناف المعيبة أو المنتهية).' : '🗑️ Item will be logged into Damages/Scrap as business loss and will NOT return to active sales inventory.' }}
                                    </span>
                                </div>

                                <!-- Warehouse Batch Selection Panel -->
                                <div v-if="actionStates[item.id].action === 'warehouse' && !actionStates[item.id].isApplied" class="warehouse-batch-panel">
                                    <div class="flex items-center justify-between gap-2 flex-wrap mb-0.5">
                                        <span class="text-xs font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                                            <Archive :size="13" />
                                            <span>{{ locale === 'ar' ? 'تشغيلة الترجيع للمستودع (Batch):' : 'Return Batch To Warehouse:' }}</span>
                                        </span>
                                        <span v-if="item.batchNumber" class="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-200">
                                            {{ locale === 'ar' ? 'تشغيلة الفاتورة الأصلية:' : 'Original Invoice Batch:' }} {{ item.batchNumber }}
                                        </span>
                                    </div>

                                    <div class="flex items-center gap-2 flex-wrap">
                                        <select
                                            v-model="actionStates[item.id].selectedBatchId"
                                            class="warehouse-batch-select flex-1 min-w-[240px]"
                                        >
                                            <option :value="null">{{ locale === 'ar' ? '🔄 نقل تلقائي حسب أقدمية التشغيلات (FIFO)' : '🔄 Automatic Transfer (FIFO)' }}</option>
                                            <option
                                                v-for="b in getItemBatches(item)"
                                                :key="b.id"
                                                :value="b.id"
                                            >
                                                {{ b.batchNumber || ('تشغيلة #' + b.id) }} — [{{ b.location === 'StoreShelf' ? (locale === 'ar' ? 'الرف' : 'Shelf') : (locale === 'ar' ? 'المستودع' : 'WH') }}] (رصيد: {{ b.quantity }}{{ b.expiryDate ? ' | ينتهي: ' + formatDate(b.expiryDate) : '' }})
                                            </option>
                                        </select>
                                    </div>
                                    <span v-if="getItemBatches(item).length === 0" class="text-[11px] text-surface-500 mt-0.5 block">
                                        {{ locale === 'ar' ? '💡 سيتم إنشاء تشغيلة مرتجع جديدة بالمستودع آلياً (RETURNED-WH).' : '💡 A new return batch will be created in warehouse automatically.' }}
                                    </span>
                                </div>

                                <!-- Damage Reason Selector when damaged is chosen -->
                                <div v-if="actionStates[item.id].action === 'damaged' && !actionStates[item.id].isApplied" class="damage-reason-panel">
                                    <span class="text-xs font-semibold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                                        <AlertCircle :size="13" />
                                        {{ locale === 'ar' ? 'سبب التلف / الإعدام:' : 'Damage / Disposal Reason:' }}
                                    </span>
                                    <select
                                        v-model="actionStates[item.id].damageReason"
                                        class="damage-reason-select"
                                    >
                                        <option value="تالف / مكسور">{{ locale === 'ar' ? 'تالف / مكسور' : 'Broken / Damaged' }}</option>
                                        <option value="عيب مصنعي">{{ locale === 'ar' ? 'عيب مصنعي' : 'Manufacturing Defect' }}</option>
                                        <option value="عبوة مفتوحة أو تالفة">{{ locale === 'ar' ? 'عبوة مفتوحة أو تالفة' : 'Opened / Unsealed Package' }}</option>
                                        <option value="منتهي الصلاحية">{{ locale === 'ar' ? 'منتهي الصلاحية' : 'Expired Product' }}</option>
                                        <option value="سوء تخزين / تبريد">{{ locale === 'ar' ? 'سوء تخزين / تلف تبريد' : 'Storage / Cold-Chain Failure' }}</option>
                                        <option value="سبب آخر">{{ locale === 'ar' ? 'سبب آخر (تحديد)...' : 'Other Reason...' }}</option>
                                    </select>
                                    <InputText
                                        v-if="actionStates[item.id].damageReason === 'سبب آخر'"
                                        v-model="actionStates[item.id].customDamageReason"
                                        size="small"
                                        :placeholder="locale === 'ar' ? 'اكتب سبب التلف بالتفصيل...' : 'Specify damage reason...'"
                                        class="text-xs flex-1 min-w-[180px]"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="dialog-footer-custom">
                    <Button
                        :label="locale === 'ar' ? 'طباعة سند الإرجاع' : 'Print Return Voucher'"
                        severity="primary"
                        @click="openVoucherModal(selectedReturnOrder); showDetailsDialog = false;"
                    >
                        <template #icon><Printer :size="15" class="me-1.5" /></template>
                    </Button>
                    <Button :label="$t('common.close')" severity="secondary" outlined @click="showDetailsDialog = false" class="ms-auto" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ RETURN VOUCHER PRINT MODAL ═══ -->
        <Dialog
            v-model:visible="showVoucherModal"
            :header="locale === 'ar' ? 'سند استرجاع مبيعات' : 'Sales Return Voucher'"
            :style="{ width: '420px' }"
            modal
            dismissableMask
        >
            <div class="receipt-printable-area" v-if="voucherOrder">
                <div class="receipt-header">
                    <h2 class="receipt-store-name">{{ posStore.settings.storeName || (locale === 'ar' ? 'نقطة البيع' : 'POS System') }}</h2>
                    <p class="receipt-subtitle text-rose-600 font-bold">{{ locale === 'ar' ? 'سند استرجاع مبيعات (مرتجع)' : 'Sales Return Receipt' }}</p>
                    <div class="receipt-meta-grid">
                        <div class="meta-item">
                            <span class="meta-label">{{ locale === 'ar' ? 'رقم الفاتورة:' : 'Invoice #:' }}</span>
                            <span class="meta-val font-mono font-bold">{{ voucherOrder.orderNumber }}</span>
                        </div>
                        <div class="meta-item">
                            <span class="meta-label">{{ locale === 'ar' ? 'التاريخ:' : 'Date:' }}</span>
                            <span class="meta-val font-mono">{{ formatDate(voucherOrder.date) }}</span>
                        </div>
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <!-- Returned Items Table -->
                <table class="receipt-items-table">
                    <thead>
                        <tr>
                            <th class="col-item">{{ locale === 'ar' ? 'الصنف المسترجع' : 'Returned Item' }}</th>
                            <th class="col-qty">{{ locale === 'ar' ? 'الكمية' : 'Qty' }}</th>
                            <th class="col-price">{{ locale === 'ar' ? 'السعر' : 'Price' }}</th>
                            <th class="col-total">{{ locale === 'ar' ? 'المسترد' : 'Refund' }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in getOrderReturnedItems(voucherOrder)" :key="item.id">
                            <td class="col-item"><span class="item-name">{{ item.name }}</span></td>
                            <td class="col-qty font-mono">{{ item.returnedQuantity }}</td>
                            <td class="col-price font-mono">{{ (item.price || 0).toFixed(2) }}</td>
                            <td class="col-total font-mono font-bold">{{ ((item.price || 0) * (item.returnedQuantity || 0)).toFixed(2) }}</td>
                        </tr>
                    </tbody>
                </table>

                <div class="receipt-divider"></div>

                <!-- Financial Totals -->
                <div class="receipt-summary-box">
                    <div class="summary-line grand-total text-rose-600">
                        <span>{{ locale === 'ar' ? 'إجمالي المبلغ المسترد:' : 'Total Refund Amount:' }}</span>
                        <span class="grand-total-val font-mono">{{ formatCurrency(getOrderRefundTotal(voucherOrder)) }}</span>
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <!-- Payment Method -->
                <div class="receipt-footer">
                    <div class="payment-badge-wrap">
                        <span class="payment-label">{{ locale === 'ar' ? 'طريقة الاسترداد:' : 'Refund Method:' }}</span>
                        <span class="payment-badge">{{ getPaymentMethodLabel(voucherOrder.paymentMethod, voucherOrder) }}</span>
                    </div>
                    <p class="receipt-thanks">{{ locale === 'ar' ? 'سند مرتجع معتمد للنظام المحاسبي' : 'Official Return Voucher - Accounting Verified' }}</p>
                </div>
            </div>

            <template #footer>
                <div class="flex gap-2 justify-between w-full no-print">
                    <Button :label="$t('common.close')" outlined severity="secondary" @click="showVoucherModal = false" class="flex-1" />
                    <Button :label="locale === 'ar' ? 'طباعة السند' : 'Print Voucher'" severity="primary" @click="printVoucher" class="flex-1">
                        <template #icon><Printer :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
.returns-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

.returns-header {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    padding: 1rem 1.5rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.dark .returns-header {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.header-icon-wrap {
    width: 44px;
    height: 44px;
    border-radius: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fef3c7;
    border: 1px solid #fde68a;
}
.dark .header-icon-wrap {
    background: rgba(245, 158, 11, 0.15);
    border-color: rgba(245, 158, 11, 0.3);
}

.returns-title {
    font-size: 1.25rem;
    font-weight: 850;
    color: var(--p-surface-900);
    margin: 0;
}
.dark .returns-title { color: var(--p-surface-50); }

.returns-subtitle {
    font-size: 0.8rem;
    color: var(--p-surface-500);
    margin: 0.15rem 0 0;
}

/* ── KPI Grid ── */
.returns-kpi-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
}

.returns-kpi-card {
    position: relative;
    overflow: hidden;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    padding: 1rem 1.25rem;
    display: flex;
    align-items: center;
    gap: 1rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.dark .returns-kpi-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.kpi-icon-circle {
    width: 44px;
    height: 44px;
    border-radius: 0.75rem;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}
.kpi-icon-circle.amber { background: #fef3c7; color: #d97706; }
.kpi-icon-circle.red { background: #fee2e2; color: #dc2626; }
.kpi-icon-circle.blue { background: #dbeafe; color: #2563eb; }
.kpi-icon-circle.emerald { background: #d1fae5; color: #059669; }

.dark .kpi-icon-circle.amber { background: rgba(245, 158, 11, 0.15); color: #fbbf24; }
.dark .kpi-icon-circle.red { background: rgba(239, 68, 68, 0.15); color: #f87171; }
.dark .kpi-icon-circle.blue { background: rgba(59, 130, 246, 0.15); color: #60a5fa; }
.dark .kpi-icon-circle.emerald { background: rgba(16, 185, 129, 0.15); color: #34d399; }

.kpi-body {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
}

.kpi-value {
    font-size: 1.25rem;
    font-weight: 850;
    color: var(--p-surface-900);
    line-height: 1.2;
}
.dark .kpi-value { color: var(--p-surface-50); }

.kpi-label {
    font-size: 0.75rem;
    color: var(--p-surface-500);
    font-weight: 600;
}

.kpi-accent {
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 3px;
}
.kpi-accent.amber { background: #f59e0b; }
.kpi-accent.red { background: #ef4444; }
.kpi-accent.blue { background: #3b82f6; }
.kpi-accent.emerald { background: #10b981; }

/* ── Main Returns Card ── */
.returns-main-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    padding: 1.25rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}
.dark .returns-main-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.returns-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    flex-wrap: wrap;
    margin-bottom: 1.25rem;
}

.status-filter-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 0.85rem;
    border-radius: 0.5rem;
    font-size: 0.8rem;
    font-weight: 700;
    background: var(--p-surface-100);
    color: var(--p-surface-700);
    border: 1px solid var(--p-surface-200);
    cursor: pointer;
    transition: all 0.2s ease;
}
.dark .status-filter-btn {
    background: var(--p-surface-800);
    color: var(--p-surface-300);
    border-color: var(--p-surface-700);
}
.status-filter-btn.active {
    background: #f59e0b;
    color: #ffffff;
    border-color: #d97706;
}
.status-filter-btn .badge {
    font-size: 0.7rem;
    padding: 0.1rem 0.4rem;
    border-radius: 9999px;
    background: rgba(0, 0, 0, 0.1);
}
.status-filter-btn.active .badge {
    background: rgba(255, 255, 255, 0.25);
}

/* ── Tags & Badges ── */
.returned-item-tag {
    display: inline-block;
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
    font-size: 0.725rem;
    background: #fef2f2;
    color: #991b1b;
    border: 1px solid #fecaca;
}
.dark .returned-item-tag {
    background: rgba(239, 68, 68, 0.15);
    color: #fca5a5;
    border-color: rgba(239, 68, 68, 0.3);
}

.payment-method-chip {
    display: inline-block;
    padding: 0.2rem 0.5rem;
    border-radius: 6px;
    font-size: 0.725rem;
    font-weight: 700;
    background: var(--p-surface-100);
    color: var(--p-surface-800);
    border: 1px solid var(--p-surface-200);
}
.dark .payment-method-chip {
    background: var(--p-surface-800);
    color: var(--p-surface-200);
    border-color: var(--p-surface-700);
}

.status-tag {
    display: inline-block;
    padding: 0.2rem 0.6rem;
    border-radius: 9999px;
    font-size: 0.725rem;
    font-weight: 800;
}
.status-tag.tag-danger {
    background: #fee2e2;
    color: #991b1b;
    border: 1px solid #fca5a5;
}
.status-tag.tag-warning {
    background: #fef3c7;
    color: #92400e;
    border: 1px solid #fcd34d;
}

/* ── Action Pill Buttons in Dialog ── */
.action-pill-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.3rem 0.65rem;
    border-radius: 6px;
    font-size: 0.725rem;
    font-weight: 700;
    background: var(--p-surface-100);
    color: var(--p-surface-700);
    border: 1px solid var(--p-surface-200);
    cursor: pointer;
    transition: all 0.2s ease;
}
.dark .action-pill-btn {
    background: var(--p-surface-800);
    color: var(--p-surface-300);
    border-color: var(--p-surface-700);
}
.action-pill-btn.active-shelf {
    background: #10b981;
    color: white;
    border-color: #059669;
}
.action-pill-btn.active-wh {
    background: #3b82f6;
    color: white;
    border-color: #2563eb;
}
.action-pill-btn.active-damage {
    background: #ef4444;
    color: white;
    border-color: #dc2626;
}

/* ─── Detail Dialog Styles in ReturnsView ─── */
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
    color: white;
    flex-shrink: 0;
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
}
.dark .detail-invoice-no { color: var(--p-surface-50); }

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

.items-section-wrap {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
    margin-top: 0.5rem;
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

.dialog-footer-custom {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    gap: 0.75rem;
}

/* ─── Routing Guidance Banner & Cards ─── */
.routing-guide-banner {
    padding: 0.85rem 1rem;
    border-radius: 0.875rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-200);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.02);
}
.dark .routing-guide-banner {
    background: var(--p-surface-950);
    border-color: var(--p-surface-800);
}

.routing-guide-card {
    padding: 0.65rem 0.75rem;
    border-radius: 0.625rem;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    transition: all 0.2s ease;
}
.routing-guide-card.guide-shelf {
    background: rgba(16, 185, 129, 0.08);
    border: 1px solid rgba(16, 185, 129, 0.25);
}
.dark .routing-guide-card.guide-shelf {
    background: rgba(16, 185, 129, 0.15);
    border-color: rgba(16, 185, 129, 0.35);
}

.routing-guide-card.guide-wh {
    background: rgba(59, 130, 246, 0.08);
    border: 1px solid rgba(59, 130, 246, 0.25);
}
.dark .routing-guide-card.guide-wh {
    background: rgba(59, 130, 246, 0.15);
    border-color: rgba(59, 130, 246, 0.35);
}

.routing-guide-card.guide-damage {
    background: rgba(239, 68, 68, 0.08);
    border: 1px solid rgba(239, 68, 68, 0.25);
}
.dark .routing-guide-card.guide-damage {
    background: rgba(239, 68, 68, 0.15);
    border-color: rgba(239, 68, 68, 0.35);
}

/* ─── Destination Contextual Hint Box ─── */
.destination-hint-box {
    padding: 0.45rem 0.75rem;
    border-radius: 0.5rem;
    font-size: 0.725rem;
    font-weight: 600;
    line-height: 1.45;
    transition: all 0.2s ease;
}
.destination-hint-box.hint-shelf {
    background: rgba(16, 185, 129, 0.09);
    color: #047857;
    border: 1px solid rgba(16, 185, 129, 0.25);
}
.dark .destination-hint-box.hint-shelf {
    background: rgba(16, 185, 129, 0.18);
    color: #6ee7b7;
    border-color: rgba(16, 185, 129, 0.35);
}

.destination-hint-box.hint-warehouse {
    background: rgba(59, 130, 246, 0.09);
    color: #1d4ed8;
    border: 1px solid rgba(59, 130, 246, 0.25);
}
.dark .destination-hint-box.hint-warehouse {
    background: rgba(59, 130, 246, 0.18);
    color: #93c5fd;
    border-color: rgba(59, 130, 246, 0.35);
}

.destination-hint-box.hint-damaged {
    background: rgba(239, 68, 68, 0.09);
    color: #b91c1c;
    border: 1px solid rgba(239, 68, 68, 0.25);
}
.dark .destination-hint-box.hint-damaged {
    background: rgba(239, 68, 68, 0.18);
    color: #fca5a5;
    border-color: rgba(239, 68, 68, 0.35);
}

/* ─── Damage Reason Panel ─── */
.damage-reason-panel {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    background: rgba(239, 68, 68, 0.05);
    border: 1px dashed rgba(239, 68, 68, 0.3);
}
.dark .damage-reason-panel {
    background: rgba(239, 68, 68, 0.1);
    border-color: rgba(239, 68, 68, 0.35);
}

.damage-reason-select {
    font-size: 0.75rem;
    padding: 0.3rem 0.6rem;
    border-radius: 0.375rem;
    border: 1px solid var(--p-surface-300);
    background-color: var(--p-surface-0);
    color: var(--p-surface-800);
    cursor: pointer;
    outline: none;
    transition: all 0.2s;
}
.dark .damage-reason-select {
    background-color: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-100);
}
.damage-reason-select:focus {
    border-color: #ef4444;
    box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.2);
}

/* ─── Warehouse Batch Selection Panel ─── */
.warehouse-batch-panel {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 0.55rem 0.85rem;
    border-radius: 0.5rem;
    background: rgba(59, 130, 246, 0.05);
    border: 1px dashed rgba(59, 130, 246, 0.35);
}
.dark .warehouse-batch-panel {
    background: rgba(59, 130, 246, 0.1);
    border-color: rgba(59, 130, 246, 0.4);
}

.warehouse-batch-select {
    font-size: 0.75rem;
    padding: 0.35rem 0.65rem;
    border-radius: 0.375rem;
    border: 1px solid var(--p-surface-300);
    background-color: var(--p-surface-0);
    color: var(--p-surface-800);
    cursor: pointer;
    outline: none;
    transition: all 0.2s;
}
.dark .warehouse-batch-select {
    background-color: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-100);
}
.warehouse-batch-select:focus {
    border-color: #3b82f6;
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.2);
}

@media (max-width: 1024px) {
    .returns-kpi-grid {
        grid-template-columns: repeat(2, 1fr);
    }
}

@media (max-width: 640px) {
    .returns-kpi-grid {
        grid-template-columns: 1fr;
    }
    .returns-toolbar {
        flex-direction: column;
        align-items: stretch;
    }
}
</style>
