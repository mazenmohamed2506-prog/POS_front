<script setup>
import { ref, onMounted, computed, nextTick, watch } from "vue";
import { useI18n } from "vue-i18n";
import { exportToExcel, readExcelToJson } from "@/utilities/fileProcessor";
import { useSupplierStore } from "@/modules/purchases/stores/supplierStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useReportStore } from "@/modules/analytics/stores/reportStore";
import { useToastStore } from "@/stores/base/toastStore";
import { isValidEmail, isValidEgyptianPhone } from "@/utilities/validations";
import { validateDateRange } from "@/utilities/functions";
import {
    Truck, Plus, Pencil, Trash2, Search, HelpCircle, Eye, DollarSign,
    Wallet, CreditCard, Receipt, FileText, List, Printer, Download, RefreshCw, Phone, Users,
    Mail, MapPin, Hash, Building2, StickyNote, FileSpreadsheet, Upload, FileCheck, Check, Pill, Sparkles
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { useBusinessContext } from "@/composables/useBusinessContext";

const { t, locale } = useI18n();
const { supplierLabels, isPharmacy } = useBusinessContext();

const supplierStore = useSupplierStore();
const posStore = usePosStore();
const reportStore = useReportStore();
const toastStore = useToastStore();

// ── Excel Import State ──
const showImportDialog = ref(false);
const fileInputRef = ref(null);
const importFile = ref(null);
const importRows = ref([]);
const isImporting = ref(false);
const importSummary = ref({ total: 0, valid: 0, invalid: 0 });

const triggerFileInput = () => {
    if (fileInputRef.value) {
        fileInputRef.value.click();
    }
};

const downloadSampleExcel = () => {
    const sampleData = [
        {
            "اسم المورد": "شركة الأهرام للتوزيع",
            "رقم الهاتف": "01012345678",
            "البريد الإلكتروني": "ahram@example.com",
            "العنوان": "القاهرة - المنطقة الصناعية",
            "الرقم الضريبي": "123-456-789",
            "ملاحظات": "مورد رئيسي للمشروبات"
        },
        {
            "اسم المورد": "مؤسسة النور للتجارة",
            "رقم الهاتف": "01198765432",
            "البريد الإلكتروني": "nour@example.com",
            "العنوان": "الجيزة - الدقي",
            "الرقم الضريبي": "987-654-321",
            "ملاحظات": "مورد أغذية مجففة"
        }
    ];

    exportToExcel(sampleData, "قالب_استيراد_الموردين.xlsx", "الموردين");
};

const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    importFile.value = file;

    try {
        const rawJson = await readExcelToJson(file);

        if (!rawJson || rawJson.length === 0) {
            toastStore.addWarningToast("الملف فارغ أو لا يحتوي على صفوف بيانات صالحة");
            importRows.value = [];
            return;
        }

        importRows.value = rawJson.map((row, idx) => {
            const name = String(row["اسم المورد"] || row["المورد"] || row["الاسم"] || row["Name"] || row["SupplierName"] || "").trim();
            const phone = String(row["رقم الهاتف"] || row["الهاتف"] || row["Phone"] || row["phone"] || "").trim();
            const email = String(row["البريد الإلكتروني"] || row["الإيميل"] || row["Email"] || row["email"] || "").trim();
            const address = String(row["العنوان"] || row["Address"] || row["address"] || "").trim();
            const taxNumber = String(row["الرقم الضريبي"] || row["TaxNumber"] || row["tax_number"] || "").trim();
            const notes = String(row["ملاحظات"] || row["Notes"] || row["notes"] || "").trim();

            const isValid = name.length > 0;

            return {
                rowIndex: idx + 2,
                name,
                phone: phone || null,
                email: email || null,
                address: address || null,
                taxNumber: taxNumber || null,
                notes: notes || null,
                isValid,
                errorMessage: isValid ? null : "اسم المورد مطلوب"
            };
        });

        importSummary.value = {
            total: importRows.value.length,
            valid: importRows.value.filter((r) => r.isValid).length,
            invalid: importRows.value.filter((r) => !r.isValid).length,
        };
    } catch (err) {
        console.error("Failed to parse excel file:", err);
        toastStore.addErrorToast("فشل في قراءة ملف الإكسيل. يرجى التأكد من صيغة الملف (.xlsx أو .csv).");
    }
};

const executeImport = async () => {
    const validItems = importRows.value.filter((r) => r.isValid);
    if (validItems.length === 0) {
        toastStore.addWarningToast("لا توجد سجلات صالحة للاستيراد");
        return;
    }

    isImporting.value = true;
    try {
        const payload = validItems.map(item => ({
            name: item.name,
            phone: item.phone,
            email: item.email,
            address: item.address,
            taxNumber: item.taxNumber,
            notes: item.notes
        }));

        await supplierStore.importSuppliers(payload);
        showImportDialog.value = false;
        importFile.value = null;
        importRows.value = [];
    } catch (err) {
        // Handled in store
    } finally {
        isImporting.value = false;
    }
};

const resetImportState = () => {
    importFile.value = null;
    importRows.value = [];
    if (fileInputRef.value) fileInputRef.value.value = "";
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
    reportStore.fetchAccountsPayableReport({
        startDate: new Date(reportForm.value.startDate).toISOString(),
        endDate: new Date(reportForm.value.endDate + 'T23:59:59').toISOString()
    });
};

// ── Accounts Payable Report Helpers ──
const isPrintingReport = ref(false);
const reportSearchQuery = ref("");

const reportItems = computed(() => {
    const data = reportStore.accountsPayableData;
    if (!data) return [];
    const list = Array.isArray(data) ? data : (data.items || data.payables || data.suppliers || data.records || []);
    return list.map(item => {
        const resolvedPhone = item.phone || supplierStore.suppliers.find(s => s.id === item.supplierId || (s.name && item.supplierName && s.name.trim() === item.supplierName.trim()))?.phone || '';
        return {
            ...item,
            phone: resolvedPhone
        };
    });
});

const filteredReportItems = computed(() => {
    const q = reportSearchQuery.value.trim().toLowerCase();
    if (!q) return reportItems.value;
    return reportItems.value.filter(item =>
        (item.supplierName && item.supplierName.toLowerCase().includes(q)) ||
        (item.name && item.name.toLowerCase().includes(q)) ||
        (item.phone && item.phone.toLowerCase().includes(q))
    );
});

const reportSummary = computed(() => {
    const data = reportStore.accountsPayableData;
    const items = reportItems.value;

    const totalBalance = (data && !Array.isArray(data) && (data.totalRemainingAmount !== undefined || data.totalBalance !== undefined))
        ? Number(data.totalRemainingAmount ?? data.totalBalance ?? 0)
        : items.reduce((s, i) => s + (i.remaining ?? i.balance ?? i.totalDue ?? i.amount ?? 0), 0);

    const totalSuppliers = items.length || (data && (data.totalSuppliers ?? data.items?.length)) || 0;

    return { totalBalance, totalSuppliers };
});

const printReport = async () => {
    isPrintingReport.value = true;
    await nextTick();
    setTimeout(() => {
        window.print();
        setTimeout(() => {
            isPrintingReport.value = false;
        }, 500);
    }, 150);
};

