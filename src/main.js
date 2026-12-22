import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import PrimeVue from "primevue/config";
import router from "./router";
import "./assets/main.css";
import ToastService from "primevue/toastservice";
import Tooltip from 'primevue/tooltip';
import { importIcons } from "@/assets/icons/icons.js";
import Column from "primevue/column";
import Tag from "@/volt/Tag.vue";
import ProgressSpinner from "primevue/progressspinner";

import { i18n, primeVueLocales, applyLocaleAttributes } from "./i18n";
import { registerSW } from "virtual:pwa-register";

// Register PWA Service Worker
if ("serviceWorker" in navigator) {
    registerSW({
        immediate: true,
        onNeedRefresh() {
            console.log("[PWA] Update available");
        },
        onOfflineReady() {
            console.log("[PWA] App is ready for offline usage");
        },
        onRegisterError(error) {
            console.error("[PWA] Service Worker registration failed:", error);
        }
    });
}

// Locale & Direction Setup
const savedLocale = localStorage.getItem("selectedLocale") || "ar";
applyLocaleAttributes(savedLocale);

// Default to light (white) mode if no theme preference has been saved yet
if (!localStorage.getItem("vueuse-color-scheme")) {
    localStorage.setItem("vueuse-color-scheme", "light");
    document.documentElement.classList.remove("dark");
}

const app = createApp(App);

app.use(createPinia());
app.use(i18n);
app.use(router);
app.use(PrimeVue, {
    unstyled: true,
    locale: primeVueLocales[savedLocale] || primeVueLocales.ar
});
app.use(ToastService);

app.component("Column", Column);
app.component("Tag", Tag);
app.component("ProgressSpinner", ProgressSpinner);

app.directive("tooltip", Tooltip);

// Global click-outside directive
app.directive("click-outside", {
    mounted(el, binding) {
        el._clickOutsideHandler = (event) => {
            if (!el.contains(event.target)) {
                binding.value(event);
            }
        };
        document.addEventListener("pointerdown", el._clickOutsideHandler);
    },
    unmounted(el) {
        document.removeEventListener("pointerdown", el._clickOutsideHandler);
    }
});

importIcons(app);

app.mount("#app");