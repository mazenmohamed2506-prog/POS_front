<script setup>
import { ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { exportToExcel, readExcelToJson } from "@/utilities/fileProcessor";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { useUnitStore } from "@/modules/catalog/stores/unitStore";
import { useToastStore } from "@/stores/base/toastStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useBusinessContext } from "@/composables/useBusinessContext";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import {
    Package, Plus, Pencil, Trash2, Search, Star,
    PlusCircle, ArrowLeft, Eye, HelpCircle,
    LayoutGrid, CheckCircle2, XCircle, AlertCircle,
    ChevronDown, Hash, Barcode, DollarSign, Tag as TagIcon, Layers, RefreshCw, Printer,
    FileSpreadsheet, Upload, Download, FileCheck, FileX, Check, AlertTriangle,
    Image as ImageIcon, UploadCloud, Camera, X, Pill
} from "lucide-vue-next";
import { getProductImageUrl } from "@/utilities/functions";
import HelpDrawer from "@/components/HelpDrawer.vue";
import BarcodePrintModal from "../components/BarcodePrintModal.vue";

const { t, locale } = useI18n();
const showHelp = ref(false);

// ─── Business Context ────────────────────────────────────────────────────────
const { isPharmacy, productLabels, extraFields, skuKeywords, sampleExcelData } = useBusinessContext();
const pharmacyStore = usePharmacyStore();

const productsHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return isPharmacy.value ? [
        {
            title: isAr ? 'دليل إدارة الأدوية والكتالوج الدوائي' : 'Pharmacy Medications & Drug Catalog',
            icon: Package,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'إضافة وتعديل الأدوية والبيانات الإكلينيكية' : 'Add Medication & Clinical Specs',
                    desc: isAr ? 'تسجيل الاسم التجاري، المادة الفعالة، التركيز، الشكل الدوائي، وتحديد درجة الرقابة (OTC / روشتة / جدول ومخدرات).' : 'Set trade name, active ingredient, strength, dosage form, and regulatory control level (OTC / Rx / Controlled).'
                },
                {
                    title: isAr ? 'إدارة الوحدات المتعددة والعبوات (علبة / شريط / قرص)' : 'Multi-Unit Packaging (Box / Strip / Tablet)',
                    desc: isAr ? 'تحديد أسعار البيع والشراء والباركود لكل وحدة، مع معامل التحويل الدقيق لتجزئة العبوات تلقائياً عند البيع.' : 'Configure custom selling prices, barcodes, and conversion factors for boxes, strips, and tablets.'
                },
                {
                    title: isAr ? 'إدارة الفئات والتصنيفات الدوائية' : 'Categories & Therapeutic Classes',
                    desc: isAr ? 'تنظيم الأدوية في مجموعات علاجية (مضادات حيوية، أدوية الضغط، مسكنات) لتسهيل الوصول والبحث.' : 'Organize items by therapeutic groups (Antibiotics, Cardiovascular, Analgesics) for rapid POS lookup.'
                },
                {
                    title: isAr ? 'طباعة ملصقات الباركود واستيراد الإكسيل' : 'Barcode Label Printing & Excel Data',
                    desc: isAr ? 'توليد وطباعة ملصقات الباركود الحرارية، واستيراد أو تصدير كتالوج الأدوية بالكامل بضغطة زر.' : 'Generate & print thermal barcode labels, and batch import/export catalog items via Excel.'
                }
            ]
        }
    ] : [
        {
            title: isAr ? 'دليل إدارة المنتجات والكتالوج' : 'Products & Catalog Management',
            icon: Package,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'إضافة وتعديل المنتجات والأسعار' : 'Add & Edit Products and Pricing',
                    desc: isAr ? 'تسجيل اسم المنتج، الكود (SKU)، الباركود الدولي، وسعر التكلفة والبيع ومعدل الضريبة.' : 'Register product name, SKU, barcode, cost price, selling price, and tax rate.'
                },
                {
                    title: isAr ? 'إدارة الفئات والتصنيفات' : 'Categories & Taxonomy',
                    desc: isAr ? 'تقسيم المنتجات إلى فئات رئيسية لتبسيط التقارير والجرد وسرعة البيع في نقطة الكاشير.' : 'Organize products into categories for accurate reporting, inventory auditing, and fast POS lookup.'
                },
                {
                    title: isAr ? 'الوحدات ومعاملات التحويل' : 'Multi-Unit Conversions',
                    desc: isAr ? 'إمكانية بيع الصنف بوحدات متعددة (قطعة، دستة، كرتونة) مع ربط المخزون بالوحدة الأساسية.' : 'Sell in multiple units (Piece, Dozen, Carton) automatically calculated against the base unit.'
                },
                {
                    title: isAr ? 'الاستيراد والتصدير وطباعة الباركود' : 'Excel Import/Export & Barcode Printing',
                    desc: isAr ? 'استيراد الآلاف من الأصناف بملف Excel وطباعة ستيكرات الباركود بمختلف المقاسات.' : 'Batch import thousands of items via Excel spreadsheet and print barcode stickers on standard formats.'
                }
            ]
        }
    ];
});

const productsHelpTips = computed(() => {
    const isAr = locale.value === 'ar';
    if (isPharmacy.value) {
        return isAr ? [
            'يمكنك الضغط على زر (إدارة الفئات) أو (إدارة الوحدات) في أعلى الجدول لتعديل أو إضافة فئات ووحدات جديدة.',
            'الأدوية المعرفة كـ (جدول أو روشتة) ستطلب تلقائياً من الكاشير ربط الروشتة أو إدخال بيانات المريض لمنع الصرف العشوائي.',
            'يمكنك استيراد قائمة الأصناف دفعة واحدة من ملف Excel باستخدام النموذج المرفق.'
        ] : [
            'Use the (Categories) and (Units) buttons above the table to quickly manage classifications and packaging.',
            'Prescription and Controlled medications will automatically prompt cashiers for prescription or patient verification in POS.',
            'Batch-import inventory catalog items using the standard Excel template.'
        ];
    }
    return isAr ? [
        'يمكنك الضغط على زر (إدارة الفئات) أو (إدارة الوحدات) في أعلى الجدول لتعديل أو إضافة فئات ووحدات جديدة.',
        'يمكنك تحديد أسعار وباركودات مختلفة لكل وحدة (قطعة، كرتونة، كجم) من قسم وحدات المنتج.',
        'يمكنك استيراد قائمة الأصناف دفعة واحدة من ملف Excel باستخدام النموذج المرفق.'
    ] : [
        'Use the (Categories) and (Units) buttons above the table to quickly manage classifications and packaging.',
        'Configure multiple units, barcodes and prices per item from the Product Units section.',
        'Batch-import inventory catalog items using the standard Excel template.'
    ];
});

// ─── Pharmacy Drug Detail Fields (shown only for pharmacy) ───────────────────
const drugDetailForm = ref({
    activeIngredient: "",
    strength: "",
    dosageForm: "",
    manufacturer: "",
    countryOfOrigin: "",
    controlLevel: isPharmacy.value ? "PrescriptionBound" : "None",
    maxDispenseQuantity: null,
    warnings: ""
});

const resetDrugDetailForm = () => {
    drugDetailForm.value = {
        activeIngredient: "",
        strength: "",
        dosageForm: "",
        manufacturer: "",
        countryOfOrigin: "",
        controlLevel: isPharmacy.value ? "PrescriptionBound" : "None",
        maxDispenseQuantity: null,
        warnings: ""
    };
};

const canEditControlLevel = computed(() => {
    const r = (posStore.role || "").toLowerCase();
    return r === "admin" || r === "manager" || r === "pharmacist" || r === "superadmin" || !!posStore.user?.isSuperAdmin;
});

// Common controlled substance / narcotic keywords for non-blocking clinical warning
const CONTROLLED_KEYWORDS = [
    "tramadol", "zolam", "alprazolam", "diazepam", "pregabalin", "gabapentin", 
    "codeine", "morphine", "fentanyl", "clonazepam", "lorazepam", "midazolam", 
    "ketamine", "pethidine", "methadone", "methylphenidate", "zolpidem", "bromazepam",
    "ترامادول", "زولام", "البرازولام", "ديازيبام", "بريجابالين", "جابابنتين", 
    "كودايين", "مورفين", "فنتانيل", "كلونازيبام", "لورازيبام", "ميدازولام", 
    "كيتامين", "ميثادون", "زولبيديم", "برومازيبام"
];

const hasControlledIngredientWarning = computed(() => {
    if (!isPharmacy.value) return false;
    const ing = (drugDetailForm.value.activeIngredient || "").toLowerCase();
    if (!ing) return false;
    const isKeywordMatch = CONTROLLED_KEYWORDS.some(k => ing.includes(k.toLowerCase()));
    return isKeywordMatch && drugDetailForm.value.controlLevel !== 'PrescriptionBound';
});

