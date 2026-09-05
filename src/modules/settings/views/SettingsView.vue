<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useToastStore } from "@/stores/base/toastStore";
import { useConfirmStore } from "@/stores/base/confirmStore";
import { Settings, Save, RefreshCw, AlertTriangle, HelpCircle, Printer, Wifi, WifiOff, Zap, FileText, ShieldCheck, Lock, Globe, Server, CheckCircle2 } from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import QZService from "@/utilities/qzService";
import { useEInvoiceStore } from "@/modules/sales/stores/eInvoiceStore";

const { t, locale } = useI18n();
const posStore = usePosStore();
const toastStore = useToastStore();
const confirmStore = useConfirmStore();

const getFormValues = () => {
    const s = posStore.settings || {};
    return {
        storeName: s.storeName || "",
        phone: s.phone || "",
        taxRate: s.taxRate !== undefined ? s.taxRate : 0,
        address: s.address || "",
        paperSize: s.paperSize || "80mm",
        receiptHeader: s.receiptHeader || "",
        receiptFooter: s.receiptFooter || "",
        ...s
    };
};

const form = ref(getFormValues());
const saved = ref(false);
const resetSuccess = ref(false);

// QZ Tray Status & State
const qzConnected = ref(false);
const qzPrinters = ref([]);
const isQzTestingConnection = ref(false);
const isQzTestingPrint = ref(false);
const isQzTestingPulse = ref(false);

const checkQZConnection = async () => {
    isQzTestingConnection.value = true;
    try {
        const connected = await QZService.connect();
        qzConnected.value = !!connected;
        if (connected) {
            const list = await QZService.getPrinters();
            qzPrinters.value = Array.isArray(list) ? list : [];
            // Fallback default printer assignment if none selected
            if (qzPrinters.value.length > 0 && (!posStore.qzPrinterName || !qzPrinters.value.includes(posStore.qzPrinterName))) {
                posStore.qzPrinterName = qzPrinters.value[0];
            }
        } else {
            qzPrinters.value = [];
        }
    } catch (e) {
        console.warn("QZ connection check error:", e);
        qzConnected.value = false;
        qzPrinters.value = [];
    } finally {
        isQzTestingConnection.value = false;
    }
};

watch(() => posStore.useQZTray, (enabled) => {
    if (enabled && !qzConnected.value) {
        checkQZConnection();
    }
});

const handleTestPrint = async () => {
    if (!posStore.qzPrinterName) {
        toastStore.addWarningToast("الرجاء اختيار طابعة أولاً");
        return;
    }
    isQzTestingPrint.value = true;
    try {
        const dummyOrder = {
            orderNumber: "TEST-0001",
            date: new Date().toISOString(),
            items: [
                { name: "صنف تجريبي 1 - قز تراي", qty: 2, price: 15.00, total: 30.00 },
                { name: "صنف تجريبي 2 - اختبار نبضة الدرج", qty: 1, price: 45.00, total: 45.00 }
            ],
            subtotal: 75.00,
            discount: 5.00,
            tax: 9.80,
            total: 79.80,
            paymentMethod: "cash"
        };
        const htmlContent = QZService.generateReceiptHTML(dummyOrder, posStore.settings || {});
        await QZService.printReceipt(posStore.qzPrinterName, htmlContent, false);
        toastStore.addSuccessToast("تم إرسال أمر الطباعة التجريبي بنجاح");
    } catch (err) {
        console.error(err);
        toastStore.addErrorToast("فشلت طباعة الإيصال التجريبي: " + (err.message || err));
    } finally {
        isQzTestingPrint.value = false;
    }
};

