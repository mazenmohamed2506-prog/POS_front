<script setup>
/**
 * Dialog form built from a field list, plus the entity's custom fields.
 * Field: { key, label, type, required, options, url, currentLabel, wide, show(form), help, min, max, default }
 */
import { computed, reactive, ref, watch } from "vue";
import FieldInput from "./FieldInput.vue";
import { customFields, fieldLabel, LINK_URLS, useT } from "./kit";
import { getApiErrorMessage } from "@/utilities/functions";

const props = defineProps({
    title: String,
    fields: { type: Array, required: true },
    entity: String,
    initial: { type: Object, default: () => ({}) },
    save: { type: Function, required: true },
    saveLabel: String,
    width: { type: String, default: "720px" },
});
const visible = defineModel("visible", { type: Boolean });
const { t } = useT();

const form = reactive({});
const defs = ref([]);
const error = ref("");
const saving = ref(false);

watch(visible, async (open) => {
    if (!open) return;
    error.value = "";
    Object.keys(form).forEach((k) => delete form[k]);
    Object.assign(form, JSON.parse(JSON.stringify(props.initial ?? {})));
    for (const f of props.fields) if (form[f.key] === undefined || form[f.key] === null) form[f.key] = f.default ?? null;
    form.customFields = { ...(form.customFields ?? {}) };
    defs.value = [];
    if (props.entity) {
        defs.value = await customFields(props.entity).catch(() => []);
        if (!props.initial?.id)
            for (const d of defs.value) if (form.customFields[d.key] === undefined && d.defaultValue) form.customFields[d.key] = initialValue(d);
    }
}, { immediate: true });

function initialValue(d) {
    if (d.fieldType === "number" || d.fieldType === "currency" || d.fieldType === "link") return Number(d.defaultValue);
    if (d.fieldType === "checkbox") return d.defaultValue === "true";
    if (d.fieldType === "multiselect") return d.defaultValue.split(",").map((s) => s.trim());
    return d.defaultValue;
}

const shown = computed(() => props.fields.filter((f) => !f.show || f.show(form)));
const sections = computed(() => {
    const map = new Map();
    for (const d of defs.value) {
        const name = d.sectionName || t("حقول إضافية", "Additional fields");
        map.set(name, [...(map.get(name) ?? []), d]);
    }
    return [...map];
});
const empty = (v) => v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length);

async function submit() {
    const missing = [
        ...shown.value.filter((f) => f.required && empty(form[f.key])).map((f) => f.label),
        ...defs.value.filter((d) => d.isRequired && empty(form.customFields[d.key])).map(fieldLabel),
    ];
    if (missing.length) return (error.value = `${t("حقول مطلوبة", "Required")}: ${missing.join("، ")}`);
    error.value = "";
    saving.value = true;
    try {
        const body = { ...form, customFields: defs.value.length ? { ...form.customFields } : undefined };
        for (const k of Object.keys(body)) if (body[k] === "") body[k] = null;
        await props.save(body);
        visible.value = false;
    } catch (err) {
        error.value = getApiErrorMessage(err);
    } finally {
        saving.value = false;
    }
}
</script>

<template>
    <Dialog v-model:visible="visible" modal :header="title" :style="{ width, maxWidth: '95vw' }">
        <form class="flex flex-col gap-4 py-2" @submit.prevent="submit">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div v-for="f in shown" :key="f.key" class="flex flex-col gap-1.5 min-w-0" :class="{ 'md:col-span-2': f.wide || f.type === 'longtext' }">
                    <label class="text-sm font-bold">{{ f.label }}<span v-if="f.required" class="text-red-500"> *</span></label>
                    <FieldInput v-model="form[f.key]" v-bind="f" />
                    <small v-if="f.help" class="text-surface-500">{{ f.help }}</small>
                </div>
            </div>
            <slot :form="form" />
            <fieldset v-for="[name, list] in sections" :key="name" class="border-t border-surface-200 dark:border-surface-700 pt-3">
                <legend class="text-sm font-bold text-surface-500 pe-2">{{ name }}</legend>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div v-for="d in list" :key="d.id" class="flex flex-col gap-1.5 min-w-0" :class="{ 'md:col-span-2': d.fieldType === 'longtext' }">
                        <label class="text-sm font-bold">{{ fieldLabel(d) }}<span v-if="d.isRequired" class="text-red-500"> *</span></label>
                        <FieldInput v-model="form.customFields[d.key]" :type="d.fieldType" :options="d.options" :url="LINK_URLS[d.linkEntityType]" :placeholder="d.placeholder" />
                        <small v-if="d.helpText" class="text-surface-500">{{ d.helpText }}</small>
                    </div>
                </div>
            </fieldset>
            <p v-if="error" role="alert" class="text-sm text-red-500">{{ error }}</p>
            <button type="submit" class="hidden" />
        </form>
        <template #footer>
            <Button :label="t('إلغاء', 'Cancel')" severity="secondary" text @click="visible = false" />
            <Button :label="saveLabel || t('حفظ', 'Save')" :loading="saving" @click="submit" />
        </template>
    </Dialog>
</template>