// Category combobox state
const isAddingNewCategory = ref(false);
const newCategoryName = ref("");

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
    const sampleData = sampleExcelData.value || [
        {
            "اسم المنتج": "بيبسي 330 مل",
            "الفئة": "مشروبات",
            "سعر البيع": 15.00,
            "سعر الشراء": 11.50,
            "الباركود": "622100123456",
            "كود المنتج SKU": "BEV-001",
            "اسم الوحدة": "علبة",
            "معامل التحويل": 1
        }
    ];

    const fileName = isPharmacy.value ? "قالب_استيراد_أدوية_الصيدلية.xlsx" : "قالب_استيراد_المنتجات.xlsx";
    const sheetName = isPharmacy.value ? "قالب الأدوية" : "قالب المنتجات";
    exportToExcel(sampleData, fileName, sheetName);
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
                const name = String(row["اسم الدواء"] || row["اسم المنتج"] || row["المنتج"] || row["الاسم"] || row["Name"] || row["name"] || row["Product"] || "").trim();
                const categoryName = String(row["التصنيف الدوائي"] || row["الفئة"] || row["التصنيف"] || row["القسم"] || row["Category"] || row["category"] || "عام").trim();
                const sellingPrice = parseFloat(row["سعر البيع"] || row["السعر"] || row["SellingPrice"] || row["Price"] || row["selling_price"] || 0) || 0;
                const barcode = String(row["الباركود"] || row["كود الصنف"] || row["Barcode"] || row["barcode"] || "").trim();
                const sku = String(row["كود SKU"] || row["كود المنتج SKU"] || row["كود المنتج"] || row["رمز المنتج"] || row["SKU"] || row["sku"] || "").trim();
                const unitName = String(row["اسم الوحدة"] || row["الوحدة"] || row["Unit"] || row["unit"] || "علبة").trim();
                const factor = parseFloat(row["معامل التحويل"] || row["Factor"] || 1) || 1;

                // Pharmacy specific columns
                const rawControl = String(
                    row["مستوى الرقابة (None / GeneralCeiling / PrescriptionBound)"] || 
                    row["مستوى الرقابة"] || 
                    row["ControlLevel"] || 
                    row["controlLevel"] || 
                    ""
                ).trim();

                let normalizedControl = null;
                if (rawControl) {
                    const rc = rawControl.toLowerCase();
                    if (rc === "none" || rc.includes("عادي") || rc.includes("بدون قيود")) normalizedControl = "None";
                    else if (rc === "generalceiling" || rc.includes("سقف أمان") || rc.includes("سقف عام")) normalizedControl = "GeneralCeiling";
                    else if (rc === "prescriptionbound" || rc.includes("روشتة") || rc.includes("جدول") || rc.includes("مخدر")) normalizedControl = "PrescriptionBound";
                }

                const maxDispenseQty = parseFloat(
                    row["سقف أمان الكمية"] || 
                    row["سقف أمان الكمية (اختياري للـ GeneralCeiling)"] || 
                    row["الحد الأقصى للكمية"] || 
                    row["MaxDispenseQuantity"] || 
                    0
                ) || null;

                const activeIngredient = String(row["المادة الفعالة"] || row["ActiveIngredient"] || "").trim();
                const strength = String(row["التركيز"] || row["Strength"] || "").trim();
                const dosageForm = String(row["الشكل الدوائي"] || row["الشكل الصيدلاني"] || row["DosageForm"] || "").trim();
                const manufacturer = String(row["الشركة المصنعة"] || row["المصنع"] || row["Manufacturer"] || "").trim();

                let isValid = name.length > 0;
                let errorMessage = isValid ? null : "اسم المنتج مطلوب";

                if (isValid && isPharmacy.value) {
                    if (!rawControl) {
                        isValid = false;
                        errorMessage = "مستوى الرقابة (ControlLevel) إجباري للأصناف الصيدلانية (None / GeneralCeiling / PrescriptionBound)";
                    } else if (!normalizedControl) {
                        isValid = false;
                        errorMessage = `قيمة مستوى الرقابة '${rawControl}' غير صالحة. اختر: (None أو GeneralCeiling أو PrescriptionBound)`;
                    } else if (normalizedControl === "GeneralCeiling" && (!maxDispenseQty || maxDispenseQty <= 0)) {
                        isValid = false;
                        errorMessage = "يجب تحديد سقف أمان الكمية برقم أكبر من الصفر عند اختيار GeneralCeiling";
                    }
                }

                return {
                    rowIndex: idx + 2,
                    name,
                    categoryName: categoryName || "عام",
                    sellingPrice,
                    barcode: barcode || null,
                    sku: sku || null,
                    unitName: unitName || "قطعة",
                    conversionFactor: factor,
                    controlLevel: normalizedControl,
                    maxDispenseQuantity: maxDispenseQty,
                    activeIngredient,
                    strength,
                    dosageForm,
                    manufacturer,
                    isActive: true,
                    isValid,
                    errorMessage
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
        toastStore.addWarningToast("لا توجد أصناف صالحة للاستيراد");
        return;
    }

    isImporting.value = true;
    try {
        const payload = validItems.map(item => ({
            name: item.name,
            sku: item.sku,
            categoryName: item.categoryName,
            sellingPrice: item.sellingPrice,
            barcode: item.barcode,
            unitName: item.unitName,
            conversionFactor: item.conversionFactor,
            isActive: item.isActive,
            controlLevel: item.controlLevel,
            maxDispenseQuantity: item.maxDispenseQuantity,
            activeIngredient: item.activeIngredient,
            strength: item.strength,
            dosageForm: item.dosageForm,
            manufacturer: item.manufacturer
        }));

        await productStore.importProducts(payload);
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

const exportProductsToExcel = () => {
    const list = filteredProducts.value || productStore.products || [];
    if (list.length === 0) {
        toastStore.addWarningToast("لا توجد منتجات لتصديرها");
        return;
    }

    const exportData = [];
    for (const p of list) {
        const catName = p.category?.name || p.categoryName || "عام";
        if (p.units && p.units.length > 0) {
            for (const u of p.units) {
                exportData.push({
                    "اسم المنتج": p.name,
                    "الفئة": catName,
                    "كود المنتج SKU": p.sku || "",
                    "اسم الوحدة": u.unitName || u.name || "قطعة",
                    "معامل التحويل": u.conversionFactor || u.factor || 1,
                    "سعر البيع": u.sellingPrice ?? u.price ?? p.price ?? 0,
                    "الباركود": u.barcode || p.barcode || "",
                    "الحالة": p.isActive ? "نشط" : "معطل"
                });
            }
        } else {
            exportData.push({
                "اسم المنتج": p.name,
                "الفئة": catName,
                "كود المنتج SKU": p.sku || "",
                "اسم الوحدة": p.unit || "قطعة",
                "معامل التحويل": 1,
                "سعر البيع": p.price ?? 0,
                "الباركود": p.barcode || "",
                "الحالة": p.isActive ? "نشط" : "معطل"
            });
        }
    }

    exportToExcel(exportData, `المنتجات_${new Date().toISOString().slice(0, 10)}.xlsx`, "قائمة المنتجات");
    toastStore.addSuccessToast(locale.value === 'ar' ? "تم تصدير ملف إكسيل بالمنتجات بنجاح" : "Products exported to Excel successfully");
};

const productStore = useProductStore();
const unitStore = useUnitStore();
const toastStore = useToastStore();
const posStore = usePosStore();

const canWriteProducts = computed(() => {
    const hasWritePermission = posStore.pages?.includes("/products/write");
    const roleLower = (posStore.role || "").toString().toLowerCase();
    const isAdminOrManager = ["admin", "manager", "المدير"].includes(roleLower);
    return isAdminOrManager || hasWritePermission;
});

const showManageCategoriesDialog = ref(false);
const editingCategory = ref(null);
const categoryForm = ref({ name: "" });

const openManageCategories = () => {
    editingCategory.value = null;
    categoryForm.value = { name: "" };
    showManageCategoriesDialog.value = true;
};

const editCategory = (c) => {
    editingCategory.value = c;
    categoryForm.value = { name: c.name };
};

const saveCategory = async () => {
    if (!categoryForm.value.name) return;
    try {
        if (editingCategory.value) {
            await productStore.updateCategory(editingCategory.value.id, categoryForm.value);
        } else {
            await productStore.createCategory(categoryForm.value);
        }
        categoryForm.value = { name: "" };
        editingCategory.value = null;
    } catch (e) {}
};

const removeCategory = (c) => {
    useConfirmStore().confirmDelete({
        itemType: "الفئة",
        itemName: c.name,
        onConfirm: async () => {
            try {
                await productStore.deleteCategory(c.id);
            } catch (e) {}
        }
    });
};

const showManageUnitsDialog = ref(false);
const editingUnit = ref(null);
const unitForm = ref({ name: "" });

const openManageUnits = () => {
    editingUnit.value = null;
    unitForm.value = { name: "" };
    showManageUnitsDialog.value = true;
};

const editUnit = (u) => {
    editingUnit.value = u;
    unitForm.value = { name: u.name };
};

const saveUnit = async () => {
    if (!unitForm.value.name) return;
    try {
        if (editingUnit.value) {
            await unitStore.updateUnit(editingUnit.value.id, unitForm.value);
        } else {
            await unitStore.createUnit(unitForm.value);
        }
        unitForm.value = { name: "" };
        editingUnit.value = null;
    } catch (e) {}
};

const removeUnit = (u) => {
    useConfirmStore().confirmDelete({
        itemType: "الوحدة",
        itemName: u.name,
        onConfirm: async () => {
            try {
                await unitStore.deleteUnit(u.id);
            } catch (e) {}
        }
    });
};

const showProductDialog = ref(false);
const editingProduct = ref(null);
const showConversionsDialog = ref(false);
const unitConversions = ref(null);

const showDetailsDialog = ref(false);
const selectedProductDetails = ref(null);

const openProductDetails = (product) => {
    selectedProductDetails.value = product;
    showDetailsDialog.value = true;
};

// ─── Image Upload State ──────────────────────────────────────────────────────
const imageFileInputRef = ref(null);
const selectedImageFile = ref(null);
const imagePreviewUrl = ref(null);
const isDraggingOver = ref(false);

const triggerImagePicker = () => {
    if (imageFileInputRef.value) {
        imageFileInputRef.value.click();
    }
};

const handleImageSelected = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    processImageFile(file);
};

const handleImageDrop = (event) => {
    isDraggingOver.value = false;
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    processImageFile(file);
};

const processImageFile = (file) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/jpg"];
    if (!allowedTypes.includes(file.type)) {
        toastStore.addErrorToast("نوع الملف غير مدعوم. يرجى اختيار صورة بصيغة JPG أو PNG أو WebP.");
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        toastStore.addErrorToast("حجم الصورة كبير جداً. الحد الأقصى المسموح به هو 5 ميجابايت.");
        return;
    }
    selectedImageFile.value = file;
    imagePreviewUrl.value = URL.createObjectURL(file);
};

const removeSelectedImage = () => {
    selectedImageFile.value = null;
    imagePreviewUrl.value = null;
    productForm.value.imageUrl = null;
    if (imageFileInputRef.value) {
        imageFileInputRef.value.value = "";
    }
};

const productForm = ref({
    name: "",
    sku: "",
    barcode: "",
    category: "",
    imageUrl: null,
    price: 0,
    sellingPrice: 0,
    itemDiscount: 0,
    isActive: true,
    units: [],
});

const filters = ref({ global: { value: "", matchMode: "contains" } });

// ─── Status Filtering ────────────────────────────────────────────────────────
const statusFilter = ref("ALL"); // "ALL" | "ACTIVE" | "INACTIVE" | "INCOMPLETE"
const statusOptions = computed(() => [
    { label: locale.value === "ar" ? "جميع الحالات" : "All Statuses", value: "ALL" },
    { label: locale.value === "ar" ? "نشط فقط" : "Active Only", value: "ACTIVE" },
    { label: locale.value === "ar" ? "غير نشط فقط" : "Inactive Only", value: "INACTIVE" },
    { label: locale.value === "ar" ? "بيانات ناقصة" : "Incomplete Info", value: "INCOMPLETE" },
]);

const filteredProducts = computed(() => {
    if (statusFilter.value === "ACTIVE") {
        return productStore.products.filter(p => p.isActive === true);
    }
    if (statusFilter.value === "INACTIVE") {
        return productStore.products.filter(p => p.isActive === false);
    }
    if (statusFilter.value === "INCOMPLETE") {
        return productStore.products.filter(p => {
            const baseUnit = (p.units || []).find(u => u.factor === 1) || (p.units || [])[0];
            const missingBarcode = !baseUnit?.barcode;
            const missingPrice = (baseUnit?.sellingPrice ?? baseUnit?.price ?? p.sellingPrice ?? 0) === 0;
            return missingBarcode || missingPrice;
        });
    }
    return productStore.products;
});

const toggleProductStatus = async (product) => {
    try {
        await productStore.updateProduct({
            ...product,
            isActive: !product.isActive
        });
    } catch {
        // Handled by store toasts
    }
};

onMounted(() => {
    productStore.fetchProducts();
    unitStore.fetchUnits();
});

// ─── Catalog Summary Metrics ────────────────────────────────────────────────

/** Total number of products in the catalog */
const totalProducts = computed(() => productStore.products.length);

/** Products where isActive === true */
const activeProducts = computed(() =>
    productStore.products.filter(p => p.isActive).length
);

/** Products where isActive === false */
const inactiveProducts = computed(() =>
    productStore.products.filter(p => !p.isActive).length
);

/**
 * Incomplete products: missing a barcode on the base unit (factor === 1)
 * OR have a selling price of 0.
 */
const incompleteProducts = computed(() =>
    productStore.products.filter(p => {
        const baseUnit = (p.units || []).find(u => u.factor === 1) || (p.units || [])[0];
        const missingBarcode = !baseUnit?.barcode;
        const missingPrice  = (baseUnit?.sellingPrice ?? baseUnit?.price ?? p.sellingPrice ?? 0) === 0;
        return missingBarcode || missingPrice;
    }).length
);

// ─── Barcode Printing Handlers ───────────────────────────────────────────────
const showBarcodeModal = ref(false);
const barcodeTargetProduct = ref(null);
const barcodeTargetUnit = ref(null);

const openBarcodeModal = (product) => {
    barcodeTargetProduct.value = product;
    const baseUnit = (product.units || []).find(u => u.factor === 1) || (product.units || [])[0] || {
        id: product.id,
        unitName: "الوحدة الأساسية",
        barcode: product.barcode || product.sku,
        sellingPrice: product.sellingPrice
    };
    barcodeTargetUnit.value = baseUnit;
    showBarcodeModal.value = true;
};

const handleBarcodeGenerated = ({ unitId, barcode }) => {
    if (barcodeTargetUnit.value) {
        barcodeTargetUnit.value.barcode = barcode;
    }
    if (barcodeTargetProduct.value) {
        barcodeTargetProduct.value.barcode = barcode;
    }
    productStore.fetchProducts();
};

// ─── Product Dialog Handlers ─────────────────────────────────────────────────

const isSkuManuallyEdited = ref(false);

// Dynamic SKU keywords based on business type
const commonProductKeywords = computed(() => skuKeywords.value);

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
    if (!name || !name.trim()) return "SKU";
    
    const rawWords = name.trim().split(/\s+/).filter(Boolean);
    const kw = commonProductKeywords.value || {};
    
    // Check if any word matches common product keywords (exact or without "الـ")
    for (const word of rawWords) {
        const cleanWord = word.replace(/[^\u0600-\u06FFa-zA-Z]/g, '');
        const strippedWord = cleanWord.startsWith('ال') && cleanWord.length > 3 ? cleanWord.slice(2) : cleanWord;
        if (kw[cleanWord]) {
            return kw[cleanWord];
        }
        if (kw[strippedWord]) {
            return kw[strippedWord];
        }
    }
    
    // Fallback: transliterate Arabic phonetically to English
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
    return "SKU";
};

const generateProductSku = (name = "") => {
    const prefix = getProductNamePrefix(name || productForm.value?.name);
    const existingSkus = new Set(
        productStore.products
            .map(p => p.sku)
            .filter(Boolean)
            .map(s => s.toUpperCase())
    );
    let nextNum = productStore.products.length + 1;
    let candidate = `${prefix}-${String(nextNum).padStart(4, '0')}`;
    while (existingSkus.has(candidate.toUpperCase())) {
        nextNum++;
        candidate = `${prefix}-${String(nextNum).padStart(4, '0')}`;
    }
    return candidate;
};

