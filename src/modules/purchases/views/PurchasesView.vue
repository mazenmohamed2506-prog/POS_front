<script setup>
import { ref, onMounted, computed } from "vue";
import { useI18n } from "vue-i18n";
import { usePurchaseStore } from "@/modules/purchases/stores/purchaseStore";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { useSupplierStore } from "@/modules/purchases/stores/supplierStore";
import { useToastStore } from "@/stores/base/toastStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import QZService from "@/utilities/qzService";
import {
    Receipt, Plus, Trash2, Eye, Search, HelpCircle,
    ShoppingBag, Hash, Calendar, Package,
    Layers, CheckCircle2, DollarSign, Truck,
    ClipboardList, CreditCard, RefreshCw, Copy, Check, Pill, Sparkles, Building2, Wallet, Printer, RotateCcw
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { useBusinessContext } from "@/composables/useBusinessContext";

const { t, locale } = useI18n();
const { purchaseLabels, supplierLabels, isPharmacy } = useBusinessContext();

const purchaseStore = usePurchaseStore();
const productStore = useProductStore();
const supplierStore = useSupplierStore();
const posStore = usePosStore();
const toastStore = useToastStore();

const printPurchaseInvoice = async (purchase) => {
    if (!purchase) return;
    const settings = posStore.settings || {};
    const html = QZService.generatePurchaseInvoiceHTML(purchase, settings);

    if (posStore.useQZTray && posStore.qzPrinterName) {
        try {
            await QZService.printReceipt(posStore.qzPrinterName, html, false);
            toastStore.addSuccessToast("تم إرسال فاتورة المشتريات للطباعة الصامتة بنجاح");
            return;
        } catch (err) {
            console.warn("QZ Tray print failed, falling back to browser print:", err);
        }
    }

    QZService.printViaBrowser(html);
};

const copiedPurchaseNo = ref(false);
const copyPurchaseNo = (num) => {
    if (!num) return;
    navigator.clipboard.writeText(num);
    copiedPurchaseNo.value = true;
    setTimeout(() => {
        copiedPurchaseNo.value = false;
    }, 2000);
};

// ── Receiving Confirmation Dialog State ──
const confirmReceivingDialog = ref(false);
const purchaseToReceive = ref(null);
const isReceiving = ref(false);

const openConfirmReceiving = (purchase) => {
    purchaseToReceive.value = purchase;
    confirmReceivingDialog.value = true;
};

const handleConfirmReceiving = async () => {
    if (!purchaseToReceive.value) return;
    isReceiving.value = true;
    try {
        await purchaseStore.receivePurchase(purchaseToReceive.value.id);
        if (selectedPurchase.value && selectedPurchase.value.id === purchaseToReceive.value.id) {
            selectedPurchase.value.receivingStatus = 'Received';
            selectedPurchase.value.status = 'Completed';
        }
        confirmReceivingDialog.value = false;
        purchaseToReceive.value = null;
    } catch (e) {
        // Handled in store
    } finally {
        isReceiving.value = false;
    }
};

const getReceivingStatusConfig = (status) => {
    if (status === 'Received') {
        return {
            label: locale.value === 'ar' ? 'تم استلام البضاعة بالمخزن' : 'Stock Received',
            shortLabel: locale.value === 'ar' ? 'تم الاستلام' : 'Received',
            class: 'status-success'
        };
    }
    if (status === 'PartiallyReceived') {
        return {
            label: locale.value === 'ar' ? 'استلام جزئي (شحنة معلقة)' : 'Partially Received',
            shortLabel: locale.value === 'ar' ? 'مستلم جزئياً' : 'Partial',
            class: 'status-info'
        };
    }
    if (status === 'Rejected') {
        return {
            label: locale.value === 'ar' ? 'شحنة مرفوضة بالكامل' : 'Shipment Rejected',
            shortLabel: locale.value === 'ar' ? 'مرفوضة' : 'Rejected',
            class: 'status-danger'
        };
    }
    return {
        label: locale.value === 'ar' ? 'في انتظار استلام المخزن' : 'Pending Receiving',
        shortLabel: locale.value === 'ar' ? 'في انتظار الاستلام' : 'Pending',
        class: 'status-warning'
    };
};

// ── Help Drawer State ──
const showHelp = ref(false);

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
    const isAr = locale.value === 'ar';

    // 1. Validate Supplier
    if (!purchaseForm.value.supplierId) {
        toastStore.addErrorToast(isAr ? "يرجى اختيار المورد أولاً" : "Please select a supplier");
        return;
    }

    // 2. Validate Items
    if (!purchaseForm.value.items || purchaseForm.value.items.length === 0) {
        toastStore.addErrorToast(isAr ? "يجب إضافة صنف واحد على الأقل في الفاتورة" : "At least one purchase item is required");
        return;
    }

    for (let i = 0; i < purchaseForm.value.items.length; i++) {
        const item = purchaseForm.value.items[i];
        const itemNum = i + 1;
        if (!item.productId) {
            toastStore.addErrorToast(isAr ? `يرجى تحديد المنتج للصنف #${itemNum}` : `Please select a product for item #${itemNum}`);
            return;
        }
        if (!item.qty || Number(item.qty) <= 0) {
            toastStore.addErrorToast(isAr ? `يرجى إدخال كمية صحيحة أكبر من الصفر للصنف #${itemNum}` : `Quantity must be greater than zero for item #${itemNum}`);
            return;
        }
        if (item.cost === undefined || item.cost === null || Number(item.cost) <= 0) {
            toastStore.addErrorToast(isAr ? `يرجى إدخال سعر شراء صحيح أكبر من الصفر للصنف #${itemNum}` : `Cost price must be greater than zero for item #${itemNum}`);
            return;
        }
    }

    // 3. Validate Total
    if (purchaseTotal.value <= 0) {
        toastStore.addErrorToast(isAr ? "إجمالي الفاتورة يجب أن يكون أكبر من الصفر" : "Invoice total must be greater than zero");
        return;
    }

    // 4. Determine paid amount accurately
    let paid = 0;
    if (purchaseForm.value.paymentStatus === 'PAID') {
        paid = purchaseTotal.value;
    } else if (purchaseForm.value.paymentStatus === 'PARTIALLY_PAID') {
        paid = Number(purchaseForm.value.paidAmount) || 0;
        if (paid <= 0) {
            toastStore.addErrorToast(isAr ? "يرجى إدخال المبلغ المدفوع جزئياً" : "Please enter the partially paid amount");
            return;
        }
        if (paid >= purchaseTotal.value) {
            toastStore.addErrorToast(isAr ? "المبلغ المدفوع جزئياً يجب أن يكون أقل من إجمالي الفاتورة (أو اختر حالة الدفع: مدفوع)" : "Partially paid amount must be less than total");
            return;
        }
    } else {
        paid = 0;
    }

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
        paidAmount: paid,
        paymentMethod: purchaseForm.value.paymentMethod,
        items: itemsPayload
    };

    try {
        await purchaseStore.addPurchase(payload);
        showPurchaseDialog.value = false;
    } catch (err) {
        // Error toast already displayed cleanly in purchaseStore
    }
};

const viewDetails = async (purchase) => {
    selectedPurchase.value = purchase;
    showDetailDialog.value = true;
    try {
        const full = await purchaseStore.getPurchaseById(purchase.id);
        if (full) {
            selectedPurchase.value = full;
        }
    } catch (e) {
        // keep current
    }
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
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric",
        hour: "2-digit", minute: "2-digit",
    });
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const getStatusConfig = (status) => {
    if (status === 'received') return { label: t('purchases.received'), class: 'status-success' };
    if (status === 'pending') return { label: t('purchases.pending'), class: 'status-warning' };
    if (status === 'cancelled') return { label: t('common.cancelled'), class: 'status-danger' };
    return { label: status || '—', class: 'status-info' };
};

const getPaymentStatusConfig = (status) => {
    if (status === 'PAID') return { label: t('purchases.paid'), class: 'status-success' };
    if (status === 'PARTIALLY_PAID') return { label: t('purchases.partial'), class: 'status-warning' };
    if (status === 'UNPAID') return { label: t('purchases.unpaid'), class: 'status-danger' };
    return { label: status || '—', class: 'status-info' };
};

const getPurchasePaymentStatusConfig = (purchase) => {
    if (!purchase) return { label: '—', class: 'status-info' };
    if (purchase.receivingStatus === 'Rejected') {
        if (purchase.paidAmount > 0 || purchase.status === 'RejectedPendingRefund') {
            return {
                label: locale.value === 'ar' ? `مرفوضة (استرداد ${formatCurrency(purchase.paidAmount)})` : `Rejected (Refund Due: ${formatCurrency(purchase.paidAmount)})`,
                class: 'status-warning'
            };
        }
        return {
            label: locale.value === 'ar' ? 'مرفوضة (ملغاة)' : 'Rejected (Cancelled)',
            class: 'status-danger'
        };
    }
    return getPaymentStatusConfig(purchase.paymentStatus);
};

