<script setup>
defineProps({ tabs: { type: Array, required: true } });
const model = defineModel();
</script>

<template>
    <div role="tablist" class="flex gap-1 overflow-x-auto border-b border-surface-200 dark:border-surface-700">
        <button v-for="tab in tabs" :key="tab.key" type="button" role="tab" :aria-selected="model === tab.key" class="px-4 py-2.5 text-sm font-bold whitespace-nowrap border-b-2 cursor-pointer"
            :class="model === tab.key ? 'border-primary text-primary' : 'border-transparent text-surface-500 hover:text-surface-800 dark:hover:text-surface-200'" @click="model = tab.key">
            {{ tab.label }}
        </button>
    </div>
</template>
