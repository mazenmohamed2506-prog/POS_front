<script setup>
/** Clients and suppliers lists (route meta.kind decides which). */
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Building2, Pencil, Plus, Trash2, Truck } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import DataView from "@/shared/DataView.vue";
import PartnerForm from "./PartnerForm.vue";
import { useT } from "@/shared/kit";
import { apiDelete } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";
import { useConfirmStore } from "@/stores/base/confirmStore";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const confirm = useConfirmStore();
const { t } = useT();
const isClient = route.meta.kind === "client";
const base = isClient ? "/clients" : "/suppliers";

const table = ref();
const filters = ref({ onlyOutstanding: false, categoryId: null });
const showForm = ref(false);
const editId = ref(null);

const columns = computed(() => [
    { field: "name", header: t("الاسم", "Name"), sort: "name" },
    { field: "primaryContact", header: t("مسؤول التواصل", "Contact") },
    { field: "phone", header: t("الهاتف", "Phone") },
    { field: "email", header: t("البريد", "Email"), off: true },
    ...(isClient ? [] : [{ field: "categories", header: t("ما يورّده", "Supplies"), value: (r) => r.categories.map((c) => c.name).join("، ") || "—" }]),
    { field: "eventsCount", header: t("الفعاليات", "Events"), type: "number" },
    ...(isClient || auth.canViewCosts
        ? [
              { field: isClient ? "totalInvoiced" : "totalCost", header: t("الإجمالي", "Total"), type: "money" },
              { field: "totalPaid", header: t("المدفوع", "Paid"), type: "money" },
              { field: "outstanding", header: t("المتبقي", "Outstanding"), type: "money" },
          ]
        : []),
]);

const open = (id) => { editId.value = id; showForm.value = true; };
const remove = (row) => confirm.confirmDelete({ itemName: row.name, onConfirm: async () => { await apiDelete(`${base}/${row.id}`); table.value.reload(); } });
</script>

<template>
    <PageShell :title="isClient ? t('العملاء', 'Clients') : t('الموردون', 'Suppliers')" :icon="isClient ? Building2 : Truck"
        :subtitle="isClient ? t('حسابات العملاء ومديونياتهم', 'Client accounts and balances') : t('الموردون ومستحقاتهم', 'Suppliers and what they are owed')">
        <template #actions>
            <Button v-if="auth.can(base, 'create')" @click="open(null)"><Plus :size="18" />{{ isClient ? t("عميل جديد", "New client") : t("مورد جديد", "New supplier") }}</Button>
        </template>
        <DataView ref="table" :url="base" :columns="columns" :entity="isClient ? 'Client' : 'Supplier'" cfFilter :filters="filters" :name="isClient ? t('العملاء', 'Clients') : t('الموردون', 'Suppliers')" clickable @open="(r) => router.push(`${base}/${r.id}`)">
            <template v-if="isClient || auth.canViewCosts" #filters>
                <label class="flex items-center gap-2 text-sm"><Checkbox v-model="filters.onlyOutstanding" binary />{{ t("عليه رصيد متبقٍ", "With balance") }}</label>
            </template>
            <template #cell-outstanding="{ row }"><span :class="row.outstanding > 0 ? 'text-red-600 dark:text-red-400 font-bold' : ''">{{ Number(row.outstanding ?? 0).toLocaleString("en-US") }}</span></template>
            <template #row="{ row }">
                <Button v-if="auth.can(base, 'edit')" text size="small" :aria-label="t('تعديل', 'Edit')" @click="open(row.id)"><Pencil :size="16" /></Button>
                <Button v-if="auth.can(base, 'delete')" text size="small" :aria-label="t('حذف', 'Delete')" @click="remove(row)"><Trash2 :size="16" class="text-red-500" /></Button>
            </template>
        </DataView>
        <PartnerForm v-model:visible="showForm" :id="editId" :isClient="isClient" @saved="table.reload()" />
    </PageShell>
</template>
