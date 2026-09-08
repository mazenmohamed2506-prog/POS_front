<script setup>
import { ref, onMounted, computed, watch, nextTick } from "vue";
import { useI18n } from "vue-i18n";
import { useInventoryStore } from "@/modules/inventory/stores/inventoryStore";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { useReportStore } from "@/modules/analytics/stores/reportStore";
import { usePurchaseStore } from "@/modules/purchases/stores/purchaseStore";
import {
    Warehouse, ArrowRightLeft, Search, Plus, HelpCircle, Package,
    AlertTriangle, CheckCircle2, AlertCircle, Clock, Filter, FileText, List,
    Printer, Download, DollarSign, Layers, Hash, Tag as TagIcon, RefreshCw, TrendingUp,
    Truck, Receipt, Eye, XCircle, MessageSquare, ShieldAlert, FileSpreadsheet, Info,
    History, User, Building2, Calendar, ClipboardCheck, Scissors
} from "lucide-vue-next";
import InventoryTable from "./InventoryTable.vue";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { useToastStore } from "@/stores/base/toastStore";
import { useBusinessContext } from "@/composables/useBusinessContext";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { validateDateRange } from "@/utilities/functions";
import QZService from "@/utilities/qzService";

const { t, locale } = useI18n();
const { inventoryLabels, productLabels, isPharmacy } = useBusinessContext();

const inventoryStore = useInventoryStore();
const productStore = useProductStore();
const reportStore = useReportStore();
const purchaseStore = usePurchaseStore();
const posStore = usePosStore();
const toastStore = useToastStore();

const isPrinting = ref(false);

const printReport = async () => {
    isPrinting.value = true;
    await nextTick();
    setTimeout(() => {
        window.print();
        setTimeout(() => {
            isPrinting.value = false;
        }, 500);
    }, 150);
};

const reportForm = ref({
    startDate: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0]
});

watch(() => [reportForm.value.startDate, reportForm.value.endDate], ([start, end], [oldStart, oldEnd]) => {
    if (start && end && !validateDateRange(start, end)) {
        if (start !== oldStart) {
            reportForm.value.startDate = oldStart || end;
        } else if (end !== oldEnd) {
            reportForm.value.endDate = oldEnd || start;
        }
    }
});

const generateReport = () => {
    if (!validateDateRange(reportForm.value.startDate, reportForm.value.endDate)) {
        return;
    }
    const params = {
        startDate: new Date(reportForm.value.startDate).toISOString(),
        endDate: new Date(reportForm.value.endDate + 'T23:59:59').toISOString()
    };
    return reportStore.fetchInventoryReport(params);
};

// ── Report Computation Helpers ──
const reportSearchQuery = ref("");

const reportItems = computed(() => {
    if (!reportStore.inventoryData) return [];
    if (Array.isArray(reportStore.inventoryData)) return reportStore.inventoryData;
    return reportStore.inventoryData.items || reportStore.inventoryData.stocks || [];
});

const filteredReportItems = computed(() => {
    const q = reportSearchQuery.value.trim().toLowerCase();
    if (!q) return reportItems.value;
    return reportItems.value.filter(item =>
        (item.productName && item.productName.toLowerCase().includes(q)) ||
        (item.sku && item.sku.toLowerCase().includes(q)) ||
        (item.categoryName && item.categoryName.toLowerCase().includes(q))
    );
});

const reportSummary = computed(() => {
    const data = reportStore.inventoryData;
    const items = reportItems.value;
    const totalProducts = items.length;
    const totalQty = (data && !Array.isArray(data) && data.totalUnits !== undefined)
        ? Number(data.totalUnits || 0)
        : items.reduce((sum, item) => sum + Number(item.totalQuantity ?? item.quantity ?? 0), 0);
    const totalVal = (data && !Array.isArray(data) && data.totalInventoryValue !== undefined)
        ? Number(data.totalInventoryValue || 0)
        : items.reduce((sum, item) => {
            if (item.totalValue !== undefined && item.totalValue !== null) return sum + Number(item.totalValue);
            const qty = Number(item.totalQuantity ?? item.quantity ?? 0);
            const cost = Number(item.baseCost ?? item.costPrice ?? 0);
            return sum + (qty * cost);
        }, 0);
    const avgCost = totalQty > 0 ? (totalVal / totalQty) : 0;

    return {
        totalProducts,
        totalQty,
        totalVal,
        avgCost
    };
});

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const exportReportCsv = () => {
    const items = filteredReportItems.value;
    if (items.length === 0) return;

    let csvContent = "\uFEFFالمنتج,SKU,الفئة,الكمية,التكلفة الأساسية,إجمالي القيمة,الحالة\n";
    items.forEach(item => {
        const name = `"${(item.productName || '').replace(/"/g, '""')}"`;
        const sku = `"${(item.sku || '').replace(/"/g, '""')}"`;
        const category = `"${(item.categoryName || '').replace(/"/g, '""')}"`;
        const qty = item.totalQuantity ?? item.quantity ?? 0;
        const cost = item.baseCost ?? item.costPrice ?? 0;
        const val = item.totalValue ?? (qty * cost);
        const status = getReportStatusLabel(item.stockStatus || item.status);
        csvContent += `${name},${sku},${category},${qty},${cost},${val},"${status}"\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `تقرير_المخزون_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

const getReportStatusLabel = (status) => {
    if (!status) return locale.value === 'ar' ? 'متوفر' : 'In Stock';
    const s = String(status).toLowerCase();
    if (s.includes('out') || s.includes('نفد') || s.includes('نفذ')) return locale.value === 'ar' ? 'نفد المخزون' : 'Out of Stock';
    if (s.includes('low') || s.includes('منخفض')) return locale.value === 'ar' ? 'مخزون منخفض' : 'Low Stock';
    if (s.includes('expir') || s.includes('منتهي')) return locale.value === 'ar' ? 'دفعة منتهية' : 'Expired Batch';
    return locale.value === 'ar' ? 'متوفر' : 'In Stock';
};

const getReportStatusBadgeClass = (status) => {
    if (!status) return 'status-success';
    const s = String(status).toLowerCase();
    if (s.includes('out') || s.includes('نفد')) return 'status-danger';
    if (s.includes('low') || s.includes('منخفض')) return 'status-warning';
    if (s.includes('expir') || s.includes('منتهي')) return 'status-amber';
    return 'status-success';
};

// ── Help Drawer State ──
const showHelp = ref(false);

const showTransferDialog = ref(false);
const showAddStockDialog = ref(false);
const showHelpDialog = ref(false);
const helpText = ref(null);
const transferItem = ref(null);
const transferQty = ref(1);
const transferDirection = ref("toShelf"); // "toShelf" | "toWarehouse"
const searchQuery = ref("");
const activeFilter = ref("all"); // "all" | "healthy" | "low" | "out" | "expiry"
const productStatusFilter = ref(null); // null = All, true = Active, false = Inactive
const currentTab = ref("data");

const productStatusOptions = [
    { label: 'الكل', value: null },
    { label: 'نشط', value: true },
    { label: 'غير نشط', value: false }
];

// ── Comprehensive Inventory Mini Dashboard Stats ──
const inventoryDetailedStats = computed(() => {
    const items = inventoryStore.inventory || [];
    const now = new Date();
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    let totalUnits = 0;
    let shelfUnits = 0;
    let warehouseUnits = 0;
    let totalValuation = 0;

    let totalBatches = 0;
    let healthyBatches = 0;
    let expiringBatches = 0;
    let expiredBatches = 0;

    let expiringUnits = 0;
    let expiredUnits = 0;
    let healthyUnits = 0;

    // Group items by unique product
    const productMap = new Map();

    items.forEach(item => {
        const sQty = Number(item.shelfStock ?? (item.location === "StoreShelf" ? item.quantity : 0) ?? 0);
        const wQty = Number(item.warehouseStock ?? (item.location === "BackWarehouse" ? item.quantity : 0) ?? 0);
        const tQty = sQty + wQty;
        const cost = Number(item.costPrice || 0);

        totalUnits += tQty;
        shelfUnits += sQty;
        warehouseUnits += wQty;
        totalValuation += tQty * cost;
        totalBatches++;

        const expDate = item.expirationDate ? new Date(item.expirationDate) : null;
        let isExp = false;
        let isExpSoon = false;

        if (expDate && tQty > 0) {
            if (expDate < now) {
                expiredBatches++;
                expiredUnits += tQty;
                isExp = true;
            } else if (expDate <= thirtyDaysFromNow) {
                expiringBatches++;
                expiringUnits += tQty;
                isExpSoon = true;
            } else {
                healthyBatches++;
                healthyUnits += tQty;
            }
        } else {
            healthyBatches++;
            healthyUnits += tQty;
        }

        const pId = item.productId || item.id;
        if (!productMap.has(pId)) {
            productMap.set(pId, { 
                totalQty: 0, 
                totalBatches: 0,
                healthyBatches: 0,
                expiringBatches: 0,
                expiredBatches: 0,
                hasExpired: false, 
                hasExpiringSoon: false 
            });
        }
        const pObj = productMap.get(pId);
        pObj.totalQty += tQty;
        pObj.totalBatches++;
        if (isExp) {
            pObj.hasExpired = true;
            pObj.expiredBatches++;
        }
        if (isExpSoon) {
            pObj.hasExpiringSoon = true;
            pObj.expiringBatches++;
        }
        if (!isExp && !isExpSoon) {
            pObj.healthyBatches++;
        }
    });

    let healthyCount = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    productMap.forEach(prod => {
        if (prod.totalQty <= 0) {
            outOfStockCount++;
        } else if (prod.totalQty <= 5) {
            lowStockCount++;
        } else {
            healthyCount++;
        }
    });

    const pendingReceivingCount = (purchaseStore.pendingReceiving || []).length;
    const backordersCount = (purchaseStore.receivingHistory || []).filter(p => p.receivingStatus === 'PartiallyReceived').length;
    const receivingLogsCount = (purchaseStore.receivingHistory || []).length;

    return {
        totalUnits: inventoryStore.stats?.totalUnits !== undefined && inventoryStore.stats?.totalUnits !== 0 ? inventoryStore.stats.totalUnits : totalUnits,
        totalProducts: productMap.size || items.length,
        totalBatches,
        healthyBatches,
        expiringBatches,
        expiredBatches,
        expiringUnits,
        expiredUnits,
        healthyUnits,
        totalValuation,
        shelfUnits,
        warehouseUnits,
        healthyCount,
        lowStockCount,
        outOfStockCount,
        expiringSoon: expiringBatches,
        expired: expiredBatches,
        pendingReceivingCount,
        backordersCount,
        receivingLogsCount
    };
});

const addStockForm = ref({
    productId: null,
    productUnitId: null, // this maps to originalProductUnitId
    quantity: 1, // originalReceivedQuantity
    batchNumber: "",
    expirationDate: null,
    costPrice: 0,
    location: "StoreShelf"
});

onMounted(() => {
    fetchWithStatusFilter();
    productStore.fetchProducts();
    generateReport();
    purchaseStore.fetchPendingReceiving();
    purchaseStore.fetchReceivingHistory();
});

// ── Pending Receiving Workflow State ──
const pendingSearchQuery = ref("");
const confirmReceivingDialog = ref(false);
const purchaseToReceive = ref(null);
const isReceiving = ref(false);

const filteredPendingPurchases = computed(() => {
    const q = pendingSearchQuery.value.trim().toLowerCase();
    const items = purchaseStore.pendingReceiving || [];
    if (!q) return items;
    return items.filter(p =>
        (p.purchaseNo && p.purchaseNo.toLowerCase().includes(q)) ||
        (p.supplier && p.supplier.toLowerCase().includes(q))
    );
});

const receivingItems = ref([]);
const receivingNotes = ref("");
const discrepancyAction = ref("Backorder"); // "Backorder" | "AdjustInvoice" | "ClaimDamages"
const showRejectDialog = ref(false);
const rejectionReason = ref("");
const isRejecting = ref(false);

const openConfirmReceiving = (purchase) => {
    purchaseToReceive.value = purchase;
    receivingNotes.value = "";
    discrepancyAction.value = "Backorder";
    rejectionReason.value = "";
    showRejectDialog.value = false;

    // Clone items with editable receiving fields
    receivingItems.value = (purchase.items || []).map(item => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        invoicedQty: item.qty || 1,
        receivedQty: item.qty || 1,
        costPrice: item.cost || 0,
        batchNumber: item.batchNumber || `BATCH-${Date.now().toString().slice(-6)}`,
        expirationDate: item.expirationDate ? item.expirationDate.split("T")[0] : "",
        notes: ""
    }));

    confirmReceivingDialog.value = true;
};

const totalInvoicedQty = computed(() => {
    return receivingItems.value.reduce((sum, i) => sum + Number(i.invoicedQty || 0), 0);
});

const totalReceivedQty = computed(() => {
    return receivingItems.value.reduce((sum, i) => sum + Number(i.receivedQty || 0), 0);
});

const hasDeficit = computed(() => {
    return receivingItems.value.some(i => Number(i.receivedQty || 0) < Number(i.invoicedQty || 0));
});

const hasSurplus = computed(() => {
    return receivingItems.value.some(i => Number(i.receivedQty || 0) > Number(i.invoicedQty || 0));
});

const handleConfirmReceiving = async () => {
    if (!purchaseToReceive.value) return;
    isReceiving.value = true;
    try {
        const payload = {
            items: receivingItems.value.map(i => ({
                id: i.id,
                productId: i.productId,
                receivedQuantity: Number(i.receivedQty || 0),
                batchNumber: i.batchNumber,
                expirationDate: i.expirationDate ? new Date(i.expirationDate).toISOString() : null,
                notes: i.notes
            })),
            receivingNotes: receivingNotes.value.trim() || null,
            discrepancyAction: hasDeficit.value ? discrepancyAction.value : "None",
            isRejected: false
        };

        await purchaseStore.receivePurchase(purchaseToReceive.value.id, payload);
        await inventoryStore.fetchInventory();
        confirmReceivingDialog.value = false;
        purchaseToReceive.value = null;
    } catch (e) {
        // error handled in store
    } finally {
        isReceiving.value = false;
    }
};

const handleRejectShipment = async () => {
    if (!purchaseToReceive.value) return;
    if (!rejectionReason.value.trim()) {
        toastStore.addErrorToast(locale.value === 'ar' ? 'يرجى كتابة سبب رفض الشحنة' : 'Please provide a rejection reason');
        return;
    }

    isRejecting.value = true;
    try {
        const payload = {
            isRejected: true,
            rejectionReason: rejectionReason.value.trim(),
            receivingNotes: receivingNotes.value.trim() || null,
            items: []
        };

        await purchaseStore.receivePurchase(purchaseToReceive.value.id, payload);
        showRejectDialog.value = false;
        confirmReceivingDialog.value = false;
        purchaseToReceive.value = null;
    } catch (e) {
        // error handled in store
    } finally {
        isRejecting.value = false;
    }
};

// ── Receiving History / Stock Intake Log State ──
const receivingLogSearchQuery = ref("");
const receivingLogStatusFilter = ref("all");
const selectedReceivingLog = ref(null);
const showReceivingLogDetailDialog = ref(false);
const isPrintingReceivingSlip = ref(false);

const filteredReceivingHistory = computed(() => {
    const q = receivingLogSearchQuery.value.trim().toLowerCase();
    const status = receivingLogStatusFilter.value;
    const items = purchaseStore.receivingHistory || [];

    return items.filter(p => {
        const matchesStatus = status === "all" || p.receivingStatus === status;
        const matchesSearch = !q ||
            (p.purchaseNo && p.purchaseNo.toLowerCase().includes(q)) ||
            (p.supplier && p.supplier.toLowerCase().includes(q)) ||
            (p.receivedByUserName && p.receivedByUserName.toLowerCase().includes(q)) ||
            (p.receivingNotes && p.receivingNotes.toLowerCase().includes(q)) ||
            (p.discrepancyAction && p.discrepancyAction.toLowerCase().includes(q));

        return matchesStatus && matchesSearch;
    });
});

const receivingHistoryStats = computed(() => {
    const list = purchaseStore.receivingHistory || [];
    let totalReceivedInvoices = 0;
    let partialInvoices = 0;
    let rejectedInvoices = 0;
    let totalUnits = 0;
    let totalValue = 0;
    let deficitUnits = 0;
    let totalLineItems = 0;

    list.forEach(p => {
        if (p.receivingStatus === 'Received') totalReceivedInvoices++;
        else if (p.receivingStatus === 'PartiallyReceived') partialInvoices++;
        else if (p.receivingStatus === 'Rejected') rejectedInvoices++;

        const items = p.items || [];
        totalLineItems += items.length;

        if (p.receivingStatus === 'Received' || p.receivingStatus === 'PartiallyReceived') {
            items.forEach(i => {
                const recQty = Number(i.receivedQuantity ?? i.receivedQty ?? i.qty ?? 0);
                const reqQty = Number(i.qty ?? 0);
                const cost = Number(i.cost ?? 0);

                totalUnits += recQty;
                totalValue += recQty * cost;

                if (reqQty > recQty) {
                    deficitUnits += (reqQty - recQty);
                }
            });
        }
    });

    return {
        allCount: list.length,
        totalReceivedInvoices,
        partialInvoices,
        rejectedInvoices,
        totalUnits,
        totalValue,
        deficitUnits,
        totalLineItems
    };
});

const openReceivingLogDetails = (log) => {
    selectedReceivingLog.value = log;
    showReceivingLogDetailDialog.value = true;
};

const printReceivingSlip = async () => {
    if (!selectedReceivingLog.value) return;
    const settings = posStore.settings || {};
    const html = QZService.generateReceivingVoucherHTML(selectedReceivingLog.value, settings);

    if (posStore.useQZTray && posStore.qzPrinterName) {
        try {
            await QZService.printReceipt(posStore.qzPrinterName, html, false);
            toastStore.addSuccessToast("تم إرسال إشعار الاستلام للطباعة الصامتة بنجاح");
            return;
        } catch (err) {
            console.warn("QZ Tray print failed, falling back to browser print:", err);
        }
    }

    QZService.printViaBrowser(html);
};

const getReceivingStatusBadge = (status) => {
    if (status === 'Received') {
        return {
            label: locale.value === 'ar' ? 'تم الاستلام بالمخزن' : 'Received',
            class: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
        };
    }
    if (status === 'PartiallyReceived') {
        return {
            label: locale.value === 'ar' ? 'استلام جزئي (معلقة)' : 'Partially Received',
            class: 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
        };
    }
    if (status === 'Rejected') {
        return {
            label: locale.value === 'ar' ? 'شحنة مرفوضة' : 'Rejected',
            class: 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
        };
    }
    return {
        label: locale.value === 'ar' ? 'بانتظار الاستلام' : 'Pending',
        class: 'bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 border-surface-200 dark:border-surface-700'
    };
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric",
        hour: "2-digit", minute: "2-digit",
    });
};

