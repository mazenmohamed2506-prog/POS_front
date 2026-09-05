<template>
    <div class="p-4 sm:p-6 space-y-6 max-w-7xl mx-auto">
        <!-- Header Banner & Action Bar -->
        <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-5 shadow-sm">
            <div class="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div class="flex items-center gap-3">
                    <div class="p-3 bg-primary-100 dark:bg-primary-950/60 text-primary-600 dark:text-primary-400 rounded-xl">
                        <Bell class="w-7 h-7" />
                    </div>
                    <div>
                        <h1 class="text-xl sm:text-2xl font-bold text-surface-900 dark:text-white">
                            {{ locale === 'ar' ? 'مركز التنبيهات والإشعارات' : 'Notifications & Alerts Center' }}
                        </h1>
                        <p class="text-xs sm:text-sm text-surface-500 dark:text-surface-400 mt-1">
                            {{ locale === 'ar' ? 'متابعة وإدارة جميع إشعارات النظام، تنبيهات المخزون، المبيعات، والورديات' : 'Monitor and manage system alerts, stock warnings, sales, and shifts' }}
                        </p>
                    </div>
                </div>

                <!-- Stats & Actions -->
                <div class="flex flex-wrap items-center gap-2">
                    <!-- Unread Chip -->
                    <div class="px-3 py-1.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-300 rounded-lg text-xs font-bold flex items-center gap-1.5">
                        <AlertCircle class="w-4 h-4" />
                        <span class="font-mono">{{ store.unreadCount }}</span>
                        <span>{{ locale === 'ar' ? 'إشعار غير مقروء' : 'unread' }}</span>
                    </div>

                    <!-- Action Buttons -->
                    <button
                        @click="showHelp = true"
                        class="p-2 bg-surface-100 hover:bg-surface-200 dark:bg-surface-800 dark:hover:bg-surface-700 text-surface-600 dark:text-surface-300 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                        :title="$t('common.info')"
                    >
                        <HelpCircle class="w-4 h-4" />
                    </button>

                    <button
                        @click="store.scanAlerts"
                        class="px-3.5 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                        <RefreshCw :class="['w-4 h-4', store.isLoading ? 'animate-spin' : '']" />
                        <span>{{ locale === 'ar' ? 'فحص التنبيهات الآن' : 'Scan Alerts Now' }}</span>
                    </button>

                    <button
                        v-if="store.unreadCount > 0"
                        @click="store.markAllAsRead"
                        class="px-3.5 py-2 bg-surface-100 hover:bg-surface-200 dark:bg-surface-800 dark:hover:bg-surface-700 text-surface-800 dark:text-surface-200 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                        <CheckCheck class="w-4 h-4 text-green-600 dark:text-green-400" />
                        <span>{{ locale === 'ar' ? 'تحديد الكل كمقروء' : 'Mark All as Read' }}</span>
                    </button>

                    <button
                        v-if="store.notifications.length > 0"
                        @click="confirmClearAll"
                        class="px-3.5 py-2 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-900/60 text-red-600 dark:text-red-300 border border-red-200 dark:border-red-800/40 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                        <Trash2 class="w-4 h-4" />
                        <span>{{ locale === 'ar' ? 'مسح الكل' : 'Clear All' }}</span>
                    </button>
                </div>
            </div>
        </div>

        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'دليل مركز التنبيهات والإشعارات' : 'Notifications Center Guide'"
            :page-subtitle="locale === 'ar' ? 'متابعة تنبيهات المخزون والانتهاء، تحصيلات الديون، الورديات وإجراءات الفحص الفوري' : 'Track stock alerts, near-expiry warnings, debt collections, and instant system scans'"
            :page-icon="Bell"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="helpSections"
            :tips="helpTips"
        />

        <!-- Filters & Search Bar -->
        <div class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <!-- Category Tabs -->
            <div class="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto no-scrollbar">
                <button
                    v-for="cat in categories"
                    :key="cat.key"
                    @click="onSelectCategory(cat.key)"
                    :class="[
                        'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer',
                        selectedCategory === cat.key
                            ? 'bg-primary-600 text-white shadow-sm'
                            : 'bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300 hover:bg-surface-200 dark:hover:bg-surface-700'
                    ]"
                >
                    {{ cat.label }}
                </button>
            </div>

            <!-- Options: Search & Unread Only toggle -->
            <div class="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                <label class="flex items-center gap-2 text-xs font-medium text-surface-700 dark:text-surface-300 cursor-pointer select-none">
                    <input
                        type="checkbox"
                        v-model="unreadOnly"
                        @change="onFilterChange"
                        class="w-4 h-4 rounded border-surface-300 dark:border-surface-600 text-primary-600 focus:ring-primary-500"
                    />
                    <span>{{ locale === 'ar' ? 'غير المقروءة فقط' : 'Unread Only' }}</span>
                </label>

                <!-- Search Input -->
                <div class="relative w-48 sm:w-64">
                    <Search class="w-4 h-4 absolute start-3 top-2.5 text-surface-400" />
                    <input
                        type="text"
                        v-model="searchQuery"
                        :placeholder="locale === 'ar' ? 'البحث في التنبيهات...' : 'Search alerts...'"
                        class="w-full ps-9 pe-3 py-1.5 bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg text-xs text-surface-900 dark:text-white focus:outline-none focus:border-primary-500"
                    />
                </div>
            </div>
        </div>

        <!-- Notifications Grid/List -->
        <div v-if="store.isLoading" class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-12 text-center">
            <RefreshCw class="w-8 h-8 animate-spin mx-auto mb-3 text-primary-500" />
            <p class="text-sm font-medium text-surface-600 dark:text-surface-300">{{ locale === 'ar' ? 'جاري تحميل قائمة التنبيهات...' : 'Loading notifications...' }}</p>
        </div>

        <div v-else-if="filteredNotifications.length === 0" class="bg-surface-0 dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-xl p-12 text-center space-y-3">
            <BellOff class="w-12 h-12 mx-auto text-surface-400 opacity-60" />
            <h3 class="text-base font-bold text-surface-800 dark:text-surface-200">{{ locale === 'ar' ? 'لا يوجد تنبيهات مطابقة' : 'No matching notifications' }}</h3>
            <p class="text-xs text-surface-500 dark:text-surface-400 max-w-sm mx-auto">
                {{ locale === 'ar' ? 'لم يتم العثور على أي إشعارات بناءً على الفلاتر المحددة حالياً.' : 'No alerts found matching the current filter criteria.' }}
            </p>
            <button
                @click="resetFilters"
                class="px-4 py-2 bg-surface-100 hover:bg-surface-200 dark:bg-surface-800 dark:hover:bg-surface-700 text-surface-800 dark:text-surface-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
                {{ locale === 'ar' ? 'إعادة ضبط الفلاتر' : 'Reset Filters' }}
            </button>
        </div>

        <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
                v-for="item in filteredNotifications"
                :key="item.id"
                :class="[
                    'bg-surface-0 dark:bg-surface-900 border rounded-xl p-4 shadow-sm transition-all hover:shadow-md flex flex-col justify-between gap-3 relative overflow-hidden',
                    !item.isRead ? 'border-primary-400 dark:border-primary-600 ring-1 ring-primary-400/30' : 'border-surface-200 dark:border-surface-700'
                ]"
            >
                <!-- Severity Strip -->
                <div :class="['absolute top-0 right-0 left-0 h-1', getSeverityBarColor(item.type)]"></div>

                <div>
                    <!-- Top row: Category tag, status badge, timestamp -->
                    <div class="flex items-center justify-between gap-2 mb-2">
                        <div class="flex items-center gap-2">
                            <span :class="['p-1.5 rounded-lg text-xs', getTypeBadgeStyle(item.type)]">
                                <component :is="getCategoryIcon(item.category)" class="w-4 h-4" />
                            </span>
                            <span class="text-xs font-bold px-2 py-0.5 rounded-md bg-surface-100 dark:bg-surface-800 text-surface-700 dark:text-surface-300">
                                {{ getCategoryLabel(item.category) }}
                            </span>
                        </div>

                        <div class="flex items-center gap-2">
                            <span v-if="!item.isRead" class="px-2 py-0.5 bg-primary-100 text-primary-700 dark:bg-primary-950/70 dark:text-primary-300 text-[10px] font-bold rounded-full">
                                {{ locale === 'ar' ? 'غير مقروء' : 'Unread' }}
                            </span>
                            <span class="text-[11px] text-surface-400 font-medium font-mono">
                                {{ formatDate(item.createdAt) }}
                            </span>
                        </div>
                    </div>

                    <!-- Title & Message -->
                    <h3 class="text-sm font-bold text-surface-900 dark:text-white mb-1">
                        {{ item.title }}
                    </h3>
                    <p class="text-xs text-surface-600 dark:text-surface-300 leading-relaxed">
                        {{ item.message }}
                    </p>
                </div>

                <!-- Card Actions -->
                <div class="pt-3 border-t border-surface-100 dark:border-surface-800/80 flex items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                        <button
                            v-if="item.actionUrl"
                            @click="navigateToAction(item)"
                            class="px-3 py-1.5 bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 hover:bg-primary-100 dark:hover:bg-primary-900/60 rounded-md text-xs font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                        >
                            <span>{{ locale === 'ar' ? 'الانتقال للتفاصيل' : 'View Details' }}</span>
                            <ExternalLink class="w-3.5 h-3.5" />
                        </button>
                    </div>

                    <div class="flex items-center gap-1">
                        <button
                            v-if="!item.isRead"
                            @click="store.markAsRead(item.id)"
                            class="p-1.5 text-surface-500 hover:text-green-600 dark:hover:text-green-400 rounded-md hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors cursor-pointer"
                            :title="locale === 'ar' ? 'تحديد كـ مقروء' : 'Mark as read'"
                        >
                            <Check class="w-4 h-4" />
                        </button>

                        <button
                            @click="store.deleteNotification(item.id)"
                            class="p-1.5 text-surface-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-surface-100 dark:hover:bg-surface-800 transition-colors cursor-pointer"
                            :title="locale === 'ar' ? 'حذف التنبيه' : 'Delete notification'"
                        >
                            <Trash2 class="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useNotificationStore } from "@/modules/settings/stores/notificationStore";
