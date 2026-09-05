<template>
    <Toast
        unstyled
        :pt="theme"
        :ptOptions="{
            mergeProps: ptViewMerge
        }"
    >
        <template #closeicon>
            <TimesIcon />
        </template>
        <template v-for="(_, slotName) in $slots" #[slotName]="slotProps">
            <slot :name="slotName" v-bind="slotProps ?? {}" />
        </template>
    </Toast>
</template>

<script setup lang="ts">
import TimesIcon from '@primevue/icons/times';
import Toast, { type ToastPassThroughOptions, type ToastProps } from 'primevue/toast';
import { ref } from 'vue';
import { ptViewMerge } from './utils';

interface Props extends /* @vue-ignore */ ToastProps {}
defineProps<Props>();

const theme = ref<ToastPassThroughOptions>({
    root: `w-[420px] max-w-[92vw] rounded-2xl shadow-2xl z-[99999]
        p-top-center:-translate-x-1/2 p-bottom-center:-translate-x-1/2
        p-center:min-w-[20vw] p-center:-translate-x-1/2 p-center:-translate-y-1/2`,
    message: `mb-3 border backdrop-blur-md rounded-2xl shadow-xl transition-all duration-300 overflow-hidden
        p-info:bg-sky-50/95 p-info:border-sky-200 p-info:text-sky-900 dark:p-info:bg-sky-950/90 dark:p-info:border-sky-800/60 dark:p-info:text-sky-100
        p-success:bg-emerald-50/95 p-success:border-emerald-200 p-success:text-emerald-900 dark:p-success:bg-emerald-950/90 dark:p-success:border-emerald-800/60 dark:p-success:text-emerald-100
        p-warn:bg-amber-50/95 p-warn:border-amber-200 p-warn:text-amber-900 dark:p-warn:bg-amber-950/90 dark:p-warn:border-amber-800/60 dark:p-warn:text-amber-100
        p-error:bg-rose-50/95 p-error:border-rose-200 p-error:text-rose-900 dark:p-error:bg-rose-950/90 dark:p-error:border-rose-800/60 dark:p-error:text-rose-100
        p-secondary:bg-surface-100 p-secondary:border-surface-200 p-secondary:text-surface-800 dark:p-secondary:bg-surface-800 dark:p-secondary:border-surface-700 dark:p-secondary:text-surface-100
        p-contrast:bg-surface-900 p-contrast:border-surface-950 p-contrast:text-surface-50 dark:p-contrast:bg-surface-0 dark:p-contrast:border-surface-100 dark:p-contrast:text-surface-950`,
    messageContent: `flex items-start p-3.5 gap-3 w-full`,
    messageIcon: `flex-shrink-0 text-lg w-5 h-5 mt-0.5`,
    messageText: `flex-auto flex flex-col gap-1 min-w-0`,
    summary: `font-bold text-sm leading-snug`,
    detail: `font-medium text-xs leading-relaxed text-surface-700 dark:text-surface-200 break-words`,
    buttonContainer: ``,
    closeButton: `ms-auto flex-shrink-0 flex items-center justify-center cursor-pointer bg-transparent select-none
        transition-all duration-200 text-inherit w-7 h-7 rounded-lg p-0 border-none opacity-60 hover:opacity-100
        hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-none`,
    closeIcon: `text-sm w-3.5 h-3.5`,
    transition: {
        enterFromClass: 'opacity-0 translate-y-4 scale-95',
        enterActiveClass: 'transition-all duration-300 ease-out',
        leaveFromClass: 'max-h-[1000px] opacity-100 scale-100',
        leaveActiveClass: 'transition-all duration-300 ease-in',
        leaveToClass: 'max-h-0 opacity-0 scale-90 mb-0 overflow-hidden'
    }
});
</script>
