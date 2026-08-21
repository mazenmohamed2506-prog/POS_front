/**
 * useNetworkStatus — Vue 3 composable for reactive network status detection.
 *
 * Uses navigator.onLine + 'online'/'offline' window events.
 * Provides:
 *   - isOnline (ref<boolean>)
 *   - onOnline(callback)   — register a callback for when the network comes back
 *   - onOffline(callback)  — register a callback for when the network drops
 */
import { ref, onUnmounted } from "vue";

// ── Shared singleton state ──────────────────────────────────────
const isOnline = ref(navigator.onLine);
const onlineCallbacks = new Set();
const offlineCallbacks = new Set();
let listenersAttached = false;

function handleOnline() {
    isOnline.value = true;
    onlineCallbacks.forEach((cb) => {
        try { cb(); } catch (e) { console.error("[useNetworkStatus] onOnline callback error:", e); }
    });
}

function handleOffline() {
    isOnline.value = false;
    offlineCallbacks.forEach((cb) => {
        try { cb(); } catch (e) { console.error("[useNetworkStatus] onOffline callback error:", e); }
    });
}

function ensureListeners() {
    if (listenersAttached) return;
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    listenersAttached = true;
}

// ── Composable ──────────────────────────────────────────────────
export function useNetworkStatus() {
    ensureListeners();

    /**
     * Register a callback that fires when the browser goes online.
     * Automatically cleaned up when the component unmounts.
     */
    function onOnline(cb) {
        onlineCallbacks.add(cb);
        // Auto-cleanup when the calling component unmounts
        try {
            onUnmounted(() => onlineCallbacks.delete(cb));
        } catch {
            // Called outside setup — caller must manage lifecycle
        }
    }

    /**
     * Register a callback that fires when the browser goes offline.
     */
    function onOffline(cb) {
        offlineCallbacks.add(cb);
        try {
            onUnmounted(() => offlineCallbacks.delete(cb));
        } catch {
            // Called outside setup — caller must manage lifecycle
        }
    }

    return { isOnline, onOnline, onOffline };
}

// ── Non-composable helpers (for use outside components) ─────────
export function getIsOnline() {
    ensureListeners();
    return isOnline;
}

export function registerOnlineCallback(cb) {
    ensureListeners();
    onlineCallbacks.add(cb);
    return () => onlineCallbacks.delete(cb);
}

export function registerOfflineCallback(cb) {
    ensureListeners();
    offlineCallbacks.add(cb);
    return () => offlineCallbacks.delete(cb);
}
