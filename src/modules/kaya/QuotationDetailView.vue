<script setup>
/** Quotation builder: revisions, layout, live preview, print/PDF, templates, comparison. */
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ArrowDown, ArrowUp, FileSignature, ImagePlus, Plus, Printer, Save, Trash2, X } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import TabBar from "@/shared/TabBar.vue";
import DataView from "@/shared/DataView.vue";
import EntityForm from "@/shared/EntityForm.vue";
import FieldInput from "@/shared/FieldInput.vue";
import { defaultLayout, mergeLayout, quoteHtml, templateLayout } from "./quoteDocument";
import { customFields, fieldLabel, fmtDate, formatField, labelOf, LINK_URLS, money, printHtml, REVISION_STATUS, severityOf, showError, useT } from "@/shared/kit";
import { apiDelete, apiGet, apiPost, apiPut } from "@/utilities/fetchApi";
import { resolveAssetUrl } from "@/utilities/functions";
import { useAuthStore } from "@/stores/base/authStore";
import { useConfirmStore } from "@/stores/base/confirmStore";

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const confirm = useConfirmStore();
const { t } = useT();

const quote = ref(null);
const revId = ref(null);
const doc = ref(null);
const layout = ref(defaultLayout());
const validUntil = ref(null);
const values = ref({});
const defs = ref([]);
const templates = ref([]);
const tab = ref("design");
const dirty = ref(false);

const revisions = computed(() => [...(quote.value?.revisions ?? [])].sort((a, b) => b.revisionNumber - a.revisionNumber));
const rev = computed(() => revisions.value.find((r) => r.id === revId.value));
const latest = computed(() => rev.value?.id === revisions.value[0]?.id);
const draft = computed(() => rev.value?.status === "Draft" && auth.can("/quotations", "edit"));
const eventOpen = computed(() => quote.value?.eventStatus === "Quotation");
const canCreate = computed(() => eventOpen.value && auth.can("/quotations", "create"));

async function apply(q, pick) {
    quote.value = q;
    values.value = { ...q.customFields };
    const target = q.revisions.find((r) => r.id === pick) ?? [...q.revisions].sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
    await open(target.id);
}
async function open(id) {
    const { data } = await apiGet(`/quotations/revisions/${id}/document`);
    revId.value = id;
    doc.value = data;
    layout.value = mergeLayout(data.revision.layout);
    validUntil.value = data.revision.validUntil;
    setTimeout(() => (dirty.value = false));
}
async function start() {
    try {
        defs.value = await customFields("Quotation").catch(() => []);
        const { data } = await apiGet(`/quotations/${route.params.id}`);
        await apply(data);
        templates.value = (await apiGet("/quotation-templates")).data;
    } catch {
        router.replace("/quotations");
    }
}
start();
watch([layout, validUntil, values], () => (dirty.value = true), { deep: true });

// Fields limited to people who may see costs never reach the client document.
const printable = computed(() => defs.value.filter((d) => !d.requiresViewCosts && !["file", "link"].includes(d.fieldType)));
const extra = computed(() => printable.value.filter((d) => layout.value.customFields.includes(d.key) && values.value[d.key] != null).map((d) => [fieldLabel(d), formatField(d, values.value[d.key])]));
const html = computed(() => (doc.value ? quoteHtml({ ...doc.value, revision: { ...doc.value.revision, validUntil: validUntil.value } }, layout.value, extra.value) : ""));

