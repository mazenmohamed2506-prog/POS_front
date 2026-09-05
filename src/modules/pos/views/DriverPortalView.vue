<template>
    <div class="driver-portal-container" dir="rtl">
        <!-- ── HEADER ── -->
        <header class="driver-header">
            <div class="driver-profile">
                <div class="driver-avatar">
                    <span class="avatar-icon">🛵</span>
                    <span class="status-indicator" :class="driverStatusClass"></span>
                </div>
                <div class="driver-meta">
                    <h2 class="driver-name">{{ summary?.driverName || "كابتن التوصيل" }}</h2>
                    <div class="driver-badges">
                        <span class="badge vehicle-badge">
                            {{ formatVehicleType(currentDriver?.vehicleType) }}
                        </span>
                        <span class="badge status-badge" :class="'status-' + summary?.status">
                            {{ summary?.status === 0 ? "🟢 متاح للطلبات" : (summary?.status === 1 ? "🔵 في مشوار" : "⚪ غير متاح") }}
                        </span>
                    </div>
                </div>
            </div>

            <div class="header-actions">
                <button class="btn-icon-refresh" :class="{ 'is-spinning': isRefreshing }" @click="refreshData" title="تحديث البيانات">
                    <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none">
                        <path d="M23 4v6h-6"></path>
                        <path d="M1 20v-6h6"></path>
                        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                    </svg>
                </button>
            </div>
        </header>

        <!-- ── STATS BAR ── -->
        <div class="driver-stats-grid">
            <div class="stat-card active-card">
                <div class="stat-icon-wrap blue">
                    <span class="stat-icon">🛵</span>
                </div>
                <div class="stat-info">
                    <span class="stat-num">{{ summary?.activeTripsCount || 0 }}</span>
                    <span class="stat-label">في المشوار الآن</span>
                </div>
            </div>

            <div class="stat-card delivered-card">
                <div class="stat-icon-wrap green">
                    <span class="stat-icon">✅</span>
                </div>
                <div class="stat-info">
                    <span class="stat-num">{{ summary?.deliveredTodayCount || 0 }}</span>
                    <span class="stat-label">تم تسليمها اليوم</span>
                </div>
            </div>

            <div class="stat-card cash-card">
                <div class="stat-icon-wrap amber">
                    <span class="stat-icon">💵</span>
                </div>
                <div class="stat-info">
                    <span class="stat-num">{{ formatCurrency(summary?.totalCashInCustody || 0) }}</span>
                    <span class="stat-label">نقدية في العهدة</span>
                </div>
            </div>
        </div>

        <!-- ── TABS NAVIGATION ── -->
        <div class="portal-tabs">
            <button class="tab-btn" :class="{ active: activeTab === 'active' }" @click="activeTab = 'active'">
                <span>🛵 الطلبات الحالية</span>
                <span class="tab-count-badge" v-if="activeOrders.length > 0">{{ activeOrders.length }}</span>
            </button>
            <button class="tab-btn" :class="{ active: activeTab === 'history' }" @click="activeTab = 'history'">
                <span>📋 تسليمات اليوم</span>
                <span class="tab-count-badge success" v-if="deliveredOrdersList.length > 0">{{ deliveredOrdersList.length }}</span>
            </button>
        </div>

        <!-- ── TAB CONTENT: ACTIVE TRIPS ── -->
        <main class="portal-content" v-if="activeTab === 'active'">
            <!-- ── LIVE TRIP STOPWATCH BANNER ── -->
            <div v-if="hasActiveTrip && summary?.currentTripStartedAtUtc" class="live-trip-stopwatch-banner">
                <div class="stopwatch-header">
                    <div class="sw-title-group">
                        <span class="live-pulse-dot"></span>
                        <span class="sw-title">الرحلة جارية الآن</span>
                    </div>
                    <div class="sw-timer-digits">
                        ⏱️ {{ tripStopwatchFormatted }}
                    </div>
                </div>

                <div class="stopwatch-progress-bar-wrap" v-if="summary?.currentTripTotalStops > 1">
                    <div class="sw-progress-label">
                        <span>المحطة {{ currentStopIndex }} من {{ summary?.currentTripTotalStops }}</span>
                        <span>{{ progressPercentage }}% مكتمل</span>
                    </div>
                    <div class="sw-progress-track">
                        <div class="sw-progress-fill" :style="{ width: progressPercentage + '%' }"></div>
                    </div>
                </div>

                <div class="stopwatch-details-grid">
                    <div class="sw-detail-chip">
                        <span class="chip-lbl">المحطة المستهدفة:</span>
                        <strong class="chip-val">{{ currentActiveOrder?.customerName || 'عميل' }} ({{ currentActiveOrder?.invoiceNumber }})</strong>
                    </div>
                    <div class="sw-detail-chip" v-if="currentActiveOrder">
                        <span class="chip-lbl">وقت المحطة الحالية:</span>
                        <strong class="chip-val font-mono">{{ currentLegTimeFormatted }}</strong>
                    </div>
                </div>
            </div>

            <div v-if="isLoading" class="loading-state">
                <div class="spinner"></div>
                <p>جاري تحميل الطلبات المسندة...</p>
            </div>

            <!-- Empty State -->
            <div v-else-if="activeOrders.length === 0" class="empty-state">
                <div class="empty-icon-wrap">
                    <span class="empty-icon">🛵</span>
                </div>
                <h3>لا توجد طلبات مسندة لك حالياً</h3>
                <p>أنت في وضع الاستعداد، ستظهر هنا الطلبات فور قيام الكاشير أو مدير التوصيل بإسنادها لك.</p>
                <button class="btn-refresh-big" @click="refreshData">
                    🔄 تحديث الصفحة
                </button>
            </div>

            <!-- Orders Cards List -->
            <div v-else class="orders-list">
                <article v-for="order in activeOrders" :key="order.orderId" class="order-card" :class="'status-' + order.deliveryStatus">
                    <!-- Order Header -->
                    <div class="card-header">
                        <div class="order-id-group">
                            <div class="order-type-and-stop">
                                <span class="order-badge-type">🛵 توصيل دليفري</span>
                                <span class="badge-stop-sequence" :class="{ 'current-stop': order.isCurrentStop }">
                                    📍 محطة {{ order.stopIndex }} من {{ order.totalStopsInTrip }}
                                </span>
                            </div>
                            <h3 class="order-invoice-num">{{ order.invoiceNumber }}</h3>
                        </div>
                        <div class="order-time-group">
                            <span class="time-tag" v-if="order.elapsedMinutesOnTrip !== null && order.elapsedMinutesOnTrip !== undefined">
                                ⏱️ في الطريق منذ {{ order.elapsedMinutesOnTrip }} دقيقة
                            </span>
                            <span class="time-tag secondary" v-else>
                                ⏱️ تم الطلب منذ {{ order.elapsedMinutesFromOrder }} دقيقة
                            </span>
                        </div>
                    </div>

                    <!-- Customer Contact Box -->
                    <div class="customer-contact-box">
                        <div class="cust-info">
                            <span class="cust-name-icon">👤</span>
                            <span class="cust-name">{{ order.customerName || "عميل بدون اسم" }}</span>
                        </div>
                        <div class="cust-contact-actions">
                            <a v-if="order.customerPhone" :href="'tel:' + order.customerPhone" class="btn-call-customer">
                                <span>📞</span>
                                <span>اتصال</span>
                            </a>
                            <button v-if="order.customerPhone" type="button" @click="handleCustomerWhatsApp(order)" class="btn-whatsapp-customer" title="إرسال واتساب للعميل">
                                <span>💬</span>
                                <span>واتساب</span>
                            </button>
                        </div>
                    </div>

                    <!-- Address Snapshot Details -->
                    <div class="address-box">
                        <div class="address-header">
                            <span class="address-icon">📍</span>
                            <span class="address-zone-tag" v-if="order.deliveryZoneName">منطقة: {{ order.deliveryZoneName }}</span>
                        </div>
                        <p class="address-text">{{ order.deliveryAddress || "العنوان غير محدد بالتفصيل" }}</p>
                        
                        <div v-if="order.deliveryInstructions" class="instructions-alert">
                            <span class="alert-icon">⚠️</span>
                            <span><strong>ملاحظات التوصيل:</strong> {{ order.deliveryInstructions }}</span>
                        </div>

                        <a v-if="order.deliveryAddress" :href="'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(order.deliveryAddress)" target="_blank" class="btn-open-map">
                            <span>🗺️</span>
                            <span>فتح العنوان في خرائط Google</span>
                        </a>
                    </div>

                    <!-- Items Summary (Collapsible) -->
                    <details class="items-details">
                        <summary class="items-summary-header">
                            <span>📦 أصناف الطلب ({{ order.items?.length || 0 }})</span>
                            <span class="details-chevron">▼</span>
                        </summary>
                        <div class="items-list-body">
                            <div v-for="(item, idx) in order.items" :key="idx" class="item-row">
                                <span class="item-qty-badge">{{ item.quantity }}x</span>
                                <span class="item-title">{{ item.productName }}</span>
                                <span class="item-price">{{ formatCurrency(item.totalPrice) }}</span>
                            </div>
                        </div>
                    </details>

                    <!-- Payment Summary Box with Change Alert -->
                    <div class="payment-box">
                        <div v-if="getChangeNote(order)" class="change-alert-card">
                            <span class="change-icon">💵</span>
                            <div class="change-text">
                                <strong>تنبيه فكة للعميل:</strong>
                                <span>{{ getChangeNote(order) }}</span>
                            </div>
                        </div>

                        <div class="payment-row">
                            <span class="payment-label">قيمة المنتجات:</span>
                            <span class="payment-val">{{ formatCurrency(order.finalAmount - order.deliveryFee) }}</span>
                        </div>
                        <div class="payment-row" v-if="order.deliveryFee > 0">
                            <span class="payment-label">خدمة التوصيل:</span>
                            <span class="payment-val">{{ formatCurrency(order.deliveryFee) }}</span>
                        </div>
                        <div class="payment-row highlight">
                            <span class="payment-label">المطلوب تحصيله:</span>
                            <span class="payment-total">{{ formatCurrency(order.finalAmount) }}</span>
                        </div>
                    </div>

                    <!-- Action Buttons -->
                    <div class="order-actions">
                        <!-- Step 1: Ready -> Out for Delivery -->
                        <button v-if="order.deliveryStatus === 2" class="btn-action btn-start-trip" :disabled="isUpdating" @click="updateStatus(order.orderId, 3)">
                            <span class="btn-action-icon">🛵</span>
                            <span class="btn-action-text">استلمت الطلب وبدأت التحرك</span>
                        </button>

                        <!-- Step 2: Out for delivery -> Delivered / Failed -->
                        <template v-else-if="order.deliveryStatus === 3">
                            <button class="btn-action btn-delivered" :disabled="isUpdating" @click="openPaymentModal(order)">
                                <span class="btn-action-icon">✅</span>
                                <span class="btn-action-text">تم التسليم واستلام المبلغ</span>
                            </button>
                            <button class="btn-action btn-failed" :disabled="isUpdating" @click="openFailedModal(order)">
                                <span class="btn-action-icon">❌</span>
                                <span class="btn-action-text">تعذر التوصيل</span>
                            </button>
                        </template>

                        <!-- Already Delivered / Completed -->
                        <div v-else-if="order.deliveryStatus === 4" class="status-done-banner">
                            ✅ تم تسليم هذا الطلب بنجاح
                        </div>
                    </div>
                </article>
            </div>
        </main>

        <!-- ── TAB CONTENT: DELIVERED TODAY HISTORY ── -->
        <main class="portal-content" v-else-if="activeTab === 'history'">
            <div v-if="deliveredOrdersList.length === 0" class="empty-state">
                <div class="empty-icon-wrap success">
                    <span class="empty-icon">📋</span>
                </div>
                <h3>لا توجد تسليمات مسجلة اليوم حتى الآن</h3>
                <p>الطلبات التي تقوم بتسليمها ستظهر هنا مع إجمالي الكاش المحصل.</p>
            </div>

            <div v-else class="history-list">
                <div v-for="order in deliveredOrdersList" :key="order.orderId" class="history-card">
                    <div class="history-card-header">
                        <div class="hist-id-group">
                            <strong class="hist-invoice">{{ order.invoiceNumber }}</strong>
                            <span class="hist-time">⏱️ {{ formatTime(order.deliveredAtUtc || order.orderDate) }}</span>
                        </div>
                        <span class="badge-payment" :class="'pay-' + (order.paymentMethod || 'cash')">
                            {{ formatPaymentMethod(order.paymentMethod) }}
                        </span>
                    </div>

                    <div class="history-card-body">
                        <p class="hist-cust">👤 {{ order.customerName }} ({{ order.customerPhone }})</p>
                        <p class="hist-addr">📍 {{ order.deliveryAddress }}</p>
                    </div>

                    <div class="history-card-footer">
                        <div class="hist-time-spent" v-if="order.legDurationMinutes || order.elapsedMinutesOnTrip">
                            <span>⏱️ استغرقت المحطة:</span>
                            <strong>{{ order.legDurationMinutes ?? order.elapsedMinutesOnTrip }} دقيقة</strong>
                        </div>
                        <div class="hist-collected-group">
                            <span class="hist-collected-label">تم التحصيل:</span>
                            <span class="hist-collected-amt">{{ formatCurrency(order.finalAmount) }}</span>
                        </div>
                    </div>
                </div>

                <div class="history-summary-box">
                    <div class="hist-summary-row">
                        <span>إجمالي عدد الطلبات المسلمة اليوم:</span>
                        <strong>{{ deliveredOrdersList.length }} طلب</strong>
                    </div>
                    <div class="hist-summary-row highlight">
                        <span>إجمالي الكاش المتجمع في العهدة:</span>
                        <strong class="total-cash-text">{{ formatCurrency(summary?.totalCashInCustody || 0) }}</strong>
                    </div>
                    <div v-if="summary?.totalElectronicInCustody > 0" class="hist-summary-row">
                        <span>إجمالي المدفوعات الإلكترونية (إنستاباي/فيزا):</span>
                        <strong>{{ formatCurrency(summary?.totalElectronicInCustody) }}</strong>
                    </div>
                </div>
            </div>
        </main>

        <!-- ── MODAL: PAYMENT METHOD CONFIRMATION ── -->
        <div v-if="showPaymentModal" class="modal-backdrop" @click.self="showPaymentModal = false">
            <div class="modal-card">
                <div class="modal-header">
                    <h3>✅ تأكيد استلام المبلغ وتسليم الطلب</h3>
                    <button class="btn-close" @click="showPaymentModal = false">×</button>
                </div>
                <div class="modal-body">
                    <div class="payment-modal-summary">
                        <span class="pms-inv">{{ selectedOrderForPayment?.invoiceNumber }}</span>
                        <span class="pms-cust">{{ selectedOrderForPayment?.customerName }}</span>
                        <div class="pms-amount">
                            <span>المبلغ المطلوب تحصيله:</span>
                            <strong class="pms-val">{{ formatCurrency(selectedOrderForPayment?.finalAmount) }}</strong>
                        </div>
                    </div>

                    <label class="font-bold text-xs block mb-2 text-surface-700 dark:text-surface-300">حدد وسيلة الدفع التي دفع بها العميل:</label>
                    <div class="payment-method-selector-grid">
                        <button
                            type="button"
                            class="pm-pick-btn"
                            :class="{ selected: selectedPaymentMethod === 'cash' }"
                            @click="selectedPaymentMethod = 'cash'"
                        >
                            <span class="pm-icon">💵</span>
                            <span class="pm-title">نقدي (كاش)</span>
                        </button>
                        <button
                            type="button"
                            class="pm-pick-btn"
                            :class="{ selected: selectedPaymentMethod === 'instapay' }"
                            @click="selectedPaymentMethod = 'instapay'"
                        >
                            <span class="pm-icon">📱</span>
                            <span class="pm-title">إنستاباي (InstaPay)</span>
                        </button>
                        <button
                            type="button"
                            class="pm-pick-btn"
                            :class="{ selected: selectedPaymentMethod === 'card' }"
                            @click="selectedPaymentMethod = 'card'"
                        >
                            <span class="pm-icon">💳</span>
                            <span class="pm-title">بطاقة / POS</span>
                        </button>
                        <button
                            type="button"
                            class="pm-pick-btn"
                            :class="{ selected: selectedPaymentMethod === 'wallet' }"
                            @click="selectedPaymentMethod = 'wallet'"
                        >
                            <span class="pm-icon">📲</span>
                            <span class="pm-title">محفظة إلكترونية</span>
                        </button>
                    </div>

                    <div v-if="selectedPaymentMethod !== 'cash'" class="form-group mt-3">
                        <label>رقم العملية / المرجع (اختياري):</label>
                        <input
                            v-model="paymentReference"
                            type="text"
                            class="form-control"
                            placeholder="مثال: رقم التحويل أو آخر 4 أرقام..."
                        />
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" @click="showPaymentModal = false">إلغاء</button>
                    <button class="btn-confirm-delivered" :disabled="isUpdating" @click="submitDeliveredOrder">
                        تأكيد إتمام التسليم
                    </button>
                </div>
            </div>
        </div>

        <!-- ── MODAL: FAILED DELIVERY REASON ── -->
        <div v-if="showFailedModal" class="modal-backdrop" @click.self="showFailedModal = false">
            <div class="modal-card">
                <div class="modal-header header-failed">
                    <h3>❌ تسجيل تعذر تسليم الطلب</h3>
                    <button class="btn-close" @click="showFailedModal = false">×</button>
                </div>
                <div class="modal-body">
                    <p class="modal-subtitle">يرجى تحديد أو كتابة سبب عدم التمكن من توصيل الطلب <strong>{{ selectedOrderForFail?.invoiceNumber }}</strong>:</p>

                    <div class="reasons-quick-picks">
                        <button type="button" class="reason-pill" :class="{ selected: failReason === 'العميل لا يجيب على الهاتف' }" @click="failReason = 'العميل لا يجيب على الهاتف'">
                            📞 العميل لا يجيب على الهاتف
                        </button>
                        <button type="button" class="reason-pill" :class="{ selected: failReason === 'العميل ألغى الطلب عند الوصول' }" @click="failReason = 'العميل ألغى الطلب عند الوصول'">
                            🚫 العميل ألغى الطلب
                        </button>
                        <button type="button" class="reason-pill" :class="{ selected: failReason === 'العنوان غير واضح أو غير موجود' }" @click="failReason = 'العنوان غير واضح أو غير موجود'">
                            📍 العنوان غير صحيح
                        </button>
                        <button type="button" class="reason-pill" :class="{ selected: failReason === 'العميل ليس لديه نقود كافية' }" @click="failReason = 'العميل ليس لديه نقود كافية'">
                            💵 مشكلة في دفع النقدية
                        </button>
                    </div>

                    <div class="form-group">
                        <label>ملاحظات إضافية / تفاصيل السبب:</label>
                        <textarea v-model="failReason" class="form-control" rows="3" placeholder="اكتب تفاصيل ما حدث بدقة..."></textarea>
                    </div>
                </div>
                <div class="modal-footer">
                    <button class="btn-cancel" @click="showFailedModal = false">إلغاء</button>
                    <button class="btn-confirm-failed" :disabled="!failReason.trim() || isUpdating" @click="submitFailedOrder">
                        تأكيد تعذر التوصيل
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { useDeliveryStore } from "@/modules/pos/stores/deliveryStore";
import { useToastStore } from "@/stores/base/toastStore";

