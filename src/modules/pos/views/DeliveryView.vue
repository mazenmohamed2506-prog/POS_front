<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useDeliveryStore } from "@/modules/pos/stores/deliveryStore";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useToastStore } from "@/stores/base/toastStore";
import QZService from "@/utilities/qzService";
import {
    Bike, MapPin, Users, DollarSign, Clock, CheckCircle2,
    AlertCircle, Search, Plus, RefreshCw, Send, Check, X,
    Phone, Eye, ChevronRight, UserCheck, ShieldCheck, Printer,
    FileText, Calendar, Filter, ArrowUpRight, TrendingUp,
    Navigation, AlertTriangle, Play, Pause, Power, Sparkles,
    CheckSquare, Square, Radio, Route, Compass, Flag, Timer
} from "lucide-vue-next";

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const deliveryStore = useDeliveryStore();
const posStore = usePosStore();
const toastStore = useToastStore();

// ── Active Tab ──
const activeTab = ref("dispatch"); // 'dispatch' | 'fleet' | 'drivers' | 'settlement' | 'zones' | 'analytics'

const switchTab = (tab) => {
    activeTab.value = tab;
    router.replace({ query: { tab } });
    if (tab === "fleet") fetchLiveFleet();
    if (tab === "analytics") fetchAnalytics();
    if (tab === "settlement") deliveryStore.fetchSettlementHistory();
    if (tab === "drivers") deliveryStore.fetchDrivers();
    if (tab === "zones") deliveryStore.fetchZones();
    if (tab === "dispatch") deliveryStore.fetchDeliveryOrders();
};

watch(
    () => route.query.tab,
    (tabVal) => {
        if (tabVal && ["dispatch", "fleet", "drivers", "settlement", "zones", "analytics"].includes(tabVal)) {
            activeTab.value = tabVal;
            if (tabVal === "fleet") fetchLiveFleet();
            if (tabVal === "analytics") fetchAnalytics();
            if (tabVal === "settlement") deliveryStore.fetchSettlementHistory();
            if (tabVal === "drivers") deliveryStore.fetchDrivers();
            if (tabVal === "zones") deliveryStore.fetchZones();
            if (tabVal === "dispatch") deliveryStore.fetchDeliveryOrders();
        }
    },
    { immediate: true }
);

// ── State ──
const searchQuery = ref("");
const selectedZoneFilter = ref("all");
const selectedDriverFilter = ref("all");

// ── Live Fleet Radar & Time Tracker ──
const showTimelineModal = ref(false);
const selectedDriverForTimeline = ref(null);
const liveNowTimestamp = ref(Date.now());
let liveClockInterval = null;

const fetchLiveFleet = async () => {
    await deliveryStore.fetchLiveTripMonitor();
};

function openDriverTimelineModal(driver) {
    selectedDriverForTimeline.value = driver;
    showTimelineModal.value = true;
}

function formatLiveTimer(tripStartedAtUtc) {
    if (!tripStartedAtUtc) return "0 د : 00 ث";
    const startTime = new Date(tripStartedAtUtc).getTime();
    const diffSec = Math.max(0, Math.floor((liveNowTimestamp.value - startTime) / 1000));
    const mins = Math.floor(diffSec / 60);
    const secs = diffSec % 60;
    return `${mins} د : ${String(secs).padStart(2, "0")} ث`;
}

function getProgressPercent(completed, total) {
    if (!total || total <= 0) return 0;
    return Math.min(100, Math.round((completed / total) * 100));
}

// ── Modal States ──
const showAssignDriverModal = ref(false);
const selectedOrderForAssign = ref(null);
const selectedDriverIdToAssign = ref(null);

const showDriverModal = ref(false);
const isEditingDriver = ref(false);
const driverForm = ref({
    id: null,
    name: "",
    phone: "",
    nationalId: "",
    vehicleType: "Motorcycle",
    plateNumber: "",
    commissionType: 1, // 0 = None, 1 = Fixed, 2 = Percentage
    commissionValue: 15,
    maxCashLimit: 3000,
    startingFloat: 0,
    createUserAccount: false,
    username: "",
    password: "",
    registerAsEmployee: false,
    basicSalary: 0,
    notes: ""
});

const showZoneModal = ref(false);
const isEditingZone = ref(false);
const zoneForm = ref({
    id: null,
    name: "",
    deliveryFee: 15,
    estimatedDeliveryMinutes: 30,
    coverageDescription: "",
    isActive: true
});

const showFailReasonModal = ref(false);
const selectedOrderForFail = ref(null);
const failReasonText = ref("");

// ── Batch Selection ──
const selectedOrderIds = ref([]);
const isBatchAssignModalOpen = ref(false);
const batchDriverId = ref(null);

// ── Settlement State ──
const selectedSettlementDriverId = ref(null);
const settlementNotes = ref("");
const isSettlingCash = ref(false);

// ── Refresh Timer ──
let refreshInterval = null;

onMounted(async () => {
    await refreshAllData();
    liveClockInterval = setInterval(() => {
        liveNowTimestamp.value = Date.now();
    }, 1000);

    // Auto-refresh dispatch and live fleet board every 20 seconds
    refreshInterval = setInterval(async () => {
        if (activeTab.value === "dispatch" || activeTab.value === "fleet") {
            await Promise.all([
                deliveryStore.fetchDeliveryOrders(),
                deliveryStore.fetchLiveTripMonitor(),
                deliveryStore.fetchStats()
            ]);
        }
    }, 15000);
});

onUnmounted(() => {
    if (refreshInterval) clearInterval(refreshInterval);
    if (liveClockInterval) clearInterval(liveClockInterval);
});

const refreshAllData = async () => {
    await Promise.all([
        deliveryStore.fetchDeliveryOrders(),
        deliveryStore.fetchLiveTripMonitor(),
        deliveryStore.fetchDrivers(),
        deliveryStore.fetchZones(),
        deliveryStore.fetchStats()
    ]);
};

// ── Filtered Delivery Orders ──
const filteredOrders = computed(() => {
    let list = deliveryStore.deliveryOrders;
    if (selectedZoneFilter.value !== "all") {
        list = list.filter(o => o.deliveryZoneId === Number(selectedZoneFilter.value));
    }
    if (selectedDriverFilter.value !== "all") {
        list = list.filter(o => o.deliveryDriverId === Number(selectedDriverFilter.value));
    }
    if (searchQuery.value.trim()) {
        const q = searchQuery.value.trim().toLowerCase();
        list = list.filter(o =>
            (o.invoiceNumber && o.invoiceNumber.toLowerCase().includes(q)) ||
            (o.customerName && o.customerName.toLowerCase().includes(q)) ||
            (o.customerPhone && o.customerPhone.includes(q)) ||
            (o.deliveryAddress && o.deliveryAddress.toLowerCase().includes(q)) ||
            (o.deliveryDriverName && o.deliveryDriverName.toLowerCase().includes(q))
        );
    }
    return list;
});

// Grouped by Kanban columns
const preparingList = computed(() => filteredOrders.value.filter(o => o.deliveryStatus === 1 || o.deliveryStatus === 2));
const readyList = computed(() => filteredOrders.value.filter(o => o.deliveryStatus === 3));
const outForDeliveryList = computed(() => filteredOrders.value.filter(o => o.deliveryStatus === 4));
const deliveredList = computed(() => filteredOrders.value.filter(o => o.deliveryStatus === 5));
const failedList = computed(() => filteredOrders.value.filter(o => o.deliveryStatus === 6 || o.deliveryStatus === 7));

// ── Formatters ──
const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: posStore.settings?.currency || "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const formatTime = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleTimeString(locale.value === "ar" ? "ar-EG" : "en-US", {
        hour: "2-digit",
        minute: "2-digit"
    });
};

// ── Actions ──
const openAssignModal = (order) => {
    selectedOrderForAssign.value = order;
    selectedDriverIdToAssign.value = order.deliveryDriverId || (deliveryStore.availableDrivers[0]?.id || null);
    showAssignDriverModal.value = true;
};

const handleConfirmAssign = async () => {
    if (!selectedOrderForAssign.value || !selectedDriverIdToAssign.value) {
        toastStore.addWarningToast("يرجى اختيار كابتن التوصيل");
        return;
    }
    await deliveryStore.assignDriver(selectedOrderForAssign.value.id, selectedDriverIdToAssign.value);
    showAssignDriverModal.value = false;
    selectedOrderForAssign.value = null;
};

const handleMarkReady = async (order) => {
    await deliveryStore.updateOrderStatus(order.id, 3); // 3 = ReadyForPickup
};

const handleMarkDelivered = async (order) => {
    await deliveryStore.updateOrderStatus(order.id, 5); // 5 = Delivered
};

const openFailModal = (order) => {
    selectedOrderForFail.value = order;
    failReasonText.value = "";
    showFailReasonModal.value = true;
};

const handleConfirmFail = async () => {
    if (!selectedOrderForFail.value) return;
    await deliveryStore.updateOrderStatus(selectedOrderForFail.value.id, 6, failReasonText.value || "تعذر التسليم");
    showFailReasonModal.value = false;
    selectedOrderForFail.value = null;
};

const printDeliveryReceipt = (order) => {
    const html = QZService.generateReceiptHTML(order, posStore.settings || {});
    QZService.printViaBrowser(html);
};

// ── Batch Actions ──
const toggleSelectOrder = (orderId) => {
    if (selectedOrderIds.value.includes(orderId)) {
        selectedOrderIds.value = selectedOrderIds.value.filter(id => id !== orderId);
    } else {
        selectedOrderIds.value.push(orderId);
    }
};

const isOrderSelected = (orderId) => selectedOrderIds.value.includes(orderId);

const openBatchAssignModal = () => {
    if (selectedOrderIds.value.length === 0) return;
    batchDriverId.value = deliveryStore.availableDrivers[0]?.id || null;
    isBatchAssignModalOpen.value = true;
};

const handleConfirmBatchAssign = async () => {
    if (!batchDriverId.value) {
        toastStore.addWarningToast("يرجى اختيار كابتن التوصيل");
        return;
    }
    await deliveryStore.batchAssignDriver(selectedOrderIds.value, batchDriverId.value);
    selectedOrderIds.value = [];
    isBatchAssignModalOpen.value = false;
};