function fetchWithStatusFilter() {
    const filters = {};
    if (productStatusFilter.value !== null) {
        filters.productStatus = productStatusFilter.value;
    }
    inventoryStore.fetchInventory(filters);
}

watch(productStatusFilter, () => {
    fetchWithStatusFilter();
});

const filteredInventory = computed(() => {
    const q = searchQuery.value.trim().toLowerCase();
    let items = inventoryStore.inventory;
    
    if (q) {
        items = items.filter((item) =>
            (item.productName && item.productName.toLowerCase().includes(q)) ||
            (item.serialNumber && item.serialNumber.toLowerCase().includes(q)) ||
            (item.batchNumber && item.batchNumber.toLowerCase().includes(q))
        );
    }
    
    return items;
});

// ─── Inventory Summary Metrics (now provided by backend stats) ───────────────

const openTransfer = (item, direction = "toShelf") => {
    transferItem.value = item;
    transferDirection.value = direction;
    transferQty.value = 1;
    showTransferDialog.value = true;
};

const handleTransfer = async () => {
    if (!transferItem.value || transferQty.value <= 0) return;

    const from = transferItem.value.location;
    const to = from === "BackWarehouse" ? "StoreShelf" : "BackWarehouse";
    const stockId = transferItem.value.id;

    await inventoryStore.transferStock(transferItem.value.productId, transferQty.value, from, to, stockId);
    showTransferDialog.value = false;
};

const maxTransferQty = () => {
    if (!transferItem.value) return 0;
    return transferItem.value.quantity || 0;
};

// ── Split Batch State & Handlers ──
const showSplitBatchDialog = ref(false);
const isSplittingBatch = ref(false);
const batchToSplit = ref(null);
const productOfBatch = ref(null);
const splitForm = ref({
    batchId: null,
    splitQuantity: 1,
    newBatchNumber: "",
    newExpiryDate: null,
    newLocation: "StoreShelf",
    reason: ""
});

const openSplitBatchDialog = (batch, product) => {
    batchToSplit.value = batch;
    productOfBatch.value = product;
    const defaultNewBatch = batch.batchNumber ? `${batch.batchNumber}-B` : "";
    const expDate = batch.expirationDate ? new Date(batch.expirationDate) : null;
    const formattedExp = expDate && !isNaN(expDate.getTime()) ? expDate.toISOString().split('T')[0] : '';

    const resolvedBatchId = Number(batch.batchId || (batch.locations && batch.locations[0] ? batch.locations[0].id : (typeof batch.id === 'number' ? batch.id : null)));

    splitForm.value = {
        batchId: resolvedBatchId,
        splitQuantity: Math.min(1, Math.max(1, Math.floor((batch.quantity || 1) / 2))),
        newBatchNumber: defaultNewBatch,
        newExpiryDate: formattedExp,
        newLocation: batch.location === "BackWarehouse" ? "StoreShelf" : "BackWarehouse",
        reason: ""
    };
    showSplitBatchDialog.value = true;
};

const handleConfirmSplitBatch = async () => {
    if (!batchToSplit.value) return;
    const resolvedBatchId = parseInt(splitForm.value.batchId, 10);
    if (!resolvedBatchId || isNaN(resolvedBatchId)) {
        toastStore.addErrorToast(locale.value === 'ar' ? 'تعذر تحديد معرف التشغيلة المسجل بالخادم' : 'Invalid batch identifier');
        return;
    }

    const maxQty = Number(batchToSplit.value.quantity || 0);
    const splitQty = Number(splitForm.value.splitQuantity || 0);

    if (splitQty <= 0) {
        toastStore.addWarningToast(locale.value === 'ar' ? 'الرجاء إدخال كمية أكبر من الصفر' : 'Split quantity must be greater than zero');
        return;
    }
    if (splitQty >= maxQty) {
        toastStore.addWarningToast(locale.value === 'ar' ? 'يجب أن تكون الكمية المفصولة أقل من إجمالي رصيد الدفعة' : 'Split quantity must be less than the total batch quantity');
        return;
    }

    isSplittingBatch.value = true;
    try {
        const payload = {
            batchId: resolvedBatchId,
            splitQuantity: splitQty,
            newBatchNumber: splitForm.value.newBatchNumber?.trim() || undefined,
            newExpiryDate: splitForm.value.newExpiryDate ? new Date(splitForm.value.newExpiryDate).toISOString() : undefined,
            newLocation: splitForm.value.newLocation || undefined,
            reason: splitForm.value.reason?.trim() || undefined
        };

        await inventoryStore.splitBatch(payload);
        showSplitBatchDialog.value = false;
    } catch (err) {
        // Handled cleanly
    } finally {
        isSplittingBatch.value = false;
    }
};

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

const onExpirationDateChange = () => {
    if (addStockForm.value.expirationDate) {
        const product = productStore.products.find(p => p.id === addStockForm.value.productId);
        addStockForm.value.batchNumber = generateBatchNumber(product, addStockForm.value.expirationDate);
    } else {
        addStockForm.value.batchNumber = "";
    }
};

const onProductSelectChange = () => {
    if (addStockForm.value.expirationDate) {
        const product = productStore.products.find(p => p.id === addStockForm.value.productId);
        addStockForm.value.batchNumber = generateBatchNumber(product, addStockForm.value.expirationDate);
    }
};

const regenerateBatchNumber = () => {
    if (!addStockForm.value.expirationDate) {
        toastStore.addWarningToast("يرجى اختيار تاريخ الصلاحية أولاً لتوليد رقم الدفعة.");
        return;
    }
    const product = productStore.products.find(p => p.id === addStockForm.value.productId);
    addStockForm.value.batchNumber = generateBatchNumber(product, addStockForm.value.expirationDate);
};

const handleBatchFieldClick = () => {
    if (!addStockForm.value.expirationDate) {
        toastStore.addWarningToast("يرجى إدخال تاريخ الصلاحية أولاً لتوليد رقم الدفعة.");
    }
};

const openAddStock = () => {
    addStockForm.value = {
        productId: null,
        productUnitId: null,
        quantity: 1,
        batchNumber: "",
        expirationDate: null,
        costPrice: 0,
        location: "StoreShelf"
    };
    showAddStockDialog.value = true;
};

const selectedProductUnits = computed(() => {
    if (!addStockForm.value.productId) return [];
    const p = productStore.products.find(x => x.id === addStockForm.value.productId);
    return p ? p.units || [] : [];
});

const calculateBaseQuantity = computed(() => {
    if (!addStockForm.value.productId || !addStockForm.value.productUnitId || !addStockForm.value.quantity) return 0;
    const unit = selectedProductUnits.value.find(u => u.id === addStockForm.value.productUnitId) || selectedProductUnits.value.find(u => u.name === addStockForm.value.productUnitId);
    if (!unit) return addStockForm.value.quantity;
    return addStockForm.value.quantity * (unit.factor || 1);
});

const submitAddStock = async () => {
    if (!addStockForm.value.productId || !addStockForm.value.productUnitId) return;
    
    // Format expiration date if exists 
    let expDate = null;
    if (addStockForm.value.expirationDate) {
        const d = new Date(addStockForm.value.expirationDate);
        expDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    const unit = selectedProductUnits.value.find(u => u.id === addStockForm.value.productUnitId) || selectedProductUnits.value.find(u => u.name === addStockForm.value.productUnitId);
    
    // Assuming backend endpoint /api/inventory (from addInventoryStock) accepts:
    // productId, quantity (which is the original unit qty if we send unitId too? Wait. 
    // Wait, the prompt says "Let them enter quantity in that unit. Display system-calculated base quantity. Send originalProductUnitId and originalReceivedQuantity". 
    // And CreateInventoryStockDto has "quantity" which is the base quantity, and we should also send "originalReceivedQuantity" and "originalProductUnitId"?
    // The prompt says: "Send originalProductUnitId and originalReceivedQuantity so the backend can log the original receipt."
    
    await inventoryStore.addInventoryStock({
        productId: addStockForm.value.productId,
        quantity: calculateBaseQuantity.value, // Send base quantity as main quantity
        originalReceivedQuantity: addStockForm.value.quantity,
        originalProductUnitId: unit?.id || null,
        batchNumber: addStockForm.value.batchNumber,
        expirationDate: expDate,
        costPrice: addStockForm.value.costPrice,
        location: addStockForm.value.location
    });
    
    showAddStockDialog.value = false;
};

const openHelp = async () => {
    showHelpDialog.value = true;
    if (!helpText.value) {
        helpText.value = await inventoryStore.fetchInventoryExplanation();
    }
};

// ── Inventory Help Guide Content ──
const inventoryHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'إدارة المخزون والتخزين متعدد المواقع' : 'Multi-Location Inventory Management',
            icon: Warehouse,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'فصل رصيد الرف عن المستودع' : 'Store Shelf vs Back Warehouse',
                    desc: isAr ? 'يتم تتبع رصيد الرف المخصص للبيع الفوري بشكل مستقل عن رصيد المستودع الخلفي.' : 'Store shelf stock available for POS is tracked separately from bulk back-warehouse stock.'
                },
                {
                    title: isAr ? 'مناقلات المخزون الفورية (Stock Transfer)' : 'Instant Stock Transfers',
                    desc: isAr ? 'انقل البضائع بسهولة بين الرف والمستودع بضغطة زر مع تسجيل حركة المناقلة.' : 'Seamlessly transfer stock between shelf and warehouse with automatic movement logging.'
                },
                {
                    title: isAr ? 'تتبع الباتشات وتواريخ الصلاحية (Batch & Expiry)' : 'Batch & Expiry Date Tracking',
                    desc: isAr ? 'تتبع تواريخ الصلاحية ورقم التشغيلة لكل شحنة مع تنبيهات تلقائية للأصناف المقاربة على الانتهاء.' : 'Track lot/batch numbers and expiration dates with automatic near-expiry alerts.'
                }
            ]
        }
    ];
});

const inventoryHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'تأكد من نقل الكميات الكافية إلى الرفوف لتفادي رفض إضافتها للسلة في شاشة البيع.',
        'يمكنك استعراض تقرير المخزون وقيمته المالية وتاريخ انتهاء الصلاحية من تبويب التقارير.'
    ] : [
        'Ensure shelf stock is adequately replenished to avoid out-of-stock prompts during checkout.',
        'View inventory valuation, batch logs, and expiration timeline in the Reports tab.'
    ];
});
</script>

