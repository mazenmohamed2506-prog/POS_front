import { fileURLToPath, URL } from "node:url";

import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import vueDevTools from "vite-plugin-vue-devtools";
import AutoImport from "unplugin-auto-import/vite";
import tailwindcss from "@tailwindcss/vite";
import Components from "unplugin-vue-components/vite";

//import federation from "@originjs/vite-plugin-federation";

import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
    base: "/",
    plugins: [
        vue(),
        vueDevTools(),
        tailwindcss(),
        AutoImport({
            dts: true,
            dirs: ["src/stores", "src/utilities", "src/volt", "src/composables"],
            imports: [
                "vue",
                "vue-router",
                "vee-validate",
                {
                    "primevue/usetoast": ["useToast"],
                },
            ],
        }),
        Components({
            dts: true,
            dirs: ["src/components", "src/volt"],
        }),
        VitePWA({
            registerType: "autoUpdate",
            includeAssets: [
                "favicon.ico",
                "apple-touch-icon.png",
                "safari-pinned-tab.svg",
                "android-chrome-192x192.png",
                "android-chrome-512x512.png",
                "icon.png",
            ],
            manifest: {
                name: "نظام نقطة البيع - POS System",
                short_name: "نظام POS",
                description: "نظام متكامل لنقاط البيع وإدارة المبيعات والمخزون",
                theme_color: "#18181b",
                background_color: "#18181b",
                display: "standalone",
                orientation: "any",
                scope: "/",
                start_url: "/",
                dir: "rtl",
                lang: "ar",
                icons: [
                    {
                        src: "/android-chrome-192x192.png",
                        sizes: "192x192",
                        type: "image/png",
                    },
                    {
                        src: "/android-chrome-512x512.png",
                        sizes: "512x512",
                        type: "image/png",
                    },
                    {
                        src: "/android-chrome-512x512.png",
                        sizes: "512x512",
                        type: "image/png",
                        purpose: "any maskable",
                    },
                ],
            },
            workbox: {
                globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2,ttf}"],
                cleanupOutdatedCaches: true,
                navigateFallback: "/index.html",
                navigateFallbackDenylist: [/^\/api\//],
            },
            devOptions: {
                enabled: true,
                type: "module",
            },
        }),
    ],

    resolve: {
        alias: {
            "@": fileURLToPath(new URL("./src", import.meta.url)),
            "@volt": fileURLToPath(new URL("./src/volt", import.meta.url)),
            "@components": fileURLToPath(new URL("./src/components", import.meta.url)),
            "@utilities": fileURLToPath(new URL("./src/utilities", import.meta.url)),
            "@stores": fileURLToPath(new URL("./src/stores", import.meta.url)),
            "@router": fileURLToPath(new URL("./src/router", import.meta.url)),
            "@views": fileURLToPath(new URL("./src/views", import.meta.url)),
            "@assets": fileURLToPath(new URL("./src/assets", import.meta.url)),
            "@projects": fileURLToPath(new URL("./src/projects", import.meta.url)),
        },
    },
    server: {
        open: "/login",
    },
});
/* Developed by: MSDC, Copyright 2026. All rights reserved. ~ el-bob */