const onProductNameInput = () => {
    if (!isSkuManuallyEdited.value) {
        productForm.value.sku = generateProductSku(productForm.value.name);
    }
};

const regenerateProductSku = () => {
    isSkuManuallyEdited.value = false;
    productForm.value.sku = generateProductSku(productForm.value.name);
};

const openNewProduct = () => {
    isSkuManuallyEdited.value = false;
    editingProduct.value = null;
    selectedImageFile.value = null;
    imagePreviewUrl.value = null;
    resetDrugDetailForm();
    productForm.value = {
        name: "",
        sku: generateProductSku(""),
        barcode: "",
        category: "",
        imageUrl: null,
        price: 0,
        sellingPrice: 0,
        itemDiscount: 0,
        isActive: true,
        units: [
            { id: 0, name: "قطعة", factor: 1, barcode: "", price: 0, itemDiscount: 0 }
        ]
    };
    isAddingNewCategory.value = false;
    newCategoryName.value = "";
    showProductDialog.value = true;
};

const openEditProduct = async (product) => {
    isSkuManuallyEdited.value = true;
    editingProduct.value = product;
    selectedImageFile.value = null;
    imagePreviewUrl.value = product.imageUrl ? getProductImageUrl(product.imageUrl) : null;
    resetDrugDetailForm();

    let units = [...(product.units || [])];
    if (units.length === 0) {
        units = [{ id: 0, name: "قطعة", factor: 1, barcode: product.barcode || "", price: product.sellingPrice, itemDiscount: product.itemDiscount }];
    } else {
        // Ensure base unit (factor === 1) is at index 0
        units.sort((a, b) => (a.factor === 1 ? -1 : b.factor === 1 ? 1 : 0));
    }

    units = units.map(u => ({
        id: u.id ?? 0,
        name: u.name || "",
        factor: u.factor || 1,
        barcode: u.barcode || "",
        price: u.sellingPrice ?? u.price ?? 0,
        itemDiscount: u.itemDiscount ?? 0,
        isBaseUnit: u.isBaseUnit ?? (u.factor === 1)
    }));

    productForm.value = {
        ...product,
        imageUrl: product.imageUrl || null,
        isActive: product.isActive ?? true,
        units
    };
    isAddingNewCategory.value = false;
    newCategoryName.value = "";
    showProductDialog.value = true;

    // Load Drug Details if tenant is pharmacy
    if (isPharmacy.value) {
        try {
            const drugData = await pharmacyStore.fetchDrugDetail(product.id);
            if (drugData) {
                let resolvedControlLevel = drugData.controlLevel;
                if (!resolvedControlLevel || (resolvedControlLevel === "None" && (drugData.isControlledSubstance || drugData.drugClassification === 'PrescriptionOnly'))) {
                    resolvedControlLevel = drugData.isControlledSubstance 
                        ? (drugData.maxDispenseQuantity > 0 ? "GeneralCeiling" : "PrescriptionBound") 
                        : (drugData.drugClassification === "PrescriptionOnly" ? "PrescriptionBound" : "None");
                }
                if (!resolvedControlLevel) resolvedControlLevel = "PrescriptionBound"; // Fail-Safe default

                drugDetailForm.value = {
                    activeIngredient: drugData.activeIngredient || "",
                    strength: drugData.strength || "",
                    dosageForm: drugData.dosageForm || "",
                    manufacturer: drugData.manufacturer || "",
                    countryOfOrigin: drugData.countryOfOrigin || "",
                    controlLevel: resolvedControlLevel,
                    maxDispenseQuantity: resolvedControlLevel === "GeneralCeiling" ? (drugData.maxDispenseQuantity || null) : null,
                    warnings: drugData.warnings || ""
                };
            }
        } catch (e) {
            console.error("Error loading drug detail", e);
        }
    }
};

const getBaseUnit = () => {
    return productForm.value.units.find(u => u.factor === 1) || productForm.value.units[0];
};

const recalculateSubUnitPricesFromBase = () => {
    const baseUnit = getBaseUnit();
    if (!baseUnit) return;
    const basePrice = Number(baseUnit.price) || 0;

    productForm.value.units.forEach(u => {
        if (u !== baseUnit) {
            const uFactor = Number(u.factor) || 1;
            if (basePrice > 0) {
                u.price = Number((basePrice * uFactor).toFixed(2));
            }
        }
    });
};

const onUnitFactorChange = (idx) => {
    const unit = productForm.value.units[idx];
    if (!unit) return;
    const factor = Number(unit.factor) || 1;
    if (factor === 1) {
        // Base unit changed
        recalculateSubUnitPricesFromBase();
    } else {
        // Sub unit factor changed
        const baseUnit = getBaseUnit();
        if (baseUnit) {
            const basePrice = Number(baseUnit.price) || 0;
            if (basePrice > 0) {
                unit.price = Number((basePrice * factor).toFixed(2));
            }
        }
    }
};

const onBaseUnitPriceChange = () => {
    recalculateSubUnitPricesFromBase();
};

const addUnitLine = () => {
    const baseUnit = getBaseUnit();
    const defaultFactor = 12;
    const defaultPrice = baseUnit ? Number((Number(baseUnit.price || 0) * defaultFactor).toFixed(2)) : 0;
    productForm.value.units.push({
        id: 0,
        name: "",
        factor: defaultFactor,
        barcode: "",
        price: defaultPrice,
        itemDiscount: 0,
        isBaseUnit: false
    });
};

const removeUnitLine = (idx) => {
    if (productForm.value.units.length <= 1) {
        toastStore.addErrorToast("يجب أن يحتوي المنتج على وحدة واحدة على الأقل");
        return;
    }
    productForm.value.units.splice(idx, 1);
};

const validateUnits = () => {
    if (!productForm.value.units || productForm.value.units.length === 0) {
        toastStore.addErrorToast("يجب إضافة وحدة واحدة على الأقل للمنتج");
        return false;
    }
    const baseUnitsCount = productForm.value.units.filter(u => u.factor === 1).length;
    if (baseUnitsCount !== 1) {
        toastStore.addErrorToast("يجب أن تكون هناك وحدة أساسية واحدة فقط (بمعامل تحويل = 1)");
        return false;
    }
    return true;
};

const saveProduct = async () => {
    if (!validateUnits()) return;

    // Validate Pharmacy ControlLevel & MaxDispenseQuantity
    const isPharmacyTenant = isPharmacy.value;
    if (isPharmacyTenant && drugDetailForm.value.controlLevel === 'GeneralCeiling') {
        const ceilingVal = Number(drugDetailForm.value.maxDispenseQuantity);
        if (!ceilingVal || ceilingVal <= 0) {
            toastStore.addErrorToast("يجب تحديد الحد الأقصى المسموح به في العملية الواحدة (سقف الأمان) برقم أكبر من الصفر عند اختيار 'سقف أمان عام'.");
            return;
        }
    }

    // Sync base unit back to the root product object.
    if (productForm.value.units.length > 0) {
        const baseUnit = productForm.value.units[0];
        productForm.value.price = baseUnit.price;
        productForm.value.sellingPrice = baseUnit.price;
        productForm.value.itemDiscount = baseUnit.itemDiscount;
        if (baseUnit.barcode) {
            productForm.value.barcode = baseUnit.barcode;
        }
    }

    try {
        // Handle image upload if a new file was chosen
        if (selectedImageFile.value) {
            const uploadedUrl = await productStore.uploadProductImage(selectedImageFile.value);
            productForm.value.imageUrl = uploadedUrl;
        } else if (!imagePreviewUrl.value) {
            productForm.value.imageUrl = null;
        }

        let savedProduct = null;
        if (editingProduct.value) {
            savedProduct = await productStore.updateProduct({ ...productForm.value, id: editingProduct.value.id });
        } else {
            savedProduct = await productStore.createProduct({ ...productForm.value });
        }

        // Save Drug Details if tenant is pharmacy
        const targetId = editingProduct.value ? editingProduct.value.id : (savedProduct?.id || productStore.products.find(p => p.sku === productForm.value.sku)?.id);
        const hasDrugInfo = drugDetailForm.value.activeIngredient || drugDetailForm.value.dosageForm || drugDetailForm.value.strength || drugDetailForm.value.controlLevel;
        if (targetId && isPharmacyTenant && hasDrugInfo) {
            try {
                await pharmacyStore.upsertDrugDetail({
                    productId: targetId,
                    activeIngredient: drugDetailForm.value.activeIngredient || "",
                    strength: drugDetailForm.value.strength || "",
                    dosageForm: drugDetailForm.value.dosageForm || "",
                    manufacturer: drugDetailForm.value.manufacturer || "",
                    countryOfOrigin: drugDetailForm.value.countryOfOrigin || "",
                    controlLevel: drugDetailForm.value.controlLevel || "PrescriptionBound",
                    maxDispenseQuantity: drugDetailForm.value.controlLevel === 'GeneralCeiling' ? Number(drugDetailForm.value.maxDispenseQuantity) : null,
                    warnings: drugDetailForm.value.warnings || ""
                });
            } catch (err) {
                console.error("Error saving drug detail:", err);
            }
        }

        showProductDialog.value = false;
    } catch {
        // Handled by store toasts
    }
};

const deleteProduct = (product) => {
    useConfirmStore().confirmDelete({
        itemType: "المنتج",
        itemName: product.name,
        onConfirm: async () => {
            try {
                await productStore.deleteProduct(product.id);
            } catch {
                // Handled by store toasts
            }
        }
    });
};

const viewConversions = async (product) => {
    unitConversions.value = null;
    showConversionsDialog.value = true;
    try {
        unitConversions.value = await productStore.fetchUnitConversions(product.id);
    } catch (err) {
        showConversionsDialog.value = false;
    }
};
</script>

