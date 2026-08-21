import { ref, onMounted, onUnmounted } from "vue";

const deferredPrompt = ref(null);
const isInstalled = ref(false);
const showInstallModal = ref(false);
const isIOS = ref(false);

const checkIfInstalled = () => {
    if (typeof window === "undefined") return false;
    const isStandalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true ||
        document.referrer.includes("android-app://");
    return isStandalone;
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

export function usePwaInstall() {
    const handleBeforeInstallPrompt = (e) => {
        // Prevent default mini-infobar or browser banner
        e.preventDefault();
        // Stash the event so it can be triggered later.
        deferredPrompt.value = e;

        // If not installed and not dismissed in this session, show prompt automatically
        if (!isInstalled.value) {
            const hasDismissed = sessionStorage.getItem("pwa_prompt_dismissed");
            if (!hasDismissed) {
                showInstallModal.value = true;
            }
        }
    };

    const handleAppInstalled = () => {
        isInstalled.value = true;
        showInstallModal.value = false;
        deferredPrompt.value = null;
        console.log("PWA was installed successfully");
    };

    const installApp = async () => {
        if (!deferredPrompt.value) return false;
        try {
            deferredPrompt.value.prompt();
            const choiceResult = await deferredPrompt.value.userChoice;
            if (choiceResult.outcome === "accepted") {
                console.log("User accepted the PWA install prompt");
                isInstalled.value = true;
                showInstallModal.value = false;
            } else {
                console.log("User dismissed the PWA install prompt");
            }
            deferredPrompt.value = null;
            return choiceResult.outcome === "accepted";
        } catch (error) {
            console.error("Error triggering PWA install prompt:", error);
            return false;
        }
    };

    const dismissPrompt = (rememberForSession = true) => {
        showInstallModal.value = false;
        if (rememberForSession) {
            sessionStorage.setItem("pwa_prompt_dismissed", "true");
        }
    };

    const openPrompt = () => {
        showInstallModal.value = true;
    };

    onMounted(() => {
        isInstalled.value = checkIfInstalled();
        isIOS.value = checkIfIOS();

        window.addEventListener(
            "beforeinstallprompt",
            handleBeforeInstallPrompt
        );
        window.addEventListener("appinstalled", handleAppInstalled);

        // For iOS devices where beforeinstallprompt doesn't fire
        if (isIOS.value && !isInstalled.value) {
            const hasDismissed = sessionStorage.getItem("pwa_prompt_dismissed");
            if (!hasDismissed) {
                showInstallModal.value = true;
            }
        }
    });

    onUnmounted(() => {
        window.removeEventListener(
            "beforeinstallprompt",
            handleBeforeInstallPrompt
        );
        window.removeEventListener("appinstalled", handleAppInstalled);
    });

    return {
        isInstalled,
        deferredPrompt,
        showInstallModal,
        isIOS,
        installApp,
        dismissPrompt,
        openPrompt,
    };
}
