<script setup>
import { ref, onMounted, watch } from "vue";
import { superAdminApi } from "../services/superAdminApi";
import { useToastStore } from "@/stores/base/toastStore";
import {
    FileText,
    Search,
    Filter,
    Calendar,
    ChevronRight,
    ChevronLeft,
    Shield,
    Store,
    User,
    Clock,
    RefreshCw
} from "lucide-vue-next";

const toastStore = useToastStore();

const loading = ref(false);
const logs = ref([]);
const totalCount = ref(0);
const page = ref(1);
const pageSize = ref(15);
const totalPages = ref(1);

const searchAction = ref("");
const selectedTenantId = ref("");
const tenantsList = ref([]);

const loadTenants = async () => {
    try {
        const res = await superAdminApi.getTenants({ pageSize: 100 });
        tenantsList.value = res.data.items || [];
    } catch (e) {
        console.error(e);
    }
};

const loadLogs = async () => {
    loading.value = true;
    try {
        const res = await superAdminApi.getAuditLogs({
            action: searchAction.value || undefined,
            tenantId: selectedTenantId.value ? parseInt(selectedTenantId.value) : undefined,
            page: page.value,
            pageSize: pageSize.value
        });
        logs.value = res.data.items;
        totalCount.value = res.data.totalCount;
        totalPages.value = res.data.totalPages || 1;
    } catch (e) {
        toastStore.addErrorToast("فشل تحميل سجل الرقابة والعمليات");
    } finally {
        loading.value = false;
    }
};

let timer = null;
watch(searchAction, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
        page.value = 1;
        loadLogs();
    }, 300);
});

watch(selectedTenantId, () => {
    page.value = 1;
    loadLogs();
});

const formatDate = (dateStr) => {
    if (!dateStr) return "-";
    const d = new Date(dateStr);
    return d.toLocaleString("ar-EG", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    });
};

onMounted(() => {
    loadTenants();
    loadLogs();
});
</script>

<template>
    <div class="audit-view">
        <!-- Header -->
        <div class="view-header">
            <div>
                <h1 class="view-title">{{ $t('superadmin.auditLogs') }}</h1>
                <p class="view-desc">
                    {{ $t('superadmin.subtitle') }}
                </p>
            </div>

            <button class="refresh-btn" @click="loadLogs" :disabled="loading" :title="$t('common.refresh')">
                <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
                <span>{{ $t('common.refresh') }}</span>
            </button>
        </div>

        <!-- Filter Bar -->
        <div class="filters-bar">
            <div class="search-box">
                <Search class="search-icon" />
                <input
                    v-model="searchAction"
                    type="text"
                    placeholder="بحث بنوع الإجراء..."
                    class="search-input"
                />
            </div>

            <div class="select-box">
                <select v-model="selectedTenantId" class="filter-select">
                    <option value="">كل المتاجر</option>
                    <option v-for="t in tenantsList" :key="t.id" :value="t.id">
                        {{ t.name }} ({{ t.code }})
                    </option>
                </select>
            </div>
        </div>

        <!-- Table Card -->
        <div class="table-card">
            <div class="table-wrapper">
                <table class="audit-table">
                    <thead>
                        <tr>
                            <th>التاريخ والوقت</th>
                            <th>المسؤول (Super Admin)</th>
                            <th>المتجر المتأثر</th>
                            <th>نوع الإجراء</th>
                            <th>التفاصيل والبيانات</th>
                            <th>عنوان الـ IP</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="log in logs" :key="log.id">
                            <td>
                                <div class="time-cell">
                                    <Clock class="w-3.5 h-3.5 text-sa-muted" />
                                    <span>{{ formatDate(log.timestamp) }}</span>
                                </div>
                            </td>

                            <td>
                                <div class="user-cell">
                                    <Shield class="w-3.5 h-3.5 text-indigo-500" />
                                    <span class="user-name">{{ log.superAdminUsername }}</span>
                                </div>
                            </td>

                            <td>
                                <div v-if="log.tenantName" class="tenant-cell">
                                    <Store class="w-3.5 h-3.5 text-blue-500" />
                                    <span>{{ log.tenantName }}</span>
                                    <span v-if="log.tenantCode" class="tenant-code">{{ log.tenantCode }}</span>
                                </div>
                                <span v-else class="text-sa-muted">منصة عامة</span>
                            </td>

                            <td>
                                <span class="badge-action">{{ log.actionName || log.action }}</span>
                            </td>

                            <td class="details-cell">
                                <span v-if="log.details" class="details-text">{{ log.details }}</span>
                                <span v-else class="text-sa-muted">-</span>
                            </td>

                            <td>
                                <span class="ip-tag">{{ log.ipAddress || '-' }}</span>
                            </td>
                        </tr>

                        <tr v-if="!logs.length && !loading">
                            <td colspan="6" class="empty-state">
                                لا توجد سجلات مطابقة للبحث الحالي.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- Pagination -->
            <div class="pagination-footer">
                <div class="pagination-info">
                    إجمالي العمليات المسجلة: {{ totalCount }}
                </div>

                <div class="pagination-controls" v-if="totalPages > 1">
                    <button
                        class="page-btn"
                        :disabled="page <= 1"
                        @click="page--; loadLogs()"
                    >
                        <ChevronRight class="w-4 h-4" />
                        <span>السابق</span>
                    </button>

                    <span class="page-current">صفحة {{ page }} من {{ totalPages }}</span>

                    <button
                        class="page-btn"
                        :disabled="page >= totalPages"
                        @click="page++; loadLogs()"
                    >
                        <span>التالي</span>
                        <ChevronLeft class="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.audit-view {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

