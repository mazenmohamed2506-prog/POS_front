<script setup>
import { ref, onMounted, computed, watch, nextTick } from "vue";
import { useInventoryStore } from "@/stores/pos/inventoryStore";
import { useProductStore } from "@/stores/pos/productStore";
import { useReportStore } from "@/stores/pos/reportStore";
import {
    Warehouse, ArrowRightLeft, Search, Plus, HelpCircle, Package,
    AlertTriangle, CheckCircle2, AlertCircle, Clock, Filter, FileText, List,
    Printer, Download, DollarSign, Layers, Hash, Tag as TagIcon, RefreshCw, TrendingUp
} from "lucide-vue-next";
import InventoryTable from "./InventoryTable.vue";
import HelpDrawer from "@/components/HelpDrawer.vue";

const inventoryStore = useInventoryStore();
const productStore = useProductStore();
const reportStore = useReportStore();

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

const generateReport = () => {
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
    return new Intl.NumberFormat("ar-EG", {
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
    if (!status) return 'متوفر';
    const s = String(status).toLowerCase();
    if (s.includes('out') || s.includes('نفد')) return 'نفذ المخزون';
    if (s.includes('low') || s.includes('منخفض')) return 'مخزون منخفض';
    if (s.includes('expir') || s.includes('منتهي')) return 'دفعة منتهية';
    return 'متوفر';
};

const getReportStatusBadgeClass = (status) => {
    if (!status) return 'status-success';
    const s = String(status).toLowerCase();
    if (s.includes('out') || s.includes('نفد')) return 'status-danger';
    if (s.includes('low') || s.includes('منخفض')) return 'status-warning';
    if (s.includes('expir') || s.includes('منتهي')) return 'status-amber';
    return 'status-success';
};

// ── Help Drawer ──
const showHelp = ref(false);
const inventoryHelpSections = [
    {
        title: 'متابعة حالة المخزون',
        icon: Warehouse,
        color: '#dbeafe',
        iconColor: '#2563eb',
        steps: [
            { title: 'بطاقات ملخص الأرصدة', desc: 'متابعة إجمالي الأصناف، الرصيد السليم، الأصناف النفاذة، والمنتهية بنقرة واحدة.' },
            { title: 'تفاصيل المستودع والرف', desc: 'ملاحظة كمية الصنف الموجودة بالمستودع الرئيسي والكمية المعروضة على رفوف البيع.' },
        ]
    },
    {
        title: 'حركة النقل والتعديل الداخلي',
        icon: ArrowRightLeft,
        color: '#fef3c7',
        iconColor: '#d97706',
        steps: [
            { title: 'النقل لرف البيع', desc: 'تحويل كميات من رصيد المستودع لرف البيع ليتمكن الكاشير من بيعها في شاشة POS.' },
            { title: 'إعادة للمستودع', desc: 'إعادة الفائض من رف البيع إلى المستودع الرئيسي للحفاظ على الترتيب.' },
            { title: 'التعديل اليدوي للكميات', desc: 'تعديل الكميات يدوياً مع تسجيل سبب التعديل لأغراض الجرد والرقابة.' },
        ]
    }
];
const inventoryHelpTips = [
    'تذكر أن نقطة البيع تبيع فقط من كمية رف البيع المتاحة.',
    'انقر على البطاقات الإحصائية العلوية لتصفية الجدول فوراً حسب حالة الصنف.',
    'راجع حركة النقل الداخلي دورياً لمنع التفاوت بين المستودع والرف.'
];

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

const productStatusOptions = [
    { label: 'الكل', value: null },
    { label: 'نشط', value: true },
    { label: 'غير نشط', value: false }
];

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
});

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

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("ar-EG");
};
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
                    <h1 class="inventory-title">{{ $t('inventory.title') }}</h1>
                    <p class="inventory-subtitle">{{ $t('inventory.subtitle') }}</p>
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
            page-title="إدارة المخزون والتخزين"
            page-subtitle="متابعة حركة المخزون والنقل بين المستودع والرفوف"
            :page-icon="Warehouse"
            header-gradient="linear-gradient(135deg, #f97316 0%, #ef4444 100%)"
            :sections="inventoryHelpSections"
            :tips="inventoryHelpTips"
        />

        <Tabs value="data">
            <TabList class="no-print">
                <Tab value="data"><List class="inline-block me-2" :size="16" />{{ $t('inventory.title') }}</Tab>
                <Tab value="report"><FileText class="inline-block me-2" :size="16" />{{ $t('reports.title') }}</Tab>
            </TabList>
            
            <TabPanels>
                <TabPanel value="data" class="px-0 py-4">
        <!-- Inventory Summary Stats Cards -->
        <div class="inventory-stats-grid">
            <div class="stat-card" :class="{ 'stat-active': activeFilter === 'all' }" @click="activeFilter = 'all'">
                <div class="stat-icon-circle Purple">
                    <Package :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ inventoryStore.stats.totalUnits }}</span>
                    <span class="stat-label">{{ $t('products.totalProducts') }}</span>
                </div>
                <div class="stat-accent Purple"></div>
            </div>
            <div class="stat-card" :class="{ 'stat-active': activeFilter === 'healthy' }" @click="activeFilter = 'healthy'">
                <div class="stat-icon-circle green">
                    <CheckCircle2 :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ inventoryStore.stats.healthyStock }}</span>
                    <span class="stat-label">{{ $t('inventory.inStock') }}</span>
                </div>
                <div class="stat-accent green"></div>
            </div>
            <div class="stat-card" :class="{ 'stat-active': activeFilter === 'expiry' }" @click="activeFilter = 'expiry'">
                <div class="stat-icon-circle amber">
                    <Clock :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ inventoryStore.stats.expiringSoon + inventoryStore.stats.expired }}</span>
                    <span class="stat-label">{{ $t('inventory.expiringSoon') }}</span>
                </div>
                <div class="stat-sub-detail">
                    <span class="sub-chip warn">{{ inventoryStore.stats.expiringSoon }} {{ $t('inventory.expiringSoon') }}</span>
                    <span class="sub-chip danger">{{ inventoryStore.stats.expired }} {{ $t('inventory.expired') }}</span>
                </div>
                <div class="stat-accent amber"></div>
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
                                    <InputText type="date" v-model="reportForm.endDate" class="report-date-input" size="small" />
                                </div>
                                <Button label="تحديث" @click="generateReport" :loading="reportStore.isLoading" size="small" severity="primary">
                                    <template #icon><RefreshCw :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>

                            <!-- Right: Search & Actions -->
                            <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                                <div class="relative w-full sm:w-64">
                                    <Search :size="15" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                    <InputText
                                        v-model="reportSearchQuery"
                                        placeholder="بحث في الأصناف..."
                                        class="ps-9 pe-3 w-full"
                                        size="small"
                                    />
                                </div>
                                <Button v-if="reportStore.inventoryData" label="طباعة" severity="secondary" outlined size="small" @click="printReport">
                                    <template #icon><Printer :size="14" class="me-1.5" /></template>
                                </Button>
                                <Button v-if="reportStore.inventoryData" label="تصدير Excel" severity="secondary" outlined size="small" @click="exportReportCsv">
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
                                    <h2>تقرير جرد وتقييم المخزون المالي</h2>
                                    <p>نظام إدارة نقاط البيع والمستودعات</p>
                                </div>
                                <div class="print-header-meta">
                                    <p><span>الفترة:</span> {{ reportForm.startDate }} إلى {{ reportForm.endDate }}</p>
                                    <p><span>تاريخ الاستخراج:</span> {{ new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' }) }}</p>
                                </div>
                            </div>
                        </div>

                        <!-- Sleek Metric Strip -->
                        <div class="report-kpi-grid mb-4">
                            <div class="report-kpi-card highlight-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">إجمالي قيمة المخزون</span>
                                    <div class="kpi-icon-pill green">
                                        <DollarSign :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-emerald-600 dark:text-emerald-400">
                                    {{ formatCurrency(reportSummary.totalVal) }}
                                </div>
                                <div class="kpi-subtext">حسب تكلفة الشراء الأساسية</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">إجمالي عدد الأصناف</span>
                                    <div class="kpi-icon-pill blue">
                                        <Package :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-surface-900 dark:text-surface-100">
                                    {{ reportSummary.totalProducts }} <span class="text-xs font-normal text-surface-500">صنف مسجل</span>
                                </div>
                                <div class="kpi-subtext">المنتجات النشطة في النظام</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">إجمالي كمية الوحدات</span>
                                    <div class="kpi-icon-pill purple">
                                        <Layers :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-indigo-600 dark:text-indigo-400">
                                    {{ (reportSummary.totalQty || 0).toLocaleString('ar-EG') }} <span class="text-xs font-normal text-surface-500">وحدة</span>
                                </div>
                                <div class="kpi-subtext">في الرفوف والمستودع</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">متوسط تكلفة القطعة</span>
                                    <div class="kpi-icon-pill amber">
                                        <TrendingUp :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-surface-800 dark:text-surface-200">
                                    {{ formatCurrency(reportSummary.avgCost) }}
                                </div>
                                <div class="kpi-subtext">متوسط مرجح للوحدة</div>
                            </div>
                        </div>

                        <!-- Report Data Sheet Table -->
                        <div class="report-sheet-card">
                            <div class="report-sheet-header no-print">
                                <div class="flex items-center gap-2">
                                    <FileText :size="18" class="text-primary-600" />
                                    <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">تفاصيل رصيد الأصناف وتقييماتها</span>
                                </div>
                                <span class="text-xs text-surface-500">عدد النتائج: {{ filteredReportItems.length }} صنف</span>
                            </div>

                            <DataTable
                                :value="filteredReportItems"
                                :paginator="!isPrinting"
                                :rows="isPrinting ? 999999 : 15"
                                :rowsPerPageOptions="[15, 30, 50, 100]"
                                stripedRows
                                removableSort
                                responsiveLayout="scroll"
                                class="clean-report-datatable"
                            >
                                <Column field="productName" header="الصنف / المنتج" sortable style="min-width: 220px">
                                    <template #body="{ data }">
                                        <div class="flex flex-col">
                                            <span class="font-bold text-surface-900 dark:text-surface-100 text-sm leading-tight">{{ data.productName }}</span>
                                            <span class="text-[11px] text-surface-400 font-mono mt-0.5" v-if="data.sku">
                                                {{ data.sku }}
                                            </span>
                                        </div>
                                    </template>
                                </Column>

                                <Column field="categoryName" header="الفئة" sortable style="min-width: 120px">
                                    <template #body="{ data }">
                                        <span class="report-category-pill">
                                            {{ data.categoryName || 'عام' }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="totalQuantity" header="الكمية بالرصيد" sortable style="min-width: 130px; text-align: center">
                                    <template #body="{ data }">
                                        <span class="font-bold text-surface-900 dark:text-surface-100 text-sm">
                                            {{ (data.totalQuantity ?? data.quantity ?? 0).toLocaleString('ar-EG') }}
                                        </span>
                                        <span class="text-xs text-surface-400 ms-1">وحدة</span>
                                    </template>
                                </Column>

                                <Column field="baseCost" header="سعر التكلفة" sortable style="min-width: 130px; text-align: end">
                                    <template #body="{ data }">
                                        <span class="text-sm font-medium text-surface-700 dark:text-surface-300">
                                            {{ formatCurrency(data.baseCost ?? data.costPrice ?? 0) }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="totalValue" header="القيمة الإجمالية" sortable style="min-width: 140px; text-align: end">
                                    <template #body="{ data }">
                                        <span class="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                            {{ formatCurrency(data.totalValue ?? ((data.totalQuantity ?? data.quantity ?? 0) * (data.baseCost ?? data.costPrice ?? 0))) }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="stockStatus" header="الحالة" sortable style="min-width: 110px; text-align: center">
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

                    <!-- Initial / Empty state -->
                    <div v-else-if="!reportStore.isLoading" class="content-card p-12 text-center border-dashed">
                        <div class="w-16 h-16 rounded-full bg-surface-100 dark:bg-surface-800 text-surface-400 flex items-center justify-center mx-auto mb-4">
                            <FileText :size="32" />
                        </div>
                        <h3 class="text-lg font-bold text-surface-800 dark:text-surface-200 mb-1">تقرير المخزون المالي والتفصيلي</h3>
                        <p class="text-surface-500 text-sm max-w-md mx-auto mb-4">حدد الفترة الزمنية واضغط على "توليد التقرير" لاستعراض تقرير المخزون والقيم المالية.</p>
                    </div>
                </TabPanel>
            </TabPanels>
        </Tabs>

        <!-- Transfer Dialog -->
        <Dialog
            v-model:visible="showTransferDialog"
            :header="transferDirection === 'toShelf' ? 'نقل المخزون إلى الرف' : 'نقل المخزون إلى المستودع'"
            :style="{ width: '440px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body" v-if="transferItem">
                <div class="transfer-product-card">
                    <div class="transfer-product-name">{{ transferItem.productName }}</div>
                    <div class="transfer-direction">
                        <div class="transfer-from">
                            <span class="transfer-loc-label">من</span>
                            <span class="transfer-loc-value">{{ transferItem.location === 'BackWarehouse' ? 'المستودع' : 'الرف' }}</span>
                        </div>
                        <div class="transfer-arrow">
                            <ArrowRightLeft :size="18" />
                        </div>
                        <div class="transfer-to">
                            <span class="transfer-loc-label">إلى</span>
                            <span class="transfer-loc-value">{{ transferDirection === 'toShelf' ? 'الرف' : 'المستودع' }}</span>
                        </div>
                    </div>
                </div>

                <div class="form-field mt-3">
                    <label class="required">
                        الكمية المراد نقلها 
                        <span class="label-hint">(الحد الأقصى: {{ maxTransferQty() }})</span>
                    </label>
                    <InputNumber v-model="transferQty" :min="1" :max="maxTransferQty()" fluid placeholder="أدخل الكمية" />
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button label="إلغاء" outlined severity="secondary" @click="showTransferDialog = false" />
                    <Button label="نقل الكمية" @click="handleTransfer" :loading="inventoryStore.loading" :disabled="maxTransferQty() === 0">
                        <template #icon><ArrowRightLeft :size="16" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- Add Stock Dialog -->
        <Dialog
            v-model:visible="showAddStockDialog"
            header="إستلام مخزون (دفعة جديدة)"
            :style="{ width: '560px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body">
                <div class="form-field">
                    <label class="required">المنتج</label>
                    <Select
                        v-model="addStockForm.productId"
                        :options="productStore.products"
                        optionLabel="name"
                        optionValue="id"
                        filter
                        fluid
                        placeholder="اختر المنتج"
                        @update:modelValue="onProductSelectChange"
                    />
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div class="form-field">
                        <label class="required">وحدة الإستلام</label>
                        <Select
                            v-model="addStockForm.productUnitId"
                            :options="selectedProductUnits"
                            optionLabel="name"
                            optionValue="id"
                            fluid
                            :disabled="!addStockForm.productId"
                            placeholder="اختر الوحدة"
                        />
                    </div>
                    <div class="form-field">
                        <label class="required">الكمية المستلمة (بالوحدة)</label>
                        <InputNumber v-model="addStockForm.quantity" :min="1" fluid placeholder="الكمية" />
                    </div>
                </div>
                
                <Transition name="fade-slide">
                    <div v-if="addStockForm.productUnitId" class="base-qty-indicator">
                        <div class="base-qty-row">
                            <span class="base-qty-label">الكمية الإجمالية بالوحدة الأساسية</span>
                            <span class="base-qty-value">{{ calculateBaseQuantity }} قطعة</span>
                        </div>
                    </div>
                </Transition>

                <div class="grid grid-cols-2 gap-4">
                    <div class="form-field">
                        <label class="required">تاريخ الصلاحية</label>
                        <DatePicker
                            v-model="addStockForm.expirationDate"
                            dateFormat="yy-mm-dd"
                            fluid
                            placeholder="اختر تاريخ الصلاحية"
                            @update:modelValue="onExpirationDateChange"
                        />
                    </div>
                    <div class="form-field">
                        <div class="flex items-center justify-between">
                            <label>رقم الدفعة (Batch)</label>
                            <button
                                type="button"
                                class="batch-gen-btn"
                                :disabled="!addStockForm.expirationDate"
                                @click="regenerateBatchNumber"
                                title="توليد رقم دفعة جديد"
                            >
                                <RefreshCw :size="12" />
                                <span>توليد تلقائي</span>
                            </button>
                        </div>
                        <div class="relative w-full">
                            <InputText
                                v-model="addStockForm.batchNumber"
                                fluid
                                :placeholder="addStockForm.expirationDate ? 'رقم الدفعة' : 'أدخل تاريخ الصلاحية أولاً'"
                                class="batch-input"
                                :disabled="!addStockForm.expirationDate"
                            />
                            <button
                                v-if="addStockForm.expirationDate"
                                type="button"
                                class="batch-icon-btn"
                                @click="regenerateBatchNumber"
                                title="إعادة توليد رقم الدفعة"
                            >
                                <RefreshCw :size="14" />
                            </button>
                            <div
                                v-if="!addStockForm.expirationDate"
                                class="absolute inset-0 cursor-not-allowed z-10"
                                @click.stop="handleBatchFieldClick"
                                title="يرجى إدخال تاريخ الصلاحية أولاً"
                            ></div>
                        </div>
                    </div>
                </div>
                
                <div class="grid grid-cols-2 gap-4">
                    <div class="form-field">
                        <label>التكلفة للوحدة المستلمة</label>
                        <InputNumber v-model="addStockForm.costPrice" :minFractionDigits="2" fluid placeholder="0.00" />
                    </div>
                    <div class="form-field">
                        <label class="required">موقع التخزين المبدئي</label>
                        <Select
                            v-model="addStockForm.location"
                            :options="[{label: 'رف المعرض', value: 'StoreShelf'}, {label: 'المستودع الداخلي', value: 'BackWarehouse'}]"
                            optionLabel="label"
                            optionValue="value"
                            fluid
                        />
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button label="إلغاء" outlined severity="secondary" @click="showAddStockDialog = false" />
                    <Button label="حفظ الإستلام" @click="submitAddStock" :loading="inventoryStore.loading" :disabled="!addStockForm.productId ||  !addStockForm.productUnitId">
                        <template #icon><Plus :size="16" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- Help Modal -->
        <Dialog
            v-model:visible="showHelpDialog"
            header="مفاهيم المخزون"
            :style="{ width: '500px' }"
            modal
            dismissableMask
        >
            <div v-if="helpText" class="help-content">
                <div v-if="typeof helpText === 'object'">
                    <h3 class="help-section-title">الفروقات الأساسية</h3>
                    <div class="help-item">
                        <h4 class="help-item-title">رمز المنتج (Product Code)</h4>
                        <p class="help-item-text">{{ helpText.productCode || helpText.arabic?.productCode }}</p>
                    </div>
                    <div class="help-item">
                        <h4 class="help-item-title">رقم الدفعة (Batch Code)</h4>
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
                <Button label="فهمت ذلك" @click="showHelpDialog = false" />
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

/* ─── Stats Grid ────────────────────────────────────────── */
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

.stat-accent.Purple { background: linear-gradient(90deg, #7c3aed, #a78bfa); }
.stat-accent.green { background: linear-gradient(90deg, #10b981, #34d399); }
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

.stat-icon-circle.Purple  { background: rgba(124, 58, 237, 0.1); color: #7c3aed; }
.stat-icon-circle.green { background: rgba(16, 185, 129, 0.1); color: #10b981; }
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
