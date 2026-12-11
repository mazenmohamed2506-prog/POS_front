<template>
    <Teleport to="body">
        <Transition name="pwa-fade">
            <div
                v-if="showInstallModal && !isInstalled"
                class="pwa-install-overlay fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
                dir="rtl"
                @click.self="dismissPrompt(true)"
            >
                <div
                    class="pwa-install-card relative w-full max-w-md overflow-hidden rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl transition-all duration-300 animate-in fade-in zoom-in-95"
                >
                    <!-- Decorative top gradient bar -->
                    <div class="h-2 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500"></div>

                    <!-- Close button -->
                    <button
                        type="button"
                        class="absolute top-4 left-4 p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        title="إغلاق"
                        @click="dismissPrompt(true)"
                    >
                        <X :size="20" />
                    </button>

                    <div class="p-6 text-center">
                        <!-- App Icon with glow -->
                        <div class="relative mx-auto mb-4 w-20 h-20 flex items-center justify-center">
                            <div class="absolute inset-0 rounded-2xl bg-emerald-500/20 dark:bg-emerald-500/30 blur-lg"></div>
                            <img
                                src="/android-chrome-192x192.png"
                                alt="Kaya Agency"
                                class="relative w-16 h-16 rounded-2xl shadow-md object-cover border border-white/20 dark:border-zinc-700 bg-zinc-900 p-0.5 overflow-hidden"
                                onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"
                            />
                            <!-- Fallback Icon if image fails -->
                            <div
                                style="display: none;"
                                class="relative w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 items-center justify-center text-white shadow-md"
                            >
                                <ShoppingBag :size="32" />
                            </div>
                        </div>

                        <!-- Title & Subtitle -->
                        <h3 class="text-xl font-bold text-zinc-900 dark:text-white mb-2">
                            تثبيت تطبيق نقطة البيع
                        </h3>
                        <p class="text-sm text-zinc-600 dark:text-zinc-400 mb-6 leading-relaxed">
                            قم بتثبيت التطبيق على جهازك للوصول السريع وتجربة استخدام سريعة ومستقرة حتى بدون اتصال بالإنترنت.
                        </p>

                        <!-- Features list -->
                        <div class="space-y-3 text-right bg-zinc-50 dark:bg-zinc-800/60 rounded-xl p-4 mb-6 border border-zinc-100 dark:border-zinc-800">
                            <div class="flex items-center gap-3">
                                <div class="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <Zap :size="18" />
                                </div>
                                <span class="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200">
                                    سرعة فائقة وفتح فوري من سطح المكتب
                                </span>
                            </div>

                            <div class="flex items-center gap-3">
                                <div class="w-8 h-8 rounded-lg bg-teal-100 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                                    <WifiOff :size="18" />
                                </div>
                                <span class="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200">
                                    يعمل بدون إنترنت مع مزامنة فورية
                                </span>
                            </div>

                            <div class="flex items-center gap-3">
                                <div class="w-8 h-8 rounded-lg bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                                    <MonitorSmartphone :size="18" />
                                </div>
                                <span class="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200">
                                    واجهة كاملة بدون شريط المتصفح
                                </span>
                            </div>
                        </div>

                        <!-- iOS Safari Step-by-Step Instructions -->
                        <div
                            v-if="isIOS"
                            class="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl p-3.5 mb-5 text-right text-xs text-blue-900 dark:text-blue-200 leading-relaxed"
                        >
                            <p class="font-bold mb-1 flex items-center gap-1.5">
                                <Share :size="16" class="text-blue-600 dark:text-blue-400 inline" />
                                طريقة التثبيت على أجهزة آبل (iOS):
                            </p>
                            <ol class="list-decimal list-inside space-y-1 text-blue-800 dark:text-blue-300">
                                <li>اضغط على زر المشاركة <span class="font-bold underline">Share</span> أسفل شاشة Safari.</li>
                                <li>اختر <span class="font-bold underline">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</span>.</li>
                            </ol>
                        </div>

                        <!-- Action buttons -->
                        <div class="flex flex-col sm:flex-row items-center gap-3">
                            <button
                                v-if="!isIOS"
                                type="button"
                                :disabled="isInstalling"
                                class="w-full flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-98 text-white font-bold text-sm shadow-lg shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
                                @click="handleInstallClick"
                            >
                                <Download :size="18" />
                                <span>{{ isInstalling ? 'جاري التثبيت...' : 'تثبيت التطبيق الآن' }}</span>
                            </button>

                            <button
                                v-else
                                type="button"
                                class="w-full flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-md transition-all cursor-pointer"
                                @click="dismissPrompt(true)"
                            >
                                فهمت ذلك
                            </button>

                            <button
                                type="button"
                                class="w-full sm:w-auto py-2.5 px-5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium text-sm transition-colors cursor-pointer"
                                @click="dismissPrompt(true)"
                            >
                                لاحقاً
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<script setup>
import { ref } from "vue";
import { usePwaInstall } from "@/composables/usePwaInstall";
import {
    Download,
    X,
    Zap,
    WifiOff,
    MonitorSmartphone,
    ShoppingBag,
    Share
} from "lucide-vue-next";

const {
    isInstalled,
    showInstallModal,
    isIOS,
    installApp,
    dismissPrompt
} = usePwaInstall();

const isInstalling = ref(false);

async function handleInstallClick() {
    isInstalling.value = true;
    try {
        await installApp();
    } finally {
        isInstalling.value = false;
    }
}
</script>

<style scoped>
.pwa-fade-enter-active,
.pwa-fade-leave-active {
    transition: opacity 0.25s ease;
}

.pwa-fade-enter-from,
.pwa-fade-leave-to {
    opacity: 0;
}
</style>
