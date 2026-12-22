<script setup lang="ts">
/** Status pill. Same props as PrimeVue's Tag (value, severity), styled for the unstyled theme. */
defineProps<{ value?: string | number; severity?: string }>();
const tones: Record<string, string> = {
    success: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200',
    info: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200',
    warn: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200',
    danger: 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-200',
    contrast: 'bg-surface-800 text-surface-0 dark:bg-surface-200 dark:text-surface-900',
    secondary: 'bg-surface-200 text-surface-700 dark:bg-surface-700 dark:text-surface-200'
};
</script>

<template>
    <span class="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-bold whitespace-nowrap" :class="tones[severity ?? ''] ?? 'bg-primary-100 text-primary-800 dark:bg-primary-900/50 dark:text-primary-200'"><slot>{{ value }}</slot></span>
</template>
