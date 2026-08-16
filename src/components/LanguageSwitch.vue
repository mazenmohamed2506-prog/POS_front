<template>
    <button
        type="button"
        @click="toggleLanguage"
        class="lang-switch-btn"
        :title="currentLocale === 'ar' ? 'Switch to English' : 'التحويل إلى العربية'"
        :aria-label="currentLocale === 'ar' ? 'Switch to English' : 'التحويل إلى العربية'"
    >
        <Languages class="w-4 h-4 text-primary-600 dark:text-primary-400" />
        <span class="lang-text font-bold text-xs">
            {{ currentLocale === 'ar' ? 'EN' : 'عربي' }}
        </span>
    </button>
</template>

<script setup>
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { usePrimeVue } from "primevue/config";
import { Languages } from "lucide-vue-next";
import { setAppLocale } from "@/i18n";

const { locale } = useI18n();
const primevue = usePrimeVue();

const currentLocale = computed(() => locale.value);

const toggleLanguage = () => {
    const nextLocale = currentLocale.value === "ar" ? "en" : "ar";
    setAppLocale(nextLocale, primevue);
};
</script>

<style scoped>
.lang-switch-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.35rem;
    height: 2.25rem;
    padding: 0 0.65rem;
    border-radius: 9999px;
    background-color: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    color: var(--p-surface-800);
    cursor: pointer;
    transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.dark .lang-switch-btn {
    background-color: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-100);
}

.lang-switch-btn:hover {
    background-color: var(--p-surface-100);
    border-color: var(--p-primary-300);
    transform: translateY(-1px);
}

.dark .lang-switch-btn:hover {
    background-color: var(--p-surface-700);
    border-color: var(--p-primary-500);
}

.lang-text {
    letter-spacing: 0.025em;
}
</style>
