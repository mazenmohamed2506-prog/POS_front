<script setup>
/** One form input for every field type, used by fixed form fields and custom fields alike. */
import { computed, ref } from "vue";
import { Paperclip, X } from "lucide-vue-next";
import RemoteSelect from "./RemoteSelect.vue";
import { dayToApi, parseDate, showError, useT } from "./kit";
import apiClient from "@/utilities/apiClient";
import { resolveAssetUrl } from "@/utilities/functions";

defineOptions({ inheritAttrs: false });
const props = defineProps({
    type: { type: String, default: "text" },
    options: { type: Array, default: () => [] },
    url: String,
    currentLabel: String,
    folder: { type: String, default: "fields" },
    placeholder: String,
    min: { type: Number, default: undefined },
    max: { type: Number, default: undefined },
    disabled: Boolean,
});
const model = defineModel();
const { t } = useT();

const choices = computed(() => props.options.map((o) => (typeof o === "object" ? o : { label: o, value: o })));
const date = computed({
    get: () => parseDate(model.value),
    set: (d) => (model.value = !d ? null : props.type === "date" ? dayToApi(d) : d.toISOString()),
});

const uploading = ref(false);
async function upload(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    uploading.value = true;
    try {
        const body = new FormData();
        body.append("file", file);
        const { data } = await apiClient.post(`/files?folder=${props.folder}`, body, { headers: { disableToast: true } });
        model.value = data.url;
    } catch (err) {
        showError(err);
    } finally {
        uploading.value = false;
    }
}
</script>

<template>
    <Textarea v-if="type === 'longtext'" v-model="model" rows="3" fluid autoResize :placeholder="placeholder" :disabled="disabled" />
    <InputNumber v-else-if="type === 'number' || type === 'currency'" v-model="model" :min="min" :max="max" :maxFractionDigits="2" locale="en-US" fluid :placeholder="placeholder" :disabled="disabled" />
    <DatePicker v-else-if="type === 'date' || type === 'datetime'" v-model="date" :showTime="type === 'datetime'" hourFormat="24" showIcon showButtonBar fluid :placeholder="placeholder" :disabled="disabled" />
    <Select v-else-if="type === 'select'" v-model="model" :options="choices" optionLabel="label" optionValue="value" :filter="choices.length > 8" fluid :placeholder="placeholder" :disabled="disabled" />
    <MultiSelect v-else-if="type === 'multiselect'" v-model="model" :options="choices" optionLabel="label" optionValue="value" :filter="choices.length > 8" display="chip" fluid :placeholder="placeholder" :disabled="disabled" />
    <RemoteSelect v-else-if="type === 'link'" v-model="model" :url="url" :currentLabel="currentLabel" :placeholder="placeholder" :disabled="disabled" />
    <div v-else-if="type === 'checkbox'" class="h-10 flex items-center"><ToggleSwitch v-model="model" :disabled="disabled" /></div>
    <div v-else-if="type === 'file'" class="flex items-center gap-2 min-h-10">
        <label class="inline-flex items-center gap-2 px-3 py-2 rounded-md border border-surface-300 dark:border-surface-700 text-sm cursor-pointer" :class="{ 'opacity-60 pointer-events-none': uploading || disabled }">
            <Paperclip :size="16" />{{ uploading ? t("جاري الرفع...", "Uploading...") : t("اختيار ملف", "Choose file") }}
            <input type="file" class="hidden" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" @change="upload" />
        </label>
        <template v-if="model">
            <a :href="resolveAssetUrl(model)" target="_blank" rel="noopener" class="text-primary text-sm underline">{{ t("عرض المرفق", "View file") }}</a>
            <button type="button" :aria-label="t('إزالة', 'Remove')" @click="model = null"><X :size="16" /></button>
        </template>
    </div>
    <InputText v-else v-model="model" :type="type === 'email' ? 'email' : 'text'" :dir="['email', 'phone', 'url'].includes(type) ? 'ltr' : undefined" fluid :placeholder="placeholder" :disabled="disabled" />
</template>
