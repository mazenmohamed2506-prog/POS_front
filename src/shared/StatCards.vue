<script setup>
/** Row of figures: [{ label, value, tone: good|bad|warn, hint }]. */
defineProps({ items: { type: Array, required: true } });
const tones = { good: "text-emerald-600 dark:text-emerald-400", bad: "text-red-600 dark:text-red-400", warn: "text-amber-600 dark:text-amber-400" };
</script>

<template>
    <div class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <component :is="s.to ? 'router-link' : 'div'" v-for="s in items" :key="s.label" :to="s.to" class="content-card p-4">
            <div class="text-xs font-bold text-surface-500">{{ s.label }}</div>
            <div class="text-xl font-bold mt-1 tabular-nums" :class="tones[s.tone]">{{ s.value }}</div>
            <div v-if="s.hint" class="text-xs text-surface-500 mt-0.5">{{ s.hint }}</div>
        </component>
    </div>
</template>