const deliveryStore = useDeliveryStore();
const toastStore = useToastStore();

const activeTab = ref("active");
const isLoading = ref(false);
const isRefreshing = ref(false);
const isUpdating = ref(false);

// Failed Modal State
const showFailedModal = ref(false);
const selectedOrderForFail = ref(null);
const failReason = ref("");

// Payment Confirmation Modal State
const showPaymentModal = ref(false);
const selectedOrderForPayment = ref(null);
const selectedPaymentMethod = ref("cash");
const paymentReference = ref("");

const nowTimestamp = ref(Date.now());
let autoRefreshInterval = null;

// Computed data
const orders = computed(() => deliveryStore.driverPortalOrders || []);
const summary = computed(() => deliveryStore.driverPortalSummary);
const currentDriver = computed(() => {
    return deliveryStore.drivers.find(d => d.id === summary.value?.driverId) || null;
});

const activeOrders = computed(() => {
    return orders.value.filter(o => o.deliveryStatus === 2 || o.deliveryStatus === 3); // ReadyForPickup or OutForDelivery
});

const deliveredOrdersList = computed(() => {
    return orders.value.filter(o => o.deliveryStatus === 4); // Delivered today
});

const hasActiveTrip = computed(() => {
    return activeOrders.value.length > 0;
});