<template>
    <div class="products-page">
        <!-- Header -->
        <div class="products-header">
            <div class="header-start">
                <div class="header-icon-wrap">
                    <Package :size="26" />
                </div>
                <div class="header-text">
                    <h1 class="products-title">{{ productLabels.title }}</h1>
                    <p class="products-subtitle">{{ productLabels.subtitle }}</p>
                </div>
            </div>
            <div class="header-actions">
                <button class="help-icon-btn" @click="showHelp = true" :title="$t('common.info')">
                    <HelpCircle :size="18" />
                </button>
                <Button v-if="isPharmacy" :label="locale === 'ar' ? 'دليل الأدوية والأسعار' : 'Drug Directory'" outlined severity="help" @click="$router.push('/pharmacy/directory')" class="drug-dir-btn">
                    <template #icon><Pill :size="17" class="me-1 text-emerald-600" /></template>
                </Button>
                <Button :label="$t('common.exportExcel')" outlined severity="info" @click="exportProductsToExcel" class="export-excel-btn">
                    <template #icon><Download :size="17" class="me-1" /></template>
                </Button>
                <Button v-if="canWriteProducts" :label="$t('common.importExcel')" outlined severity="success" @click="showImportDialog = true" class="import-excel-btn">
                    <template #icon><FileSpreadsheet :size="17" class="me-1" /></template>
                </Button>
                <Button v-if="canWriteProducts" :label="productLabels.addProduct" @click="openNewProduct" class="add-product-btn">
                    <template #icon><Plus :size="18" /><Pill v-if="isPharmacy" :size="14" class="ms-1" /></template>
                </Button>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? (isPharmacy ? 'إدارة الأدوية والتصنيفات الدوائية' : 'إدارة المنتجات والتصنيفات') : (isPharmacy ? 'Medications & Clinical Catalog' : 'Products & Catalog Management')"
            :page-subtitle="locale === 'ar' ? (isPharmacy ? 'إضافة وتعديل الأدوية، التركيزات، الوحدات المتعددة، والباركود' : 'إضافة وتعديل أصناف المنتجات، التسعير، والباركود') : (isPharmacy ? 'Manage drugs, dosages, multi-units, pricing & barcodes' : 'Add, edit, manage pricing, categories, units and barcodes')"
            :page-icon="Package"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="productsHelpSections"
            :tips="productsHelpTips"
        />

        <!-- Catalog Overview Stats Cards -->
        <div class="products-stats-grid">
            <div class="stat-card clickable" :class="{ 'stat-card-active': statusFilter === 'ALL' }" @click="statusFilter = 'ALL'">
                <div class="stat-icon-circle Purple">
                    <Package :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ totalProducts }}</span>
                    <span class="stat-label">{{ productLabels.totalLabel }}</span>
                </div>
                <div class="stat-accent Purple"></div>
            </div>
            <div class="stat-card clickable" :class="{ 'stat-card-active': statusFilter === 'ACTIVE' }" @click="statusFilter = 'ACTIVE'">
                <div class="stat-icon-circle green">
                    <CheckCircle2 :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ activeProducts }}</span>
                    <span class="stat-label">{{ productLabels.activeLabel }}</span>
                </div>
                <div class="stat-accent green"></div>
            </div>
            <div class="stat-card clickable" :class="{ 'stat-card-active': statusFilter === 'INACTIVE' }" @click="statusFilter = 'INACTIVE'">
                <div class="stat-icon-circle red">
                    <XCircle :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ inactiveProducts }}</span>
                    <span class="stat-label">{{ productLabels.inactiveLabel }}</span>
                </div>
                <div class="stat-accent red"></div>
            </div>
            <div class="stat-card clickable" :class="{ 'stat-card-active': statusFilter === 'INCOMPLETE' }" @click="statusFilter = 'INCOMPLETE'">
                <div class="stat-icon-circle orange">
                    <AlertCircle :size="20" />
                </div>
                <div class="stat-body">
                    <span class="stat-value">{{ incompleteProducts }}</span>
                    <span class="stat-label">{{ productLabels.incompleteLabel }}</span>
                </div>
                <span class="stat-hint">{{ $t('products.missingBarcodeOrPrice') }}</span>
                <div class="stat-accent orange"></div>
            </div>
        </div>

        <!-- Error Banner -->
        <Transition name="fade-slide">
            <div v-if="productStore.error" class="error-banner">
                <div class="error-banner-content">
                    <AlertCircle :size="18" />
                    <span>{{ productStore.error }}</span>
                </div>
                <Button label="إعادة المحاولة" size="small" severity="danger" text @click="productStore.fetchProducts()">
                    <template #icon><RefreshCw :size="14" /></template>
                </Button>
            </div>
        </Transition>

        <!-- Table Container Card -->
        <div class="products-card">
            <!-- Filter TopBar -->
            <div class="products-filter-bar">
                <div class="search-input-wrap flex-1">
                    <Search :size="16" class="search-icon" />
                    <InputText
                        v-model="filters.global.value"
                        :placeholder="$t('products.searchPlaceholder')"
                        class="pr-10 pl-4 w-full search-input"
                        autocomplete="off"
                        size="small"
                    />
                </div>
                <div v-if="canWriteProducts" class="filter-actions">
                    <Button :label="$t('products.categories')" size="small" outlined severity="secondary" @click="openManageCategories">
                        <template #icon><LayoutGrid :size="14" /></template>
                    </Button>
                    <Button :label="$t('products.units')" size="small" outlined severity="secondary" @click="openManageUnits">
                        <template #icon><Layers :size="14" /></template>
                    </Button>
                </div>
            </div>

            <!-- Products Table -->
            <DataTable
                :value="filteredProducts"
                :loading="productStore.loading"
                paginator
                :rows="10"
                :rowsPerPageOptions="[5, 10, 20, 50]"
                v-model:filters="filters"
                :globalFilterFields="['name', 'sku', 'barcode', 'category']"
                :emptyMessage="$t('common.noResults')"
                stripedRows
                removableSort
                class="products-table"
            >
                <Column field="name" :header="$t('products.productName')" sortable style="width: 32%">
                    <template #body="{ data }">
                        <div class="product-name-cell">
                            <div class="product-avatar overflow-hidden" :class="{ 'is-inactive': !data.isActive }">
                                <img v-if="data.imageUrl" :src="getProductImageUrl(data.imageUrl)" :alt="data.name" class="w-full h-full object-cover rounded-lg" @error="(e) => { e.target.style.display = 'none'; }" />
                                <Package v-else :size="16" />
                            </div>
                            <div class="product-name-info">
                                <span class="product-name-text">{{ data.name }}</span>
                                <span class="product-sku-text">
                                    <Hash :size="11" />
                                    {{ data.sku || '—' }}
                                </span>
                            </div>
                        </div>
                    </template>
                </Column>

                <Column field="category" :header="$t('products.category')" sortable style="width: 16%">
                    <template #body="{ data }">
                        <span class="category-chip" v-if="data.category">
                            <TagIcon :size="12" />
                            {{ data.category }}
                        </span>
                        <span v-else class="text-surface-300 dark:text-surface-600 text-sm">—</span>
                    </template>
                </Column>

                <Column field="sellingPrice" :header="$t('products.sellingPrice')" sortable style="width: 22%">
                    <template #body="{ data }">
                        <div class="flex flex-col">
                            <span class="price-cell sell font-bold text-xs">{{ data.sellingPrice?.toFixed(2) || '0.00' }} <small>{{ $t('common.currency') }}</small></span>
                        </div>
                    </template>
                </Column>

                <Column field="isActive" :header="$t('common.status')" sortable style="width: 14%">
                    <template #body="{ data }">
                        <button
                            type="button"
                            class="status-toggle-btn"
                            :class="data.isActive ? 'is-active' : 'is-inactive'"
                            @click="toggleProductStatus(data)"
                            :title="data.isActive ? $t('common.active') : $t('common.inactive')"
                        >
                            <CheckCircle2 v-if="data.isActive" :size="13" />
                            <XCircle v-else :size="13" />
                            <span>{{ data.isActive ? $t('common.active') : $t('common.inactive') }}</span>
                        </button>
                    </template>
                </Column>

                <Column :header="$t('common.actions')" style="width: 16%; text-align: center">
                    <template #body="{ data }">
                        <div class="actions-cell justify-center">
                            <button class="act-btn act-print text-primary-600 dark:text-primary-400 hover:bg-primary-50 dark:hover:bg-primary-950/40" @click="openBarcodeModal(data)" title="طباعة ملصق باركود">
                                <Barcode :size="14" />
                            </button>
                            <button class="act-btn act-view" @click="openProductDetails(data)" title="عرض التفاصيل">
                                <Eye :size="14" />
                            </button>
                            <button v-if="canWriteProducts" class="act-btn act-edit" @click="openEditProduct(data)" title="تعديل">
                                <Pencil :size="14" />
                            </button>
                            <button v-if="canWriteProducts" class="act-btn act-delete" @click="deleteProduct(data)" title="حذف">
                                <Trash2 :size="14" />
                            </button>
                        </div>
                    </template>
                </Column>
            </DataTable>
        </div>

        <!-- Product Dialog -->
        <Dialog
            v-model:visible="showProductDialog"
            :header="editingProduct ? productLabels.editProduct : productLabels.addProduct"
            :style="{ width: '560px' }"
            modal
            dismissableMask
        >
            <div class="dialog-body">

                <!-- Product Image Upload Dropzone -->
                <div class="form-field image-upload-field">
                    <label class="font-bold text-sm mb-1.5 block flex items-center justify-between">
                        <span class="flex items-center gap-1.5">
                            <ImageIcon :size="15" class="text-primary-500" />
                            <span>{{ locale === 'ar' ? `صورة ${productLabels.productLabel}` : `${productLabels.productLabel} Image` }}</span>
                        </span>
                        <span class="text-xs text-surface-400 font-normal">{{ locale === 'ar' ? 'اختياري (JPG, PNG, WebP)' : 'Optional (JPG, PNG, WebP)' }}</span>
                    </label>

                    <input
                        type="file"
                        ref="imageFileInputRef"
                        accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                        class="hidden"
                        @change="handleImageSelected"
                    />

                    <!-- Preview Container if image selected or exists -->
                    <div v-if="imagePreviewUrl" class="image-preview-container">
                        <div class="image-preview-box">
                            <img :src="imagePreviewUrl" :alt="locale === 'ar' ? 'معاينة صورة المنتج' : 'Product image preview'" class="product-preview-img" />
                            <div class="image-preview-actions">
                                <button
                                    type="button"
                                    class="img-action-btn img-change-btn cursor-pointer"
                                    @click="triggerImagePicker"
                                    :title="locale === 'ar' ? 'تغيير الصورة' : 'Change Image'"
                                >
                                    <Camera :size="14" />
                                    <span>{{ locale === 'ar' ? 'تغيير' : 'Change' }}</span>
                                </button>
                                <button
                                    type="button"
                                    class="img-action-btn img-remove-btn cursor-pointer"
                                    @click="removeSelectedImage"
                                    :title="locale === 'ar' ? 'حذف الصورة' : 'Remove Image'"
                                >
                                    <Trash2 :size="14" />
                                    <span>{{ locale === 'ar' ? 'حذف' : 'Remove' }}</span>
                                </button>
                            </div>
                        </div>
                    </div>

                    <!-- Dropzone placeholder if no image -->
                    <div
                        v-else
                        class="image-dropzone cursor-pointer"
                        :class="{ 'is-dragging': isDraggingOver }"
                        @click="triggerImagePicker"
                        @dragover.prevent="isDraggingOver = true"
                        @dragleave.prevent="isDraggingOver = false"
                        @drop.prevent="handleImageDrop"
                    >
                        <div class="dropzone-icon-wrap">
                            <UploadCloud :size="22" />
                        </div>
                        <div class="dropzone-text">
                            <span class="dropzone-title">{{ locale === 'ar' ? 'انقر لاختيار صورة من جهازك أو اسحبها هنا' : 'Click to select an image or drag & drop here' }}</span>
                            <span class="dropzone-subtitle">{{ locale === 'ar' ? 'الحد الأقصى لحجم الملف 5 ميجابايت' : 'Maximum file size 5MB' }}</span>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div class="form-field">
                        <label class="required">{{ locale === 'ar' ? `اسم ${productLabels.productLabel}` : `${productLabels.productLabel} Name` }}</label>
                        <InputText
                            v-model="productForm.name"
                            fluid
                            :placeholder="locale === 'ar' ? `أدخل اسم ${productLabels.productLabel}` : `Enter ${productLabels.productLabel.toLowerCase()} name`"
                            @input="onProductNameInput"
                        />
                    </div>
                    <div class="form-field">
                        <div class="flex items-center justify-between">
                            <label class="required">{{ locale === 'ar' ? `رمز ${productLabels.productLabel} (SKU)` : `${productLabels.productLabel} SKU` }}</label>
                            <button
                                type="button"
                                class="sku-gen-btn cursor-pointer"
                                @click="regenerateProductSku"
                                :title="locale === 'ar' ? `توليد رمز SKU تلقائياً من اسم ${productLabels.productLabel}` : 'Auto generate SKU from product name'"
                            >
                                <RefreshCw :size="12" />
                                <span>{{ locale === 'ar' ? 'توليد تلقائي' : 'Auto Generate' }}</span>
                            </button>
                        </div>
                        <div class="relative w-full">
                            <InputText
                                v-model="productForm.sku"
                                fluid
                                placeholder="SKU-0001"
                                class="sku-input font-mono"
                                @input="isSkuManuallyEdited = true"
                            />
                            <button
                                type="button"
                                class="sku-icon-btn cursor-pointer"
                                @click="regenerateProductSku"
                                :title="locale === 'ar' ? 'إعادة توليد رمز SKU من الاسم' : 'Regenerate SKU from name'"
                            >
                                <RefreshCw :size="14" />
                            </button>
                        </div>
                    </div>
                </div>
                <div class="form-field">
                    <div class="flex justify-between items-center mb-1">
                        <label class="required">{{ $t('products.category') }}</label>
                    </div>
                    <Select 
                        v-model="productForm.category" 
                        :options="productStore.categories" 
                        optionLabel="name" 
                        optionValue="name" 
                        filter 
                        fluid 
                        :placeholder="locale === 'ar' ? 'اختر فئة من القائمة' : 'Select category from list'"
                        showClear
                    />
                </div>

                <!-- Pharmacy Drug Details Form (Shown only for pharmacy tenants) -->
                <div v-if="isPharmacy" class="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-800/40 mb-4">
                    <div class="flex items-center gap-2 mb-3 text-indigo-700 dark:text-indigo-300 font-bold text-sm">
                        <Pill :size="16" />
                        <span>{{ locale === 'ar' ? 'بيانات الدواء والصيدلة' : 'Medication & Clinical Details' }}</span>
                    </div>

                    <div class="grid grid-cols-2 gap-3 mb-3">
                        <div class="form-field">
                            <label class="text-xs font-semibold text-surface-600 dark:text-surface-300">{{ locale === 'ar' ? 'المادة الفعالة (Active Ingredient)' : 'Active Ingredient' }}</label>
                            <InputText v-model="drugDetailForm.activeIngredient" size="small" fluid placeholder="Paracetamol, Amoxicillin..." />
                        </div>
                        <div class="form-field">
                            <label class="text-xs font-semibold text-surface-600 dark:text-surface-300">{{ locale === 'ar' ? 'التركيز (Strength)' : 'Strength' }}</label>
                            <InputText v-model="drugDetailForm.strength" size="small" fluid placeholder="500mg, 250mg/5ml..." />
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3 mb-3">
                        <div class="form-field">
                            <label class="text-xs font-semibold text-surface-600 dark:text-surface-300">{{ locale === 'ar' ? 'الشكل الصيدلاني (Dosage Form)' : 'Dosage Form' }}</label>
                            <InputText v-model="drugDetailForm.dosageForm" size="small" fluid :placeholder="locale === 'ar' ? 'أقراص / شراب / كبسولات / حقن...' : 'Tablets, Syrup, Capsules...'" />
                        </div>
                        <div class="form-field">
                            <label class="text-xs font-semibold text-surface-600 dark:text-surface-300">{{ locale === 'ar' ? 'الشركة المصنعة (Manufacturer)' : 'Manufacturer' }}</label>
                            <InputText v-model="drugDetailForm.manufacturer" size="small" fluid :placeholder="locale === 'ar' ? 'مثل: GSK, فاركو, آمون' : 'e.g. Pfizer, GSK, Novartis'" />
                        </div>
                    </div>

                    <!-- Control Level Single Source of Truth Selector -->
                    <div class="mb-4">
                        <div class="flex items-center justify-between mb-2">
                            <label class="text-xs font-bold text-surface-800 dark:text-surface-100 flex items-center gap-1.5">
                                <span>{{ locale === 'ar' ? 'مستوى الرقابة على الدواء (Control Level)' : 'Medication Control Level' }}</span>
                                <span class="text-rose-500 font-bold">*</span>
                            </label>
                            <span v-if="!canEditControlLevel" class="text-[10px] text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 px-2 py-0.5 rounded border border-amber-200 dark:border-amber-800">
                                {{ locale === 'ar' ? 'تعديل مستوى الرقابة مقتصر على الإدارة / الصيدلي المسؤول' : 'Restricted to Manager / Pharmacist' }}
                            </span>
                        </div>

                        <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            <!-- Option 1: None -->
                            <div 
                                @click="canEditControlLevel && (drugDetailForm.controlLevel = 'None')"
                                :class="[
                                    'p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between',
                                    drugDetailForm.controlLevel === 'None'
                                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-sm ring-1 ring-emerald-500/30'
                                        : 'border-surface-200 dark:border-surface-700 bg-surface-0 dark:bg-surface-900 opacity-80 hover:opacity-100',
                                    !canEditControlLevel ? 'cursor-not-allowed opacity-60' : ''
                                ]"
                            >
                                <div class="flex items-center justify-between mb-1">
                                    <span class="text-xs font-bold text-emerald-700 dark:text-emerald-300">{{ locale === 'ar' ? 'عادي (بدون قيود)' : 'Standard (OTC)' }}</span>
                                    <div :class="['w-3.5 h-3.5 rounded-full border flex items-center justify-center', drugDetailForm.controlLevel === 'None' ? 'border-emerald-600 bg-emerald-600' : 'border-surface-300']">
                                        <div v-if="drugDetailForm.controlLevel === 'None'" class="w-1.5 h-1.5 rounded-full bg-white"></div>
                                    </div>
                                </div>
                                <span class="text-[10px] text-surface-500 leading-tight">{{ locale === 'ar' ? 'متاح للبيع المباشر دون قيود رقابية أو روشتة (OTC).' : 'Available for direct OTC sale without prescription.' }}</span>
                            </div>

                            <!-- Option 2: GeneralCeiling -->
                            <div 
                                @click="canEditControlLevel && (drugDetailForm.controlLevel = 'GeneralCeiling')"
                                :class="[
                                    'p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between',
                                    drugDetailForm.controlLevel === 'GeneralCeiling'
                                        ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/20 shadow-sm ring-1 ring-amber-500/30'
                                        : 'border-surface-200 dark:border-surface-700 bg-surface-0 dark:bg-surface-900 opacity-80 hover:opacity-100',
                                    !canEditControlLevel ? 'cursor-not-allowed opacity-60' : ''
                                ]"
                            >
                                <div class="flex items-center justify-between mb-1">
                                    <span class="text-xs font-bold text-amber-700 dark:text-amber-300">{{ locale === 'ar' ? 'سقف أمان عام' : 'Quantity Ceiling' }}</span>
                                    <div :class="['w-3.5 h-3.5 rounded-full border flex items-center justify-center', drugDetailForm.controlLevel === 'GeneralCeiling' ? 'border-amber-600 bg-amber-600' : 'border-surface-300']">
                                        <div v-if="drugDetailForm.controlLevel === 'GeneralCeiling'" class="w-1.5 h-1.5 rounded-full bg-white"></div>
                                    </div>
                                </div>
                                <span class="text-[10px] text-surface-500 leading-tight">{{ locale === 'ar' ? 'بيع بسقف كمية، والتجاوز يفرض مبرراً وتنبيه الإدارة.' : 'Capped quantity per sale. Overlimit requires override.' }}</span>
                            </div>

                            <!-- Option 3: PrescriptionBound (Fail-Safe Default) -->
                            <div 
                                @click="canEditControlLevel && (drugDetailForm.controlLevel = 'PrescriptionBound')"
                                :class="[
                                    'p-2.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between',
                                    drugDetailForm.controlLevel === 'PrescriptionBound'
                                        ? 'border-red-500 bg-red-50/50 dark:bg-red-950/20 shadow-sm ring-1 ring-red-500/30'
                                        : 'border-surface-200 dark:border-surface-700 bg-surface-0 dark:bg-surface-900 opacity-80 hover:opacity-100',
                                    !canEditControlLevel ? 'cursor-not-allowed opacity-60' : ''
                                ]"
                            >
                                <div class="flex items-center justify-between mb-1">
                                    <span class="text-xs font-bold text-red-700 dark:text-red-300">{{ locale === 'ar' ? 'محتاج روشتة إجباريًا 🔒' : 'Prescription Bound 🔒' }}</span>
                                    <div :class="['w-3.5 h-3.5 rounded-full border flex items-center justify-center', drugDetailForm.controlLevel === 'PrescriptionBound' ? 'border-red-600 bg-red-600' : 'border-surface-300']">
                                        <div v-if="drugDetailForm.controlLevel === 'PrescriptionBound'" class="w-1.5 h-1.5 rounded-full bg-white"></div>
                                    </div>
                                </div>
                                <span class="text-[10px] text-surface-500 leading-tight">{{ locale === 'ar' ? 'حظر بيع تام بدون روشتة طبية سارية برصيد متبقٍ.' : 'Sale strictly prohibited without active prescription.' }}</span>
                            </div>
                        </div>

                        <!-- Conditional MaxDispenseQuantity Field for GeneralCeiling -->
                        <div v-if="drugDetailForm.controlLevel === 'GeneralCeiling'" class="mt-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                            <label class="text-xs font-bold text-amber-800 dark:text-amber-200 block mb-1">
                                {{ locale === 'ar' ? 'الحد الأقصى المسموح به في العملية الواحدة (سقف الأمان)' : 'Maximum Allowed Quantity Per Sale' }} <span class="text-rose-500">*</span>
                            </label>
                            <InputNumber 
                                v-model="drugDetailForm.maxDispenseQuantity" 
                                :min="1" 
                                :max="1000" 
                                size="small" 
                                fluid 
                                :disabled="!canEditControlLevel"
                                :placeholder="locale === 'ar' ? 'أدخل أقصى كمية مسموحة بدون مبرر (مثلاً: 2 أو 5)' : 'Max quantity without override (e.g. 2, 5)'" 
                            />
                            <span class="text-[10px] text-amber-600 dark:text-amber-400 mt-1 block">{{ locale === 'ar' ? 'أي صرف لكمية أكبر من هذا الرقم سيتطلب من الكاشير تسجيل مبرر صرف إجباري وتنبيه الإدارة.' : 'Quantities above this require mandatory override reason from cashier.' }}</span>
                        </div>

                        <!-- Non-blocking Active Ingredient Warning Banner -->
                        <div v-if="hasControlledIngredientWarning" class="mt-3 p-2.5 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs">
                            <span class="text-base">⚠️</span>
                            <div>
                                <span class="font-bold">{{ locale === 'ar' ? 'تنبيه رقابي واحترازي:' : 'Regulatory Alert:' }}</span>
                                <span> {{ locale === 'ar' ? `المادة الفعالة المدخلة (${drugDetailForm.activeIngredient}) تحتوي على تركيبة مهدئة أو مدرجة بالجداول الرقابية. يُرجى التحقق من اختيار "محتاج روشتة إجباريًا".` : `Entered ingredient (${drugDetailForm.activeIngredient}) matches scheduled/controlled substances. Please verify prescription requirement.` }}</span>
                            </div>
                        </div>
                    </div>

                    <div class="form-field">
                        <label class="text-xs font-semibold text-surface-600 dark:text-surface-300">{{ locale === 'ar' ? 'تحذيرات وموانع الاستعمال / التخزين' : 'Warnings & Storage Instructions' }}</label>
                        <InputText v-model="drugDetailForm.warnings" size="small" fluid :placeholder="locale === 'ar' ? 'تفاعلات دوائية أو شروط تخزين خاصة...' : 'Drug interactions or special storage conditions...'" />
                    </div>
                </div>

                <!-- Product Status Toggle -->
                <div class="form-field status-toggle-field">
                    <div class="status-toggle-info">
                        <label class="font-bold text-sm mb-0.5 block">{{ locale === 'ar' ? `حالة ${productLabels.productLabel}` : `${productLabels.productLabel} Status` }}</label>
                        <span class="text-xs text-surface-500">
                            {{ productForm.isActive ? (locale === 'ar' ? 'الصنف نشط ومتاح في جميع شاشات العمل والبيع' : 'Product is active and available across POS and catalog') : (locale === 'ar' ? 'الصنف غير نشط ويتم إخفاؤه من شاشة البيع' : 'Product is inactive and hidden from sales') }}
                        </span>
                    </div>
                    <ToggleSwitch v-model="productForm.isActive" id="product-status-switch" />
                </div>
                
                <!-- Units section -->
                <div class="units-section">
                    <div class="units-section-header">
                        <div class="units-section-title">
                            <Layers :size="16" />
                            <span>{{ locale === 'ar' ? `وحدات ${productLabels.productLabel}` : `${productLabels.productLabel} Units` }}</span>
                            <span class="units-hint">{{ locale === 'ar' ? 'يجب أن توجد وحدة أساسية بمعامل 1' : 'A base unit with factor 1 is required' }}</span>
                        </div>
                        <Button :label="locale === 'ar' ? 'إضافة وحدة' : 'Add Unit'" size="small" outlined @click="addUnitLine">
                            <template #icon><Plus :size="14" /></template>
                        </Button>
                    </div>
                    
                    <div class="units-list">
                        <div v-for="(unit, idx) in productForm.units" :key="idx" class="unit-card" :class="{'unit-card-base': unit.factor === 1}">
                            <div class="unit-card-header">
                                <div class="unit-card-title">
                                    <span class="unit-number font-mono">#{{ idx + 1 }}</span>
                                    <span v-if="unit.factor === 1" class="base-unit-badge">
                                        <Star :size="10" />
                                        {{ locale === 'ar' ? 'أساسية' : 'Base' }}
                                    </span>
                                </div>
                                <button class="unit-remove-btn cursor-pointer" @click="removeUnitLine(idx)" :disabled="productForm.units.length === 1 || idx === 0" :title="idx === 0 ? (locale === 'ar' ? 'لا يمكن حذف الوحدة الأساسية' : 'Cannot delete base unit') : $t('common.delete')">
                                    <Trash2 :size="13" />
                                </button>
                            </div>
                            <div class="grid grid-cols-2 gap-3 mb-3">
                                <div class="form-field">
                                    <label class="required">{{ locale === 'ar' ? 'اسم الوحدة' : 'Unit Name' }}</label>
                                    <Select v-model="unit.name" :options="unitStore.units" optionLabel="name" optionValue="name" filter fluid :placeholder="locale === 'ar' ? 'اختر وحدة' : 'Select unit'" size="small" />
                                </div>
                                <div class="form-field">
                                    <div class="flex items-center justify-between">
                                        <label class="required">{{ locale === 'ar' ? 'معامل التحويل' : 'Conversion Factor' }}</label>
                                        <span v-if="idx === 0" class="text-[10px] text-primary font-semibold">{{ locale === 'ar' ? 'أساسي (ثابت)' : 'Base (Fixed)' }}</span>
                                    </div>
                                    <div class="relative w-full">
                                        <InputNumber
                                            v-model="unit.factor"
                                            :min="idx === 0 ? 1 : 2"
                                            size="small"
                                            fluid
                                            :disabled="idx === 0"
                                            :placeholder="locale === 'ar' ? '1 للوحدة الأساسية' : '1 for base unit'"
                                            class="font-mono"
                                            @update:modelValue="onUnitFactorChange(idx)"
                                        />
                                        <div
                                            v-if="idx === 0"
                                            class="absolute inset-0 cursor-not-allowed z-10"
                                            @click.stop="handleBaseUnitFactorClick"
                                            :title="locale === 'ar' ? 'الوحدة الأساسية معامل تحويلها 1 دائماً' : 'Base unit conversion factor is always 1'"
                                        ></div>
                                    </div>
                                </div>
                            </div>
                            <div class="grid grid-cols-1 gap-3 mb-3">
                                <div class="form-field">
                                    <label>{{ locale === 'ar' ? 'سعر البيع' : 'Selling Price' }}</label>
                                    <InputNumber v-model="unit.price" :minFractionDigits="2" size="small" fluid placeholder="0.00" class="font-mono" @update:modelValue="onUnitPriceChange(idx)" />
                                </div>
                            </div>
                            <div class="grid grid-cols-2 gap-3">
                                <div class="form-field">
                                    <label>{{ locale === 'ar' ? 'باركود الوحدة' : 'Unit Barcode' }}</label>
                                    <InputText v-model="unit.barcode" size="small" fluid :placeholder="locale === 'ar' ? 'باركود هذه الوحدة' : 'Barcode for this unit'" class="font-mono" />
                                </div>
                                <div class="form-field">
                                    <label>{{ locale === 'ar' ? 'خصم' : 'Discount' }}</label>
                                    <InputNumber v-model="unit.itemDiscount" :min="0" :minFractionDigits="2" size="small" fluid placeholder="0.00" class="font-mono" />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showProductDialog = false" />
                    <Button :label="locale === 'ar' ? `حفظ ${productLabels.productLabel}` : `Save ${productLabels.productLabel}`" @click="saveProduct" :loading="productStore.loading" :disabled="!productForm.name || productForm.units.length === 0">
                        <template #icon><CheckCircle2 :size="16" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- Conversions Dialog -->
        <Dialog
            v-model:visible="showConversionsDialog"
            header="تحويلات الوحدات"
            :style="{ width: '500px' }"
            modal
            dismissableMask
        >
            <div v-if="unitConversions" class="dialog-body">
                <div class="conv-product-card">
                    <p class="conv-product-name">{{ unitConversions.product }}</p>
                    <p class="conv-base-unit">
                        الوحدة الأساسية: <strong>{{ unitConversions.baseUnit }}</strong>
                    </p>
                </div>
                
                <div class="conv-section-title">التحويلات المتاحة</div>
                <div class="conv-list">
                    <div v-for="(conv, idx) in unitConversions.conversions" :key="idx" class="conv-item">
                        <div class="conv-item-start">
                            <span class="conv-unit-name">{{ conv.unit }}</span>
                            <span v-if="conv.factor === 1" class="base-unit-badge">
                                <Star :size="10" />
                                أساسية
                            </span>
                        </div>
                        <span class="conv-description">{{ conv.description }}</span>
                    </div>
                </div>
            </div>
            <div v-else class="flex justify-center p-8">
                <ProgressSpinner strokeWidth="4" class="w-8 h-8" />
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button label="إغلاق" outlined severity="secondary" @click="showConversionsDialog = false" />
                </div>
            </template>
        </Dialog>

        <!-- Product Details Dialog -->
        <Dialog
            v-model:visible="showDetailsDialog"
            :header="productLabels.productDetails"
            :style="{ width: '520px' }"
            modal
            dismissableMask
        >
            <div v-if="selectedProductDetails" class="dialog-body">
                <!-- Product Header Card -->
                <div class="detail-header-card">
                    <div class="detail-header-top">
                        <div class="detail-product-avatar overflow-hidden">
                            <img v-if="selectedProductDetails.imageUrl" :src="getProductImageUrl(selectedProductDetails.imageUrl)" :alt="selectedProductDetails.name" class="w-full h-full object-cover rounded-xl" @error="(e) => { e.target.style.display = 'none'; }" />
                            <Package v-else :size="22" />
                        </div>
                        <div class="detail-product-info">
                            <h3 class="detail-product-name">{{ selectedProductDetails.name }}</h3>
                            <div class="detail-meta-row">
                                <span class="detail-sku">
                                    <Hash :size="12" />
                                    {{ selectedProductDetails.sku }}
                                </span>
                                <span class="category-chip" v-if="selectedProductDetails.category">
                                    <TagIcon :size="11" />
                                    {{ selectedProductDetails.category }}
                                </span>
                                <span class="status-chip-sm" :class="selectedProductDetails.isActive ? 'status-success' : 'status-danger'">
                                    <CheckCircle2 v-if="selectedProductDetails.isActive" :size="12" />
                                    <XCircle v-else :size="12" />
                                    {{ selectedProductDetails.isActive ? 'نشط' : 'غير نشط' }}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Units -->
                <div class="detail-section-title">
                    <Layers :size="16" />
                    <span>الوحدات والأسعار</span>
                </div>
                
                <div class="detail-units-list">
                    <div v-for="(unit, idx) in selectedProductDetails.units" :key="idx" 
                         class="detail-unit-card"
                         :class="{'detail-unit-base': unit.factor === 1}">
                         
                        <div class="detail-unit-header">
                            <div class="detail-unit-name-row">
                                <span class="detail-unit-name">{{ unit.name }}</span>
                                <span v-if="unit.factor === 1" class="base-unit-badge">
                                    <Star :size="10" />
                                    أساسية
                                </span>
                                <span v-else class="factor-chip">معامل: {{ unit.factor }}</span>
                            </div>
                        </div>
                        
                        <div class="detail-barcode" v-if="unit.barcode || selectedProductDetails.barcode">
                            <Barcode :size="13" />
                            <span>{{ unit.barcode || selectedProductDetails.barcode }}</span>
                        </div>

                        <div class="detail-prices-row">
                            <div class="detail-price-box sell">
                                <span class="dpb-label">سعر البيع</span>
                                <span class="dpb-value">{{ unit.sellingPrice?.toFixed(2) ?? unit.price?.toFixed(2) ?? '0.00' }} <small>EGP</small></span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button label="إغلاق" outlined severity="secondary" @click="showDetailsDialog = false" />
                </div>
            </template>
        </Dialog>

        <!-- Manage Categories Dialog -->
        <Dialog
            v-model:visible="showManageCategoriesDialog"
            :header="locale === 'ar' ? (isPharmacy ? 'إدارة المجموعات والتصنيفات الدوائية' : 'إدارة الفئات والتصنيفات') : (isPharmacy ? 'Manage Therapeutic Categories' : 'Manage Categories')"
            :style="{ width: '520px', maxWidth: '95vw' }"
            modal
            dismissableMask
        >
            <div class="dialog-body">
                <div class="manage-input-row">
                    <div class="form-field" style="flex:1">
                        <label>{{ editingCategory ? (locale === 'ar' ? 'تعديل الفئة' : 'Edit Category') : (locale === 'ar' ? 'إضافة فئة جديدة' : 'Add New Category') }}</label>
                        <InputText 
                            v-model="categoryForm.name" 
                            fluid 
                            :placeholder="locale === 'ar' ? (isPharmacy ? 'اسم المجموعة (مثال: أدوية الضغط، مضادات حيوية)' : 'اسم الفئة') : (isPharmacy ? 'Category Name (e.g. Antibiotics, Analgesics)' : 'Category Name')" 
                            @keyup.enter="saveCategory" 
                        />
                    </div>
                    <Button 
                        :label="editingCategory ? (locale === 'ar' ? 'حفظ' : 'Save') : (locale === 'ar' ? 'إضافة' : 'Add')" 
                        @click="saveCategory" 
                        :disabled="!categoryForm.name || productStore.loading"
                    >
                        <template #icon><component :is="editingCategory ? CheckCircle2 : Plus" :size="16" /></template>
                    </Button>
                    <Button 
                        v-if="editingCategory" 
                        severity="secondary" 
                        outlined 
                        @click="editingCategory = null; categoryForm.name = ''" 
                        :title="locale === 'ar' ? 'إلغاء التعديل' : 'Cancel Edit'"
                    >
                        <template #icon><XCircle :size="16" /></template>
                    </Button>
                </div>

                <div class="manage-list-wrap">
                    <div v-if="productStore.categories?.length === 0" class="manage-empty">{{ locale === 'ar' ? 'لا توجد فئات مسجلة بعد' : 'No categories registered yet' }}</div>
                    <div v-for="cat in productStore.categories" :key="cat.id" class="manage-list-item">
                        <span class="manage-item-name">{{ cat.name }}</span>
                        <div class="manage-item-actions">
                            <button class="act-btn act-edit" @click="editCategory(cat)" :title="locale === 'ar' ? 'تعديل' : 'Edit'">
                                <Pencil :size="14" />
                            </button>
                            <button class="act-btn act-delete" @click="removeCategory(cat)" :title="locale === 'ar' ? 'حذف' : 'Delete'">
                                <Trash2 :size="14" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="locale === 'ar' ? 'إغلاق' : 'Close'" outlined severity="secondary" @click="showManageCategoriesDialog = false" />
                </div>
            </template>
        </Dialog>

        <!-- Manage Units Dialog -->
        <Dialog
            v-model:visible="showManageUnitsDialog"
            :header="locale === 'ar' ? (isPharmacy ? 'إدارة الوحدات والعبوات الدوائية' : 'إدارة وحدات القياس') : (isPharmacy ? 'Manage Packaging & Units' : 'Manage Units')"
            :style="{ width: '520px', maxWidth: '95vw' }"
            modal
            dismissableMask
        >
            <div class="dialog-body">
                <div class="manage-input-row">
                    <div class="form-field" style="flex:1">
                        <label>{{ editingUnit ? (locale === 'ar' ? 'تعديل الوحدة' : 'Edit Unit') : (locale === 'ar' ? 'إضافة وحدة جديدة' : 'Add New Unit') }}</label>
                        <InputText 
                            v-model="unitForm.name" 
                            fluid 
                            :placeholder="locale === 'ar' ? (isPharmacy ? 'اسم الوحدة (مثال: علبة، شريط، قرص، حقنة)' : 'اسم الوحدة (مثال: قطعة، كرتونة، كجم)') : (isPharmacy ? 'Unit Name (e.g. Box, Strip, Tablet, Ampoule)' : 'Unit Name (e.g. Piece, Box, Kg)')" 
                            @keyup.enter="saveUnit" 
                        />
                    </div>
                    <Button 
                        :label="editingUnit ? (locale === 'ar' ? 'حفظ' : 'Save') : (locale === 'ar' ? 'إضافة' : 'Add')" 
                        @click="saveUnit" 
                        :disabled="!unitForm.name || unitStore.loading"
                    >
                        <template #icon><component :is="editingUnit ? CheckCircle2 : Plus" :size="16" /></template>
                    </Button>
                    <Button 
                        v-if="editingUnit" 
                        severity="secondary" 
                        outlined 
                        @click="editingUnit = null; unitForm.name = ''" 
                        :title="locale === 'ar' ? 'إلغاء التعديل' : 'Cancel Edit'"
                    >
                        <template #icon><XCircle :size="16" /></template>
                    </Button>
                </div>

                <div class="manage-list-wrap">
                    <div v-if="unitStore.units?.length === 0" class="manage-empty">{{ locale === 'ar' ? 'لا توجد وحدات مسجلة بعد' : 'No units registered yet' }}</div>
                    <div v-for="u in unitStore.units" :key="u.id" class="manage-list-item">
                        <span class="manage-item-name">{{ u.name }}</span>
                        <div class="manage-item-actions">
                            <button class="act-btn act-edit" @click="editUnit(u)" :title="locale === 'ar' ? 'تعديل' : 'Edit'">
                                <Pencil :size="14" />
                            </button>
                            <button class="act-btn act-delete" @click="removeUnit(u)" :title="locale === 'ar' ? 'حذف' : 'Delete'">
                                <Trash2 :size="14" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="dialog-footer">
                    <Button :label="locale === 'ar' ? 'إغلاق' : 'Close'" outlined severity="secondary" @click="showManageUnitsDialog = false" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ EXCEL IMPORT DIALOG ═══ -->
        <Dialog
            v-model:visible="showImportDialog"
            header="استيراد المنتجات من ملف إكسيل / CSV"
            :style="{ width: '820px', maxWidth: '95vw' }"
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
                            <span class="font-bold text-sm text-surface-900 dark:text-surface-100 block">{{ importFile.name }}</span>
                            <span class="text-xs text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 block">تم تحميل وقراءة الملف بنجاح (انقر لتغيير الملف)</span>
                        </div>
                        <div v-else>
                            <span class="font-bold text-sm text-surface-800 dark:text-surface-200 block">انقر لاختيار ملف إكسيل أو اسحبه هنا</span>
                            <span class="text-xs text-surface-500 mt-1 block">الصيغ المدعومة: Excel (.xlsx, .xls) أو CSV</span>
                        </div>
                    </div>
                </div>

                <!-- Template Download Bar -->
                <div class="flex items-center justify-between p-3 rounded-xl bg-surface-100 dark:bg-surface-800 border border-surface-200 dark:border-surface-700">
                    <div class="flex items-center gap-2">
                        <FileSpreadsheet :size="18" class="text-emerald-600 dark:text-emerald-400" />
                        <span class="text-xs font-bold text-surface-700 dark:text-surface-300">تحميل القالب النموذجي المعتمد:</span>
                    </div>
                    <Button label="تحميل قالب إكسيل تجريبي" severity="secondary" size="small" outlined @click="downloadSampleExcel">
                        <template #icon><Download :size="14" class="me-1" /></template>
                    </Button>
                </div>

                <!-- Preview Table & Stats if file loaded -->
                <div v-if="importRows.length > 0" class="import-preview-section flex flex-col gap-3">
                    <!-- Stats Strip -->
                    <div class="flex items-center gap-3">
                        <div class="flex-1 p-2.5 rounded-lg bg-surface-100 dark:bg-surface-800 border text-center">
                            <span class="text-xs text-surface-500 block">إجمالي الأصناف بالملف</span>
                            <span class="font-mono font-bold text-sm text-surface-900 dark:text-surface-100">{{ importSummary.total }}</span>
                        </div>
                        <div class="flex-1 p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-center">
                            <span class="text-xs text-emerald-700 dark:text-emerald-300 block">جاهز للاستيراد (صالح)</span>
                            <span class="font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400">{{ importSummary.valid }}</span>
                        </div>
                        <div v-if="importSummary.invalid > 0" class="flex-1 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-center">
                            <span class="text-xs text-rose-700 dark:text-rose-300 block">أصناف بها نواقص</span>
                            <span class="font-mono font-bold text-sm text-rose-600 dark:text-rose-400">{{ importSummary.invalid }}</span>
                        </div>
                    </div>

                    <!-- Live Preview Sheet Table -->
                    <div class="max-h-64 overflow-y-auto border border-surface-200 dark:border-surface-700 rounded-xl">
                        <table class="w-full text-xs text-start">
                            <thead class="bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 sticky top-0 font-bold border-b border-surface-200">
                                <tr>
                                    <th class="p-2 text-start">#</th>
                                    <th class="p-2 text-start">اسم المنتج</th>
                                    <th class="p-2 text-start">الفئة</th>
                                    <th class="p-2 text-start">سعر البيع</th>
                                    <th class="p-2 text-start">الباركود</th>
                                    <th class="p-2 text-start">SKU</th>
                                    <th class="p-2 text-start">الحالة</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-surface-100 dark:divide-surface-800">
                                <tr v-for="row in importRows.slice(0, 50)" :key="row.rowIndex" :class="row.isValid ? '' : 'bg-rose-50/50 dark:bg-rose-950/20'">
                                    <td class="p-2 font-mono text-surface-400">{{ row.rowIndex }}</td>
                                    <td class="p-2 font-bold text-surface-900 dark:text-surface-100">{{ row.name || '—' }}</td>
                                    <td class="p-2 text-surface-600 dark:text-surface-400">{{ row.categoryName }}</td>
                                    <td class="p-2 font-mono font-bold text-emerald-600">{{ row.sellingPrice.toFixed(2) }}</td>
                                    <td class="p-2 font-mono text-surface-500">{{ row.barcode || 'تلقائي' }}</td>
                                    <td class="p-2 font-mono text-surface-500">{{ row.sku || 'تلقائي' }}</td>
                                    <td class="p-2">
                                        <span v-if="row.isValid" class="text-[10px] font-bold text-emerald-600 bg-emerald-100 dark:bg-emerald-950/80 px-1.5 py-0.5 rounded">صالح</span>
                                        <span v-else class="text-[10px] font-bold text-rose-600 bg-rose-100 dark:bg-rose-950/80 px-1.5 py-0.5 rounded" :title="row.errorMessage">غير صالح</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                    <span v-if="importRows.length > 50" class="text-[11px] text-surface-400 text-center block">عرض أول 50 صف للمعاينة فقط...</span>
                </div>
            </div>

            <template #footer>
                <div class="flex items-center justify-between w-full">
                    <Button label="إلغاء" outlined severity="secondary" @click="showImportDialog = false; resetImportState();" />
                    <Button
                        :label="`تأكيد الاستيراد (${importSummary.valid} منتج)`"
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

        <!-- ═══ BARCODE PRINT MODAL ═══ -->
        <BarcodePrintModal
            v-model:visible="showBarcodeModal"
            :product="barcodeTargetProduct"
            :unit="barcodeTargetUnit"
            :store-name="posStore.settings?.storeName || 'المتجر'"
            @barcode-generated="handleBarcodeGenerated"
        />
    </div>
