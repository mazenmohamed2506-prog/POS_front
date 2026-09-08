import { computed } from "vue";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { i18n } from "@/i18n";

/**
 * useBusinessContext — Composable مركزي لتكييف واجهة النظام حسب نوع النشاط واللغة
 * 
 * يقرأ businessType من tenantFeatures ويوفر مصطلحات وسلوك مخصص لكل نشاط بكلتا اللغتين (عربي / إنجليزي).
 */

// ─── Bilingual Terminology Maps ──────────────────────────────────────────────

const terminologyMaps = {
    ar: {
        products: {
            retail: {
                title: "إدارة المنتجات",
                subtitle: "عرض وإضافة وتعديل بيانات المنتجات والأسعار",
                productLabel: "المنتج",
                productsLabel: "المنتجات",
                addProduct: "إضافة منتج",
                editProduct: "تعديل المنتج",
                deleteProduct: "المنتج",
                categoryLabel: "الفئة",
                addCategory: "إضافة فئة جديدة",
                categoriesLabel: "إدارة الفئات",
                unitLabel: "الوحدة الأساسية",
                baseUnitName: "قطعة",
                searchPlaceholder: "بحث سريع عن المنتج، الباركود، أو الفئة...",
                totalLabel: "إجمالي المنتجات",
                activeLabel: "منتجات نشطة",
                inactiveLabel: "غير نشطة",
                incompleteLabel: "بيانات ناقصة",
                productDetails: "تفاصيل المنتج",
            },
            pharmacy: {
                title: "إدارة الأدوية",
                subtitle: "عرض وإضافة وتعديل بيانات الأدوية والأصناف الطبية",
                productLabel: "الدواء",
                productsLabel: "الأدوية",
                addProduct: "إضافة دواء",
                editProduct: "تعديل بيانات الدواء",
                deleteProduct: "الدواء",
                categoryLabel: "التصنيف الدوائي",
                addCategory: "إضافة تصنيف دوائي",
                categoriesLabel: "التصنيفات الدوائية",
                unitLabel: "الشكل الدوائي",
                baseUnitName: "شريط",
                searchPlaceholder: "بحث عن الدواء، المادة الفعالة، أو الباركود...",
                totalLabel: "إجمالي الأدوية",
                activeLabel: "أدوية متاحة",
                inactiveLabel: "غير متاحة",
                incompleteLabel: "بيانات ناقصة",
                productDetails: "تفاصيل الدواء",
            },
            furniture: {
                title: "إدارة الأثاث",
                subtitle: "عرض وإضافة وتعديل بيانات قطع الأثاث والأسعار",
                productLabel: "قطعة الأثاث",
                productsLabel: "الأثاث",
                addProduct: "إضافة قطعة أثاث",
                editProduct: "تعديل قطعة الأثاث",
                deleteProduct: "قطعة الأثاث",
                categoryLabel: "نوع الأثاث",
                addCategory: "إضافة نوع أثاث",
                categoriesLabel: "أنواع الأثاث",
                unitLabel: "الوحدة",
                baseUnitName: "قطعة",
                searchPlaceholder: "بحث عن قطعة الأثاث أو الكود...",
                totalLabel: "إجمالي القطع",
                activeLabel: "قطع نشطة",
                inactiveLabel: "غير نشطة",
                incompleteLabel: "بيانات ناقصة",
                productDetails: "تفاصيل القطعة",
            },
        },
        pos: {
            retail: {
                scanBarcode: "امسح الباركود أو ابحث عن منتج...",
                cartTitle: "سلة المشتريات",
                emptyCart: "السلة فارغة، اختر منتجات لإضافتها",
                invoiceTitle: "فاتورة بيع",
                quickProducts: "المنتجات السريعة",
                terminal: "نقطة البيع (الكاشير)",
            },
            pharmacy: {
                scanBarcode: "امسح الباركود أو ابحث عن دواء...",
                cartTitle: "أدوية الوصفة",
                emptyCart: "لم يتم إضافة أدوية بعد",
                invoiceTitle: "فاتورة صرف أدوية",
                quickProducts: "الأدوية السريعة",
                terminal: "منصة صرف الأدوية",
            },
            furniture: {
                scanBarcode: "ابحث عن قطعة أثاث أو الكود...",
                cartTitle: "سلة المشتريات",
                emptyCart: "السلة فارغة، اختر قطع لإضافتها",
                invoiceTitle: "فاتورة بيع أثاث",
                quickProducts: "القطع السريعة",
                terminal: "نقطة البيع",
            },
        },
        inventory: {
            retail: {
                title: "إدارة المخزون",
                subtitle: "متابعة الكميات، تواريخ الصلاحية والتشغيلات",
            },
            pharmacy: {
                title: "مخزون الأدوية",
                subtitle: "متابعة كميات الأدوية، تواريخ الصلاحية، والتشغيلات الدوائية",
            },
            furniture: {
                title: "مخزون الأثاث",
                subtitle: "متابعة كميات وأرصدة قطع الأثاث",
            },
        },
        purchases: {
            retail: {
                title: "فواتير المشتريات",
                addPurchase: "تسجيل فاتورة شراء جديدة",
                supplierLabel: "المورد",
                selectSupplier: "اختر المورد",
            },
            pharmacy: {
                title: "فواتير توريد الأدوية",
                addPurchase: "تسجيل فاتورة توريد أدوية",
                supplierLabel: "شركة الأدوية / الموزع",
                selectSupplier: "اختر شركة الأدوية",
            },
            furniture: {
                title: "فواتير مشتريات الأثاث",
                addPurchase: "تسجيل فاتورة شراء أثاث",
                supplierLabel: "المصنع / المورد",
                selectSupplier: "اختر المصنع أو المورد",
            },
        },
        suppliers: {
            retail: {
                title: "إدارة الموردين",
                subtitle: "بيانات الموردين والتواصل معهم",
                addSupplier: "إضافة مورد",
                supplierName: "اسم المورد",
            },
            pharmacy: {
                title: "شركات الأدوية والتوزيع",
                subtitle: "بيانات شركات الأدوية والموزعين المعتمدين",
                addSupplier: "إضافة شركة أدوية",
                supplierName: "اسم الشركة / الموزع",
            },
            furniture: {
                title: "المصانع والموردون",
                subtitle: "بيانات مصانع وموردي الأثاث",
                addSupplier: "إضافة مصنع / مورد",
                supplierName: "اسم المصنع / المورد",
            },
        },
        damages: {
            retail: {
                title: "التلفيات",
                subtitle: "تسجيل ومتابعة المنتجات التالفة",
                addDamage: "تسجيل تلف جديد",
            },
            pharmacy: {
                title: "أدوية تالفة ومنتهية الصلاحية",
                subtitle: "تسجيل ومتابعة الأدوية التالفة والمنتهية",
                addDamage: "تسجيل دواء تالف / منتهي",
            },
            furniture: {
                title: "تلفيات الأثاث",
                subtitle: "تسجيل ومتابعة قطع الأثاث التالفة",
                addDamage: "تسجيل تلف جديد",
            },
        },
        returns: {
            retail: {
                title: "المرتجعات",
                subtitle: "إدارة مرتجعات العملاء",
            },
            pharmacy: {
                title: "مرتجعات الأدوية",
                subtitle: "إدارة مرتجعات الأدوية من العملاء",
            },
            furniture: {
                title: "مرتجعات الأثاث",
                subtitle: "إدارة مرتجعات قطع الأثاث",
            },
        },
        stockCount: {
            retail: {
                title: "الجرد",
                subtitle: "عمليات الجرد ومطابقة الأرصدة",
            },
            pharmacy: {
                title: "جرد الأدوية",
                subtitle: "عمليات جرد الأدوية ومطابقة الأرصدة الدوائية",
            },
            furniture: {
                title: "جرد الأثاث",
                subtitle: "عمليات جرد قطع الأثاث ومطابقة الأرصدة",
            },
        },
        dashboard: {
            retail: {
                topSellingTitle: "أكثر المنتجات مبيعاً",
                lowStockTitle: "منتجات على وشك النفاد",
            },
            pharmacy: {
                topSellingTitle: "أكثر الأدوية صرفاً",
                lowStockTitle: "أدوية على وشك النفاد",
            },
            furniture: {
                topSellingTitle: "أكثر القطع مبيعاً",
                lowStockTitle: "قطع على وشك النفاد",
            },
        },
        nav: {
            retail: {
                salesGroup: "عمليات البيع والمخازن",
                products: "المنتجات",
                inventory: "المخزون",
                purchases: "المشتريات",
                suppliers: "الموردون",
                returns: "المرتجعات",
                stockCount: "الجرد",
                damages: "التلفيات",
                shortages: "كشكول النواقص",
                supplierReturns: "مرتجعات الموردين",
            },
            pharmacy: {
                salesGroup: "صرف الأدوية والمخازن",
                products: "الأدوية",
                inventory: "مخزون الأدوية",
                purchases: "توريد الأدوية",
                suppliers: "شركات الأدوية",
                returns: "مرتجعات الأدوية",
                stockCount: "جرد الأدوية",
                damages: "أدوية تالفة",
                shortages: "كشكول النواقص",
                supplierReturns: "مرتجعات شركات الأدوية",
            },
            furniture: {
                salesGroup: "المبيعات والمخازن",
                products: "الأثاث",
                inventory: "مخزون الأثاث",
                purchases: "المشتريات",
                suppliers: "المصانع والموردون",
                returns: "المرتجعات",
                stockCount: "جرد الأثاث",
                damages: "التلفيات",
                shortages: "نواقص الأثاث",
                supplierReturns: "مرتجعات المصانع",
            },
        },
    },
    en: {
        products: {
            retail: {
                title: "Products Management",
                subtitle: "View, create and update catalog products and pricing",
                productLabel: "Product",
                productsLabel: "Products",
                addProduct: "Add Product",
                editProduct: "Edit Product",
                deleteProduct: "Product",
                categoryLabel: "Category",
                addCategory: "Add Category",
                categoriesLabel: "Categories",
                unitLabel: "Base Unit",
                baseUnitName: "Piece",
                searchPlaceholder: "Search products by name, barcode, SKU...",
                totalLabel: "Total Products",
                activeLabel: "Active Products",
                inactiveLabel: "Inactive",
                incompleteLabel: "Incomplete",
                productDetails: "Product Details",
            },
            pharmacy: {
                title: "Medications Management",
                subtitle: "View, create and update medications and pharmaceutical products",
                productLabel: "Medication",
                productsLabel: "Medications",
                addProduct: "Add Medication",
                editProduct: "Edit Medication",
                deleteProduct: "Medication",
                categoryLabel: "Therapeutic Class",
                addCategory: "Add Class",
                categoriesLabel: "Therapeutic Classes",
                unitLabel: "Dosage Form",
                baseUnitName: "Strip",
                searchPlaceholder: "Search medication, active ingredient or barcode...",
                totalLabel: "Total Medications",
                activeLabel: "Available",
                inactiveLabel: "Unavailable",
                incompleteLabel: "Incomplete",
                productDetails: "Medication Details",
            },
            furniture: {
                title: "Furniture Management",
                subtitle: "View, create and update furniture items and pricing",
                productLabel: "Furniture Item",
                productsLabel: "Furniture",
                addProduct: "Add Furniture Item",
                editProduct: "Edit Furniture Item",
                deleteProduct: "Furniture Item",
                categoryLabel: "Furniture Type",
                addCategory: "Add Type",
                categoriesLabel: "Furniture Types",
                unitLabel: "Unit",
                baseUnitName: "Piece",
                searchPlaceholder: "Search furniture by name or code...",
                totalLabel: "Total Items",
                activeLabel: "Active Items",
                inactiveLabel: "Inactive",
                incompleteLabel: "Incomplete",
                productDetails: "Item Details",
            },
        },
        pos: {
            retail: {
                scanBarcode: "Scan barcode or search products...",
                cartTitle: "Shopping Cart",
                emptyCart: "Cart is empty, select items to add",
                invoiceTitle: "Sales Receipt",
                quickProducts: "Quick Items",
                terminal: "Point of Sale (POS)",
            },
            pharmacy: {
                scanBarcode: "Scan barcode or search medication...",
                cartTitle: "Prescription Items",
                emptyCart: "No medications added yet",
                invoiceTitle: "Dispensing Invoice",
                quickProducts: "Quick Medications",
                terminal: "Dispensing Terminal",
            },
            furniture: {
                scanBarcode: "Search furniture item or code...",
                cartTitle: "Shopping Cart",
                emptyCart: "Cart is empty, select items to add",
                invoiceTitle: "Furniture Invoice",
                quickProducts: "Quick Items",
                terminal: "Point of Sale",
            },
        },
        inventory: {
            retail: {
                title: "Inventory Management",
                subtitle: "Track stock quantities, expiration dates, and batches",
            },
            pharmacy: {
                title: "Medications Stock",
                subtitle: "Track medication inventory, batches, and expiration dates",
            },
            furniture: {
                title: "Furniture Stock",
                subtitle: "Track furniture inventory and stock levels",
            },
        },
        purchases: {
            retail: {
                title: "Purchase Invoices",
                addPurchase: "New Purchase Invoice",
                supplierLabel: "Supplier",
                selectSupplier: "Select Supplier",
            },
            pharmacy: {
                title: "Pharmaceutical Purchases",
                addPurchase: "New Drug Purchase Invoice",
                supplierLabel: "Pharma Company / Distributor",
                selectSupplier: "Select Pharma Company",
            },
            furniture: {
                title: "Furniture Purchases",
                addPurchase: "New Furniture Purchase Invoice",
                supplierLabel: "Manufacturer / Supplier",
                selectSupplier: "Select Manufacturer",
            },
        },
        suppliers: {
            retail: {
                title: "Suppliers Management",
                subtitle: "Supplier directory and communication",
                addSupplier: "Add Supplier",
                supplierName: "Supplier Name",
            },
            pharmacy: {
                title: "Pharma Companies & Distributors",
                subtitle: "Authorized pharmaceutical distributors and vendors",
                addSupplier: "Add Pharma Company",
                supplierName: "Company / Distributor Name",
            },
            furniture: {
                title: "Manufacturers & Suppliers",
                subtitle: "Furniture manufacturers and raw material suppliers",
                addSupplier: "Add Manufacturer",
                supplierName: "Manufacturer Name",
            },
        },
        damages: {
            retail: {
                title: "Damages & Losses",
                subtitle: "Track and log damaged goods",
                addDamage: "Record Damage",
            },
            pharmacy: {
                title: "Damaged & Expired Drugs",
                subtitle: "Track and log damaged or expired medications",
                addDamage: "Record Expired/Damaged",
            },
            furniture: {
                title: "Furniture Damages",
                subtitle: "Track and log damaged furniture items",
                addDamage: "Record Damage",
            },
        },
        returns: {
            retail: {
                title: "Returns Management",
                subtitle: "Manage customer returns and refunds",
            },
            pharmacy: {
                title: "Medication Returns",
                subtitle: "Manage returned medications and exchanges",
            },
            furniture: {
                title: "Furniture Returns",
                subtitle: "Manage furniture returns and warranty claims",
            },
        },
        stockCount: {
            retail: {
                title: "Stock Count",
                subtitle: "Physical inventory reconciliation and audits",
            },
            pharmacy: {
                title: "Medication Count",
                subtitle: "Pharmaceutical stock audit and reconciliation",
            },
            furniture: {
                title: "Furniture Count",
                subtitle: "Furniture stock count and inventory audits",
            },
        },
        dashboard: {
            retail: {
                topSellingTitle: "Top Selling Products",
                lowStockTitle: "Low Stock Products",
            },
            pharmacy: {
                topSellingTitle: "Top Dispensed Medications",
                lowStockTitle: "Medications Low in Stock",
            },
            furniture: {
                topSellingTitle: "Top Selling Items",
                lowStockTitle: "Furniture Low in Stock",
            },
        },
        nav: {
            retail: {
                salesGroup: "Sales & Inventory",
                products: "Products",
                inventory: "Inventory",
                purchases: "Purchases",
                suppliers: "Suppliers",
                returns: "Returns",
                stockCount: "Stock Count",
                damages: "Damages",
                shortages: "Want Book / Shortages",
                supplierReturns: "Vendor Returns",
            },
            pharmacy: {
                salesGroup: "Dispensing & Stock",
                products: "Medications",
                inventory: "Medications Stock",
                purchases: "Drug Purchases",
                suppliers: "Pharma Companies",
                returns: "Drug Returns",
                stockCount: "Drug Count",
                damages: "Expired/Damaged",
                shortages: "Want Book",
                supplierReturns: "Vendor Returns",
            },
            furniture: {
                salesGroup: "Sales & Inventory",
                products: "Furniture",
                inventory: "Furniture Stock",
                purchases: "Purchases",
                suppliers: "Manufacturers",
                returns: "Returns",
                stockCount: "Stock Count",
                damages: "Damages",
                shortages: "Shortages",
                supplierReturns: "Vendor Returns",
            },
        },
    },
};

