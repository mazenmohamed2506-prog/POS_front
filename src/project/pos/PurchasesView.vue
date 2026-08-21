<script setup>
import { ref, onMounted, computed } from "vue";
import { usePurchaseStore } from "@/stores/pos/purchaseStore";
import { useProductStore } from "@/stores/pos/productStore";
import { useSupplierStore } from "@/stores/pos/supplierStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
    Receipt, Plus, Trash2, Eye, Search, HelpCircle,
    ShoppingBag, Hash, Calendar, Package,
    Layers, CheckCircle2, DollarSign, Truck,
    ClipboardList, CreditCard, RefreshCw
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const purchaseStore = usePurchaseStore();
const productStore = useProductStore();
const supplierStore = useSupplierStore();
const toastStore = useToastStore();

// ── Help Drawer ──
const showHelp = ref(false);
const purchasesHelpSections = [
    {
        title: 'إصدار وتعديل فواتير المشتريات',
        icon: Receipt,
        color: '#dbeafe',
        iconColor: '#2563eb',
        steps: [
            { title: 'اختيار المورد والرقم المرجعي', desc: 'تحديد المورد المسجل وإدخال رقم فاتورة الشراء الواردة منه.' },
            { title: 'إضافة أصناف البضائع', desc: 'إدراج المنتجات وتحديد كمية الشراء وسعر التكلفة لكل صنف.' },
            { title: 'احتساب الضريبة والخصم', desc: 'تطبيق ضريبة القيمة المضافة والخصومات الممنوحة من المورد.' },
        ]
    },
    {
        title: 'طرق السداد والمستحقات',
        icon: CreditCard,
        color: '#d1fae5',
        iconColor: '#059669',
        steps: [
            { title: 'تحديد طريقة الدفع', desc: 'اختيار السداد (نقدي، تحويل بنكي، أو آجل على حساب المورد).' },
            { title: 'تحديث المخزون الفوري', desc: 'اعتماد الفاتورة يضيف البضائع فوراً لرصيد المستودع الرئيسي.' },
        ]
    }
];
const purchasesHelpTips = [
    'تأكد من مطابقة سعر التكلفة مع الفاتورة الضريبية الورقية للمورد.',
    'في حالة الدفع الآجل، يتم تسجيل المتبقي تلقائياً كمديونية للمورد في كشف الحساب.',
];

const showPurchaseDialog = ref(false);
const showDetailDialog = ref(false);
const selectedPurchase = ref(null);
const searchQuery = ref("");

const commonProductKeywords = {
    'شيبسي': 'CHIP',
    'شيبس': 'CHIP',
    'كرانشي': 'CRNC',
    'دوريتوس': 'DOR',
    'بيبسي': 'PEPS',
    'كوكاكولا': 'COLA',
    'كولا': 'COLA',
    'سبرايت': 'SPRT',
    'فانتا': 'FANT',
    'شاي': 'TEA',
    'قهوة': 'COF',
    'بن': 'COF',
    'نسكافيه': 'NESC',
    'حليب': 'MILK',
    'لبن': 'MILK',
    'زبادي': 'YGT',
    'جبنة': 'CHZ',
    'جبن': 'CHZ',
    'زبدة': 'BTR',
    'قشطة': 'CRM',
    'أرز': 'RICE',
    'رز': 'RICE',
    'سكر': 'SUG',
    'زيت': 'OIL',
    'سمن': 'GHEE',
    'سمنة': 'GHEE',
    'مكرونة': 'PAST',
    'صلصة': 'SAUC',
    'طماطم': 'TOMA',
    'تونة': 'TUNA',
    'مياه': 'WTR',
    'ماء': 'WTR',
    'عصير': 'JUIC',
    'بسكويت': 'BISC',
    'بسكوت': 'BISC',
    'شوكولاتة': 'CHOC',
    'شوكولاته': 'CHOC',
    'كيك': 'CAKE',
    'خبز': 'BRED',
    'عيش': 'BRED',
    'دجاج': 'CHIK',
    'فراخ': 'CHIK',
    'لحم': 'MEAT',
    'لحمة': 'MEAT',
    'صابون': 'SOAP',
    'شامبو': 'SHMP',
    'معجون': 'PSTE',
    'مناديل': 'TISS',
    'كلور': 'CLOR',
    'مسحوق': 'DETG'
};

const arabicToLatinMap = {
    'أ': 'A', 'إ': 'E', 'آ': 'A', 'ا': 'A', 'ء': 'A', 'ئ': 'E', 'ؤ': 'O',
    'ب': 'B', 'ت': 'T', 'ة': 'H', 'ث': 'TH', 'ج': 'J', 'ح': 'H', 'خ': 'KH',
    'د': 'D', 'ذ': 'Z', 'ر': 'R', 'ز': 'Z', 'س': 'S', 'ش': 'SH', 'ص': 'S',
    'ض': 'D', 'ط': 'T', 'ظ': 'Z', 'ع': 'A', 'غ': 'GH', 'ف': 'F', 'ق': 'K',
    'ك': 'K', 'ل': 'L', 'م': 'M', 'ن': 'N', 'ه': 'H', 'و': 'O', 'ي': 'I', 'ى': 'A'
};

const transliterateArabic = (text = "") => {
    return text.split('').map(char => arabicToLatinMap[char] || char).join('');
};

const getProductNamePrefix = (name = "") => {
    if (!name || !name.trim()) return "PRD";
    
    const rawWords = name.trim().split(/\s+/).filter(Boolean);
    
    for (const word of rawWords) {
        const cleanWord = word.replace(/[^\u0600-\u06FFa-zA-Z]/g, '');
        const strippedWord = cleanWord.startsWith('ال') && cleanWord.length > 3 ? cleanWord.slice(2) : cleanWord;
        if (commonProductKeywords[cleanWord]) {
            return commonProductKeywords[cleanWord];
        }
        if (commonProductKeywords[strippedWord]) {
            return commonProductKeywords[strippedWord];
        }
    }
    
    let clean = transliterateArabic(name.trim());
    clean = clean.replace(/[^a-zA-Z0-9\s]/g, " ").trim();
    const words = clean.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
        const p1 = words[0].slice(0, 3);
        const p2 = words[1].slice(0, 2);
        return (p1 + p2).toUpperCase();
    } else if (words.length === 1) {
        return words[0].slice(0, 4).toUpperCase();
    }
    return "PRD";
};

const formatDateToCompact = (d) => {
    if (!d) return "";
    const date = new Date(d);
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    const dd = String(date.getDate()).padStart(2, "0");
    return `${yyyy}${mm}${dd}`;
};