.view-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
}

.view-title {
    font-size: 1.5rem;
    font-weight: 800;
    color: var(--sa-text-primary);
    margin: 0 0 0.35rem;
}

.view-desc {
    font-size: 0.88rem;
    color: var(--sa-text-muted);
    margin: 0;
}

.refresh-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-primary);
    padding: 0.6rem 1.1rem;
    border-radius: 10px;
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s;
}

.refresh-btn:hover {
    background: var(--sa-border);
}

/* Filters Bar */
.filters-bar {
    display: flex;
    align-items: center;
    gap: 1rem;
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 14px;
    padding: 1rem 1.25rem;
    box-shadow: var(--sa-shadow-sm);
}

.search-box {
    position: relative;
    flex: 1;
    max-width: 350px;
}

.search-icon {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    width: 17px;
    height: 17px;
    color: var(--sa-text-muted);
}

.search-input {
    width: 100%;
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.6rem 2.4rem 0.6rem 0.85rem;
    color: var(--sa-text-primary);
    font-size: 0.88rem;
    outline: none;
    box-sizing: border-box;
}

.filter-select {
    background: var(--sa-input-bg);
    border: 1px solid var(--sa-input-border);
    border-radius: 8px;
    padding: 0.6rem 1rem;
    color: var(--sa-text-secondary);
    font-size: 0.85rem;
    outline: none;
    cursor: pointer;
}

/* Table */
.table-card {
    background: var(--sa-surface);
    border: 1px solid var(--sa-border);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: var(--sa-shadow-md);
}

.table-wrapper {
    overflow-x: auto;
}

.audit-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
}

.audit-table th {
    text-align: right;
    padding: 0.85rem 1rem;
    color: var(--sa-text-muted);
    font-weight: 600;
    background: var(--sa-surface-hover);
    border-bottom: 1px solid var(--sa-border);
}

.audit-table td {
    padding: 0.95rem 1rem;
    border-bottom: 1px solid var(--sa-border-subtle);
}

.time-cell, .user-cell, .tenant-cell {
    display: flex;
    align-items: center;
    gap: 0.45rem;
}

.user-name {
    font-weight: 600;
    color: var(--sa-text-primary);
}

.tenant-code {
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
    padding: 0.1rem 0.4rem;
    border-radius: 4px;
    font-size: 0.72rem;
}

.badge-action {
    background: var(--sa-accent-light);
    color: var(--sa-accent-text);
    padding: 0.25rem 0.6rem;
    border-radius: 6px;
    font-size: 0.78rem;
    font-weight: 600;
}

.details-cell {
    max-width: 350px;
}

.details-text {
    display: block;
    color: var(--sa-text-secondary);
    font-size: 0.82rem;
    line-height: 1.4;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.ip-tag {
    font-family: monospace;
    font-size: 0.78rem;
    color: var(--sa-text-muted);
}

/* Pagination */
.pagination-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    border-top: 1px solid var(--sa-border-subtle);
}

.pagination-info {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
}

.pagination-controls {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.page-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    background: var(--sa-surface-hover);
    border: 1px solid var(--sa-border);
    color: var(--sa-text-secondary);
    padding: 0.4rem 0.8rem;
    border-radius: 6px;
    font-size: 0.8rem;
    cursor: pointer;
}

.page-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.page-current {
    font-size: 0.82rem;
    color: var(--sa-text-muted);
}

.empty-state {
    text-align: center;
    padding: 2rem;
    color: var(--sa-text-muted);
    font-size: 0.85rem;
}
</style>