// ─── Pharmacy Extra Fields Config ────────────────────────────────────────────

const pharmacyExtraFieldsAr = [
    { key: "activeIngredient", label: "المادة الفعالة", placeholder: "مثل: Paracetamol", required: true, type: "text" },
    { key: "strength", label: "التركيز", placeholder: "مثل: 500mg", required: true, type: "text" },
    { key: "dosageForm", label: "الشكل الدوائي", placeholder: "اختر الشكل الدوائي", required: true, type: "select",
      options: ["أقراص", "كبسولات", "شراب", "حقن", "كريم / مرهم", "قطرة", "لبوس", "بخاخ", "أكياس فوار", "محلول", "جل", "لاصقة", "أخرى"]
    },
    { key: "manufacturer", label: "الشركة المصنعة", placeholder: "مثل: آمون، فاركو، نوفارتس", required: false, type: "text" },
    { key: "controlLevel", label: "مستوى الرقابة على الدواء", required: true, type: "select",
      options: [
          { label: "محتاج روشتة إجباريًا (دواء جدول/مخدر) 🔒", value: "PrescriptionBound" },
          { label: "سقف أمان عام (بحد أقصى للكمية)", value: "GeneralCeiling" },
          { label: "عادي (بدون قيود OTC)", value: "None" }
      ],
      defaultValue: "PrescriptionBound"
    },
    { key: "maxDispenseQuantity", label: "الحد الأقصى المسموح به في العملية الواحدة", required: false, type: "number", dependsOn: { field: "controlLevel", value: "GeneralCeiling" } },
    { key: "warnings", label: "تحذيرات وموانع الاستعمال", placeholder: "تفاعلات دوائية، حساسية، موانع...", required: false, type: "textarea" },
];