const generateBatchNumber = (product = null, expirationDate = null) => {
    let skuOrPrefix = "";
    if (typeof product === "object" && product !== null) {
        skuOrPrefix = product.sku || getProductNamePrefix(product.name);
    } else if (typeof product === "string" && product.trim()) {
        skuOrPrefix = product.trim();
    } else {
        skuOrPrefix = "SKU";
    }
    const expStr = expirationDate ? formatDateToCompact(expirationDate) : formatDateToCompact(new Date());
    return `${skuOrPrefix}-${expStr}`;
};

const onPurchaseItemExpChange = (item) => {
    if (item.expirationDate) {
        const product = productStore.products.find(p => p.id === item.productId);
        item.batchNumber = generateBatchNumber(product, item.expirationDate);
    } else {
        item.batchNumber = "";
    }
};

const handlePurchaseBatchClick = (item) => {
    if (!item.expirationDate) {
        toastStore.addWarningToast("يرجى إدخال تاريخ الصلاحية أولاً لتوليد رقم الدفعة.");
    }
};

const purchaseForm = ref({
    supplierId: null,
    paymentStatus: "UNPAID",
    paidAmount: 0,
    paymentMethod: "Cash",
    items: [{ categoryId: null, productId: null, productUnitId: null, qty: 1, cost: 0, batchNumber: "", expirationDate: null }],
});

const getFilteredProducts = (item) => {
    if (item.categoryId) {
        return productStore.products.filter(p => p.categoryId === item.categoryId);
    }
    return productStore.products;
};

const getProductUnits = (productId) => {
    if (!productId) return [];
    const p = productStore.products.find(x => x.id === productId);
    return p ? p.units || [] : [];
};

const getSelectedUnit = (item) => {
    if (!item.productId || !item.productUnitId) return null;
    const units = getProductUnits(item.productId);
    return units.find(u => u.id === item.productUnitId) || null;
};

const getBaseQuantity = (item) => {
    const unit = getSelectedUnit(item);
    if (!unit) return item.qty;
    return item.qty * (unit.factor || 1);
};

const onProductChange = (item) => {
    // Auto-select base unit when a product is chosen
    const units = getProductUnits(item.productId);
    if (units.length > 0) {
        const baseUnit = units.find(u => u.isBaseUnit || u.factor === 1) || units[0];
        item.productUnitId = baseUnit.id;
    } else {
        item.productUnitId = null;
    }
    if (item.expirationDate) {
        const product = productStore.products.find(p => p.id === item.productId);
        item.batchNumber = generateBatchNumber(product?.name, item.expirationDate);
    }
};

onMounted(() => {
    purchaseStore.fetchPurchases();
    productStore.fetchProducts();
    supplierStore.fetchSuppliers();
});

const filteredPurchases = computed(() => {
    const q = searchQuery.value.trim().toLowerCase();
    if (!q) return purchaseStore.purchases;
    return purchaseStore.purchases.filter((p) =>
        (p.purchaseNo && p.purchaseNo.toLowerCase().includes(q)) ||
        (p.supplier && p.supplier.toLowerCase().includes(q))
    );
});

const purchaseTotal = computed(() =>
    purchaseForm.value.items.reduce((sum, i) => sum + i.qty * i.cost, 0)
);

const getSelectedUnitName = (item) => {
    const unit = getSelectedUnit(item);
    return unit?.name || 'وحدة';
};

// ─── Summary Metrics ─────────────────────────────────────────────────────────

const totalPurchases = computed(() => purchaseStore.purchases.length);

const totalSpent = computed(() =>
    purchaseStore.purchases.reduce((sum, p) => sum + (p.total || 0), 0)
);

const totalItemsBought = computed(() =>
    purchaseStore.purchases.reduce((sum, p) => sum + (p.itemNo ?? p.items?.length ?? 0), 0)
);

const addPurchaseLine = () => {
    purchaseForm.value.items.push({ categoryId: null, productId: null, productUnitId: null, qty: 1, cost: 0, batchNumber: "", expirationDate: null });
};

const removePurchaseLine = (idx) => {
    purchaseForm.value.items.splice(idx, 1);
};

const openNewPurchase = () => {
    purchaseForm.value = {
        supplierId: null,
        paymentStatus: "UNPAID",
        paidAmount: 0,
        paymentMethod: "Cash",
        items: [{ categoryId: null, productId: null, productUnitId: null, qty: 1, cost: 0, batchNumber: "", expirationDate: null }],
    };
    showPurchaseDialog.value = true;
};