</template>

<style scoped>
/* ─── Page Layout ───────────────────────────────────────── */
.products-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

@media (max-width: 768px) {
    .products-page { 
        padding: 0.5rem; 
        gap: 0.75rem;
        max-width: 100vw;
        overflow-x: hidden;
    }

    .products-header {
        flex-direction: column;
        align-items: stretch;
        gap: 0.75rem;
    }

    .header-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.375rem;
        width: 100%;
    }

    .header-actions > .p-button,
    .header-actions > button:not(.help-icon-btn) {
        flex: 1 1 calc(50% - 0.375rem);
        min-width: 120px;
        justify-content: center;
        font-size: 0.75rem;
        padding: 0.45rem 0.65rem;
    }

    .header-actions > .help-icon-btn {
        flex: 0 0 auto;
    }

    .products-stats-grid {
        grid-template-columns: repeat(2, 1fr) !important;
        gap: 0.5rem !important;
    }
}

/* ─── Header ────────────────────────────────────────────── */
.products-header {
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

.products-title {
    font-size: 1.4rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
    line-height: 1.2;
}
.dark .products-title { color: var(--p-surface-0); }

.products-subtitle {
    font-size: 0.825rem;
    color: var(--p-surface-450);
    margin: 0.125rem 0 0;
    font-weight: 500;
}

.header-actions {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
}

/* ─── Stats Grid ────────────────────────────────────────── */
.products-stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
.dark .stat-card:hover {
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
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
.stat-card:hover .stat-accent { opacity: 1; }
.stat-accent.Purple { background: linear-gradient(90deg, #21c87a, #86e5b2); }
.stat-accent.green { background: linear-gradient(90deg, #21c87a, #19a865); }
.stat-accent.red { background: linear-gradient(90deg, #ef4444, #f87171); }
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
.stat-icon-circle.red   { background: rgba(239, 68, 68, 0.1); color: #ef4444; }
.stat-icon-circle.orange { background: rgba(245, 158, 11, 0.1); color: #f59e0b; }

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

.stat-hint {
    font-size: 0.675rem;
    font-weight: 500;
    color: var(--p-surface-350);
    margin-inline-start: auto;
    white-space: nowrap;
}

/* ─── Error Banner ──────────────────────────────────────── */
.error-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1.25rem;
    border-radius: 0.75rem;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
}
.dark .error-banner {
    background: rgba(239, 68, 68, 0.08);
    border-color: rgba(239, 68, 68, 0.25);
    color: #fca5a5;
}

.error-banner-content {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    font-size: 0.875rem;
    font-weight: 600;
}

/* ─── Card & Filter Bar ─────────────────────────────────── */
.products-card {
    border-radius: 1rem;
    border: 1px solid var(--p-surface-150);
    background: var(--p-surface-0);
    overflow: hidden;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 4px 12px rgba(0, 0, 0, 0.02);
}
.dark .products-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

.products-filter-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1.25rem;
    border-bottom: 1px solid var(--p-surface-100);
    background: var(--p-surface-25);
    gap: 0.75rem;
    flex-wrap: wrap;
}
.dark .products-filter-bar {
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

.filter-actions {
    display: flex;
    gap: 0.5rem;
}

/* ─── Table Cells ───────────────────────────────────────── */
.product-name-cell {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.product-avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.625rem;
    background: var(--p-surface-100);
    color: var(--p-surface-500);
    flex-shrink: 0;
}
.dark .product-avatar {
    background: var(--p-surface-800);
    color: var(--p-surface-400);
}

.product-name-info {
    display: flex;
    flex-direction: column;
    gap: 0.125rem;
    min-width: 0;
}

.product-name-text {
    font-size: 0.9rem;
    font-weight: 750;
    color: var(--p-surface-900);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
.dark .product-name-text { color: var(--p-surface-50); }

.product-sku-text {
    display: flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.725rem;
    font-weight: 500;
    font-family: 'JetBrains Mono', 'Fira Code', monospace;
    color: var(--p-surface-400);
}

.category-chip {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.25rem 0.625rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 650;
    background: #f5f3ff;
    color: #7c3aed;
    border: 1px solid #ddd6fe;
}
.dark .category-chip {
    background: rgba(124, 58, 237, 0.1);
    color: #a78bfa;
    border-color: rgba(124, 58, 237, 0.25);
}

.price-cell {
    font-size: 0.875rem;
    font-weight: 800;
}
.price-cell small {
    font-size: 0.65rem;
    font-weight: 600;
    opacity: 0.6;
}
.price-cell.cost {
    color: var(--p-surface-700);
}
.dark .price-cell.cost { color: var(--p-surface-300); }
.price-cell.sell {
    color: var(--p-primary-600);
}
.dark .price-cell.sell { color: var(--p-primary-400); }

.discount-badge {
    display: inline-flex;
    padding: 0.2rem 0.5rem;
    border-radius: 0.375rem;
    font-size: 0.75rem;
    font-weight: 750;
    background: #fef2f2;
    color: #dc2626;
    border: 1px solid #fecaca;
}
.dark .discount-badge {
    background: rgba(239, 68, 68, 0.1);
    color: #f87171;
    border-color: rgba(239, 68, 68, 0.25);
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
.dark .act-btn.act-view:hover {
    background: rgba(124, 58, 237, 0.2);
}

.act-btn.act-edit {
    color: var(--p-surface-550);
    border-color: var(--p-surface-250);
    background: var(--p-surface-0);
}
.dark .act-btn.act-edit {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}
.act-btn.act-edit:hover {
    color: var(--p-primary-600);
    border-color: var(--p-primary-200);
    background: var(--p-primary-50);
}
.dark .act-btn.act-edit:hover {
    color: var(--p-primary-400);
    border-color: rgba(99, 102, 241, 0.3);
    background: rgba(99, 102, 241, 0.12);
}

.act-btn.act-delete {
    color: #ef4444;
    border-color: #fecaca;
    background: #fef2f2;
}
.dark .act-btn.act-delete {
    background: rgba(239, 68, 68, 0.08);
    border-color: rgba(239, 68, 68, 0.25);
    color: #fca5a5;
}
.act-btn.act-delete:hover {
    background: #fee2e2;
    border-color: #fca5a5;
}
.dark .act-btn.act-delete:hover {
    background: rgba(239, 68, 68, 0.18);
    border-color: #f87171;
}

/* ─── Dialog Body ───────────────────────────────────────── */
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

/* ─── Units Section ─────────────────────────────────────── */
.units-section {
    margin-top: 0.5rem;
    border-top: 1px solid var(--p-surface-150);
    padding-top: 1rem;
}
.dark .units-section { border-color: var(--p-surface-800); }

.units-section-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
}

.units-section-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    font-weight: 750;
    color: var(--p-surface-700);
}
.dark .units-section-title { color: var(--p-surface-200); }

.units-hint {
    font-size: 0.7rem;
    font-weight: 500;
    color: var(--p-surface-400);
}

.units-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    max-height: 400px;
    overflow-y: auto;
    padding-inline-end: 0.25rem;
}

.unit-card {
    padding: 1rem;
    border-radius: 0.875rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
    transition: all 0.2s ease;
}
.dark .unit-card {
    border-color: var(--p-surface-750);
    background: var(--p-surface-850);
}

.unit-card-base {
    border-color: var(--p-primary-200);
    background: var(--p-primary-50);
}
.dark .unit-card-base {
    border-color: rgba(var(--p-primary-500-rgb, 59, 130, 246), 0.25);
    background: rgba(var(--p-primary-500-rgb, 59, 130, 246), 0.06);
}

.unit-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
}

.unit-card-title {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.unit-number {
    font-size: 0.8rem;
    font-weight: 800;
    color: var(--p-surface-500);
}

.base-unit-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.15rem 0.5rem;
    border-radius: 9999px;
    font-size: 0.65rem;
    font-weight: 700;
    background: #ecfdf5;
    color: #059669;
    border: 1px solid #a7f3d0;
}
.dark .base-unit-badge {
    background: rgba(16, 185, 129, 0.1);
    color: #34d399;
    border-color: rgba(16, 185, 129, 0.25);
}

.unit-remove-btn {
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
.unit-remove-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.unit-remove-btn:not(:disabled):hover { background: #fee2e2; border-color: #fca5a5; }
.dark .unit-remove-btn {
    background: rgba(239, 68, 68, 0.08);
    border-color: rgba(239, 68, 68, 0.25);
    color: #fca5a5;
}

/* ─── Conversions Dialog ────────────────────────────────── */
.conv-product-card {
    padding: 1rem;
    border-radius: 0.75rem;
    background: var(--p-primary-50);
    border: 1px solid var(--p-primary-100);
}
.dark .conv-product-card {
    background: rgba(59, 130, 246, 0.08);
    border-color: rgba(59, 130, 246, 0.2);
}

.conv-product-name {
    font-size: 0.95rem;
    font-weight: 750;
    color: var(--p-surface-900);
    margin: 0 0 0.25rem;
}
.dark .conv-product-name { color: var(--p-surface-50); }

.conv-base-unit {
    font-size: 0.825rem;
    color: var(--p-surface-500);
    margin: 0;
}
.conv-base-unit strong {
    color: var(--p-primary-600);
}
.dark .conv-base-unit strong { color: var(--p-primary-400); }

.conv-section-title {
    font-size: 0.8rem;
    font-weight: 750;
    color: var(--p-surface-500);
    text-transform: uppercase;
    letter-spacing: 0.03em;
    padding-bottom: 0.375rem;
    border-bottom: 1px dashed var(--p-surface-200);
}
.dark .conv-section-title { border-color: var(--p-surface-750); }

.conv-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.conv-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    border-radius: 0.625rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-150);
    transition: background-color 0.15s;
}
.dark .conv-item {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
}

.conv-item-start {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.conv-unit-name {
    font-size: 0.875rem;
    font-weight: 700;
    color: var(--p-surface-800);
}
.dark .conv-unit-name { color: var(--p-surface-150); }

.conv-description {
    font-size: 0.8rem;
    font-weight: 500;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-surface-450);
}

/* ─── Detail Dialog ─────────────────────────────────────── */
.detail-header-card {
    padding: 1.125rem;
    border-radius: 0.875rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-150);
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

.detail-product-avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3rem;
    height: 3rem;
    border-radius: 0.75rem;
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    color: white;
    flex-shrink: 0;
}

.detail-product-info {
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    min-width: 0;
}

.detail-product-name {
    font-size: 1.1rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}
.dark .detail-product-name { color: var(--p-surface-50); }

.detail-meta-row {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    flex-wrap: wrap;
}

.detail-sku {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-size: 0.75rem;
    font-weight: 500;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-surface-400);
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

.detail-units-list {
    display: flex;
    flex-direction: column;
    gap: 0.625rem;
}

.detail-unit-card {
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    background: var(--p-surface-0);
    padding: 1rem;
    transition: all 0.2s ease;
}
.dark .detail-unit-card {
    background: var(--p-surface-850);
    border-color: var(--p-surface-750);
}

.detail-unit-base {
    border-inline-start: 3px solid var(--p-primary-500);
}

.detail-unit-header {
    margin-bottom: 0.625rem;
}

.detail-unit-name-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.detail-unit-name {
    font-size: 0.95rem;
    font-weight: 750;
    color: var(--p-surface-800);
}
.dark .detail-unit-name { color: var(--p-surface-100); }

.factor-chip {
    font-size: 0.675rem;
    font-weight: 600;
    padding: 0.15rem 0.5rem;
    border-radius: 0.375rem;
    background: var(--p-surface-100);
    color: var(--p-surface-500);
}
.dark .factor-chip {
    background: var(--p-surface-800);
    color: var(--p-surface-400);
}

.detail-barcode {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.75rem;
    font-weight: 500;
    font-family: 'JetBrains Mono', monospace;
    color: var(--p-surface-450);
    padding: 0.375rem 0.625rem;
    background: var(--p-surface-50);
    border-radius: 0.375rem;
    margin-bottom: 0.625rem;
}
.dark .detail-barcode {
    background: var(--p-surface-900);
}

.detail-prices-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.625rem;
}

.detail-price-box {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding: 0.625rem 0.75rem;
    border-radius: 0.625rem;
}

.detail-price-box.cost {
    background: var(--p-surface-50);
}
.dark .detail-price-box.cost { background: var(--p-surface-900); }

.detail-price-box.sell {
    background: var(--p-primary-50);
}
.dark .detail-price-box.sell { background: rgba(59, 130, 246, 0.08); }

.dpb-label {
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--p-surface-400);
}
.detail-price-box.sell .dpb-label {
    color: var(--p-primary-500);
}

.dpb-value {
    font-size: 0.95rem;
    font-weight: 850;
    color: var(--p-surface-800);
}
.dark .dpb-value { color: var(--p-surface-150); }
.detail-price-box.sell .dpb-value {
    color: var(--p-primary-700);
}
.dark .detail-price-box.sell .dpb-value { color: var(--p-primary-300); }

.dpb-value small {
    font-size: 0.65rem;
    font-weight: 600;
    opacity: 0.6;
}

/* ─── Manage Categories / Units Dialog ──────────────────── */
.manage-input-row {
    display: flex;
    align-items: flex-end;
    gap: 0.5rem;
}

.manage-list-wrap {
    border: 1px solid var(--p-surface-200);
    border-radius: 0.75rem;
    overflow: hidden;
    max-height: 300px;
    overflow-y: auto;
    margin-top: 0.75rem;
}
.dark .manage-list-wrap {
    border-color: var(--p-surface-750);
}

.manage-empty {
    padding: 2rem;
    text-align: center;
    font-size: 0.85rem;
    color: var(--p-surface-400);
    font-weight: 500;
}

.manage-list-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--p-surface-100);
    transition: background-color 0.15s ease;
}
.dark .manage-list-item { border-color: var(--p-surface-800); }
.manage-list-item:last-child { border-bottom: none; }
.manage-list-item:hover {
    background: var(--p-surface-50);
}
.dark .manage-list-item:hover { background: var(--p-surface-850); }

.manage-item-name {
    font-size: 0.875rem;
    font-weight: 650;
    color: var(--p-surface-800);
}
.dark .manage-item-name { color: var(--p-surface-150); }

.manage-item-actions {
    display: flex;
    gap: 0.375rem;
}

/* ─── Transitions ───────────────────────────────────────── */
.fade-slide-enter-active { animation: fadeSlide 0.3s ease; }
.fade-slide-leave-active { animation: fadeSlide 0.2s ease reverse; }

@keyframes fadeSlide {
    0% { opacity: 0; transform: translateY(-6px); }
    100% { opacity: 1; transform: translateY(0); }
}

:deep(.p-datatable-tbody > tr > td) {
    border-bottom: none !important;
}

/* ─── Status Filter & Cards ────────────────────────────── */
.stat-card.clickable {
    cursor: pointer;
}

.stat-card-active {
    border-color: var(--p-primary-500) !important;
    box-shadow: 0 0 0 2px rgba(59, 130, 246, 0.25) !important;
}
.stat-card-active .stat-accent {
    opacity: 1 !important;
}

.status-filter-wrap {
    min-width: 150px;
}

.status-filter-select {
    width: 100%;
}

.product-avatar.is-inactive {
    background: rgba(239, 68, 68, 0.1) !important;
    color: #ef4444 !important;
}

.status-toggle-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    padding: 0.35rem 0.75rem;
    border-radius: 9999px;
    font-size: 0.775rem;
    font-weight: 600;
    border: none;
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.status-toggle-btn.is-active {
    background: rgba(16, 185, 129, 0.12);
    color: #059669;
}
.status-toggle-btn.is-active:hover {
    background: rgba(16, 185, 129, 0.25);
}
.dark .status-toggle-btn.is-active {
    background: rgba(16, 185, 129, 0.2);
    color: #34d399;
}

.status-toggle-btn.is-inactive {
    background: rgba(239, 68, 68, 0.12);
    color: #dc2626;
}
.status-toggle-btn.is-inactive:hover {
    background: rgba(239, 68, 68, 0.25);
}
.dark .status-toggle-btn.is-inactive {
    background: rgba(239, 68, 68, 0.2);
    color: #f87171;
}

.status-toggle-field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1rem;
    border-radius: 0.75rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
    margin-bottom: 1rem;
}
.dark .status-toggle-field {
    border-color: var(--p-surface-750);
    background: var(--p-surface-850);
}

.status-chip-sm {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    padding: 0.25rem 0.6rem;
    border-radius: 9999px;
    font-size: 0.75rem;
    font-weight: 600;
}

.status-chip-sm.status-success {
    background: rgba(16, 185, 129, 0.15);
    color: #059669;
}
.dark .status-chip-sm.status-success {
    color: #34d399;
}

.status-chip-sm.status-danger {
    background: rgba(239, 68, 68, 0.15);
    color: #dc2626;
}
.dark .status-chip-sm.status-danger {
    color: #f87171;
}

/* ══════════════════════════════════════════════
   IMAGE UPLOAD DROPZONE & PREVIEW
   ══════════════════════════════════════════════ */
.image-upload-field {
    margin-bottom: 1rem;
}

.image-dropzone {
    border: 2px dashed var(--p-surface-300);
    background: var(--p-surface-50);
    border-radius: 0.875rem;
    padding: 1.25rem 1rem;
    text-align: center;
    cursor: pointer;
    transition: all 0.2s ease-in-out;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
}

.dark .image-dropzone {
    border-color: var(--p-surface-700);
    background: var(--p-surface-900);
}

.image-dropzone:hover,
.image-dropzone.is-dragging {
    border-color: var(--p-primary-color);
    background: rgba(59, 130, 246, 0.05);
    transform: translateY(-1px);
}

.dropzone-icon-wrap {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: rgba(59, 130, 246, 0.1);
    color: var(--p-primary-color);
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.2s ease;
}

.image-dropzone:hover .dropzone-icon-wrap {
    transform: scale(1.08);
}

.dropzone-text {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
}

.dropzone-title {
    font-size: 0.825rem;
    font-weight: 600;
    color: var(--p-surface-700);
}

.dark .dropzone-title {
    color: var(--p-surface-200);
}

.dropzone-subtitle {
    font-size: 0.72rem;
    color: var(--p-surface-400);
}

.image-preview-container {
    display: flex;
    justify-content: center;
}

.image-preview-box {
    position: relative;
    width: 100%;
    max-width: 260px;
    height: 140px;
    border-radius: 0.875rem;
    overflow: hidden;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-100);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.06);
}