// ── Driver CRUD ──
const openAddDriverModal = () => {
    isEditingDriver.value = false;
    driverForm.value = {
        id: null,
        name: "",
        phone: "",
        nationalId: "",
        vehicleType: "Motorcycle",
        plateNumber: "",
        commissionType: 1,
        commissionValue: 15,
        maxCashLimit: 3000,
        startingFloat: 0,
        notes: "",
        createUserAccount: true,
        username: "",
        password: "",
        createEmployeeRecord: true,
        monthlySalary: 0
    };
    showDriverModal.value = true;
};

const openEditDriverModal = (driver) => {
    isEditingDriver.value = true;
    driverForm.value = {
        id: driver.id,
        name: driver.name,
        phone: driver.phone,
        nationalId: driver.nationalId || "",
        vehicleType: driver.vehicleType || "Motorcycle",
        plateNumber: driver.plateNumber || "",
        commissionType: driver.commissionType,
        commissionValue: driver.commissionValue,
        maxCashLimit: driver.maxCashLimit ?? 3000,
        startingFloat: driver.startingFloat ?? 0,
        notes: driver.notes || "",
        createUserAccount: false,
        username: driver.username || "",
        password: "",
        createEmployeeRecord: false,
        monthlySalary: 0
    };
    showDriverModal.value = true;
};

const handleSaveDriver = async () => {
    if (!driverForm.value.name.trim() || !driverForm.value.phone.trim()) {
        toastStore.addWarningToast("يرجى إدخال اسم الكابتن ورقم الهاتف");
        return;
    }
    if (isEditingDriver.value) {
        await deliveryStore.updateDriver(driverForm.value.id, driverForm.value);
    } else {
        await deliveryStore.createDriver(driverForm.value);
    }
    showDriverModal.value = false;
};

const handleToggleDriverStatus = async (driver) => {
    const nextStatus = driver.status === 0 ? 2 : 0; // 0 = Available, 2 = OffDuty
    await deliveryStore.updateDriverStatus(driver.id, nextStatus);
};

const handleDeleteDriver = async (driver) => {
    if (confirm(`هل أنت متأكد من رغبتك في حذف الكابتن (${driver.name})؟`)) {
        await deliveryStore.deleteDriver(driver.id);
    }
};

// ── Zone CRUD ──
const openAddZoneModal = () => {
    isEditingZone.value = false;
    zoneForm.value = {
        id: null,
        name: "",
        deliveryFee: 15,
        estimatedDeliveryMinutes: 30,
        coverageDescription: "",
        isActive: true
    };
    showZoneModal.value = true;
};

const openEditZoneModal = (zone) => {
    isEditingZone.value = true;
    zoneForm.value = {
        id: zone.id,
        name: zone.name,
        deliveryFee: zone.deliveryFee,
        estimatedDeliveryMinutes: zone.estimatedDeliveryMinutes,
        coverageDescription: zone.coverageDescription || "",
        isActive: zone.isActive
    };
    showZoneModal.value = true;
};

const handleSaveZone = async () => {
    if (!zoneForm.value.name.trim()) {
        toastStore.addWarningToast("يرجى إدخال اسم المنطقة");
        return;
    }
    if (isEditingZone.value) {
        await deliveryStore.updateZone(zoneForm.value.id, zoneForm.value);
    } else {
        await deliveryStore.createZone(zoneForm.value);
    }
    showZoneModal.value = false;
};

const handleDeleteZone = async (zone) => {
    if (confirm(`هل أنت متأكد من رغبتك في حذف منطقة (${zone.name})؟`)) {
        await deliveryStore.deleteZone(zone.id);
    }
};

// ── Settlement Actions ──
const handleSelectSettlementDriver = async (driverId) => {
    selectedSettlementDriverId.value = driverId;
    if (driverId) {
        await deliveryStore.fetchSettlementPreview(driverId);
    }
};

const handleExecuteSettlement = async () => {
    if (!selectedSettlementDriverId.value) return;
    if (confirm("هل أنت متأكد من إتمام التصفية واستلام النقدية المحصلة من الكابتن؟")) {
        await deliveryStore.executeSettlement(selectedSettlementDriverId.value, null, settlementNotes.value);
        settlementNotes.value = "";
        selectedSettlementDriverId.value = null;
        await deliveryStore.fetchSettlementHistory();
    }
};

// ── Analytics & WhatsApp ──
const analyticsDateFrom = ref(null);
const analyticsDateTo = ref(null);

const fetchAnalytics = async () => {
    await deliveryStore.fetchDeliveryAnalytics({
        dateFrom: analyticsDateFrom.value || null,
        dateTo: analyticsDateTo.value || null
    });
};

const sendOrderWhatsApp = (order) => {
    deliveryStore.openCustomerWhatsApp(order, posStore.settings?.storeName || "المتجر");
};

function formatDateTime(dateStr) {
    if (!dateStr) return "";
    const d = new Date(dateStr);
    return d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
}
</script>