const savePurchase = async () => {
    // format items to match API schema
    const itemsPayload = purchaseForm.value.items.map(item => {
        let expDate = null;
        if (item.expirationDate) {
            const d = new Date(item.expirationDate);
            expDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T00:00:00Z`;
        }
        // Convert cost per selected unit to cost per base unit (piece)
        const unit = getSelectedUnit(item);
        const factor = unit?.factor || 1;
        const costPerBaseUnit = factor !== 1 ? (item.cost / factor) : item.cost;
        return {
            productId: item.productId,
            categoryId: item.categoryId || null,
            productUnitId: item.productUnitId || null,
            quantity: getBaseQuantity(item),
            originalReceivedQuantity: item.qty,
            costPrice: costPerBaseUnit,
            batchNumber: item.batchNumber || null,
            expirationDate: expDate
        };
    });

    const payload = {
        supplierId: purchaseForm.value.supplierId,
        totalAmount: purchaseTotal.value,
        paymentStatus: purchaseForm.value.paymentStatus,
        paidAmount: purchaseForm.value.paidAmount,
        paymentMethod: purchaseForm.value.paymentMethod,
        items: itemsPayload
    };

    await purchaseStore.addPurchase(payload);
    showPurchaseDialog.value = false;
};

const viewDetails = (purchase) => {
    selectedPurchase.value = purchase;
    showDetailDialog.value = true;
};

// ─── Record Payment for Purchase Invoice ───
const showPaymentDialog = ref(false);
const paymentInvoice = ref(null);
const paymentForm = ref({
    amount: 0,
    paymentMethod: "Cash",
    notes: ""
});
const isRecordingPayment = ref(false);

const openPaymentDialog = (purchase) => {
    paymentInvoice.value = purchase;
    const remaining = purchase.remainingAmount !== undefined 
        ? purchase.remainingAmount 
        : ((purchase.total || 0) - (purchase.paidAmount || 0));
    paymentForm.value = {
        amount: Math.max(0, remaining),
        paymentMethod: "Cash",
        notes: ""
    };
    showPaymentDialog.value = true;
};

const setFullRemainingPayment = () => {
    if (!paymentInvoice.value) return;
    const remaining = paymentInvoice.value.remainingAmount !== undefined 
        ? paymentInvoice.value.remainingAmount 
        : ((paymentInvoice.value.total || 0) - (paymentInvoice.value.paidAmount || 0));
    paymentForm.value.amount = Math.max(0, remaining);
};

const submitPayment = async () => {
    if (!paymentInvoice.value) return;
    const remaining = paymentInvoice.value.remainingAmount !== undefined 
        ? paymentInvoice.value.remainingAmount 
        : ((paymentInvoice.value.total || 0) - (paymentInvoice.value.paidAmount || 0));
    
    if (!paymentForm.value.amount || paymentForm.value.amount <= 0) {
        toastStore.addErrorToast("يرجى إدخال مبلغ سداد صحيح أكبر من الصفر");
        return;
    }
    if (paymentForm.value.amount > remaining) {
        toastStore.addErrorToast(`مبلغ السداد لا يمكن أن يتجاوز المتبقي (${formatCurrency(remaining)})`);
        return;
    }

    isRecordingPayment.value = true;
    try {
        await supplierStore.recordPayment({
            supplierId: paymentInvoice.value.supplierId,
            purchaseInvoiceId: paymentInvoice.value.id,
            amount: paymentForm.value.amount,
            paymentMethod: paymentForm.value.paymentMethod,
            notes: paymentForm.value.notes
        });
        
        showPaymentDialog.value = false;
        await purchaseStore.fetchPurchases();
        
        // If details dialog is currently open, refresh selectedPurchase
        if (showDetailDialog.value && selectedPurchase.value?.id === paymentInvoice.value.id) {
            const updated = purchaseStore.purchases.find(p => p.id === paymentInvoice.value.id);
            if (updated) {
                selectedPurchase.value = updated;
            }
        }
    } catch (err) {
        // handled in store
    } finally {
        isRecordingPayment.value = false;
    }
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("ar-EG", {
        year: "numeric", month: "short", day: "numeric",
        hour: "2-digit", minute: "2-digit",
    });
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat("ar-EG", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const getStatusConfig = (status) => {
    if (status === 'received') return { label: 'مستلم', class: 'status-success' };
    if (status === 'pending') return { label: 'معلق', class: 'status-warning' };
    if (status === 'cancelled') return { label: 'ملغي', class: 'status-danger' };
    return { label: status || '—', class: 'status-info' };
};

const getPaymentStatusConfig = (status) => {
    if (status === 'PAID') return { label: 'مدفوع', class: 'status-success' };
    if (status === 'PARTIALLY_PAID') return { label: 'مدفوع جزئياً', class: 'status-warning' };
    if (status === 'UNPAID') return { label: 'غير مدفوع', class: 'status-danger' };
    return { label: status || '—', class: 'status-info' };
};
</script>

<template>
    <div class="purchases-page">
        <!-- Header -->
        <div class="purchases-header">
            <div class="header-start">
                <div class="header-icon-wrap">
                    <Receipt :size="26" />
                </div>
                <div class="header-text">
                    <h1 class="purchases-title">{{ $t('purchases.title') }}</h1>
                    <p class="purchases-subtitle">{{ $t('purchases.subtitle') }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button class="help-icon-btn" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
                <Button :label="$t('purchases.newPurchase')" @click="openNewPurchase">
                    <template #icon><Plus :size="18" /></template>
                </Button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            page-title="فواتير المشتريات"
            page-subtitle="تسجيل مشتريات البضائع من الموردين وتحديث المخزون"
            :page-icon="Receipt"
            header-gradient="linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)"
            :sections="purchasesHelpSections"
            :tips="purchasesHelpTips"
        />

        <!-- Stats Cards -->
        <div class="purchases-stats-grid">
            <div class="stat-card">
                <div class="stat-icon-circle Purple">
                    <ClipboardList :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ totalPurchases }}</span>
                    <span class="stat-label">{{ $t('purchases.title') }}</span>
                </div>
                <div class="stat-accent Purple"></div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-circle green">
                    <DollarSign :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ formatCurrency(totalSpent) }}</span>
                    <span class="stat-label">{{ $t('nav.purchases') }}</span>
                </div>
                <div class="stat-accent green"></div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-circle orange">
                    <Package :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ totalItemsBought }}</span>
                    <span class="stat-label">{{ $t('inventory.inStock') }}</span>
                </div>
                <div class="stat-accent orange"></div>
            </div>
        </div>

        <!-- Table Container Card -->
        <div class="purchases-card">
            <!-- Filter Bar -->
            <div class="purchases-filter-bar">
                <div class="search-input-wrap">
                    <Search :size="16" class="search-icon" />
                    <InputText
                        v-model="searchQuery"
                        placeholder="ابحث برقم الفاتورة أو المورد..."
                        class="pr-10 pl-4 w-full search-input"
                        autocomplete="off"
                        size="small"
                    />
                </div>
            </div>

            <!-- Purchases Table -->
            <DataTable
                :value="filteredPurchases"
                :loading="purchaseStore.loading"
                paginator
                :rows="10"
                :rowsPerPageOptions="[10, 15, 25, 50]"
                emptyMessage="لا توجد فواتير مشتريات مطابقة"
                stripedRows
                removableSort
                class="purchases-table"
            >
                <Column field="purchaseNo" header="رقم الفاتورة" sortable style="width: 20%">
                    <template #body="{ data }">
                        <div class="inv-number-cell">
                            <div class="inv-number-icon">
                                <Receipt :size="14" />
                            </div>
                            <span class="inv-number-text">{{ data.purchaseNo }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="supplier" header="المورد والتاريخ" sortable style="width: 28%">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <div class="supplier-cell">
                                <Truck :size="13" class="supplier-icon" />
                                <span class="supplier-name font-bold text-xs">{{ data.supplier }}</span>
                            </div>
                            <span class="text-[11px] text-surface-500 mt-0.5">{{ formatDate(data.date) }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="total" header="الإجمالي والمدفوع" sortable style="width: 24%">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="total-cell font-mono font-bold">{{ formatCurrency(data.total) }}</span>
                            <div class="flex items-center gap-1.5 text-[11px] mt-0.5">
                                <span class="text-emerald-600 dark:text-emerald-400">مدفوع: {{ formatCurrency(data.paidAmount) }}</span>
                                <span v-if="data.remainingAmount > 0" class="text-rose-500 font-bold">متبقي: {{ formatCurrency(data.remainingAmount) }}</span>
                            </div>
                        </div>
                    </template>
                </Column>
                <Column field="paymentStatus" header="حالة الدفع" style="width: 18%">
                    <template #body="{ data }">
                        <span class="status-chip" :class="getPaymentStatusConfig(data.paymentStatus).class">
                            {{ getPaymentStatusConfig(data.paymentStatus).label }}
                        </span>
                    </template>
                </Column>
                <Column header="الإجراءات" style="width: 14%; text-align: center">
                    <template #body="{ data }">
                        <div class="flex items-center justify-center gap-1.5">
                            <button
                                v-if="data.paymentStatus !== 'PAID' && (data.remainingAmount > 0 || (data.total - (data.paidAmount || 0)) > 0)"
                                class="act-btn act-pay"
                                @click="openPaymentDialog(data)"
                                title="سداد الفاتورة"
                            >
                                <CreditCard :size="13" />
                                <span class="text-[11px] font-bold">سداد</span>
                            </button>
                            <button class="act-btn act-view" @click="viewDetails(data)" title="عرض التفاصيل الكاملة">
                                <Eye :size="15" />
                            </button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══ Detail Dialog ═══ -->
        <Dialog
            v-model:visible="showDetailDialog"
            header="تفاصيل فاتورة المشتريات"
            :style="{ width: '700px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body" v-if="selectedPurchase">
                <!-- Invoice Header Card -->
                <div class="detail-header-card">
                    <div class="detail-header-top">
                        <div class="detail-invoice-icon">
                            <Receipt :size="22" />
                        </div>
                        <div class="detail-invoice-info">
                            <span class="detail-invoice-no">{{ selectedPurchase.purchaseNo }}</span>
                            <span class="detail-invoice-supplier">
                                <Truck :size="13" />
                                {{ selectedPurchase.supplier }}
                            </span>
                        </div>
                        <span class="status-chip" :class="getStatusConfig(selectedPurchase.status).class" style="margin-inline-start: auto;">
                            {{ getStatusConfig(selectedPurchase.status).label }}
                        </span>
                    </div>
                    <div class="detail-meta-strip">
                        <div class="detail-meta-item">
                            <Calendar :size="13" />
                            <span>{{ formatDate(selectedPurchase.date) }}</span>
                        </div>
                        <div class="detail-meta-item">
                            <Package :size="13" />
                            <span>{{ selectedPurchase.items?.length || 0 }} صنف</span>
                        </div>
                    </div>
                </div>

                <!-- Items List -->
                <div v-if="selectedPurchase.items && selectedPurchase.items.length > 0">
                    <div class="detail-section-title">
                        <ShoppingBag :size="15" />
                        <span>أصناف الفاتورة</span>
                    </div>
                    <div class="detail-items-list">
                        <div v-for="(item, idx) in selectedPurchase.items" :key="idx" class="detail-item-row">
                            <div class="detail-item-index">{{ idx + 1 }}</div>
                            <div class="detail-item-info">
                                <span class="detail-item-name">{{ item.productName }}</span>
                                <span class="detail-item-id">كود: {{ item.productId }}</span>
                            </div>
                            <div class="detail-item-qty">{{ item.qty }} وحدة</div>
                            <div class="detail-item-cost">{{ formatCurrency(item.cost) }}</div>
                            <div class="detail-item-total">{{ formatCurrency(item.qty * item.cost) }}</div>
                        </div>
                    </div>
                </div>
                <div v-else class="detail-empty">
                    <Package :size="32" />
                    <span>لا تتوفر تفاصيل أصناف لهذه الفاتورة</span>
                </div>

                <!-- Totals Summary -->
                <div class="detail-totals-card">
                    <div class="totals-row">
                        <span class="totals-label">عدد الأصناف الفريدة</span>
                        <span class="totals-value">{{ selectedPurchase.items?.length || 0 }}</span>
                    </div>
                    <div class="totals-row">
                        <span class="totals-label">إجمالي الكميات المشتراة</span>
                        <span class="totals-value">{{ selectedPurchase.items?.reduce((s, i) => s + (i.qty || 0), 0) || 0 }}</span>
                    </div>
                    <div class="totals-divider"></div>
                    <div class="totals-row totals-final">
                        <span class="totals-label">إجمالي الفاتورة</span>
                        <span class="totals-value-final">{{ formatCurrency(selectedPurchase.total) }}</span>
                    </div>
                    <div class="totals-row text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                        <span class="totals-label">المبلغ المسدد</span>
                        <span class="font-mono font-bold">{{ formatCurrency(selectedPurchase.paidAmount) }}</span>
                    </div>
                    <div v-if="selectedPurchase.paymentStatus !== 'PAID' && (selectedPurchase.remainingAmount > 0 || (selectedPurchase.total - (selectedPurchase.paidAmount || 0)) > 0)" class="totals-row text-rose-500 font-bold text-sm">
                        <span class="totals-label">المبلغ المتبقي</span>
                        <span class="font-mono font-bold">{{ formatCurrency(selectedPurchase.remainingAmount !== undefined ? selectedPurchase.remainingAmount : (selectedPurchase.total - (selectedPurchase.paidAmount || 0))) }}</span>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer flex justify-between items-center w-full">
                    <Button
                        v-if="selectedPurchase && selectedPurchase.paymentStatus !== 'PAID' && (selectedPurchase.remainingAmount > 0 || (selectedPurchase.total - (selectedPurchase.paidAmount || 0)) > 0)"
                        label="تسجيل سداد لهذه الفاتورة"
                        severity="success"
                        @click="openPaymentDialog(selectedPurchase)"
                    >
                        <template #icon><CreditCard :size="16" class="me-1" /></template>
                    </Button>
                    <Button label="إغلاق" outlined severity="secondary" @click="showDetailDialog = false" class="ms-auto" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ New Purchase Dialog ═══ -->
        <Dialog
            v-model:visible="showPurchaseDialog"
            header="تسجيل فاتورة مشتريات جديدة"
            :style="{ width: '700px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div class="form-field">
                        <label class="required">اسم المورد</label>
                        <Select
                            v-model="purchaseForm.supplierId"
                            :options="supplierStore.suppliers"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            placeholder="اختر المورد"
                        />
                    </div>
                    <div class="form-field">
                        <label class="required">حالة الدفع</label>
                        <Select
                            v-model="purchaseForm.paymentStatus"
                            :options="[{label: 'مدفوع', value: 'PAID'}, {label: 'مدفوع جزئياً', value: 'PARTIALLY_PAID'}, {label: 'غير مدفوع', value: 'UNPAID'}]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            placeholder="اختر حالة الدفع"
                        />
                    </div>
                    <div class="form-field" v-if="purchaseForm.paymentStatus === 'PARTIALLY_PAID'">
                        <label class="required">المبلغ المدفوع</label>
                        <div class="relative w-full">
                            <InputNumber
                                v-model="purchaseForm.paidAmount"
                                :min="0"
                                :minFractionDigits="2"
                                placeholder="أدخل المبلغ المدفوع"
                                :inputStyle="{ paddingInlineEnd: '2.5rem' }"
                                fluid
                            />
                            <span class="absolute end-3 top-1/2 -translate-y-1/2 text-surface-400 text-sm pointer-events-none font-semibold select-none">ج.م</span>
                        </div>
                    </div>
                    <div class="form-field">
                        <label class="required">طريقة الدفع</label>
                        <Select
                            v-model="purchaseForm.paymentMethod"
                            :options="[{label: 'نقدي (كاش)', value: 'Cash'}, {label: 'تحويل بنكي', value: 'BankTransfer'}, {label: 'بطاقة بنكية', value: 'Card'}]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            placeholder="اختر طريقة الدفع"
                        />
                    </div>
                </div>

                <!-- Item Lines -->
                <div class="purchase-items-section">
                    <div class="purchase-items-header">
                        <div class="purchase-items-title">
                            <ShoppingBag :size="16" />
                            <span>أصناف الفاتورة</span>
                            <span class="purchase-items-count">{{ purchaseForm.items.length }}</span>
                        </div>
                        <Button label="إضافة صنف" outlined size="small" @click="addPurchaseLine">
                            <template #icon><Plus :size="14" /></template>
                        </Button>
                    </div>

                    <div class="purchase-lines-list">
                        <div
                            v-for="(item, idx) in purchaseForm.items"
                            :key="idx"
                            class="purchase-line-card"
                        >
                            <div class="line-card-header">
                                <span class="line-number">صنف #{{ idx + 1 }}</span>
                                <button
                                    class="line-remove-btn"
                                    @click="removePurchaseLine(idx)"
                                    :disabled="purchaseForm.items.length <= 1"
                                    title="حذف السطر"
                                >
                                    <Trash2 :size="13" />
                                </button>
                            </div>
                            
                            <div class="grid grid-cols-12 gap-3 mb-3">
                                <div class="col-span-12 md:col-span-3">
                                    <div class="form-field-sm">
                                        <label>الفئة (اختياري)</label>
                                        <Select
                                            v-model="item.categoryId"
                                            @update:modelValue="() => { item.productId = null; item.productUnitId = null; }"
                                            :options="productStore.categories"
                                            optionLabel="name"
                                            optionValue="id"
                                            filter
                                            showClear
                                            fluid
                                            placeholder="اختر الفئة"
                                            size="small"
                                        />
                                    </div>
                                </div>
                                <div class="col-span-12 md:col-span-3">
                                    <div class="form-field-sm">
                                        <label class="required">المنتج</label>
                                        <Select
                                            :modelValue="item.productId"
                                            @update:modelValue="(val) => { item.productId = val; onProductChange(item); }"
                                            :options="getFilteredProducts(item)"
                                            optionLabel="name"
                                            optionValue="id"
                                            filter
                                            fluid
                                            placeholder="اختر المنتج"
                                            size="small"
                                        />
                                    </div>
                                </div>
                                <div class="col-span-6 md:col-span-2">
                                    <div class="form-field-sm">
                                        <label class="required">الوحدة</label>
                                        <Select
                                            v-model="item.productUnitId"
                                            :options="getProductUnits(item.productId)"
                                            optionLabel="name"
                                            optionValue="id"
                                            fluid
                                            :disabled="!item.productId || getProductUnits(item.productId).length === 0"
                                            placeholder="اختر الوحدة"
                                            size="small"
                                        />
                                    </div>
                                </div>
                                <div class="col-span-3 md:col-span-2">
                                    <div class="form-field-sm">
                                        <label class="required">الكمية</label>
                                        <InputNumber v-model="item.qty" :min="1" fluid placeholder="الكمية" size="small" />
                                    </div>
                                </div>
                                <div class="col-span-3 md:col-span-2">
                                    <div class="form-field-sm">
                                        <label class="required">سعر الشراء <span v-if="item.productUnitId" class="unit-cost-hint">(لل{{ getSelectedUnitName(item) }})</span></label>
                                        <InputNumber v-model="item.cost" :minFractionDigits="2" fluid placeholder="0.00" size="small" />
                                    </div>
                                </div>
                            </div>

                            <!-- Base quantity info -->
                            <Transition name="fade-slide">
                                <div v-if="item.productUnitId && getSelectedUnit(item) && getSelectedUnit(item).factor !== 1" class="base-qty-indicator">
                                    <span class="base-qty-label">الكمية بالوحدة الأساسية:</span>
                                    <span class="base-qty-value">{{ getBaseQuantity(item) }} قطعة</span>
                                    <span class="base-qty-divider">|</span>
                                    <span class="base-qty-label">سعر القطعة:</span>
                                    <span class="base-qty-value">{{ (item.cost / (getSelectedUnit(item)?.factor || 1)).toFixed(2) }} ج.م</span>
                                </div>
                            </Transition>
                            
                            <div class="grid grid-cols-12 gap-3">
                                <div class="col-span-12 md:col-span-6">
                                    <div class="form-field-sm">
                                        <label>تاريخ الصلاحية</label>
                                        <DatePicker
                                            v-model="item.expirationDate"
                                            dateFormat="yy-mm-dd"
                                            fluid
                                            placeholder="اختر تاريخ الصلاحية"
                                            size="small"
                                            @update:modelValue="onPurchaseItemExpChange(item)"
                                        />
                                    </div>
                                </div>
                                <div class="col-span-12 md:col-span-6">
                                    <div class="form-field-sm">
                                        <div class="flex items-center justify-between mb-1">
                                            <label>رقم الدفعة (Batch)</label>
                                            <button
                                                type="button"
                                                class="text-[11px] text-primary flex items-center gap-1 hover:underline cursor-pointer bg-transparent border-0 p-0"
                                                :disabled="!item.expirationDate"
                                                @click="item.batchNumber = generateBatchNumber(productStore.products.find(p => p.id === item.productId), item.expirationDate)"
                                                title="توليد رقم دفعة جديد"
                                            >
                                                <RefreshCw :size="11" />
                                                <span>توليد تلقائي</span>
                                            </button>
                                        </div>
                                        <div class="relative w-full">
                                            <InputText
                                                v-model="item.batchNumber"
                                                fluid
                                                :placeholder="item.expirationDate ? 'رقم الدفعة' : 'أدخل تاريخ الصلاحية أولاً'"
                                                size="small"
                                                :disabled="!item.expirationDate"
                                                style="padding-inline-end: 2rem;"
                                            />
                                            <button
                                                v-if="item.expirationDate"
                                                type="button"
                                                class="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-surface-400 hover:text-primary transition-colors bg-transparent border-0 cursor-pointer"
                                                @click="item.batchNumber = generateBatchNumber(productStore.products.find(p => p.id === item.productId), item.expirationDate)"
                                                title="توليد كود دفعة جديد"
                                            >
                                                <RefreshCw :size="13" />
                                            </button>
                                            <div
                                                v-if="!item.expirationDate"
                                                class="absolute inset-0 cursor-not-allowed z-10"
                                                @click.stop="handlePurchaseBatchClick(item)"
                                                title="يرجى إدخال تاريخ الصلاحية أولاً"
                                            ></div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Purchase Total -->
                <div class="purchase-total-bar">
                    <span class="purchase-total-label">إجمالي الفاتورة المتوقع</span>
                    <span class="purchase-total-value">{{ formatCurrency(purchaseTotal) }}</span>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button label="إلغاء" outlined severity="secondary" @click="showPurchaseDialog = false" />
                    <Button label="حفظ الفاتورة" @click="savePurchase" :loading="purchaseStore.loading">
                        <template #icon><CheckCircle2 :size="16" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- ═══ Record Payment Dialog ═══ -->
        <Dialog
            v-model:visible="showPaymentDialog"
            header="تسجيل سداد فاتورة مشتريات"
            :style="{ width: '540px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body" v-if="paymentInvoice">
                <!-- Summary Card -->
                <div class="p-4 rounded-xl border border-surface-200 dark:border-surface-750 bg-surface-50 dark:bg-surface-850 flex flex-col gap-2.5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs text-surface-500 font-semibold">رقم الفاتورة:</span>
                        <span class="font-bold text-surface-800 dark:text-surface-100">{{ paymentInvoice.purchaseNo }}</span>
                    </div>
                    <div class="flex items-center justify-between">
                        <span class="text-xs text-surface-500 font-semibold">اسم المورد:</span>
                        <span class="font-bold text-surface-800 dark:text-surface-100">{{ paymentInvoice.supplier }}</span>
                    </div>
                    <div class="border-t border-dashed border-surface-200 dark:border-surface-700 my-1"></div>
                    <div class="flex items-center justify-between text-sm">
                        <span class="text-surface-500">إجمالي الفاتورة:</span>
                        <span class="font-mono font-bold">{{ formatCurrency(paymentInvoice.total) }}</span>
                    </div>
                    <div class="flex items-center justify-between text-sm text-emerald-600 dark:text-emerald-400">
                        <span>المدفوع سابقاً:</span>
                        <span class="font-mono font-bold">{{ formatCurrency(paymentInvoice.paidAmount) }}</span>
                    </div>
                    <div class="flex items-center justify-between text-base text-rose-500 font-bold bg-rose-50 dark:bg-rose-950/30 p-2.5 rounded-lg border border-rose-100 dark:border-rose-900/40">
                        <span>المبلغ المتبقي:</span>
                        <span class="font-mono">{{ formatCurrency(paymentInvoice.remainingAmount !== undefined ? paymentInvoice.remainingAmount : (paymentInvoice.total - (paymentInvoice.paidAmount || 0))) }}</span>
                    </div>
                </div>

                <!-- Form Fields -->
                <div class="flex flex-col gap-3.5 mt-2">
                    <div class="form-field">
                        <div class="flex items-center justify-between">
                            <label class="required">مبلغ السداد</label>
                            <button
                                type="button"
                                class="text-xs text-primary hover:underline cursor-pointer bg-transparent border-0 font-bold"
                                @click="setFullRemainingPayment"
                            >
                                سداد كامل المتبقي
                            </button>
                        </div>
                        <div class="relative w-full">
                            <InputNumber
                                v-model="paymentForm.amount"
                                :min="0.01"
                                :max="paymentInvoice.remainingAmount !== undefined ? paymentInvoice.remainingAmount : (paymentInvoice.total - (paymentInvoice.paidAmount || 0))"
                                :minFractionDigits="2"
                                placeholder="أدخل مبلغ السداد"
                                fluid
                                :inputStyle="{ paddingInlineEnd: '2.5rem' }"
                            />
                            <span class="absolute end-3 top-1/2 -translate-y-1/2 text-surface-400 text-sm pointer-events-none font-semibold select-none">ج.م</span>
                        </div>
                    </div>

                    <div class="form-field">
                        <label class="required">طريقة الدفع</label>
                        <Select
                            v-model="paymentForm.paymentMethod"
                            :options="[
                                { label: 'نقدي (كاش)', value: 'Cash' },
                                { label: 'تحويل بنكي', value: 'BankTransfer' },
                                { label: 'بطاقة بنكية', value: 'Card' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            placeholder="اختر طريقة الدفع"
                        />
                    </div>

                    <div class="form-field">
                        <label>ملاحظات (اختياري)</label>
                        <InputText
                            v-model="paymentForm.notes"
                            placeholder="أي ملاحظات حول الدفعة أو رقم إيصال التحويل..."
                            fluid
                        />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button label="إلغاء" outlined severity="secondary" @click="showPaymentDialog = false" :disabled="isRecordingPayment" />
                    <Button label="تأكيد وتسجيل السداد" severity="success" @click="submitPayment" :loading="isRecordingPayment">
                        <template #icon><CheckCircle2 :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
/* ─── Page Layout ───────────────────────────────────────── */
.purchases-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

@media (max-width: 768px) {
    .purchases-page { padding: 0.75rem; gap: 1rem; }
}

/* ─── Header ────────────────────────────────────────────── */
.purchases-header {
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

.purchases-title {
    font-size: 1.4rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
    line-height: 1.2;
}
.dark .purchases-title { color: var(--p-surface-0); }

.purchases-subtitle {
    font-size: 0.825rem;
    color: var(--p-surface-450);
    margin: 0.125rem 0 0;
    font-weight: 500;
}

/* ─── Stats Grid ────────────────────────────────────────── */
.purchases-stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.875rem;
}

.stat-card {
    position: relative;
    display: flex;
    align-items: center;
    gap: 0.875rem;
    padding: 1.125rem 1rem;
    border-radius: 1rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-150);
    overflow: hidden;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.dark .stat-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}
.stat-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
}
.dark .stat-card:hover { box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2); }

.stat-accent {
    position: absolute;
    bottom: 0;
    inset-inline-start: 0;
    inset-inline-end: 0;
    height: 3px;
    border-radius: 0 0 1rem 1rem;
    opacity: 0;
    transition: opacity 0.25s ease;
}
.stat-card:hover .stat-accent { opacity: 1; }
.stat-accent.Purple { background: linear-gradient(90deg, #7c3aed, #a78bfa); }
.stat-accent.green { background: linear-gradient(90deg, #10b981, #34d399); }
.stat-accent.orange { background: linear-gradient(90deg, #f59e0b, #fbbf24); }

.stat-icon-circle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.75rem;
    flex-shrink: 0;
}
.stat-icon-circle.Purple  { background: rgba(124, 58, 237, 0.1); color: #7c3aed; }
.stat-icon-circle.green { background: rgba(16, 185, 129, 0.1); color: #10b981; }
.stat-icon-circle.orange { background: rgba(245, 158, 11, 0.1); color: #f59e0b; }

.stat-body {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.stat-value {
    font-size: 1.35rem;
    font-weight: 850;
    color: var(--p-surface-900);
    line-height: 1.1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dark .stat-value { color: var(--p-surface-0); }

.stat-label {
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--p-surface-450);
    margin-top: 0.125rem;
}

/* ─── Card & Filter Bar ─────────────────────────────────── */
.purchases-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-150);
    background: var(--p-surface-0);
    overflow: hidden;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 4px 12px rgba(0, 0, 0, 0.02);
}
.dark .purchases-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

.purchases-filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-100);
    background: var(--p-surface-25);
    gap: 0.75rem;
}
.dark .purchases-filter-bar {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

.search-input-wrap {
    position: relative;
    width: 100%;
    max-width: 22rem;
}

.search-icon {
    position: absolute;
    right: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--p-surface-400);
    pointer-events: none;
}

.search-input {
    padding-right: 2.75rem !important;
}

/* ─── Table Cells ───────────────────────────────────────── */
.inv-number-cell {
    display: flex;
    align-items: center;
    gap: 0.625rem;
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
    font-weight: 750;
    font-family: 'JetBrains Mono', 'Fira Code', monospace;
    color: var(--p-primary-600);
}
.dark .inv-number-text { color: var(--p-primary-400); }

.supplier-cell {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.supplier-icon {
    color: var(--p-surface-400);
    flex-shrink: 0;
}

.supplier-name {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--p-surface-800);
}
.dark .supplier-name { color: var(--p-surface-100); }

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

.items-count-chip {
    display: inline-flex;
    padding: 0.25rem 0.625rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 700;
    background: #f5f3ff;
    color: #7c3aed;
    border: 1px solid #ddd6fe;
}
.dark .items-count-chip {
    background: rgba(124, 58, 237, 0.1);
    color: #a78bfa;
    border-color: rgba(124, 58, 237, 0.25);
}

.total-cell {
    font-size: 0.9rem;
    font-weight: 850;
    color: var(--p-surface-900);
}
.dark .total-cell { color: var(--p-surface-50); }

/* ─── Status Chip ───────────────────────────────────────── */
.status-chip {
    display: inline-flex;
    align-items: center;
    padding: 0.3rem 0.75rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 700;
    border: 1px solid;
}

.status-success {
    background: #ecfdf5; color: #059669; border-color: #a7f3d0;
}
.dark .status-success {
    background: rgba(16, 185, 129, 0.1); color: #34d399; border-color: rgba(16, 185, 129, 0.25);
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

.status-info {
    background: #f5f3ff; color: #7c3aed; border-color: #ddd6fe;
}
.dark .status-info {
    background: rgba(124, 58, 237, 0.1); color: #a78bfa; border-color: rgba(124, 58, 237, 0.25);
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
    color: #7c3aed;
    border-color: #ddd6fe;
    background: #f5f3ff;
}
.dark .act-btn.act-view {
    background: rgba(124, 58, 237, 0.1);
    border-color: rgba(124, 58, 237, 0.25);
    color: #a78bfa;
}
.act-btn.act-view:hover {
    background: #ede9fe;
    border-color: #c4b5fd;
}
.dark .act-btn.act-view:hover { background: rgba(124, 58, 237, 0.2); }

.act-btn.act-pay {
    color: #059669;
    border-color: #a7f3d0;
    background: #ecfdf5;
    width: auto;
    padding: 0 0.55rem;
    gap: 0.25rem;
}
.dark .act-btn.act-pay {
    background: rgba(16, 185, 129, 0.12);
    border-color: rgba(16, 185, 129, 0.25);
    color: #34d399;
}
.act-btn.act-pay:hover {
    background: #d1fae5;
    border-color: #6ee7b7;
}
.dark .act-btn.act-pay:hover {
    background: rgba(16, 185, 129, 0.22);
}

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

/* ─── Detail Dialog ─────────────────────────────────────── */
.detail-header-card {
    padding: 1.125rem;
    border-radius: 0.875rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-150);
    display: flex;
    flex-direction: column;
    gap: 0.875rem;
}
.dark .detail-header-card {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
}

.detail-header-top {
    display: flex;
    align-items: center;
    gap: 0.875rem;
}

.detail-invoice-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.75rem;
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    color: white;
    flex-shrink: 0;
}

.detail-invoice-info {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.detail-invoice-no {
    font-size: 1rem;
    font-weight: 800;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-primary-600);
}
.dark .detail-invoice-no { color: var(--p-primary-400); }

.detail-invoice-supplier {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.825rem;
    font-weight: 600;
    color: var(--p-surface-500);
}

.detail-meta-strip {
    display: flex;
    gap: 1.25rem;
    padding-top: 0.625rem;
    border-top: 1px solid var(--p-surface-150);
}
.dark .detail-meta-strip { border-color: var(--p-surface-750); }

.detail-meta-item {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.775rem;
    font-weight: 500;
    color: var(--p-surface-450);
}

.detail-section-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.8rem;
    font-weight: 750;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.03em;
    padding-bottom: 0.375rem;
    border-bottom: 1px dashed var(--p-surface-200);
}
.dark .detail-section-title { border-color: var(--p-surface-750); color: var(--p-surface-400); }

.detail-items-list {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    max-height: 280px;
    overflow-y: auto;
}

.detail-item-row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem 0.875rem;
    border-radius: 0.625rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-100);
    transition: background-color 0.15s;
}
.dark .detail-item-row {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
}
.detail-item-row:hover { background: var(--p-surface-50); }
.dark .detail-item-row:hover { background: var(--p-surface-800); }

.detail-item-index {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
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
    gap: 0.125rem;
    flex: 1;
    min-width: 0;
}

.detail-item-name {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--p-surface-800);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dark .detail-item-name { color: var(--p-surface-100); }

.detail-item-id {
    font-size: 0.7rem;
    font-weight: 500;
    color: var(--p-surface-400);
    font-family: 'JetBrains Mono', monospace;
}

.detail-item-qty {
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--p-surface-600);
    white-space: nowrap;
}
.dark .detail-item-qty { color: var(--p-surface-350); }

.detail-item-cost {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--p-surface-500);
    white-space: nowrap;
}

.detail-item-total {
    font-size: 0.85rem;
    font-weight: 850;
    color: var(--p-surface-900);
    white-space: nowrap;
}
.dark .detail-item-total { color: var(--p-surface-50); }

.detail-empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.5rem;
    padding: 2.5rem;
    color: var(--p-surface-350);
    text-align: center;
    font-size: 0.875rem;
    font-weight: 500;
}

/* ─── Totals Card ───────────────────────────────────────── */
.detail-totals-card {
    padding: 1rem 1.125rem;
    border-radius: 0.75rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-150);
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}
.dark .detail-totals-card {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
}

.totals-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.totals-label {
    font-size: 0.825rem;
    font-weight: 600;
    color: var(--p-surface-500);
}

.totals-value {
    font-size: 0.875rem;
    font-weight: 750;
    color: var(--p-surface-700);
}
.dark .totals-value { color: var(--p-surface-250); }

.totals-divider {
    border-top: 1px dashed var(--p-surface-200);
    margin: 0.25rem 0;
}
.dark .totals-divider { border-color: var(--p-surface-700); }

.totals-final .totals-label {
    font-size: 1rem;
    font-weight: 800;
    color: var(--p-surface-800);
}
.dark .totals-final .totals-label { color: var(--p-surface-150); }

.totals-value-final {
    font-size: 1.2rem;
    font-weight: 900;
    color: var(--p-primary-600);
}
.dark .totals-value-final { color: var(--p-primary-400); }

/* ─── Form Fields ───────────────────────────────────────── */
.form-field {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
}

.form-field label {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--p-surface-700);
}
.dark .form-field label { color: var(--p-surface-200); }

.form-field-sm {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.form-field-sm label {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--p-surface-600);
}
.dark .form-field-sm label { color: var(--p-surface-300); }

/* ─── Purchase Items Section ────────────────────────────── */
.purchase-items-section {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    border-top: 1px solid var(--p-surface-150);
    padding-top: 1rem;
}
.dark .purchase-items-section { border-color: var(--p-surface-800); }

.purchase-items-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.purchase-items-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    font-weight: 750;
    color: var(--p-surface-700);
}
.dark .purchase-items-title { color: var(--p-surface-200); }

.purchase-items-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.375rem;
    height: 1.375rem;
    border-radius: 9999px;
    background: var(--p-primary-100);
    color: var(--p-primary-700);
    font-size: 0.7rem;
    font-weight: 800;
}
.dark .purchase-items-count {
    background: rgba(var(--p-primary-500-rgb, 59, 130, 246), 0.15);
    color: var(--p-primary-400);
}

.purchase-lines-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    max-height: 380px;
    overflow-y: auto;
    padding-inline-end: 0.25rem;
}

.purchase-line-card {
    padding: 1rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
    transition: all 0.2s ease;
}
.dark .purchase-line-card {
    border-color: var(--p-surface-750);
    background: var(--p-surface-850);
}

.line-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
}

.line-number {
    font-size: 0.8rem;
    font-weight: 800;
    color: var(--p-surface-500);
}

.line-remove-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
    border: 1px solid #fecaca;
    background: #fef2f2;
    color: #ef4444;
    cursor: pointer;
    transition: all 0.15s ease;
}
.line-remove-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.line-remove-btn:not(:disabled):hover { background: #fee2e2; border-color: #fca5a5; }
.dark .line-remove-btn {
    background: rgba(239, 68, 68, 0.08);
    border-color: rgba(239, 68, 68, 0.25);
    color: #fca5a5;
}

/* ─── Base Qty Indicator ────────────────────────────────── */
.base-qty-indicator {
    display: flex;
    justify-content: flex-start;
    align-items: center;
    gap: 0.375rem;
    padding: 0.5rem 0.75rem;
    margin-bottom: 0.75rem;
    border-radius: 0.5rem;
    background: var(--p-primary-50);
    border: 1px solid var(--p-primary-100);
}
.dark .base-qty-indicator {
    background: rgba(59, 130, 246, 0.08);
    border-color: rgba(59, 130, 246, 0.2);
}

.base-qty-label {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-surface-600);
}
.dark .base-qty-label { color: var(--p-surface-350); }

.base-qty-value {
    font-size: 0.8rem;
    font-weight: 800;
    color: var(--p-primary-600);
}
.dark .base-qty-value { color: var(--p-primary-400); }

.base-qty-divider {
    font-size: 0.75rem;
    color: var(--p-surface-300);
    margin: 0 0.25rem;
}
.dark .base-qty-divider { color: var(--p-surface-600); }

.unit-cost-hint {
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--p-primary-500);
}

/* ─── Purchase Total Bar ────────────────────────────────── */
.purchase-total-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 1.125rem;
    border-radius: 0.75rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-150);
    border-top: 3px solid var(--p-primary-500);
}
.dark .purchase-total-bar {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
    border-top-color: var(--p-primary-500);
}

.purchase-total-label {
    font-size: 0.9rem;
    font-weight: 750;
    color: var(--p-surface-600);
}
.dark .purchase-total-label { color: var(--p-surface-350); }

.purchase-total-value {
    font-size: 1.25rem;
    font-weight: 900;
    color: var(--p-primary-600);
}
.dark .purchase-total-value { color: var(--p-primary-400); }

/* ─── Transitions ───────────────────────────────────────── */
.fade-slide-enter-active { animation: fadeSlide 0.3s ease; }
.fade-slide-leave-active { animation: fadeSlide 0.2s ease reverse; }

@keyframes fadeSlide {
    0% { opacity: 0; transform: translateY(-4px); max-height: 0; }
    100% { opacity: 1; transform: translateY(0); max-height: 100px; }
}

:deep(.p-datatable-tbody > tr > td) {
    border-bottom: none !important;
}
</style>