import { useConfirmStore } from "@/stores/base/confirmStore";
import {
    Bell,
    BellOff,
    CheckCheck,
    Check,
    RefreshCw,
    Trash2,
    Search,
    AlertCircle,
    ExternalLink,
    Package,
    ShoppingBag,
    Repeat,
    DollarSign,
    ShieldAlert,
    HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";

const { t, locale } = useI18n();
const store = useNotificationStore();
const confirmStore = useConfirmStore();
const router = useRouter();

const showHelp = ref(false);

const helpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'تصنيفات التنبيهات الذكية' : 'Smart Alert Categories',
            icon: Bell,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'تنبيهات المخزون والانتهاء' : 'Stock & Expiry Alerts',
                    desc: isAr ? 'إشعارات تلقائية فور انخفاض رصيد أي صنف عن حد الطلب أو اقتراب تاريخ الصلاحية.' : 'Instant warnings when items hit reorder thresholds or approach expiration.'
                },
                {
                    title: isAr ? 'تنبيهات المبيعات والورديات والديون' : 'Sales, Shifts & Debt Alerts',
                    desc: isAr ? 'متابعة إغلاق الورديات، الفروقات النقدية، ومواعيد استحقاق ديون العملاء.' : 'Alerts for shift discrepancies, cash variances, and customer debt due dates.'
                }
            ]
        },
        {
            title: isAr ? 'الفحص والتنظيف السريع' : 'Scan & Batch Management',
            icon: RefreshCw,
            color: 'rgba(99, 102, 241, 0.12)',
            iconColor: '#6366f1',
            steps: [
                {
                    title: isAr ? 'فحص التنبيهات الآن' : 'Scan Alerts Now',
                    desc: isAr ? 'يقوم النظام بإجراء فحص شامل للمخازن والبيانات لتوليد أي إشعارات مستجدة.' : 'Triggers an immediate background health scan to surface fresh warnings.'
                },
                {
                    title: isAr ? 'تحديد الكل كمقروء' : 'Mark All as Read',
                    desc: isAr ? 'تصفير عداد غير المقروء بعد مراجعة الإشعارات.' : 'Clear the unread counter badge after reviewing your alert feed.'
                }
            ]
        }
    ];
});

