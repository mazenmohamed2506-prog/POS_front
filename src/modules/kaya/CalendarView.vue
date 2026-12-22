<script setup>
import { computed, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-vue-next";
import PageShell from "@/shared/PageShell.vue";
import RemoteSelect from "@/shared/RemoteSelect.vue";
import { dayToApi, parseDate, useT } from "@/shared/kit";
import { apiGet } from "@/utilities/fetchApi";
import { useAuthStore } from "@/stores/base/authStore";

const router = useRouter();
const auth = useAuthStore();
const { t, locale } = useT();
const TYPES = {
    event: ["الفعالية", "Event", "bg-blue-600"], setup: ["تجهيز", "Setup", "bg-violet-600"], teardown: ["فك", "Teardown", "bg-slate-600"], pickup: ["استلام من مورد", "Pickup", "bg-teal-700"],
    delivery: ["تسليم للموقع", "Delivery", "bg-amber-700"], return: ["إرجاع لمورد", "Return", "bg-rose-600"], payment: ["استحقاق دفعة", "Payment due", "bg-emerald-700"],
};
const view = ref("month");
const cursor = ref(new Date());
const items = ref([]);
const f = reactive({ clientId: null, supplierId: null, types: Object.keys(TYPES) });

const day = (d, n = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const weekStart = (d) => day(d, -((d.getDay() + 1) % 7)); // weeks start on Saturday
const days = computed(() => {
    if (view.value === "day") return [day(cursor.value)];
    const first = weekStart(view.value === "week" ? cursor.value : new Date(cursor.value.getFullYear(), cursor.value.getMonth(), 1));
    if (view.value === "week") return Array.from({ length: 7 }, (_, i) => day(first, i));
    const last = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + 1, 0);
    const count = Math.ceil((Math.round((last - first) / 864e5) + 1) / 7) * 7;
    return Array.from({ length: count }, (_, i) => day(first, i));
});
const lang = computed(() => (locale.value === "ar" ? "ar-EG" : "en-GB"));
const title = computed(() => view.value === "month" ? cursor.value.toLocaleDateString(lang.value, { month: "long", year: "numeric" })
    : view.value === "day" ? cursor.value.toLocaleDateString(lang.value, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : `${days.value[0].toLocaleDateString(lang.value, { day: "numeric", month: "short" })} - ${days.value[6].toLocaleDateString(lang.value, { day: "numeric", month: "short", year: "numeric" })}`);
function step(n) {
    const c = cursor.value;
    cursor.value = view.value === "month" ? new Date(c.getFullYear(), c.getMonth() + n, 1) : day(c, view.value === "week" ? n * 7 : n);
}

let turn = 0;
watch([days, () => f.clientId, () => f.supplierId], async () => {
    const mine = ++turn;
    const params = { from: dayToApi(day(days.value[0], -1)), to: dayToApi(day(days.value.at(-1), 1)), clientId: f.clientId ?? undefined, supplierId: f.supplierId ?? undefined };
    const { data } = await apiGet("/events/calendar", { params });
    if (mine === turn) items.value = data.map((i) => ({ ...i, start: parseDate(i.start), end: parseDate(i.end) }));
}, { immediate: true });

const byDay = computed(() => new Map(days.value.map((d) => {
    const next = day(d, 1);
    return [+d, items.value.filter((i) => f.types.includes(i.type) && i.start < next && (i.end > d || +i.start >= +d))];
})));
const time = (d) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const open = (i) => auth.hasPage("/events") && router.push(`/events/${i.eventId}`);
const isToday = (d) => +d === +day(new Date());
const hint = (i) => [i.title, i.eventCode, i.clientName, i.supplierName, i.location].filter(Boolean).join(" · ");
</script>

<template>
    <PageShell :title="t('التقويم', 'Calendar')" :icon="CalendarDays">
        <template #actions>
            <SelectButton v-model="view" :allowEmpty="false" :options="[{ v: 'month', l: t('شهر', 'Month') }, { v: 'week', l: t('أسبوع', 'Week') }, { v: 'day', l: t('يوم', 'Day') }]" optionLabel="l" optionValue="v" />
        </template>
        <div class="flex flex-wrap items-center gap-2">
            <SecondaryButton size="small" :aria-label="t('السابق', 'Previous')" @click="step(-1)"><ChevronRight :size="18" class="ltr:rotate-180" /></SecondaryButton>
            <SecondaryButton size="small" @click="cursor = new Date()">{{ t("اليوم", "Today") }}</SecondaryButton>
            <SecondaryButton size="small" :aria-label="t('التالي', 'Next')" @click="step(1)"><ChevronLeft :size="18" class="ltr:rotate-180" /></SecondaryButton>
            <h2 class="font-bold text-lg mx-2">{{ title }}</h2>
            <div class="ms-auto flex flex-wrap gap-2"><div class="w-44"><RemoteSelect v-model="f.clientId" url="/clients/lookup" :placeholder="t('كل العملاء', 'All clients')" /></div><div class="w-44"><RemoteSelect v-model="f.supplierId" url="/suppliers/lookup" :placeholder="t('كل الموردين', 'All suppliers')" /></div></div>
        </div>
        <div class="flex flex-wrap gap-2 text-xs font-bold">
            <button v-for="(x, k) in TYPES" :key="k" type="button" class="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-surface-300 dark:border-surface-700 cursor-pointer" :class="{ 'opacity-40 line-through': !f.types.includes(k) }" :aria-pressed="f.types.includes(k)" @click="f.types = f.types.includes(k) ? f.types.filter((y) => y !== k) : [...f.types, k]"><span class="w-2.5 h-2.5 rounded-full" :class="x[2]" />{{ t(x[0], x[1]) }}</button>
        </div>

        <div v-if="view !== 'day'" class="overflow-x-auto"><div class="grid grid-cols-7 min-w-[760px] border-s border-t border-surface-200 dark:border-surface-700">
            <div v-for="d in days.slice(0, 7)" :key="'h' + +d" class="p-2 text-center text-xs font-bold bg-surface-100 dark:bg-surface-800 border-e border-b border-surface-200 dark:border-surface-700">{{ d.toLocaleDateString(lang, { weekday: "long" }) }}</div>
            <div v-for="d in days" :key="+d" class="p-1 border-e border-b border-surface-200 dark:border-surface-700 bg-surface-0 dark:bg-surface-900" :class="[view === 'week' ? 'min-h-96' : 'min-h-28', view === 'month' && d.getMonth() !== cursor.getMonth() ? 'opacity-50' : '']">
                <button type="button" class="text-xs font-bold w-6 h-6 rounded-full cursor-pointer" :class="isToday(d) ? 'bg-primary text-primary-contrast' : ''" @click="cursor = d; view = 'day'">{{ d.getDate() }}</button>
                <button v-for="(i, n) in byDay.get(+d).slice(0, view === 'month' ? 4 : 50)" :key="n" type="button" class="block w-full text-start text-white text-[11px] leading-snug rounded px-1.5 py-0.5 mt-0.5 cursor-pointer" :class="[TYPES[i.type][2], view === 'month' ? 'truncate' : '']" :title="hint(i)" @click="open(i)"><template v-if="+day(i.start) === +d && i.type !== 'payment'">{{ time(i.start) }}&nbsp;</template>{{ i.title }}<template v-if="i.count > 1"> ({{ i.count }})</template></button>
                <button v-if="view === 'month' && byDay.get(+d).length > 4" type="button" class="text-[11px] text-primary font-bold cursor-pointer" @click="cursor = d; view = 'day'">+{{ byDay.get(+d).length - 4 }} {{ t("أخرى", "more") }}</button>
            </div>
        </div></div>
        <div v-else class="flex flex-col gap-2">
            <button v-for="(i, n) in byDay.get(+days[0])" :key="n" type="button" class="content-card p-3 flex items-center gap-3 text-start cursor-pointer" @click="open(i)">
                <span class="w-1.5 self-stretch rounded" :class="TYPES[i.type][2]" /><span class="font-bold tabular-nums text-sm w-14">{{ i.type === "payment" ? "—" : +day(i.start) === +days[0] ? time(i.start) : t("مستمرة", "Ongoing") }}</span>
                <span><b>{{ i.title }}</b><span class="block text-sm text-surface-500">{{ [t(TYPES[i.type][0], TYPES[i.type][1]), i.eventCode, i.clientName, i.supplierName, i.location].filter(Boolean).join(" · ") }}</span></span>
            </button>
            <p v-if="!byDay.get(+days[0]).length" class="p-8 text-center text-surface-500">{{ t("لا توجد مواعيد في هذا اليوم", "Nothing scheduled") }}</p>
        </div>
    </PageShell>
</template>