const exportReportCsv = () => {
    const items = filteredReportItems.value;
    if (items.length === 0) return;

    let csvContent = "\uFEFFالمورد,الهاتف,المبلغ المستحق للمورد\n";
    items.forEach(item => {
        const name = `"${(item.supplierName || item.name || '').replace(/"/g, '""')}"`;
        const phone = `"${(item.phone || '').replace(/"/g, '""')}"`;
        const bal = item.remaining ?? item.balance ?? item.totalDue ?? item.amount ?? 0;
        csvContent += `${name},${phone},${bal}\n`;
    });

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `تقرير_مستحقات_الموردين_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
};

// ── Help Drawer State ──
const showHelp = ref(false);

const showSupplierDialog = ref(false);
const editingSupplier = ref(null);
const supplierForm = ref({
    name: "",
    phone: "",
    email: "",
    address: "",
    taxNumber: "",
    notes: "",
});
const searchQuery = ref("");

// Details
const showDetailsDialog = ref(false);
const selectedSupplierDetails = ref(null);
const detailsLoading = ref(false);

const openDetails = async (supplierId) => {
    detailsLoading.value = true;
    showDetailsDialog.value = true;
    try {
        selectedSupplierDetails.value = await supplierStore.getSupplierById(supplierId);
    } catch {
        selectedSupplierDetails.value = null;
    } finally {
        detailsLoading.value = false;
    }
};

// Payment
const showPaymentDialog = ref(false);
const paymentForm = ref({
    supplierId: null,
    purchaseInvoiceId: null,
    amount: 0,
    paymentMethod: "Cash",
    notes: ""
});

const openPaymentDialog = (supplierId) => {
    paymentForm.value = {
        supplierId: supplierId,
        purchaseInvoiceId: null,
        amount: selectedSupplierDetails.value?.outstandingBalance || 0,
        paymentMethod: "Cash",
        notes: ""
    };
    showPaymentDialog.value = true;
};

const savePayment = async () => {
    try {
        await supplierStore.recordPayment({ ...paymentForm.value });
        showPaymentDialog.value = false;
        // Refresh details
        if (selectedSupplierDetails.value?.supplier?.id) {
            selectedSupplierDetails.value = await supplierStore.getSupplierById(selectedSupplierDetails.value.supplier.id);
        }
        await supplierStore.fetchSuppliers();
    } catch {
        // Error handled in store
    }
};

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric", month: "short", day: "numeric",
        hour: "2-digit", minute: "2-digit",
    });
};

const getPaymentStatusConfig = (status) => {
    if (status === 'PAID') return { label: t('purchases.paid'), class: 'status-success' };
    if (status === 'PARTIALLY_PAID') return { label: t('purchases.partial'), class: 'status-warning' };
    if (status === 'UNPAID') return { label: t('purchases.unpaid'), class: 'status-danger' };
    return { label: status || '—', class: 'status-info' };
};

onMounted(() => {
    supplierStore.fetchSuppliers();
    generateReport();
});

// ── Filtered Suppliers ──
const filteredSuppliers = computed(() => {
    const q = searchQuery.value.trim().toLowerCase();
    if (!q) return supplierStore.suppliers;
    return supplierStore.suppliers.filter(s =>
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.phone && s.phone.toLowerCase().includes(q)) ||
        (s.email && s.email.toLowerCase().includes(q)) ||
        (s.taxNumber && s.taxNumber.toLowerCase().includes(q))
    );
});

const openNewSupplier = () => {
    editingSupplier.value = null;
    supplierForm.value = {
        name: "",
        phone: "",
        email: "",
        address: "",
        taxNumber: "",
        notes: "",
    };
    showSupplierDialog.value = true;
};

const openEditSupplier = (supplier) => {
    editingSupplier.value = supplier;
    supplierForm.value = { ...supplier };
    showSupplierDialog.value = true;
};

const saveSupplier = async () => {
    if (supplierForm.value.email && !isValidEmail(supplierForm.value.email)) {
        toastStore.addErrorToast("البريد الإلكتروني غير صحيح (مثال: mail@example.com)");
        return;
    }
    if (supplierForm.value.phone && !isValidEgyptianPhone(supplierForm.value.phone)) {
        toastStore.addErrorToast("رقم الهاتف غير صحيح (يجب إدخال رقم هاتف مصري صحيح)");
        return;
    }
    try {
        if (editingSupplier.value) {
            await supplierStore.updateSupplier(editingSupplier.value.id, { ...supplierForm.value });
        } else {
            await supplierStore.createSupplier({ ...supplierForm.value });
        }
        showSupplierDialog.value = false;
    } catch {
        // Error handled by store
    }
};

const confirmDelete = (supplier) => {
    useConfirmStore().confirmDelete({
        itemType: "المورد",
        itemName: supplier.name,
        onConfirm: async () => {
            try {
                await supplierStore.deleteSupplier(supplier.id);
            } catch {
                // Error handled by store
            }
        }
    });
};

// ── Help Drawer Content ──
const suppliersHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'إدارة الموردين والشركات الموردة' : 'Suppliers & Vendor Management',
            icon: Truck,
            color: 'rgba(59, 130, 246, 0.12)',
            iconColor: '#3b82f6',
            steps: [
                {
                    title: isAr ? 'إضافة مورد جديد' : 'Add New Supplier',
                    desc: isAr ? 'تسجيل اسم الشركة أو المورد، أرقام الهاتف، البريد، الرقم الضريبي، والعنوان.' : 'Record company name, contact numbers, email, tax ID, and address.'
                },
                {
                    title: isAr ? 'كشف الحساب والمدفوعات الآجلة' : 'Account Statement & Due Balances',
                    desc: isAr ? 'متابعة الفواتير المستحقة وسندات الصرف والسداد لكل مورد بشكل مفصل.' : 'Track pending invoices, disbursement vouchers, and payments per supplier.'
                }
            ]
        }
    ];
});

const suppliersHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'يمكنك استيراد وتصدير قائمة الموردين كملف Excel بضغطة زر.',
        'تسجيل فواتير المشتريات يحدث رصيد المورد المستحق تلقائياً.'
    ] : [
        'Export and import vendor directories via Excel at any time.',
        'Recording purchase invoices auto-updates supplier payable balances.'
    ];
});

// ── Export Data ──
const exportData = () => {
    const list = filteredSuppliers.value || [];
    if (list.length === 0) {
        toastStore.addWarningToast(locale.value === 'ar' ? 'لا توجد بيانات لتصديرها' : 'No data to export');
        return;
    }
    const dataToExport = list.map((s, idx) => ({
        "#": idx + 1,
        [locale.value === 'ar' ? "اسم المورد" : "Supplier Name"]: s.name || '',
        [locale.value === 'ar' ? "رقم الهاتف" : "Phone"]: s.phone || '',
        [locale.value === 'ar' ? "البريد الإلكتروني" : "Email"]: s.email || '',
        [locale.value === 'ar' ? "الرقم الضريبي" : "Tax #"]: s.taxNumber || '',
        [locale.value === 'ar' ? "العنوان" : "Address"]: s.address || '',
        [locale.value === 'ar' ? "الرصيد المستحق (ج.م)" : "Balance (EGP)"]: s.balance || 0,
        [locale.value === 'ar' ? "ملاحظات" : "Notes"]: s.notes || ''
    }));
    exportToExcel(dataToExport, `سجل_الموردين_${new Date().toISOString().split('T')[0]}.xlsx`, "الموردين");
};
</script>

<template>
    <div class="suppliers-page">
        <!-- Header -->
        <div class="suppliers-header">
            <div class="header-start">
                <div class="header-icon-wrap">
                    <Truck :size="26" />
                </div>
                <div class="header-text">
                    <h1 class="suppliers-title">{{ supplierLabels.title }}</h1>
                    <p class="suppliers-subtitle">{{ supplierLabels.subtitle }}</p>
                </div>
            </div>
            <div class="flex items-center gap-2">
                <button class="help-icon-btn cursor-pointer" @click="showHelp = true" :title="$t('common.help')">
                    <HelpCircle :size="18" />
                </button>
                <Button :label="locale === 'ar' ? 'تصدير إكسيل' : 'Export Excel'" outlined severity="secondary" @click="exportData">
                    <template #icon><FileSpreadsheet :size="17" class="me-1" /></template>
                </Button>
                <Button :label="supplierLabels.addSupplier" @click="openNewSupplier">
                    <template #icon><Plus :size="18" /></template>
                </Button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            page-title="إدارة الموردين والحسابات"
            page-subtitle="دليل الموردين، الاتصال، وكشوفات الحسابات"
            :page-icon="Truck"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="suppliersHelpSections"
            :tips="suppliersHelpTips"
        />

        <!-- Stats Cards -->
        <div class="suppliers-stats-grid">
            <div class="stat-card">
                <div class="stat-icon-circle blue">
                    <Users :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value font-mono">{{ supplierStore.suppliers.length }}</span>
                    <span class="stat-label">{{ locale === 'ar' ? 'إجمالي الموردين' : 'Total Suppliers' }}</span>
                </div>
                <div class="stat-accent blue"></div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-circle green">
                    <Phone :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value font-mono">{{ supplierStore.suppliers.filter(s => s.phone).length }}</span>
                    <span class="stat-label">{{ locale === 'ar' ? 'موردين بهاتف' : 'With Phone' }}</span>
                </div>
                <div class="stat-accent green"></div>
            </div>
            <div class="stat-card">
                <div class="stat-icon-circle purple">
                    <Hash :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value font-mono">{{ supplierStore.suppliers.filter(s => s.taxNumber).length }}</span>
                    <span class="stat-label">{{ locale === 'ar' ? 'موردين برقم ضريبي' : 'With Tax #' }}</span>
                </div>
                <div class="stat-accent purple"></div>
            </div>
        </div>

        <Tabs value="data">
            <TabList>
                <Tab value="data"><List class="inline-block me-2" :size="16" />{{ locale === 'ar' ? 'سجل الموردين' : 'Suppliers List' }}</Tab>
                <Tab value="report"><FileText class="inline-block me-2" :size="16" />{{ locale === 'ar' ? 'تقرير الموردين (مدفوعات مستحقة)' : 'Payables Report' }}</Tab>
            </TabList>
            
            <TabPanels>
                <TabPanel value="data" class="px-0 py-4">
        <!-- Table Container Card -->
        <div class="suppliers-card">
            <!-- Filter Bar -->
            <div class="suppliers-filter-bar">
                <div class="search-input-wrap">
                    <Search :size="16" class="search-icon" />
                    <InputText
                        v-model="searchQuery"
                        :placeholder="$t('suppliers.searchPlaceholder')"
                        class="ps-10 pe-4 w-full search-input"
                        autocomplete="off"
                        size="small"
                    />
                </div>
            </div>

            <!-- Suppliers Table (compact: name, phone, tax, actions) -->
            <DataTable
                :value="filteredSuppliers"
                :loading="supplierStore.loading"
                paginator
                :rows="10"
                :rowsPerPageOptions="[10, 15, 25, 50]"
                :emptyMessage="$t('common.noResults')"
                stripedRows
                removableSort
                class="suppliers-table"
            >
                <Column field="name" :header="$t('suppliers.supplierName')" sortable style="width: 40%">
                    <template #body="{ data }">
                        <div class="supplier-name-cell">
                            <div class="supplier-avatar">
                                <Truck :size="14" />
                            </div>
                            <div class="supplier-name-info">
                                <span class="supplier-name-text font-bold">{{ data.name }}</span>
                                <span class="supplier-address-text" v-if="data.address">
                                    <MapPin :size="10" />
                                    {{ data.address }}
                                </span>
                            </div>
                        </div>
                    </template>
                </Column>
                <Column field="phone" :header="$t('suppliers.phone')" sortable style="width: 25%">
                    <template #body="{ data }">
                        <div class="phone-cell" v-if="data.phone">
                            <Phone :size="13" class="phone-icon" />
                            <span class="phone-text font-mono">{{ data.phone }}</span>
                        </div>
                        <span v-else class="empty-cell">—</span>
                    </template>
                </Column>
                <Column field="taxNumber" :header="$t('pos.taxNumber')" sortable style="width: 20%">
                    <template #body="{ data }">
                        <span class="tax-chip font-mono" v-if="data.taxNumber">
                            <Hash :size="11" />
                            {{ data.taxNumber }}
                        </span>
                        <span v-else class="empty-cell">—</span>
                    </template>
                </Column>
                <Column :header="$t('common.actions')" style="width: 15%; text-align: center">
                    <template #body="{ data }">
                        <div class="actions-cell justify-center">
                            <button class="act-btn act-view cursor-pointer" @click="openDetails(data.id)" :title="$t('common.details')">
                                <Eye :size="14" />
                            </button>
                            <button class="act-btn act-edit cursor-pointer" @click="openEditSupplier(data)" :title="$t('common.edit')">
                                <Pencil :size="14" />
                            </button>
                            <button v-if="posStore.role === 'Manager' || posStore.role === 'Admin'" class="act-btn act-delete cursor-pointer" @click="confirmDelete(data)" :title="$t('common.delete')">
                                <Trash2 :size="14" />
                            </button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>
                </TabPanel>

                <TabPanel value="report" class="px-0 py-2">
                    <!-- Clean Executive Report Toolbar -->
                    <div class="report-toolbar-card no-print mb-4">
                        <div class="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                            <!-- Left: Date Filters -->
                            <div class="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                                <div class="flex items-center gap-2">
                                    <span class="text-xs font-bold text-surface-500">{{ $t('common.from') }}:</span>
                                    <InputText type="date" v-model="reportForm.startDate" class="report-date-input" size="small" />
                                    <span class="text-surface-400 text-xs">{{ $t('common.to') }}</span>
                                    <InputText type="date" v-model="reportForm.endDate" class="report-date-input" size="small" />
                                </div>
                                <Button :label="$t('common.refresh')" @click="generateReport" :loading="reportStore.isLoading" size="small" severity="primary">
                                    <template #icon><RefreshCw :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>

                            <!-- Right: Search & Actions -->
                            <div class="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
                                <div class="relative w-full sm:w-64">
                                    <Search :size="15" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                                    <InputText v-model="reportSearchQuery" :placeholder="locale === 'ar' ? 'بحث باسم المورد أو الهاتف...' : 'Search supplier name or phone...'" class="ps-9 pe-3 w-full" size="small" />
                                </div>
                                <Button v-if="reportStore.accountsPayableData" :label="$t('common.print')" severity="secondary" outlined size="small" @click="printReport">
                                    <template #icon><Printer :size="14" class="me-1.5" /></template>
                                </Button>
                                <Button v-if="reportStore.accountsPayableData" :label="locale === 'ar' ? 'تصدير Excel' : 'Export Excel'" severity="secondary" outlined size="small" @click="exportReportCsv">
                                    <template #icon><Download :size="14" class="me-1.5" /></template>
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div v-if="reportStore.accountsPayableData" class="report-document-container">
                        <!-- Official Clean Printable Header -->
                        <div class="print-official-header">
                            <div class="print-header-content">
                                <div class="print-header-brand">
                                    <h2>{{ locale === 'ar' ? 'تقرير مستحقات ودفعات الموردين (الذمم الدائنة)' : 'Accounts Payable & Supplier Balances Report' }}</h2>
                                    <p>{{ locale === 'ar' ? 'نظام إدارة نقاط البيع والمستودعات' : 'POS & Warehouse Management System' }}</p>
                                </div>
                                <div class="print-header-meta">
                                    <p><span>{{ locale === 'ar' ? 'الفترة:' : 'Period:' }}</span> {{ reportForm.startDate }} {{ locale === 'ar' ? 'إلى' : 'to' }} {{ reportForm.endDate }}</p>
                                    <p><span>{{ locale === 'ar' ? 'تاريخ الاستخراج:' : 'Generated Date:' }}</span> <span class="font-mono">{{ formatDate(new Date()) }}</span></p>
                                </div>
                            </div>
                        </div>

                        <!-- Sleek Metric Strip -->
                        <div class="report-kpi-grid mb-4">
                            <div class="report-kpi-card highlight-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'إجمالي المبالغ المستحقة' : 'Total Accounts Payable' }}</span>
                                    <div class="kpi-icon-pill amber">
                                        <CreditCard :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-amber-600 dark:text-amber-400 font-mono">
                                    {{ formatCurrency(reportSummary.totalBalance) }}
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'ديون مستحقة السداد للموردين' : 'Outstanding dues to suppliers' }}</div>
                            </div>

                            <div class="report-kpi-card">
                                <div class="kpi-header">
                                    <span class="kpi-title">{{ locale === 'ar' ? 'عدد فواتير / سجلات الموردين' : 'Suppliers Count' }}</span>
                                    <div class="kpi-icon-pill blue">
                                        <Truck :size="16" />
                                    </div>
                                </div>
                                <div class="kpi-value-lg text-surface-900 dark:text-surface-100 font-mono">
                                    {{ filteredReportItems.length }} <span class="text-xs font-normal text-surface-500">{{ locale === 'ar' ? 'سجل' : 'records' }}</span>
                                </div>
                                <div class="kpi-subtext">{{ locale === 'ar' ? 'الموردين المسجلين في الفترة' : 'Registered suppliers in period' }}</div>
                            </div>
                        </div>

                        <!-- Report Data Sheet Table -->
                        <div class="report-sheet-card">
                            <div class="report-sheet-header no-print">
                                <div class="flex items-center gap-2">
                                    <FileText :size="18" class="text-primary-600" />
                                    <span class="font-bold text-surface-800 dark:text-surface-200 text-sm">{{ locale === 'ar' ? 'كشف حسابات ومستحقات الموردين' : 'Supplier Statement & Dues' }}</span>
                                </div>
                                <span class="text-xs text-surface-500 font-mono">{{ locale === 'ar' ? `عدد النتائج: ${filteredReportItems.length} مورد` : `Total Results: ${filteredReportItems.length} suppliers` }}</span>
                            </div>

                            <DataTable
                                :value="filteredReportItems"
                                :paginator="!isPrintingReport"
                                :rows="isPrintingReport ? 999999 : 15"
                                :rowsPerPageOptions="[15, 30, 50, 100]"
                                stripedRows
                                removableSort
                                class="clean-report-datatable"
                            >
                                <Column field="supplierName" :header="locale === 'ar' ? 'المورد' : 'Supplier'" sortable style="width: 30%">
                                    <template #body="{ data }">
                                        <div class="flex flex-col">
                                            <span class="font-bold text-surface-900 dark:text-surface-100 text-sm">
                                                {{ data.supplierName || data.name || (locale === 'ar' ? 'مورد غير مسمى' : 'Unnamed Supplier') }}
                                            </span>
                                            <span class="text-[11px] text-surface-400 font-mono" v-if="data.phone">
                                                {{ data.phone }}
                                            </span>
                                            <span class="text-[11px] text-surface-400 font-mono" v-if="data.purchaseNo">
                                                {{ data.purchaseNo }}
                                            </span>
                                        </div>
                                    </template>
                                </Column>

                                <Column field="purchaseTotal" :header="locale === 'ar' ? 'إجمالي الفاتورة' : 'Invoice Total'" sortable style="width: 23%; text-align: end" v-if="filteredReportItems.some(i => i.purchaseTotal)">
                                    <template #body="{ data }">
                                        <span class="text-sm font-medium text-surface-700 dark:text-surface-300 font-mono">
                                            {{ formatCurrency(data.purchaseTotal || 0) }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="paid" :header="locale === 'ar' ? 'المدفوع' : 'Paid'" sortable style="width: 22%; text-align: end" v-if="filteredReportItems.some(i => i.paid)">
                                    <template #body="{ data }">
                                        <span class="text-sm font-medium text-emerald-600 dark:text-emerald-400 font-mono">
                                            {{ formatCurrency(data.paid || 0) }}
                                        </span>
                                    </template>
                                </Column>

                                <Column field="remaining" :header="locale === 'ar' ? 'المبلغ المستحق' : 'Amount Due'" sortable style="width: 25%; text-align: end">
                                    <template #body="{ data }">
                                        <span class="font-bold text-amber-600 dark:text-amber-400 text-sm font-mono">
                                            {{ formatCurrency(data.remaining ?? data.balance ?? data.totalDue ?? data.amount ?? 0) }}
                                        </span>
                                    </template>
                                </Column>

                                <!-- Summary Footer Row -->
                                <template #footer>
                                    <div class="report-table-footer">
                                        <div class="footer-stat">
                                            <span class="footer-label">{{ locale === 'ar' ? 'إجمالي السجلات:' : 'Total Records:' }}</span>
                                            <span class="footer-value font-mono">{{ filteredReportItems.length }}</span>
                                        </div>
                                        <div class="footer-stat highlight">
                                            <span class="footer-label">{{ locale === 'ar' ? 'إجمالي المستحقات للموردين:' : 'Total Payable:' }}</span>
                                            <span class="footer-value-highlight text-amber-600 font-mono">{{ formatCurrency(reportSummary.totalBalance) }}</span>
                                        </div>
                                    </div>
                                </template>
                            </DataTable>
                        </div>
                    </div>
                    <div v-else-if="!reportStore.isLoading" class="content-card p-8 text-center border-dashed">
                        <FileText :size="48" class="text-surface-300 mx-auto mb-4" />
                        <p class="text-surface-500">{{ locale === 'ar' ? 'قم بتحديد الفترة الزمنية واضغط على توليد التقرير لعرض النتائج.' : 'Select date range and click Generate Report to view results.' }}</p>
                    </div>
                </TabPanel>
            </TabPanels>
        </Tabs>

        <!-- Supplier Dialog -->
        <Dialog
            v-model:visible="showSupplierDialog"
            :header="editingSupplier ? (locale === 'ar' ? 'تعديل بيانات المورد' : 'Edit Supplier') : (locale === 'ar' ? 'إضافة مورد جديد' : 'Add New Supplier')"
            :style="{ width: '500px' }"
            modal
            dismissableMask
        >
            <div class="supplier-dialog-form">
                <div class="form-field">
                    <label class="required">{{ $t('suppliers.supplierName') }}</label>
                    <InputText v-model="supplierForm.name" fluid :placeholder="$t('suppliers.supplierName')" />
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div class="form-field">
                        <label>{{ $t('suppliers.phone') }}</label>
                        <InputText v-model="supplierForm.phone" fluid placeholder="010XXXXXXXX" />
                    </div>
                    <div class="form-field">
                        <label>{{ $t('pos.taxNumber') }}</label>
                        <InputText v-model="supplierForm.taxNumber" fluid :placeholder="$t('pos.taxNumber')" />
                    </div>
                </div>
                <div class="form-field">
                    <label>{{ locale === 'ar' ? 'البريد الإلكتروني' : 'Email' }}</label>
                    <InputText v-model="supplierForm.email" fluid placeholder="mail@example.com" />
                </div>
                <div class="form-field">
                    <label>{{ locale === 'ar' ? 'العنوان' : 'Address' }}</label>
                    <InputText v-model="supplierForm.address" fluid :placeholder="locale === 'ar' ? 'العنوان' : 'Address'" />
                </div>
                <div class="form-field">
                    <label>{{ $t('common.notes') }}</label>
                    <Textarea v-model="supplierForm.notes" rows="3" fluid :placeholder="$t('common.notes')" />
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showSupplierDialog = false" />
                    <Button :label="$t('common.save')" @click="saveSupplier" :loading="supplierStore.loading" :disabled="!supplierForm.name" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ Supplier Details Dialog (Ultra-Modern & Pharmacy Enhanced) ═══ -->
        <Dialog
            v-model:visible="showDetailsDialog"
            :header="isPharmacy ? (locale === 'ar' ? 'بيانات شركة الأدوية وكشف الحساب' : 'Pharma Company Statement & Details') : (locale === 'ar' ? 'بيانات المورد وكشف الحساب' : 'Supplier Statement & Details')"
            :style="{ width: '800px', maxWidth: '95vw' }"
            modal
            dismissableMask
            class="premium-detail-dialog"
        >
            <div class="dialog-body" v-if="selectedSupplierDetails">
                <!-- Supplier Info Header Card -->
                <div class="detail-header-card">
                    <div class="detail-header-top">
                        <div class="detail-supplier-icon" :class="{ 'pharmacy-theme': isPharmacy }">
                            <component :is="isPharmacy ? Pill : Building2" :size="26" />
                        </div>
                        <div class="detail-supplier-info">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="detail-supplier-name">{{ selectedSupplierDetails.supplier?.name || '—' }}</span>
                                <span v-if="isPharmacy" class="pharmacy-badge-tag">
                                    <Sparkles :size="12" />
                                    <span>{{ locale === 'ar' ? 'شركة أدوية معتمدة' : 'Certified Pharma Company' }}</span>
                                </span>
                            </div>
                            <div class="detail-supplier-contacts">
                                <span class="detail-contact-item" v-if="selectedSupplierDetails.supplier?.phone">
                                    <Phone :size="13" class="text-primary-500" />
                                    <span dir="ltr">{{ selectedSupplierDetails.supplier.phone }}</span>
                                </span>
                                <span class="detail-contact-item" v-if="selectedSupplierDetails.supplier?.email">
                                    <Mail :size="13" class="text-blue-500" />
                                    <span>{{ selectedSupplierDetails.supplier.email }}</span>
                                </span>
                            </div>
                        </div>
                    </div>

                    <div class="detail-meta-strip" v-if="selectedSupplierDetails.supplier?.address || selectedSupplierDetails.supplier?.taxNumber">
                        <div class="detail-meta-item" v-if="selectedSupplierDetails.supplier?.address">
                            <MapPin :size="14" class="text-surface-400" />
                            <span>{{ locale === 'ar' ? 'العنوان:' : 'Address:' }} {{ selectedSupplierDetails.supplier.address }}</span>
                        </div>
                        <div class="detail-meta-item font-mono" v-if="selectedSupplierDetails.supplier?.taxNumber">
                            <Hash :size="14" class="text-surface-400" />
                            <span>{{ locale === 'ar' ? 'الرقم الضريبي:' : 'Tax No:' }} {{ selectedSupplierDetails.supplier.taxNumber }}</span>
                        </div>
                    </div>
                </div>

                <!-- Financial Summary Cards -->
                <div class="financial-cards-grid">
                    <div class="financial-card financial-card-blue">
                        <div class="card-icon-bubble">
                            <DollarSign :size="18" />
                        </div>
                        <div class="financial-card-body">
                            <span class="financial-card-label">{{ isPharmacy ? (locale === 'ar' ? 'إجمالي التوريدات' : 'Total Supplies') : (locale === 'ar' ? 'إجمالي المشتريات' : 'Total Purchases') }}</span>
                            <span class="financial-card-value font-mono">{{ formatCurrency(selectedSupplierDetails.financialSummary?.totalPurchases || 0) }}</span>
                        </div>
                    </div>
                    <div class="financial-card financial-card-green">
                        <div class="card-icon-bubble">
                            <Wallet :size="18" />
                        </div>
                        <div class="financial-card-body">
                            <span class="financial-card-label">{{ locale === 'ar' ? 'إجمالي المسدد' : 'Total Paid' }}</span>
                            <span class="financial-card-value font-mono">{{ formatCurrency(selectedSupplierDetails.financialSummary?.totalPaid || 0) }}</span>
                        </div>
                    </div>
                    <div class="financial-card" :class="selectedSupplierDetails.outstandingBalance > 0 ? 'financial-card-red' : 'financial-card-neutral'">
                        <div class="card-icon-bubble">
                            <CreditCard :size="18" />
                        </div>
                        <div class="financial-card-body">
                            <span class="financial-card-label">{{ locale === 'ar' ? 'الرصيد المستحق' : 'Outstanding Balance' }}</span>
                            <span class="financial-card-value font-mono">{{ formatCurrency(selectedSupplierDetails.outstandingBalance || 0) }}</span>
                        </div>
                    </div>
                </div>

                <!-- Tabs for Invoices and Payments -->
                <div class="supplier-tabs-wrap">
                    <Tabs value="purchases">
                        <TabList class="custom-tab-list">
                            <Tab value="purchases">
                                <Receipt class="inline-block me-1.5" :size="15"/>
                                <span>{{ isPharmacy ? (locale === 'ar' ? 'فواتير توريد الأدوية' : 'Supply Invoices') : (locale === 'ar' ? 'فواتير المشتريات' : 'Purchase Invoices') }}</span>
                                <span class="tab-count-badge font-mono" v-if="selectedSupplierDetails.purchases?.length">
                                    {{ selectedSupplierDetails.purchases.length }}
                                </span>
                            </Tab>
                            <Tab value="payments">
                                <FileText class="inline-block me-1.5" :size="15"/>
                                <span>{{ locale === 'ar' ? 'سجل الدفعات والتحويلات' : 'Payment History' }}</span>
                                <span class="tab-count-badge font-mono" v-if="selectedSupplierDetails.paymentHistory?.length">
                                    {{ selectedSupplierDetails.paymentHistory.length }}
                                </span>
                            </Tab>
                        </TabList>
                        <TabPanels class="custom-tab-panels">
                            <TabPanel value="purchases">
                                <DataTable :value="selectedSupplierDetails.purchases" paginator :rows="4" size="small" stripedRows>
                                    <Column field="purchaseNo" :header="locale === 'ar' ? 'رقم الفاتورة' : 'Invoice #' ">
                                        <template #body="{data}">
                                            <span class="inv-number-text font-mono font-bold">{{ data.purchaseNo }}</span>
                                        </template>
                                    </Column>
                                    <Column field="invoiceDate" :header="locale === 'ar' ? 'التاريخ' : 'Date'">
                                        <template #body="{data}"><span class="font-mono">{{ formatDate(data.invoiceDate) }}</span></template>
                                    </Column>
                                    <Column field="totalAmount" :header="locale === 'ar' ? 'الإجمالي' : 'Total'">
                                        <template #body="{data}">
                                            <span class="total-cell font-mono font-bold">{{ formatCurrency(data.totalAmount) }}</span>
                                        </template>
                                    </Column>
                                    <Column field="paidAmount" :header="locale === 'ar' ? 'المدفوع' : 'Paid'">
                                        <template #body="{data}">
                                            <span class="paid-cell font-mono text-emerald-600">{{ formatCurrency(data.paidAmount) }}</span>
                                        </template>
                                    </Column>
                                    <Column field="remainingAmount" :header="locale === 'ar' ? 'المتبقي' : 'Remaining'">
                                        <template #body="{data}">
                                            <span class="remaining-cell font-mono font-bold" :class="data.remainingAmount > 0 ? 'text-rose-600' : 'text-surface-400'">
                                                {{ formatCurrency(data.remainingAmount) }}
                                            </span>
                                        </template>
                                    </Column>
                                    <Column field="paymentStatus" :header="locale === 'ar' ? 'الحالة' : 'Status'">
                                        <template #body="{data}">
                                            <span class="status-chip" :class="getPaymentStatusConfig(data.paymentStatus).class">
                                                {{ getPaymentStatusConfig(data.paymentStatus).label }}
                                            </span>
                                        </template>
                                    </Column>
                                </DataTable>
                            </TabPanel>
                            <TabPanel value="payments">
                                <DataTable :value="selectedSupplierDetails.paymentHistory" paginator :rows="4" size="small" stripedRows>
                                    <Column field="paymentDate" :header="locale === 'ar' ? 'التاريخ' : 'Date'">
                                        <template #body="{data}"><span class="font-mono">{{ formatDate(data.paymentDate) }}</span></template>
                                    </Column>
                                    <Column field="amount" :header="locale === 'ar' ? 'المبلغ' : 'Amount'">
                                        <template #body="{data}">
                                            <span class="total-cell font-mono font-bold text-emerald-600">{{ formatCurrency(data.amount) }}</span>
                                        </template>
                                    </Column>
                                    <Column field="paymentMethod" :header="locale === 'ar' ? 'طريقة الدفع' : 'Payment Method'">
                                        <template #body="{data}">
                                            <span>{{ data.paymentMethod === 'Cash' ? (locale === 'ar' ? 'كاش' : 'Cash') : (data.paymentMethod === 'BankTransfer' ? (locale === 'ar' ? 'تحويل بنكي' : 'Bank Transfer') : data.paymentMethod) }}</span>
                                        </template>
                                    </Column>
                                    <Column field="notes" :header="locale === 'ar' ? 'ملاحظات' : 'Notes'"></Column>
                                    <Column field="createdBy" :header="locale === 'ar' ? 'بواسطة' : 'Created By'"></Column>
                                </DataTable>
                            </TabPanel>
                        </TabPanels>
                    </Tabs>
                </div>
            </div>
            <div v-else-if="detailsLoading" class="p-8 text-center">
                <i class="pi pi-spin pi-spinner text-3xl text-primary-500 mb-4"></i>
                <p class="text-sm font-bold text-surface-600">{{ locale === 'ar' ? 'جاري تحميل كشف الحساب والتفاصيل...' : 'Loading statement and details...' }}</p>
            </div>
            <template #footer>
                <div class="dialog-footer-custom">
                    <Button
                        :label="locale === 'ar' ? 'تسجيل دفعة للمورد' : 'Record Supplier Payment'"
                        severity="success"
                        @click="openPaymentDialog(selectedSupplierDetails?.supplier?.id)"
                    >
                        <template #icon><Wallet :size="15" class="me-1.5" /></template>
                    </Button>
                    <Button :label="$t('common.close')" outlined severity="secondary" @click="showDetailsDialog = false" class="ms-auto" />
                </div>
            </template>
        </Dialog>

        <!-- Record Payment Dialog -->
        <Dialog
            v-model:visible="showPaymentDialog"
            :header="locale === 'ar' ? 'تسجيل دفعة لمورد' : 'Record Supplier Payment'"
            :style="{ width: '450px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body flex flex-col gap-4">
                <div class="form-field">
                    <label>{{ locale === 'ar' ? 'تخصيص لفاتورة معينة (اختياري)' : 'Allocate to Invoice (Optional)' }}</label>
                    <Select
                        v-model="paymentForm.purchaseInvoiceId"
                        :options="selectedSupplierDetails?.purchases?.filter(p => p.remainingAmount > 0) || []"
                        optionLabel="purchaseNo"
                        optionValue="id"
                        :placeholder="locale === 'ar' ? 'تسديد عام (أقدم فواتير أولاً)' : 'General Payment (Oldest First)'"
                        showClear
                        fluid
                    />
                </div>
                <div class="form-field">
                    <label class="required">{{ locale === 'ar' ? 'المبلغ المراد دفعه' : 'Payment Amount' }}</label>
                    <div class="relative w-full">
                        <InputNumber
                            v-model="paymentForm.amount"
                            :min="0"
                            :minFractionDigits="2"
                            placeholder="0.00"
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
                        v-model="paymentForm.paymentMethod"
                        :options="[
                            { label: locale === 'ar' ? 'نقدي (كاش)' : 'Cash', value: 'Cash' },
                            { label: locale === 'ar' ? 'تحويل بنكي' : 'Bank Transfer', value: 'BankTransfer' },
                            { label: locale === 'ar' ? 'بطاقة بنكية' : 'Card', value: 'Card' }
                        ]"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                    />
                </div>
                <div class="form-field">
                    <label>{{ locale === 'ar' ? 'ملاحظات' : 'Notes' }}</label>
                    <Textarea v-model="paymentForm.notes" rows="3" fluid :placeholder="locale === 'ar' ? 'ملاحظات الدفعة...' : 'Payment notes...'" />
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showPaymentDialog = false" />
                    <Button :label="locale === 'ar' ? 'تأكيد الدفع' : 'Confirm Payment'" @click="savePayment" :loading="supplierStore.loading" severity="success" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ EXCEL IMPORT DIALOG ═══ -->
        <Dialog
            v-model:visible="showImportDialog"
            :header="locale === 'ar' ? 'استيراد الموردين من ملف إكسيل / CSV' : 'Import Suppliers from Excel / CSV'"
            :style="{ width: '800px', maxWidth: '95vw' }"
            modal
            dismissableMask
        >
            <div class="excel-import-dialog-body flex flex-col gap-4">
                <!-- Hidden file input -->
                <input
                    ref="fileInputRef"
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    class="hidden"
                    @change="handleFileUpload"
                />

                <!-- Upload Card / Dropzone -->
                <div
                    class="import-dropzone border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer"
                    :class="importFile ? 'border-emerald-400 bg-emerald-50/30 dark:bg-emerald-950/20' : 'border-surface-300 dark:border-surface-700 bg-surface-50 dark:bg-surface-900 hover:border-primary-400'"
                    @click="triggerFileInput"
                >
                    <div class="flex flex-col items-center justify-center gap-2">
                        <div class="w-12 h-12 rounded-xl flex items-center justify-center" :class="importFile ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600' : 'bg-primary-50 dark:bg-primary-950/50 text-primary-600'">
                            <FileCheck v-if="importFile" :size="28" />
                            <Upload v-else :size="28" />
                        </div>
                        <div v-if="importFile">
                            <span class="font-bold text-sm text-surface-900 dark:text-surface-100 block font-mono">{{ importFile.name }}</span>
                            <span class="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 block">{{ locale === 'ar' ? 'تم تحميل وقراءة الملف بنجاح (انقر لتغيير الملف)' : 'File loaded successfully (click to change)' }}</span>
                        </div>
                        <div v-else>
                            <span class="font-bold text-sm text-surface-800 dark:text-surface-200 block">{{ locale === 'ar' ? 'انقر لاختيار ملف إكسيل للموردين أو اسحبه هنا' : 'Click to select an Excel/CSV file or drag it here' }}</span>
                            <span class="text-xs text-surface-500 mt-1 block">{{ locale === 'ar' ? 'الصيغ المدعومة: Excel (.xlsx, .xls) أو CSV' : 'Supported formats: Excel (.xlsx, .xls) or CSV' }}</span>
                        </div>
                    </div>
                </div>

                <!-- Template Download Bar -->
                <div class="flex items-center justify-between p-3 rounded-xl bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                    <div class="flex items-center gap-2">
                        <FileSpreadsheet :size="18" class="text-emerald-600 dark:text-emerald-400" />
                        <span class="text-xs font-bold text-surface-700 dark:text-surface-300">{{ locale === 'ar' ? 'تحميل القالب المعتمد للموردين:' : 'Download standard supplier template:' }}</span>
                    </div>
                    <Button :label="locale === 'ar' ? 'تحميل قالب إكسيل تجريبي' : 'Download Sample Template'" severity="secondary" size="small" outlined @click="downloadSampleExcel">
                        <template #icon><Download :size="14" class="me-1" /></template>
                    </Button>
                </div>

                <!-- Preview Table & Stats if file loaded -->
                <div v-if="importRows.length > 0" class="import-preview-section flex flex-col gap-3">
                    <!-- Stats Strip -->
                    <div class="flex items-center gap-3">
                        <div class="flex-1 p-2.5 rounded-lg bg-surface-100 dark:bg-surface-800 border text-center">
                            <span class="text-xs text-surface-500 block">{{ locale === 'ar' ? 'إجمالي السجلات بالملف' : 'Total Records in File' }}</span>
                            <span class="font-mono font-bold text-sm text-surface-900 dark:text-surface-100">{{ importSummary.total }}</span>
                        </div>
                        <div class="flex-1 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-center">
                            <span class="text-xs text-emerald-700 dark:text-emerald-300 block">{{ locale === 'ar' ? 'جاهز للاستيراد (صالح)' : 'Ready to Import (Valid)' }}</span>
                            <span class="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">{{ importSummary.valid }}</span>
                        </div>
                        <div v-if="importSummary.invalid > 0" class="flex-1 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-center">
                            <span class="text-xs text-rose-700 dark:text-rose-300 block">{{ locale === 'ar' ? 'سجلات بها نواقص' : 'Invalid Records' }}</span>
                            <span class="font-mono font-bold text-sm text-rose-600 dark:text-rose-400">{{ importSummary.invalid }}</span>
                        </div>
                    </div>

                    <!-- Live Preview Sheet Table -->
                    <div class="max-h-60 overflow-y-auto border border-surface-200 dark:border-surface-700 rounded-xl">
                        <table class="w-full text-xs text-start">
                            <thead class="bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 sticky top-0 font-bold border-b border-surface-200">
                                <tr>
                                    <th class="p-2 text-start">#</th>
                                    <th class="p-2 text-start">{{ locale === 'ar' ? 'اسم المورد' : 'Supplier Name' }}</th>
                                    <th class="p-2 text-start">{{ locale === 'ar' ? 'رقم الهاتف' : 'Phone' }}</th>
                                    <th class="p-2 text-start">{{ locale === 'ar' ? 'البريد الإلكتروني' : 'Email' }}</th>
                                    <th class="p-2 text-start">{{ locale === 'ar' ? 'العنوان' : 'Address' }}</th>
                                    <th class="p-2 text-start">{{ locale === 'ar' ? 'الرقم الضريبي' : 'Tax Number' }}</th>
                                    <th class="p-2 text-start">{{ locale === 'ar' ? 'الحالة' : 'Status' }}</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-surface-100 dark:divide-surface-800">
                                <tr v-for="row in importRows.slice(0, 50)" :key="row.rowIndex" :class="row.isValid ? '' : 'bg-rose-50/50 dark:bg-rose-950/20'">
                                    <td class="p-2 font-mono text-surface-400">{{ row.rowIndex }}</td>
                                    <td class="p-2 font-bold text-surface-900 dark:text-surface-100">{{ row.name || '—' }}</td>
                                    <td class="p-2 font-mono text-surface-600">{{ row.phone || '—' }}</td>
                                    <td class="p-2 text-surface-500">{{ row.email || '—' }}</td>
                                    <td class="p-2 text-surface-500">{{ row.address || '—' }}</td>
                                    <td class="p-2 font-mono text-surface-500">{{ row.taxNumber || '—' }}</td>
                                    <td class="p-2">
                                        <span v-if="row.isValid" class="text-[10px] font-bold text-emerald-600 bg-emerald-100 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded">{{ locale === 'ar' ? 'صالح' : 'Valid' }}</span>
                                        <span v-else class="text-[10px] font-bold text-rose-600 bg-rose-100 dark:bg-rose-950/80 px-1.5 py-0.5 rounded" :title="row.errorMessage">{{ locale === 'ar' ? 'غير صالح' : 'Invalid' }}</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <template #footer>
                <div class="flex items-center justify-between w-full">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showImportDialog = false; resetImportState();" />
                    <Button
                        :label="locale === 'ar' ? `تأكيد الاستيراد (${importSummary.valid} مورد)` : `Confirm Import (${importSummary.valid} suppliers)`"
                        severity="primary"
                        :disabled="importSummary.valid === 0"
                        :loading="isImporting"
                        @click="executeImport"
                    >
                        <template #icon><Check :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
/* ─── Page Layout ───────────────────────────────────────── */
.suppliers-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

@media (max-width: 768px) {
    .suppliers-page {
        padding: 0.75rem;
        gap: 1rem;
    }
}

/* ─── Header ────────────────────────────────────────────── */
.suppliers-header {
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
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 1rem;
    background: linear-gradient(135deg, #10b981, #059669);
    color: white;
    box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);
}

.suppliers-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}
.dark .suppliers-title { color: var(--p-surface-0); }

.suppliers-subtitle {
    font-size: 0.875rem;
    color: var(--p-surface-500);
    margin: 0.125rem 0 0;
}

/* ─── Stats Cards Grid ──────────────────────────────────── */
.suppliers-stats-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 1rem;
}

@media (max-width: 768px) {
    .suppliers-stats-grid {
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

.stat-icon-circle {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.75rem;
    flex-shrink: 0;
}

.stat-icon-circle.blue { background: #dbeafe; color: #2563eb; }
.dark .stat-icon-circle.blue { background: rgba(37, 99, 235, 0.15); color: #60a5fa; }
.stat-icon-circle.green { background: #ddf8ea; color: #178553; }
.dark .stat-icon-circle.green { background: rgba(33, 200, 122, 0.15); color: #4bd48f; }
.stat-icon-circle.purple { background: #ddf8ea; color: #178553; }
.dark .stat-icon-circle.purple { background: rgba(33, 200, 122, 0.15); color: #4bd48f; }

.stat-body {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
}

.stat-value {
    font-size: 1.25rem;
    font-weight: 850;
    color: var(--p-surface-900);
    line-height: 1.2;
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
.stat-accent.green { background: linear-gradient(to bottom, #21c87a, #178553); }
.stat-accent.purple { background: linear-gradient(to bottom, #21c87a, #19a865); }

/* ─── Table Card ────────────────────────────────────────── */
.suppliers-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    overflow: hidden;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}
.dark .suppliers-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

.suppliers-filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
}
.dark .suppliers-filter-bar {
    border-color: var(--p-surface-800);
    background: var(--p-surface-950);
}

.search-input-wrap {
    position: relative;
    flex: 1;
    max-width: 400px;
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

/* ─── Table Cell Styles ─────────────────────────────────── */
.supplier-name-cell {
    display: flex;
    align-items: center;
    gap: 0.625rem;
}

.supplier-avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2rem;
    height: 2rem;
    border-radius: 0.5rem;
    background: #d1fae5;
    color: #059669;
    flex-shrink: 0;
}
.dark .supplier-avatar {
    background: rgba(5, 150, 105, 0.15);
    color: #34d399;
}

.supplier-name-info {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.supplier-name-text {
    font-size: 0.875rem;
    font-weight: 750;
    color: var(--p-surface-900);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dark .supplier-name-text { color: var(--p-surface-100); }

.supplier-address-text {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.7rem;
    font-weight: 500;
    color: var(--p-surface-400);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 180px;
}

.phone-cell {
    display: flex;
    align-items: center;
    gap: 0.375rem;
}
.phone-icon { color: var(--p-surface-400); flex-shrink: 0; }
.phone-text {
    font-size: 0.85rem;
    font-weight: 600;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-surface-700);
}
.dark .phone-text { color: var(--p-surface-250); }

.tax-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.2rem 0.5rem;
    border-radius: 0.375rem;
    font-size: 0.75rem;
    font-weight: 700;
    font-family: 'JetBrains Mono', monospace;
    background: #ddf8ea;
    color: #14573a;
    border: 1px solid #bbf1d5;
}
.dark .tax-chip {
    background: rgba(33, 200, 122, 0.15);
    color: #4bd48f;
    border-color: rgba(33, 200, 122, 0.3);
}

.empty-cell {
    font-size: 0.85rem;
    color: var(--p-surface-400);
}

/* ─── Action Buttons ────────────────────────────────────── */
.actions-cell {
    display: flex;
    gap: 0.375rem;
    justify-content: center;
}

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
    background: #bbf1d5;
    border-color: #86e5b2;
}
.dark .act-btn.act-view:hover { background: rgba(124, 58, 237, 0.2); }

.act-btn.act-edit {
    color: var(--p-surface-600);
    border-color: var(--p-surface-300);
    background: var(--p-surface-0);
}
.dark .act-btn.act-edit {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}
.act-btn.act-edit:hover {
    background: var(--p-primary-50);
    border-color: var(--p-primary-300);
    color: var(--p-primary-600);
}
.dark .act-btn.act-edit:hover {
    background: rgba(99, 102, 241, 0.15);
    border-color: rgba(99, 102, 241, 0.3);
    color: var(--p-primary-400);
}

.act-btn.act-delete {
    color: #ef4444;
    border-color: #fecaca;
    background: #fef2f2;
}
.dark .act-btn.act-delete {
    background: rgba(239, 68, 68, 0.1);
    border-color: rgba(239, 68, 68, 0.3);
    color: #fca5a5;
}
.act-btn.act-delete:hover {
    background: #fee2e2;
    border-color: #fca5a5;
}
.dark .act-btn.act-delete:hover {
    background: rgba(239, 68, 68, 0.2);
}

/* ─── Status Chips ──────────────────────────────────────── */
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
    background: #eff6ff; color: #2563eb; border-color: #bfdbfe;
}
.dark .status-info {
    background: rgba(37, 99, 235, 0.1); color: #60a5fa; border-color: rgba(37, 99, 235, 0.25);
}

/* ─── Dialog ────────────────────────────────────────────── */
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

.supplier-dialog-form {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    padding: 0.5rem 0;
}

.form-field {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
}

.form-field label {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--p-surface-700);
}
.dark .form-field label { color: var(--p-surface-200); }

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

.detail-supplier-icon {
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

.detail-supplier-icon.pharmacy-theme {
    background: linear-gradient(135deg, #10b981, #059669);
    box-shadow: 0 6px 14px -3px rgba(16, 185, 129, 0.35);
}

.detail-supplier-info {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    flex: 1;
    min-width: 0;
}

.detail-supplier-name {
    font-size: 1.15rem;
    font-weight: 850;
    color: var(--p-surface-900);
}
.dark .detail-supplier-name { color: var(--p-surface-50); }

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

.detail-supplier-contacts {
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
}

.detail-contact-item {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--p-surface-600);
}
.dark .detail-contact-item { color: var(--p-surface-300); }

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

/* ─── Financial Cards ───────────────────────────────────── */
.financial-cards-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.875rem;
}

@media (max-width: 600px) {
    .financial-cards-grid { grid-template-columns: 1fr; }
}

.financial-card {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    padding: 1rem;
    border-radius: 0.875rem;
    border: 1px solid;
    transition: all 0.2s ease;
}

.card-icon-bubble {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 0.625rem;
    background: rgba(255, 255, 255, 0.6);
    flex-shrink: 0;
}
.dark .card-icon-bubble { background: rgba(0, 0, 0, 0.25); }

.financial-card-body {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
}

.financial-card-label {
    font-size: 0.725rem;
    font-weight: 700;
    color: var(--p-surface-500);
    text-transform: uppercase;
}

.financial-card-value {
    font-size: 1.05rem;
    font-weight: 900;
}

.financial-card-blue {
    background: rgba(239, 246, 255, 0.9);
    border-color: rgba(191, 219, 254, 0.9);
    color: #2563eb;
}
.financial-card-blue .financial-card-value { color: #1d4ed8; }
.dark .financial-card-blue {
    background: rgba(37, 99, 235, 0.12);
    border-color: rgba(37, 99, 235, 0.3);
    color: #60a5fa;
}
.dark .financial-card-blue .financial-card-value { color: #93c5fd; }

.financial-card-green {
    background: rgba(236, 253, 245, 0.9);
    border-color: rgba(167, 243, 208, 0.9);
    color: #059669;
}
.financial-card-green .financial-card-value { color: #047857; }
.dark .financial-card-green {
    background: rgba(16, 185, 129, 0.12);
    border-color: rgba(16, 185, 129, 0.3);
    color: #34d399;
}
.dark .financial-card-green .financial-card-value { color: #6ee7b7; }

.financial-card-red {
    background: rgba(254, 242, 242, 0.9);
    border-color: rgba(254, 202, 202, 0.9);
    color: #dc2626;
}
.financial-card-red .financial-card-value { color: #b91c1c; }
.dark .financial-card-red {
    background: rgba(239, 68, 68, 0.12);
    border-color: rgba(239, 68, 68, 0.3);
    color: #f87171;
}
.dark .financial-card-red .financial-card-value { color: #fca5a5; }

.financial-card-neutral {
    background: var(--p-surface-50);
    border-color: var(--p-surface-200);
    color: var(--p-surface-500);
}
.financial-card-neutral .financial-card-value { color: var(--p-surface-700); }
.dark .financial-card-neutral {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
    color: var(--p-surface-400);
}
.dark .financial-card-neutral .financial-card-value { color: var(--p-surface-200); }

/* ─── Supplier Tabs Wrap ────────────────────────────────── */
.supplier-tabs-wrap {
    border-radius: 0.875rem;
    overflow: hidden;
    border: 1px solid var(--p-surface-200);
}
.dark .supplier-tabs-wrap {
    border-color: var(--p-surface-800);
}

.tab-count-badge {
    padding: 0.1rem 0.45rem;
    border-radius: 0.375rem;
    font-size: 0.675rem;
    font-weight: 800;
    background: var(--p-primary-100);
    color: var(--p-primary-700);
    margin-inline-start: 0.35rem;
}
.dark .tab-count-badge {
    background: rgba(16, 185, 129, 0.2);
    color: #34d399;
}

/* ─── Detail Table Cells ────────────────────────────────── */
.inv-number-text {
    font-size: 0.85rem;
    font-weight: 800;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-primary-600);
}
.dark .inv-number-text { color: var(--p-primary-400); }

.total-cell {
    font-size: 0.85rem;
    font-weight: 800;
    color: var(--p-surface-900);
}
.dark .total-cell { color: var(--p-surface-50); }

.paid-cell {
    font-size: 0.85rem;
    font-weight: 700;
    color: #059669;
}
.dark .paid-cell { color: #34d399; }

.remaining-cell {
    font-size: 0.85rem;
    font-weight: 700;
    color: #dc2626;
}
.dark .remaining-cell { color: #f87171; }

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