const handleTestPulse = async () => {
    if (!posStore.qzPrinterName) {
        toastStore.addWarningToast("الرجاء اختيار طابعة أولاً");
        return;
    }
    isQzTestingPulse.value = true;
    try {
        await QZService.kickDrawer(posStore.qzPrinterName, 2);
        toastStore.addSuccessToast("تم إرسال نبضة فتح درج النقدية");
    } catch (err) {
        console.error(err);
        toastStore.addErrorToast("فشل إرسال نبضة درج النقدية: " + (err.message || err));
    } finally {
        isQzTestingPulse.value = false;
    }
};

// ── Help Drawer ──
const showHelp = ref(false);
const settingsHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'تهيأة الإعدادات العامة للمتجر' : 'General Store & Invoice Settings',
            icon: Settings,
            color: 'rgba(37, 99, 235, 0.12)',
            iconColor: '#2563eb',
            steps: [
                {
                    title: isAr ? 'بيانات المنشأة والترويس' : 'Company Info & Receipt Header',
                    desc: isAr ? 'أدخل اسم المتجر، العنوان، الرقم الضريبي، ورقم الهاتف لظهورها آلياً على الفواتير المطبوعة.' : 'Set store name, address, tax ID, and phone number to auto-appear on printed receipts.'
                },
                {
                    title: isAr ? 'العملة والضريبة وتذييل الفاتورة' : 'Currency, VAT & Footer Notes',
                    desc: isAr ? 'تحديد رمز العملة، نسبة ضريبة القيمة المضافة (VAT)، ونصوص الشكر وسياسات الاستبدال أسفل الفاتورة.' : 'Set store currency, VAT percentage, and return policy / thank-you footer notices.'
                }
            ]
        },
        {
            title: isAr ? 'الطباعة الحرارية الصامتة (QZ Tray)' : 'Silent Thermal Printing (QZ Tray)',
            icon: Printer,
            color: 'rgba(245, 158, 11, 0.12)',
            iconColor: '#f59e0b',
            steps: [
                {
                    title: isAr ? 'تفعيل الطباعة المباشرة' : 'Direct Silent Printing',
                    desc: isAr ? 'تفعيل QZ Tray يتيح الطباعة الفورية بدون نوافذ معاينة المتصفح في أجزاء من الثانية.' : 'Enabling QZ Tray skips browser print dialogues and sends jobs directly to 80mm ESC/POS hardware.'
                },
                {
                    title: isAr ? 'اختيار الطابعة والدرج التلقائي' : 'Select Printer & Auto Drawer-Kick',
                    desc: isAr ? 'اختر الطابعة المتصلة وفعل نبضة فتح درج النقدية التلقائي عند تأكيد كل عملية بيع.' : 'Pick your thermal printer from the live list and enable pulse kick for automatic cash drawer opening.'
                }
            ]
        }
    ];
});

const settingsHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'الطباعة عبر QZ Tray لا تفتح نوافذ معاينة المتصفح المزعجة وتتم في أجزاء من الثانية.',
        'تأكد من توصيل كابل USB أو كابل الشبكة بالطابعة وتثبيت التعريف الرسمي لها.',
        'يمكنك تخصيص ترويسة وتذييل الفاتورة بأي نص أو شروط ترغب بها.'
    ] : [
        'QZ Tray silent thermal printing eliminates browser popups and prints in milliseconds.',
        'Ensure the ESC/POS printer is plugged in via USB/LAN and recognized by your operating system.',
        'Customize receipt headers, tax numbers, and footer disclaimers anytime.'
    ];
});

// ─── E-Invoice & E-Receipt (ETA) Configuration ──────────────────────────────
const eInvoiceStore = useEInvoiceStore();
const eInvoiceForm = ref({
    isEnabled: false,
    taxRegistrationNumber: "",
    companyTaxName: "",
    branchCode: "0",
    activityCode: "",
    clientId: "",
    clientSecret: "",
    posSerialNumber: "",
    posPresharedKey: "",
    posOsVersion: "Windows",
    posModelFramework: "POS-V1",
    environment: "Sandbox"
});
const eInvoiceSaved = ref(false);

