<script setup>
import { ref, computed, watch, nextTick } from "vue";
import JsBarcode from "jsbarcode";
import { useToastStore } from "@/stores/base/toastStore";
import { apiPost } from "@/utilities/fetchApi";
import { 
    Printer, X, Tag, Sparkles, SlidersHorizontal, 
    Copy, Eye, Check, AlertCircle, RefreshCw 
} from "lucide-vue-next";

const props = defineProps({
    visible: { type: Boolean, default: false },
    product: { type: Object, default: null },
    unit: { type: Object, default: null },
    storeName: { type: String, default: "نظام نقاط البيع" }
});

const emit = defineEmits(["update:visible", "barcodeGenerated"]);

const toastStore = useToastStore();

const copiesCount = ref(1);
const labelSize = ref("40x25"); // 40x25, 50x30, 38x25, A4
const showStoreName = ref(true);
const showProductName = ref(true);
const showPrice = ref(true);
const showUnitName = ref(false);

const isGeneratingBarcode = ref(false);
const barcodeSvgRef = ref(null);

const activeBarcode = computed(() => {
    return props.unit?.barcode || props.product?.sku || "";
});

const renderBarcode = () => {
    nextTick(() => {
        if (!barcodeSvgRef.value || !activeBarcode.value) return;
        try {
            JsBarcode(barcodeSvgRef.value, String(activeBarcode.value).trim(), {
                format: "CODE128",
                width: 1.8,
                height: 38,
                displayValue: true,
                fontSize: 12,
                margin: 2,
                textMargin: 1
            });
        } catch (e) {
            console.warn("JsBarcode render error:", e);
        }
    });
};

watch(() => props.visible, (val) => {
    if (val) {
        copiesCount.value = 1;
        renderBarcode();
    }
});

watch(() => activeBarcode.value, () => {
    renderBarcode();
});

const handleGenerateBarcode = async () => {
    if (!props.unit?.id) return;
    isGeneratingBarcode.value = true;
    try {
        const res = await apiPost(`/products/units/${props.unit.id}/generate-barcode`);
        if (res?.barcode) {
            toastStore.addSuccessToast(`تم توليد باركود داخلي فريد: ${res.barcode}`);
            emit("barcodeGenerated", { unitId: props.unit.id, barcode: res.barcode });
            renderBarcode();
        }
    } catch (err) {
        console.error("Barcode generation failed:", err);
        toastStore.addErrorToast(err.message || "فشل توليد الباركود الداخلي");
    } finally {
        isGeneratingBarcode.value = false;
    }
};

const handlePrint = () => {
    window.print();
};

const close = () => {
    emit("update:visible", false);
};
</script>

