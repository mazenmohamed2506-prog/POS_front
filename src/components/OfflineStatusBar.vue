<template>
    <Transition name="offline-bar-slide">
        <div v-if="showBar" class="offline-status-bar" :class="{ 'is-syncing': offlineSyncStore.isSyncing }">
            <div class="offline-status-bar__content">
                <!-- Offline indicator -->
                <div class="offline-status-bar__left">
                    <div class="offline-status-bar__icon-wrapper" :class="statusIconClass">
                        <WifiOff v-if="!isOnline" :size="16" />
                        <RefreshCw v-else-if="offlineSyncStore.isSyncing" :size="16" class="spin-icon" />
                        <CloudUpload v-else :size="16" />
                    </div>
                    <span class="offline-status-bar__label">{{ statusLabel }}</span>
                </div>

                <!-- Pending count badge -->
                <div class="offline-status-bar__right">
                    <div v-if="offlineSyncStore.pendingCount > 0" class="offline-status-bar__badge">
                        <Package :size="14" />
                        <span>{{ offlineSyncStore.pendingCount }} {{ offlineSyncStore.pendingCount === 1 ? 'طلب معلق' : 'طلبات معلقة' }}</span>
                    </div>
                    <button
                        v-if="isOnline && offlineSyncStore.pendingCount > 0 && !offlineSyncStore.isSyncing"
                        class="offline-status-bar__sync-btn"
                        @click="offlineSyncStore.manualSync()"
                        title="مزامنة يدوية"
                    >
                        <RefreshCw :size="14" />
                        مزامنة الآن
                    </button>
                </div>
            </div>

            <!-- Sync progress bar -->
            <div v-if="offlineSyncStore.isSyncing && offlineSyncStore.syncProgress.total > 0" class="offline-status-bar__progress">
                <div
                    class="offline-status-bar__progress-fill"
                    :style="{ width: progressPercent + '%' }"
                />
            </div>
        </div>
    </Transition>
</template>

<script setup>
import { computed } from "vue";
import { useNetworkStatus } from "@/composables/useNetworkStatus";
import { useOfflineSyncStore } from "@/modules/pos/stores/offlineSyncStore";
import { WifiOff, RefreshCw, CloudUpload, Package } from "lucide-vue-next";

const { isOnline } = useNetworkStatus();
const offlineSyncStore = useOfflineSyncStore();

const showBar = computed(() => {
    return !isOnline.value || offlineSyncStore.pendingCount > 0 || offlineSyncStore.isSyncing;
});

const statusLabel = computed(() => {
    if (!isOnline.value) return "وضع عدم الاتصال — الطلبات تُحفظ محليًا";
    if (offlineSyncStore.isSyncing) return "جاري المزامنة مع السيرفر...";
    if (offlineSyncStore.pendingCount > 0) return "متصل — يوجد طلبات في انتظار المزامنة";
    return "";
});

const statusIconClass = computed(() => ({
    "icon-offline": !isOnline.value,
    "icon-syncing": isOnline.value && offlineSyncStore.isSyncing,
    "icon-pending": isOnline.value && !offlineSyncStore.isSyncing && offlineSyncStore.pendingCount > 0,
}));

const progressPercent = computed(() => {
    const { total, done } = offlineSyncStore.syncProgress;
    if (total === 0) return 0;
    return Math.round((done / total) * 100);
});
</script>

<style scoped>
/* ─── Slide transition ─── */
.offline-bar-slide-enter-active,
.offline-bar-slide-leave-active {
    transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}
.offline-bar-slide-enter-from,
.offline-bar-slide-leave-to {
    transform: translateY(-100%);
    opacity: 0;
}

/* ─── Main bar ─── */
.offline-status-bar {
    background: linear-gradient(135deg, #dc2626 0%, #b91c1c 100%);
    color: #fff;
    font-size: 0.8rem;
    font-weight: 600;
    z-index: 9999;
    position: relative;
    box-shadow: 0 2px 12px rgba(220, 38, 38, 0.3);
}

.offline-status-bar.is-syncing {
    background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
    box-shadow: 0 2px 12px rgba(37, 99, 235, 0.3);
}

.offline-status-bar__content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 1rem;
    gap: 0.75rem;
}

/* ─── Left side ─── */
.offline-status-bar__left {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.offline-status-bar__icon-wrapper {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 50%;
    flex-shrink: 0;
}

.icon-offline {
    background: rgba(255, 255, 255, 0.2);
    animation: pulse-offline 2s ease-in-out infinite;
}

.icon-syncing {
    background: rgba(255, 255, 255, 0.2);
}

.icon-pending {
    background: rgba(255, 255, 255, 0.15);
}

@keyframes pulse-offline {
    0%, 100% { box-shadow: 0 0 0 0 rgba(255, 255, 255, 0.3); }
    50% { box-shadow: 0 0 0 8px rgba(255, 255, 255, 0); }
}

.offline-status-bar__label {
    white-space: nowrap;
}

/* ─── Right side ─── */
.offline-status-bar__right {
    display: flex;
    align-items: center;
    gap: 0.625rem;
}

.offline-status-bar__badge {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    background: rgba(255, 255, 255, 0.2);
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 700;
    backdrop-filter: blur(4px);
}

.offline-status-bar__sync-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    background: rgba(255, 255, 255, 0.2);
    border: 1px solid rgba(255, 255, 255, 0.3);
    color: #fff;
    padding: 0.2rem 0.6rem;
    border-radius: 6px;
    font-family: inherit;
    font-size: 0.72rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
}

.offline-status-bar__sync-btn:hover {
    background: rgba(255, 255, 255, 0.35);
}

/* ─── Progress bar ─── */
.offline-status-bar__progress {
    height: 3px;
    background: rgba(255, 255, 255, 0.15);
}

.offline-status-bar__progress-fill {
    height: 100%;
    background: rgba(255, 255, 255, 0.7);
    transition: width 0.3s ease;
    border-radius: 0 3px 3px 0;
}

/* ─── Spinning icon ─── */
.spin-icon {
    animation: spin 1s linear infinite;
}

@keyframes spin {
    to { transform: rotate(360deg); }
}

/* ─── Dark mode adjustments ─── */
:root.dark .offline-status-bar {
    background: linear-gradient(135deg, #991b1b 0%, #7f1d1d 100%);
}

:root.dark .offline-status-bar.is-syncing {
    background: linear-gradient(135deg, #1e40af 0%, #1e3a8a 100%);
}
</style>
