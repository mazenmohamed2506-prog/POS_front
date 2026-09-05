<template>
    <PrimeSelect
        v-bind="$attrs"
        unstyled
        :pt="theme"
        showClear
        filterPlaceholder="ابحث هنا..."
        :ptOptions="{
            mergeProps: ptViewMerge,
        }"
    >
        <template #dropdownicon>
            <ChevronDownIcon class="transition-transform duration-200" />
        </template>
        <template #loadingicon>
            <SpinnerIcon class="animate-spin text-primary-500" />
        </template>
        <template #filtericon>
            <SearchIcon class="text-surface-400" />
        </template>
        <template #clearicon="{ clearCallback }">
            <TimesIcon
                @click.stop="clearCallback"
                class="text-surface-400 hover:text-surface-600 dark:hover:text-surface-200 transition-colors absolute top-1/2 -mt-2 end-9 cursor-pointer"
            />
        </template>
        <template #empty>
            <div class="py-4 text-center text-xs font-bold text-surface-400 dark:text-surface-500 flex flex-col items-center gap-1.5">
                <SearchIcon class="w-5 h-5 text-surface-300 dark:text-surface-600" />
                <span>لا توجد خيارات متاحة</span>
            </div>
        </template>
        <template #emptyfilter>
            <div class="py-4 text-center text-xs font-bold text-surface-400 dark:text-surface-500 flex flex-col items-center gap-1.5">
                <SearchIcon class="w-5 h-5 text-surface-300 dark:text-surface-600" />
                <span>لا توجد نتائج مطابقة للبحث</span>
            </div>
        </template>
        <template v-for="(_, slotName) in $slots" #[slotName]="slotProps">
            <slot :name="slotName" v-bind="slotProps ?? {}" />
        </template>
    </PrimeSelect>
</template>

<script setup lang="ts">
import ChevronDownIcon from "@primevue/icons/chevrondown";
import SearchIcon from "@primevue/icons/search";
import SpinnerIcon from "@primevue/icons/spinner";
import TimesIcon from "@primevue/icons/times";
import PrimeSelect, {
    type SelectPassThroughOptions,
} from "primevue/select";
import { ref } from "vue";
import { ptViewMerge } from "./utils";

defineOptions({
    inheritAttrs: false
});

const theme = ref<SelectPassThroughOptions>({
    root: `inline-flex items-center cursor-pointer relative select-none rounded-xl p-fluid:flex
        bg-surface-0 dark:bg-surface-900
        border border-surface-200 hover:border-primary-400 dark:border-surface-700 dark:hover:border-primary-500
        p-focus:border-primary-500 p-focus:ring-2 p-focus:ring-primary-500/20
        p-filled:bg-surface-50 dark:p-filled:bg-surface-850
        p-invalid:border-rose-500 dark:p-invalid:border-rose-400
        p-disabled:bg-surface-100 p-disabled:text-surface-400 dark:p-disabled:bg-surface-800 dark:p-disabled:text-surface-500 p-disabled:pointer-events-none
        shadow-xs hover:shadow-sm
        transition-all duration-200`,
    label: `block whitespace-nowrap overflow-hidden flex-auto w-[1%]
        py-2 px-3.5 overflow-ellipsis font-semibold text-xs md:text-sm
        p-clearable:pe-8 p-empty:overflow-hidden p-empty:opacity-0 p-editable:cursor-default
        text-surface-800 dark:text-surface-100 bg-transparent border-none outline-none
        p-placeholder:text-surface-400 dark:p-placeholder:text-surface-500
        p-disabled:text-surface-400 dark:p-disabled:text-surface-500
        p-small:text-xs p-small:px-2.5 p-small:py-1.5
        p-large:text-base p-large:px-4 p-large:py-3`,
    dropdown: `flex items-center justify-center shrink-0 bg-transparent
        text-surface-400 hover:text-surface-600 dark:text-surface-500 dark:hover:text-surface-300 w-9 rounded-e-xl transition-colors`,
    overlay: `absolute top-0 left-0 rounded-2xl p-portal-self:min-w-full z-[9999]
        bg-surface-0/98 dark:bg-surface-900/98 backdrop-blur-2xl
        border border-surface-200 dark:border-surface-750
        text-surface-800 dark:text-surface-100
        shadow-2xl ring-1 ring-black/5 dark:ring-white/10 overflow-hidden`,
    header: `p-2 border-b border-surface-100 dark:border-surface-800 bg-surface-50/70 dark:bg-surface-950/70`,
    pcFilterContainer: {
        root: `relative w-full flex items-center`,
    },
    pcFilter: {
        root: `w-full appearance-none rounded-xl outline-none
            bg-surface-0 dark:bg-surface-900
            text-surface-800 dark:text-surface-100 text-xs md:text-sm font-medium
            placeholder:text-surface-400 dark:placeholder:text-surface-500
            border border-surface-200 dark:border-surface-700
            enabled:hover:border-primary-400 dark:enabled:hover:border-primary-500
            enabled:focus:border-primary-500 enabled:focus:ring-2 enabled:focus:ring-primary-500/20
            disabled:bg-surface-100 disabled:text-surface-400
            dark:disabled:bg-surface-800 dark:disabled:text-surface-500
            ps-8 pe-3 py-2 p-fluid:w-full
            transition-all duration-200`,
    },
    pcFilterIconContainer: {
        root: `absolute top-1/2 -translate-y-1/2 leading-none start-2.5 z-1 text-surface-400 pointer-events-none`,
    },
    listContainer: `overflow-auto max-h-[16rem] p-1.5`,
    list: `m-0 p-0 list-none gap-0.5 flex flex-col`,
    optionGroup: `m-0 px-3 py-2 bg-transparent text-surface-500 dark:text-surface-400 text-xs font-bold uppercase tracking-wider`,
    optionGroupLabel: ``,
    option: `cursor-pointer font-semibold whitespace-nowrap relative overflow-hidden flex items-center
        px-3.5 py-2 border-none text-surface-700 dark:text-surface-200 bg-transparent rounded-xl text-xs md:text-sm
        p-focus:bg-surface-100 dark:p-focus:bg-surface-800 p-focus:text-surface-900 dark:p-focus:text-surface-0
        p-selected:bg-primary-50 dark:p-selected:bg-primary-950/50 p-selected:text-primary-700 dark:p-selected:text-primary-300 p-selected:font-bold
        p-focus:p-selected:bg-primary-100 dark:p-focus:p-selected:bg-primary-900/60
        transition-all duration-150`,
    optionLabel: ``,
    optionCheckIcon: `relative -ms-[0.375rem] me-[0.375rem] text-primary-600 dark:text-primary-400`,
    optionBlankIcon: ``,
    emptyMessage: `p-4 text-center text-xs font-bold text-surface-400 dark:text-surface-500`,
    virtualScroller: ``,
    transition: {
        enterFromClass: "opacity-0 scale-y-90",
        enterActiveClass:
            "transition duration-150 ease-out",
        leaveActiveClass: "transition-opacity duration-100 ease-in",
        leaveToClass: "opacity-0",
    },
});
</script>
