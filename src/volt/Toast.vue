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
    root: `w-[430px] max-w-[94vw] rounded-2xl shadow-2xl z-[99999] pointer-events-auto
        p-top-center:-translate-x-1/2 p-bottom-center:-translate-x-1/2
        p-center:min-w-[20vw] p-center:-translate-x-1/2 p-center:-translate-y-1/2`,
    message: `border backdrop-blur-xl rounded-2xl shadow-xl transition-all duration-200 overflow-hidden ring-1 ring-black/5 dark:ring-white/10
        p-info:bg-sky-50/95 p-info:border-sky-300/80 p-info:text-sky-950 dark:p-info:bg-sky-950/90 dark:p-info:border-sky-700/60 dark:p-info:text-sky-50
        p-success:bg-emerald-50/95 p-success:border-emerald-300/80 p-success:text-emerald-950 dark:p-success:bg-emerald-950/90 dark:p-success:border-emerald-700/60 dark:p-success:text-emerald-50
        p-warn:bg-amber-50/95 p-warn:border-amber-300/80 p-warn:text-amber-950 dark:p-warn:bg-amber-950/90 dark:p-warn:border-amber-700/60 dark:p-warn:text-amber-50
        p-error:bg-rose-50/95 p-error:border-rose-300/80 p-error:text-rose-950 dark:p-error:bg-rose-950/90 dark:p-error:border-rose-700/60 dark:p-error:text-rose-50
        p-secondary:bg-surface-100 p-secondary:border-surface-200 p-secondary:text-surface-800 dark:p-secondary:bg-surface-800 dark:p-secondary:border-surface-700 dark:p-secondary:text-surface-100
        p-contrast:bg-surface-900 p-contrast:border-surface-950 p-contrast:text-surface-50 dark:p-contrast:bg-surface-0 dark:p-contrast:border-surface-100 dark:p-contrast:text-surface-950`,
    messageContent: `flex items-start p-4 gap-3.5 w-full`,
    messageIcon: `flex-shrink-0 text-xl w-5 h-5 mt-0.5
        p-info:text-sky-600 dark:p-info:text-sky-400
        p-success:text-emerald-600 dark:p-success:text-emerald-400
        p-warn:text-amber-600 dark:p-warn:text-amber-400
        p-error:text-rose-600 dark:p-error:text-rose-400`,
    messageText: `flex-auto flex flex-col gap-1 min-w-0`,
    summary: `font-bold text-sm leading-snug tracking-tight`,
    detail: `font-medium text-xs leading-relaxed opacity-90 break-words`,
    buttonContainer: ``,
    closeButton: `ms-auto flex-shrink-0 flex items-center justify-center cursor-pointer bg-transparent select-none
        transition-all duration-200 text-inherit w-7 h-7 rounded-lg p-0 border-none opacity-60 hover:opacity-100
        hover:bg-black/5 dark:hover:bg-white/10 focus-visible:outline-none`,
    closeIcon: `text-xs w-3.5 h-3.5`,
    transition: {
        enterFromClass: 'opacity-0 translate-y-3 scale-95',
        enterActiveClass: 'transition-all duration-200 ease-out',
        leaveFromClass: 'max-h-[500px] opacity-100 scale-100',
        leaveActiveClass: 'transition-all duration-200 ease-in',
        leaveToClass: 'max-h-0 opacity-0 scale-95 mb-0 overflow-hidden'
    }
});
</script>