const busy = ref(false);
async function act(fn) {
    busy.value = true;
    try { await fn(); } catch (err) { if (!err?.response) showError(err); } finally { busy.value = false; }
}
const body = (refreshItems = false) => ({ validUntil: validUntil.value, layout: layout.value, refreshItems, customFields: defs.value.length ? values.value : undefined });
const save = (refresh = false) => act(async () => apply((await apiPut(`/quotations/revisions/${revId.value}`, body(refresh))).data, revId.value));
const newRevision = () => act(async () => apply((await apiPost(`/events/${quote.value.eventId}/quotation/revisions`, { layout: layout.value })).data));
const restore = async () => {
    const yes = await confirm.open({
        title: t(`استرجاع النسخة ${rev.value.revisionNumber}؟`, `Restore revision ${rev.value.revisionNumber}?`), confirmText: t("استرجاع", "Restore"), isActivate: true,
        message: t("ستعود بنود الفعالية وأسعارها كما كانت في هذه النسخة، وتُحذف أي بنود أُضيفت بعدها، ثم تصدر نسخة جديدة.", "Event items and prices return to this revision, items added later are removed, and a new revision is issued."),
    });
    if (yes) act(async () => apply((await apiPost(`/quotations/revisions/${revId.value}/restore`, {})).data));
};
const removeRevision = () => confirm.confirmDelete({ itemName: `Rev ${rev.value.revisionNumber}`, onConfirm: async () => {
    const { data } = await apiDelete(`/quotations/revisions/${revId.value}`);
    data?.id ? await apply(data) : router.replace(`/events/${quote.value.eventId}`);
} });

const target = ref(null);
const showStatus = ref(false);
const nextStatuses = computed(() => (({ Draft: ["Sent", "Approved"], Sent: ["Approved", "NeedsChanges", "Rejected"] })[rev.value.status] ?? [])
    .filter((s) => auth.can("/quotations", "edit") && (s !== "Approved" || (eventOpen.value && auth.can("/quotations", "approve")))));
async function setStatus(form) {
    if (dirty.value && draft.value) await apiPut(`/quotations/revisions/${revId.value}`, body(), false);
    await apply((await apiPost(`/quotations/revisions/${revId.value}/status`, { status: target.value, notes: form.notes })).data, revId.value);
}

// Discount and VAT belong to the event; the draft is then refreshed from it.
const showPricing = ref(false);
const pricingFields = computed(() => [
    { key: "discountAmount", label: t("الخصم", "Discount"), type: "currency", min: 0, default: 0 }, { key: "vatPercent", label: t("الضريبة %", "VAT %"), type: "number", min: 0, max: 100, default: 0 },
]);
async function savePricing(form) {
    const { data } = await apiGet(`/events/${quote.value.eventId}`);
    await apiPut(`/events/${data.id}`, { ...data, discountAmount: form.discountAmount ?? 0, vatPercent: form.vatPercent ?? 0 }, false);
    await apply((await apiPut(`/quotations/revisions/${revId.value}`, body(true))).data, revId.value);
}

const templateId = ref(null);
const showTemplate = ref(false);
function useTemplate(id) {
    const tpl = templates.value.find((x) => x.id === id);
    if (tpl) layout.value = mergeLayout({ ...layout.value, ...templateLayout(tpl.layout), hiddenItems: layout.value.hiddenItems, images: layout.value.images, gallery: layout.value.gallery, itemSection: layout.value.itemSection });
}
const loadTemplates = async () => (templates.value = (await apiGet("/quotation-templates")).data);
const saveTemplate = async (form) => { await apiPost("/quotation-templates", { name: form.name, layout: templateLayout(layout.value) }); await loadTemplates(); };
const deleteTemplate = () => act(async () => { await apiDelete(`/quotation-templates/${templateId.value}`); templateId.value = null; await loadTemplates(); });

const toggle = (list, id) => (list.includes(id) ? list.splice(list.indexOf(id), 1) : list.push(id));
const moveSection = (i, step) => { const s = layout.value.sections; if (s[i + step]) [s[i], s[i + step]] = [s[i + step], s[i]]; };
const columnsText = computed(() => ({ image: t("الصورة", "Image"), qty: t("الكمية", "Quantity"), days: t("الأيام", "Days"), price: t("سعر الوحدة", "Unit price"), total: t("الإجمالي", "Total") }));
const hiddenTotal = computed(() => rev.value.items.filter((i) => layout.value.hiddenItems.includes(i.lineItemId)).reduce((s, i) => s + i.totalPrice, 0));
const galleryUpload = ref(null);
watch(galleryUpload, (u) => { if (u) { layout.value.gallery.push(u); galleryUpload.value = null; } });