<template>
    <div class="inventory-page">
        <!-- Header -->
        <div class="inventory-header no-print">
            <div class="header-start">
                <div class="header-icon-wrap">
                    <Warehouse :size="26" />
                </div>
                <div class="header-text">
                    <h1 class="inventory-title">{{ inventoryLabels.title }}</h1>
                    <p class="inventory-subtitle">{{ inventoryLabels.subtitle }}</p>
                </div>
                <button class="help-btn" @click="showHelp = true" :aria-label="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
            </div>
            <Button :label="$t('purchases.receiveStock')" @click="openAddStock" class="add-stock-btn">
                <template #icon><Plus :size="18" /></template>
            </Button>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'إدارة المخزون والتخزين' : 'Inventory & Warehouse Management'"
            :page-subtitle="locale === 'ar' ? 'متابعة حركة المخزون، الباتشات، والنقل بين المستودع والرفوف' : 'Stock movements, lot batches, shelf replenishment, and multi-location tracking'"
            :page-icon="Warehouse"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="inventoryHelpSections"
            :tips="inventoryHelpTips"
        />

        <Tabs v-model:value="currentTab">
            <TabList class="no-print">
                <Tab value="data"><List class="inline-block me-2" :size="16" />{{ $t('inventory.title') }}</Tab>
                <Tab value="pending-receiving">
                    <Truck class="inline-block me-2" :size="16" />
                    {{ locale === 'ar' ? 'شحنات بانتظار الاستلام' : 'Pending Shipments' }}
                    <span v-if="purchaseStore.pendingReceiving && purchaseStore.pendingReceiving.length > 0" class="ms-2 px-2 py-0.5 text-xs font-bold rounded-full bg-amber-500 text-white animate-pulse">
                        {{ purchaseStore.pendingReceiving.length }}
                    </span>
                </Tab>
                <Tab value="receiving-log">
                    <History class="inline-block me-2" :size="16" />
                    {{ locale === 'ar' ? 'سجل استلام المخزن' : 'Stock Intake Log' }}
                    <span v-if="purchaseStore.receivingHistory && purchaseStore.receivingHistory.length > 0" class="ms-2 px-2 py-0.5 text-xs font-semibold rounded-full bg-surface-200 dark:bg-surface-700 text-surface-700 dark:text-surface-300">
                        {{ purchaseStore.receivingHistory.length }}
                    </span>
                </Tab>
                <Tab value="report"><FileText class="inline-block me-2" :size="16" />{{ $t('reports.title') }}</Tab>
            </TabList>
            
            <TabPanels>
                <TabPanel value="data" class="px-0 py-4">
        <!-- ═══ Clean Modern Executive Mini Dashboard ═══ -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 mb-5 no-print">
            <!-- 1. Total Stock & Valuation -->
            <div
                class="executive-kpi-card"
                :class="{ 'card-active': activeFilter === 'all' }"
                @click="activeFilter = 'all'"
                :title="locale === 'ar' ? 'عرض كافة الأصناف بالمخزن' : 'View all inventory items'"
            >
                <div class="kpi-top">
                    <div class="kpi-icon-box bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                        <Package :size="20" />
                    </div>
                    <span class="kpi-badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 font-mono">
                        {{ inventoryDetailedStats.totalProducts }} {{ locale === 'ar' ? 'صنف' : 'items' }}
                    </span>
                </div>
                <div class="kpi-main">
                    <div class="kpi-value font-mono">{{ inventoryDetailedStats.totalUnits }}</div>
                    <div class="kpi-label">{{ locale === 'ar' ? 'إجمالي رصيد المخزون' : 'Total Stock in Hand' }}</div>
                </div>
                <div class="kpi-footer">
                    <span class="text-surface-400 text-[11px]">{{ locale === 'ar' ? 'التقييم:' : 'Valuation:' }}</span>
                    <span class="font-mono font-bold text-surface-800 dark:text-surface-200 text-xs">{{ formatCurrency(inventoryDetailedStats.totalValuation) }}</span>
                </div>
            </div>

            <!-- 2. Location Distribution (Shelf vs Warehouse) -->
            <div class="executive-kpi-card" @click="activeFilter = 'all'" :title="locale === 'ar' ? 'توزيع الكميات بين الرف والمستودع' : 'Stock distribution between shelf and warehouse'">
                <div class="kpi-top">
                    <div class="kpi-icon-box bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                        <Warehouse :size="20" />
                    </div>
                    <span class="kpi-badge bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300 font-mono">
                        {{ Math.round((inventoryDetailedStats.warehouseUnits / (inventoryDetailedStats.totalUnits || 1)) * 100) }}% {{ locale === 'ar' ? 'بالمستودع' : 'warehouse' }}
                    </span>
                </div>
                <div class="kpi-main">
                    <div class="kpi-value font-mono text-blue-600 dark:text-blue-400">{{ inventoryDetailedStats.warehouseUnits }}</div>
                    <div class="kpi-label">{{ locale === 'ar' ? 'المخزون بالمستودع الخلفي' : 'Back Warehouse Stock' }}</div>
                </div>
                <div class="kpi-footer">
                    <span class="text-surface-400 text-[11px]">{{ locale === 'ar' ? 'على الرف بالعرض:' : 'On Shelf:' }}</span>
                    <span class="font-mono font-bold text-surface-800 dark:text-surface-200 text-xs">{{ inventoryDetailedStats.shelfUnits }} {{ locale === 'ar' ? 'وحدة' : 'units' }}</span>
                </div>
            </div>

            <!-- 3. Stock Health & Healthy Batches -->
            <div
                class="executive-kpi-card"
                :class="{ 'card-active': activeFilter === 'healthy' }"
                @click="activeFilter = (activeFilter === 'healthy' ? 'all' : 'healthy')"
                :title="locale === 'ar' ? 'تصفية الأصناف والتشغيلات السليمة' : 'Filter healthy stock items'"
            >
                <div class="kpi-top">
                    <div class="kpi-icon-box bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400">
                        <CheckCircle2 :size="20" />
                    </div>
                    <span class="kpi-badge bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300 font-mono">
                        {{ inventoryDetailedStats.healthyBatches }} / {{ inventoryDetailedStats.totalBatches }} {{ locale === 'ar' ? 'تشغيلة سليمة' : 'healthy' }}
                    </span>
                </div>
                <div class="kpi-main">
                    <div class="kpi-value font-mono text-teal-600 dark:text-teal-400">{{ inventoryDetailedStats.healthyUnits }}</div>
                    <div class="kpi-label">{{ locale === 'ar' ? 'رصيد التشغيلات السارية' : 'Healthy Batches Stock' }}</div>
                </div>
                <div class="kpi-footer">
                    <span v-if="inventoryDetailedStats.lowStockCount > 0" class="text-amber-600 dark:text-amber-400 font-bold text-[11px]">
                        ⚠️ {{ inventoryDetailedStats.lowStockCount }} {{ locale === 'ar' ? 'صنف منخفض' : 'low' }}
                    </span>
                    <span v-if="inventoryDetailedStats.outOfStockCount > 0" class="text-rose-600 dark:text-rose-400 font-bold text-[11px]">
                        🚫 {{ inventoryDetailedStats.outOfStockCount }} {{ locale === 'ar' ? 'صنف نافد' : 'out' }}
                    </span>
                    <span v-if="inventoryDetailedStats.lowStockCount === 0 && inventoryDetailedStats.outOfStockCount === 0" class="text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
                        ✓ {{ locale === 'ar' ? 'كافة الأصناف برصيد آمن' : 'All safe' }}
                    </span>
                </div>
            </div>

            <!-- 4. Granular Batch & Expiry Alerts -->
            <div
                class="executive-kpi-card"
                :class="{ 'card-active': activeFilter === 'expiry' }"
                @click="activeFilter = (activeFilter === 'expiry' ? 'all' : 'expiry')"
                :title="locale === 'ar' ? 'تصفية التشغيلات المنتهية وقريبة الانتهاء' : 'Filter expiring and expired batches'"
            >
                <div class="kpi-top">
                    <div class="kpi-icon-box bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                        <Clock :size="20" />
                    </div>
                    <span class="kpi-badge" :class="(inventoryDetailedStats.expiringBatches + inventoryDetailedStats.expiredBatches) > 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 font-bold' : 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400'">
                        {{ (inventoryDetailedStats.expiringBatches + inventoryDetailedStats.expiredBatches) > 0 ? `${inventoryDetailedStats.expiringBatches + inventoryDetailedStats.expiredBatches} ${locale === 'ar' ? 'تشغيلة متأثرة' : 'batches'}` : (locale === 'ar' ? 'ساري' : 'Good') }}
                    </span>
                </div>
                <div class="kpi-main">
                    <div class="kpi-value font-mono" :class="(inventoryDetailedStats.expiringBatches + inventoryDetailedStats.expiredBatches) > 0 ? 'text-amber-600 dark:text-amber-400' : ''">
                        {{ inventoryDetailedStats.expiringUnits + inventoryDetailedStats.expiredUnits }}
                    </div>
                    <div class="kpi-label">{{ locale === 'ar' ? 'قطع التشغيلات المتأثرة' : 'Affected Batch Units' }}</div>
                </div>
                <div class="kpi-footer">
                    <span v-if="inventoryDetailedStats.expiringBatches > 0" class="text-amber-600 dark:text-amber-400 font-semibold text-[11px]">
                        ⏳ {{ inventoryDetailedStats.expiringBatches }} {{ locale === 'ar' ? 'تشغيلة تنتهي قريباً' : 'soon' }}
                    </span>
                    <span v-if="inventoryDetailedStats.expiredBatches > 0" class="text-rose-600 dark:text-rose-400 font-semibold text-[11px]">
                        ❌ {{ inventoryDetailedStats.expiredBatches }} {{ locale === 'ar' ? 'تشغيلة منتهية' : 'expired' }}
                    </span>
                    <span v-if="inventoryDetailedStats.expiringBatches === 0 && inventoryDetailedStats.expiredBatches === 0" class="text-surface-400 text-[11px]">
                        {{ locale === 'ar' ? 'كافة الصلاحيات سارية' : 'All valid' }}
                    </span>
                </div>
            </div>

            <!-- 5. Inbound Logistics & Receiving -->
            <div
                class="executive-kpi-card"
                :class="{ 'card-active': currentTab === 'pending-receiving' || currentTab === 'receiving-log' }"
                @click="currentTab = (inventoryDetailedStats.pendingReceivingCount > 0 ? 'pending-receiving' : 'receiving-log')"
                :title="locale === 'ar' ? 'الانتقال لتبويب شحنات الاستلام' : 'Go to receiving shipments'"
            >
                <div class="kpi-top">
                    <div class="kpi-icon-box bg-purple-50 text-purple-600 dark:bg-purple-950/50 dark:text-purple-400">
                        <Truck :size="20" />
                    </div>
                    <span class="kpi-badge" :class="inventoryDetailedStats.pendingReceivingCount > 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 animate-pulse font-bold' : 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400'">
                        {{ inventoryDetailedStats.pendingReceivingCount > 0 ? (locale === 'ar' ? 'شحنات واردة' : 'Incoming') : (locale === 'ar' ? 'مكتمل' : 'Clear') }}
                    </span>
                </div>
                <div class="kpi-main">
                    <div class="kpi-value font-mono" :class="inventoryDetailedStats.pendingReceivingCount > 0 ? 'text-amber-600 dark:text-amber-400' : ''">
                        {{ inventoryDetailedStats.pendingReceivingCount }}
                    </div>
                    <div class="kpi-label">{{ locale === 'ar' ? 'شحنات قيد الاستلام' : 'Pending Intake' }}</div>
                </div>
                <div class="kpi-footer">
                    <span class="text-surface-400 text-[11px]">{{ locale === 'ar' ? 'السجل:' : 'Logs:' }}</span>
                    <span class="font-mono font-bold text-surface-800 dark:text-surface-200 text-xs">{{ inventoryDetailedStats.receivingLogsCount }} {{ locale === 'ar' ? 'حركة استلام' : 'intakes' }}</span>
                </div>
            </div>
        </div>

        <!-- Table Container Card -->
        <div class="inventory-card">
            <!-- Filter Bar -->
            <div class="inventory-filter-bar">
                <div class="search-input-wrap">
                    <Search :size="16" class="search-icon" />
                    <InputText
                        v-model="searchQuery"
                        :placeholder="$t('products.searchPlaceholder')"
                        class="pr-10 pl-4 w-full search-input"
                        autocomplete="off"
                        size="small"
                    />
                </div>
                <Select
                    v-model="productStatusFilter"
                    :options="productStatusOptions"
                    optionLabel="label"
                    optionValue="value"
                    :placeholder="$t('common.status')"
                    class="status-filter-select"
                    size="small"
                />
            </div>

            <!-- Inventory Table -->
            <InventoryTable 
                :items="filteredInventory" 
                :loading="inventoryStore.loading"
                :active-filter="activeFilter"
                @transfer="(loc, direction) => openTransfer(loc, direction)"
                @split-batch="(batch, product) => openSplitBatchDialog(batch, product)"
            />
        </div>
                </TabPanel>

                <TabPanel value="report" class="px-0 py-2">
                    <!-- Clean Executive Report Toolbar -->
                    <div class="report-toolbar-card no-print mb-4">
                        <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                            <!-- Left: Date Filters & Presets -->
                            <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                                <div class="flex items-center gap-2">
                                    <span class="text-xs font-bold text-surface-500">الفترة:</span>
                                    <InputText type="date" v-model="reportForm.startDate" class="report-date-input" size="small" />
                                    <span class="text-surface-400 text-xs">إلى</span>
                                    <InputText type="date" v-model="reportForm.endDate" class="report-date-input font-mono" size="small" />
                                </div>
                                <Button :label="locale === 'ar' ? 'تحديث' : 'Refresh'" @click="generateReport" :loading="reportStore.isLoading" size="small" severity="primary">
                                    <template #icon><RefreshCw :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>

                            <!-- Right: Search & Actions -->
                            <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                                <div class="relative w-full sm:w-64">
                                    <Search :size="15" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                    <InputText
                                        v-model="reportSearchQuery"
                                        :placeholder="locale === 'ar' ? 'بحث في الأصناف...' : 'Search items...'"
                                        class="ps-9 pe-3 w-full"
                                        size="small"
                                    />
                                </div>
                                <Button v-if="reportStore.inventoryData" :label="locale === 'ar' ? 'طباعة' : 'Print'" severity="secondary" outlined size="small" @click="printReport">
                                    <template #icon><Printer :size="14" class="me-1.5" /></template>
                                </Button>
                                <Button v-if="reportStore.inventoryData" :label="locale === 'ar' ? 'تصدير Excel' : 'Export Excel'" severity="secondary" outlined size="small" @click="exportReportCsv">
                                    <template #icon><Download :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Report Document View -->
                    <div v-if="reportStore.inventoryData" class="report-document-container">
                        <!-- Official Clean Printable Header -->
                        <div class="print-official-header">
                            <div class="print-header-content">
                                <div class="print-header-brand">
                                    <h2>{{ locale === 'ar' ? 'تقرير جرد وتقييم المخزون المالي' : 'Inventory Valuation & Stock Report' }}</h2>
                                    <p>{{ locale === 'ar' ? 'نظام إدارة نقاط البيع والمستودعات' : 'POS & Inventory Management System' }}</p>
                                </div>
                                <div class="print-header-meta font-mono">
                                    <p><span>{{ locale === 'ar' ? 'الفترة:' : 'Period:' }}</span> {{ reportForm.startDate }} {{ locale === 'ar' ? 'إلى' : 'to' }} {{ reportForm.endDate }}</p>
                                    <p><span>{{ locale === 'ar' ? 'تاريخ الاستخراج:' : 'Extracted:' }}</span> {{ new Date().toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' }) }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- Sleek Metric Strip -->
                        <div class="report-kpi-grid mb-4">
                            <div class="report-kpi-card highlight-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي قيمة المخزون' : 'Total Inventory Value' }}</span>
                                    <div class="kpi-icon-pill green">
                                        <DollarSign :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-emerald-600 dark:text-emerald-400 font-mono">
                                    {{ formatCurrency(reportSummary.totalVal) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'حسب تكلفة الشراء الأساسية' : 'Based on base purchase cost' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي عدد الأصناف' : 'Total Item Count' }}</span>
                                    <div class="kpi-icon-pill blue">
                                        <Package :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-surface-900 dark:text-surface-100 font-mono">
                                    {{ (reportSummary.totalProducts || 0).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US') }} <span class="text-xs font-normal text-surface-500 font-sans">{{ locale === 'ar' ? 'صنف مسجل' : 'registered items' }}</span>
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'المنتجات النشطة في النظام' : 'Active items in system' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي كمية الوحدات' : 'Total Unit Stock' }}</span>
                                    <div class="kpi-icon-pill purple">
                                        <Layers :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-indigo-600 dark:text-indigo-400 font-mono">
                                    {{ (reportSummary.totalQty || 0).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US') }} <span class="text-xs font-normal text-surface-500 font-sans">{{ locale === 'ar' ? 'وحدة' : 'units' }}</span>
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'في الرفوف والمستودع' : 'In shelves & storage' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'متوسط تكلفة القطعة' : 'Average Unit Cost' }}</span>
                                    <div class="kpi-icon-pill amber">
                                        <TrendingUp :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-surface-800 dark:text-surface-200 font-mono">
                                    {{ formatCurrency(reportSummary.avgCost) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'متوسط مرجح للوحدة' : 'Weighted average cost' }}</div>
                            </div>
                        </div>

                        <!-- Report Data Sheet Table -->
                        <div class="report-sheet-card">
                            <div class="report-sheet-header no-print">
                                <div class="flex items-center gap-2">
                                    <FileText :size="18" class="text-primary-600" />
                                    <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">{{ locale === 'ar' ? 'تفاصيل رصيد الأصناف وتقييماتها' : 'Stock Balance & Valuations' }}</span>
                                </div>
                                <span class="text-xs text-surface-500 font-mono">{{ locale === 'ar' ? `عدد النتائج: ${filteredReportItems.length} صنف` : `Results: ${filteredReportItems.length} items` }}</span>
                            </div>

                            <DataTable
                                :value="filteredReportItems"
                                :paginator="!isPrinting"
                                :rows="isPrinting ? 999999 : 15"
                                :rowsPerPageOptions="[15, 30, 50, 100]"
                                stripedRows
                                removableSort
                                class="clean-report-datatable"
                            >
                                <Column field="productName" :header="locale === 'ar' ? 'الصنف / المنتج' : 'Item / Product'" sortable style="width: 30%">
                                    <template #body="{ data }">
                                        <div class="flex flex-col">
                                            <span class="font-bold text-surface-900 dark:text-surface-100 text-sm leading-tight">{{ data.productName }}</span>
                                            <span class="text-[11px] text-surface-400 font-mono mt-0.5" v-if="data.sku">
                                                {{ data.sku }}
                                            </span>
                                        </div>
                                    </template>
                                </Column>

                                <Column field="categoryName" :header="$t('products.category')" sortable style="width: 15%">
                                    <template #body="{ data }">
                                        <span class="report-category-pill">
                                            {{ data.categoryName || (locale === 'ar' ? 'عام' : 'General') }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="totalQuantity" :header="locale === 'ar' ? 'الكمية بالرصيد' : 'Stock Quantity'" sortable style="width: 15%; text-align: center">
                                    <template #body="{ data }">
                                        <span class="font-bold text-surface-900 dark:text-surface-100 text-sm font-mono">
                                            {{ (data.totalQuantity ?? data.quantity ?? 0).toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-US') }}
                                        </span>
                                        <span class="text-xs text-surface-400 ms-1">{{ locale === 'ar' ? 'وحدة' : 'units' }}</span>
                                    </template>
                                </Column>

                                <Column field="totalValue" :header="locale === 'ar' ? 'التكلفة والإجمالي' : 'Cost & Total'" sortable style="width: 25%; text-align: end">
                                    <template #body="{ data }">
                                        <div class="flex flex-col items-end">
                                            <span class="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                                                {{ formatCurrency(data.totalValue ?? ((data.totalQuantity ?? data.quantity ?? 0) * (data.baseCost ?? data.costPrice ?? 0))) }}
                                            </span>
                                            <span class="text-[11px] text-surface-500 font-mono mt-0.5">
                                                {{ locale === 'ar' ? 'سعر الوحدة:' : 'Unit:' }} {{ formatCurrency(data.baseCost ?? data.costPrice ?? 0) }}
                                            </span>
                                        </div>
                                    </template>
                                </Column>

                                <Column field="stockStatus" :header="$t('common.status')" sortable style="width: 15%; text-align: center">
                                    <template #body="{ data }">
                                        <span class="clean-status-tag" :class="getReportStatusBadgeClass(data.stockStatus || data.status)">
                                            {{ getReportStatusLabel(data.stockStatus || data.status) }}
                                        </span>
                                    </template>
                                </Column>

                                <!-- Summary Footer Row -->
                                <template #footer>
                                    <div class="report-table-footer">
                                        <div class="footer-stat">
                                            <span class="footer-label">إجمالي الأصناف:</span>
                                            <span class="footer-value">{{ filteredReportItems.length }}</span>
                                        </div>
                                        <div class="footer-stat">
                                            <span class="footer-label">إجمالي الكمية:</span>
                                            <span class="footer-value">{{ (reportSummary.totalQty || 0).toLocaleString('ar-EG') }} وحدة</span>
                                        </div>
                                        <div class="footer-stat highlight">
                                            <span class="footer-label">إجمالي قيمة المخزون:</span>
                                            <span class="footer-value-highlight">{{ formatCurrency(reportSummary.totalVal) }}</span>
                                        </div>
                                    </div>
                                </template>
                            </DataTable>
                        </div>
                    </div>
                </TabPanel>

                <!-- ═══ Tab 3: Pending Shipments Receiving ═══ -->
                <TabPanel value="pending-receiving" class="px-0 py-4">
                    <!-- Info Banner -->
                    <div class="p-4 rounded-xl bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/20 mb-4 flex items-center justify-between gap-4 flex-wrap">
                        <div class="flex items-center gap-3">
                            <div class="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center flex-shrink-0">
                                <Truck :size="22" />
                            </div>
                            <div>
                                <h3 class="font-bold text-sm text-surface-900 dark:text-surface-100">
                                    {{ locale === 'ar' ? 'طلبات استلام شحنات المشتريات بالمخزن' : 'Warehouse Purchase Receiving Orders' }}
                                </h3>
                                <p class="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
                                    {{ locale === 'ar' 
                                        ? 'فواتير المشتريات المسجلة لا تدخل رصيد المخزن تلقائياً إلا بعد قيام موظف المخزن بفحص الشحنة وتأكيد الاستلام.' 
                                        : 'Purchased goods do not enter inventory until warehouse staff verifies items and confirms receipt.' }}
                                </p>
                            </div>
                        </div>
                        <Button
                            :label="locale === 'ar' ? 'تحديث الطلبات' : 'Refresh'"
                            severity="secondary"
                            size="small"
                            outlined
                            @click="purchaseStore.fetchPendingReceiving"
                            :loading="purchaseStore.loading"
                        >
                            <template #icon><RefreshCw :size="14" class="me-1" /></template>
                        </Button>
                    </div>

                    <!-- Pending Shipments Table Card -->
                    <div class="inventory-card">
                        <!-- Filter Bar -->
                        <div class="inventory-filter-bar">
                            <div class="search-input-wrap">
                                <Search :size="16" class="search-icon" />
                                <InputText
                                    v-model="pendingSearchQuery"
                                    :placeholder="locale === 'ar' ? 'بحث برقم الفاتورة أو اسم المورد...' : 'Search by invoice # or supplier...'"
                                    class="pr-10 pl-4 w-full search-input"
                                    autocomplete="off"
                                    size="small"
                                />
                            </div>
                        </div>

                        <!-- DataTable -->
                        <DataTable
                            :value="filteredPendingPurchases"
                            :loading="purchaseStore.loading"
                            paginator
                            :rows="10"
                            :rowsPerPageOptions="[10, 20, 50]"
                            :emptyMessage="locale === 'ar' ? 'لا توجد شحنات معلقة بانتظار الاستلام حالياً' : 'No pending shipments awaiting receipt'"
                            stripedRows
                            class="inventory-table"
                        >
                            <Column field="purchaseNo" :header="locale === 'ar' ? 'رقم الفاتورة' : 'Invoice #'" sortable style="width: 18%">
                                <template #body="{ data }">
                                    <div class="flex items-center gap-2">
                                        <div class="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center flex-shrink-0">
                                            <Receipt :size="14" />
                                        </div>
                                        <span class="font-mono font-bold text-xs text-primary-600 dark:text-primary-400">{{ data.purchaseNo }}</span>
                                    </div>
                                </template>
                            </Column>

                            <Column field="supplier" :header="locale === 'ar' ? 'المورد وتاريخ الشراء' : 'Supplier & Date'" sortable style="width: 25%">
                                <template #body="{ data }">
                                    <div class="flex flex-col">
                                        <span class="font-bold text-xs text-surface-900 dark:text-surface-100">{{ data.supplier }}</span>
                                        <span class="text-[11px] text-surface-400 font-mono mt-0.5">{{ formatDate(data.date) }}</span>
                                    </div>
                                </template>
                            </Column>

                            <Column :header="locale === 'ar' ? 'الأصناف والكميات' : 'Items & Quantities'" style="width: 32%">
                                <template #body="{ data }">
                                    <div class="flex flex-col gap-1">
                                        <div class="flex items-center gap-1.5 flex-wrap">
                                            <span v-for="(item, idx) in (data.items || []).slice(0, 3)" :key="idx" class="px-2 py-0.5 rounded-md bg-surface-100 dark:bg-surface-800 text-[11px] font-medium text-surface-700 dark:text-surface-300 border border-surface-200 dark:border-surface-700">
                                                {{ item.productName }} <strong class="font-mono text-primary-600 dark:text-primary-400">({{ item.qty }})</strong>
                                            </span>
                                            <span v-if="(data.items || []).length > 3" class="text-[10px] text-surface-400 font-mono">
                                                +{{ data.items.length - 3 }} {{ locale === 'ar' ? 'أصناف أخرى' : 'more' }}
                                            </span>
                                        </div>
                                        <span class="text-[10px] text-surface-400">
                                            {{ locale === 'ar' ? 'إجمالي الأصناف:' : 'Total items:' }} <strong>{{ data.items?.length || data.itemNo || 0 }}</strong>
                                        </span>
                                    </div>
                                </template>
                            </Column>

                            <Column field="total" :header="locale === 'ar' ? 'إجمالي القيمة' : 'Total Amount'" sortable style="width: 15%">
                                <template #body="{ data }">
                                    <span class="font-mono font-bold text-xs text-surface-800 dark:text-surface-200">{{ formatCurrency(data.total) }}</span>
                                </template>
                            </Column>

                            <Column :header="$t('common.actions')" style="width: 10%; text-align: center">
                                <template #body="{ data }">
                                    <Button
                                        :label="locale === 'ar' ? 'استلام المخزون' : 'Receive'"
                                        severity="success"
                                        size="small"
                                        @click="openConfirmReceiving(data)"
                                        class="cursor-pointer"
                                    >
                                        <template #icon><CheckCircle2 :size="14" class="me-1" /></template>
                                    </Button>
                                </template>
                            </Column>
                        </DataTable>
                    </div>
                </TabPanel>

                <!-- ════════════════════════════════════════════════════════════ -->
                <!-- ═══ Tab Panel: Receiving History & Stock Intake Log ════════ -->
                <!-- ════════════════════════════════════════════════════════════ -->
                <TabPanel value="receiving-log" class="px-0 py-4">
                    <!-- ═══ Clean Executive Mini Dashboard for Stock Intake Log ═══ -->
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-5 no-print">
                        <!-- 1. Total Intake Records -->
                        <div
                            class="executive-kpi-card"
                            :class="{ 'card-active': receivingLogStatusFilter === 'all' }"
                            @click="receivingLogStatusFilter = 'all'"
                            :title="locale === 'ar' ? 'عرض كافة سجلات الاستلام' : 'View all intake records'"
                        >
                            <div class="kpi-top">
                                <div class="kpi-icon-box bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                                    <History :size="20" />
                                </div>
                                <span class="kpi-badge bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300 font-mono">
                                    {{ receivingHistoryStats.totalLineItems }} {{ locale === 'ar' ? 'صنف مفحوص' : 'items' }}
                                </span>
                            </div>
                            <div class="kpi-main">
                                <div class="kpi-value font-mono">{{ receivingHistoryStats.allCount }}</div>
                                <div class="kpi-label">{{ locale === 'ar' ? 'إجمالي حركات الاستلام' : 'Total Intake Operations' }}</div>
                            </div>
                            <div class="kpi-footer">
                                <span class="text-surface-400 text-[11px]">{{ locale === 'ar' ? 'القيمة المستلمة:' : 'Inbound Value:' }}</span>
                                <span class="font-mono font-bold text-surface-800 dark:text-surface-200 text-xs">{{ formatCurrency(receivingHistoryStats.totalValue) }}</span>
                            </div>
                        </div>

                        <!-- 2. Fully Received Shipments -->
                        <div
                            class="executive-kpi-card"
                            :class="{ 'card-active': receivingLogStatusFilter === 'Received' }"
                            @click="receivingLogStatusFilter = (receivingLogStatusFilter === 'Received' ? 'all' : 'Received')"
                            :title="locale === 'ar' ? 'تصفية الشحنات المستلمة بالكامل' : 'Filter fully received shipments'"
                        >
                            <div class="kpi-top">
                                <div class="kpi-icon-box bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                                    <CheckCircle2 :size="20" />
                                </div>
                                <span class="kpi-badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 font-mono">
                                    {{ receivingHistoryStats.totalUnits }} {{ locale === 'ar' ? 'قطعة مدخلة' : 'units' }}
                                </span>
                            </div>
                            <div class="kpi-main">
                                <div class="kpi-value font-mono text-emerald-600 dark:text-emerald-400">{{ receivingHistoryStats.totalReceivedInvoices }}</div>
                                <div class="kpi-label">{{ locale === 'ar' ? 'شحنات مكتملة بالمخزن' : 'Fully Received Shipments' }}</div>
                            </div>
                            <div class="kpi-footer">
                                <span class="text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">
                                    ✓ {{ locale === 'ar' ? 'مطابقة تامة بدون عجز' : '100% Verified' }}
                                </span>
                            </div>
                        </div>

                        <!-- 3. Partially Received & Backorders -->
                        <div
                            class="executive-kpi-card"
                            :class="{ 'card-active': receivingLogStatusFilter === 'PartiallyReceived' }"
                            @click="receivingLogStatusFilter = (receivingLogStatusFilter === 'PartiallyReceived' ? 'all' : 'PartiallyReceived')"
                            :title="locale === 'ar' ? 'تصفية الشحنات ذات الاستلام الجزئي' : 'Filter partially received shipments'"
                        >
                            <div class="kpi-top">
                                <div class="kpi-icon-box bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                                    <AlertTriangle :size="20" />
                                </div>
                                <span class="kpi-badge" :class="receivingHistoryStats.partialInvoices > 0 ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 font-bold' : 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400'">
                                    {{ receivingHistoryStats.deficitUnits > 0 ? (receivingHistoryStats.deficitUnits + (locale === 'ar' ? ' قطعة عجز' : ' deficit')) : (locale === 'ar' ? 'معلق' : 'Pending') }}
                                </span>
                            </div>
                            <div class="kpi-main">
                                <div class="kpi-value font-mono" :class="receivingHistoryStats.partialInvoices > 0 ? 'text-amber-600 dark:text-amber-400' : ''">{{ receivingHistoryStats.partialInvoices }}</div>
                                <div class="kpi-label">{{ locale === 'ar' ? 'استلام جزئي (معلقة)' : 'Partially Received (Backorders)' }}</div>
                            </div>
                            <div class="kpi-footer">
                                <span v-if="receivingHistoryStats.partialInvoices > 0" class="text-amber-600 dark:text-amber-400 font-semibold text-[11px]">
                                    ⚠️ {{ locale === 'ar' ? 'بانتظار استكمال التوريد' : 'Awaiting remaining stock' }}
                                </span>
                                <span v-else class="text-surface-400 text-[11px]">
                                    {{ locale === 'ar' ? 'لا توجد شحنات معلقة' : 'No backorders' }}
                                </span>
                            </div>
                        </div>

                        <!-- 4. Rejected Shipments -->
                        <div
                            class="executive-kpi-card"
                            :class="{ 'card-active': receivingLogStatusFilter === 'Rejected' }"
                            @click="receivingLogStatusFilter = (receivingLogStatusFilter === 'Rejected' ? 'all' : 'Rejected')"
                            :title="locale === 'ar' ? 'تصفية الشحنات المرفوضة' : 'Filter rejected shipments'"
                        >
                            <div class="kpi-top">
                                <div class="kpi-icon-box bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                                    <XCircle :size="20" />
                                </div>
                                <span class="kpi-badge" :class="receivingHistoryStats.rejectedInvoices > 0 ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300 font-bold' : 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-400'">
                                    {{ receivingHistoryStats.rejectedInvoices > 0 ? (locale === 'ar' ? 'مرفوضة' : 'Rejected') : (locale === 'ar' ? 'سليم' : 'Clean') }}
                                </span>
                            </div>
                            <div class="kpi-main">
                                <div class="kpi-value font-mono" :class="receivingHistoryStats.rejectedInvoices > 0 ? 'text-rose-600 dark:text-rose-400' : ''">{{ receivingHistoryStats.rejectedInvoices }}</div>
                                <div class="kpi-label">{{ locale === 'ar' ? 'شحنات مرفوضة ومسترجعة' : 'Rejected Shipments' }}</div>
                            </div>
                            <div class="kpi-footer">
                                <span v-if="receivingHistoryStats.rejectedInvoices > 0" class="text-rose-600 dark:text-rose-400 font-semibold text-[11px]">
                                    🚫 {{ locale === 'ar' ? 'شحنات غير مطابقة' : 'Non-compliant goods' }}
                                </span>
                                <span v-else class="text-surface-400 text-[11px]">
                                    {{ locale === 'ar' ? 'لا توجد شحنات مرفوضة' : 'No rejections' }}
                                </span>
                            </div>
                        </div>
                    </div>

                    <!-- Receiving History Card -->
                    <div class="inventory-card">
                        <!-- Toolbar -->
                        <div class="inventory-filter-bar flex-wrap gap-2">
                            <div class="search-input-wrap flex-1 min-w-[240px]">
                                <Search :size="16" class="search-icon" />
                                <InputText
                                    v-model="receivingLogSearchQuery"
                                    :placeholder="locale === 'ar' ? 'بحث برقم الفاتورة، المورد، أمين المخزن، أو الملاحظات...' : 'Search by invoice #, supplier, receiver user, or notes...'"
                                    class="pr-10 pl-4 w-full search-input"
                                    autocomplete="off"
                                    size="small"
                                />
                            </div>

                            <div class="flex items-center gap-2">
                                <Select
                                    v-model="receivingLogStatusFilter"
                                    :options="[
                                        { label: locale === 'ar' ? 'جميع الحالات' : 'All Statuses', value: 'all' },
                                        { label: locale === 'ar' ? 'تم الاستلام بالمخزن' : 'Fully Received', value: 'Received' },
                                        { label: locale === 'ar' ? 'استلام جزئي (معلقة)' : 'Partially Received', value: 'PartiallyReceived' },
                                        { label: locale === 'ar' ? 'شحنة مرفوضة' : 'Rejected', value: 'Rejected' },
                                    ]"
                                    optionLabel="label"
                                    optionValue="value"
                                    size="small"
                                    class="w-44"
                                />

                                <Button
                                    severity="secondary"
                                    outlined
                                    size="small"
                                    @click="purchaseStore.fetchReceivingHistory()"
                                    :loading="purchaseStore.loading"
                                    :title="locale === 'ar' ? 'تحديث السجل' : 'Refresh Log'"
                                >
                                    <template #icon><RefreshCw :size="14" /></template>
                                </Button>
                            </div>
                        </div>

                        <!-- DataTable -->
                        <DataTable
                            :value="filteredReceivingHistory"
                            :loading="purchaseStore.loading"
                            paginator
                            :rows="10"
                            :rowsPerPageOptions="[10, 20, 50]"
                            :emptyMessage="locale === 'ar' ? 'لا توجد حركات استلام مسجلة حتى الآن' : 'No warehouse intake logs found'"
                            stripedRows
                            class="inventory-table"
                        >
                            <!-- Invoice # -->
                            <Column field="purchaseNo" :header="locale === 'ar' ? 'رقم الفاتورة' : 'Invoice #'" sortable style="width: 15%">
                                <template #body="{ data }">
                                    <div class="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity" @click="openReceivingLogDetails(data)">
                                        <div class="w-7 h-7 rounded-lg bg-surface-100 dark:bg-surface-800 text-primary-600 dark:text-primary-400 flex items-center justify-center flex-shrink-0">
                                            <Receipt :size="14" />
                                        </div>
                                        <span class="font-mono font-bold text-xs text-primary-600 dark:text-primary-400">{{ data.purchaseNo }}</span>
                                    </div>
                                </template>
                            </Column>

                            <!-- Supplier -->
                            <Column field="supplier" :header="locale === 'ar' ? 'المورد وتاريخ الشراء' : 'Supplier & Date'" sortable style="width: 20%">
                                <template #body="{ data }">
                                    <div class="flex flex-col">
                                        <span class="font-bold text-xs text-surface-900 dark:text-surface-100">{{ data.supplier }}</span>
                                        <span class="text-[11px] text-surface-400 font-mono mt-0.5">{{ formatDate(data.date) }}</span>
                                    </div>
                                </template>
                            </Column>

                            <!-- Receiving Timestamp & User -->
                            <Column :header="locale === 'ar' ? 'تاريخ الاستلام والمستلم' : 'Received At & By'" sortable style="width: 22%">
                                <template #body="{ data }">
                                    <div class="flex flex-col gap-0.5">
                                        <div class="flex items-center gap-1.5 text-xs text-surface-800 dark:text-surface-200 font-medium">
                                            <Calendar :size="13" class="text-surface-400 flex-shrink-0" />
                                            <span>{{ formatDate(data.receivedAt || data.date) }}</span>
                                        </div>
                                        <div class="flex items-center gap-1 text-[11px] text-surface-500 dark:text-surface-400" v-if="data.receivedByUserName">
                                            <User :size="12" class="text-surface-400 flex-shrink-0" />
                                            <span>{{ locale === 'ar' ? 'أمين المخزن:' : 'Receiver:' }} <strong class="text-surface-700 dark:text-surface-300">{{ data.receivedByUserName }}</strong></span>
                                        </div>
                                    </div>
                                </template>
                            </Column>

                            <!-- Quantities Received vs Invoiced -->
                            <Column :header="locale === 'ar' ? 'الكميات المستلمة' : 'Intake Quantities'" style="width: 18%">
                                <template #body="{ data }">
                                    <div class="flex flex-col gap-0.5">
                                        <div class="flex items-center gap-1.5 font-mono text-xs font-bold">
                                            <span class="text-emerald-600 dark:text-emerald-400">
                                                {{ (data.items || []).reduce((s, i) => s + Number(i.receivedQty || i.qty || 0), 0) }}
                                            </span>
                                            <span class="text-surface-400 font-normal">/</span>
                                            <span class="text-surface-600 dark:text-surface-400">
                                                {{ (data.items || []).reduce((s, i) => s + Number(i.qty || 0), 0) }}
                                            </span>
                                            <span class="text-[10px] text-surface-400 font-sans font-normal">{{ locale === 'ar' ? 'وحدة' : 'units' }}</span>
                                        </div>
                                        <span class="text-[10px] text-surface-400">
                                            {{ data.items?.length || 0 }} {{ locale === 'ar' ? 'أصناف مختلفة' : 'distinct items' }}
                                        </span>
                                    </div>
                                </template>
                            </Column>

                            <!-- Receiving Status & Discrepancy Action -->
                            <Column field="receivingStatus" :header="locale === 'ar' ? 'حالة الاستلام والإجراء' : 'Status & Action'" sortable style="width: 15%">
                                <template #body="{ data }">
                                    <div class="flex flex-col gap-1 items-start">
                                        <span class="px-2 py-0.5 rounded-md text-[11px] font-bold border" :class="getReceivingStatusBadge(data.receivingStatus).class">
                                            {{ getReceivingStatusBadge(data.receivingStatus).label }}
                                        </span>
                                        <span v-if="data.discrepancyAction && data.discrepancyAction !== 'None'" class="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                            {{ data.discrepancyAction === 'Backorder' ? (locale === 'ar' ? '• استلام جزئي' : '• Backorder') : (data.discrepancyAction === 'AdjustInvoice' ? (locale === 'ar' ? '• تخفيض الفاتورة' : '• Adjusted') : (locale === 'ar' ? '• مطالبة توالف' : '• Damage Claim')) }}
                                        </span>
                                    </div>
                                </template>
                            </Column>

                            <!-- Actions -->
                            <Column :header="$t('common.actions')" style="width: 14%; text-align: center">
                                <template #body="{ data }">
                                    <div class="flex items-center justify-center gap-1">
                                        <Button
                                            v-if="data.receivingStatus === 'Rejected'"
                                            :label="locale === 'ar' ? 'استلام بعد الرفض' : 'Re-Receive'"
                                            severity="info"
                                            size="small"
                                            @click="openConfirmReceiving(data)"
                                            :title="locale === 'ar' ? 'إعادة فحص واستلام الشحنة المرفوضة' : 'Re-inspect & Receive Rejected Shipment'"
                                            class="cursor-pointer text-[11px] font-bold"
                                        >
                                            <template #icon><CheckCircle2 :size="13" class="me-1" /></template>
                                        </Button>
                                        <Button
                                            icon="pi pi-eye"
                                            severity="secondary"
                                            text
                                            rounded
                                            size="small"
                                            @click="openReceivingLogDetails(data)"
                                            :title="locale === 'ar' ? 'عرض تفاصيل إشعار الاستلام' : 'View Receiving Voucher'"
                                            class="cursor-pointer"
                                        >
                                            <template #icon><Eye :size="16" class="text-primary-600 dark:text-primary-400" /></template>
                                        </Button>
                                    </div>
                                </template>
                            </Column>
                        </DataTable>
                    </div>
                </TabPanel>
            </TabPanels>
        </Tabs>

        <!-- ═══ Smart Warehouse Receiving & Inspection Dialog ═══ -->
        <Dialog
            v-model:visible="confirmReceivingDialog"
            :header="locale === 'ar' ? 'فحص واستلام الشحنة بالمستودع' : 'Warehouse Stock Receiving & Inspection'"
            :style="{ width: '840px', maxWidth: '96vw' }"
            modal
            dismissableMask
            class="receiving-inspection-dialog"
        >
            <div class="dialog-body space-y-4" v-if="purchaseToReceive">
                <!-- Invoice Header Card -->
                <div class="p-3.5 rounded-xl bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-750 flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/50 text-primary-600 dark:text-primary-400 flex items-center justify-center font-bold">
                            <Truck :size="20" />
                        </div>
                        <div>
                            <div class="flex items-center gap-2">
                                <span class="font-mono font-bold text-sm text-surface-900 dark:text-surface-100">{{ purchaseToReceive.purchaseNo }}</span>
                                <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                                    {{ locale === 'ar' ? 'بانتظار الفحص والاستلام' : 'Pending Inspection' }}
                                </span>
                            </div>
                            <div class="text-xs text-surface-500 dark:text-surface-400 mt-0.5">
                                {{ locale === 'ar' ? 'المورد:' : 'Supplier:' }} <strong class="text-surface-800 dark:text-surface-200">{{ purchaseToReceive.supplier }}</strong>
                                <span class="mx-1.5">•</span>
                                {{ formatDate(purchaseToReceive.date) }}
                            </div>
                        </div>
                    </div>

                    <!-- Summary Stats Chips -->
                    <div class="flex items-center gap-2 flex-wrap">
                        <div class="px-3 py-1.5 rounded-lg bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-center">
                            <div class="text-[10px] text-surface-400 font-semibold">{{ locale === 'ar' ? 'كمية الفاتورة' : 'Invoiced Qty' }}</div>
                            <div class="font-mono font-bold text-xs text-surface-800 dark:text-surface-200">{{ totalInvoicedQty }}</div>
                        </div>
                        <div class="px-3 py-1.5 rounded-lg bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 text-center">
                            <div class="text-[10px] text-surface-400 font-semibold">{{ locale === 'ar' ? 'المستلم فعلياً' : 'Received Qty' }}</div>
                            <div class="font-mono font-bold text-xs" :class="hasDeficit ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'">
                                {{ totalReceivedQty }}
                            </div>
                        </div>
                        <div class="px-3 py-1.5 rounded-lg text-center" :class="hasDeficit ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300' : 'bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'">
                            <div class="text-[10px] font-semibold">{{ locale === 'ar' ? 'حالة التطابق' : 'Match Status' }}</div>
                            <div class="font-bold text-xs flex items-center justify-center gap-1">
                                <component :is="hasDeficit ? AlertTriangle : CheckCircle2" :size="12" />
                                {{ hasDeficit ? (locale === 'ar' ? `عجز (${totalInvoicedQty - totalReceivedQty})` : `Deficit (${totalInvoicedQty - totalReceivedQty})`) : (locale === 'ar' ? 'مطابق تماماً' : 'Exact Match') }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Items Inspection Grid -->
                <div class="border border-surface-200 dark:border-surface-750 rounded-xl overflow-hidden">
                    <div class="bg-surface-100 dark:bg-surface-800 px-3 py-2 border-b border-surface-200 dark:border-surface-750 flex items-center justify-between">
                        <span class="text-xs font-bold text-surface-700 dark:text-surface-200 flex items-center gap-1.5">
                            <Package :size="14" />
                            {{ locale === 'ar' ? 'فحص الأصناف وتأكيد الكميات المستلمة' : 'Item-by-Item Quantity & Batch Verification' }}
                        </span>
                        <span class="text-[11px] text-surface-400 font-mono">
                            {{ receivingItems.length }} {{ locale === 'ar' ? 'أصناف' : 'items' }}
                        </span>
                    </div>

                    <div class="max-h-64 overflow-y-auto divide-y divide-surface-100 dark:divide-surface-800">
                        <div v-for="(item, idx) in receivingItems" :key="idx" class="p-3 hover:bg-surface-50/50 dark:hover:bg-surface-850/50 transition-colors">
                            <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                                <!-- Product Name -->
                                <div class="md:col-span-4">
                                    <div class="font-bold text-xs text-surface-900 dark:text-surface-100">{{ item.productName }}</div>
                                    <div class="text-[11px] text-surface-400 mt-0.5">
                                        {{ locale === 'ar' ? 'الكمية بالفاتورة:' : 'Invoiced:' }} <strong class="font-mono text-surface-700 dark:text-surface-300">{{ item.invoicedQty }}</strong>
                                    </div>
                                </div>

                                <!-- Received Qty Input -->
                                <div class="md:col-span-3">
                                    <label class="text-[10px] text-surface-400 font-semibold block mb-1">
                                        {{ locale === 'ar' ? 'الكمية المستلمة' : 'Received Qty' }}
                                    </label>
                                    <div class="flex items-center gap-1.5">
                                        <InputText
                                            type="number"
                                            v-model.number="item.receivedQty"
                                            min="0"
                                            :max="item.invoicedQty * 2"
                                            class="w-full text-center font-mono font-bold text-xs"
                                            size="small"
                                        />
                                        <span class="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold flex-shrink-0"
                                            :class="item.receivedQty == item.invoicedQty 
                                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300' 
                                                : (item.receivedQty < item.invoicedQty 
                                                    ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300' 
                                                    : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300')">
                                            {{ item.receivedQty == item.invoicedQty ? '=' : (item.receivedQty < item.invoicedQty ? `-${item.invoicedQty - item.receivedQty}` : `+${item.receivedQty - item.invoicedQty}`) }}
                                        </span>
                                    </div>
                                </div>

                                <!-- Batch & Expiry Inputs -->
                                <div class="md:col-span-3">
                                    <label class="text-[10px] text-surface-400 font-semibold block mb-1">
                                        {{ locale === 'ar' ? 'التشغيلة / الصلاحية' : 'Batch / Expiry' }}
                                    </label>
                                    <div class="grid grid-cols-2 gap-1.5">
                                        <InputText
                                            v-model="item.batchNumber"
                                            :placeholder="locale === 'ar' ? 'رقم التشغيلة' : 'Batch #'"
                                            class="font-mono text-xs w-full"
                                            size="small"
                                        />
                                        <InputText
                                            type="date"
                                            v-model="item.expirationDate"
                                            class="font-mono text-xs w-full"
                                            size="small"
                                        />
                                    </div>
                                </div>

                                <!-- Item Note -->
                                <div class="md:col-span-2">
                                    <label class="text-[10px] text-surface-400 font-semibold block mb-1">
                                        {{ locale === 'ar' ? 'ملاحظة الصنف' : 'Item Note' }}
                                    </label>
                                    <InputText
                                        v-model="item.notes"
                                        :placeholder="locale === 'ar' ? 'سبب الاختلاف...' : 'Reason...'"
                                        class="text-xs w-full"
                                        size="small"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Discrepancy Action Card (Shown when Deficit exists) -->
                <div v-if="hasDeficit" class="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 transition-all">
                    <div class="flex items-center gap-2 mb-2 text-amber-800 dark:text-amber-300 font-bold text-xs">
                        <AlertTriangle :size="16" class="text-amber-600 dark:text-amber-400" />
                        {{ locale === 'ar' ? 'تم رصد عجز في الشحنة — حدد الإجراء المطلوب اتخاذه:' : 'Deficit Detected — Select Required Action:' }}
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        <!-- Action 1: Backorder -->
                        <div
                            class="p-2.5 rounded-lg border cursor-pointer transition-all"
                            :class="discrepancyAction === 'Backorder'
                                ? 'bg-amber-100/70 dark:bg-amber-900/40 border-amber-500 text-amber-900 dark:text-amber-100 shadow-sm'
                                : 'bg-surface-0 dark:bg-surface-850 border-surface-200 dark:border-surface-750 text-surface-600 dark:text-surface-400 hover:border-surface-300'"
                            @click="discrepancyAction = 'Backorder'"
                        >
                            <div class="flex items-center gap-2 font-bold text-xs mb-1">
                                <div class="w-4 h-4 rounded-full border flex items-center justify-center text-[10px]" :class="discrepancyAction === 'Backorder' ? 'border-amber-600 bg-amber-600 text-white' : 'border-surface-400'">
                                    <span v-if="discrepancyAction === 'Backorder'">✓</span>
                                </div>
                                {{ locale === 'ar' ? 'استلام جزئي (شحنة معلقة)' : 'Partial Receipt (Backorder)' }}
                            </div>
                            <div class="text-[11px] leading-relaxed text-surface-500 dark:text-surface-400 ps-6">
                                {{ locale === 'ar' ? 'يدخل المخزن المستلم فعلياً وتظل الفاتورة معلقة بانتظار توريد الباقي.' : 'Receive actual stock and keep remaining units pending in backorder.' }}
                            </div>
                        </div>

                        <!-- Action 2: Adjust Invoice -->
                        <div
                            class="p-2.5 rounded-lg border cursor-pointer transition-all"
                            :class="discrepancyAction === 'AdjustInvoice'
                                ? 'bg-amber-100/70 dark:bg-amber-900/40 border-amber-500 text-amber-900 dark:text-amber-100 shadow-sm'
                                : 'bg-surface-0 dark:bg-surface-850 border-surface-200 dark:border-surface-750 text-surface-600 dark:text-surface-400 hover:border-surface-300'"
                            @click="discrepancyAction = 'AdjustInvoice'"
                        >
                            <div class="flex items-center gap-2 font-bold text-xs mb-1">
                                <div class="w-4 h-4 rounded-full border flex items-center justify-center text-[10px]" :class="discrepancyAction === 'AdjustInvoice' ? 'border-amber-600 bg-amber-600 text-white' : 'border-surface-400'">
                                    <span v-if="discrepancyAction === 'AdjustInvoice'">✓</span>
                                </div>
                                {{ locale === 'ar' ? 'تخفيض الفاتورة والمستحقات' : 'Adjust Invoice & Balance' }}
                            </div>
                            <div class="text-[11px] leading-relaxed text-surface-500 dark:text-surface-400 ps-6">
                                {{ locale === 'ar' ? 'إغلاق الفاتورة وتخفيض قيمتها ومستحقات المورد بما يعادل العجز.' : 'Close invoice and reduce total amount and supplier payable balance.' }}
                            </div>
                        </div>

                        <!-- Action 3: Claim to Damages -->
                        <div
                            class="p-2.5 rounded-lg border cursor-pointer transition-all"
                            :class="discrepancyAction === 'ClaimDamages'
                                ? 'bg-amber-100/70 dark:bg-amber-900/40 border-amber-500 text-amber-900 dark:text-amber-100 shadow-sm'
                                : 'bg-surface-0 dark:bg-surface-850 border-surface-200 dark:border-surface-750 text-surface-600 dark:text-surface-400 hover:border-surface-300'"
                            @click="discrepancyAction = 'ClaimDamages'"
                        >
                            <div class="flex items-center gap-2 font-bold text-xs mb-1">
                                <div class="w-4 h-4 rounded-full border flex items-center justify-center text-[10px]" :class="discrepancyAction === 'ClaimDamages' ? 'border-amber-600 bg-amber-600 text-white' : 'border-surface-400'">
                                    <span v-if="discrepancyAction === 'ClaimDamages'">✓</span>
                                </div>
                                {{ locale === 'ar' ? 'تسجيل العجز كتالف مطالب به' : 'Claim as Transit Damage' }}
                            </div>
                            <div class="text-[11px] leading-relaxed text-surface-500 dark:text-surface-400 ps-6">
                                {{ locale === 'ar' ? 'إدخال السليم بالمخزن وتحويل العجز لموديول التوالف للمطالبة به.' : 'Intake good stock and record missing units as damage claim to supplier.' }}
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Receiving General Notes Input -->
                <div>
                    <label class="text-xs font-semibold text-surface-700 dark:text-surface-300 mb-1 flex items-center gap-1.5">
                        <MessageSquare :size="14" />
                        {{ locale === 'ar' ? 'ملاحظات الاستلام والفحص العام:' : 'General Receiving Remarks & Delivery Notes:' }}
                    </label>
                    <Textarea
                        v-model="receivingNotes"
                        rows="2"
                        :placeholder="locale === 'ar' ? 'اكتب أي ملاحظات عن حالة الكراتين، اسم المندوب، أو تفاصيل الاختلاف...' : 'Add remarks regarding package condition, delivery driver, or variances...'"
                        class="w-full text-xs"
                    />
                </div>
            </div>

            <template #footer>
                <div class="dialog-footer flex items-center justify-between gap-2">
                    <Button
                        :label="locale === 'ar' ? 'رفض استلام الشحنة' : 'Reject Shipment'"
                        severity="danger"
                        outlined
                        size="small"
                        @click="showRejectDialog = true"
                        :disabled="isReceiving"
                    >
                        <template #icon><XCircle :size="15" class="me-1" /></template>
                    </Button>

                    <div class="flex items-center gap-2">
                        <Button :label="$t('common.cancel')" outlined severity="secondary" @click="confirmReceivingDialog = false" :disabled="isReceiving" size="small" />
                        <Button
                            :label="locale === 'ar' ? 'تأكيد الاستلام بالمخزن' : 'Confirm Stock Receipt'"
                            severity="success"
                            @click="handleConfirmReceiving"
                            :loading="isReceiving"
                            size="small"
                        >
                            <template #icon><CheckCircle2 :size="15" class="me-1" /></template>
                        </Button>
                    </div>
                </div>
            </template>
        </Dialog>

        <!-- ═══ Reject Shipment Confirmation Dialog ═══ -->
        <Dialog
            v-model:visible="showRejectDialog"
            :header="locale === 'ar' ? 'تأكيد رفض استلام الشحنة' : 'Confirm Shipment Rejection'"
            :style="{ width: '460px', maxWidth: '95vw' }"
            modal
            dismissableMask
        >
            <div class="dialog-body space-y-3">
                <div class="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 text-xs flex items-start gap-2.5">
                    <ShieldAlert :size="20" class="flex-shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                    <div>
                        <div class="font-bold mb-0.5">{{ locale === 'ar' ? 'تحذير: سيتم إلغاء دخول البضاعة للمخزن' : 'Warning: Goods will NOT enter inventory' }}</div>
                        <div>{{ locale === 'ar' ? 'سيتم تغيير حالة الفاتورة إلى مرفوضة وإشعار قسم المشتريات بسبب الرفض.' : 'The invoice will be marked as Rejected and purchasing will be notified.' }}</div>
                    </div>
                </div>

                <!-- Financial Status Notice -->
                <div v-if="purchaseToReceive" class="p-3 rounded-xl text-xs flex items-start gap-2.5"
                    :class="purchaseToReceive.paidAmount > 0 ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300' : 'bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-300'">
                    <DollarSign :size="18" class="flex-shrink-0 mt-0.5" :class="purchaseToReceive.paidAmount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-blue-600 dark:text-blue-400'" />
                    <div>
                        <div class="font-bold mb-0.5">{{ locale === 'ar' ? 'الموقف المالي للفاتورة:' : 'Financial Status Notice:' }}</div>
                        <div v-if="purchaseToReceive.paidAmount > 0">
                            {{ locale === 'ar' 
                                ? `تم سداد مبلغ (${purchaseToReceive.paidAmount} ج.م) مسبقاً لهذه الشحنة. عند التأكيد، سيتم تصفير المديونية المتبقية وتحويل المبلغ تلقائياً إلى مطالبة استرداد من المورد بقسم المشتريات.` 
                                : `An advance of (${purchaseToReceive.paidAmount}) was paid. Remaining balance will be zeroed and this amount routed for refund.` }}
                        </div>
                        <div v-else>
                            {{ locale === 'ar' 
                                ? 'لم يتم دفع أي مبالغ مسبقة لهذه الشحنة، وسيتم إلغاء المديونية المالية بالكامل تلقائياً (0 ج.م متبقي).' 
                                : 'No payments were made. Financial liabilities will be completely cancelled (0 remaining).' }}
                        </div>
                    </div>
                </div>

                <div>
                    <label class="text-xs font-bold text-surface-800 dark:text-surface-200 mb-1 block required">
                        {{ locale === 'ar' ? 'سبب الرفض (إلزامي):' : 'Rejection Reason (Required):' }}
                    </label>
                    <Textarea
                        v-model="rejectionReason"
                        rows="3"
                        :placeholder="locale === 'ar' ? 'مثال: البضاعة تالفة بالكامل / منتهية الصلاحية / غير مطابقة لأمر الشراء...' : 'E.g., Complete package damage, expired batches, wrong products...'"
                        class="w-full text-xs"
                    />
                </div>
            </div>

            <template #footer>
                <div class="flex items-center justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" size="small" @click="showRejectDialog = false" :disabled="isRejecting" />
                    <Button
                        :label="locale === 'ar' ? 'تأكيد الرفض والإلغاء' : 'Confirm Rejection'"
                        severity="danger"
                        size="small"
                        @click="handleRejectShipment"
                        :loading="isRejecting"
                    >
                        <template #icon><XCircle :size="15" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- ═══ Receiving Log Detail / Inspection Voucher Dialog ═══ -->
        <Dialog
            v-model:visible="showReceivingLogDetailDialog"
            :header="locale === 'ar' ? 'إشعار تفاصيل فحص واستلام المستودع' : 'Warehouse Receiving Inspection Voucher'"
            :style="{ width: '780px', maxWidth: '96vw' }"
            modal
            dismissableMask
            class="receiving-voucher-dialog"
        >
            <div class="dialog-body space-y-4" v-if="selectedReceivingLog" id="receiving-slip-print">
                <!-- Header Banner -->
                <div class="p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3"
                    :class="selectedReceivingLog.receivingStatus === 'Rejected' 
                        ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800' 
                        : (selectedReceivingLog.receivingStatus === 'PartiallyReceived' 
                            ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800' 
                            : 'bg-surface-50 dark:bg-surface-850 border-surface-200 dark:border-surface-750')">
                    
                    <div class="flex items-center gap-3">
                        <div class="w-11 h-11 rounded-xl flex items-center justify-center font-bold"
                            :class="selectedReceivingLog.receivingStatus === 'Rejected' 
                                ? 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300' 
                                : (selectedReceivingLog.receivingStatus === 'PartiallyReceived' 
                                    ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300' 
                                    : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300')">
                            <component :is="selectedReceivingLog.receivingStatus === 'Rejected' ? XCircle : (selectedReceivingLog.receivingStatus === 'PartiallyReceived' ? AlertTriangle : CheckCircle2)" :size="24" />
                        </div>
                        <div>
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="font-mono font-black text-base text-surface-900 dark:text-surface-100">{{ selectedReceivingLog.purchaseNo }}</span>
                                <span class="px-2 py-0.5 rounded-full text-xs font-bold border" :class="getReceivingStatusBadge(selectedReceivingLog.receivingStatus).class">
                                    {{ getReceivingStatusBadge(selectedReceivingLog.receivingStatus).label }}
                                </span>
                            </div>
                            <div class="text-xs text-surface-500 dark:text-surface-400 mt-1 flex items-center gap-2 flex-wrap">
                                <span class="flex items-center gap-1">
                                    <Building2 :size="13" class="text-surface-400" />
                                    {{ locale === 'ar' ? 'المورد:' : 'Supplier:' }} <strong>{{ selectedReceivingLog.supplier }}</strong>
                                </span>
                                <span>•</span>
                                <span>{{ locale === 'ar' ? 'تاريخ الفاتورة:' : 'Invoice Date:' }} {{ formatDate(selectedReceivingLog.date) }}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Meta Tags -->
                    <div class="flex flex-col items-end gap-1 text-xs">
                        <div class="flex items-center gap-1.5 font-medium text-surface-700 dark:text-surface-300" v-if="selectedReceivingLog.receivedByUserName">
                            <User :size="13" class="text-surface-400" />
                            <span>{{ locale === 'ar' ? 'أمين المخزن:' : 'Receiver:' }} <strong class="text-primary-600 dark:text-primary-400">{{ selectedReceivingLog.receivedByUserName }}</strong></span>
                        </div>
                        <div class="flex items-center gap-1.5 text-[11px] text-surface-400 font-mono" v-if="selectedReceivingLog.receivedAt">
                            <Clock :size="12" />
                            <span>{{ formatDate(selectedReceivingLog.receivedAt) }}</span>
                        </div>
                    </div>
                </div>

                <!-- Rejection or Discrepancy Alert -->
                <div v-if="selectedReceivingLog.rejectionReason" class="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs">
                    <strong>{{ locale === 'ar' ? 'سبب رفض الشحنة:' : 'Rejection Reason:' }}</strong> {{ selectedReceivingLog.rejectionReason }}
                </div>

                <div v-if="selectedReceivingLog.discrepancyAction && selectedReceivingLog.discrepancyAction !== 'None'" class="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs flex items-center justify-between">
                    <span>
                        <strong>{{ locale === 'ar' ? 'إجراء معالجة العجز:' : 'Discrepancy Action:' }}</strong> 
                        {{ selectedReceivingLog.discrepancyAction === 'Backorder' ? (locale === 'ar' ? 'استلام جزئي وانتظار توريد المتبقي (شحنة معلقة)' : 'Partial Receipt (Backorder)') : (selectedReceivingLog.discrepancyAction === 'AdjustInvoice' ? (locale === 'ar' ? 'اعتماد المستلم فقط وتخفيض قيمة الفاتورة ومستحقات المورد' : 'Invoice Adjusted to Actual Quantity') : (locale === 'ar' ? 'تحويل العجز لسجل التوالف للمطالبة به من المورد' : 'Claimed as Transit Damage')) }}
                    </span>
                </div>

                <div v-if="selectedReceivingLog.receivingNotes" class="p-3 rounded-xl bg-surface-50 dark:bg-surface-850 border border-surface-200 dark:border-surface-750 text-xs text-surface-700 dark:text-surface-300">
                    <span class="font-bold text-surface-900 dark:text-surface-100 block mb-0.5">{{ locale === 'ar' ? 'ملاحظات الفحص والاستلام:' : 'Inspection & Receiving Remarks:' }}</span>
                    <span class="italic">"{{ selectedReceivingLog.receivingNotes }}"</span>
                </div>

                <!-- Itemized Breakdown Table -->
                <div class="border border-surface-200 dark:border-surface-750 rounded-xl overflow-hidden">
                    <div class="bg-surface-100 dark:bg-surface-800 px-3 py-2 border-b border-surface-200 dark:border-surface-750 font-bold text-xs text-surface-700 dark:text-surface-200 flex items-center justify-between">
                        <span>{{ locale === 'ar' ? 'بيانات الأصناف والتشغيلات المستلمة' : 'Received Items & Lot Batches' }}</span>
                        <span class="font-mono text-[11px] text-surface-400">
                            {{ (selectedReceivingLog.items || []).reduce((s, i) => s + Number(i.receivedQty || i.qty || 0), 0) }} / {{ (selectedReceivingLog.items || []).reduce((s, i) => s + Number(i.qty || 0), 0) }} {{ locale === 'ar' ? 'قطعة' : 'units' }}
                        </span>
                    </div>

                    <div class="max-h-60 overflow-y-auto divide-y divide-surface-100 dark:divide-surface-800 text-xs">
                        <div v-for="(item, idx) in selectedReceivingLog.items" :key="idx" class="p-2.5 flex items-center justify-between gap-3">
                            <div class="flex-1">
                                <div class="font-bold text-surface-900 dark:text-surface-100">{{ item.productName }}</div>
                                <div class="flex items-center gap-2 mt-0.5 text-[11px] text-surface-400 font-mono flex-wrap">
                                    <span v-if="item.batchNumber" class="px-1.5 py-0.2 rounded bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                                        {{ locale === 'ar' ? 'تشغيلة:' : 'Batch:' }} {{ item.batchNumber }}
                                    </span>
                                    <span v-if="item.expirationDate">
                                        {{ locale === 'ar' ? 'صلاحية:' : 'Exp:' }} {{ formatDate(item.expirationDate) }}
                                    </span>
                                    <span v-if="item.itemNotes" class="italic text-amber-600 dark:text-amber-400 font-sans">
                                        ({{ item.itemNotes }})
                                    </span>
                                </div>
                            </div>

                            <!-- Quantities -->
                            <div class="text-end font-mono">
                                <div class="font-bold text-sm" :class="Number(item.receivedQty || item.qty) < Number(item.qty) ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'">
                                    {{ item.receivedQty !== undefined ? item.receivedQty : item.qty }} <span class="text-xs text-surface-400 font-sans font-normal">{{ locale === 'ar' ? 'مستلم' : 'rcvd' }}</span>
                                </div>
                                <div class="text-[10px] text-surface-400">
                                    {{ locale === 'ar' ? 'الفاتورة:' : 'Invoiced:' }} {{ item.qty }}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <Button
                            :label="isPrintingReceivingSlip ? (locale === 'ar' ? 'جاري الطباعة...' : 'Printing...') : (locale === 'ar' ? 'طباعة إشعار الاستلام' : 'Print Receiving Voucher')"
                            severity="secondary"
                            outlined
                            size="small"
                            @click="printReceivingSlip"
                        >
                            <template #icon><Printer :size="15" class="me-1" /></template>
                        </Button>
                        <Button
                            v-if="selectedReceivingLog?.receivingStatus === 'Rejected'"
                            :label="locale === 'ar' ? 'استلام الشحنة (بعد الرفض السابق)' : 'Receive Shipment (After Rejection)'"
                            severity="info"
                            size="small"
                            @click="showReceivingLogDetailDialog = false; openConfirmReceiving(selectedReceivingLog)"
                        >
                            <template #icon><CheckCircle2 :size="15" class="me-1" /></template>
                        </Button>
                    </div>
                    <Button :label="$t('common.close')" outlined severity="secondary" size="small" @click="showReceivingLogDetailDialog = false" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ Split Batch Dialog ═══ -->
        <Dialog
            v-model:visible="showSplitBatchDialog"
            :header="locale === 'ar' ? '✂️ تقسيم وتجزئة التشغيلة' : '✂️ Split Inventory Batch'"
            :style="{ width: '520px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body" v-if="batchToSplit">
                <!-- Source Batch Summary Card -->
                <div class="p-3.5 rounded-xl border border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800/60 mb-4">
                    <div class="flex items-center justify-between mb-1.5">
                        <span class="font-bold text-sm text-surface-900 dark:text-surface-100">
                            {{ productOfBatch?.productName || productOfBatch?.name || batchToSplit.productName || 'المنتج' }}
                        </span>
                        <span class="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-pink-100 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300">
                            {{ batchToSplit.batchNumber || '—' }}
                        </span>
                    </div>
                    <div class="flex items-center justify-between text-xs text-surface-500 font-mono">
                        <span>{{ locale === 'ar' ? 'الرصيد المتاح بالدفعة:' : 'Batch Available Qty:' }} <b class="text-surface-900 dark:text-surface-100 font-bold">{{ batchToSplit.quantity }} وحدة</b></span>
                        <span v-if="batchToSplit.expirationDate">{{ locale === 'ar' ? 'الصلاحية الحالية:' : 'Current Expiry:' }} {{ formatDate(batchToSplit.expirationDate) }}</span>
                    </div>
                </div>

                <!-- Form Fields -->
                <div class="space-y-3">
                    <!-- Split Qty -->
                    <div class="form-field">
                        <div class="flex items-center justify-between mb-1">
                            <label class="required font-semibold text-xs text-surface-700 dark:text-surface-300">
                                {{ locale === 'ar' ? 'الكمية المراد فصلها' : 'Quantity to Split Off' }}
                            </label>
                            <span class="text-xs font-mono text-surface-400">
                                {{ locale === 'ar' ? 'المتبقي بالأصلية:' : 'Remaining in original:' }} 
                                <b :class="(batchToSplit.quantity - (splitForm.splitQuantity || 0)) < 0 ? 'text-rose-600' : 'text-emerald-600'">
                                    {{ Math.max(0, batchToSplit.quantity - (splitForm.splitQuantity || 0)) }} وحدة
                                </b>
                            </span>
                        </div>
                        <InputNumber
                            v-model="splitForm.splitQuantity"
                            :min="1"
                            :max="batchToSplit.quantity - 1"
                            fluid
                            class="font-mono"
                            :placeholder="locale === 'ar' ? 'أدخل الكمية المفصولة' : 'Enter split quantity'"
                        />
                    </div>

                    <!-- New Batch Number -->
                    <div class="form-field">
                        <label class="font-semibold text-xs text-surface-700 dark:text-surface-300">
                            {{ locale === 'ar' ? 'رقم التشغيلة الجديدة' : 'New Batch / Lot Number' }}
                        </label>
                        <InputText
                            v-model="splitForm.newBatchNumber"
                            fluid
                            class="font-mono"
                            :placeholder="locale === 'ar' ? 'مثال: BATCH-001-B' : 'e.g. BATCH-001-B'"
                        />
                    </div>

                    <!-- Grid for Expiry & Location -->
                    <div class="grid grid-cols-2 gap-3">
                        <div class="form-field">
                            <label class="font-semibold text-xs text-surface-700 dark:text-surface-300">
                                {{ locale === 'ar' ? 'تاريخ الصلاحية الجديد' : 'New Expiry Date' }}
                            </label>
                            <InputText
                                type="date"
                                v-model="splitForm.newExpiryDate"
                                fluid
                                class="font-mono text-xs"
                            />
                        </div>

                        <div class="form-field">
                            <label class="font-semibold text-xs text-surface-700 dark:text-surface-300">
                                {{ locale === 'ar' ? 'الموقع المستهدف' : 'Target Location' }}
                            </label>
                            <Select
                                v-model="splitForm.newLocation"
                                :options="[
                                    { label: locale === 'ar' ? 'رف المعرض' : 'Store Shelf', value: 'StoreShelf' },
                                    { label: locale === 'ar' ? 'المستودع الخلفي' : 'Back Warehouse', value: 'BackWarehouse' }
                                ]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                size="small"
                            />
                        </div>
                    </div>

                    <!-- Split Reason -->
                    <div class="form-field">
                        <label class="font-semibold text-xs text-surface-700 dark:text-surface-300">
                            {{ locale === 'ar' ? 'سبب التقسيم / ملاحظات' : 'Split Reason / Notes' }}
                        </label>
                        <InputText
                            v-model="splitForm.reason"
                            fluid
                            :placeholder="locale === 'ar' ? 'مثال: فصل تشغيلة فرعية، عزل صلاحية، تجزئة...' : 'e.g. Sub-batch allocation, lot separation...'"
                        />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex items-center justify-end gap-2">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showSplitBatchDialog = false" />
                    <Button
                        :label="locale === 'ar' ? 'تأكيد تقسيم التشغيلة' : 'Confirm Split'"
                        severity="help"
                        @click="handleConfirmSplitBatch"
                        :loading="isSplittingBatch"
                        :disabled="!splitForm.splitQuantity || splitForm.splitQuantity <= 0 || splitForm.splitQuantity >= batchToSplit?.quantity"
                    >
                        <template #icon><Scissors :size="15" class="me-1.5" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- Transfer Dialog -->
        <Dialog
            v-model:visible="showTransferDialog"
            :header="transferDirection === 'toShelf' ? (locale === 'ar' ? 'نقل المخزون إلى الرف' : 'Transfer Stock to Shelf') : (locale === 'ar' ? 'نقل المخزون إلى المستودع' : 'Transfer Stock to Warehouse')"
            :style="{ width: '440px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body" v-if="transferItem">
                <div class="transfer-product-card">
                    <div class="transfer-product-name font-bold">{{ transferItem.productName }}</div>
                    <div class="transfer-direction">
                        <div class="transfer-from">
                            <span class="transfer-loc-label">{{ locale === 'ar' ? 'من' : 'From' }}</span>
                            <span class="transfer-loc-value">{{ transferItem.location === 'BackWarehouse' ? (locale === 'ar' ? 'المستودع' : 'Warehouse') : (locale === 'ar' ? 'الرف' : 'Shelf') }}</span>
                        </div>
                        <div class="transfer-arrow">
                            <ArrowRightLeft :size="18" />
                        </div>
                        <div class="transfer-to">
                            <span class="transfer-loc-label">{{ locale === 'ar' ? 'إلى' : 'To' }}</span>
                            <span class="transfer-loc-value">{{ transferDirection === 'toShelf' ? (locale === 'ar' ? 'الرف' : 'Shelf') : (locale === 'ar' ? 'المستودع' : 'Warehouse') }}</span>
                        </div>
                    </div>
                </div>

                <div class="form-field mt-3">
                    <label class="required">
                        {{ locale === 'ar' ? 'الكمية المراد نقلها' : 'Quantity to Transfer' }}
                        <span class="label-hint">({{ locale === 'ar' ? 'الحد الأقصى:' : 'Max:' }} {{ maxTransferQty() }})</span>
                    </label>
                    <InputNumber v-model="transferQty" :min="1" :max="maxTransferQty()" fluid :placeholder="locale === 'ar' ? 'أدخل الكمية' : 'Enter quantity'" class="font-mono" />
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showTransferDialog = false" />
                    <Button :label="locale === 'ar' ? 'نقل الكمية' : 'Transfer Quantity'" @click="handleTransfer" :loading="inventoryStore.loading" :disabled="maxTransferQty() === 0">
                        <template #icon><ArrowRightLeft :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- Add Stock Dialog -->
        <Dialog
            v-model:visible="showAddStockDialog"
            :header="locale === 'ar' ? 'إستلام مخزون (دفعة جديدة)' : 'Receive Stock (New Batch)'"
            :style="{ width: '560px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body">
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'المنتج' : 'Product' }}</label>
                    <Select
                        v-model="addStockForm.productId"
                        :options="productStore.products"
                        optionLabel="name"
                        optionValue="id"
                        filter
                        fluid
                        :placeholder="locale === 'ar' ? 'اختر المنتج' : 'Select product'"
                        @update:modelValue="onProductSelectChange"
                    />
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'وحدة الإستلام' : 'Receive Unit' }}</label>
                        <Select
                            v-model="addStockForm.productUnitId"
                            :options="selectedProductUnits"
                            optionLabel="name"
                            optionValue="id"
                            fluid
                            :disabled="!addStockForm.productId"
                            :placeholder="locale === 'ar' ? 'اختر الوحدة' : 'Select unit'"
                        />
                    </div>
                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'الكمية المستلمة (بالوحدة)' : 'Received Qty (in unit)' }}</label>
                        <InputNumber v-model="addStockForm.quantity" :min="1" fluid :placeholder="locale === 'ar' ? 'الكمية' : 'Quantity'" class="font-mono" />
                    </div>
                </div>
                
                <Transition name="fade-slide">
                    <div v-if="addStockForm.productUnitId" class="base-qty-indicator">
                        <div class="base-qty-row">
                            <span class="base-qty-label">{{ locale === 'ar' ? 'الكمية الإجمالية بالوحدة الأساسية' : 'Total in Base Unit' }}</span>
                            <span class="base-qty-value font-mono">{{ calculateBaseQuantity }} {{ locale === 'ar' ? 'قطعة' : 'units' }}</span>
                        </div>
                    </div>
                </Transition>

                <div class="grid grid-cols-2 gap-4">
                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'تاريخ الصلاحية' : 'Expiration Date' }}</label>
                        <DatePicker
                            v-model="addStockForm.expirationDate"
                            dateFormat="yy-mm-dd"
                            fluid
                            :placeholder="locale === 'ar' ? 'اختر تاريخ الصلاحية' : 'Select expiration date'"
                            @update:modelValue="onExpirationDateChange"
                        />
                    </div>
                    <div class="form-field">
                        <div class="flex items-center justify-between">
                            <label>{{ locale === 'ar' ? 'رقم الدفعة (Batch)' : 'Batch Number' }}</label>
                            <button
                                type="button"
                                class="batch-gen-btn cursor-pointer"
                                :disabled="!addStockForm.expirationDate"
                                @click="regenerateBatchNumber"
                                :title="locale === 'ar' ? 'توليد رقم دفعة جديد' : 'Generate new batch number'"
                            >
                                <RefreshCw :size="12" />
                                <span>{{ locale === 'ar' ? 'توليد تلقائي' : 'Auto Generate' }}</span>
                            </button>
                        </div>
                        <div class="relative w-full">
                            <InputText
                                v-model="addStockForm.batchNumber"
                                fluid
                                :placeholder="addStockForm.expirationDate ? (locale === 'ar' ? 'رقم الدفعة' : 'Batch #') : (locale === 'ar' ? 'أدخل تاريخ الصلاحية أولاً' : 'Enter expiration date first')"
                                class="batch-input font-mono"
                                :disabled="!addStockForm.expirationDate"
                            />
                            <button
                                v-if="addStockForm.expirationDate"
                                type="button"
                                class="batch-icon-btn cursor-pointer"
                                @click="regenerateBatchNumber"
                                :title="locale === 'ar' ? 'إعادة توليد رقم الدفعة' : 'Regenerate batch number'"
                            >
                                <RefreshCw :size="14" />
                            </button>
                            <div
                                v-if="!addStockForm.expirationDate"
                                class="absolute inset-0 cursor-not-allowed z-10"
                                @click.stop="handleBatchFieldClick"
                                :title="locale === 'ar' ? 'يرجى إدخال تاريخ الصلاحية أولاً' : 'Please enter expiration date first'"
                            ></div>
                        </div>
                    </div>
                </div>
                
                <div class="grid grid-cols-2 gap-4">
                    <div class="form-field">
                        <label>{{ locale === 'ar' ? 'التكلفة للوحدة المستلمة' : 'Unit Cost' }}</label>
                        <InputNumber v-model="addStockForm.costPrice" :minFractionDigits="2" fluid placeholder="0.00" class="font-mono" />
                    </div>
                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? 'موقع التخزين المبدئي' : 'Initial Storage Location' }}</label>
                        <Select
                            v-model="addStockForm.location"
                            :options="[{label: locale === 'ar' ? 'رف المعرض' : 'Store Shelf', value: 'StoreShelf'}, {label: locale === 'ar' ? 'المستودع الداخلي' : 'Back Warehouse', value: 'BackWarehouse'}]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                        />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showAddStockDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ الإستلام' : 'Receive Stock'" @click="submitAddStock" :loading="inventoryStore.loading" :disabled="!addStockForm.productId || !addStockForm.productUnitId">
                        <template #icon><Plus :size="16" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- Help Modal -->
        <Dialog
            v-model:visible="showHelpDialog"
            :header="locale === 'ar' ? 'مفاهيم المخزون' : 'Inventory Concepts'"
            :style="{ width: '500px' }"
            modal
            dismissableMask
        >
            <div v-if="helpText" class="help-content">
                <div v-if="typeof helpText === 'object'">
                    <h3 class="help-section-title">{{ locale === 'ar' ? 'الفروقات الأساسية' : 'Key Differences' }}</h3>
                    <div class="help-item">
                        <h4 class="help-item-title">{{ locale === 'ar' ? 'رمز المنتج (Product Code)' : 'Product Code (SKU)' }}</h4>
                        <p class="help-item-text">{{ helpText.productCode || helpText.arabic?.productCode }}</p>
                    </div>
                    <div class="help-item">
                        <h4 class="help-item-title">{{ locale === 'ar' ? 'رقم الدفعة (Batch Code)' : 'Batch Number (Lot)' }}</h4>
                        <p class="help-item-text">{{ helpText.batchCode || helpText.arabic?.batchCode }}</p>
                    </div>
                </div>
                <div v-else>
                    {{ helpText }}
                </div>
            </div>
            <div v-else class="flex justify-center p-8">
                <ProgressSpinner strokeWidth="4" class="w-8 h-8" />
            </div>
            <template #footer>
                <Button :label="locale === 'ar' ? 'فهمت ذلك' : 'Got It'" @click="showHelpDialog = false" />
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
/* ─── Page Layout ───────────────────────────────────────── */
.inventory-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