onMounted(async () => {
    try {
        await posStore.fetchSettings();
    } catch (e) {
        console.warn("fetchSettings failed on mount:", e);
    }
    form.value = getFormValues();
    if (posStore.useQZTray) {
        checkQZConnection();
    }

    try {
        const c = await eInvoiceStore.fetchConfiguration();
        if (c) {
            eInvoiceForm.value = {
                isEnabled: c.isEnabled || false,
                taxRegistrationNumber: c.taxRegistrationNumber || "",
                companyTaxName: c.companyTaxName || "",
                branchCode: c.branchCode || "0",
                activityCode: c.activityCode || "",
                clientId: c.clientId || "",
                clientSecret: "",
                posSerialNumber: c.posSerialNumber || "",
                posPresharedKey: "",
                posOsVersion: c.posOsVersion || "Windows",
                posModelFramework: c.posModelFramework || "POS-V1",
                environment: c.environment || "Sandbox"
            };
        }
    } catch (e) {
        console.warn("fetchConfiguration failed on mount:", e);
    }
});

const handleSave = async () => {
    try {
        await posStore.updateSettings(form.value);
        saved.value = true;
        setTimeout(() => (saved.value = false), 2000);
    } catch (err) {
        console.error("Save settings error:", err);
    }
};

const handleSaveEInvoice = async () => {
    try {
        const res = await eInvoiceStore.updateConfiguration(eInvoiceForm.value);
        if (res.success) {
            eInvoiceSaved.value = true;
            toastStore.addSuccessToast("تم حفظ إعدادات الفاتورة والإيصال الإلكتروني بنجاح");
            setTimeout(() => (eInvoiceSaved.value = false), 2500);
        } else {
            toastStore.addErrorToast(res.message || "حدث خطأ أثناء الحفظ");
        }
    } catch (err) {
        console.error("Save e-invoice error:", err);
        toastStore.addErrorToast("فشل حفظ إعدادات الفاتورة الإلكترونية");
    }
};

const handleReset = () => {
    confirmStore.open({
        title: "استعادة الإعدادات الافتراضية",
        message: t('settings.resetConfirm') || "هل أنت متأكد من رغبتك في استعادة الإعدادات الافتراضية؟",
        confirmText: "استعادة",
        isDeactivate: true,
        onConfirm: () => {
            posStore.resetDemo();
            form.value = getFormValues();
            resetSuccess.value = true;
            setTimeout(() => (resetSuccess.value = false), 2000);
        }
    });
};
</script>