const helpTips = computed(() => {
    return locale.value === 'ar' ? [
        'الضغط على أي إشعار يوجهك فوراً إلى الشاشة المرتبطة به للتعامل معه مباشرة.',
        'يمكنك تفعيل خيار (غير المقروءة فقط) لفرز التنبيهات المعلقة التي تتطلب اتخاذ إجراء.',
        'يتم حفظ التنبيهات المهمة حتى بعد قراءتها لسهولة الرجوع إليها في أي وقت.'
    ] : [
        'Clicking any notification takes you directly to its related transaction or item screen.',
        'Toggle "Unread Only" to focus on pending issues requiring immediate staff action.',
        'Important historical notifications remain archived for future audit review.'
    ];
});

const selectedCategory = ref("all");
const unreadOnly = ref(false);
const searchQuery = ref("");

const categories = computed(() => [
    { key: "all", label: locale.value === "ar" ? "الكل" : "All" },
    { key: "stock", label: locale.value === "ar" ? "المخزون" : "Stock" },
    { key: "sales", label: locale.value === "ar" ? "المبيعات" : "Sales" },
    { key: "shift", label: locale.value === "ar" ? "الورديات" : "Shifts" },
    { key: "receivables", label: locale.value === "ar" ? "الديون والتحصيل" : "Receivables" },
    { key: "system", label: locale.value === "ar" ? "النظام" : "System" }
]);

