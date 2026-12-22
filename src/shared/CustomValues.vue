<script setup>
/** Read-only list of an entity's custom field values. */
import { ref, watch } from "vue";
import { customFields, fieldLabel, formatField, useT } from "./kit";
import { resolveAssetUrl } from "@/utilities/functions";
const props = defineProps({ entity: String, values: Object });
const { t } = useT();
const defs = ref([]);
watch(() => props.entity, async (e) => (defs.value = await customFields(e).catch(() => [])), { immediate: true });
const LINK_PAGES = { Client: "/clients/", Supplier: "/suppliers/", Event: "/events/" };
</script>

<template>
    <dl v-if="defs.length" class="grid grid-cols-[8rem_1fr] gap-y-2 text-sm mt-2 pt-2 border-t border-surface-200 dark:border-surface-700">
        <template v-for="d in defs" :key="d.id">
            <dt class="text-surface-500">{{ fieldLabel(d) }}</dt>
            <dd class="font-medium whitespace-pre-line">
                <a v-if="d.fieldType === 'file' && values?.[d.key]" :href="resolveAssetUrl(values[d.key])" target="_blank" rel="noopener" class="text-primary underline">{{ t("عرض المرفق", "View file") }}</a>
                <a v-else-if="d.fieldType === 'url' && /^https?:\/\//.test(values?.[d.key] ?? '')" :href="values[d.key]" target="_blank" rel="noopener" class="text-primary underline">{{ values[d.key] }}</a>
                <router-link v-else-if="d.fieldType === 'link' && values?.[d.key] && LINK_PAGES[d.linkEntityType]" :to="LINK_PAGES[d.linkEntityType] + values[d.key]" class="text-primary underline">#{{ values[d.key] }}</router-link>
                <template v-else>{{ formatField(d, values?.[d.key]) }}</template>
            </dd>
        </template>
    </dl>
</template>