// ── Compare two revisions ──
const otherId = ref(null);
const other = computed(() => revisions.value.find((r) => r.id === otherId.value));
const diff = computed(() => {
    if (!other.value) return [];
    const now = new Map(rev.value.items.map((i) => [i.lineItemId, i])), old = new Map(other.value.items.map((i) => [i.lineItemId, i]));
    return [...new Set([...old.keys(), ...now.keys()])].map((id) => {
        const a = old.get(id), b = now.get(id);
        const change = !a ? "added" : !b ? "removed" : a.quantity !== b.quantity || a.days !== b.days || a.unitPrice !== b.unitPrice || a.description !== b.description ? "changed" : "same";
        return { id, description: (b ?? a).description, before: a?.totalPrice ?? null, after: b?.totalPrice ?? null, delta: (b?.totalPrice ?? 0) - (a?.totalPrice ?? 0), change };
    });
});
const CHANGES = { added: ["مضاف", "Added", "success"], removed: ["محذوف", "Removed", "danger"], changed: ["معدّل", "Changed", "warn"], same: ["بدون تغيير", "Same", "secondary"] };
const diffCols = computed(() => [
    { field: "description", header: t("البند", "Item") }, { field: "before", header: `Rev ${other.value?.revisionNumber}`, type: "money" }, { field: "after", header: `Rev ${rev.value.revisionNumber}`, type: "money" },
    { field: "delta", header: t("الفرق", "Difference"), type: "money" }, { field: "change", header: t("التغيير", "Change"), map: CHANGES },
]);
</script>