const currentActiveOrder = computed(() => {
    return activeOrders.value[0] || null;
});

const currentStopIndex = computed(() => {
    return (summary.value?.currentTripCompletedStops || 0) + 1;
});

const totalTripStops = computed(() => {
    return summary.value?.currentTripTotalStops || activeOrders.value.length || 1;
});

const progressPercentage = computed(() => {
    const total = totalTripStops.value;
    const completed = summary.value?.currentTripCompletedStops || 0;
    if (total <= 0) return 0;
    return Math.min(100, Math.round((completed / total) * 100));
});

const tripStopwatchFormatted = computed(() => {
    if (!summary.value?.currentTripStartedAtUtc) return "00:00:00";
    const startTime = new Date(summary.value.currentTripStartedAtUtc).getTime();
    const diffSec = Math.max(0, Math.floor((nowTimestamp.value - startTime) / 1000));

    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;

    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
});

const currentLegTimeFormatted = computed(() => {
    if (!currentActiveOrder.value?.dispatchedAtUtc) return "0 دقيقة";
    const startTime = new Date(currentActiveOrder.value.dispatchedAtUtc).getTime();
    const diffMins = Math.max(0, Math.floor((nowTimestamp.value - startTime) / 60000));
    return `${diffMins} دقيقة`;
});