<template>
    <Dialog 
        :visible="visible" 
        @update:visible="emit('update:visible', $event)" 
        modal 
        :style="{ width: '92vw', maxWidth: '680px' }"
        :closable="false"
        class="barcode-modal"
    >
        <template #header>
            <div class="flex items-center justify-between w-full pb-2 border-b border-surface-200 dark:border-surface-800">
                <div class="flex items-center gap-3">
                    <div class="p-2.5 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400">
                        <Tag :size="22" />
                    </div>
                    <div>
                        <h2 class="text-lg font-black text-surface-900 dark:text-surface-0 m-0">طباعة ملصق الباركود الحراري</h2>
                        <p class="text-xs text-surface-500 m-0">{{ product?.name }} - {{ unit?.unitName || 'الوحدة الأساسية' }}</p>
                    </div>
                </div>
                <button @click="close" class="p-2 rounded-xl text-surface-400 hover:text-surface-600 hover:bg-surface-100 dark:hover:bg-surface-800 transition-all">
                    <X :size="20" />
                </button>
            </div>
        </template>

        <div class="flex flex-col gap-5 py-3">
            <!-- No Barcode Warning & Generator -->
            <div v-if="!activeBarcode" class="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 flex items-center justify-between gap-4">
                <div class="flex items-center gap-3 text-amber-900 dark:text-amber-200 text-sm">
                    <AlertCircle :size="20" class="text-amber-600 shrink-0" />
                    <div>
                        <span class="font-bold block">هذا المنتج لا يحتوي على باركود مسجل!</span>
                        <span class="text-xs text-surface-500">يمكنك توليد باركود داخلي قياسي (EAN-13) بنقرة زر وحفظه تلقائياً.</span>
                    </div>
                </div>
                <Button 
                    label="توليد باركود داخلي" 
                    size="small" 
                    severity="warn" 
                    @click="handleGenerateBarcode" 
                    :loading="isGeneratingBarcode"
                >
                    <template #icon><Sparkles :size="14" class="me-1" /></template>
                </Button>
            </div>

            <!-- Preview Card -->
            <div class="flex flex-col items-center justify-center p-6 bg-surface-100 dark:bg-surface-950/60 rounded-2xl border border-surface-200 dark:border-surface-800">
                <span class="text-xs font-bold text-surface-400 mb-3 flex items-center gap-1">
                    <Eye :size="14" /> معاينة شكل الملصق المطبوع ({{ labelSize }} mm)
                </span>

                <div 
                    class="barcode-label-preview bg-white text-black p-3 rounded-lg shadow-md flex flex-col items-center justify-center text-center select-none"
                    :class="`size-${labelSize}`"
                >
                    <span v-if="showStoreName" class="store-name font-black text-[10px] tracking-tight leading-none text-slate-800 mb-0.5">
                        {{ storeName }}
                    </span>
                    <span v-if="showProductName" class="prod-name font-black text-[11px] leading-tight text-black max-w-[160px] truncate">
                        {{ product?.name }}
                    </span>
                    <div class="flex items-center gap-1 text-[9px] font-bold text-slate-600" v-if="showUnitName">
                        <span>{{ unit?.unitName }}</span>
                    </div>

                    <div class="barcode-svg-container my-1">
                        <svg ref="barcodeSvgRef" class="w-full max-w-[170px]"></svg>
                    </div>

                    <span v-if="showPrice" class="prod-price font-black text-[12px] text-black">
                        {{ Number(unit?.sellingPrice || 0).toFixed(2) }} ج.م
                    </span>
                </div>
            </div>

            <!-- Options Controls -->
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div class="form-field">
                    <label class="font-bold text-xs">عدد النسخ المطلوبة (الملصقات)</label>
                    <InputNumber v-model="copiesCount" :min="1" :max="500" showButtons fluid buttonLayout="horizontal" />
                </div>
                <div class="form-field">
                    <label class="font-bold text-xs">مقاس ورق الملصق (Label Size)</label>
                    <Select 
                        v-model="labelSize" 
                        :options="[
                            { label: '40 مم × 25 مم (الافتراضي لرول الباركود)', value: '40x25' },
                            { label: '50 مم × 30 مم (ملصق عريض)', value: '50x30' },
                            { label: '38 مم × 25 مم (ملصق صغير)', value: '38x25' }
                        ]"
                        optionLabel="label"
                        optionValue="value"
                        fluid
                    />
                </div>
            </div>

            <!-- Visibility Toggles -->
            <div class="flex flex-wrap items-center gap-4 pt-2 border-t border-surface-200 dark:border-surface-800 text-xs font-bold">
                <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" v-model="showStoreName" class="rounded text-primary-600 focus:ring-0" />
                    <span>اسم المتجر</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" v-model="showProductName" class="rounded text-primary-600 focus:ring-0" />
                    <span>اسم الصنف</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" v-model="showPrice" class="rounded text-primary-600 focus:ring-0" />
                    <span>السعر</span>
                </label>
                <label class="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" v-model="showUnitName" class="rounded text-primary-600 focus:ring-0" />
                    <span>اسم الوحدة</span>
                </label>
            </div>
        </div>

        <template #footer>
            <div class="flex items-center justify-between w-full pt-3 border-t border-surface-200 dark:border-surface-800">
                <Button label="إلغاء" text severity="secondary" @click="close" />
                <Button 
                    :label="`طباعة (${copiesCount}) ملصق`" 
                    @click="handlePrint" 
                    :disabled="!activeBarcode"
                >
                    <template #icon><Printer :size="16" class="me-1" /></template>
                </Button>
            </div>
        </template>
    </Dialog>

    <!-- Hidden Print Container for High Resolution Thermal Printing -->
    <div class="print-only-barcode-container">
        <div 
            v-for="n in copiesCount" 
            :key="n" 
            class="print-label-item"
            :class="`size-${labelSize}`"
        >
            <div v-if="showStoreName" class="print-store-name">{{ storeName }}</div>
            <div v-if="showProductName" class="print-prod-name">{{ product?.name }}</div>
            <div v-if="showUnitName" class="print-unit-name">{{ unit?.unitName }}</div>
            
            <div class="print-barcode-wrap">
                <!-- Direct SVG cloned rendering -->
                <svg :id="`print-barcode-${n}`" class="print-barcode-svg"></svg>
            </div>

            <div v-if="showPrice" class="print-price">{{ Number(unit?.sellingPrice || 0).toFixed(2) }} EGP</div>
        </div>
    </div>
</template>

<style scoped>
.barcode-label-preview {
    width: 200px;
    min-height: 125px;
    border: 1px dashed #cbd5e1;
}

.barcode-label-preview.size-50x30 {
    width: 240px;
    min-height: 145px;
}

.barcode-label-preview.size-38x25 {
    width: 190px;
    min-height: 120px;
}

/* Print Only Styles */
.print-only-barcode-container {
    display: none;
}

@media print {
    body * {
        visibility: hidden !important;
    }

    .print-only-barcode-container,
    .print-only-barcode-container * {
        visibility: visible !important;
    }

    .print-only-barcode-container {
        display: block !important;
        position: absolute;
        left: 0;
        top: 0;
        width: 100%;
        margin: 0;
        padding: 0;
    }

    .print-label-item {
        page-break-after: always;
        break-after: page;
        display: flex !important;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        box-sizing: border-box;
        margin: 0 auto;
        padding: 2mm 1mm;
        font-family: sans-serif;
        color: black !important;
        background: white !important;
    }

    .print-label-item.size-40x25 {
        width: 40mm;
        height: 25mm;
    }

    .print-label-item.size-50x30 {
        width: 50mm;
        height: 30mm;
    }

    .print-label-item.size-38x25 {
        width: 38mm;
        height: 25mm;
    }

    .print-store-name {
        font-size: 8pt;
        font-weight: bold;
        line-height: 1;
        margin-bottom: 0.5mm;
    }

    .print-prod-name {
        font-size: 9pt;
        font-weight: 900;
        line-height: 1.1;
        max-width: 38mm;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .print-price {
        font-size: 10pt;
        font-weight: 900;
        line-height: 1;
        margin-top: 0.5mm;
    }

    .print-barcode-svg {
        max-width: 36mm;
        height: auto;
    }
}
</style>