<template>
    <PageShell v-if="quote && rev" :title="`${quote.number} - ${quote.eventName}`" :icon="FileSignature" back="/quotations" :subtitle="`${quote.clientName} · ${money(rev.total)}`">
        <template #badge><Tag :value="`Rev ${rev.revisionNumber} · ${labelOf(REVISION_STATUS, rev.status)}`" :severity="severityOf(REVISION_STATUS, rev.status)" /></template>
        <template #actions>
            <router-link v-if="auth.hasPage('/events')" :to="`/events/${quote.eventId}`" class="text-sm text-primary underline">{{ quote.eventCode }}</router-link>
            <SecondaryButton @click="printHtml(html)"><Printer :size="16" />{{ t("طباعة / PDF", "Print / PDF") }}</SecondaryButton>
            <SecondaryButton v-for="s in nextStatuses" :key="s" :disabled="busy" @click="target = s; showStatus = true">{{ s === "Approved" ? t("اعتماد وتأكيد الفعالية", "Approve & confirm event") : labelOf(REVISION_STATUS, s) }}</SecondaryButton>
            <Button v-if="draft" :loading="busy" :disabled="!dirty" @click="save()"><Save :size="16" />{{ t("حفظ", "Save") }}</Button>
        </template>

        <div class="flex flex-wrap items-center gap-2">
            <button v-for="r in revisions" :key="r.id" type="button" class="content-card px-3 py-2 text-sm text-start cursor-pointer" :class="r.id === revId ? 'ring-2 ring-primary' : ''" @click="open(r.id)">
                <span class="font-bold">Rev {{ r.revisionNumber }}</span> · {{ money(r.total) }}<br><span class="text-xs text-surface-500">{{ labelOf(REVISION_STATUS, r.status) }} · {{ fmtDate(r.createdAt) }}</span>
            </button>
            <SecondaryButton v-if="canCreate" :disabled="busy" @click="newRevision"><Plus :size="16" />{{ t("نسخة جديدة من البنود الحالية", "New revision from current items") }}</SecondaryButton>
            <SecondaryButton v-if="canCreate && !latest && auth.can('/events', 'edit')" :disabled="busy" @click="restore">{{ t("استرجاع هذه النسخة", "Restore this revision") }}</SecondaryButton>
            <Button v-if="rev.status === 'Draft' && latest && auth.can('/quotations', 'delete')" text size="small" @click="removeRevision"><Trash2 :size="15" class="text-red-500" /></Button>
        </div>
        <p v-if="rev.statusNotes" class="text-sm text-surface-500">{{ rev.statusNotes }}</p>
        <TabBar v-model="tab" :tabs="[{ key: 'design', label: t('التصميم والمعاينة', 'Design & preview') }, { key: 'compare', label: t('مقارنة النسخ', 'Compare') }]" />

        <section v-if="tab === 'compare'" class="flex flex-col gap-3">
            <div class="w-72"><Select v-model="otherId" :options="revisions.filter((r) => r.id !== revId).map((r) => ({ value: r.id, label: `Rev ${r.revisionNumber} · ${money(r.total)}` }))" optionLabel="label" optionValue="value" :placeholder="t('قارن مع نسخة...', 'Compare with...')" fluid /></div>
            <template v-if="other">
                <DataView :rows="diff" :columns="diffCols" name="compare" noSearch />
                <p class="text-sm font-bold">{{ t("الخصم", "Discount") }}: {{ money(other.discountAmount) }} ← {{ money(rev.discountAmount) }} · {{ t("الإجمالي النهائي", "Total") }}: {{ money(other.total) }} ← {{ money(rev.total) }}</p>
            </template>
        </section>

        <div v-else class="grid xl:grid-cols-[400px_1fr] gap-4 items-start">
            <fieldset :disabled="!draft" class="content-card p-4 flex flex-col gap-4 text-sm min-w-0" :class="{ 'opacity-60': !draft }">
                <p v-if="!draft" class="text-surface-500">{{ t("هذه النسخة مقفلة. أصدر نسخة جديدة للتعديل.", "This revision is locked. Issue a new one to edit.") }}</p>
                <div class="flex items-center gap-2">
                    <Select v-model="templateId" :options="templates" optionLabel="name" optionValue="id" :placeholder="t('تطبيق قالب', 'Apply template')" fluid class="flex-1" :disabled="!draft" @change="(e) => useTemplate(e.value)" />
                    <SecondaryButton size="small" :disabled="!draft" @click="showTemplate = true">{{ t("حفظ كقالب", "Save as") }}</SecondaryButton>
                    <Button v-if="templateId && auth.can('/quotations', 'delete')" text size="small" :aria-label="t('حذف القالب', 'Delete template')" @click="deleteTemplate"><Trash2 :size="15" class="text-red-500" /></Button>
                </div>
                <div class="grid grid-cols-2 gap-3">
                    <label class="flex flex-col gap-1 font-bold">{{ t("اللغة", "Language") }}<Select v-model="layout.lang" :disabled="!draft" :options="[{ v: 'ar', l: 'العربية' }, { v: 'en', l: 'English' }, { v: 'both', l: 'العربية + English' }]" optionLabel="l" optionValue="v" fluid /></label>
                    <label class="flex flex-col gap-1 font-bold">{{ t("صالح حتى", "Valid until") }}<FieldInput v-model="validUntil" type="date" :disabled="!draft" /></label>
                    <label class="flex flex-col gap-1 font-bold">{{ t("عنوان العرض", "Title") }}<InputText v-model="layout.title" fluid /></label>
                    <label class="flex flex-col gap-1 font-bold">{{ t("اللون", "Color") }}<input v-model="layout.accent" type="color" class="h-10 w-full rounded-md"></label>
                </div>
                <div v-if="draft && auth.can('/events', 'edit')" class="flex flex-wrap gap-2">
                    <SecondaryButton size="small" @click="showPricing = true">{{ t("الخصم والضريبة", "Discount & VAT") }}: {{ money(rev.discountAmount) }} / {{ rev.vatPercent }}%</SecondaryButton>
                    <SecondaryButton size="small" :disabled="busy" @click="save(true)">{{ t("تحديث البنود من الفعالية", "Refresh items from event") }}</SecondaryButton>
                </div>

                <div class="flex flex-col gap-2 border-t border-surface-200 dark:border-surface-700 pt-3">
                    <b>{{ t("طريقة عرض السعر", "Pricing") }}</b>
                    <label class="flex gap-2"><input v-model="layout.pricing" type="radio" value="items">{{ t("سعر كل بند", "Price per item") }}</label>
                    <label class="flex gap-2"><input v-model="layout.pricing" type="radio" value="package">{{ t("سعر باقة إجمالي فقط", "One package price") }}</label>
                    <InputText v-if="layout.pricing === 'package'" v-model="layout.packageTitle" :placeholder="t('اسم الباقة', 'Package name')" fluid />
                    <b class="mt-1">{{ t("الأعمدة والإجماليات", "Columns & totals") }}</b>
                    <div class="flex flex-wrap gap-x-4 gap-y-2">
                        <label v-for="(label, k) in columnsText" :key="k" class="flex items-center gap-1.5"><Checkbox v-model="layout.columns[k]" binary :disabled="!draft" />{{ label }}</label>
                        <label class="flex items-center gap-1.5"><Checkbox v-model="layout.showGroupTotals" binary :disabled="!draft" />{{ t("إجمالي القسم", "Section totals") }}</label>
                        <label class="flex items-center gap-1.5"><Checkbox v-model="layout.showDiscount" binary :disabled="!draft" />{{ t("سطر الخصم", "Discount line") }}</label>
                        <label class="flex items-center gap-1.5"><Checkbox v-model="layout.showVat" binary :disabled="!draft" />{{ t("سطر الضريبة", "VAT line") }}</label>
                    </div>
                </div>

                <div class="flex flex-col gap-2 border-t border-surface-200 dark:border-surface-700 pt-3">
                    <b>{{ t("تجميع البنود", "Group items") }}</b>
                    <Select v-model="layout.groupBy" :disabled="!draft" :options="[{ v: 'none', l: t('بدون', 'None') }, { v: 'category', l: t('حسب التصنيف', 'By category') }, { v: 'section', l: t('أقسام مخصصة', 'Custom sections') }]" optionLabel="l" optionValue="v" fluid />
                    <template v-if="layout.groupBy === 'section'">
                        <div v-for="(s, i) in layout.sections" :key="s.id" class="flex items-center gap-1">
                            <InputText v-model="s.title" fluid class="flex-1" />
                            <button type="button" :aria-label="t('أعلى', 'Up')" @click="moveSection(i, -1)"><ArrowUp :size="15" /></button><button type="button" :aria-label="t('أسفل', 'Down')" @click="moveSection(i, 1)"><ArrowDown :size="15" /></button>
                            <button type="button" :aria-label="t('حذف', 'Remove')" @click="layout.sections.splice(i, 1)"><X :size="15" /></button>
                        </div>
                        <SecondaryButton size="small" @click="layout.sections.push({ id: `s${Date.now()}`, title: '' })"><Plus :size="14" />{{ t("قسم", "Section") }}</SecondaryButton>
                    </template>
                    <div v-for="i in rev.items" :key="i.lineItemId" class="flex flex-wrap items-center gap-2 py-1.5 border-b border-surface-100 dark:border-surface-800">
                        <Checkbox :modelValue="!layout.hiddenItems.includes(i.lineItemId)" binary :disabled="!draft" :aria-label="t('إظهار', 'Show')" @update:modelValue="toggle(layout.hiddenItems, i.lineItemId)" />
                        <span class="flex-1 min-w-32">{{ i.description }}</span>
                        <select v-if="layout.groupBy === 'section'" v-model="layout.itemSection[i.lineItemId]" class="border border-surface-300 dark:border-surface-700 rounded px-1 py-0.5 bg-transparent max-w-32"><option :value="undefined">—</option><option v-for="s in layout.sections" :key="s.id" :value="s.id">{{ s.title }}</option></select>
                        <FieldInput v-if="layout.columns.image" v-model="layout.images[i.lineItemId]" type="file" folder="items" :disabled="!draft" />
                    </div>
                    <p v-if="hiddenTotal" class="text-amber-600 dark:text-amber-400">{{ t("بنود مخفية قيمتها", "Hidden items worth") }} {{ money(hiddenTotal) }} {{ t("ما زالت محسوبة في الإجمالي النهائي.", "are still included in the grand total.") }}</p>
                </div>

                <div class="flex flex-col gap-3 border-t border-surface-200 dark:border-surface-700 pt-3">
                    <label v-for="[k, l] in [['intro', t('مقدمة', 'Introduction')], ['paymentTerms', t('شروط الدفع', 'Payment terms')], ['terms', t('الشروط والأحكام', 'Terms & conditions')]]" :key="k" class="flex flex-col gap-1 font-bold">{{ l }}<Textarea v-model="layout[k]" rows="3" autoResize fluid /></label>
                    <b class="flex items-center gap-1.5"><ImagePlus :size="16" />{{ t("صور وتصميمات", "Images & designs") }}</b>
                    <div class="flex flex-wrap gap-2"><div v-for="(u, i) in layout.gallery" :key="u" class="relative"><img :src="resolveAssetUrl(u)" alt="" class="h-16 w-24 object-cover rounded"><button type="button" class="absolute top-0 end-0 bg-black/60 text-white rounded p-0.5" :aria-label="t('إزالة', 'Remove')" @click="layout.gallery.splice(i, 1)"><X :size="13" /></button></div></div>
                    <FieldInput v-if="draft" v-model="galleryUpload" type="file" folder="documents" />
                </div>
                <div v-if="defs.length" class="flex flex-col gap-3 border-t border-surface-200 dark:border-surface-700 pt-3">
                    <div v-for="d in defs" :key="d.id" class="flex flex-col gap-1">
                        <span class="font-bold">{{ fieldLabel(d) }}<span v-if="d.isRequired" class="text-red-500"> *</span></span>
                        <FieldInput v-model="values[d.key]" :type="d.fieldType" :options="d.options" :url="LINK_URLS[d.linkEntityType]" :disabled="!draft" />
                        <label v-if="printable.includes(d)" class="flex items-center gap-1.5 text-xs"><Checkbox :modelValue="layout.customFields.includes(d.key)" binary :disabled="!draft" @update:modelValue="toggle(layout.customFields, d.key)" />{{ t("إظهار في العرض", "Show on quotation") }}</label>
                    </div>
                </div>
            </fieldset>
            <iframe :srcdoc="html" sandbox="" class="w-full h-[85vh] bg-white rounded-lg border border-surface-200 dark:border-surface-700 xl:sticky xl:top-4" :title="t('معاينة عرض السعر', 'Quotation preview')" />
        </div>

        <EntityForm v-model:visible="showStatus" :title="target ? labelOf(REVISION_STATUS, target) : ''" :save="setStatus" :saveLabel="t('تأكيد', 'Confirm')" width="480px"
            :fields="[{ key: 'notes', label: t('ملاحظات', 'Notes'), type: 'longtext', help: target === 'Approved' ? t('ستتحول الفعالية إلى مؤكدة بنفس بنود وأسعار هذه النسخة.', 'The event becomes confirmed with this revision\'s items and prices.') : '' }]" />
        <EntityForm v-model:visible="showPricing" :title="t('الخصم والضريبة', 'Discount & VAT')" :fields="pricingFields" :initial="{ discountAmount: rev.discountAmount, vatPercent: rev.vatPercent }" :save="savePricing" width="480px" />
        <EntityForm v-model:visible="showTemplate" :title="t('حفظ كقالب', 'Save as template')" :fields="[{ key: 'name', label: t('اسم القالب', 'Template name'), required: true, wide: true, help: t('استخدام اسم موجود يستبدل القالب القديم.', 'An existing name replaces that template.') }]" :save="saveTemplate" width="440px" />
    </PageShell>
</template>