const driverStatusClass = computed(() => {
    const s = summary.value?.status;
    if (s === 0) return "status-online";
    if (s === 1) return "status-busy";
    return "status-offline";
});

async function loadData() {
    isLoading.value = true;
    try {
        await Promise.all([
            deliveryStore.fetchDriverPortalOrders(),
            deliveryStore.fetchDriverPortalSummary()
        ]);
    } catch (e) {
        console.error("Error loading driver portal data", e);
    } finally {
        isLoading.value = false;
    }
}

async function refreshData() {
    isRefreshing.value = true;
    try {
        await Promise.all([
            deliveryStore.fetchDriverPortalOrders(),
            deliveryStore.fetchDriverPortalSummary()
        ]);
        toastStore.addSuccessToast("تم تحديث البيانات");
    } catch (e) {
        toastStore.addErrorToast("فشل تحديث البيانات");
    } finally {
        isRefreshing.value = false;
    }
}

async function updateStatus(orderId, newStatus, reason = null) {
    isUpdating.value = true;
    try {
        await deliveryStore.updateDriverPortalStatus(orderId, newStatus, reason);
        await loadData();
    } catch (e) {
        console.error(e);
    } finally {
        isUpdating.value = false;
    }
}

function openPaymentModal(order) {
    selectedOrderForPayment.value = order;
    selectedPaymentMethod.value = "cash";
    paymentReference.value = "";
    showPaymentModal.value = true;
}

async function submitDeliveredOrder() {
    if (!selectedOrderForPayment.value) return;
    isUpdating.value = true;
    try {
        await deliveryStore.updateDriverPortalStatus(
            selectedOrderForPayment.value.orderId,
            4, // Delivered
            null,
            selectedPaymentMethod.value,
            paymentReference.value
        );
        showPaymentModal.value = false;
        selectedOrderForPayment.value = null;
        toastStore.addSuccessToast("تم تسجيل تسليم الطلب واستلام الدفع بنجاح");
        await loadData();
    } catch (err) {
        console.error(err);
        toastStore.addErrorToast("فشل تسجيل التسليم");
    } finally {
        isUpdating.value = false;
    }
}

function openFailedModal(order) {
    selectedOrderForFail.value = order;
    failReason.value = "";
    showFailedModal.value = true;
}

async function submitFailedOrder() {
    if (!selectedOrderForFail.value || !failReason.value.trim()) {
        toastStore.addErrorToast("يرجى كتابة سبب تعذر التسليم");
        return;
    }

    isUpdating.value = true;
    try {
        await deliveryStore.updateDriverPortalStatus(selectedOrderForFail.value.orderId, 5, failReason.value); // Failed
        showFailedModal.value = false;
        selectedOrderForFail.value = null;
        failReason.value = "";
        toastStore.addSuccessToast("تم تسجيل تعذر التسليم بنجاح");
        await loadData();
    } catch (err) {
        console.error(err);
        toastStore.addErrorToast("فشل تسجيل تعذر التسليم");
    } finally {
        isUpdating.value = false;
    }
}

function handleCustomerWhatsApp(order) {
    const storeName = "متجرنا";
    deliveryStore.openCustomerWhatsApp(order, storeName, summary.value?.driverName, currentDriver.value?.phone);
}

function getChangeNote(order) {
    const text = (order.deliveryInstructions || "") + " " + (order.notes || "");
    if (text.includes("فكة") || text.includes("ورقة")) {
        return order.deliveryInstructions;
    }
    return null;
}

function formatPaymentMethod(m) {
    switch ((m || "cash").toLowerCase()) {
        case "cash": return "💵 نقدي (كاش)";
        case "instapay": return "📱 إنستاباي";
        case "card": return "💳 بطاقة / فيزا";
        case "wallet": return "📲 محفظة إلكترونية";
        default: return m || "💵 كاش";
    }
}