@media (max-width: 768px) {
    .inventory-page {
        padding: 0.75rem;
        gap: 1rem;
    }
}

/* ─── Header ────────────────────────────────────────────── */
.inventory-header {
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

.inventory-title {
    font-size: 1.4rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
    line-height: 1.2;
}
.dark .inventory-title { color: var(--p-surface-0); }

.inventory-subtitle {
    font-size: 0.825rem;
    color: var(--p-surface-450);
    margin: 0.125rem 0 0;
    font-weight: 500;
}

.help-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border: 1px solid var(--p-surface-200);
    border-radius: 0.625rem;
    background: var(--p-surface-0);
    color: var(--p-surface-400);
    cursor: pointer;
    transition: all 0.2s ease;
}
.dark .help-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-500);
}
.help-btn:hover {
    border-color: var(--p-primary-300);
    color: var(--p-primary-500);
    background: var(--p-primary-50);
}
.dark .help-btn:hover {
    border-color: var(--p-primary-700);
    color: var(--p-primary-400);
    background: rgba(59, 130, 246, 0.1);
}

/* ─── Executive KPI Cards ────────────────────────────────── */
.executive-kpi-card {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 1.125rem 1.125rem 1rem;
    border-radius: 1rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-150);
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
    min-height: 142px;
}
.dark .executive-kpi-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}
.executive-kpi-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.06);
    border-color: var(--p-primary-300);
}
.dark .executive-kpi-card:hover {
    border-color: var(--p-primary-700);
    box-shadow: 0 8px 22px rgba(0, 0, 0, 0.3);
}
.executive-kpi-card.card-active {
    border-color: #21c87a;
    box-shadow: 0 0 0 2px rgba(33, 200, 122, 0.25);
}