<template>
    <div class="settings-page">
        <!-- Header -->
        <div class="settings-header flex items-center justify-between">
            <div class="flex items-center gap-3">
                <div class="header-icon-wrap">
                    <Settings :size="28" class="text-primary-500" />
                </div>
                <div>
                    <h1 class="settings-title">{{ $t('settings.title') }}</h1>
                    <p class="settings-subtitle">{{ $t('settings.subtitle') }}</p>
                </div>
            </div>
            <button @click="showHelp = true" class="btn-help flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-primary-600 bg-slate-100 dark:bg-slate-800 px-3 py-2 rounded-xl transition-all">
                <HelpCircle :size="18" />
                <span>{{ $t('common.help') }}</span>
            </button>
        </div>

        <div class="settings-content-wrap">
            <!-- Settings Card -->
            <div class="settings-card">
                <div class="settings-form-grid">
                    <div class="form-field">
                        <label class="required">{{ $t('settings.storeName') }}</label>
                        <InputText v-model="form.storeName" fluid :placeholder="$t('settings.storeNamePlaceholder')" />
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label>{{ $t('settings.storePhone') }}</label>
                            <InputText v-model="form.phone" fluid placeholder="01xxxxxxxxx" />
                        </div>
                        <div class="form-field">
                            <label class="required">{{ $t('settings.taxRate') }} (%)</label>
                            <InputNumber v-model="form.taxRate" :min="0" :max="100" suffix="%" fluid placeholder="0%" />
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label>{{ $t('common.address') }}</label>
                            <InputText v-model="form.address" fluid placeholder="عنوان المتجر أو الفرع..." />
                        </div>
                        <div class="form-field">
                            <label>حجم ورق الطباعة (نوع الطابعة)</label>
                            <Select
                                v-model="form.paperSize"
                                :options="[
                                    { label: 'رول حراري قياسي (80 مم) - الافتراضي', value: '80mm' },
                                    { label: 'رول حراري صغير (58 مم / 57 مم)', value: '58mm' },
                                    { label: 'ورق قياسي A4 (كامل)', value: 'A4' },
                                    { label: 'ورق نصف A4 (A5)', value: 'A5' }
                                ]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                placeholder="اختر مقاس الورق"
                            />
                        </div>
                    </div>

                    <div class="form-field">
                        <label>{{ $t('settings.receiptHeader') }}</label>
                        <Textarea v-model="form.receiptHeader" rows="3" fluid placeholder="" />
                    </div>

                    <div class="form-field">
                        <label>{{ $t('settings.receiptFooter') }}</label>
                        <Textarea v-model="form.receiptFooter" rows="3" fluid placeholder="" />
                    </div>

                    <div class="flex items-center gap-3 pt-3 border-t border-surface-200 dark:border-surface-800">
                        <Button :label="$t('common.save')" @click="handleSave" :loading="posStore.loading">
                            <template #icon><Save :size="18" class="me-1" /></template>
                        </Button>
                        <Transition name="fade">
                            <span v-if="saved" class="text-green-600 dark:text-green-400 text-sm font-bold flex items-center gap-1">
                                ✓ {{ $t('common.status') }}
                            </span>
                        </Transition>
                    </div>

                    <!-- Reset Demo Section -->
                    <div class="reset-section">
                        <div class="flex items-start gap-3">
                            <div class="p-2 bg-red-50 dark:bg-red-950/20 text-red-600 dark:text-red-400 rounded-lg">
                                <AlertTriangle :size="20" />
                            </div>
                            <div>
                                <h3 class="reset-section-title">إجراءات النظام والعرض التوضيحي</h3>
                                <p class="reset-section-desc">إعادة تعيين كافة المعاملات والمخازن إلى الحالة التوضيحية الافتراضية. هذا الإجراء سوف يمسح كافة فواتير البيع والشراء الحالية!</p>
                            </div>
                        </div>
                        <div class="flex items-center gap-3 mt-4">
                            <Button label="إعادة تعيين بيانات العرض" severity="danger" outlined @click="handleReset">
                                <template #icon><RefreshCw :size="15" class="me-1" /></template>
                            </Button>
                            <Transition name="fade">
                                <span v-if="resetSuccess" class="text-green-600 dark:text-green-400 text-sm font-bold">
                                    ✓ تم إعادة تعيين البيانات بنجاح
                                </span>
                            </Transition>
                        </div>
                    </div>
                </div>
            </div>

            <!-- QZ Tray Printer Settings Card -->
            <div class="settings-card mt-6">
                <div class="flex items-center gap-3 mb-4 pb-3 border-b border-surface-200 dark:border-surface-800">
                    <div class="p-2 bg-primary-50 dark:bg-primary-950/20 text-primary-600 dark:text-primary-400 rounded-lg">
                        <Printer :size="20" />
                    </div>
                    <div>
                        <h3 class="text-base font-extrabold text-surface-900 dark:text-surface-0 m-0">إعدادات طابعة الفواتير ودرج النقدية</h3>
                        <p class="text-xs text-surface-500 m-0">تفعيل الطباعة التلقائية الصامتة والتحكم في درج النقدية عبر QZ Tray</p>
                    </div>
                </div>

                <div class="settings-form-grid">
                    <!-- Enable QZ Tray -->
                    <div class="flex items-center justify-between py-2">
                        <div class="flex flex-col gap-1">
                            <label class="font-bold text-sm text-surface-700 dark:text-surface-200">تفعيل نظام طباعة QZ Tray</label>
                            <p class="text-xs text-surface-500 m-0">استخدام اتصال WebSocket لطباعة الفواتير وفتح درج الكاش بصمت دون إظهار نافذة المتصفح</p>
                        </div>
                        <ToggleSwitch v-model="posStore.useQZTray" />
                    </div>

                    <!-- Connection Status & Detection (Only shown when QZ Tray is enabled) -->
                    <Transition name="fade">
                        <div v-if="posStore.useQZTray" class="flex flex-col gap-4 p-4 bg-surface-50 dark:bg-surface-950/40 rounded-xl border border-surface-200 dark:border-surface-800">
                            <!-- Connection Status -->
                            <div class="flex items-center justify-between">
                                <div class="flex items-center gap-2">
                                    <span class="text-sm font-bold">حالة الاتصال ببرنامج QZ Tray:</span>
                                    <span v-if="qzConnected" class="inline-flex items-center gap-1 text-xs font-bold text-green-600 dark:text-green-400 px-2 py-0.5 rounded-full bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800/30">
                                        <Wifi :size="12" /> متصل
                                    </span>
                                    <span v-else class="inline-flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400 px-2 py-0.5 rounded-full bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/30">
                                        <WifiOff :size="12" /> غير متصل
                                    </span>
                                </div>
                                <Button label="تحديث الاتصال" text size="small" @click="checkQZConnection" :loading="isQzTestingConnection">
                                    <template #icon><RefreshCw :size="14" class="me-1" /></template>
                                </Button>
                            </div>

                            <!-- Printer Select -->
                            <div class="form-field">
                                <label class="required">طابعة الفواتير المحددة</label>
                                <div class="flex gap-2">
                                    <Select 
                                        v-model="posStore.qzPrinterName" 
                                        :options="qzPrinters" 
                                        placeholder="اختر طابعة من القائمة المكتشفة" 
                                        class="flex-1"
                                        :disabled="!qzConnected"
                                        fluid
                                    />
                                    <Button 
                                        v-tooltip.top="'تحديث قائمة الطابعات المكتشفة'"
                                        outlined 
                                        severity="secondary"
                                        @click="checkQZConnection"
                                        :disabled="!qzConnected"
                                    >
                                        <template #icon><RefreshCw :size="16" /></template>
                                    </Button>
                                </div>
                                <p class="text-xs text-surface-500 m-0" v-if="qzPrinters.length === 0 && qzConnected">
                                    لم يتم الكشف عن طابعات. تأكد من تعريف طابعتك في لوحة تحكم ويندوز.
                                </p>
                            </div>

                            <!-- Auto Drawer Kick -->
                            <div class="flex items-center justify-between py-2 border-t border-surface-200 dark:border-surface-800 pt-3">
                                <div class="flex flex-col gap-1">
                                    <label class="font-bold text-sm text-surface-700 dark:text-surface-200">فتح درج الكاش تلقائياً</label>
                                    <p class="text-xs text-surface-500 m-0">إرسال نبضة فتح الدرج (ESC/POS Pin 2) فور إتمام عملية البيع</p>
                                </div>
                                <ToggleSwitch v-model="posStore.autoOpenDrawer" :disabled="!qzConnected" />
                            </div>

                            <!-- Hardware Test Actions -->
                            <div class="flex gap-3 pt-3 border-t border-surface-200 dark:border-surface-800" v-if="qzConnected">
                                <Button label="تجربة فتح الدرج" severity="secondary" outlined class="flex-1" @click="handleTestPulse" :loading="isQzTestingPulse">
                                    <template #icon><Zap :size="15" class="me-1 text-amber-500" /></template>
                                </Button>
                                <Button label="طباعة ورقة تجريبية" severity="secondary" outlined class="flex-1" @click="handleTestPrint" :loading="isQzTestingPrint">
                                    <template #icon><Printer :size="15" class="me-1" /></template>
                                </Button>
                            </div>
                        </div>
                    </Transition>
                </div>
            </div>

            <!-- ETA E-Invoice & E-Receipt Settings Card -->
            <div class="settings-card mt-6">
                <div class="flex items-center justify-between mb-4 pb-3 border-b border-surface-200 dark:border-surface-800">
                    <div class="flex items-center gap-3">
                        <div class="p-2 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 rounded-lg">
                            <ShieldCheck :size="20" />
                        </div>
                        <div>
                            <h3 class="text-base font-extrabold text-surface-900 dark:text-surface-0 m-0">منظومة الفاتورة والإيصال الإلكتروني (ETA)</h3>
                            <p class="text-xs text-surface-500 m-0">إعدادات التكامل مع مصلحة الضرائب المصرية (B2C E-Receipt / B2B E-Invoice)</p>
                        </div>
                    </div>
                    <span class="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800/40">
                        <Lock :size="12" /> البنية جاهزة ومقفلة (معطّلة حالياً)
                    </span>
                </div>

                <!-- Integration Notice / Disclaimer -->
                <div class="p-4 mb-5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/30 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-3">
                    <AlertTriangle :size="20" class="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div class="flex flex-col gap-1 leading-relaxed">
                        <span class="font-bold">حالة التكامل الضريبي:</span>
                        <p class="m-0 text-xs">
                            تم بناء معمارية المنظومة بالكامل بنمط آمن ومفصول. لتفعيل الإرسال الفعلي، يرجى إدخال بيانات الاعتماد الممنوحة من مصلحة الضرائب المصرية (ETA Portal)، وتفعيل خاصية التكامل. النظام لن يقوم بأي محاولة اتصال خارجي طالما أن بيانات الاعتماد فارغة.
                        </p>
                    </div>
                </div>

                <div class="settings-form-grid">
                    <!-- Enable Switch -->
                    <div class="flex items-center justify-between py-2 border-b border-surface-100 dark:border-surface-800 pb-3">
                        <div class="flex flex-col gap-1">
                            <label class="font-bold text-sm text-surface-700 dark:text-surface-200">تفعيل الإرسال الإلكتروني للضرائب</label>
                            <p class="text-xs text-surface-500 m-0">إرسال إيصالات وفواتير البيع والمرتجعات تلقائياً فور إتمام العملية</p>
                        </div>
                        <ToggleSwitch v-model="eInvoiceForm.isEnabled" />
                    </div>

                    <!-- Environment Selection -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="font-bold text-xs">بيئة العمل (Environment)</label>
                            <Select
                                v-model="eInvoiceForm.environment"
                                :options="[
                                    { label: 'بيئة الاختبار التجريبية (Sandbox / Pre-Production)', value: 'Sandbox' },
                                    { label: 'بيئة الإنتاج الحية (Production Live)', value: 'Production' }
                                ]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                            />
                        </div>
                        <div class="form-field">
                            <label class="font-bold text-xs">رقم التسجيل الضريبي للمنشأة (Tax Registration Number)</label>
                            <InputText v-model="eInvoiceForm.taxRegistrationNumber" placeholder="9 أرقام مسجلة..." fluid />
                        </div>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div class="form-field">
                            <label class="font-bold text-xs">اسم المنشأة المسجل ضريبياً</label>
                            <InputText v-model="eInvoiceForm.companyTaxName" placeholder="كما هو ببطاقة الضرائب..." fluid />
                        </div>
                        <div class="form-field">
                            <label class="font-bold text-xs">كود الفرع (Branch Code)</label>
                            <InputText v-model="eInvoiceForm.branchCode" placeholder="0 للرئيسي" fluid />
                        </div>
                        <div class="form-field">
                            <label class="font-bold text-xs">كود النشاط الضريبي (Activity Code)</label>
                            <InputText v-model="eInvoiceForm.activityCode" placeholder="مثال: 4772" fluid />
                        </div>
                    </div>

                    <!-- Credentials -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="font-bold text-xs">معرف العميل (Client ID)</label>
                            <InputText v-model="eInvoiceForm.clientId" placeholder="المستخرج من بوابة ETA..." fluid />
                        </div>
                        <div class="form-field">
                            <label class="font-bold text-xs">سر العميل (Client Secret - مشفّر)</label>
                            <InputText v-model="eInvoiceForm.clientSecret" type="password" placeholder="أدخل Secret الجديد إذا أردت تغييره..." fluid />
                        </div>
                    </div>

                    <!-- POS Hardware Credentials -->
                    <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div class="form-field">
                            <label class="font-bold text-xs">الرقم التسلسلي لنقطة البيع (POS Serial Number)</label>
                            <InputText v-model="eInvoiceForm.posSerialNumber" placeholder="POS-001..." fluid />
                        </div>
                        <div class="form-field">
                            <label class="font-bold text-xs">المفتاح المشترك (Pre-Shared Key - مشفّر)</label>
                            <InputText v-model="eInvoiceForm.posPresharedKey" type="password" placeholder="أدخل المفتاح الممنوح من ETA..." fluid />
                        </div>
                    </div>

                    <div class="flex items-center gap-3 pt-4 border-t border-surface-200 dark:border-surface-800">
                        <Button label="حفظ إعدادات المنظومة الضريبية" @click="handleSaveEInvoice" :loading="eInvoiceStore.saving">
                            <template #icon><Save :size="16" class="me-1" /></template>
                        </Button>
                        <Transition name="fade">
                            <span v-if="eInvoiceSaved" class="text-green-600 dark:text-green-400 text-sm font-bold flex items-center gap-1">
                                <CheckCircle2 :size="16" /> تم حفظ الإعدادات بنجاح
                            </span>
                        </Transition>
                    </div>
                </div>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'إعدادات النظام والطباعة' : 'System & Hardware Settings'"
            :page-subtitle="locale === 'ar' ? 'تخصيص بيانات المنشأة، الفاتورة، والطباعة الحرارية' : 'Store metadata, invoice footer, currency, and QZ Tray printing'"
            :page-icon="Settings"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="settingsHelpSections"
            :tips="settingsHelpTips"
        />
    </div>
