<script setup>
/** Select whose options are searched on the server ({ id, name } lookups). */
import { computed, onMounted, ref, watch } from "vue";
import { useDebounceFn } from "@vueuse/core";
import { apiGet } from "@/utilities/fetchApi";

const props = defineProps({ url: { type: String, required: true }, currentLabel: String, placeholder: String, disabled: Boolean });
const model = defineModel();
const emit = defineEmits(["picked"]);

const rows = ref([]);
const picked = ref(null);
const loading = ref(false);
// The chosen record stays listed even when the current search does not return it.
const options = computed(() => {
    const has = rows.value.some((r) => r.id === model.value);
    if (!model.value || has) return rows.value;
    return [{ id: model.value, name: picked.value?.id === model.value ? picked.value.name : props.currentLabel || `#${model.value}` }, ...rows.value];
});

let turn = 0;
async function load(search = "") {
    const mine = ++turn;
    loading.value = true;
    try {
        const { data } = await apiGet(props.url, { params: { search: search || undefined } });
        if (mine === turn) rows.value = data.items ?? data;
    } catch {
        if (mine === turn) rows.value = [];
    } finally {
        if (mine === turn) loading.value = false;
    }
}
const search = useDebounceFn((e) => load(e.value), 300);
function change(e) {
    picked.value = options.value.find((o) => o.id === e.value) ?? null;
    emit("picked", picked.value);
}
onMounted(() => load());
watch(() => props.url, () => load());
</script>

<template>
    <Select v-model="model" :options="options" optionLabel="name" optionValue="id" filter :filterFields="['name']" :loading="loading" :placeholder="placeholder" :disabled="disabled" fluid @filter="search" @change="change" />
</template>