.kpi-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.75rem;
}
.kpi-icon-box {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.35rem;
    height: 2.35rem;
    border-radius: 0.625rem;
    flex-shrink: 0;
}
.kpi-badge {
    font-size: 0.68rem;
    font-weight: 700;
    padding: 0.15rem 0.5rem;
    border-radius: 9999px;
    letter-spacing: -0.01em;
}
.kpi-main {
    display: flex;
    flex-direction: column;
    margin-bottom: 0.75rem;
}
.kpi-value {
    font-size: 1.45rem;
    font-weight: 850;
    line-height: 1.1;
    color: var(--p-surface-900);
}
.dark .kpi-value {
    color: var(--p-surface-0);
}
.kpi-label {
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--p-surface-450);
    margin-top: 0.25rem;
}
.kpi-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: 0.5rem;
    border-top: 1px dashed var(--p-surface-150);
    font-size: 0.725rem;
}
.dark .kpi-footer {
    border-top-color: var(--p-surface-800);
}

/* ─── Stats Grid (Receiving Log Tab) ────────────────────── */
.inventory-stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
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
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    overflow: hidden;
}
.dark .stat-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.stat-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.06);
}
.dark .stat-card:hover {
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
}

.stat-card.stat-active {
    border-color: var(--p-primary-300);
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.08);
}
.dark .stat-card.stat-active {
    border-color: var(--p-primary-600);
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.12);
}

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
.stat-card.stat-active .stat-accent,
.stat-card:hover .stat-accent { opacity: 1; }

