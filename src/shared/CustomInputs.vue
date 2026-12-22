<script setup>
/** Inputs for an entity's custom fields, for forms that are not built on EntityForm. */
import { ref } from "vue";
import FieldInput from "./FieldInput.vue";
import { customFields, fieldLabel, LINK_URLS } from "./kit";
const props = defineProps({ entity: String });
const values = defineModel({ type: Object, default: () => ({}) });
const defs = ref([]);
customFields(props.entity).then((d) => (defs.value = d)).catch(() => {});
</script>

<template>
    <div v-if="defs.length" class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-surface-200 dark:border-surface-700">
        <div v-for="d in defs" :key="d.id" class="flex flex-col gap-1.5 min-w-0">
            <label class="font-bold text-xs">{{ fieldLabel(d) }}<span v-if="d.isRequired" class="text-red-500"> *</span></label>
            <FieldInput :modelValue="values[d.key]" :type="d.fieldType" :options="d.options" :url="LINK_URLS[d.linkEntityType]" :placeholder="d.placeholder" @update:modelValue="(v) => (values = { ...values, [d.key]: v })" />
        </div>
    </div>
</template>
