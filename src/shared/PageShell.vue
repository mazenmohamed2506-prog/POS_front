<script setup>
import { ArrowRight } from "lucide-vue-next";
defineProps({ title: String, subtitle: String, icon: [Object, Function], back: String });
</script>

<template>
    <div class="p-4 max-w-screen-2xl mx-auto flex flex-col gap-4">
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div class="min-w-0">
                <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-50 flex items-center gap-2.5">
                    <router-link v-if="back" :to="back" class="text-surface-500 hover:text-primary" aria-label="back"><ArrowRight :size="22" class="ltr:rotate-180" /></router-link>
                    <component :is="icon" v-if="icon" class="text-primary shrink-0" :size="26" />
                    <span class="truncate">{{ title }}</span><slot name="badge" />
                </h1>
                <p v-if="subtitle" class="text-sm text-surface-500 mt-1">{{ subtitle }}</p>
            </div>
            <div class="flex flex-wrap items-center gap-2"><slot name="actions" /></div>
        </div>
        <slot />
    </div>
</template>