.stat-accent.Purple { background: linear-gradient(90deg, #21c87a, #86e5b2); }
.stat-accent.green { background: linear-gradient(90deg, #21c87a, #19a865); }
.stat-accent.orange { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
.stat-accent.red { background: linear-gradient(90deg, #ef4444, #f87171); }
.stat-accent.amber { background: linear-gradient(90deg, #ea580c, #fb923c); }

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
.stat-icon-circle.red   { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
.stat-icon-circle.amber { background: rgba(234, 88, 12, 0.1); color: #ea580c; }

.stat-body {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.stat-value {
    font-size: 1.5rem;
    font-weight: 850;
    color: var(--p-surface-900);
    line-height: 1.1;
}
.dark .stat-value { color: var(--p-surface-0); }

.stat-label {
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--p-surface-450);
    margin-top: 0.125rem;
}

.stat-sub-detail {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-inline-start: auto;
}

.sub-chip {
    font-size: 0.675rem;
    font-weight: 700;
    padding: 0.125rem 0.5rem;
    border-radius: 9999px;
    white-space: nowrap;
}

.sub-chip.warn {
    background: #fef3c7;
    color: #b45309;
}
.dark .sub-chip.warn {
    background: rgba(245, 158, 11, 0.15);
    color: #fbbf24;
}

.sub-chip.danger {
    background: #fef2f2;
    color: #dc2626;
}
.dark .sub-chip.danger {
    background: rgba(239, 68, 68, 0.15);
    color: #f87171;
}

.sub-chip.danger {
    background: #fef2f2;
    color: #dc2626;
}
.dark .sub-chip.danger {
    background: rgba(239, 68, 68, 0.15);
    color: #f87171;
}

/* ─── Card Wrapper ──────────────────────────────────────── */
.inventory-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-150);
    background: var(--p-surface-0);
    overflow: hidden;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 4px 12px rgba(0, 0, 0, 0.02);
}
.dark .inventory-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

.inventory-filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-100);
    background: var(--p-surface-25);
    gap: 0.75rem;
}
.dark .inventory-filter-bar {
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

.status-filter-select {
    min-width: 9rem;
    flex-shrink: 0;
}

/* ─── Dialog Styles ─────────────────────────────────────── */
.dialog-body {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding: 0.25rem 0;
}

.dialog-footer {
    display: flex;
    gap: 0.625rem;
    justify-content: flex-end;
    width: 100%;
}

/* Transfer Dialog Card */
.transfer-product-card {
    padding: 1rem 1.125rem;
    border-radius: 0.75rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-150);
}
.dark .transfer-product-card {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
}

.transfer-product-name {
    font-size: 0.95rem;
    font-weight: 750;
    color: var(--p-surface-900);
    margin-bottom: 0.75rem;
}
.dark .transfer-product-name { color: var(--p-surface-50); }

.transfer-direction {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.transfer-from, .transfer-to {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding: 0.625rem;
    border-radius: 0.625rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
}
.dark .transfer-from, .dark .transfer-to {
    background: var(--p-surface-900);
    border-color: var(--p-surface-700);
}

.transfer-loc-label {
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--p-surface-400);
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.transfer-loc-value {
    font-size: 0.875rem;
    font-weight: 750;
    color: var(--p-surface-800);
}
.dark .transfer-loc-value { color: var(--p-surface-150); }

.transfer-arrow {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 9999px;
    background: var(--p-primary-50);
    color: var(--p-primary-600);
    flex-shrink: 0;
}
.dark .transfer-arrow {
    background: rgba(59, 130, 246, 0.15);
    color: var(--p-primary-400);
}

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

.label-hint {
    font-size: 0.75rem;
    font-weight: 500;
    color: var(--p-surface-400);
}

/* Base Quantity Indicator */
.base-qty-indicator {
    padding: 0.75rem 1rem;
    border-radius: 0.625rem;
    background: var(--p-primary-50);
    border: 1px solid var(--p-primary-100);
}
.dark .base-qty-indicator {
    background: rgba(59, 130, 246, 0.08);
    border-color: rgba(59, 130, 246, 0.2);
}

.base-qty-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.base-qty-label {
    font-size: 0.825rem;
    font-weight: 600;
    color: var(--p-surface-600);
}
.dark .base-qty-label { color: var(--p-surface-350); }

.base-qty-value {
    font-size: 0.95rem;
    font-weight: 800;
    color: var(--p-primary-600);
}
.dark .base-qty-value { color: var(--p-primary-400); }

/* ─── Help Content ──────────────────────────────────────── */
.help-content {
    padding: 0.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    color: var(--p-surface-700);
}
.dark .help-content { color: var(--p-surface-300); }

.help-section-title {
    font-size: 1.05rem;
    font-weight: 800;
    color: var(--p-primary-600);
    margin: 0 0 0.5rem;
}
.dark .help-section-title { color: var(--p-primary-400); }

.help-item {
    padding: 0.875rem 1rem;
    border-radius: 0.75rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-100);
}
.dark .help-item {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
}

.help-item-title {
    font-size: 0.9rem;
    font-weight: 750;
    color: var(--p-surface-900);
    margin: 0 0 0.375rem;
}
.dark .help-item-title { color: var(--p-surface-100); }

.help-item-text {
    font-size: 0.85rem;
    line-height: 1.6;
    margin: 0;
}

/* ─── Transitions ───────────────────────────────────────── */
.fade-slide-enter-active {
    animation: fadeSlide 0.3s ease;
}
.fade-slide-leave-active {
    animation: fadeSlide 0.2s ease reverse;
}

@keyframes fadeSlide {
    0% {
        opacity: 0;
        transform: translateY(-4px);
        max-height: 0;
    }
    100% {
        opacity: 1;
        transform: translateY(0);
        max-height: 100px;
    }
}

/* ─── Modern Report Design System ───────────────────────── */
.report-toolbar-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    padding: 0.875rem 1.25rem;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}
.dark .report-toolbar-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.report-date-input {
    width: 8.5rem !important;
}

.report-kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 0.875rem;
}

.report-kpi-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    padding: 1rem 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    transition: all 0.2s ease;
}
.dark .report-kpi-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}
.report-kpi-card.highlight-card {
    border-color: var(--p-primary-200);
    background: linear-gradient(180deg, var(--p-surface-0) 0%, rgba(16, 185, 129, 0.03) 100%);
}
.dark .report-kpi-card.highlight-card {
    border-color: rgba(16, 185, 129, 0.3);
    background: linear-gradient(180deg, var(--p-surface-900) 0%, rgba(16, 185, 129, 0.05) 100%);
}

.kpi-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
}
.kpi-title {
    font-size: 0.775rem;
    font-weight: 600;
    color: var(--p-surface-500);
}
.kpi-icon-pill {
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.5rem;
    display: flex;
    align-items: center;
    justify-content: center;
}
.kpi-icon-pill.green { background: rgba(16, 185, 129, 0.1); color: #059669; }
.kpi-icon-pill.blue { background: rgba(59, 130, 246, 0.1); color: #2563eb; }
.kpi-icon-pill.purple { background: rgba(124, 58, 237, 0.1); color: #7c3aed; }
.kpi-icon-pill.amber { background: rgba(245, 158, 11, 0.1); color: #d97706; }

.kpi-value-lg {
    font-size: 1.35rem;
    font-weight: 850;
    line-height: 1.2;
}
.kpi-subtext {
    font-size: 0.7rem;
    color: var(--p-surface-400);
}

.report-sheet-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    overflow: hidden;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.03);
}
.dark .report-sheet-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.report-sheet-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-150);
    background: var(--p-surface-50);
}
.dark .report-sheet-header {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

.report-category-pill {
    display: inline-block;
    padding: 0.15rem 0.6rem;
    border-radius: 9999px;
    background: var(--p-surface-100);
    color: var(--p-surface-700);
    font-size: 0.75rem;
    font-weight: 600;
}
.dark .report-category-pill {
    background: var(--p-surface-800);
    color: var(--p-surface-300);
}

.clean-status-tag {
    display: inline-block;
    padding: 0.2rem 0.65rem;
    border-radius: 9999px;
    font-size: 0.725rem;
    font-weight: 700;
}
.clean-status-tag.status-success {
    background: #ecfdf5;
    color: #047857;
    border: 1px solid #a7f3d0;
}
.clean-status-tag.status-warning {
    background: #fffbeb;
    color: #b45309;
    border: 1px solid #fde68a;
}
.clean-status-tag.status-danger {
    background: #fef2f2;
    color: #b91c1c;
    border: 1px solid #fecaca;
}
.clean-status-tag.status-amber {
    background: #fff7ed;
    color: #c2410c;
    border: 1px solid #ffedd5;
}
.dark .clean-status-tag.status-success { background: rgba(16, 185, 129, 0.15); color: #34d399; border-color: rgba(16, 185, 129, 0.3); }
.dark .clean-status-tag.status-warning { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border-color: rgba(245, 158, 11, 0.3); }
.dark .clean-status-tag.status-danger { background: rgba(239, 68, 68, 0.15); color: #f87171; border-color: rgba(239, 68, 68, 0.3); }

.report-table-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 1.5rem;
    padding: 0.75rem 1.25rem;
    background: var(--p-surface-50);
    border-top: 2px solid var(--p-surface-200);
    flex-wrap: wrap;
}
.dark .report-table-footer {
    background: var(--p-surface-950);
    border-color: var(--p-surface-800);
}
.footer-stat {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}
.footer-label {
    font-size: 0.8rem;
    color: var(--p-surface-500);
    font-weight: 600;
}
.footer-value {
    font-size: 0.9rem;
    font-weight: 750;
    color: var(--p-surface-800);
}
.dark .footer-value { color: var(--p-surface-200); }
.footer-stat.highlight .footer-label {
    color: #059669;
    font-weight: 700;
}
.footer-value-highlight {
    font-size: 1.1rem;
    font-weight: 850;
    color: #059669;
}

/* ─── Print Styles ──────────────────────────────────────── */
@media print {
    .no-print {
        display: none !important;
    }
    .p-dialog-mask:has(.receiving-voucher-dialog) {
        position: static !important;
        background: transparent !important;
        display: block !important;
    }
    .receiving-voucher-dialog {
        box-shadow: none !important;
        border: none !important;
        max-width: 100% !important;
        width: 100% !important;
        margin: 0 !important;
    }
    .receiving-voucher-dialog .p-dialog-header,
    .receiving-voucher-dialog .p-dialog-footer {
        display: none !important;
    }
    .inventory-page {
        padding: 0 !important;
    }
    .report-sheet-card, .report-toolbar-card, .report-kpi-card {
        box-shadow: none !important;
        border: 1px solid #d1d5db !important;
    }
    .report-table-footer {
        border-top: 2px solid #000000 !important;
        background: #f9fafb !important;
    }
}

/* ─── Batch Field Styles ────────────────────────────────── */
.batch-gen-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--p-primary-500);
    background: transparent;
    border: none;
    cursor: pointer;
    padding: 0.125rem 0.375rem;
    border-radius: 0.375rem;
    transition: all 0.2s ease;
}
.batch-gen-btn:hover {
    background: var(--p-primary-50);
    color: var(--p-primary-600);
}
.dark .batch-gen-btn:hover {
    background: rgba(59, 130, 246, 0.15);
    color: var(--p-primary-400);
}
.batch-input {
    padding-inline-end: 2.25rem !important;
}
.batch-icon-btn {
    position: absolute;
    inset-inline-end: 0.5rem;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
    border: none;
    background: transparent;
    color: var(--p-surface-400);
    cursor: pointer;
    transition: all 0.2s ease;
}
.batch-icon-btn:hover {
    color: var(--p-primary-500);
    background: var(--p-surface-100);
}
.dark .batch-icon-btn:hover {
    color: var(--p-primary-400);
    background: var(--p-surface-800);
}
</style>