// ── Refund Dialog State & Action ──
const showRefundDialog = ref(false);
const refundInvoice = ref(null);
const refundForm = ref({
    amount: 0,
    paymentMethod: "Cash",
    notes: ""
});
const isRefunding = ref(false);

const openRefundDialog = (purchase) => {
    refundInvoice.value = purchase;
    refundForm.value = {
        amount: purchase.paidAmount || 0,
        paymentMethod: "Cash",
        refundDate: new Date().toISOString().split("T")[0],
        notes: ""
    };
    showRefundDialog.value = true;
};

const submitRefund = async () => {
    if (!refundInvoice.value) return;
    if (!refundForm.value.amount || refundForm.value.amount <= 0) {
        toastStore.addErrorToast(locale.value === 'ar' ? 'يرجى إدخال مبلغ استرداد صحيح أكبر من الصفر' : 'Please enter a valid refund amount');
        return;
    }
    if (refundForm.value.amount > refundInvoice.value.paidAmount) {
        toastStore.addErrorToast(locale.value === 'ar' ? `مبلغ الاسترداد لا يمكن أن يتجاوز المدفوع (${formatCurrency(refundInvoice.value.paidAmount)})` : 'Refund amount cannot exceed paid amount');
        return;
    }

    isRefunding.value = true;
    try {
        await purchaseStore.refundPurchase(refundInvoice.value.id, {
            amount: refundForm.value.amount,
            paymentMethod: refundForm.value.paymentMethod,
            refundDate: refundForm.value.refundDate ? new Date(refundForm.value.refundDate).toISOString() : null,
            notes: refundForm.value.notes
        });

        showRefundDialog.value = false;
        await purchaseStore.fetchPurchases();

        if (showDetailDialog.value && selectedPurchase.value?.id === refundInvoice.value.id) {
            const updated = await purchaseStore.getPurchaseById(refundInvoice.value.id);
            if (updated) {
                selectedPurchase.value = updated;
            }
        }
    } catch (err) {
        // handled in store
    } finally {
        isRefunding.value = false;
    }
};

// ── Purchases Help Guide Content ──
const purchasesHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'دورة المشتريات واستلام الشحنات' : 'Purchases & Receiving Workflow',
            icon: Receipt,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'تسجيل فاتورة شراء جديدة' : 'New Purchase Invoice Entry',
                    desc: isAr ? 'حدد المورد وأدخل رقم فاتورة المورد وتاريخ الاستحقاق مع إضافة بنود الأصناف.' : 'Select supplier, enter vendor invoice number, due date, and line items.'
                },
                {
                    title: isAr ? 'إدخال الباتشات والصلاحية والخصومات' : 'Batches, Expiration & Discounts',
                    desc: isAr ? 'أدخل رقم التشغيلة وتاريخ الصلاحية لكل صنف مع تسجيل الخصم التجاري وضريبة القيمة المضافة.' : 'Enter lot/batch number, expiration date, trade discount %, and tax per item.'
                },
                {
                    title: isAr ? 'استلام البضاعة وتغذية المخزون' : 'Receiving Stock & Balance Increase',
                    desc: isAr ? 'عند اعتماد الفاتورة، يُضاف المخزون تلقائياً إلى المستودع أو الرف ويُقيد الاستحقاق في حساب المورد.' : 'Approving the invoice instantly increments stock and logs credit/debit to supplier account.'
                }
            ]
        }
    ];
});

const purchasesHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك تسجيل السداد الكامل أو الجزئي لفاتورة المشتريات في أي وقت وتوثيق رقم سند الصرف.',
        'تدعم الفاتورة الشراء بالوحدات الكبرى أو الصغرى ويقوم النظام بحساب سعر التكلفة للوحدة تلقائياً.'
    ] : [
        'Log partial or full payments against purchase bills at any time with payment voucher references.',
        'Supports purchasing in boxes or master cartons with auto-calculated unit cost prices.'
    ];
});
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
                <button class="help-icon-btn cursor-pointer" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
                <Button :label="$t('purchases.newPurchase')" @click="openNewPurchase" class="cursor-pointer">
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
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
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
                    <span class="stat-value font-mono">{{ formatCurrency(totalSpent) }}</span>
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
                        :placeholder="$t('purchases.searchPlaceholder')"
                        class="ps-10 pe-4 w-full search-input"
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
                :emptyMessage="$t('common.noResults')"
                stripedRows
                removableSort
                class="purchases-table"
            >
                <Column field="purchaseNo" :header="$t('purchases.invoiceNumber')" sortable style="width: 16%">
                    <template #body="{ data }">
                        <div class="inv-number-cell">
                            <div class="inv-number-icon">
                                <Receipt :size="14" />
                            </div>
                            <span class="inv-number-text font-mono">{{ data.purchaseNo }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="supplier" :header="$t('purchases.supplierAndDate')" sortable style="width: 22%">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <div class="supplier-cell">
                                <Truck :size="13" class="supplier-icon" />
                                <span class="supplier-name font-bold text-xs">{{ data.supplier }}</span>
                            </div>
                            <span class="text-[11px] text-surface-500 mt-0.5 font-mono">{{ formatDate(data.date) }}</span>
                        </div>
                    </template>
                </Column>
                <Column field="total" :header="$t('purchases.totalAndPaid')" sortable style="width: 20%">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="total-cell font-mono font-bold" :class="{ 'line-through opacity-60': data.receivingStatus === 'Rejected' }">{{ formatCurrency(data.total) }}</span>
                            <div class="flex items-center gap-1.5 text-[11px] mt-0.5">
                                <span v-if="data.receivingStatus === 'Rejected' && data.paidAmount > 0" class="text-amber-600 dark:text-amber-400 font-bold font-mono">
                                    {{ locale === 'ar' ? 'مطلوب استرداد:' : 'Refund Due:' }} {{ formatCurrency(data.paidAmount) }}
                                </span>
                                <span v-else-if="data.receivingStatus === 'Rejected'" class="text-surface-400 font-mono text-[10px]">
                                    {{ locale === 'ar' ? 'ملغاة (0 متبقي)' : 'Cancelled (0 Due)' }}
                                </span>
                                <template v-else>
                                    <span class="text-emerald-600 dark:text-emerald-400 font-mono">{{ $t('purchases.paid') }}: {{ formatCurrency(data.paidAmount) }}</span>
                                    <span v-if="data.remainingAmount > 0" class="text-rose-500 font-bold font-mono">{{ $t('purchases.remaining') }}: {{ formatCurrency(data.remainingAmount) }}</span>
                                </template>
                            </div>
                        </div>
                    </template>
                </Column>
                <Column field="paymentStatus" :header="$t('purchases.paymentStatus')" style="width: 13%">
                    <template #body="{ data }">
                        <span class="status-chip" :class="getPurchasePaymentStatusConfig(data).class">
                            {{ getPurchasePaymentStatusConfig(data).label }}
                        </span>
                    </template>
                </Column>
                <Column field="receivingStatus" :header="locale === 'ar' ? 'استلام المخزن' : 'Receiving'" style="width: 13%">
                    <template #body="{ data }">
                        <span class="status-chip" :class="getReceivingStatusConfig(data.receivingStatus).class">
                            {{ getReceivingStatusConfig(data.receivingStatus).shortLabel }}
                        </span>
                    </template>
                </Column>
                <Column :header="$t('common.actions')" style="min-width: 230px; width: 16%; text-align: center">
                    <template #body="{ data }">
                        <div class="flex items-center justify-center gap-1.5 flex-nowrap">
                            <button
                                v-if="data.receivingStatus !== 'Received'"
                                class="act-btn cursor-pointer"
                                :class="data.receivingStatus === 'Rejected' ? 'act-rereceive' : 'act-receive'"
                                @click="openConfirmReceiving(data)"
                                :title="data.receivingStatus === 'Rejected' ? (locale === 'ar' ? 'استلام بعد الرفض (إعادة الفحص والقبول)' : 'Receive After Rejection') : (locale === 'ar' ? 'تأكيد استلام البضاعة بالمخزن' : 'Confirm Warehouse Receipt')"
                            >
                                <CheckCircle2 :size="13" class="flex-shrink-0" />
                                <span class="text-[11px] font-bold whitespace-nowrap">{{ data.receivingStatus === 'Rejected' ? (locale === 'ar' ? 'استلام بعد الرفض' : 'Re-Receive') : (locale === 'ar' ? 'استلام' : 'Receive') }}</span>
                            </button>
                            <button
                                v-if="data.receivingStatus !== 'Rejected' && data.paymentStatus !== 'PAID' && (data.remainingAmount > 0 || (data.total - (data.paidAmount || 0)) > 0)"
                                class="act-btn act-pay cursor-pointer"
                                @click="openPaymentDialog(data)"
                                :title="$t('purchases.pay')"
                            >
                                <CreditCard :size="13" class="flex-shrink-0" />
                                <span class="text-[11px] font-bold whitespace-nowrap">{{ $t('purchases.pay') }}</span>
                            </button>
                            <button
                                v-if="data.receivingStatus === 'Rejected' && (data.paidAmount > 0 || data.status === 'RejectedPendingRefund')"
                                class="act-btn act-refund cursor-pointer"
                                @click="openRefundDialog(data)"
                                :title="locale === 'ar' ? 'تسجيل استرداد الدفعة من المورد' : 'Record Supplier Refund'"
                            >
                                <RotateCcw :size="13" class="flex-shrink-0" />
                                <span class="text-[11px] font-bold whitespace-nowrap">{{ locale === 'ar' ? 'استرداد' : 'Refund' }}</span>
                            </button>
                            <button class="act-btn act-view cursor-pointer" @click="viewDetails(data)" :title="$t('common.details')">
                                <Eye :size="15" class="flex-shrink-0" />
                            </button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- ═══ Detail Dialog (Ultra-Modern & Pharmacy Enhanced) ═══ -->
        <Dialog
            v-model:visible="showDetailDialog"
            :header="isPharmacy ? (locale === 'ar' ? 'تفاصيل فاتورة توريد الأدوية والمستلزمات' : 'Pharma Supply Invoice Details') : (locale === 'ar' ? 'تفاصيل فاتورة المشتريات' : 'Purchase Invoice Details')"
            :style="{ width: '760px', maxWidth: '95vw' }"
            modal
            dismissableMask
            class="premium-detail-dialog"
        >
            <div class="dialog-body" v-if="selectedPurchase">
                <!-- Invoice Header Card -->
                <div class="detail-header-card">
                    <div class="detail-header-top">
                        <div class="detail-invoice-icon" :class="{ 'pharmacy-theme': isPharmacy }">
                            <component :is="isPharmacy ? Pill : Truck" :size="24" />
                        </div>
                        <div class="detail-invoice-info">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="detail-invoice-no font-mono font-bold">{{ selectedPurchase.purchaseNo }}</span>
                                <button
                                    type="button"
                                    class="copy-inv-btn cursor-pointer"
                                    @click="copyPurchaseNo(selectedPurchase.purchaseNo)"
                                    :title="copiedPurchaseNo ? (locale === 'ar' ? 'تم النسخ' : 'Copied') : (locale === 'ar' ? 'نسخ رقم الفاتورة' : 'Copy Invoice #')"
                                >
                                    <Check v-if="copiedPurchaseNo" :size="13" class="text-emerald-500" />
                                    <Copy v-else :size="13" />
                                    <span>{{ copiedPurchaseNo ? (locale === 'ar' ? 'تم النسخ!' : 'Copied!') : (locale === 'ar' ? 'نسخ' : 'Copy') }}</span>
                                </button>
                                <span v-if="isPharmacy" class="pharmacy-badge-tag">
                                    <Sparkles :size="12" />
                                    <span>{{ locale === 'ar' ? 'توريد دوائي' : 'Pharma Supply' }}</span>
                                </span>
                            </div>
                            <div class="detail-invoice-meta">
                                <span class="meta-pill">
                                    <Building2 :size="13" />
                                    <span>{{ isPharmacy ? (locale === 'ar' ? 'شركة الأدوية / الموزع:' : 'Pharma Distributor:') : (locale === 'ar' ? 'المورد:' : 'Supplier:') }} <strong>{{ selectedPurchase.supplier || '—' }}</strong></span>
                                </span>
                            </div>
                        </div>
                        <div class="flex items-center gap-1.5 flex-wrap" style="margin-inline-start: auto;">
                            <span class="status-chip" :class="getPurchasePaymentStatusConfig(selectedPurchase).class">
                                {{ getPurchasePaymentStatusConfig(selectedPurchase).label }}
                            </span>
                            <span class="status-chip" :class="getReceivingStatusConfig(selectedPurchase.receivingStatus).class">
                                {{ getReceivingStatusConfig(selectedPurchase.receivingStatus).label }}
                            </span>
                        </div>
                    </div>

                    <div class="detail-meta-strip">
                        <div class="detail-meta-item">
                            <Calendar :size="14" class="text-surface-400" />
                            <span class="font-mono">{{ formatDate(selectedPurchase.date) }}</span>
                        </div>
                        <div class="detail-meta-item">
                            <Package :size="14" class="text-surface-400" />
                            <span class="font-mono">{{ selectedPurchase.items?.length || 0 }} {{ isPharmacy ? (locale === 'ar' ? 'أصناف دوائية' : 'pharma items') : (locale === 'ar' ? 'أصناف' : 'items') }}</span>
                        </div>
                        <div class="detail-meta-item">
                            <Layers :size="14" class="text-surface-400" />
                            <span class="font-mono">{{ locale === 'ar' ? 'إجمالي القطع:' : 'Total Units:' }} {{ selectedPurchase.items?.reduce((s, i) => s + (i.qty || 0), 0) || 0 }}</span>
                        </div>
                    </div>
                </div>

                <!-- Financial Stats Quick Ribbon -->
                <div class="grid grid-cols-3 gap-2.5">
                    <div class="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 flex flex-col gap-0.5">
                        <span class="text-[11px] font-semibold text-blue-600 dark:text-blue-400">{{ locale === 'ar' ? 'إجمالي الفاتورة' : 'Invoice Total' }}</span>
                        <span class="font-mono font-black text-sm text-blue-900 dark:text-blue-100">{{ formatCurrency(selectedPurchase.total) }}</span>
                    </div>
                    <div class="p-3 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 flex flex-col gap-0.5">
                        <span class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">{{ locale === 'ar' ? 'المبلغ المسدد' : 'Paid Amount' }}</span>
                        <span class="font-mono font-black text-sm text-emerald-900 dark:text-emerald-100">{{ formatCurrency(selectedPurchase.paidAmount) }}</span>
                    </div>
                    <div
                        v-if="selectedPurchase.receivingStatus === 'Rejected'"
                        class="p-3 rounded-xl border flex flex-col gap-0.5"
                        :class="selectedPurchase.paidAmount > 0 ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200/80 dark:border-amber-800/60' : 'bg-surface-50 dark:bg-surface-850 border-surface-200 dark:border-surface-750'"
                    >
                        <span class="text-[11px] font-semibold" :class="selectedPurchase.paidAmount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-surface-500'">
                            {{ selectedPurchase.paidAmount > 0 ? (locale === 'ar' ? 'مطلوب استرداده' : 'Refund Pending') : (locale === 'ar' ? 'المديونية (ملغاة)' : 'Liability (Void)') }}
                        </span>
                        <span class="font-mono font-black text-sm" :class="selectedPurchase.paidAmount > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-surface-600 dark:text-surface-400'">
                            {{ formatCurrency(selectedPurchase.paidAmount > 0 ? selectedPurchase.paidAmount : 0) }}
                        </span>
                    </div>
                    <div
                        v-else
                        class="p-3 rounded-xl border flex flex-col gap-0.5"
                        :class="((selectedPurchase.remainingAmount > 0) || ((selectedPurchase.total - (selectedPurchase.paidAmount || 0)) > 0)) ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200/80 dark:border-rose-800/60' : 'bg-surface-50 dark:bg-surface-850 border-surface-200 dark:border-surface-750'"
                    >
                        <span class="text-[11px] font-semibold" :class="((selectedPurchase.remainingAmount > 0) || ((selectedPurchase.total - (selectedPurchase.paidAmount || 0)) > 0)) ? 'text-rose-600 dark:text-rose-400' : 'text-surface-500'">{{ locale === 'ar' ? 'المتبقي المستحق' : 'Remaining Due' }}</span>
                        <span class="font-mono font-black text-sm" :class="((selectedPurchase.remainingAmount > 0) || ((selectedPurchase.total - (selectedPurchase.paidAmount || 0)) > 0)) ? 'text-rose-700 dark:text-rose-300' : 'text-surface-600 dark:text-surface-400'">
                            {{ formatCurrency(selectedPurchase.remainingAmount !== undefined ? selectedPurchase.remainingAmount : (selectedPurchase.total - (selectedPurchase.paidAmount || 0))) }}
                        </span>
                    </div>
                </div>

                <!-- Rejected with Pending Refund Banner -->
                <div v-if="selectedPurchase.receivingStatus === 'Rejected' && selectedPurchase.paidAmount > 0" class="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3">
                    <div class="flex items-center gap-2.5">
                        <RotateCcw :size="20" class="text-amber-600 dark:text-amber-400 flex-shrink-0" />
                        <div>
                            <div class="font-bold text-xs">{{ locale === 'ar' ? 'دفعة معلقة تتطلب الاسترداد من المورد' : 'Refund Pending from Supplier' }}</div>
                            <div class="text-[11px] opacity-90">{{ locale === 'ar' ? `تم سداد مبلغ ${formatCurrency(selectedPurchase.paidAmount)} مسبقاً عن هذه الشحنة المرفوضة بالمخزن.` : `A payment of ${formatCurrency(selectedPurchase.paidAmount)} was made for this rejected shipment.` }}</div>
                        </div>
                    </div>
                    <Button
                        :label="locale === 'ar' ? 'استرداد الآن' : 'Refund Now'"
                        severity="warning"
                        size="small"
                        class="flex-shrink-0"
                        @click="openRefundDialog(selectedPurchase)"
                    >
                        <template #icon><RotateCcw :size="13" class="me-1" /></template>
                    </Button>
                </div>

                <!-- Receiving & Inspection Remarks Banner (If Available) -->
                <div v-if="selectedPurchase.receivingNotes || selectedPurchase.rejectionReason || selectedPurchase.discrepancyAction || selectedPurchase.receivedByUserName" class="p-3 rounded-xl border flex flex-col gap-1 text-xs"
                    :class="selectedPurchase.receivingStatus === 'Rejected' 
                        ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300' 
                        : (selectedPurchase.receivingStatus === 'PartiallyReceived' 
                            ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300' 
                            : 'bg-surface-50 dark:bg-surface-850 border-surface-200 dark:border-surface-750 text-surface-700 dark:text-surface-300')">
                    <div class="flex items-center justify-between font-bold">
                        <span class="flex items-center gap-1.5">
                            <Truck :size="14" />
                            {{ locale === 'ar' ? 'سجل فحص واستلام المستودع:' : 'Warehouse Inspection & Receiving Record:' }}
                        </span>
                        <span class="font-mono text-[11px]" v-if="selectedPurchase.receivedByUserName">
                            {{ locale === 'ar' ? 'المستلم:' : 'Inspector:' }} <strong>{{ selectedPurchase.receivedByUserName }}</strong>
                            <span class="mx-1" v-if="selectedPurchase.receivedAt">• {{ formatDate(selectedPurchase.receivedAt) }}</span>
                        </span>
                    </div>

                    <div v-if="selectedPurchase.rejectionReason" class="font-semibold text-rose-700 dark:text-rose-400">
                        {{ locale === 'ar' ? 'سبب الرفض:' : 'Rejection Reason:' }} {{ selectedPurchase.rejectionReason }}
                    </div>

                    <div v-if="selectedPurchase.discrepancyAction && selectedPurchase.discrepancyAction !== 'None'" class="text-[11px]">
                        {{ locale === 'ar' ? 'إجراء معالجة العجز:' : 'Discrepancy Action:' }} 
                        <strong>
                            {{ selectedPurchase.discrepancyAction === 'Backorder' ? (locale === 'ar' ? 'استلام جزئي (شحنة معلقة)' : 'Partial (Backorder)') : (selectedPurchase.discrepancyAction === 'AdjustInvoice' ? (locale === 'ar' ? 'تعديل الفاتورة وتخفيض المستحق' : 'Invoice Adjusted') : (locale === 'ar' ? 'تحويل العجز لتوالف مطالب بها' : 'Transit Damage Claim')) }}
                        </strong>
                    </div>

                    <div v-if="selectedPurchase.receivingNotes" class="italic text-[11px] opacity-90 mt-0.5">
                        "{{ selectedPurchase.receivingNotes }}"
                    </div>
                </div>

                <!-- Items List -->
                <div v-if="selectedPurchase.items && selectedPurchase.items.length > 0" class="items-section-wrap">
                    <div class="detail-section-title">
                        <component :is="isPharmacy ? Pill : ShoppingBag" :size="16" class="text-primary-500" />
                        <span>{{ isPharmacy ? (locale === 'ar' ? 'الأدوية والمستحضرات المشتراة' : 'Purchased Pharma Items') : (locale === 'ar' ? 'أصناف ومحتويات الفاتورة' : 'Invoice Items') }}</span>
                        <span class="items-count-badge font-mono">({{ selectedPurchase.items.length }})</span>
                    </div>

                    <div class="detail-items-list">
                        <div v-for="(item, idx) in selectedPurchase.items" :key="idx" class="detail-item-row">
                            <div class="detail-item-index font-mono">{{ idx + 1 }}</div>
                            <div class="detail-item-info">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <span class="detail-item-name font-bold">{{ item.productName || item.name }}</span>
                                    <span v-if="item.batchNumber" class="batch-num-pill font-mono">
                                        {{ locale === 'ar' ? 'تشغيلة:' : 'Batch:' }} {{ item.batchNumber }}
                                    </span>
                                    <span v-if="item.expiryDate" class="expiry-pill font-mono">
                                        {{ locale === 'ar' ? 'صلاحية:' : 'Exp:' }} {{ item.expiryDate }}
                                    </span>
                                </div>
                                <div class="item-extra-meta">
                                    <span v-if="item.productId" class="meta-sub font-mono">{{ locale === 'ar' ? 'كود:' : 'SKU:' }} {{ item.productId }}</span>
                                    <span v-if="item.activeIngredient" class="meta-sub">{{ locale === 'ar' ? 'مادة فعالة:' : 'Active:' }} {{ item.activeIngredient }}</span>
                                    <span v-if="item.bonusQty && item.bonusQty > 0" class="meta-sub text-emerald-600 font-bold font-mono">{{ locale === 'ar' ? 'بونص:' : 'Bonus:' }} +{{ item.bonusQty }}</span>
                                </div>
                                <span class="detail-item-price-unit font-mono">{{ locale === 'ar' ? 'سعر التكلفة:' : 'Unit Cost:' }} {{ formatCurrency(item.cost) }}</span>
                            </div>

                            <div class="detail-item-qty font-mono">
                                <span class="qty-num">{{ item.qty }}</span>
                                <span class="qty-unit">{{ item.unitName || (isPharmacy ? (locale === 'ar' ? 'علبة' : 'pack') : (locale === 'ar' ? 'وحدة' : 'unit')) }}</span>
                            </div>

                            <div class="detail-item-total font-mono font-bold">
                                {{ formatCurrency((item.qty || 0) * (item.cost || 0)) }}
                            </div>
                        </div>
                    </div>
                </div>
                <div v-else class="detail-empty">
                    <Package :size="36" class="text-surface-300 dark:text-surface-600" />
                    <span>{{ locale === 'ar' ? 'لا تتوفر تفاصيل أصناف لهذه الفاتورة' : 'No line items available for this invoice' }}</span>
                </div>

                <!-- Payments & Refunds Audit Log Section (All Dates & Installments) -->
                <div v-if="selectedPurchase.paymentHistory && selectedPurchase.paymentHistory.length > 0" class="payment-history-wrap mt-3">
                    <div class="detail-section-title mb-2 flex items-center justify-between">
                        <div class="flex items-center gap-1.5 font-bold text-xs">
                            <Receipt :size="15" class="text-primary-500" />
                            <span>{{ locale === 'ar' ? 'سجل حركات السداد والاسترداد المالي' : 'Financial Payments & Refunds Log' }}</span>
                            <span class="items-count-badge font-mono">({{ selectedPurchase.paymentHistory.length }})</span>
                        </div>
                        <div class="text-[11px] font-mono flex items-center gap-2">
                            <span class="text-emerald-600 font-bold">
                                {{ locale === 'ar' ? 'إجمالي المدفوع:' : 'Paid:' }} 
                                {{ formatCurrency(selectedPurchase.paymentHistory.filter(p => p.amount > 0).reduce((s, p) => s + p.amount, 0)) }}
                            </span>
                            <span v-if="selectedPurchase.paymentHistory.some(p => p.amount < 0)" class="text-amber-600 font-bold">
                                • {{ locale === 'ar' ? 'المسترد:' : 'Refunded:' }} 
                                {{ formatCurrency(Math.abs(selectedPurchase.paymentHistory.filter(p => p.amount < 0).reduce((s, p) => s + p.amount, 0))) }}
                            </span>
                        </div>
                    </div>

                    <div class="rounded-xl border border-surface-200 dark:border-surface-750 overflow-hidden divide-y divide-surface-100 dark:divide-surface-800 bg-surface-0 dark:bg-surface-850">
                        <div
                            v-for="payment in selectedPurchase.paymentHistory"
                            :key="payment.id"
                            class="p-2.5 flex items-center justify-between gap-3 text-xs"
                            :class="payment.amount < 0 ? 'bg-amber-50/50 dark:bg-amber-950/20' : ''"
                        >
                            <div class="flex items-center gap-2.5">
                                <div
                                    class="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                                    :class="payment.amount < 0 ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400' : 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400'"
                                >
                                    <component :is="payment.amount < 0 ? RotateCcw : CreditCard" :size="14" />
                                </div>
                                <div class="flex flex-col">
                                    <div class="flex items-center gap-1.5 font-bold">
                                        <span :class="payment.amount < 0 ? 'text-amber-700 dark:text-amber-300' : 'text-surface-800 dark:text-surface-200'">
                                            {{ payment.amount < 0 ? (locale === 'ar' ? 'استرداد دفعة من المورد' : 'Refund from Supplier') : (locale === 'ar' ? 'دفعة مسددة للمورد' : 'Payment to Supplier') }}
                                        </span>
                                        <span class="text-[10px] px-1.5 py-0.2 rounded bg-surface-100 dark:bg-surface-800 text-surface-500 font-normal">
                                            {{ payment.paymentMethod === 'Cash' ? (locale === 'ar' ? 'نقدي' : 'Cash') : (payment.paymentMethod === 'BankTransfer' ? (locale === 'ar' ? 'تحويل بنكي' : 'Bank') : (payment.paymentMethod === 'SupplierCredit' ? (locale === 'ar' ? 'رصيد دائن' : 'Credit') : payment.paymentMethod)) }}
                                        </span>
                                    </div>
                                    <span class="text-[11px] text-surface-400 font-mono mt-0.5">
                                        {{ formatDate(payment.date) }} <span v-if="payment.createdBy">• {{ locale === 'ar' ? 'المسؤول:' : 'By:' }} {{ payment.createdBy }}</span>
                                    </span>
                                    <span v-if="payment.notes" class="text-[10px] text-surface-500 italic mt-0.5">
                                        "{{ payment.notes }}"
                                    </span>
                                </div>
                            </div>
                            <div class="flex flex-col items-end flex-shrink-0 font-mono font-bold">
                                <span :class="payment.amount < 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'">
                                    {{ payment.amount < 0 ? '+' : '' }}{{ formatCurrency(Math.abs(payment.amount)) }}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="dialog-footer-custom">
                    <Button
                        v-if="selectedPurchase && selectedPurchase.receivingStatus !== 'Received'"
                        :label="selectedPurchase.receivingStatus === 'Rejected' ? (locale === 'ar' ? 'استلام الشحنة (بعد الرفض السابق)' : 'Receive Shipment (After Rejection)') : (locale === 'ar' ? 'تأكيد استلام الشحنة بالمخزن' : 'Confirm Warehouse Receipt')"
                        :severity="selectedPurchase.receivingStatus === 'Rejected' ? 'info' : 'help'"
                        @click="openConfirmReceiving(selectedPurchase)"
                    >
                        <template #icon><CheckCircle2 :size="15" class="me-1.5" /></template>
                    </Button>
                    <Button
                        v-if="selectedPurchase && selectedPurchase.receivingStatus !== 'Rejected' && selectedPurchase.paymentStatus !== 'PAID' && (selectedPurchase.remainingAmount > 0 || (selectedPurchase.total - (selectedPurchase.paidAmount || 0)) > 0)"
                        :label="locale === 'ar' ? 'تسجيل سداد فوري للمتبقي' : 'Pay Remaining Balance'"
                        severity="success"
                        @click="openPaymentDialog(selectedPurchase)"
                    >
                        <template #icon><Wallet :size="15" class="me-1.5" /></template>
                    </Button>
                    <Button
                        v-if="selectedPurchase && selectedPurchase.receivingStatus === 'Rejected' && (selectedPurchase.paidAmount > 0 || selectedPurchase.status === 'RejectedPendingRefund')"
                        :label="locale === 'ar' ? 'تسجيل استرداد الدفعة من المورد' : 'Record Supplier Refund'"
                        severity="warning"
                        @click="openRefundDialog(selectedPurchase)"
                    >
                        <template #icon><RotateCcw :size="15" class="me-1.5" /></template>
                    </Button>
                    <div class="flex items-center gap-2 ms-auto">
                        <Button
                            :label="locale === 'ar' ? 'طباعة الفاتورة' : 'Print Invoice'"
                            severity="secondary"
                            outlined
                            @click="printPurchaseInvoice(selectedPurchase)"
                        >
                            <template #icon><Printer :size="14" class="me-1" /></template>
                        </Button>
                        <Button
                            :label="locale === 'ar' ? 'نسخ الرقم' : 'Copy Number'"
                            severity="secondary"
                            outlined
                            @click="copyPurchaseNo(selectedPurchase?.purchaseNo)"
                        >
                            <template #icon>
                                <Check v-if="copiedPurchaseNo" :size="14" class="me-1 text-emerald-500" />
                                <Copy v-else :size="14" class="me-1" />
                            </template>
                        </Button>
                        <Button :label="$t('common.close')" outlined severity="secondary" @click="showDetailDialog = false" />
                    </div>
                </div>
            </template>
        </Dialog>

        <!-- ═══ New Purchase Dialog ═══ -->
        <Dialog
            v-model:visible="showPurchaseDialog"
            :header="locale === 'ar' ? 'تسجيل فاتورة مشتريات جديدة' : 'Record New Purchase Invoice'"
            :style="{ width: '700px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'اسم المورد' : 'Supplier Name' }}</label>
                        <Select
                            v-model="purchaseForm.supplierId"
                            :options="supplierStore.suppliers"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            :placeholder="locale === 'ar' ? 'اختر المورد بالاسم أو الهاتف...' : 'Select supplier by name or phone...'"
                        >
                            <template #option="{ option }">
                                <div class="flex items-center justify-between w-full py-0.5">
                                    <div class="flex items-center gap-2">
                                        <div class="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
                                            <Building2 :size="14" />
                                        </div>
                                        <div>
                                            <div class="font-bold text-surface-900 dark:text-surface-100 text-xs">{{ option.name }}</div>
                                            <div class="text-[10px] text-surface-400" v-if="option.companyName">{{ option.companyName }}</div>
                                        </div>
                                    </div>
                                    <span v-if="option.phone" class="font-mono text-xs text-surface-500" dir="ltr">{{ option.phone }}</span>
                                </div>
                            </template>
                        </Select>
                    </div>
                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'حالة الدفع' : 'Payment Status' }}</label>
                        <Select
                            v-model="purchaseForm.paymentStatus"
                            :options="[
                                { label: locale === 'ar' ? 'مدفوع (Paid)' : 'Paid', value: 'PAID' },
                                { label: locale === 'ar' ? 'مدفوع جزئياً (Partially Paid)' : 'Partially Paid', value: 'PARTIALLY_PAID' },
                                { label: locale === 'ar' ? 'غير مدفوع (Unpaid)' : 'Unpaid', value: 'UNPAID' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            :placeholder="locale === 'ar' ? 'اختر حالة الدفع' : 'Select payment status'"
                        />
                    </div>
                    <div class="form-field" v-if="purchaseForm.paymentStatus === 'PARTIALLY_PAID'">
                        <label class="required">{{ locale === 'ar' ? 'المبلغ المدفوع' : 'Paid Amount' }}</label>
                        <div class="relative w-full">
                            <InputNumber
                                v-model="purchaseForm.paidAmount"
                                :min="0"
                                :minFractionDigits="2"
                                :placeholder="locale === 'ar' ? 'أدخل المبلغ المدفوع' : 'Enter paid amount'"
                                :inputStyle="{ paddingInlineEnd: '2.5rem' }"
                                fluid
                                class="font-mono"
                            />
                            <span class="absolute end-3 top-1/2 -translate-y-1/2 text-surface-400 text-sm pointer-events-none font-semibold select-none">{{ $t('common.currency') }}</span>
                        </div>
                    </div>
                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'طريقة الدفع' : 'Payment Method' }}</label>
                        <Select
                            v-model="purchaseForm.paymentMethod"
                            :options="[
                                { label: locale === 'ar' ? 'نقدي (كاش)' : 'Cash', value: 'Cash' },
                                { label: locale === 'ar' ? 'تحويل بنكي' : 'Bank Transfer', value: 'BankTransfer' },
                                { label: locale === 'ar' ? 'بطاقة بنكية' : 'Card', value: 'Card' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            :placeholder="locale === 'ar' ? 'اختر طريقة الدفع' : 'Select payment method'"
                        />
                    </div>
                </div>

                <!-- Item Lines -->
                <div class="purchase-items-section">
                    <div class="purchase-items-header">
                        <div class="purchase-items-title">
                            <ShoppingBag :size="16" />
                            <span>{{ locale === 'ar' ? 'أصناف الفاتورة' : 'Invoice Line Items' }}</span>
                            <span class="purchase-items-count font-mono">{{ purchaseForm.items.length }}</span>
                        </div>
                        <Button :label="locale === 'ar' ? 'إضافة صنف' : 'Add Item'" outlined size="small" @click="addPurchaseLine">
                            <template #icon><Plus :size="14" class="me-1" /></template>
                        </Button>
                    </div>

                    <div class="purchase-lines-list">
                        <div
                            v-for="(item, idx) in purchaseForm.items"
                            :key="idx"
                            class="purchase-line-card"
                        >
                            <div class="line-card-header">
                                <span class="line-number font-mono">{{ locale === 'ar' ? `صنف #${idx + 1}` : `Item #${idx + 1}` }}</span>
                                <button
                                    class="line-remove-btn cursor-pointer"
                                    @click="removePurchaseLine(idx)"
                                    :disabled="purchaseForm.items.length <= 1"
                                    :title="locale === 'ar' ? 'حذف السطر' : 'Remove Line'"
                                >
                                    <Trash2 :size="13" />
                                </button>
                            </div>
                            
                            <div class="grid grid-cols-12 gap-3 mb-3">
                                <div class="col-span-12 md:col-span-3">
                                    <div class="form-field-sm">
                                        <label>{{ locale === 'ar' ? 'الفئة (اختياري)' : 'Category (Optional)' }}</label>
                                        <Select
                                            v-model="item.categoryId"
                                            @update:modelValue="() => { item.productId = null; item.productUnitId = null; }"
                                            :options="productStore.categories"
                                            optionLabel="name"
                                            optionValue="id"
                                            filter
                                            showClear
                                            fluid
                                            :placeholder="locale === 'ar' ? 'اختر الفئة' : 'Select category'"
                                            size="small"
                                        />
                                    </div>
                                </div>
                                <div class="col-span-12 md:col-span-3">
                                    <div class="form-field-sm">
                                        <label class="required">{{ locale === 'ar' ? 'المنتج' : 'Product' }}</label>
                                        <Select
                                            :modelValue="item.productId"
                                            @update:modelValue="(val) => { item.productId = val; onProductChange(item); }"
                                            :options="getFilteredProducts(item)"
                                            optionLabel="name"
                                            optionValue="id"
                                            filter
                                            fluid
                                            :placeholder="locale === 'ar' ? 'اختر المنتج بالاسم أو الباركود...' : 'Select product by name or barcode...'"
                                            size="small"
                                        >
                                            <template #option="{ option }">
                                                <div class="flex items-center justify-between w-full py-0.5">
                                                    <div>
                                                        <div class="font-bold text-surface-900 dark:text-surface-100 text-xs">{{ option.name }}</div>
                                                        <div class="text-[10px] text-surface-400 font-mono" v-if="option.sku || option.barcode">{{ option.sku || option.barcode }}</div>
                                                    </div>
                                                    <span v-if="option.price" class="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">{{ formatCurrency(option.price) }}</span>
                                                </div>
                                            </template>
                                        </Select>
                                    </div>
                                </div>
                                <div class="col-span-6 md:col-span-2">
                                    <div class="form-field-sm">
                                        <label class="required">{{ locale === 'ar' ? 'الوحدة' : 'Unit' }}</label>
                                        <Select
                                            v-model="item.productUnitId"
                                            :options="getProductUnits(item.productId)"
                                            optionLabel="name"
                                            optionValue="id"
                                            filter
                                            fluid
                                            :disabled="!item.productId || getProductUnits(item.productId).length === 0"
                                            :placeholder="locale === 'ar' ? 'اختر الوحدة' : 'Select unit'"
                                            size="small"
                                        />
                                    </div>
                                </div>
                                <div class="col-span-3 md:col-span-2">
                                    <div class="form-field-sm">
                                        <label class="required">{{ locale === 'ar' ? 'الكمية' : 'Quantity' }}</label>
                                        <InputNumber v-model="item.qty" :min="1" fluid :placeholder="locale === 'ar' ? 'الكمية' : 'Qty'" size="small" class="font-mono" />
                                    </div>
                                </div>
                                <div class="col-span-3 md:col-span-2">
                                    <div class="form-field-sm">
                                        <label class="required">{{ locale === 'ar' ? 'سعر الشراء' : 'Purchase Cost' }} <span v-if="item.productUnitId" class="unit-cost-hint">({{ locale === 'ar' ? `لل${getSelectedUnitName(item)}` : `per ${getSelectedUnitName(item)}` }})</span></label>
                                        <InputNumber v-model="item.cost" :minFractionDigits="2" fluid placeholder="0.00" size="small" class="font-mono" />
                                    </div>
                                </div>
                            </div>

                            <!-- Base quantity info -->
                            <Transition name="fade-slide">
                                <div v-if="item.productUnitId && getSelectedUnit(item) && getSelectedUnit(item).factor !== 1" class="base-qty-indicator font-mono">
                                    <span class="base-qty-label">{{ locale === 'ar' ? 'الكمية بالوحدة الأساسية:' : 'Base Units Qty:' }}</span>
                                    <span class="base-qty-value">{{ getBaseQuantity(item) }} {{ locale === 'ar' ? 'قطعة' : 'pcs' }}</span>
                                    <span class="base-qty-divider">|</span>
                                    <span class="base-qty-label">{{ locale === 'ar' ? 'سعر القطعة:' : 'Unit Price:' }}</span>
                                    <span class="base-qty-value">{{ (item.cost / (getSelectedUnit(item)?.factor || 1)).toFixed(2) }} {{ $t('common.currency') }}</span>
                                </div>
                            </Transition>
                            
                            <div class="grid grid-cols-12 gap-3">
                                <div class="col-span-12 md:col-span-6">
                                    <div class="form-field-sm">
                                        <label>{{ locale === 'ar' ? 'تاريخ الصلاحية' : 'Expiry Date' }}</label>
                                        <DatePicker
                                            v-model="item.expirationDate"
                                            dateFormat="yy-mm-dd"
                                            fluid
                                            :placeholder="locale === 'ar' ? 'اختر تاريخ الصلاحية' : 'Select expiry date'"
                                            size="small"
                                            class="font-mono"
                                            @update:modelValue="onPurchaseItemExpChange(item)"
                                        />
                                    </div>
                                </div>
                                <div class="col-span-12 md:col-span-6">
                                    <div class="form-field-sm">
                                        <div class="flex items-center justify-between mb-1">
                                            <label>{{ locale === 'ar' ? 'رقم الدفعة (Batch)' : 'Batch Number' }}</label>
                                            <button
                                                type="button"
                                                class="text-[11px] text-primary flex items-center gap-1 hover:underline cursor-pointer bg-transparent border-0 p-0"
                                                :disabled="!item.expirationDate"
                                                @click="item.batchNumber = generateBatchNumber(productStore.products.find(p => p.id === item.productId), item.expirationDate)"
                                                :title="locale === 'ar' ? 'توليد رقم دفعة جديد' : 'Generate batch number'"
                                            >
                                                <RefreshCw :size="11" />
                                                <span>{{ locale === 'ar' ? 'توليد تلقائي' : 'Auto Generate' }}</span>
                                            </button>
                                        </div>
                                        <div class="relative w-full">
                                            <InputText
                                                v-model="item.batchNumber"
                                                fluid
                                                :placeholder="item.expirationDate ? (locale === 'ar' ? 'رقم الدفعة' : 'Batch #') : (locale === 'ar' ? 'أدخل تاريخ الصلاحية أولاً' : 'Enter expiry date first')"
                                                size="small"
                                                class="font-mono"
                                                :disabled="!item.expirationDate"
                                                style="padding-inline-end: 2rem;"
                                            />
                                            <button
                                                v-if="item.expirationDate"
                                                type="button"
                                                class="absolute end-2 top-1/2 -translate-y-1/2 p-1 text-surface-400 hover:text-primary transition-colors bg-transparent border-0 cursor-pointer"
                                                @click="item.batchNumber = generateBatchNumber(productStore.products.find(p => p.id === item.productId), item.expirationDate)"
                                                :title="locale === 'ar' ? 'توليد كود دفعة جديد' : 'Generate batch code'"
                                            >
                                                <RefreshCw :size="13" />
                                            </button>
                                            <div
                                                v-if="!item.expirationDate"
                                                class="absolute inset-0 cursor-not-allowed z-10"
                                                @click.stop="handlePurchaseBatchClick(item)"
                                                :title="locale === 'ar' ? 'يرجى إدخال تاريخ الصلاحية أولاً' : 'Please enter expiry date first'"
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
                    <span class="purchase-total-label">{{ locale === 'ar' ? 'إجمالي الفاتورة المتوقع' : 'Estimated Invoice Total' }}</span>
                    <span class="purchase-total-value font-mono">{{ formatCurrency(purchaseTotal) }}</span>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showPurchaseDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ الفاتورة' : 'Save Invoice'" @click="savePurchase" :loading="purchaseStore.loading">
                        <template #icon><CheckCircle2 :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- ═══ Record Payment Dialog ═══ -->
        <Dialog
            v-model:visible="showPaymentDialog"
            :header="locale === 'ar' ? 'تسجيل سداد فاتورة مشتريات' : 'Record Purchase Invoice Payment'"
            :style="{ width: '540px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body" v-if="paymentInvoice">
                <!-- Summary Card -->
                <div class="p-4 rounded-xl border border-surface-200 dark:border-surface-750 bg-surface-50 dark:bg-surface-850 flex flex-col gap-2.5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs text-surface-500 font-semibold">{{ locale === 'ar' ? 'رقم الفاتورة:' : 'Invoice #:' }}</span>
                        <span class="font-bold text-surface-800 dark:text-surface-100 font-mono">{{ paymentInvoice.purchaseNo }}</span>
                    </div>
                    <div class="flex items-center justify-between">
                        <span class="text-xs text-surface-500 font-semibold">{{ locale === 'ar' ? 'اسم المورد:' : 'Supplier Name:' }}</span>
                        <span class="font-bold text-surface-800 dark:text-surface-100">{{ paymentInvoice.supplier }}</span>
                    </div>
                    <div class="border-t border-dashed border-surface-200 dark:border-surface-700 my-1"></div>
                    <div class="flex items-center justify-between text-sm">
                        <span class="text-surface-500">{{ locale === 'ar' ? 'إجمالي الفاتورة:' : 'Invoice Total:' }}</span>
                        <span class="font-mono font-bold">{{ formatCurrency(paymentInvoice.total) }}</span>
                    </div>
                    <div class="flex items-center justify-between text-sm text-emerald-600 dark:text-emerald-400">
                        <span>{{ locale === 'ar' ? 'المدفوع سابقاً:' : 'Previously Paid:' }}</span>
                        <span class="font-mono font-bold">{{ formatCurrency(paymentInvoice.paidAmount) }}</span>
                    </div>
                    <div class="flex items-center justify-between text-base text-rose-500 font-bold bg-rose-50 dark:bg-rose-950/30 p-2.5 rounded-lg border border-rose-100 dark:border-rose-900/40">
                        <span>{{ locale === 'ar' ? 'المبلغ المتبقي:' : 'Remaining Balance:' }}</span>
                        <span class="font-mono">{{ formatCurrency(paymentInvoice.remainingAmount !== undefined ? paymentInvoice.remainingAmount : (paymentInvoice.total - (paymentInvoice.paidAmount || 0))) }}</span>
                    </div>
                </div>

                <!-- Form Fields -->
                <div class="flex flex-col gap-3.5 mt-2">
                    <div class="form-field">
                        <div class="flex items-center justify-between">
                            <label class="required">{{ locale === 'ar' ? 'مبلغ السداد' : 'Payment Amount' }}</label>
                            <button
                                type="button"
                                class="text-xs text-primary hover:underline cursor-pointer bg-transparent border-0 font-bold"
                                @click="setFullRemainingPayment"
                            >
                                {{ locale === 'ar' ? 'سداد كامل المتبقي' : 'Pay Full Remaining' }}
                            </button>
                        </div>
                        <div class="relative w-full">
                            <InputNumber
                                v-model="paymentForm.amount"
                                :min="0.01"
                                :max="paymentInvoice.remainingAmount !== undefined ? paymentInvoice.remainingAmount : (paymentInvoice.total - (paymentInvoice.paidAmount || 0))"
                                :minFractionDigits="2"
                                :placeholder="locale === 'ar' ? 'أدخل مبلغ السداد' : 'Enter payment amount'"
                                fluid
                                class="font-mono"
                                :inputStyle="{ paddingInlineEnd: '2.5rem' }"
                            />
                            <span class="absolute end-3 top-1/2 -translate-y-1/2 text-surface-400 text-sm pointer-events-none font-semibold select-none">{{ $t('common.currency') }}</span>
                        </div>
                    </div>

                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'طريقة الدفع' : 'Payment Method' }}</label>
                        <Select
                            v-model="paymentForm.paymentMethod"
                            :options="[
                                { label: locale === 'ar' ? 'نقدي (كاش)' : 'Cash', value: 'Cash' },
                                { label: locale === 'ar' ? 'تحويل بنكي' : 'Bank Transfer', value: 'BankTransfer' },
                                { label: locale === 'ar' ? 'بطاقة بنكية' : 'Card', value: 'Card' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            :placeholder="locale === 'ar' ? 'اختر طريقة الدفع' : 'Select payment method'"
                        />
                    </div>

                    <div class="form-field">
                        <label>{{ locale === 'ar' ? 'ملاحظات (اختياري)' : 'Notes (Optional)' }}</label>
                        <InputText
                            v-model="paymentForm.notes"
                            :placeholder="locale === 'ar' ? 'أي ملاحظات حول الدفعة أو رقم إيصال التحويل...' : 'Any notes or transfer receipt number...'"
                            fluid
                        />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showPaymentDialog = false" :disabled="isRecordingPayment" />
                    <Button :label="locale === 'ar' ? 'تأكيد وتسجيل السداد' : 'Confirm & Record Payment'" severity="success" @click="submitPayment" :loading="isRecordingPayment">
                        <template #icon><CheckCircle2 :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- ═══ Record Supplier Refund Dialog ═══ -->
        <Dialog
            v-model:visible="showRefundDialog"
            :header="locale === 'ar' ? 'استرداد دفعة شحنة مرفوضة من المورد' : 'Record Supplier Refund for Rejected Shipment'"
            :style="{ width: '540px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body" v-if="refundInvoice">
                <!-- Info Banner -->
                <div class="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 text-xs flex items-start gap-2.5 mb-1">
                    <RotateCcw :size="18" class="flex-shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
                    <div>
                        <div class="font-bold mb-0.5">{{ locale === 'ar' ? 'استرداد المبلغ المسدد عن الشحنة المرفوضة' : 'Refund for Rejected Shipment' }}</div>
                        <div>{{ locale === 'ar' ? 'تم رفض استلام هذه الشحنة بالمخزن، ويمكنك هنا تسجيل استرداد المبلغ الذي دُفع مسبقاً للمورد نقداً أو بنكياً أو كرصيد.' : 'This shipment was rejected. Record the refund of previously paid amount via cash, bank transfer, or supplier credit balance.' }}</div>
                    </div>
                </div>

                <!-- Summary Card -->
                <div class="p-4 rounded-xl border border-surface-200 dark:border-surface-750 bg-surface-50 dark:bg-surface-850 flex flex-col gap-2.5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs text-surface-500 font-semibold">{{ locale === 'ar' ? 'رقم الفاتورة المرفوضة:' : 'Invoice #:' }}</span>
                        <span class="font-bold text-surface-800 dark:text-surface-100 font-mono">{{ refundInvoice.purchaseNo }}</span>
                    </div>
                    <div class="flex items-center justify-between">
                        <span class="text-xs text-surface-500 font-semibold">{{ locale === 'ar' ? 'اسم المورد:' : 'Supplier Name:' }}</span>
                        <span class="font-bold text-surface-800 dark:text-surface-100">{{ refundInvoice.supplier }}</span>
                    </div>
                    <div v-if="refundInvoice.rejectionReason" class="text-xs text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg border border-rose-200 dark:border-rose-800">
                        <strong>{{ locale === 'ar' ? 'سبب رفض الشحنة:' : 'Rejection Reason:' }}</strong> {{ refundInvoice.rejectionReason }}
                    </div>
                    <div class="border-t border-dashed border-surface-200 dark:border-surface-700 my-1"></div>
                    <div class="flex items-center justify-between text-base text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/30 p-2.5 rounded-lg border border-emerald-100 dark:border-emerald-900/40">
                        <span>{{ locale === 'ar' ? 'المبلغ القابل للاسترداد:' : 'Refundable Amount:' }}</span>
                        <span class="font-mono">{{ formatCurrency(refundInvoice.paidAmount) }}</span>
                    </div>
                </div>

                <!-- Form Fields -->
                <div class="flex flex-col gap-3.5 mt-2">
                    <div class="form-field">
                        <div class="flex items-center justify-between">
                            <label class="required">{{ locale === 'ar' ? 'مبلغ الاسترداد' : 'Refund Amount' }}</label>
                            <button
                                type="button"
                                class="text-xs text-primary hover:underline cursor-pointer bg-transparent border-0 font-bold"
                                @click="refundForm.amount = refundInvoice.paidAmount"
                            >
                                {{ locale === 'ar' ? 'استرداد كامل المبلغ' : 'Refund Full Amount' }}
                            </button>
                        </div>
                        <div class="relative w-full">
                            <InputNumber
                                v-model="refundForm.amount"
                                :min="0.01"
                                :max="refundInvoice.paidAmount"
                                :minFractionDigits="2"
                                :placeholder="locale === 'ar' ? 'أدخل مبلغ الاسترداد' : 'Enter refund amount'"
                                fluid
                                class="font-mono"
                                :inputStyle="{ paddingInlineEnd: '2.5rem' }"
                            />
                            <span class="absolute end-3 top-1/2 -translate-y-1/2 text-surface-400 text-sm pointer-events-none font-semibold select-none">{{ $t('common.currency') }}</span>
                        </div>
                    </div>

                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'طريقة / وجهة الاسترداد' : 'Refund Method / Destination' }}</label>
                        <Select
                            v-model="refundForm.paymentMethod"
                            :options="[
                                { label: locale === 'ar' ? 'نقدي للخزينة / الصندوق (Cash)' : 'Cash', value: 'Cash' },
                                { label: locale === 'ar' ? 'تحويل بنكي / استرداد للحساب (Bank)' : 'Bank Transfer', value: 'BankTransfer' },
                                { label: locale === 'ar' ? 'رصيد دائن للمورد لمشتريات مستقبلية (Credit Balance)' : 'Supplier Credit', value: 'SupplierCredit' }
                            ]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                            :placeholder="locale === 'ar' ? 'اختر طريقة الاسترداد' : 'Select refund method'"
                        />
                    </div>

                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'تاريخ استلام المبلغ من المورد' : 'Refund Received Date' }}</label>
                        <InputText
                            type="date"
                            v-model="refundForm.refundDate"
                            class="font-mono text-xs w-full"
                        />
                    </div>

                    <div class="form-field">
                        <label>{{ locale === 'ar' ? 'ملاحظات الاسترداد (اختياري)' : 'Refund Notes (Optional)' }}</label>
                        <InputText
                            v-model="refundForm.notes"
                            :placeholder="locale === 'ar' ? 'مثال: تم استلام دفعة أولى نقداً من مندوب التوريد...' : 'E.g., 1st installment received via cash rep...'"
                            fluid
                        />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showRefundDialog = false" :disabled="isRefunding" />
                    <Button :label="locale === 'ar' ? 'تأكيد استرداد المبلغ' : 'Confirm Refund'" severity="warning" @click="submitRefund" :loading="isRefunding">
                        <template #icon><RotateCcw :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- ═══ Confirm Warehouse Receiving Dialog ═══ -->
        <Dialog
            v-model:visible="confirmReceivingDialog"
            :header="locale === 'ar' ? 'تأكيد استلام الشحنة وإدخالها المخزن' : 'Confirm Warehouse Stock Receiving'"
            :style="{ width: '560px', maxWidth: '95vw' }"
            modal
            dismissableMask
        >
            <div class="dialog-body" v-if="purchaseToReceive">
                <div class="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex items-start gap-3 text-amber-800 dark:text-amber-300 text-xs leading-relaxed">
                    <CheckCircle2 :size="20" class="flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div>
                        <div class="font-bold text-sm mb-1">{{ locale === 'ar' ? 'تأكيد دخول البضاعة للمستودع' : 'Confirm Stock Intake' }}</div>
                        <div>
                            {{ locale === 'ar' 
                                ? 'بالضغط على تأكيد الاستلام، سيقوم النظام بإنشاء باتشات المخزون وتغذية رصيد المستودع بالأصناف والكميات الواردة أدناه لتصبح متاحة للبيع الفوري.' 
                                : 'Confirming receipt will create warehouse product batches and make these items available for immediate sales.' }}
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-3 mt-3">
                    <div class="p-2.5 rounded-lg bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-750">
                        <div class="text-[11px] text-surface-400 font-semibold">{{ locale === 'ar' ? 'رقم الفاتورة' : 'Invoice #' }}</div>
                        <div class="font-mono font-bold text-surface-800 dark:text-surface-100 text-xs">{{ purchaseToReceive.purchaseNo }}</div>
                    </div>
                    <div class="p-2.5 rounded-lg bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-750">
                        <div class="text-[11px] text-surface-400 font-semibold">{{ locale === 'ar' ? 'المورد' : 'Supplier' }}</div>
                        <div class="font-bold text-surface-800 dark:text-surface-100 text-xs truncate">{{ purchaseToReceive.supplier }}</div>
                    </div>
                </div>

                <div v-if="purchaseToReceive.items && purchaseToReceive.items.length > 0" class="mt-3">
                    <div class="text-xs font-bold text-surface-700 dark:text-surface-300 mb-2">
                        {{ locale === 'ar' ? 'الأصناف المستلمة:' : 'Items to Receive:' }} ({{ purchaseToReceive.items.length }})
                    </div>
                    <div class="max-h-48 overflow-y-auto rounded-lg border border-surface-200 dark:border-surface-750 divide-y divide-surface-100 dark:divide-surface-800">
                        <div v-for="(item, idx) in purchaseToReceive.items" :key="idx" class="p-2.5 flex items-center justify-between text-xs">
                            <div>
                                <span class="font-bold text-surface-800 dark:text-surface-200">{{ item.productName }}</span>
                                <div class="text-[10px] text-surface-400 font-mono" v-if="item.batchNumber">
                                    {{ locale === 'ar' ? 'تشغيلة:' : 'Batch:' }} {{ item.batchNumber }}
                                </div>
                            </div>
                            <div class="font-mono font-bold text-primary-600 dark:text-primary-400 text-sm">
                                {{ item.qty }} {{ locale === 'ar' ? 'وحدة' : 'units' }}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="dialog-footer flex items-center justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="confirmReceivingDialog = false" :disabled="isReceiving" />
                    <Button
                        :label="locale === 'ar' ? 'تأكيد الاستلام بالمخزن' : 'Confirm Stock Receipt'"
                        severity="success"
                        @click="handleConfirmReceiving"
                        :loading="isReceiving"
                    >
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
.stat-accent.Purple { background: linear-gradient(90deg, #21c87a, #86e5b2); }
.stat-accent.green { background: linear-gradient(90deg, #21c87a, #19a865); }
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
.stat-icon-circle.Purple  { background: #ddf8ea; color: #178553; }
.stat-icon-circle.green { background: #ddf8ea; color: #178553; }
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
    background: #ddf8ea; color: #14573a; border-color: #bbf1d5;
}
.dark .status-info {
    background: rgba(33, 200, 122, 0.15); color: #4bd48f; border-color: rgba(33, 200, 122, 0.3);
}

/* ─── Action Button ─────────────────────────────────────── */
.act-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 2.125rem;
    min-height: 2.125rem;
    border-radius: 0.625rem;
    border: 1px solid;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    background: transparent;
    white-space: nowrap !important;
    flex-shrink: 0;
    user-select: none;
    box-sizing: border-box;
}

.act-btn.act-view {
    width: 2.125rem;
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
    transform: translateY(-1px);
}
.dark .act-btn.act-view:hover { background: rgba(124, 58, 237, 0.2); }

.act-btn.act-pay {
    color: #059669;
    border-color: #a7f3d0;
    background: #ecfdf5;
    width: auto;
    padding: 0 0.65rem;
    gap: 0.3rem;
}
.dark .act-btn.act-pay {
    background: rgba(16, 185, 129, 0.12);
    border-color: rgba(16, 185, 129, 0.25);
    color: #34d399;
}
.act-btn.act-pay:hover {
    background: #d1fae5;
    border-color: #6ee7b7;
    transform: translateY(-1px);
}
.dark .act-btn.act-pay:hover {
    background: rgba(16, 185, 129, 0.22);
}

.act-btn.act-receive {
    color: #b45309;
    border-color: #fde68a;
    background: #fffbeb;
    width: auto;
    padding: 0 0.65rem;
    gap: 0.3rem;
}
.dark .act-btn.act-receive {
    background: rgba(245, 158, 11, 0.12);
    border-color: rgba(245, 158, 11, 0.25);
    color: #fbbf24;
}
.act-btn.act-receive:hover {
    background: #fef3c7;
    border-color: #f59e0b;
    transform: translateY(-1px);
}
.dark .act-btn.act-receive:hover {
    background: rgba(245, 158, 11, 0.22);
}

.act-btn.act-refund {
    color: #d97706;
    border-color: #fde68a;
    background: #fffbeb;
    width: auto;
    padding: 0 0.65rem;
    gap: 0.3rem;
}
.dark .act-btn.act-refund {
    background: rgba(217, 119, 6, 0.15);
    border-color: rgba(217, 119, 6, 0.3);
    color: #fbbf24;
}
.act-btn.act-refund:hover {
    background: #fef3c7;
    border-color: #f59e0b;
    transform: translateY(-1px);
}
.dark .act-btn.act-refund:hover {
    background: rgba(217, 119, 6, 0.25);
}

.act-btn.act-rereceive {
    color: #0284c7;
    border-color: #7dd3fc;
    background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
    width: auto;
    padding: 0 0.75rem;
    gap: 0.35rem;
    box-shadow: 0 1px 2px rgba(2, 132, 199, 0.08);
}
.dark .act-btn.act-rereceive {
    background: linear-gradient(135deg, rgba(2, 132, 199, 0.18) 0%, rgba(14, 165, 233, 0.12) 100%);
    border-color: rgba(56, 189, 248, 0.35);
    color: #38bdf8;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
}
.act-btn.act-rereceive:hover {
    background: #bae6fd;
    border-color: #0284c7;
    color: #0369a1;
    box-shadow: 0 3px 8px rgba(2, 132, 199, 0.2);
    transform: translateY(-1px);
}
.dark .act-btn.act-rereceive:hover {
    background: rgba(2, 132, 199, 0.3);
    border-color: #38bdf8;
    color: #7dd3fc;
    box-shadow: 0 3px 8px rgba(2, 132, 199, 0.25);
    transform: translateY(-1px);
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

/* ─── Detail Dialog (Premium Style) ─────────────────────── */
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
    background: linear-gradient(135deg, #0284c7, #0369a1);
    color: white;
    flex-shrink: 0;
    box-shadow: 0 6px 14px -3px rgba(2, 132, 199, 0.35);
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

.batch-num-pill {
    padding: 0.1rem 0.45rem;
    border-radius: 0.375rem;
    font-size: 0.675rem;
    font-weight: 700;
    background: rgba(2, 132, 199, 0.1);
    border: 1px solid rgba(2, 132, 199, 0.25);
    color: #0284c7;
}

.expiry-pill {
    padding: 0.1rem 0.45rem;
    border-radius: 0.375rem;
    font-size: 0.675rem;
    font-weight: 700;
    background: rgba(217, 119, 6, 0.1);
    border: 1px solid rgba(217, 119, 6, 0.25);
    color: #d97706;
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

.dialog-footer-custom {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    gap: 0.75rem;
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