const filteredNotifications = computed(() => {
    return store.notifications.filter(n => {
        const matchesCategory = selectedCategory.value === "all" || n.category?.toLowerCase() === selectedCategory.value;
        const matchesUnread = !unreadOnly.value || !n.isRead;
        const query = searchQuery.value.trim().toLowerCase();
        const matchesSearch = !query || n.title?.toLowerCase().includes(query) || n.message?.toLowerCase().includes(query);
        return matchesCategory && matchesUnread && matchesSearch;
    });
});

function onSelectCategory(key) {
    selectedCategory.value = key;
    store.fetchNotifications(key, unreadOnly.value);
}

function onFilterChange() {
    store.fetchNotifications(selectedCategory.value, unreadOnly.value);
}

function resetFilters() {
    selectedCategory.value = "all";
    unreadOnly.value = false;
    searchQuery.value = "";
    store.fetchNotifications("all", false);
}

function confirmClearAll() {
    confirmStore.confirmDelete({
        title: locale.value === 'ar' ? "مسح جميع التنبيهات" : "Clear All Notifications",
        message: locale.value === 'ar' ? "هل أنت متأكد من رغبتك في مسح كافة التنبيهات بالكامل؟ لا يمكن التراجع عن هذا الإجراء." : "Are you sure you want to clear all notifications? This action cannot be undone.",
        confirmText: locale.value === 'ar' ? "نعم، مسح الكل" : "Yes, Clear All",
        onConfirm: async () => {
            await store.clearAllNotifications();
        }
    });
}

function navigateToAction(item) {
    if (!item.isRead) {
        store.markAsRead(item.id);
    }
    if (item.actionUrl) {
        router.push(item.actionUrl);
    }
}

function getCategoryLabel(cat) {
    const target = categories.value.find(c => c.key === cat?.toLowerCase());
    return target ? target.label : (locale.value === 'ar' ? "عام" : "General");
}

function getCategoryIcon(category) {
    switch (category?.toLowerCase()) {
        case "stock": return Package;
        case "sales": return ShoppingBag;
        case "shift": return Repeat;
        case "receivables": return DollarSign;
        default: return ShieldAlert;
    }
}

function getTypeBadgeStyle(type) {
    switch (type) {
        case "error": return "bg-red-100 text-red-700 dark:bg-red-950/70 dark:text-red-300";
        case "warning": return "bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300";
        case "success": return "bg-green-100 text-green-700 dark:bg-green-950/70 dark:text-green-300";
        default: return "bg-blue-100 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300";
    }
}

function getSeverityBarColor(type) {
    switch (type) {
        case "error": return "bg-red-500";
        case "warning": return "bg-amber-500";
        case "success": return "bg-green-500";
        default: return "bg-blue-500";
    }
}

function formatDate(dateString) {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

onMounted(() => {
    store.fetchNotifications("all", false);
});
</script>

<style scoped>
.no-scrollbar::-webkit-scrollbar {
    display: none;
}
.no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
}
</style>
