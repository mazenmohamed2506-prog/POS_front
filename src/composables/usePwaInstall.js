import { ref, computed, onMounted, onUnmounted } from "vue";

const deferredPrompt = ref(null);
const isInstalled = ref(false);
const showInstallModal = ref(false);
const isIOS = ref(false);

const checkIfInstalled = () => {
    if (typeof window === "undefined") return false;
    const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.matchMedia("(display-mode: window-controls-overlay)").matches ||
        window.navigator.standalone === true ||
        document.referrer.includes("android-app://");
    return !!isStandalone;
};

const checkIfIOS = () => {
    if (typeof window === "undefined") return false;
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    const isSafari =
        /safari/.test(userAgent) &&
        !/chrome|crios|fxios|opera|edge|edg/i.test(userAgent);
    return isIosDevice && isSafari;
};

// Global listener setup immediately
if (typeof window !== "undefined") {
    isInstalled.value = checkIfInstalled();
    isIOS.value = checkIfIOS();

    window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredPrompt.value = e;
        console.log("[PWA] beforeinstallprompt captured and ready");
    });

    window.addEventListener("appinstalled", () => {
        isInstalled.value = true;
        showInstallModal.value = false;
        deferredPrompt.value = null;
        console.log("[PWA] App successfully installed");
    });
}

export function usePwaInstall() {
    const canInstall = computed(() => !isInstalled.value && (!!deferredPrompt.value || isIOS.value));

    const installApp = async () => {
        if (deferredPrompt.value) {
            try {
                deferredPrompt.value.prompt();
                const choiceResult = await deferredPrompt.value.userChoice;
                if (choiceResult.outcome === "accepted") {
                    console.log("[PWA] User accepted install prompt");
                    isInstalled.value = true;
                    showInstallModal.value = false;
                } else {
                    console.log("[PWA] User dismissed install prompt");
                }
                deferredPrompt.value = null;
                return choiceResult.outcome === "accepted";
            } catch (error) {
                console.error("[PWA] Error triggering install prompt:", error);
                showInstallModal.value = true;
                return false;
            }
        } else {
            // Show modal with instructions (e.g. for desktop Chrome/Edge or iOS)
            showInstallModal.value = true;
            return false;
        }
    };

    const dismissPrompt = (rememberForSession = true) => {
        showInstallModal.value = false;
        if (rememberForSession && typeof sessionStorage !== "undefined") {
            sessionStorage.setItem("pwa_prompt_dismissed", "true");
        }
    };

    const openPrompt = () => {
        if (deferredPrompt.value) {
            installApp();
        } else {
            showInstallModal.value = true;
        }
    };

    onMounted(() => {
        isInstalled.value = checkIfInstalled();
        isIOS.value = checkIfIOS();
    });

    return {
        isInstalled,
        deferredPrompt,
        canInstall,
        showInstallModal,
        isIOS,
        installApp,
        dismissPrompt,
        openPrompt,
    };
}