<template>
    <div class="p-4 md:p-6 space-y-6 max-w-7xl mx-auto pb-24 text-slate-800 dark:text-slate-100">
        <!-- ═══════════════════════════════════════════════════ -->
        <!--  HEADER & TOP BAR                                  -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-3xl text-white shadow-xl relative overflow-hidden">
            <!-- Background Glows -->
            <div class="absolute -top-12 -left-12 w-48 h-48 bg-indigo-500/20 rounded-full blur-3xl"></div>
            <div class="absolute -bottom-12 -right-12 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl"></div>

            <div class="relative z-10 space-y-1">
                <div class="flex items-center gap-3">
                    <div class="p-3 bg-indigo-500/20 border border-indigo-400/30 rounded-2xl backdrop-blur-md">
                        <Bike class="w-8 h-8 text-amber-400 animate-pulse" />
                    </div>
                    <div>
                        <h1 class="text-2xl md:text-3xl font-black tracking-tight flex items-center gap-2">
                            إدارة التوصيل والدليفري
                            <span class="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold">Live Dispatch</span>
                        </h1>
                        <p class="text-slate-400 text-sm">متابعة لحظية لطلبات التوصيل، تشغيل الكباتن، وتصفية العهد النقدية</p>
                    </div>
                </div>
            </div>

            <!-- Quick Action Buttons -->
            <div class="relative z-10 flex flex-wrap items-center gap-2">
                <button
                    @click="router.push('/pos')"
                    class="px-4 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold rounded-xl shadow-lg shadow-amber-500/20 transition-all flex items-center gap-2 text-sm"
                >
                    <Plus class="w-4 h-4" />
                    طلب دليفري جديد
                </button>
                <button
                    @click="refreshAllData"
                    class="p-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl transition-all"
                    title="تحديث البيانات"
                >
                    <RefreshCw class="w-5 h-5" :class="{ 'animate-spin': deliveryStore.isLoading }" />
                </button>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  KPI STATS CARDS                                   -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <!-- Active Deliveries -->
            <div class="bg-white dark:bg-slate-800/80 backdrop-blur-md p-4 md:p-5 rounded-2xl border border-slate-200 dark:border-slate-700/60 shadow-sm flex items-center gap-4">
                <div class="p-3.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 rounded-2xl border border-indigo-100 dark:border-indigo-800/50">
                    <Bike class="w-6 h-6" />
                </div>
                <div>
                    <div class="text-2xl font-black text-slate-900 dark:text-white">{{ deliveryStore.stats.activeDeliveriesCount }}</div>
                    <div class="text-xs text-slate-500 dark:text-slate-400 font-medium">طلبات جارية الآن</div>
                </div>
            </div>

            <!-- Available Drivers -->
            <div class="bg-white dark:bg-slate-800/80 backdrop-blur-md p-4 md:p-5 rounded-2xl border border-slate-200 dark:border-slate-700/60 shadow-sm flex items-center gap-4">
                <div class="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-2xl border border-emerald-100 dark:border-emerald-800/50">
                    <UserCheck class="w-6 h-6" />
                </div>
                <div>
                    <div class="text-2xl font-black text-slate-900 dark:text-white">
                        {{ deliveryStore.stats.availableDriversCount }}
                        <span class="text-xs font-normal text-slate-400">/ {{ deliveryStore.stats.totalDriversCount }}</span>
                    </div>
                    <div class="text-xs text-slate-500 dark:text-slate-400 font-medium">كباتن متاحين للاستلام</div>
                </div>
            </div>

            <!-- Today Delivered -->
            <div class="bg-white dark:bg-slate-800/80 backdrop-blur-md p-4 md:p-5 rounded-2xl border border-slate-200 dark:border-slate-700/60 shadow-sm flex items-center gap-4">
                <div class="p-3.5 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-2xl border border-blue-100 dark:border-blue-800/50">
                    <CheckCircle2 class="w-6 h-6" />
                </div>
                <div>
                    <div class="text-2xl font-black text-slate-900 dark:text-white">{{ deliveryStore.stats.deliveredTodayCount }}</div>
                    <div class="text-xs text-slate-500 dark:text-slate-400 font-medium">تم توصيلها اليوم</div>
                </div>
            </div>

            <!-- Today Delivery Revenue -->
            <div class="bg-white dark:bg-slate-800/80 backdrop-blur-md p-4 md:p-5 rounded-2xl border border-slate-200 dark:border-slate-700/60 shadow-sm flex items-center gap-4">
                <div class="p-3.5 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 rounded-2xl border border-amber-100 dark:border-amber-800/50">
                    <DollarSign class="w-6 h-6" />
                </div>
                <div>
                    <div class="text-xl font-black text-slate-900 dark:text-white truncate">
                        {{ formatCurrency(deliveryStore.stats.todayDeliveryRevenue) }}
                    </div>
                    <div class="text-xs text-slate-500 dark:text-slate-400 font-medium">مبيعات الدليفري اليوم</div>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  NAVIGATION TABS (Vibrant, Responsive, & Smooth)   -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div class="p-1.5 bg-slate-100 dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto shadow-inner">
            <button
                type="button"
                @click="switchTab('dispatch')"
                :class="[
                    'px-4 py-2.5 font-bold text-xs md:text-sm rounded-xl transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer',
                    activeTab === 'dispatch'
                        ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-600/30 scale-[1.02]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
                ]"
            >
                <Bike class="w-4 h-4" />
                <span>لوحة التشغيل والإرسال</span>
                <span v-if="deliveryStore.stats.activeDeliveriesCount > 0" class="px-2 py-0.5 rounded-full text-[11px] bg-amber-400 text-slate-950 font-black shadow-xs">
                    {{ deliveryStore.stats.activeDeliveriesCount }}
                </span>
            </button>

            <button
                type="button"
                @click="switchTab('fleet')"
                :class="[
                    'px-4 py-2.5 font-bold text-xs md:text-sm rounded-xl transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer',
                    activeTab === 'fleet'
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-md shadow-emerald-600/30 scale-[1.02]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
                ]"
            >
                <Radio class="w-4 h-4" :class="{ 'animate-pulse text-amber-300': activeTab === 'fleet' }" />
                <span>رادار ومراقبة رحلات الطيارين</span>
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            </button>

            <button
                type="button"
                @click="switchTab('drivers')"
                :class="[
                    'px-4 py-2.5 font-bold text-xs md:text-sm rounded-xl transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer',
                    activeTab === 'drivers'
                        ? 'bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/30 font-black scale-[1.02]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
                ]"
            >
                <Users class="w-4 h-4" />
                <span>كباتن التوصيل والأسطول</span>
                <span class="text-[11px] opacity-80 font-mono">({{ deliveryStore.drivers.length }})</span>
            </button>

            <button
                type="button"
                @click="switchTab('settlement')"
                :class="[
                    'px-4 py-2.5 font-bold text-xs md:text-sm rounded-xl transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer',
                    activeTab === 'settlement'
                        ? 'bg-gradient-to-r from-teal-600 to-cyan-700 text-white shadow-md shadow-teal-600/30 scale-[1.02]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
                ]"
            >
                <DollarSign class="w-4 h-4" />
                <span>تصفية وتقفيل عهدة الطيارين</span>
            </button>

            <button
                type="button"
                @click="switchTab('zones')"
                :class="[
                    'px-4 py-2.5 font-bold text-xs md:text-sm rounded-xl transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer',
                    activeTab === 'zones'
                        ? 'bg-gradient-to-r from-rose-600 to-pink-700 text-white shadow-md shadow-rose-600/30 scale-[1.02]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
                ]"
            >
                <MapPin class="w-4 h-4" />
                <span>مناطق ورسوم التوصيل</span>
                <span class="text-[11px] opacity-80 font-mono">({{ deliveryStore.zones.length }})</span>
            </button>

            <button
                type="button"
                @click="switchTab('analytics')"
                :class="[
                    'px-4 py-2.5 font-bold text-xs md:text-sm rounded-xl transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer',
                    activeTab === 'analytics'
                        ? 'bg-gradient-to-r from-violet-600 to-purple-700 text-white shadow-md shadow-violet-600/30 scale-[1.02]'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60'
                ]"
            >
                <TrendingUp class="w-4 h-4" />
                <span>التقارير والإحصائيات</span>
            </button>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  TAB 1: LIVE DISPATCH KANBAN BOARD                 -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div v-if="activeTab === 'dispatch'" class="space-y-4">
            <!-- Filter Bar -->
            <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                <div class="flex flex-wrap items-center gap-3 flex-1 min-w-[280px]">
                    <div class="relative flex-1 min-w-[200px]">
                        <Search class="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            v-model="searchQuery"
                            type="text"
                            placeholder="بحث برقم الفاتورة، العميل، الهاتف، أو العنوان..."
                            class="w-full pl-3 pr-9 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                        />
                    </div>

                    <select
                        v-model="selectedZoneFilter"
                        class="px-3 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                    >
                        <option value="all">كل المناطق</option>
                        <option v-for="z in deliveryStore.zones" :key="z.id" :value="z.id">{{ z.name }}</option>
                    </select>

                    <select
                        v-model="selectedDriverFilter"
                        class="px-3 py-2 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800 dark:text-slate-100"
                    >
                        <option value="all">كل الكباتن</option>
                        <option v-for="d in deliveryStore.drivers" :key="d.id" :value="d.id">{{ d.name }}</option>
                    </select>
                </div>

                <!-- Batch Actions Bar -->
                <div v-if="selectedOrderIds.length > 0" class="flex items-center gap-2 bg-indigo-50 dark:bg-indigo-950/60 p-2 rounded-xl border border-indigo-200 dark:border-indigo-800">
                    <span class="text-xs font-bold text-indigo-700 dark:text-indigo-300">محدد ({{ selectedOrderIds.length }}) طلبات</span>
                    <button
                        @click="openBatchAssignModal"
                        class="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                    >
                        <Send class="w-3.5 h-3.5" />
                        إسناد جماعي لكابتن
                    </button>
                    <button
                        @click="selectedOrderIds = []"
                        class="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    >
                        <X class="w-4 h-4" />
                    </button>
                </div>
            </div>

            <!-- Kanban Columns Grid -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
                <!-- 1. Preparing Column -->
                <div class="bg-slate-100/80 dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-3 min-h-[400px]">
                    <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div class="flex items-center gap-2 font-bold text-amber-600 dark:text-amber-400">
                            <Clock class="w-4 h-4" />
                            <span>قيد التجهيز</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-xs font-black bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            {{ preparingList.length }}
                        </span>
                    </div>

                    <div v-if="preparingList.length === 0" class="text-center py-10 text-slate-400 text-xs">
                        لا توجد طلبات قيد التحضير
                    </div>

                    <!-- Cards -->
                    <div
                        v-for="order in preparingList"
                        :key="order.id"
                        class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-all space-y-3 relative group"
                    >
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <div class="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                                    {{ order.invoiceNumber }}
                                    <span class="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 font-mono">
                                        {{ order.elapsedMinutesFromOrder }} د
                                    </span>
                                </div>
                                <div class="text-xs text-slate-600 dark:text-slate-300 font-medium mt-0.5 flex items-center gap-1.5">
                                    <span>{{ order.customerName }}</span>
                                    <button
                                        v-if="order.customerPhone || order.deliveryCustomerPhone"
                                        type="button"
                                        @click.stop="sendOrderWhatsApp(order)"
                                        class="px-1.5 py-0.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 rounded text-[10px] font-bold flex items-center gap-0.5"
                                        title="إرسال واتساب للعميل"
                                    >
                                        <span>💬</span>
                                        <span>واتساب</span>
                                    </button>
                                </div>
                            </div>
                            <span class="text-xs font-black text-indigo-600 dark:text-indigo-400">
                                {{ formatCurrency(order.finalAmount) }}
                            </span>
                        </div>

                        <!-- Address snapshot -->
                        <div v-if="order.deliveryAddress" class="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5 bg-slate-50 dark:bg-slate-900/40 p-2 rounded-lg">
                            <MapPin class="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            <span class="line-clamp-2">{{ order.deliveryAddress }}</span>
                        </div>

                        <!-- Change due note if present -->
                        <div v-if="order.deliveryInstructions && (order.deliveryInstructions.includes('فكة') || order.deliveryInstructions.includes('ورقة'))" class="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-1.5 rounded-lg flex items-center gap-1">
                            <span>💵</span>
                            <span class="truncate">{{ order.deliveryInstructions }}</span>
                        </div>

                        <!-- Action buttons -->
                        <div class="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
                            <button
                                @click="handleMarkReady(order)"
                                class="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all"
                            >
                                <Check class="w-3.5 h-3.5" />
                                جاهز للتسليم
                            </button>
                            <button
                                @click="printDeliveryReceipt(order)"
                                class="p-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 rounded-lg"
                                title="طباعة بون الدليفري"
                            >
                                <Printer class="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 2. Ready for Pickup Column -->
                <div class="bg-slate-100/80 dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-3 min-h-[400px]">
                    <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div class="flex items-center gap-2 font-bold text-blue-600 dark:text-blue-400">
                            <CheckCircle2 class="w-4 h-4" />
                            <span>جاهز للتسليم للكابتن</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-xs font-black bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            {{ readyList.length }}
                        </span>
                    </div>

                    <div v-if="readyList.length === 0" class="text-center py-10 text-slate-400 text-xs">
                        لا توجد طلبات بانتظار الطيار
                    </div>

                    <!-- Cards -->
                    <div
                        v-for="order in readyList"
                        :key="order.id"
                        :class="[
                            'bg-white dark:bg-slate-800 p-4 rounded-xl border shadow-sm hover:shadow-md transition-all space-y-3 relative',
                            isOrderSelected(order.id) ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200 dark:border-slate-700'
                        ]"
                    >
                        <div class="flex items-start justify-between gap-2">
                            <div class="flex items-start gap-2">
                                <button
                                    @click="toggleSelectOrder(order.id)"
                                    class="mt-0.5 text-slate-400 hover:text-indigo-600"
                                >
                                    <CheckSquare v-if="isOrderSelected(order.id)" class="w-4 h-4 text-indigo-600" />
                                    <Square v-else class="w-4 h-4" />
                                </button>
                                <div>
                                    <div class="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                                        {{ order.invoiceNumber }}
                                    </div>
                                    <div class="text-xs text-slate-600 dark:text-slate-300 font-medium flex items-center gap-1.5">
                                        <span>{{ order.customerName }} ({{ order.customerPhone || '—' }})</span>
                                        <button
                                            v-if="order.customerPhone || order.deliveryCustomerPhone"
                                            type="button"
                                            @click.stop="sendOrderWhatsApp(order)"
                                            class="px-1.5 py-0.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 rounded text-[10px] font-bold flex items-center gap-0.5"
                                            title="إرسال واتساب للعميل"
                                        >
                                            <span>💬</span>
                                            <span>واتساب</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <span class="text-xs font-black text-slate-900 dark:text-white">
                                {{ formatCurrency(order.finalAmount) }}
                            </span>
                        </div>

                        <!-- Address -->
                        <div v-if="order.deliveryAddress" class="text-xs text-slate-500 dark:text-slate-400 flex items-start gap-1.5 bg-slate-50 dark:bg-slate-900/40 p-2 rounded-lg">
                            <MapPin class="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                            <span class="line-clamp-2">{{ order.deliveryAddress }}</span>
                        </div>

                        <!-- Change due note if present -->
                        <div v-if="order.deliveryInstructions && (order.deliveryInstructions.includes('فكة') || order.deliveryInstructions.includes('ورقة'))" class="text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-1.5 rounded-lg flex items-center gap-1">
                            <span>💵</span>
                            <span class="truncate">{{ order.deliveryInstructions }}</span>
                        </div>

                        <!-- Action -->
                        <div class="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
                            <button
                                @click="openAssignModal(order)"
                                class="flex-1 py-1.5 bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-all"
                            >
                                <Bike class="w-3.5 h-3.5" />
                                {{ order.deliveryDriverName ? `إرسال مع ${order.deliveryDriverName}` : 'تعيين طيار وإرسال' }}
                            </button>
                            <button
                                @click="printDeliveryReceipt(order)"
                                class="p-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 rounded-lg"
                                title="طباعة بون الدليفري"
                            >
                                <Printer class="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 3. Out for Delivery Column -->
                <div class="bg-slate-100/80 dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-3 min-h-[400px]">
                    <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div class="flex items-center gap-2 font-bold text-indigo-600 dark:text-indigo-400">
                            <Navigation class="w-4 h-4 animate-bounce" />
                            <span>في الطريق مع الكابتن</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-xs font-black bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            {{ outForDeliveryList.length }}
                        </span>
                    </div>

                    <div v-if="outForDeliveryList.length === 0" class="text-center py-10 text-slate-400 text-xs">
                        لا توجد طلبات جاري توصيلها حالياً
                    </div>

                    <!-- Cards -->
                    <div
                        v-for="order in outForDeliveryList"
                        :key="order.id"
                        class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm hover:shadow-md transition-all space-y-3 relative"
                    >
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <div class="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                                    {{ order.invoiceNumber }}
                                </div>
                                <div class="text-xs text-slate-600 dark:text-slate-300 font-medium flex items-center gap-1.5">
                                    <span>{{ order.customerName }}</span>
                                    <button
                                        v-if="order.customerPhone || order.deliveryCustomerPhone"
                                        type="button"
                                        @click.stop="sendOrderWhatsApp(order)"
                                        class="px-1.5 py-0.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 rounded text-[10px] font-bold flex items-center gap-0.5"
                                        title="إرسال واتساب للعميل"
                                    >
                                        <span>💬</span>
                                        <span>واتساب</span>
                                    </button>
                                </div>
                            </div>
                            <div class="text-left">
                                <span class="text-xs font-black text-slate-900 dark:text-white block">
                                    {{ formatCurrency(order.finalAmount) }}
                                </span>
                                <span class="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold">
                                    {{ order.elapsedMinutesOnTrip ?? order.elapsedMinutesFromOrder }} د بالرحلة
                                </span>
                            </div>
                        </div>

                        <!-- Driver badge -->
                        <div class="flex items-center justify-between text-xs bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-800/40 p-2 rounded-lg">
                            <div class="flex items-center gap-1.5 font-bold text-indigo-700 dark:text-indigo-300">
                                <Bike class="w-3.5 h-3.5" />
                                <span>{{ order.deliveryDriverName || 'كابتن التوصيل' }}</span>
                            </div>
                            <span v-if="order.deliveryDriverPhone" class="text-[11px] text-slate-500 font-mono">
                                {{ order.deliveryDriverPhone }}
                            </span>
                        </div>

                        <!-- Customer Phone quick call & WhatsApp -->
                        <div v-if="order.customerPhone" class="flex items-center justify-between text-xs text-slate-500">
                            <span>الهاتف:</span>
                            <div class="flex items-center gap-2">
                                <a :href="'tel:' + order.customerPhone" class="text-indigo-600 hover:underline font-mono font-bold">
                                    {{ order.customerPhone }}
                                </a>
                                <button
                                    type="button"
                                    @click.stop="sendOrderWhatsApp(order)"
                                    class="text-emerald-600 hover:text-emerald-700 font-bold flex items-center gap-0.5"
                                    title="واتساب"
                                >
                                    💬
                                </button>
                            </div>
                        </div>

                        <!-- Action buttons -->
                        <div class="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
                            <button
                                @click="handleMarkDelivered(order)"
                                class="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition-all"
                            >
                                <Check class="w-3.5 h-3.5" />
                                تم التسليم
                            </button>
                            <button
                                @click="openFailModal(order)"
                                class="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 dark:text-rose-400 rounded-lg text-xs"
                                title="تعذر التسليم"
                            >
                                <AlertTriangle class="w-3.5 h-3.5" />
                            </button>
                            <button
                                @click="printDeliveryReceipt(order)"
                                class="p-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 rounded-lg"
                                title="طباعة بون الدليفري"
                            >
                                <Printer class="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                </div>

                <!-- 4. Delivered Column -->
                <div class="bg-slate-100/80 dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 space-y-3 min-h-[400px]">
                    <div class="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                        <div class="flex items-center gap-2 font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 class="w-4 h-4" />
                            <span>تم التسليم بنجاح</span>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                            {{ deliveredList.length }}
                        </span>
                    </div>

                    <div v-if="deliveredList.length === 0" class="text-center py-10 text-slate-400 text-xs">
                        لا توجد طلبات مسلمة
                    </div>

                    <!-- Cards -->
                    <div
                        v-for="order in deliveredList"
                        :key="order.id"
                        class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-2 opacity-90"
                    >
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <div class="font-bold text-sm text-slate-900 dark:text-white">
                                    {{ order.invoiceNumber }}
                                </div>
                                <div class="text-xs text-slate-500">
                                    {{ order.customerName }}
                                </div>
                            </div>
                            <span class="text-xs font-black text-slate-900 dark:text-white">
                                {{ formatCurrency(order.finalAmount) }}
                            </span>
                        </div>

                        <div class="flex items-center justify-between text-xs pt-2 border-t border-slate-100 dark:border-slate-700/50">
                            <span class="text-slate-400">{{ order.deliveryDriverName || 'الكابتن' }}</span>
                            <span
                                :class="[
                                    'px-2 py-0.5 rounded text-[10px] font-bold',
                                    order.isSettled
                                        ? 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300'
                                ]"
                            >
                                {{ order.isSettled ? 'تم تقفيل حسابه' : 'بانتظار التقفيل المالي' }}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  TAB 2: DRIVERS REGISTRY                           -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div v-if="activeTab === 'drivers'" class="space-y-4">
            <div class="flex items-center justify-between">
                <div>
                    <h2 class="text-lg font-bold text-slate-900 dark:text-white">سجل كباتن ومندوبي التوصيل</h2>
                    <p class="text-xs text-slate-500">إدارة الطيارين، متابعة حالاتهم، وتحديد نظم العمولات</p>
                </div>
                <button
                    @click="openAddDriverModal"
                    class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold flex items-center gap-2 shadow-sm transition-all"
                >
                    <Plus class="w-4 h-4" />
                    إضافة كابتن توصيل
                </button>
            </div>

            <!-- Drivers Grid -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div
                    v-for="driver in deliveryStore.drivers"
                    :key="driver.id"
                    class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4 relative overflow-hidden"
                >
                    <!-- Status Indicator Bar -->
                    <div
                        :class="[
                            'h-1.5 w-full absolute top-0 right-0 left-0',
                            driver.status === 0 ? 'bg-emerald-500' : (driver.status === 1 ? 'bg-indigo-500' : 'bg-slate-400')
                        ]"
                    ></div>

                    <div class="flex items-start justify-between gap-3 pt-1">
                        <div class="flex items-center gap-3">
                            <div class="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-100 dark:border-indigo-800/50 flex items-center justify-center text-indigo-600 dark:text-indigo-400 font-black text-lg">
                                {{ driver.name.charAt(0) }}
                            </div>
                            <div>
                                <h3 class="font-bold text-slate-900 dark:text-white text-base">{{ driver.name }}</h3>
                                <a :href="'tel:' + driver.phone" class="text-xs text-slate-500 hover:text-indigo-600 font-mono flex items-center gap-1 mt-0.5">
                                    <Phone class="w-3 h-3" />
                                    {{ driver.phone }}
                                </a>
                            </div>
                        </div>

                        <!-- Status badge toggle -->
                        <button
                            @click="handleToggleDriverStatus(driver)"
                            :class="[
                                'px-2.5 py-1 rounded-full text-xs font-bold border transition-all flex items-center gap-1',
                                driver.status === 0
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                                    : (driver.status === 1
                                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800'
                                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600')
                            ]"
                            title="تغيير حالة الكابتن"
                        >
                            <span class="w-1.5 h-1.5 rounded-full" :class="driver.status === 0 ? 'bg-emerald-500' : (driver.status === 1 ? 'bg-indigo-500' : 'bg-slate-400')"></span>
                            {{ driver.statusName }}
                        </button>
                    </div>

                    <!-- Safety Cash Limit Exceeded Alert Badge -->
                    <div v-if="driver.hasExceededCashLimit" class="p-2 bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 animate-pulse">
                        <AlertTriangle class="w-4 h-4 shrink-0 text-rose-600" />
                        <span>تنبيه: تجاوز سقف النقدية المسموح (المحصل: {{ formatCurrency(driver.totalUnsettledCash) }} / الحد: {{ formatCurrency(driver.maxCashLimit) }})</span>
                    </div>

                    <!-- Metrics box -->
                    <div class="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800 text-center">
                        <div>
                            <div class="text-xs text-slate-400">مع الكابتن</div>
                            <div class="text-sm font-black text-indigo-600 dark:text-indigo-400">{{ driver.activeOrdersCount || 0 }}</div>
                        </div>
                        <div>
                            <div class="text-xs text-slate-400">سلمها اليوم</div>
                            <div class="text-sm font-black text-emerald-600 dark:text-emerald-400">{{ driver.deliveredTodayCount || 0 }}</div>
                        </div>
                        <div>
                            <div class="text-xs text-slate-400">عهدة كاش</div>
                            <div class="text-xs font-black text-amber-600 dark:text-amber-400 truncate">{{ formatCurrency(driver.totalUnsettledCash) }}</div>
                        </div>
                    </div>

                    <!-- Commission info & Starting Float -->
                    <div class="text-xs text-slate-500 flex items-center justify-between">
                        <span>العمولة: <strong>{{ driver.commissionTypeName }} ({{ driver.commissionValue }})</strong></span>
                        <span v-if="driver.startingFloat > 0" class="text-slate-400">فكة صباحية: <strong>{{ formatCurrency(driver.startingFloat) }}</strong></span>
                    </div>

                    <!-- Action buttons -->
                    <div class="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/50">
                        <button
                            @click="openEditDriverModal(driver)"
                            class="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition-all"
                        >
                            تعديل البيانات
                        </button>
                        <button
                            @click="handleDeleteDriver(driver)"
                            class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-all"
                            title="حذف الكابتن"
                        >
                            <X class="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  TAB 3: DRIVER RECONCILIATION & SETTLEMENT         -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div v-if="activeTab === 'settlement'" class="space-y-6">
            <div class="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6">
                <div>
                    <h2 class="text-lg font-bold text-slate-900 dark:text-white">تصفية وتقفيل عهدة كابتن التوصيل</h2>
                    <p class="text-xs text-slate-500">حصر الطلبات المسلمة نقداً، خصم عمولة التوصيل، وتوريد الصافي لدرج الكاشير</p>
                </div>

                <!-- Driver selector -->
                <div class="flex flex-wrap items-center gap-4">
                    <label class="text-sm font-bold text-slate-700 dark:text-slate-300">اختر الكابتن المراد تصفيته:</label>
                    <select
                        v-model="selectedSettlementDriverId"
                        @change="handleSelectSettlementDriver($event.target.value)"
                        class="px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        <option :value="null">-- يرجى اختيار الكابتن --</option>
                        <option v-for="d in deliveryStore.drivers" :key="d.id" :value="d.id">
                            {{ d.name }} (عهدة معلقة: {{ formatCurrency(d.totalUnsettledCash) }})
                        </option>
                    </select>
                </div>

                <!-- Settlement Preview Box -->
                <div v-if="deliveryStore.currentSettlementPreview" class="space-y-6 pt-4 border-t border-slate-200 dark:border-slate-700">
                    <!-- Summary Cards -->
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div class="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                            <div class="text-xs text-slate-400">عدد الطلبات المسلمة</div>
                            <div class="text-xl font-black text-slate-900 dark:text-white mt-1">
                                {{ deliveryStore.currentSettlementPreview.ordersCount }} طلبات
                            </div>
                        </div>

                        <div class="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                            <div class="text-xs text-slate-400">إجمالي النقدية المحصلة (كاش)</div>
                            <div class="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">
                                {{ formatCurrency(deliveryStore.currentSettlementPreview.totalCashCollected) }}
                            </div>
                        </div>

                        <div class="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                            <div class="text-xs text-slate-400">عمولة الكابتن المستحقة</div>
                            <div class="text-xl font-black text-rose-600 dark:text-rose-400 mt-1">
                                {{ formatCurrency(deliveryStore.currentSettlementPreview.totalDriverCommission) }}
                            </div>
                        </div>

                        <div class="bg-gradient-to-br from-emerald-600 to-emerald-700 text-white p-4 rounded-xl shadow-md">
                            <div class="text-xs opacity-90">الصافي المورد للخزينة</div>
                            <div class="text-2xl font-black mt-1">
                                {{ formatCurrency(deliveryStore.currentSettlementPreview.netCashToHandover) }}
                            </div>
                        </div>
                    </div>

                    <!-- Orders table -->
                    <div class="overflow-x-auto">
                        <table class="w-full text-sm text-right border-collapse">
                            <thead>
                                <tr class="bg-slate-100 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 text-xs">
                                    <th class="p-3">رقم الفاتورة</th>
                                    <th class="p-3">العميل</th>
                                    <th class="p-3">العنوان</th>
                                    <th class="p-3">طريقة الدفع</th>
                                    <th class="p-3">المبلغ المحصل</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-100 dark:divide-slate-800">
                                <tr v-for="ord in deliveryStore.currentSettlementPreview.orders" :key="ord.id">
                                    <td class="p-3 font-mono font-bold">{{ ord.invoiceNumber }}</td>
                                    <td class="p-3">{{ ord.customerName }}</td>
                                    <td class="p-3 text-slate-500 text-xs">{{ ord.deliveryAddress || '—' }}</td>
                                    <td class="p-3">
                                        <span class="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-xs font-bold">
                                            {{ ord.paymentMethod }}
                                        </span>
                                    </td>
                                    <td class="p-3 font-bold text-slate-900 dark:text-white">{{ formatCurrency(ord.paidAmount) }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    <!-- Complete button -->
                    <div class="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                        <input
                            v-model="settlementNotes"
                            type="text"
                            placeholder="ملاحظات التصفية (اختياري)..."
                            class="px-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm w-1/2"
                        />
                        <button
                            @click="handleExecuteSettlement"
                            class="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-2"
                        >
                            <Check class="w-4 h-4" />
                            إتمام التصفية والتحصيل
                        </button>
                    </div>
                </div>
                <div v-else-if="selectedSettlementDriverId" class="text-center py-8 text-slate-400 text-sm">
                    لا توجد طلبات مسلمة معلقة للتصفية لهذا الكابتن
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  TAB 4: DELIVERY ZONES                             -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div v-if="activeTab === 'zones'" class="space-y-4">
            <div class="flex items-center justify-between">
                <div>
                    <h2 class="text-lg font-bold text-slate-900 dark:text-white">مناطق ورسوم وأوقات التوصيل</h2>
                    <p class="text-xs text-slate-500">تحديد أسعار التوصيل الثابتة والنطاقات الجغرافية</p>
                </div>
                <button
                    @click="openAddZoneModal"
                    class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold flex items-center gap-2 shadow-sm transition-all"
                >
                    <Plus class="w-4 h-4" />
                    إضافة منطقة جديدة
                </button>
            </div>

            <!-- Zones Grid -->
            <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div
                    v-for="zone in deliveryStore.zones"
                    :key="zone.id"
                    class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3"
                >
                    <div class="flex items-start justify-between">
                        <div class="flex items-center gap-2">
                            <MapPin class="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                            <h3 class="font-bold text-base text-slate-900 dark:text-white">{{ zone.name }}</h3>
                        </div>
                        <span class="text-sm font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2.5 py-1 rounded-lg border border-indigo-100 dark:border-indigo-800/50">
                            {{ formatCurrency(zone.deliveryFee) }}
                        </span>
                    </div>

                    <div class="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Clock class="w-3.5 h-3.5" />
                        <span>متوسط وقت التوصيل: <strong>{{ zone.estimatedDeliveryMinutes }} دقيقة</strong></span>
                    </div>

                    <p v-if="zone.coverageDescription" class="text-xs text-slate-500 bg-slate-50 dark:bg-slate-900/50 p-2 rounded-lg">
                        {{ zone.coverageDescription }}
                    </p>

                    <div class="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                        <button
                            @click="openEditZoneModal(zone)"
                            class="flex-1 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition-all"
                        >
                            تعديل
                        </button>
                        <button
                            @click="handleDeleteZone(zone)"
                            class="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg transition-all"
                        >
                            <X class="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  TAB 5: DELIVERY ANALYTICS & KPIS                  -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div v-if="activeTab === 'analytics'" class="space-y-6">
            <!-- Header & Date Filter -->
            <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h2 class="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <TrendingUp class="w-5 h-5 text-indigo-600" />
                        لوحة تحليلات وإحصائيات أداء التوصيل
                    </h2>
                    <p class="text-xs text-slate-500">تقييم سرعة الطيارين، نسب نجاح التوصيل، المناطق الأكثر طلباً، وتوزيع طرق الدفع</p>
                </div>

                <div class="flex items-center gap-2">
                    <button
                        @click="fetchAnalytics"
                        class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm"
                    >
                        <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': deliveryStore.isAnalyticsLoading }" />
                        تحديث الإحصائيات
                    </button>
                </div>
            </div>

            <!-- Loading State -->
            <div v-if="deliveryStore.isAnalyticsLoading && !deliveryStore.deliveryAnalytics" class="text-center py-12 text-slate-400">
                <RefreshCw class="w-8 h-8 animate-spin mx-auto mb-2 text-indigo-600" />
                <p class="text-xs">جاري تحليل بيانات رحلات التوصيل...</p>
            </div>

            <template v-else-if="deliveryStore.deliveryAnalytics">
                <!-- KPI Analytics Grid -->
                <div class="grid grid-cols-2 lg:grid-cols-6 gap-3">
                    <div class="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm text-center">
                        <div class="text-xs text-slate-400 mb-1">إجمالي المسلم</div>
                        <div class="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                            {{ deliveryStore.deliveryAnalytics.totalDeliveredOrders }}
                        </div>
                    </div>
                    <div class="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm text-center">
                        <div class="text-xs text-slate-400 mb-1">تعذر / ملغي</div>
                        <div class="text-2xl font-black text-rose-600 dark:text-rose-400">
                            {{ deliveryStore.deliveryAnalytics.totalFailedOrders + deliveryStore.deliveryAnalytics.totalCancelledOrders }}
                        </div>
                    </div>
                    <div class="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm text-center">
                        <div class="text-xs text-slate-400 mb-1">نسبة النجاح</div>
                        <div class="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                            {{ deliveryStore.deliveryAnalytics.successRatePercentage }}%
                        </div>
                    </div>
                    <div class="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm text-center">
                        <div class="text-xs text-slate-400 mb-1">متوسط وقت الرحلة</div>
                        <div class="text-2xl font-black text-amber-600 dark:text-amber-400">
                            {{ deliveryStore.deliveryAnalytics.averageDeliveryTimeMinutes }} <span class="text-xs font-normal">د</span>
                        </div>
                    </div>
                    <div class="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm text-center">
                        <div class="text-xs text-slate-400 mb-1">مبيعات الدليفري</div>
                        <div class="text-base font-black text-slate-900 dark:text-white truncate">
                            {{ formatCurrency(deliveryStore.deliveryAnalytics.totalDeliveredRevenue) }}
                        </div>
                    </div>
                    <div class="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm text-center">
                        <div class="text-xs text-slate-400 mb-1">إيراد رسوم التوصيل</div>
                        <div class="text-base font-black text-indigo-600 dark:text-indigo-400 truncate">
                            {{ formatCurrency(deliveryStore.deliveryAnalytics.totalDeliveryFees) }}
                        </div>
                    </div>
                </div>

                <!-- Driver Leaderboard Table -->
                <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
                    <div class="flex items-center justify-between">
                        <h3 class="font-black text-slate-900 dark:text-white text-base flex items-center gap-2">
                            <span>🏆 لوحة صدارة الطيارين (Driver Leaderboard)</span>
                        </h3>
                        <span class="text-xs text-slate-400">مرتب حسب إجمالي الطلبات الناجحة</span>
                    </div>

                    <div class="overflow-x-auto">
                        <table class="w-full text-right text-xs">
                            <thead class="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
                                <tr>
                                    <th class="p-3">#</th>
                                    <th class="p-3">الكابتن</th>
                                    <th class="p-3">الهاتف</th>
                                    <th class="p-3 text-center">ناجح</th>
                                    <th class="p-3 text-center">تعذر</th>
                                    <th class="p-3 text-center">نسبة النجاح</th>
                                    <th class="p-3 text-center">متوسط الوقت</th>
                                    <th class="p-3 text-left">إجمالي المحصل</th>
                                    <th class="p-3 text-left">العمولات المستحقة</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-100 dark:divide-slate-700/60 font-medium">
                                <tr v-if="deliveryStore.deliveryAnalytics.driversPerformance.length === 0">
                                    <td colspan="9" class="p-6 text-center text-slate-400">لا توجد بيانات أداء مسجلة حتى الآن</td>
                                </tr>
                                <tr v-for="(dp, index) in deliveryStore.deliveryAnalytics.driversPerformance" :key="dp.driverId" class="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                                    <td class="p-3 font-bold text-slate-400">
                                        <span v-if="index === 0" class="text-amber-500 font-black text-sm">🥇 1</span>
                                        <span v-else-if="index === 1" class="text-slate-400 font-black text-sm">🥈 2</span>
                                        <span v-else-if="index === 2" class="text-amber-700 font-black text-sm">🥉 3</span>
                                        <span v-else>{{ index + 1 }}</span>
                                    </td>
                                    <td class="p-3 font-bold text-slate-900 dark:text-white">{{ dp.driverName }}</td>
                                    <td class="p-3 font-mono text-slate-500">{{ dp.phone }}</td>
                                    <td class="p-3 text-center font-bold text-emerald-600">{{ dp.completedOrdersCount }}</td>
                                    <td class="p-3 text-center font-bold text-rose-500">{{ dp.failedOrdersCount }}</td>
                                    <td class="p-3 text-center font-bold" :class="dp.successRate >= 90 ? 'text-emerald-600' : 'text-amber-600'">
                                        {{ dp.successRate }}%
                                    </td>
                                    <td class="p-3 text-center font-mono">{{ dp.averageDeliveryMinutes }} د</td>
                                    <td class="p-3 text-left font-black text-slate-900 dark:text-white">{{ formatCurrency(dp.totalCollectedRevenue) }}</td>
                                    <td class="p-3 text-left font-black text-indigo-600 dark:text-indigo-400">{{ formatCurrency(dp.totalCommissionEarned) }}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Breakdown: Zones & Payment Methods -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <!-- Zones Share -->
                    <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                        <h4 class="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                            <MapPin class="w-4 h-4 text-indigo-600" />
                            أكثر مناطق التوصيل نشاطاً
                        </h4>
                        <div class="space-y-2">
                            <div v-if="deliveryStore.deliveryAnalytics.zonesPerformance.length === 0" class="text-center py-6 text-slate-400 text-xs">
                                لا توجد بيانات مناطق مسجلة
                            </div>
                            <div v-for="zp in deliveryStore.deliveryAnalytics.zonesPerformance" :key="zp.zoneId" class="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 text-xs">
                                <div>
                                    <strong class="text-slate-800 dark:text-slate-200">{{ zp.zoneName }}</strong>
                                    <span class="text-slate-400 text-[11px] block">{{ zp.totalOrders }} طلب</span>
                                </div>
                                <div class="text-left font-black">
                                    <div class="text-slate-900 dark:text-white">{{ formatCurrency(zp.totalRevenue) }}</div>
                                    <div class="text-indigo-600 dark:text-indigo-400 text-[10px]">+{{ formatCurrency(zp.totalDeliveryFees) }} رسوم</div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Payment Methods Share -->
                    <div class="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
                        <h4 class="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                            <DollarSign class="w-4 h-4 text-emerald-600" />
                            توزيع وسائل الدفع عند الاستلام
                        </h4>
                        <div class="space-y-2">
                            <div v-if="deliveryStore.deliveryAnalytics.paymentMethodsBreakdown.length === 0" class="text-center py-6 text-slate-400 text-xs">
                                لا توجد بيانات دفع مسجلة
                            </div>
                            <div v-for="pm in deliveryStore.deliveryAnalytics.paymentMethodsBreakdown" :key="pm.method" class="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-800 text-xs space-y-1.5">
                                <div class="flex items-center justify-between">
                                    <span class="font-bold text-slate-800 dark:text-slate-200">{{ pm.methodName }}</span>
                                    <span class="font-black text-slate-900 dark:text-white">{{ formatCurrency(pm.totalAmount) }} ({{ pm.percentage }}%)</span>
                                </div>
                                <div class="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-1.5 overflow-hidden">
                                    <div class="bg-indigo-600 h-1.5 rounded-full" :style="{ width: pm.percentage + '%' }"></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </template>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  TAB: LIVE FLEET RADAR & TRIP MONITOR              -->
        <!-- ═══════════════════════════════════════════════════ -->
        <div v-if="activeTab === 'fleet'" class="space-y-6">
            <!-- Radar Header Banner -->
            <div class="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-3xl border border-indigo-500/20 shadow-xl text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div class="space-y-1">
                    <div class="flex items-center gap-2">
                        <span class="w-3 h-3 rounded-full bg-emerald-400 animate-ping"></span>
                        <h2 class="text-xl font-black flex items-center gap-2">
                            <Radio class="w-6 h-6 text-emerald-400" />
                            رادار المراقبة اللحظية وتتبع أزمنة الطيارين
                        </h2>
                    </div>
                    <p class="text-xs text-slate-300">متابعة دقيقة لكل طيار من لحظة الانطلاق، عدد المحطات المنجزة، والوقت المنقضي لكل محطة في الوقت الفعلي</p>
                </div>

                <div class="flex items-center gap-3">
                    <div class="flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
                        <span class="w-2.5 h-2.5 rounded-full bg-emerald-400"></span>
                        <span>أخضر: في الموعد (&lt; 25د)</span>
                    </div>
                    <div class="flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
                        <span class="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
                        <span>أصفر: تحذير (25-40د)</span>
                    </div>
                    <div class="flex items-center gap-2 bg-slate-800/80 px-3 py-1.5 rounded-xl border border-slate-700 text-xs">
                        <span class="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                        <span>أحمر: متأخر (&gt; 40د)</span>
                    </div>
                    <button
                        @click="fetchLiveFleet"
                        class="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md"
                    >
                        <RefreshCw class="w-3.5 h-3.5" :class="{ 'animate-spin': deliveryStore.isMonitorLoading }" />
                        تحديث الرادار
                    </button>
                </div>
            </div>

            <!-- Loading State -->
            <div v-if="deliveryStore.isMonitorLoading && deliveryStore.liveTripMonitor.length === 0" class="text-center py-12 text-slate-400">
                <RefreshCw class="w-8 h-8 animate-spin mx-auto mb-2 text-indigo-600" />
                <p class="text-xs">جاري الاتصال برادار الطيارين...</p>
            </div>

            <!-- Empty State -->
            <div v-else-if="deliveryStore.liveTripMonitor.length === 0" class="text-center py-16 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700">
                <Radio class="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                <h3 class="font-bold text-base text-slate-700 dark:text-slate-200">لا يوجد طيارين مسجلين بالفرع</h3>
                <p class="text-xs text-slate-400 mt-1">قم بإضافة كباتن توصيل من تبويب "كباتن التوصيل"</p>
            </div>

            <!-- Drivers Radar Grid -->
            <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                <div
                    v-for="driver in deliveryStore.liveTripMonitor"
                    :key="driver.driverId"
                    :class="[
                        'p-5 rounded-3xl border transition-all space-y-4 shadow-sm hover:shadow-lg relative overflow-hidden',
                        driver.hasActiveTrip
                            ? (driver.alertLevel === 'Delayed'
                                ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 ring-1 ring-rose-400/30'
                                : (driver.alertLevel === 'Warning'
                                    ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
                                    : 'bg-white dark:bg-slate-800 border-indigo-200 dark:border-indigo-800/60'))
                            : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 opacity-80'
                    ]"
                >
                    <!-- Driver Top Bar -->
                    <div class="flex items-start justify-between gap-3">
                        <div class="flex items-center gap-3">
                            <div
                                :class="[
                                    'w-12 h-12 rounded-2xl flex items-center justify-center font-black text-lg border',
                                    driver.hasActiveTrip
                                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-md shadow-indigo-600/30'
                                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-600'
                                ]"
                            >
                                {{ driver.driverName.charAt(0) }}
                            </div>
                            <div>
                                <h3 class="font-black text-slate-900 dark:text-white text-base flex items-center gap-1.5">
                                    {{ driver.driverName }}
                                    <span v-if="driver.hasActiveTrip" class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                </h3>
                                <a :href="'tel:' + driver.phone" class="text-xs text-slate-500 hover:text-indigo-600 font-mono flex items-center gap-1 mt-0.5">
                                    <Phone class="w-3 h-3" />
                                    {{ driver.phone }}
                                </a>
                            </div>
                        </div>

                        <!-- Status Badge / Alert -->
                        <div class="text-left">
                            <span
                                v-if="driver.hasActiveTrip"
                                :class="[
                                    'px-2.5 py-1 rounded-full text-[11px] font-black border flex items-center gap-1',
                                    driver.alertLevel === 'Delayed'
                                        ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-900/60 dark:text-rose-200 animate-bounce'
                                        : (driver.alertLevel === 'Warning'
                                            ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/60 dark:text-amber-200'
                                            : 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-900/60 dark:text-emerald-200')
                                ]"
                            >
                                <span class="w-1.5 h-1.5 rounded-full" :class="driver.alertLevel === 'Delayed' ? 'bg-rose-600' : (driver.alertLevel === 'Warning' ? 'bg-amber-600' : 'bg-emerald-600')"></span>
                                {{ driver.alertLevel === 'Delayed' ? 'متأخر في الرحلة' : (driver.alertLevel === 'Warning' ? 'اقترب من الحد' : 'في الوقت المحدد') }}
                            </span>
                            <span v-else class="px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-600">
                                {{ driver.statusName }}
                            </span>
                        </div>
                    </div>

                    <!-- Cash Limit Warning if exceeded -->
                    <div v-if="driver.hasExceededCashLimit" class="p-2 bg-rose-100 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 rounded-xl text-rose-800 dark:text-rose-200 text-[11px] font-bold flex items-center gap-1.5">
                        <AlertTriangle class="w-3.5 h-3.5 shrink-0 text-rose-600" />
                        <span>تجاوز سقف النقدية ({{ formatCurrency(driver.totalCashCollectedToday) }} / {{ formatCurrency(driver.maxCashLimit) }})</span>
                    </div>

                    <!-- Active Trip Live Details -->
                    <div v-if="driver.hasActiveTrip" class="space-y-3 bg-white/80 dark:bg-slate-900/70 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
                        <!-- Live Stopwatch & Stop Progress -->
                        <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                            <div class="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                                <Timer class="w-4 h-4 text-indigo-600" />
                                <span>زمن الرحلة المباشر:</span>
                            </div>
                            <span class="font-mono font-black text-sm text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/80 px-2 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800">
                                ⏱️ {{ formatLiveTimer(driver.tripStartedAtUtc) }}
                            </span>
                        </div>

                        <!-- Stops Progress Bar -->
                        <div class="space-y-1">
                            <div class="flex items-center justify-between text-[11px] font-bold text-slate-500">
                                <span>المحطات: <strong>{{ driver.completedStopsCount }} / {{ driver.totalOrdersInTrip }} مكتملة</strong></span>
                                <span>{{ getProgressPercent(driver.completedStopsCount, driver.totalOrdersInTrip) }}%</span>
                            </div>
                            <div class="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                                <div
                                    class="h-2 rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                                    :style="{ width: getProgressPercent(driver.completedStopsCount, driver.totalOrdersInTrip) + '%' }"
                                ></div>
                            </div>
                        </div>

                        <!-- Current Destination Snapshot -->
                        <div v-if="driver.currentStopInvoiceNumber" class="text-xs bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700/60 space-y-1">
                            <div class="flex items-center justify-between">
                                <span class="text-slate-400 text-[10px]">المحطة الحالية (طلب #{{ driver.currentStopInvoiceNumber }})</span>
                                <span v-if="driver.currentLegElapsedMinutes !== null" class="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-bold">
                                    منذ {{ driver.currentLegElapsedMinutes }} دقيقة
                                </span>
                            </div>
                            <div class="font-bold text-slate-800 dark:text-slate-200 truncate">{{ driver.currentStopCustomerName || 'عميل' }}</div>
                            <div class="text-[11px] text-slate-500 truncate flex items-center gap-1">
                                <MapPin class="w-3 h-3 shrink-0 text-slate-400" />
                                <span>{{ driver.currentStopAddress || 'العنوان' }}</span>
                            </div>
                        </div>
                    </div>

                    <!-- Idle summary when not in active trip -->
                    <div v-else class="text-xs text-slate-400 py-3 text-center bg-white/40 dark:bg-slate-800/30 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800">
                        <span>الكابتن غير مرتبط برحلة نشطة حالياً</span>
                    </div>

                    <!-- Card Actions -->
                    <div class="flex items-center gap-2 pt-1">
                        <button
                            v-if="driver.stopsTimeline.length > 0"
                            @click="openDriverTimelineModal(driver)"
                            class="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
                        >
                            <Route class="w-3.5 h-3.5" />
                            <span>مخطط المحطات الزمني (Timeline)</span>
                        </button>
                        <a
                            :href="'tel:' + driver.phone"
                            class="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold"
                            title="اتصال هاتفي بالكابتن"
                        >
                            <Phone class="w-4 h-4" />
                        </a>
                    </div>
                </div>
            </div>
        </div>

        <!-- ═══════════════════════════════════════════════════ -->
        <!--  MODALS                                            -->
        <!-- ═══════════════════════════════════════════════════ -->

        <!-- 1. Assign Driver Modal -->
        <div v-if="showAssignDriverModal" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                        <Bike class="w-5 h-5 text-indigo-600" />
                        تعيين كابتن التوصيل للطلب
                    </h3>
                    <button @click="showAssignDriverModal = false" class="text-slate-400 hover:text-slate-600">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div v-if="selectedOrderForAssign" class="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl text-xs space-y-1">
                    <div><strong>رقم الطلب:</strong> {{ selectedOrderForAssign.invoiceNumber }}</div>
                    <div><strong>العميل:</strong> {{ selectedOrderForAssign.customerName }}</div>
                    <div><strong>العنوان:</strong> {{ selectedOrderForAssign.deliveryAddress || '—' }}</div>
                </div>

                <div class="space-y-2">
                    <label class="text-xs font-bold text-slate-700 dark:text-slate-300">اختر الكابتن:</label>
                    <select
                        v-model="selectedDriverIdToAssign"
                        class="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-100"
                    >
                        <option v-for="d in deliveryStore.drivers" :key="d.id" :value="d.id">
                            {{ d.name }} - ({{ d.statusName }})
                        </option>
                    </select>
                </div>

                <div class="flex items-center gap-2 pt-2">
                    <button
                        @click="handleConfirmAssign"
                        class="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm"
                    >
                        تأكيد الإسناد وإرسال الشحنة
                    </button>
                    <button
                        @click="showAssignDriverModal = false"
                        class="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-bold"
                    >
                        إلغاء
                    </button>
                </div>
            </div>
        </div>

        <!-- 2. Batch Assign Modal -->
        <div v-if="isBatchAssignModalOpen" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                        <Send class="w-5 h-5 text-indigo-600" />
                        إسناد جماعي لعدد ({{ selectedOrderIds.length }}) طلبات
                    </h3>
                    <button @click="isBatchAssignModalOpen = false" class="text-slate-400 hover:text-slate-600">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-2">
                    <label class="text-xs font-bold text-slate-700 dark:text-slate-300">اختر الكابتن لتسليمه كافة الطلبات:</label>
                    <select
                        v-model="batchDriverId"
                        class="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-100"
                    >
                        <option v-for="d in deliveryStore.drivers" :key="d.id" :value="d.id">
                            {{ d.name }} - ({{ d.statusName }})
                        </option>
                    </select>
                </div>

                <div class="flex items-center gap-2 pt-2">
                    <button
                        @click="handleConfirmBatchAssign"
                        class="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm"
                    >
                        تأكيد الإسناد الجماعي
                    </button>
                    <button
                        @click="isBatchAssignModalOpen = false"
                        class="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-bold"
                    >
                        إلغاء
                    </button>
                </div>
            </div>
        </div>

        <!-- 3. Add/Edit Driver Modal -->
        <div v-if="showDriverModal" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="font-bold text-lg text-slate-900 dark:text-white">
                        {{ isEditingDriver ? 'تعديل بيانات كابتن التوصيل' : 'إضافة كابتن توصيل جديد' }}
                    </h3>
                    <button @click="showDriverModal = false" class="text-slate-400 hover:text-slate-600">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-3">
                    <div>
                        <label class="text-xs font-bold text-slate-600 dark:text-slate-300">اسم الكابتن *</label>
                        <input
                            v-model="driverForm.name"
                            type="text"
                            placeholder="مثال: أحمد محمود"
                            class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                        />
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 dark:text-slate-300">رقم الهاتف *</label>
                        <input
                            v-model="driverForm.phone"
                            type="text"
                            placeholder="010XXXXXXXX"
                            class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                        />
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">وسيلة النقل</label>
                            <select
                                v-model="driverForm.vehicleType"
                                class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                            >
                                <option value="Motorcycle">دراجة نارية (موتوسيكل)</option>
                                <option value="Car">سيارة</option>
                                <option value="Bicycle">دراجة هوائية</option>
                                <option value="OnFoot">مشياً على الأقدام</option>
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">رقم اللوحة</label>
                            <input
                                v-model="driverForm.plateNumber"
                                type="text"
                                placeholder="مثال: أ ب ج 123"
                                class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                            />
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">نظام العمولة</label>
                            <select
                                v-model="driverForm.commissionType"
                                class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                            >
                                <option :value="0">بدون عمولة</option>
                                <option :value="1">مبلغ ثابت لكل طلب</option>
                                <option :value="2">نسبة من رسوم التوصيل</option>
                            </select>
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">قيمة العمولة</label>
                            <input
                                v-model="driverForm.commissionValue"
                                type="number"
                                step="0.5"
                                class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                            />
                        </div>
                    </div>

                    <!-- ── SAFETY LIMITS & MORNING FLOAT ── -->
                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">سقف النقدية المسموح (ج.م)</label>
                            <input
                                v-model.number="driverForm.maxCashLimit"
                                type="number"
                                step="500"
                                placeholder="3000"
                                class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                            />
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">العهدة الصباحية / الفكة (ج.م)</label>
                            <input
                                v-model.number="driverForm.startingFloat"
                                type="number"
                                step="100"
                                placeholder="0"
                                class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                            />
                        </div>
                    </div>

                    <!-- ── USER ACCOUNT / DRIVER PORTAL CREDENTIALS ── -->
                    <div class="bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-800/40 p-3 rounded-2xl space-y-2.5">
                        <div class="flex items-center justify-between">
                            <label class="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 cursor-pointer">
                                <input type="checkbox" v-model="driverForm.createUserAccount" class="rounded border-indigo-300 text-indigo-600" />
                                <span>إنشاء حساب دخول وباسورد (لتطبيق الطيارين)</span>
                            </label>
                        </div>

                        <div v-if="driverForm.createUserAccount || isEditingDriver" class="grid grid-cols-2 gap-2 pt-1">
                            <div>
                                <label class="text-[11px] font-bold text-slate-600 dark:text-slate-300">اسم المستخدم (Login)</label>
                                <input
                                    v-model="driverForm.username"
                                    type="text"
                                    placeholder="مثال: ahmed_driver"
                                    class="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs mt-1"
                                />
                            </div>
                            <div>
                                <label class="text-[11px] font-bold text-slate-600 dark:text-slate-300">كلمة المرور</label>
                                <input
                                    v-model="driverForm.password"
                                    type="password"
                                    placeholder="••••••••"
                                    class="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs mt-1"
                                />
                            </div>
                        </div>
                    </div>

                    <!-- ── EMPLOYEE RECORD & SALARY ── -->
                    <div class="bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 p-3 rounded-2xl space-y-2">
                        <label class="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" v-model="driverForm.createEmployeeRecord" class="rounded text-indigo-600" />
                            <span>تسجيل كـ موظف بالشركة (سجل الموظفين والرواتب)</span>
                        </label>
                        <div v-if="driverForm.createEmployeeRecord" class="pt-1">
                            <label class="text-[11px] font-bold text-slate-600 dark:text-slate-300">الراتب الشهري الأساسي (اختياري)</label>
                            <input
                                v-model="driverForm.monthlySalary"
                                type="number"
                                step="100"
                                placeholder="0.00"
                                class="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs mt-1"
                            />
                        </div>
                    </div>
                </div>

                <div class="flex items-center gap-2 pt-2">
                    <button
                        @click="handleSaveDriver"
                        class="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm"
                    >
                        حفظ الكابتن
                    </button>
                    <button
                        @click="showDriverModal = false"
                        class="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-bold"
                    >
                        إلغاء
                    </button>
                </div>
            </div>
        </div>

        <!-- 4. Add/Edit Zone Modal -->
        <div v-if="showZoneModal" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="font-bold text-lg text-slate-900 dark:text-white">
                        {{ isEditingZone ? 'تعديل منطقة التوصيل' : 'إضافة منطقة توصيل جديدة' }}
                    </h3>
                    <button @click="showZoneModal = false" class="text-slate-400 hover:text-slate-600">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-3">
                    <div>
                        <label class="text-xs font-bold text-slate-600 dark:text-slate-300">اسم المنطقة / الحي *</label>
                        <input
                            v-model="zoneForm.name"
                            type="text"
                            placeholder="مثال: المعادي - دجلة"
                            class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                        />
                    </div>

                    <div class="grid grid-cols-2 gap-3">
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">رسوم التوصيل (ج.م)</label>
                            <input
                                v-model="zoneForm.deliveryFee"
                                type="number"
                                step="1"
                                class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                            />
                        </div>
                        <div>
                            <label class="text-xs font-bold text-slate-600 dark:text-slate-300">الوقت المتوقع (دقيقة)</label>
                            <input
                                v-model="zoneForm.estimatedDeliveryMinutes"
                                type="number"
                                step="5"
                                class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                            />
                        </div>
                    </div>

                    <div>
                        <label class="text-xs font-bold text-slate-600 dark:text-slate-300">وصف النطاق أو الشوارع المغطاة</label>
                        <textarea
                            v-model="zoneForm.coverageDescription"
                            rows="2"
                            placeholder="تفاصيل الشوارع أو الحدود الجغرافية للمنطقة..."
                            class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm mt-1"
                        ></textarea>
                    </div>
                </div>

                <div class="flex items-center gap-2 pt-2">
                    <button
                        @click="handleSaveZone"
                        class="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm"
                    >
                        حفظ المنطقة
                    </button>
                    <button
                        @click="showZoneModal = false"
                        class="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-bold"
                    >
                        إلغاء
                    </button>
                </div>
            </div>
        </div>

        <!-- 5. Fail Reason Modal -->
        <div v-if="showFailReasonModal" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                <div class="flex items-center justify-between">
                    <h3 class="font-bold text-lg text-rose-600 flex items-center gap-2">
                        <AlertTriangle class="w-5 h-5" />
                        تسجيل تعذر تسليم الطلب
                    </h3>
                    <button @click="showFailReasonModal = false" class="text-slate-400 hover:text-slate-600">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <div class="space-y-2">
                    <label class="text-xs font-bold text-slate-700 dark:text-slate-300">سبب عدم التوصيل / الإلغاء:</label>
                    <textarea
                        v-model="failReasonText"
                        rows="3"
                        placeholder="مثال: العميل لا يجيب، العنوان غير صحيح، العميل ألغى الطلب..."
                        class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm"
                    ></textarea>
                </div>

                <div class="flex items-center gap-2 pt-2">
                    <button
                        @click="handleConfirmFail"
                        class="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-sm"
                    >
                        تأكيد الإلغاء / التعذر
                    </button>
                    <button
                        @click="showFailReasonModal = false"
                        class="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-bold"
                    >
                        تراجع
                    </button>
                </div>
            </div>
        </div>

        <!-- 6. Driver Route Timeline Modal -->
        <div v-if="showTimelineModal" class="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div class="bg-white dark:bg-slate-800 rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 dark:border-slate-700 space-y-5 max-h-[90vh] flex flex-col">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div class="flex items-center gap-2.5">
                        <Route class="w-6 h-6 text-indigo-600" />
                        <div>
                            <h3 class="font-black text-base text-slate-900 dark:text-white">
                                مسار ومحطات رحلة: {{ selectedDriverForTimeline?.driverName }}
                            </h3>
                            <span class="text-xs text-slate-400 font-mono">هاتف الكابتن: {{ selectedDriverForTimeline?.phone }}</span>
                        </div>
                    </div>
                    <button @click="showTimelineModal = false" class="text-slate-400 hover:text-slate-600">
                        <X class="w-5 h-5" />
                    </button>
                </div>

                <!-- Timeline Scrollable Body -->
                <div class="overflow-y-auto space-y-4 flex-1 pr-1 pl-1" v-if="selectedDriverForTimeline">
                    <!-- Store Departure Step -->
                    <div class="flex items-start gap-3">
                        <div class="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950 border border-indigo-300 dark:border-indigo-700 flex items-center justify-center text-xs shrink-0 mt-0.5">
                            🏪
                        </div>
                        <div class="bg-slate-50 dark:bg-slate-900/50 p-3 rounded-2xl border border-slate-200 dark:border-slate-700/70 flex-1 text-xs space-y-0.5">
                            <strong class="text-slate-800 dark:text-slate-200 block">الانطلاق من المتجر / الفرع</strong>
                            <span class="text-slate-400 block font-mono">
                                {{ selectedDriverForTimeline.tripStartedAtUtc ? formatDateTime(selectedDriverForTimeline.tripStartedAtUtc) : 'تم الانطلاق' }}
                            </span>
                        </div>
                    </div>

                    <!-- Stops Steps -->
                    <div
                        v-for="stop in selectedDriverForTimeline.stopsTimeline"
                        :key="stop.orderId"
                        class="flex items-start gap-3 relative"
                    >
                        <!-- Connector line -->
                        <div class="w-7 flex flex-col items-center shrink-0">
                            <div
                                :class="[
                                    'w-7 h-7 rounded-full flex items-center justify-center font-black text-xs border z-10',
                                    stop.status === 5
                                        ? 'bg-emerald-500 text-white border-emerald-600'
                                        : (stop.isCurrent
                                            ? 'bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-400 animate-pulse'
                                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-300')
                                ]"
                            >
                                {{ stop.stopIndex }}
                            </div>
                        </div>

                        <!-- Stop Detail Card -->
                        <div
                            :class="[
                                'p-4 rounded-2xl border flex-1 text-xs space-y-2',
                                stop.status === 5
                                    ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60'
                                    : (stop.isCurrent
                                        ? 'bg-indigo-50/60 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-700 shadow-sm'
                                        : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800')
                            ]"
                        >
                            <div class="flex items-center justify-between">
                                <span class="font-black text-slate-900 dark:text-white text-sm">طلب #{{ stop.invoiceNumber }}</span>
                                <span
                                    :class="[
                                        'px-2 py-0.5 rounded-full text-[10px] font-bold border',
                                        stop.status === 5
                                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                            : (stop.isCurrent
                                                ? 'bg-indigo-100 text-indigo-800 border-indigo-200 animate-pulse'
                                                : 'bg-slate-100 text-slate-600 border-slate-200')
                                    ]"
                                >
                                    {{ stop.statusName }}
                                </span>
                            </div>

                            <div class="space-y-0.5">
                                <div class="font-bold text-slate-800 dark:text-slate-200">👤 {{ stop.customerName }}</div>
                                <div class="text-slate-500 flex items-start gap-1">
                                    <MapPin class="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                                    <span>{{ stop.deliveryAddress || 'العنوان' }}</span>
                                </div>
                            </div>

                            <!-- Stop Timing Breakdown -->
                            <div class="bg-white/80 dark:bg-slate-800/80 p-2.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px]">
                                <div>
                                    <span class="text-slate-400 block">وقت المحطة:</span>
                                    <strong class="text-indigo-600 dark:text-indigo-400 font-mono">{{ stop.legMinutes !== null ? stop.legMinutes + ' دقيقة' : '—' }}</strong>
                                </div>
                                <div class="text-left">
                                    <span class="text-slate-400 block">المبلغ:</span>
                                    <strong class="text-slate-900 dark:text-white">{{ formatCurrency(stop.finalAmount) }}</strong>
                                </div>
                            </div>

                            <!-- Quick contact -->
                            <div class="flex items-center gap-2 pt-1" v-if="stop.customerPhone">
                                <a :href="'tel:' + stop.customerPhone" class="text-indigo-600 hover:underline font-mono font-bold flex items-center gap-1 text-[11px]">
                                    <Phone class="w-3 h-3" />
                                    {{ stop.customerPhone }}
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="pt-2 border-t border-slate-100 dark:border-slate-700">
                    <button
                        @click="showTimelineModal = false"
                        class="w-full py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold"
                    >
                        إغلاق النافذة
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
