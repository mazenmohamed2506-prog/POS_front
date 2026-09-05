<script setup>
import { ref, watch } from "vue";
import { AlertTriangle, ShieldAlert, X, CheckCircle, FileText } from "lucide-vue-next";

const props = defineProps({
    isOpen: { type: Boolean, default: false },
    item: { type: Object, default: null }
});

const emit = defineEmits(["close", "confirm"]);

const reason = ref("");
const doctorName = ref("");
const doctorLicense = ref("");
const patientNationalId = ref("");
const errorMessage = ref("");

watch(() => props.isOpen, (val) => {
    if (val) {
        reason.value = props.item?.overrideReason || "";
        doctorName.value = props.item?.doctorName || "";
        doctorLicense.value = props.item?.doctorLicenseNumber || "";
        patientNationalId.value = props.item?.patientNationalId || "";
        errorMessage.value = "";
    }
});

const handleConfirm = () => {
    if (!reason.value.trim()) {
        errorMessage.value = "يرجى كتابة سبب/مبرر التجاوز بوضوح قبل المتابعة (إلزامي رقابيًا)";
        return;
    }

    emit("confirm", {
        overrideReason: reason.value.trim(),
        doctorName: doctorName.value.trim() || undefined,
        doctorLicenseNumber: doctorLicense.value.trim() || undefined,
        patientNationalId: patientNationalId.value.trim() || undefined
    });
    emit("close");
};
</script>

<template>
    <div v-if="isOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
        <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
            <!-- Header -->
            <div class="p-6 border-b border-amber-100 dark:border-amber-950/40 bg-amber-50/60 dark:bg-amber-950/20 flex items-center justify-between">
                <div class="flex items-center gap-3">
                    <div class="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20">
                        <AlertTriangle class="w-6 h-6" />
                    </div>
                    <div>
                        <h2 class="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            توثيق مبرر تجاوز سقف الأمان
                        </h2>
                        <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5" v-if="item">
                            الصنف: <strong class="text-slate-800 dark:text-slate-200">{{ item.name }}</strong> (الكمية: {{ item.qty }} / الحد: {{ item.maxDispenseQuantity || item.maxAllowedQuantity }})
                        </p>
                    </div>
                </div>
                <button @click="emit('close')" class="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                    <X class="w-5 h-5" />
                </button>
            </div>

            <!-- Body -->
            <div class="p-6 space-y-4">
                <div class="p-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-xs text-amber-800 dark:text-amber-300">
                    ⚠️ الكمية المطلوبة تتجاوز سقف الأمان العام المحدد للدواء. يتطلب النظام تسجيل سبب التجاوز الرقابي وسيتم حفظه في سجل الأدوية المراقبة مع إشعار المسؤولين.
                </div>

                <div class="space-y-1.5">
                    <label class="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                        سبب / مبرر التجاوز الرقابي <span class="text-rose-500">* (إجباري)</span>
                    </label>
                    <textarea
                        v-model="reason"
                        rows="3"
                        placeholder="اكتب المبرر الطبي أو الإداري لصرف هذه الكمية (مثال: بروتوكول علاجي مكثف / توصية طبية خاصة)..."
                        class="w-full p-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                    ></textarea>
                    <p v-if="errorMessage" class="text-xs text-rose-500 font-medium">{{ errorMessage }}</p>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                    <div class="space-y-1">
                        <label class="text-xs text-slate-600 dark:text-slate-400 font-medium">اسم الطبيب المعالج (اختياري)</label>
                        <input
                            v-model="doctorName"
                            type="text"
                            placeholder="د. ..."
                            class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                        />
                    </div>
                    <div class="space-y-1">
                        <label class="text-xs text-slate-600 dark:text-slate-400 font-medium">الرقم القومي للمريض (اختياري)</label>
                        <input
                            v-model="patientNationalId"
                            type="text"
                            placeholder="14 رقم"
                            class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white font-mono"
                        />
                    </div>
                </div>
            </div>

            <!-- Footer -->
            <div class="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex justify-end gap-2.5">
                <button
                    @click="emit('close')"
                    class="px-4 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl hover:bg-slate-300 transition text-xs font-semibold"
                >
                    إلغاء
                </button>
                <button
                    @click="handleConfirm"
                    class="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl transition text-xs font-bold shadow-md shadow-amber-600/20 flex items-center gap-1.5"
                >
                    <CheckCircle class="w-4 h-4" />
                    اعتماد المبرر والمتابعة
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.animate-fadeIn {
    animation: fadeIn 0.15s ease-out;
}
@keyframes fadeIn {
    from { opacity: 0; transform: scale(0.98); }
    to { opacity: 1; transform: scale(1); }
}
</style>