</template>

<style scoped>
.settings-page {
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    max-width: 1400px;
    margin: 0 auto;
    width: 100%;
}

/* Header */
.settings-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
}

.header-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 1rem;
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
}

.dark .header-icon-wrap {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.settings-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--p-surface-900);
    margin: 0;
}

.dark .settings-title {
    color: var(--p-surface-0);
}

.settings-subtitle {
    font-size: 0.875rem;
    color: var(--p-surface-500);
    margin: 0.125rem 0 0;
}

.settings-content-wrap {
    max-width: 680px;
    width: 100%;
}

/* Settings Card */
.settings-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 1rem;
    padding: 1.75rem;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
}

.dark .settings-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

.settings-form-grid {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

/* Fields */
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

.dark .form-field label {
    color: var(--p-surface-200);
}

/* Reset Section */
.reset-section {
    border-top: 1px solid var(--p-surface-200);
    padding-top: 1.5rem;
    margin-top: 0.5rem;
}

.dark .reset-section {
    border-color: var(--p-surface-800);
}

.reset-section-title {
    font-size: 0.95rem;
    font-weight: 800;
    color: #ef4444;
    margin: 0 0 0.25rem 0;
}

.reset-section-desc {
    font-size: 0.8125rem;
    color: var(--p-surface-500);
    margin: 0;
    line-height: 1.4;
}

/* Fade animation */
.fade-enter-active,
.fade-leave-active {
    transition: opacity 0.3s;
}

.fade-enter-from,
.fade-leave-to {
    opacity: 0;
}
</style>