.dark .image-preview-box {
    border-color: var(--p-surface-750);
    background: var(--p-surface-850);
}

.product-preview-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
}

.image-preview-actions {
    position: absolute;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    opacity: 0;
    transition: opacity 0.2s ease;
}

.image-preview-box:hover .image-preview-actions {
    opacity: 1;
}

.img-action-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.75rem;
    border-radius: 0.5rem;
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    border: none;
    transition: all 0.15s ease;
}

.img-change-btn {
    background: #ffffff;
    color: #1e293b;
}

.img-change-btn:hover {
    background: #f1f5f9;
}

.img-remove-btn {
    background: #ef4444;
    color: #ffffff;
}

.img-remove-btn:hover {
    background: #dc2626;
}

/* ─── SKU Field Styles ──────────────────────────────────── */
.sku-gen-btn {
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
.sku-gen-btn:hover {
    background: var(--p-primary-50);
    color: var(--p-primary-600);
}
.dark .sku-gen-btn:hover {
    background: rgba(59, 130, 246, 0.15);
    color: var(--p-primary-400);
}
.sku-input {
    padding-inline-end: 2.25rem !important;
}
.sku-icon-btn {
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
.sku-icon-btn:hover {
    color: var(--p-primary-500);
    background: var(--p-surface-100);
}
.dark .sku-icon-btn:hover {
    color: var(--p-primary-400);
    background: var(--p-surface-800);
}
</style>