const pharmacyExtraFieldsEn = [
    { key: "activeIngredient", label: "Active Ingredient", placeholder: "e.g. Paracetamol", required: true, type: "text" },
    { key: "strength", label: "Strength", placeholder: "e.g. 500mg", required: true, type: "text" },
    { key: "dosageForm", label: "Dosage Form", placeholder: "Select dosage form", required: true, type: "select",
      options: ["Tablets", "Capsules", "Syrup", "Injection", "Cream / Ointment", "Drops", "Suppository", "Spray", "Effervescent Sachets", "Solution", "Gel", "Patch", "Other"]
    },
    { key: "manufacturer", label: "Manufacturer", placeholder: "e.g. GSK, Novartis, Pfizer", required: false, type: "text" },
    { key: "controlLevel", label: "Controlled Level", required: true, type: "select",
      options: [
          { label: "Mandatory Prescription (Schedule / Narcotic) 🔒", value: "PrescriptionBound" },
          { label: "General Safety Ceiling (Max quantity limit)", value: "GeneralCeiling" },
          { label: "Standard OTC (No restriction)", value: "None" }
      ],
      defaultValue: "PrescriptionBound"
    },
    { key: "maxDispenseQuantity", label: "Max Allowed Quantity per Sale", required: false, type: "number", dependsOn: { field: "controlLevel", value: "GeneralCeiling" } },
    { key: "warnings", label: "Warnings & Contraindications", placeholder: "Drug interactions, allergy warnings...", required: false, type: "textarea" },
];

