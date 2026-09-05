import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";

export const useDeliveryStore = defineStore("delivery", () => {
    const toastStore = useToastStore();

    // State
    const zones = ref([]);
    const drivers = ref([]);
    const deliveryOrders = ref([]);
    const customerAddresses = ref([]);
    const settlementsHistory = ref([]);
    const currentSettlementPreview = ref(null);
    const stats = ref({
        activeDeliveriesCount: 0,
        preparingCount: 0,
        readyForPickupCount: 0,
        outForDeliveryCount: 0,
        deliveredTodayCount: 0,
        failedTodayCount: 0,
        todayDeliveryRevenue: 0,
        todayDeliveryFeesTotal: 0,
        availableDriversCount: 0,
        onDeliveryDriversCount: 0,
        totalDriversCount: 0,
        averageDeliveryTimeMinutes: 25.0
    });

    const isLoading = ref(false);
    const isDispatching = ref(false);
    const isSettling = ref(false);
    const liveTripMonitor = ref([]);
    const isMonitorLoading = ref(false);

    // Computed
    const activeZones = computed(() => zones.value.filter(z => z.isActive));
    const activeDrivers = computed(() => drivers.value.filter(d => d.isActive));
    const availableDrivers = computed(() => drivers.value.filter(d => d.isActive && d.status === 0)); // 0 = Available

    // Grouped Delivery Orders for Kanban
    const preparingOrders = computed(() =>
        deliveryOrders.value.filter(o => o.deliveryStatus === 1 || o.deliveryStatus === 2) // Pending or Preparing
    );

    const readyOrders = computed(() =>
        deliveryOrders.value.filter(o => o.deliveryStatus === 3) // ReadyForPickup
    );

    const outForDeliveryOrders = computed(() =>
        deliveryOrders.value.filter(o => o.deliveryStatus === 4) // OutForDelivery
    );

    const deliveredOrders = computed(() =>
        deliveryOrders.value.filter(o => o.deliveryStatus === 5) // Delivered
    );

    const failedOrders = computed(() =>
        deliveryOrders.value.filter(o => o.deliveryStatus === 6 || o.deliveryStatus === 7) // Failed or Cancelled
    );

    // ════════════════════════════════════════════════════════
    //  DELIVERY ZONES ACTIONS
    // ════════════════════════════════════════════════════════
    async function fetchZones(branchId = null) {
        try {
            const params = branchId ? { branchId } : {};
            const res = await apiGet("/delivery/zones", { params });
            zones.value = res.data || [];
            return zones.value;
        } catch (err) {
            console.error("Failed to fetch delivery zones:", err);
            return [];
        }
    }

    async function createZone(payload) {
        try {
            const res = await apiPost("/delivery/zones", payload, false);
            toastStore.addSuccessToast("تمت إضافة منطقة التوصيل بنجاح");
            await fetchZones();
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل إضافة المنطقة";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل إضافة المنطقة");
            throw err;
        }
    }

    async function updateZone(id, payload) {
        try {
            const res = await apiPut(`/delivery/zones/${id}`, payload, false);
            toastStore.addSuccessToast("تم تحديث بيانات المنطقة بنجاح");
            await fetchZones();
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل تحديث المنطقة";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل تحديث المنطقة");
            throw err;
        }
    }

    async function deleteZone(id) {
        try {
            await apiDelete(`/delivery/zones/${id}`, false);
            toastStore.addSuccessToast("تم حذف منطقة التوصيل");
            await fetchZones();
            return true;
        } catch (err) {
            toastStore.addErrorToast("فشل حذف منطقة التوصيل");
            throw err;
        }
    }

    // ════════════════════════════════════════════════════════
    //  DELIVERY DRIVERS ACTIONS
    // ════════════════════════════════════════════════════════
    async function fetchDrivers(branchId = null) {
        try {
            const params = branchId ? { branchId } : {};
            const res = await apiGet("/delivery/drivers", { params });
            drivers.value = res.data || [];
            return drivers.value;
        } catch (err) {
            console.error("Failed to fetch drivers:", err);
            return [];
        }
    }

    async function createDriver(payload) {
        try {
            const res = await apiPost("/delivery/drivers", payload, false);
            toastStore.addSuccessToast("تمت إضافة كابتن التوصيل بنجاح");
            await fetchDrivers();
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل إضافة الكابتن";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل إضافة الكابتن");
            throw err;
        }
    }

    async function updateDriver(id, payload) {
        try {
            const res = await apiPut(`/delivery/drivers/${id}`, payload, false);
            toastStore.addSuccessToast("تم تحديث بيانات الكابتن بنجاح");
            await fetchDrivers();
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل تحديث الكابتن";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل تحديث الكابتن");
            throw err;
        }
    }

    async function updateDriverStatus(id, status) {
        try {
            const res = await apiPut(`/delivery/drivers/${id}/status`, { status }, false);
            toastStore.addSuccessToast("تم تحديث حالة الكابتن");
            await fetchDrivers();
            return res.data;
        } catch (err) {
            toastStore.addErrorToast("فشل تحديث حالة الكابتن");
            throw err;
        }
    }

    async function deleteDriver(id) {
        try {
            await apiDelete(`/delivery/drivers/${id}`, false);
            toastStore.addSuccessToast("تم حذف الكابتن بنجاح");
            await fetchDrivers();
            return true;
        } catch (err) {
            toastStore.addErrorToast("فشل حذف الكابتن");
            throw err;
        }
    }

    // ════════════════════════════════════════════════════════
    //  CUSTOMER ADDRESSES & PHONE SEARCH
    // ════════════════════════════════════════════════════════
    async function searchCustomerPhone(phone) {
        if (!phone || !phone.trim()) return null;
        try {
            const res = await apiGet("/delivery/customers/search-phone", { params: { phone: phone.trim() } });
            return res.data;
        } catch (err) {
            // Not found is normal when typing a new phone
            return null;
        }
    }

    async function fetchCustomerAddresses(customerId) {
        if (!customerId) return [];
        try {
            const res = await apiGet(`/delivery/customers/${customerId}/addresses`);
            customerAddresses.value = res.data || [];
            return customerAddresses.value;
        } catch (err) {
            console.error("Failed to fetch customer addresses:", err);
            return [];
        }
    }

    async function createCustomerAddress(payload) {
        try {
            const res = await apiPost("/delivery/customers/addresses", payload, false);
            toastStore.addSuccessToast("تم حفظ عنوان العميل بنجاح");
            if (payload.customerId) {
                await fetchCustomerAddresses(payload.customerId);
            }
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل إضافة العنوان";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل إضافة العنوان");
            throw err;
        }
    }

    // ════════════════════════════════════════════════════════
    //  DISPATCH & ORDER MANAGEMENT
    // ════════════════════════════════════════════════════════
    async function fetchDeliveryOrders(filters = {}) {
        isLoading.value = true;
        try {
            const res = await apiGet("/delivery/orders", { params: filters });
            deliveryOrders.value = res.data || [];
            return deliveryOrders.value;
        } catch (err) {
            console.error("Failed to fetch delivery orders:", err);
            return [];
        } finally {
            isLoading.value = false;
        }
    }

    async function assignDriver(orderId, driverId) {
        isDispatching.value = true;
        try {
            const res = await apiPost(`/delivery/orders/${orderId}/assign-driver`, { driverId }, false);
            toastStore.addSuccessToast("تم إسناد الطلب وإرساله مع الكابتن بنجاح");
            await fetchDeliveryOrders();
            await fetchDrivers();
            await fetchStats();
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل إسناد الطلب للطيار";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل إسناد الطلب للطيار");
            throw err;
        } finally {
            isDispatching.value = false;
        }
    }

    async function batchAssignDriver(orderIds, driverId) {
        if (!orderIds || orderIds.length === 0) return;
        isDispatching.value = true;
        try {
            const res = await apiPost("/delivery/orders/batch-assign-driver", { orderIds, driverId }, false);
            toastStore.addSuccessToast(`تم إسناد (${orderIds.length}) طلبات للكابتن بنجاح`);
            await fetchDeliveryOrders();
            await fetchDrivers();
            await fetchStats();
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل إسناد الطلبات";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل إسناد الطلبات");
            throw err;
        } finally {
            isDispatching.value = false;
        }
    }

    async function updateOrderStatus(orderId, status, reasonNotes = null) {
        try {
            const res = await apiPut(`/delivery/orders/${orderId}/status`, { status, reasonNotes }, false);
            toastStore.addSuccessToast("تم تحديث حالة الطلب بنجاح");
            await fetchDeliveryOrders();
            await fetchDrivers();
            await fetchStats();
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل تحديث حالة الطلب";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل تحديث حالة الطلب");
            throw err;
        }
    }

    // ════════════════════════════════════════════════════════
    //  DRIVER SETTLEMENTS
    // ════════════════════════════════════════════════════════
    async function fetchSettlementPreview(driverId, orderIds = null) {
        if (!driverId) return null;
        try {
            const params = orderIds && orderIds.length ? { orderIds } : {};
            const res = await apiGet(`/delivery/settlements/preview/${driverId}`, { params });
            currentSettlementPreview.value = res.data;
            return res.data;
        } catch (err) {
            console.error("Failed to fetch settlement preview:", err);
            return null;
        }
    }

    async function executeSettlement(driverId, orderIds = null, notes = "") {
        isSettling.value = true;
        try {
            const payload = { driverId, orderIds, notes };
            const res = await apiPost("/delivery/settlements/execute", payload, false);
            toastStore.addSuccessToast("تم إتمام تصفية وتقفيل حساب الكابتن بنجاح");
            await fetchDrivers();
            await fetchDeliveryOrders();
            await fetchStats();
            currentSettlementPreview.value = null;
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل تصفية حساب الكابتن";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل تصفية حساب الكابتن");
            throw err;
        } finally {
            isSettling.value = false;
        }
    }

    async function fetchSettlementHistory(filters = {}) {
        try {
            const res = await apiGet("/delivery/settlements/history", { params: filters });
            settlementsHistory.value = res.data || [];
            return settlementsHistory.value;
        } catch (err) {
            console.error("Failed to fetch settlement history:", err);
            return [];
        }
    }

    // ════════════════════════════════════════════════════════
    //  STATS & KPIS
    // ════════════════════════════════════════════════════════
    async function fetchStats(branchId = null) {
        try {
            const params = branchId ? { branchId } : {};
            const res = await apiGet("/delivery/stats", { params });
            if (res.data) {
                stats.value = res.data;
            }
            return stats.value;
        } catch (err) {
            console.error("Failed to fetch delivery stats:", err);
            return stats.value;
        }
    }

    // ════════════════════════════════════════════════════════
    //  DRIVER PORTAL (Mobile Driver App Actions)
    // ════════════════════════════════════════════════════════
    const driverPortalOrders = ref([]);
    const driverPortalSummary = ref(null);
    const isDriverLoading = ref(false);

    async function fetchDriverPortalOrders() {
        isDriverLoading.value = true;
        try {
            const res = await apiGet("/delivery/driver-portal/my-orders");
            driverPortalOrders.value = res.data || [];
            return driverPortalOrders.value;
        } catch (err) {
            console.error("Failed to fetch driver portal orders:", err);
            return [];
        } finally {
            isDriverLoading.value = false;
        }
    }

    async function fetchDriverPortalSummary() {
        try {
            const res = await apiGet("/delivery/driver-portal/my-summary");
            driverPortalSummary.value = res.data || null;
            return driverPortalSummary.value;
        } catch (err) {
            console.error("Failed to fetch driver summary:", err);
            return null;
        }
    }

    const deliveryAnalytics = ref(null);
    const isAnalyticsLoading = ref(false);

    async function fetchDeliveryAnalytics(filters = {}) {
        isAnalyticsLoading.value = true;
        try {
            const res = await apiGet("/delivery/analytics", { params: filters });
            deliveryAnalytics.value = res.data || null;
            return deliveryAnalytics.value;
        } catch (err) {
            console.error("Failed to fetch delivery analytics:", err);
            return null;
        } finally {
            isAnalyticsLoading.value = false;
        }
    }

    async function updateDriverPortalStatus(orderId, status, reasonNotes = null, paymentMethod = null, paymentReference = null) {
        isDriverLoading.value = true;
        try {
            const payload = { status, reasonNotes, paymentMethod, paymentReference };
            const res = await apiPut(`/delivery/driver-portal/orders/${orderId}/status`, payload, false);
            toastStore.addSuccessToast("تم تحديث حالة الطلب بنجاح");
            await fetchDriverPortalOrders();
            await fetchDriverPortalSummary();
            return res.data;
        } catch (err) {
            const detail = err.response?.data?.message || err.response?.data || "فشل تحديث حالة الطلب";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "فشل تحديث حالة الطلب");
            throw err;
        } finally {
            isDriverLoading.value = false;
        }
    }

    function openCustomerWhatsApp(order, storeName = "المتجر", customDriverName = null, customDriverPhone = null) {
        const rawPhone = order.customerPhone || order.deliveryCustomerPhone || "";
        if (!rawPhone) {
            toastStore.addWarningToast("رقم هاتف العميل غير متوفر");
            return;
        }

        let cleanPhone = rawPhone.replace(/\D/g, "");
        if (cleanPhone.startsWith("01")) {
            cleanPhone = "2" + cleanPhone;
        }

        const driverName = customDriverName || order.deliveryDriverName || "المندوب";
        const driverPhone = customDriverPhone || order.deliveryDriverPhone || "";
        const invoiceNum = order.invoiceNumber || `#${order.orderId || order.id || ""}`;
        const amount = Number(order.finalAmount || 0).toFixed(2);
        const address = order.deliveryAddress || order.deliveryAddressSnapshot || "العنوان المسجل";

        let text = `مرحباً بك عميلنا العزيز من *${storeName}* 🛍️\n\n`;
        text += `📦 طلبك رقم *${invoiceNum}* في الطريق إليك الآن مع الكابتن *${driverName}*.\n`;
        if (driverPhone) {
            text += `📞 هاتف الكابتن للتواصل: ${driverPhone}\n`;
        }
        text += `📍 عنوان التوصيل: ${address}\n`;
        text += `💵 إجمالي المبلغ المطلوب تحضيره: *${amount} ج.م*\n\n`;
        text += `نتمنى لك تجربة مميزة ونسعد بخدمتك دائماً! ✨`;

        const url = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
        window.open(url, "_blank");
    }

    // ════════════════════════════════════════════════════════
    //  LIVE FLEET TRIP MONITOR & TIME TRACKER ACTION
    // ════════════════════════════════════════════════════════
    async function fetchLiveTripMonitor(branchId = null) {
        try {
            isMonitorLoading.value = true;
            const params = branchId ? { branchId } : {};
            const res = await apiGet("/delivery/live-monitor", { params });
            liveTripMonitor.value = res.data || [];
            return liveTripMonitor.value;
        } catch (err) {
            console.error("Failed to fetch live trip monitor:", err);
            return [];
        } finally {
            isMonitorLoading.value = false;
        }
    }

    return {
        // State
        zones,
        drivers,
        deliveryOrders,
        customerAddresses,
        settlementsHistory,
        currentSettlementPreview,
        stats,
        deliveryAnalytics,
        liveTripMonitor,
        isLoading,
        isDispatching,
        isSettling,
        isAnalyticsLoading,
        isMonitorLoading,

        // Driver Portal State
        driverPortalOrders,
        driverPortalSummary,
        isDriverLoading,

        // Computed
        activeZones,
        activeDrivers,
        availableDrivers,
        preparingOrders,
        readyOrders,
        outForDeliveryOrders,
        deliveredOrders,
        failedOrders,

        // Zone Actions
        fetchZones,
        createZone,
        updateZone,
        deleteZone,

        // Driver Actions
        fetchDrivers,
        createDriver,
        updateDriver,
        updateDriverStatus,
        deleteDriver,

        // Customer Address Actions
        searchCustomerPhone,
        fetchCustomerAddresses,
        createCustomerAddress,

        // Dispatch Actions
        fetchDeliveryOrders,
        assignDriver,
        batchAssignDriver,
        updateOrderStatus,

        // Settlement Actions
        fetchSettlementPreview,
        executeSettlement,
        fetchSettlementHistory,
        fetchSettlements: fetchSettlementHistory,

        // Driver Portal Actions
        fetchDriverPortalOrders,
        fetchDriverPortalSummary,
        updateDriverPortalStatus,

        // Analytics, Live Trip Monitor & WhatsApp
        fetchDeliveryAnalytics,
        fetchAnalytics: fetchDeliveryAnalytics,
        fetchLiveTripMonitor,
        openCustomerWhatsApp,

        // Dispatch & Orders
        fetchOrders: fetchDeliveryOrders,

        // Stats
        fetchStats
    };
});