function formatCurrency(val) {
    const num = Number(val) || 0;
    return num.toLocaleString("ar-EG", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ج.م";
}

function formatTime(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
}

function formatVehicleType(type) {
    switch (type) {
        case "Motorcycle": return "🏍️ دراجة نارية / موتوسيكل";
        case "Car": return "🚗 سيارة";
        case "Bicycle": return "🚲 عجلة / دراجة";
        case "OnFoot": return "🚶 راجل / مشي";
        default: return "🛵 مركبة توصيل";
    }
}

onMounted(() => {
    loadData();
    // Auto-refresh every 30 seconds for live updates
    autoRefreshInterval = setInterval(() => {
        deliveryStore.fetchDriverPortalOrders();
        deliveryStore.fetchDriverPortalSummary();
    }, 30000);
});

onUnmounted(() => {
    if (autoRefreshInterval) clearInterval(autoRefreshInterval);
});
</script>

<style scoped>
.driver-portal-container {
    max-width: 760px;
    margin: 0 auto;
    padding: 1.25rem 1rem;
    font-family: inherit;
    background-color: var(--p-surface-50, #f8fafc);
    color: var(--p-text-color, #0f172a);
    min-height: 100vh;
    padding-bottom: 5rem;
    transition: background-color 0.25s ease, color 0.25s ease;
}

.dark .driver-portal-container {
    background-color: var(--p-surface-950, #0c111d);
    color: var(--p-text-color, #f8fafc);
}

/* ── HEADER ── */
.driver-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 1.25rem;
    background: var(--p-surface-0, #ffffff);
    border-radius: 1.25rem;
    border: 1px solid var(--p-surface-200, #e2e8f0);
    margin-bottom: 1.25rem;
    box-shadow: 0 4px 16px -2px rgba(0, 0, 0, 0.04);
}

.dark .driver-header {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
    box-shadow: none;
}

.driver-profile {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.driver-avatar {
    position: relative;
    width: 52px;
    height: 52px;
    background: linear-gradient(135deg, var(--p-primary-500, #21c87a), #166944);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(33, 200, 122, 0.3);
}

.avatar-icon {
    font-size: 1.75rem;
}

.status-indicator {
    position: absolute;
    bottom: 1px;
    right: 1px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid var(--p-surface-0, #ffffff);
}

.dark .status-indicator {
    border-color: var(--p-surface-900, #101828);
}

.status-online { background-color: #21c87a; }
.status-busy { background-color: #3b82f6; }
.status-offline { background-color: #94a3b8; }

.driver-meta {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
}

.driver-name {
    margin: 0;
    font-size: 1.2rem;
    font-weight: 800;
    color: var(--p-text-color, #0f172a);
    letter-spacing: -0.01em;
}

.driver-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
}

.badge {
    font-size: 0.75rem;
    font-weight: 600;
    padding: 0.25rem 0.65rem;
    border-radius: 9999px;
    background: var(--p-surface-100, #f1f5f9);
    color: var(--p-text-muted-color, #64748b);
}

.dark .badge {
    background: var(--p-surface-800, #1e293b);
    color: #94a3b8;
}

.status-badge {
    background: rgba(33, 200, 122, 0.12);
    color: #16a34a;
}

.dark .status-badge {
    background: rgba(33, 200, 122, 0.2);
    color: #4bd48f;
}

.btn-icon-refresh {
    background: var(--p-surface-100, #f1f5f9);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    color: var(--p-text-color, #0f172a);
    padding: 0.65rem;
    border-radius: 0.85rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.2s ease;
}

.btn-icon-refresh:hover {
    background: var(--p-primary-50, #f0fdf4);
    color: var(--p-primary-600, #19a865);
    border-color: var(--p-primary-200, #bbf1d5);
}

.dark .btn-icon-refresh {
    background: var(--p-surface-800, #1e293b);
    border-color: var(--p-surface-700, #334155);
    color: #f1f5f9;
}

.dark .btn-icon-refresh:hover {
    background: rgba(33, 200, 122, 0.15);
    color: #4bd48f;
}

.is-spinning svg {
    animation: spin 1s linear infinite;
}

@keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
}

/* ── STATS BAR ── */
.driver-stats-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.85rem;
    margin-bottom: 1.25rem;
}

.stat-card {
    background: var(--p-surface-0, #ffffff);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    padding: 1rem 0.75rem;
    border-radius: 1rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.5rem;
    box-shadow: 0 2px 8px -2px rgba(0, 0, 0, 0.03);
    transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.stat-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 16px -4px rgba(0, 0, 0, 0.06);
}

.dark .stat-card {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
    box-shadow: none;
}

.stat-icon-wrap {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.25rem;
}

.stat-icon-wrap.blue { background: #eff6ff; color: #2563eb; }
.stat-icon-wrap.green { background: #ecfdf5; color: #059669; }
.stat-icon-wrap.amber { background: #fffbeb; color: #d97706; }

.dark .stat-icon-wrap.blue { background: rgba(59, 130, 246, 0.15); }
.dark .stat-icon-wrap.green { background: rgba(33, 200, 122, 0.15); }
.dark .stat-icon-wrap.amber { background: rgba(245, 158, 11, 0.15); }

.stat-num {
    font-size: 1.35rem;
    font-weight: 800;
    display: block;
    color: var(--p-text-color, #0f172a);
    line-height: 1.2;
}

.active-card .stat-num { color: #2563eb; }
.delivered-card .stat-num { color: #16a34a; }
.cash-card .stat-num { color: #d97706; }

.dark .active-card .stat-num { color: #60a5fa; }
.dark .delivered-card .stat-num { color: #4bd48f; }
.dark .cash-card .stat-num { color: #fbbf24; }

.stat-label {
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--p-text-muted-color, #64748b);
}

/* ── TABS ── */
.portal-tabs {
    display: flex;
    gap: 0.5rem;
    background: var(--p-surface-100, #f1f5f9);
    padding: 0.35rem;
    border-radius: 1rem;
    margin-bottom: 1.25rem;
    border: 1px solid var(--p-surface-200, #e2e8f0);
}

.dark .portal-tabs {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
}

.tab-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.8rem;
    border: none;
    background: transparent;
    color: var(--p-text-muted-color, #64748b);
    font-weight: 700;
    font-size: 0.95rem;
    border-radius: 0.75rem;
    cursor: pointer;
    transition: all 0.2s ease;
}

.tab-btn.active {
    background: var(--p-surface-0, #ffffff);
    color: var(--p-primary-600, #19a865);
    box-shadow: 0 4px 12px -2px rgba(0, 0, 0, 0.08);
}

.dark .tab-btn.active {
    background: var(--p-surface-800, #1d2939);
    color: #4bd48f;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.tab-count-badge {
    background: var(--p-primary-500, #21c87a);
    color: #ffffff;
    padding: 0.15rem 0.55rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 800;
}

.tab-count-badge.success {
    background: #16a34a;
}

/* ── LIVE TRIP BANNER ── */
.live-trip-stopwatch-banner {
    background: linear-gradient(135deg, rgba(33, 200, 122, 0.08), rgba(59, 130, 246, 0.08));
    border: 1px solid rgba(33, 200, 122, 0.3);
    border-radius: 1.25rem;
    padding: 1rem 1.25rem;
    margin-bottom: 1.25rem;
}

.stopwatch-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.75rem;
}

.sw-title-group {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.live-pulse-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #21c87a;
    box-shadow: 0 0 0 0 rgba(33, 200, 122, 0.7);
    animation: pulse 1.5s infinite;
}

@keyframes pulse {
    0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(33, 200, 122, 0.7); }
    70% { transform: scale(1); box-shadow: 0 0 0 8px rgba(33, 200, 122, 0); }
    100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(33, 200, 122, 0); }
}

.sw-title {
    font-weight: 800;
    font-size: 0.95rem;
    color: var(--p-text-color, #0f172a);
}

.sw-timer-digits {
    font-size: 1.15rem;
    font-weight: 900;
    color: #16a34a;
    background: var(--p-surface-0, #ffffff);
    padding: 0.35rem 0.85rem;
    border-radius: 0.65rem;
    box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
}

.dark .sw-timer-digits {
    background: var(--p-surface-800, #1d2939);
    color: #4bd48f;
}

.sw-progress-label {
    display: flex;
    justify-content: space-between;
    font-size: 0.8rem;
    font-weight: 700;
    color: var(--p-text-muted-color, #64748b);
    margin-bottom: 0.35rem;
}

.sw-progress-track {
    height: 8px;
    background: var(--p-surface-200, #e2e8f0);
    border-radius: 999px;
    overflow: hidden;
    margin-bottom: 0.75rem;
}

.dark .sw-progress-track {
    background: var(--p-surface-800, #1d2939);
}

.sw-progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #21c87a, #3b82f6);
    border-radius: 999px;
    transition: width 0.4s ease;
}

.stopwatch-details-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    font-size: 0.82rem;
}

.sw-detail-chip {
    background: var(--p-surface-0, #ffffff);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    padding: 0.4rem 0.75rem;
    border-radius: 0.65rem;
    display: flex;
    gap: 0.35rem;
}

.dark .sw-detail-chip {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
}

.chip-lbl { color: var(--p-text-muted-color, #64748b); }
.chip-val { color: var(--p-text-color, #0f172a); font-weight: 800; }

/* ── EMPTY STATE ── */
.empty-state {
    text-align: center;
    padding: 3.5rem 1.5rem;
    background: var(--p-surface-0, #ffffff);
    border: 1.5px dashed var(--p-surface-200, #e2e8f0);
    border-radius: 1.5rem;
}

.dark .empty-state {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
}

.empty-icon-wrap {
    width: 80px;
    height: 80px;
    margin: 0 auto 1.25rem;
    background: var(--p-primary-50, #f0fdf4);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
}

.dark .empty-icon-wrap {
    background: rgba(33, 200, 122, 0.15);
}

.empty-icon {
    font-size: 2.75rem;
}

.empty-state h3 {
    margin: 0 0 0.5rem;
    font-size: 1.2rem;
    font-weight: 800;
    color: var(--p-text-color, #0f172a);
}

.empty-state p {
    margin: 0 0 1.5rem;
    color: var(--p-text-muted-color, #64748b);
    font-size: 0.9rem;
    line-height: 1.6;
}

.btn-refresh-big {
    background: var(--p-primary-500, #21c87a);
    color: #ffffff;
    border: none;
    padding: 0.8rem 2rem;
    border-radius: 0.85rem;
    font-weight: 800;
    cursor: pointer;
    font-size: 0.95rem;
    box-shadow: 0 4px 14px rgba(33, 200, 122, 0.35);
    transition: all 0.2s ease;
}

.btn-refresh-big:hover {
    background: var(--p-primary-600, #19a865);
    transform: translateY(-1px);
}

/* ── ORDERS LIST & CARDS ── */
.orders-list {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.order-card {
    background: var(--p-surface-0, #ffffff);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    border-radius: 1.25rem;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    box-shadow: 0 4px 16px -2px rgba(0, 0, 0, 0.04);
    position: relative;
    overflow: hidden;
}

.dark .order-card {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
    box-shadow: none;
}

.order-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 4px;
    background: var(--p-primary-500, #21c87a);
}

.order-card.status-2::before { background: #f59e0b; } /* Ready */
.order-card.status-3::before { background: #3b82f6; } /* Out for delivery */
.order-card.status-4::before { background: #16a34a; } /* Delivered */

.card-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
}

.order-badge-type {
    font-size: 0.75rem;
    color: #2563eb;
    font-weight: 700;
    display: block;
    margin-bottom: 0.2rem;
}

.dark .order-badge-type { color: #60a5fa; }

.badge-stop-sequence {
    font-size: 0.75rem;
    font-weight: 700;
    background: var(--p-surface-100, #f1f5f9);
    color: var(--p-text-muted-color, #64748b);
    padding: 0.2rem 0.5rem;
    border-radius: 0.5rem;
}

.badge-stop-sequence.current-stop {
    background: #dbeafe;
    color: #1d4ed8;
}

.dark .badge-stop-sequence.current-stop {
    background: rgba(59, 130, 246, 0.2);
    color: #93c5fd;
}

.order-invoice-num {
    margin: 0;
    font-size: 1.35rem;
    font-weight: 900;
    color: var(--p-text-color, #0f172a);
}

.time-tag {
    font-size: 0.78rem;
    background: rgba(59, 130, 246, 0.1);
    color: #2563eb;
    padding: 0.35rem 0.65rem;
    border-radius: 0.6rem;
    font-weight: 700;
}

.dark .time-tag {
    background: rgba(59, 130, 246, 0.2);
    color: #93c5fd;
}

.time-tag.secondary {
    background: var(--p-surface-100, #f1f5f9);
    color: var(--p-text-muted-color, #64748b);
}

.dark .time-tag.secondary {
    background: var(--p-surface-800, #1d2939);
    color: #94a3b8;
}

/* Customer Contact Box */
.customer-contact-box {
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: var(--p-surface-50, #f8fafc);
    padding: 0.85rem 1rem;
    border-radius: 0.85rem;
    border: 1px solid var(--p-surface-200, #e2e8f0);
}

.dark .customer-contact-box {
    background: var(--p-surface-950, #0c111d);
    border-color: var(--p-surface-800, #1d2939);
}

.cust-info {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.cust-name {
    font-weight: 800;
    font-size: 1rem;
    color: var(--p-text-color, #0f172a);
}

.cust-contact-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.btn-call-customer {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: #16a34a;
    color: #ffffff;
    text-decoration: none;
    padding: 0.5rem 0.85rem;
    border-radius: 0.65rem;
    font-weight: 700;
    font-size: 0.85rem;
    box-shadow: 0 2px 8px rgba(22, 163, 74, 0.25);
    transition: all 0.2s ease;
}

.btn-call-customer:hover {
    background: #15803d;
}

.btn-whatsapp-customer {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    background: #25d366;
    color: #ffffff;
    padding: 0.5rem 0.85rem;
    border-radius: 0.65rem;
    font-size: 0.85rem;
    font-weight: 700;
    border: none;
    cursor: pointer;
    transition: all 0.2s ease;
}

.btn-whatsapp-customer:hover {
    background: #1eb956;
}

/* Address Box */
.address-box {
    background: var(--p-surface-50, #f8fafc);
    padding: 1rem;
    border-radius: 0.85rem;
    border: 1px solid var(--p-surface-200, #e2e8f0);
}

.dark .address-box {
    background: var(--p-surface-950, #0c111d);
    border-color: var(--p-surface-800, #1d2939);
}

.address-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.4rem;
}

.address-zone-tag {
    font-size: 0.75rem;
    background: rgba(245, 158, 11, 0.12);
    color: #d97706;
    padding: 0.2rem 0.55rem;
    border-radius: 0.4rem;
    font-weight: 700;
}

.dark .address-zone-tag {
    background: rgba(245, 158, 11, 0.2);
    color: #fbbf24;
}

.address-text {
    margin: 0 0 0.75rem;
    font-size: 0.95rem;
    color: var(--p-text-color, #0f172a);
    line-height: 1.5;
    font-weight: 600;
}

.instructions-alert {
    display: flex;
    gap: 0.5rem;
    background: rgba(239, 68, 68, 0.08);
    border: 1px solid rgba(239, 68, 68, 0.2);
    padding: 0.65rem 0.85rem;
    border-radius: 0.6rem;
    color: #dc2626;
    font-size: 0.85rem;
    margin-bottom: 0.75rem;
}

.dark .instructions-alert {
    background: rgba(239, 68, 68, 0.15);
    color: #fca5a5;
}

.btn-open-map {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    background: var(--p-surface-0, #ffffff);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    color: #2563eb;
    text-decoration: none;
    padding: 0.5rem 0.85rem;
    border-radius: 0.6rem;
    font-size: 0.85rem;
    font-weight: 700;
    transition: all 0.2s ease;
}

.dark .btn-open-map {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
    color: #60a5fa;
}

.btn-open-map:hover {
    border-color: #2563eb;
    background: #eff6ff;
}

/* Items Accordion */
.items-details {
    background: var(--p-surface-50, #f8fafc);
    border-radius: 0.85rem;
    border: 1px solid var(--p-surface-200, #e2e8f0);
}

.dark .items-details {
    background: var(--p-surface-950, #0c111d);
    border-color: var(--p-surface-800, #1d2939);
}

.items-summary-header {
    padding: 0.75rem 1rem;
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--p-text-muted-color, #64748b);
    cursor: pointer;
    display: flex;
    justify-content: space-between;
    align-items: center;
    list-style: none;
}

.items-list-body {
    padding: 0.5rem 1rem 0.85rem;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    border-top: 1px solid var(--p-surface-200, #e2e8f0);
}

.dark .items-list-body {
    border-top-color: var(--p-surface-800, #1d2939);
}

.item-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.85rem;
}

.item-qty-badge {
    background: rgba(33, 200, 122, 0.12);
    padding: 0.1rem 0.45rem;
    border-radius: 0.35rem;
    font-weight: 800;
    color: #16a34a;
    margin-left: 0.5rem;
}

.dark .item-qty-badge {
    background: rgba(33, 200, 122, 0.2);
    color: #4bd48f;
}

.item-title {
    flex: 1;
    color: var(--p-text-color, #0f172a);
    font-weight: 600;
}

.item-price {
    font-weight: 700;
    color: var(--p-text-color, #0f172a);
}

/* Payment Box */
.payment-box {
    background: var(--p-surface-50, #f8fafc);
    padding: 0.85rem 1rem;
    border-radius: 0.85rem;
    border: 1px solid var(--p-surface-200, #e2e8f0);
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
}

.dark .payment-box {
    background: var(--p-surface-950, #0c111d);
    border-color: var(--p-surface-800, #1d2939);
}

.payment-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.88rem;
    color: var(--p-text-muted-color, #64748b);
}

.payment-row.highlight {
    border-top: 1px dashed var(--p-surface-200, #e2e8f0);
    padding-top: 0.5rem;
    margin-top: 0.25rem;
    font-size: 1.05rem;
    font-weight: 800;
    color: var(--p-text-color, #0f172a);
}

.dark .payment-row.highlight {
    border-top-color: var(--p-surface-800, #1d2939);
}

.payment-total {
    color: #16a34a;
    font-size: 1.3rem;
    font-weight: 900;
}

.dark .payment-total {
    color: #4bd48f;
}

/* Actions */
.order-actions {
    display: flex;
    gap: 0.75rem;
}

.btn-action {
    flex: 1;
    padding: 0.95rem;
    border: none;
    border-radius: 0.85rem;
    font-weight: 800;
    font-size: 1rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    transition: all 0.2s ease;
}

.btn-start-trip {
    background: linear-gradient(135deg, #f59e0b, #d97706);
    color: #ffffff;
    box-shadow: 0 4px 14px rgba(245, 158, 11, 0.35);
}

.btn-delivered {
    background: linear-gradient(135deg, var(--p-primary-500, #21c87a), #16a34a);
    color: #ffffff;
    box-shadow: 0 4px 14px rgba(33, 200, 122, 0.35);
}

.btn-failed {
    background: var(--p-surface-0, #ffffff);
    color: #dc2626;
    border: 1.5px solid rgba(239, 68, 68, 0.4);
}

.dark .btn-failed {
    background: rgba(239, 68, 68, 0.12);
    border-color: rgba(239, 68, 68, 0.4);
    color: #f87171;
}

.btn-failed:hover {
    background: rgba(239, 68, 68, 0.1);
}

.status-done-banner {
    width: 100%;
    text-align: center;
    background: rgba(33, 200, 122, 0.12);
    color: #16a34a;
    padding: 0.75rem;
    border-radius: 0.75rem;
    font-weight: 800;
}

.dark .status-done-banner {
    background: rgba(33, 200, 122, 0.2);
    color: #4bd48f;
}

/* ── HISTORY TAB ── */
.history-list {
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.history-card {
    background: var(--p-surface-0, #ffffff);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    border-radius: 1rem;
    padding: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    box-shadow: 0 2px 8px -2px rgba(0, 0, 0, 0.03);
}

.dark .history-card {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
}

.history-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.hist-id-group {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.hist-invoice {
    font-weight: 800;
    color: var(--p-text-color, #0f172a);
}

.hist-time {
    font-size: 0.8rem;
    color: var(--p-text-muted-color, #64748b);
}

.badge-payment {
    font-size: 0.75rem;
    font-weight: 700;
    padding: 0.2rem 0.55rem;
    border-radius: 0.5rem;
    background: var(--p-surface-100, #f1f5f9);
    color: var(--p-text-color, #0f172a);
}

.dark .badge-payment {
    background: var(--p-surface-800, #1d2939);
    color: #f8fafc;
}

.hist-cust {
    margin: 0;
    font-size: 0.9rem;
    font-weight: 700;
    color: var(--p-text-color, #0f172a);
}

.hist-addr {
    margin: 0;
    font-size: 0.82rem;
    color: var(--p-text-muted-color, #64748b);
}

.history-card-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px solid var(--p-surface-200, #e2e8f0);
    padding-top: 0.5rem;
    margin-top: 0.25rem;
}

.dark .history-card-footer {
    border-top-color: var(--p-surface-800, #1d2939);
}

.hist-collected-label {
    font-size: 0.85rem;
    color: var(--p-text-muted-color, #64748b);
}

.hist-collected-amt {
    font-size: 1.1rem;
    font-weight: 900;
    color: #16a34a;
}

.dark .hist-collected-amt { color: #4bd48f; }

.history-summary-box {
    background: var(--p-surface-0, #ffffff);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    border-radius: 1.25rem;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-top: 0.5rem;
    box-shadow: 0 2px 8px -2px rgba(0, 0, 0, 0.03);
}

.dark .history-summary-box {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
}

.hist-summary-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.95rem;
    color: var(--p-text-muted-color, #64748b);
}

.hist-summary-row.highlight {
    font-size: 1.1rem;
    color: var(--p-text-color, #0f172a);
    border-top: 1px dashed var(--p-surface-200, #e2e8f0);
    padding-top: 0.75rem;
    font-weight: 800;
}

.dark .hist-summary-row.highlight {
    border-top-color: var(--p-surface-800, #1d2939);
}

.total-cash-text {
    color: #d97706;
    font-size: 1.35rem;
    font-weight: 900;
}

.dark .total-cash-text { color: #fbbf24; }

/* ── MODALS ── */
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.6);
    backdrop-filter: blur(6px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
    z-index: 1000;
}

.modal-card {
    background: var(--p-surface-0, #ffffff);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    border-radius: 1.5rem;
    width: 100%;
    max-width: 480px;
    padding: 1.5rem;
    box-shadow: 0 20px 40px -10px rgba(0, 0, 0, 0.15);
}

.dark .modal-card {
    background: var(--p-surface-900, #101828);
    border-color: var(--p-surface-800, #1d2939);
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5);
}

.modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.25rem;
}

.modal-header h3 {
    margin: 0;
    font-size: 1.15rem;
    font-weight: 800;
    color: var(--p-text-color, #0f172a);
}

.btn-close {
    background: var(--p-surface-100, #f1f5f9);
    border: none;
    color: var(--p-text-muted-color, #64748b);
    width: 32px;
    height: 32px;
    border-radius: 50%;
    font-size: 1.25rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
}

.dark .btn-close {
    background: var(--p-surface-800, #1d2939);
    color: #94a3b8;
}

.reasons-quick-picks {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-bottom: 1rem;
}

.reason-pill {
    background: var(--p-surface-50, #f8fafc);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    color: var(--p-text-color, #0f172a);
    padding: 0.7rem 1rem;
    border-radius: 0.75rem;
    font-size: 0.9rem;
    font-weight: 600;
    text-align: right;
    cursor: pointer;
    transition: all 0.2s ease;
}

.dark .reason-pill {
    background: var(--p-surface-950, #0c111d);
    border-color: var(--p-surface-800, #1d2939);
}

.reason-pill.selected {
    background: rgba(239, 68, 68, 0.1);
    border-color: #ef4444;
    color: #dc2626;
    font-weight: 800;
}

.dark .reason-pill.selected {
    background: rgba(239, 68, 68, 0.2);
    color: #fca5a5;
}

.form-group label {
    display: block;
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--p-text-muted-color, #64748b);
    margin-bottom: 0.4rem;
}

.form-control {
    width: 100%;
    background: var(--p-surface-50, #f8fafc);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    color: var(--p-text-color, #0f172a);
    border-radius: 0.75rem;
    padding: 0.75rem;
    font-family: inherit;
    font-size: 0.9rem;
    resize: none;
}

.dark .form-control {
    background: var(--p-surface-950, #0c111d);
    border-color: var(--p-surface-800, #1d2939);
}

.modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-top: 1.5rem;
}

.btn-cancel {
    background: transparent;
    border: 1px solid var(--p-surface-200, #e2e8f0);
    color: var(--p-text-muted-color, #64748b);
    padding: 0.7rem 1.25rem;
    border-radius: 0.75rem;
    font-weight: 700;
    cursor: pointer;
}

.dark .btn-cancel {
    border-color: var(--p-surface-800, #1d2939);
}

.btn-confirm-failed {
    background: #ef4444;
    color: #ffffff;
    border: none;
    padding: 0.7rem 1.25rem;
    border-radius: 0.75rem;
    font-weight: 800;
    cursor: pointer;
}

.btn-confirm-delivered {
    background: linear-gradient(135deg, var(--p-primary-500, #21c87a), #16a34a);
    color: #ffffff;
    border: none;
    padding: 0.7rem 1.25rem;
    border-radius: 0.75rem;
    font-weight: 800;
    cursor: pointer;
    box-shadow: 0 4px 12px rgba(33, 200, 122, 0.3);
}

.payment-modal-summary {
    background: var(--p-surface-50, #f8fafc);
    border: 1px solid var(--p-surface-200, #e2e8f0);
    border-radius: 0.85rem;
    padding: 0.85rem 1rem;
    margin-bottom: 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
}

.dark .payment-modal-summary {
    background: var(--p-surface-950, #0c111d);
    border-color: var(--p-surface-800, #1d2939);
}

.pms-inv {
    font-size: 0.85rem;
    color: var(--p-text-muted-color, #64748b);
    font-weight: 700;
}

.pms-cust {
    font-size: 1.05rem;
    font-weight: 800;
    color: var(--p-text-color, #0f172a);
}

.pms-amount {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 0.35rem;
    padding-top: 0.35rem;
    border-top: 1px dashed var(--p-surface-200, #e2e8f0);
    font-size: 0.9rem;
    font-weight: 700;
}

.dark .pms-amount { border-top-color: var(--p-surface-800, #1d2939); }

.pms-val {
    font-size: 1.25rem;
    font-weight: 900;
    color: #16a34a;
}

.dark .pms-val { color: #4bd48f; }

.payment-method-selector-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
    margin-bottom: 0.75rem;
}

.pm-pick-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.85rem;
    border-radius: 0.85rem;
    background: var(--p-surface-50, #f8fafc);
    border: 2px solid var(--p-surface-200, #e2e8f0);
    color: var(--p-text-color, #0f172a);
    cursor: pointer;
    transition: all 0.2s ease;
    font-weight: 700;
}

.dark .pm-pick-btn {
    background: var(--p-surface-950, #0c111d);
    border-color: var(--p-surface-800, #1d2939);
}

.pm-pick-btn.selected {
    background: var(--p-primary-50, #f0fdf4);
    border-color: var(--p-primary-500, #21c87a);
    color: #15803d;
    box-shadow: 0 4px 12px rgba(33, 200, 122, 0.15);
}

.dark .pm-pick-btn.selected {
    background: rgba(33, 200, 122, 0.15);
    border-color: #4bd48f;
    color: #4bd48f;
}

.pm-icon {
    font-size: 1.5rem;
}

.change-alert-card {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    background: #fffbeb;
    border: 1px solid #fde68a;
    border-radius: 0.75rem;
    padding: 0.65rem 0.85rem;
    margin-bottom: 0.75rem;
    font-size: 0.85rem;
    color: #b45309;
}

.dark .change-alert-card {
    background: rgba(245, 158, 11, 0.15);
    border-color: rgba(245, 158, 11, 0.3);
    color: #fbbf24;
}
</style>