// ─── SKU Keywords ────────────────────────────────────────────────────────────

const skuKeywordMaps = {
    retail: {
        'شيبسي': 'CHIP', 'شيبس': 'CHIP', 'كرانشي': 'CRNC', 'دوريتوس': 'DOR',
        'بيبسي': 'PEPS', 'كوكاكولا': 'COLA', 'كولا': 'COLA', 'سبرايت': 'SPRT',
        'فانتا': 'FANT', 'شاي': 'TEA', 'قهوة': 'COF', 'بن': 'COF', 'نسكافيه': 'NESC',
        'سكر': 'SUGR', 'ملح': 'SALT', 'أرز': 'RICE', 'زيت': 'OIL', 'صابون': 'SOAP',
        'مكرونة': 'PAST', 'جبنة': 'CHES', 'لبن': 'MILK', 'حليب': 'MILK',
    },
    pharmacy: {
        'باراسيتامول': 'PARA', 'أموكسيسيلين': 'AMOX', 'إيبوبروفين': 'IBUP',
        'أوجمنتين': 'AUGM', 'فلاجيل': 'FLAG', 'بروفين': 'BRUF', 'كتافلام': 'CTFM',
        'أنتينال': 'ANTN', 'سيتال': 'CETL', 'كونجيستال': 'CONG', 'فيتامين': 'VITM',
        'أوميبرازول': 'OMEP', 'أملوديبين': 'AMLD', 'ميتفورمين': 'METF',
        'أسبرين': 'ASPR', 'لوسارتان': 'LOSR', 'أتورفاستاتين': 'ATOR',
        'كلاريثروميسين': 'CLAR', 'سيفترياكسون': 'CEFT', 'ديكلوفيناك': 'DICL',
    },
    furniture: {
        'كرسي': 'CHAR', 'طاولة': 'TABL', 'مكتب': 'DESK', 'سرير': 'BED',
        'دولاب': 'WRDB', 'كنبة': 'SOFA', 'مرتبة': 'MATR', 'رف': 'SHLF',
        'خزانة': 'CBNT', 'طقم': 'SET', 'بوفيه': 'BFET',
    },
};

// ─── Sample Excel Data ───────────────────────────────────────────────────────

const sampleExcelMaps = {
    ar: {
        retail: [
            { "اسم المنتج": "بيبسي 330 مل", "الفئة": "مشروبات", "سعر البيع": 15.00, "سعر الشراء": 11.50, "الباركود": "622100123456", "كود المنتج SKU": "BEV-001", "اسم الوحدة": "علبة", "معامل التحويل": 1 },
            { "اسم المنتج": "شيبسي بالجبنة 50 جم", "الفئة": "سناكس", "سعر البيع": 10.00, "سعر الشراء": 7.50, "الباركود": "622100654321", "كود المنتج SKU": "SNK-001", "اسم الوحدة": "كيس", "معامل التحويل": 1 },
        ],
        pharmacy: [
            { "اسم الدواء": "بانادول أقراص 500 مجم", "التصنيف الدوائي": "مسكنات", "سعر البيع": 25.00, "سعر الشراء": 18.00, "الباركود": "6221001234567", "كود SKU": "PARA-001", "اسم الوحدة": "علبة", "معامل التحويل": 1, "مستوى الرقابة (None / GeneralCeiling / PrescriptionBound)": "None", "سقف أمان الكمية": "", "المادة الفعالة": "Paracetamol", "التركيز": "500mg", "الشكل الدوائي": "أقراص", "الشركة المصنعة": "GSK" },
            { "اسم الدواء": "كونجستال أقراص", "التصنيف الدوائي": "أدوية برد", "سعر البيع": 35.00, "سعر الشراء": 26.00, "الباركود": "6221009876543", "كود SKU": "CONG-001", "اسم الوحدة": "علبة", "معامل التحويل": 1, "مستوى الرقابة (None / GeneralCeiling / PrescriptionBound)": "GeneralCeiling", "سقف أمان الكمية": 2, "المادة الفعالة": "Paracetamol/Pseudoephedrine", "التركيز": "500mg/30mg", "الشكل الدوائي": "أقراص", "الشركة المصنعة": "Sigma" },
            { "اسم الدواء": "أوجمنتين شراب 457", "التصنيف الدوائي": "مضاد حيوي", "سعر البيع": 85.00, "سعر الشراء": 62.00, "الباركود": "6221007654321", "كود SKU": "AUGM-001", "اسم الوحدة": "زجاجة", "معامل التحويل": 1, "مستوى الرقابة (None / GeneralCeiling / PrescriptionBound)": "PrescriptionBound", "سقف أمان الكمية": "", "المادة الفعالة": "Amoxicillin/Clavulanate", "التركيز": "457mg/5ml", "الشكل الدوائي": "شراب", "الشركة المصنعة": "GSK" },
        ],
        furniture: [
            { "اسم القطعة": "كرسي مكتب دوار", "نوع الأثاث": "كراسي", "سعر البيع": 2500.00, "سعر الشراء": 1800.00, "الباركود": "622100111111", "كود SKU": "CHAR-001", "اسم الوحدة": "قطعة", "معامل التحويل": 1 },
        ],
    },
    en: {
        retail: [
            { "Product Name": "Pepsi 330ml", "Category": "Beverages", "Selling Price": 15.00, "Cost Price": 11.50, "Barcode": "622100123456", "SKU Code": "BEV-001", "Unit Name": "Can", "Conversion Factor": 1 },
            { "Product Name": "Cheese Chips 50g", "Category": "Snacks", "Selling Price": 10.00, "Cost Price": 7.50, "Barcode": "622100654321", "SKU Code": "SNK-001", "Unit Name": "Bag", "Conversion Factor": 1 },
        ],
        pharmacy: [
            { "Medication Name": "Panadol 500mg Tablets", "Category": "Analgesics", "Selling Price": 25.00, "Cost Price": 18.00, "Barcode": "6221001234567", "SKU": "PARA-001", "Unit": "Box", "Conversion Factor": 1, "Control Level": "None", "Active Ingredient": "Paracetamol", "Strength": "500mg", "Dosage Form": "Tablets", "Manufacturer": "GSK" },
        ],
        furniture: [
            { "Item Name": "Swivel Office Chair", "Category": "Chairs", "Selling Price": 2500.00, "Cost Price": 1800.00, "Barcode": "622100111111", "SKU": "CHAR-001", "Unit": "Piece", "Conversion Factor": 1 },
        ],
    }
};

// ─── Composable ──────────────────────────────────────────────────────────────

let contextInstance = null;

export function resetBusinessContext() {
    contextInstance = null;
}

export function useBusinessContext() {
    if (contextInstance) return contextInstance;

    const posStore = usePosStore();

    const currentLocale = computed(() => i18n.global.locale.value || "ar");

    const businessType = computed(() => {
        const raw = (
            posStore.tenantFeatures?.businessType ||
            posStore.tenantFeatures?.BusinessType ||
            posStore.businessType ||
            ""
        ).toLowerCase().trim();

        // 1. Explicit retail / supermarket indicators always take priority
        if (
            raw.includes("supermarket") ||
            raw.includes("ماركت") ||
            raw.includes("بقالة") ||
            raw.includes("تجزئة") ||
            raw === "retail"
        ) {
            return "retail";
        }

        // 2. Explicit furniture indicators
        if (
            raw === "furniture" ||
            raw === "أثاث" ||
            raw === "اثاث" ||
            raw.includes("أثاث") ||
            raw.includes("اثاث")
        ) {
            return "furniture";
        }

        // 3. Explicit restaurant indicators
        if (
            raw === "restaurant" ||
            raw === "مطعم" ||
            raw.includes("مطعم") ||
            raw.includes("كافيه") ||
            posStore.hasFeature("tablesManagement")
        ) {
            return "restaurant";
        }

        // 4. Pharmacy indicators
        if (
            raw === "pharmacy" ||
            raw === "صيدلية" ||
            raw.includes("صيدل") ||
            posStore.hasFeature("prescriptions")
        ) {
            return "pharmacy";
        }

        return "retail";
    });

    const isPharmacy = computed(() => businessType.value === "pharmacy");
    const isFurniture = computed(() => businessType.value === "furniture");
    const isRestaurant = computed(() => {
        const raw = (posStore.tenantFeatures?.businessType || posStore.tenantFeatures?.BusinessType || "").toLowerCase().trim();
        return raw === "restaurant" || raw === "مطعم" || raw.includes("مطعم") || raw.includes("كافيه") || posStore.hasFeature("tablesManagement");
    });
    const isSupermarket = computed(() => {
        const raw = (posStore.tenantFeatures?.businessType || posStore.tenantFeatures?.BusinessType || "").toLowerCase().trim();
        return raw.includes("supermarket") || raw.includes("ماركت") || raw.includes("grocery") || raw.includes("بقالة") || (!isPharmacy.value && !isFurniture.value && !isRestaurant.value);
    });
    const isRetail = computed(() => !isPharmacy.value && !isFurniture.value && !isRestaurant.value);

    /**
     * Get labels for a specific section
     * @param {string} section - Section key (products, pos, inventory, etc.)
     * @returns {object} Labels for the current business type and active locale
     */
    const getLabels = (section) => {
        return computed(() => {
            const lang = currentLocale.value === "en" ? "en" : "ar";
            const langMap = terminologyMaps[lang] || terminologyMaps.ar;
            const sectionMap = langMap[section] || terminologyMaps.ar[section];
            if (!sectionMap) return {};
            return sectionMap[businessType.value] || sectionMap.retail || {};
        });
    };

    // Pre-computed section labels
    const productLabels = getLabels("products");
    const posLabels = getLabels("pos");
    const inventoryLabels = getLabels("inventory");
    const purchaseLabels = getLabels("purchases");
    const supplierLabels = getLabels("suppliers");
    const damageLabels = getLabels("damages");
    const returnLabels = getLabels("returns");
    const stockCountLabels = getLabels("stockCount");
    const dashboardLabels = getLabels("dashboard");
    const navLabels = getLabels("nav");

    // Extra fields for product form (pharmacy only)
    const extraFields = computed(() => {
        if (!isPharmacy.value) return [];
        return currentLocale.value === "en" ? pharmacyExtraFieldsEn : pharmacyExtraFieldsAr;
    });

    // SKU keywords for current business type
    const skuKeywords = computed(() => {
        return skuKeywordMaps[businessType.value] || skuKeywordMaps.retail;
    });

    // Sample Excel data for current business type
    const sampleExcelData = computed(() => {
        const lang = currentLocale.value === "en" ? "en" : "ar";
        const langMap = sampleExcelMaps[lang] || sampleExcelMaps.ar;
        return langMap[businessType.value] || langMap.retail;
    });

    // ── Feature Flags from TenantFeatures (Direct from API) ──
    const hasFeature = (name) => posStore.hasFeature(name);

    const features = computed(() => {
        return {
            hasPrescriptions: hasFeature("prescriptions"),
            hasControlledSubstances: hasFeature("controlledSubstances"),
            hasPatientProfiles: hasFeature("patientProfiles"),
            hasDrugRecalls: hasFeature("drugRecalls"),
            hasExpirationDates: hasFeature("expirationDates"),
            hasInventoryTracking: hasFeature("inventoryTracking"),
            hasAppointments: hasFeature("appointments"),
            hasTablesManagement: hasFeature("tablesManagement"),
            hasPayroll: hasFeature("payroll"),
            hasDamages: hasFeature("damages"),
            hasStockCount: hasFeature("stockCount"),
            hasReceivables: hasFeature("receivables"),
            hasExpenses: hasFeature("expenses"),
            hasSuppliers: hasFeature("suppliers"),
            hasPurchases: hasFeature("purchases"),
            hasReturns: hasFeature("returns"),
            hasShifts: hasFeature("shifts"),
            hasReports: hasFeature("reports"),
        };
    });

    contextInstance = {
        // Business Type & Context
        businessType,
        isPharmacy,
        isFurniture,
        isRestaurant,
        isSupermarket,
        isRetail,

        // Feature Flags & Access Control
        features,
        hasFeature,

        // Section Labels (Terminology - Bilingual)
        productLabels,
        posLabels,
        inventoryLabels,
        purchaseLabels,
        supplierLabels,
        damageLabels,
        returnLabels,
        stockCountLabels,
        dashboardLabels,
        navLabels,

        // Generic getter
        getLabels,

        // Extra configs
        extraFields,
        skuKeywords,
        sampleExcelData,
    };

    return contextInstance;
}
