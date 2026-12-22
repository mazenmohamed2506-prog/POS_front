import { useI18n } from "vue-i18n";
import { apiGet } from "@/utilities/fetchApi";
import { getApiErrorMessage } from "@/utilities/functions";
import { useToastStore } from "@/stores/base/toastStore";

/** Inline bilingual text: t("عربي", "English"). */
export function useT() {
    const { locale } = useI18n();
    return { locale, t: (ar, en) => (locale.value === "ar" ? ar : en) };
}
const isAr = () => (localStorage.getItem("selectedLocale") || "ar") === "ar";
export const tr = (ar, en) => (isAr() ? ar : en);

// ── Numbers and dates (the API stores UTC and may omit the zone) ──
export const money = (n) => (n === null || n === undefined ? "—" : Number(n).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
export const parseDate = (v) => {
    if (!v) return null;
    if (v instanceof Date) return v;
    const d = new Date(/(Z|[+-]\d\d:\d\d)$/.test(v) || !v.includes("T") ? v : v + "Z");
    return isNaN(d) ? null : d;
};
const two = (n) => String(n).padStart(2, "0");
export const fmtDate = (v) => {
    const d = parseDate(v);
    return d ? `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}` : "—";
};
export const fmtDateTime = (v) => {
    const d = parseDate(v);
    return d ? `${fmtDate(d)} ${two(d.getHours())}:${two(d.getMinutes())}` : "—";
};
/** A calendar day, sent as UTC midnight so the server keeps the same day. */
export const dayToApi = (d) => (d ? new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString() : null);
export const monthRange = () => {
    const n = new Date();
    return [new Date(n.getFullYear(), n.getMonth(), 1), new Date(n.getFullYear(), n.getMonth() + 1, 0)];
};

// ── Labels: value → [ar, en, tag severity] ──
export const EVENT_STATUS = {
    Quotation: ["عرض سعر", "Quotation", "secondary"],
    Confirmed: ["مؤكدة", "Confirmed", "info"],
    InProgress: ["جاري التنفيذ", "In progress", "warn"],
    Finished: ["انتهى التنفيذ", "Finished", "contrast"],
    FinanciallyClosed: ["مغلقة مالياً", "Financially closed", "success"],
    Cancelled: ["ملغاة", "Cancelled", "danger"],
};
export const LINE_STATUS = {
    Reserved: ["محجوز", "Reserved", "secondary"],
    ReceivedFromSupplier: ["تم الاستلام من المورد", "Received", "info"],
    OnSite: ["في موقع الفعالية", "On site", "warn"],
    ReturnedToSupplier: ["تم الإرجاع للمورد", "Returned", "success"],
};
export const REVISION_STATUS = {
    Draft: ["مسودة", "Draft", "secondary"],
    Sent: ["مُرسلة", "Sent", "info"],
    Approved: ["معتمدة", "Approved", "success"],
    Rejected: ["مرفوضة", "Rejected", "danger"],
    NeedsChanges: ["تحتاج تعديل", "Needs changes", "warn"],
};
export const CUSTODY_STATUS = {
    Open: ["مفتوحة", "Open", "warn"],
    PendingApproval: ["بانتظار الاعتماد الأول", "Pending approval", "info"],
    PendingFinalApproval: ["بانتظار الاعتماد النهائي", "Pending final approval", "info"],
    Settled: ["تمت التسوية", "Settled", "success"],
    Cancelled: ["ملغاة", "Cancelled", "danger"],
};
export const SPEND_STATUS = {
    Pending: ["قيد المراجعة", "Pending", "secondary"],
    Approved: ["مقبول", "Approved", "success"],
    Rejected: ["مرفوض", "Rejected", "danger"],
};
export const METHODS = {
    Cash: ["نقدي", "Cash"],
    BankTransfer: ["تحويل بنكي", "Bank transfer"],
    Cheque: ["شيك", "Cheque"],
    Card: ["بطاقة", "Card"],
    Wallet: ["محفظة إلكترونية", "Wallet"],
    Other: ["أخرى", "Other"],
};
export const EXPENSE_KIND = { Event: ["خاص بفعالية", "Event"], General: ["عام للشركة", "General"] };
export const labelOf = (map, key) => (map[key] ? tr(map[key][0], map[key][1]) : key ?? "—");
export const severityOf = (map, key) => map[key]?.[2] ?? "secondary";
export const optionsOf = (map) => Object.keys(map).map((value) => ({ value, label: labelOf(map, value) }));

export const showError = (err, fallback) => useToastStore().addErrorToast(getApiErrorMessage(err, fallback));

// ── Custom fields ──
const fieldCache = new Map();
/** Definitions the current user may see for an entity type (cached until settings change them). */
export function customFields(entityType) {
    if (!entityType) return Promise.resolve([]);
    const key = `${localStorage.getItem("accessToken")?.slice(-16)}:${entityType}`;
    if (!fieldCache.has(key)) {
        const request = apiGet(`/custom-fields/${entityType}`).then((r) => r.data.filter((f) => !f.isHidden && !f.isArchived));
        request.catch(() => fieldCache.delete(key));
        fieldCache.set(key, request);
    }
    return fieldCache.get(key);
}
export const clearCustomFields = () => fieldCache.clear();
export const LINK_URLS = {
    Client: "/clients/lookup",
    Supplier: "/suppliers/lookup",
    Event: "/events/lookup?onlyActive=false",
    Employee: "/lookups/employees",
    CatalogItem: "/catalog-items",
};
export const fieldLabel = (f) => tr(f.labelAr, f.labelEn || f.labelAr);
export function formatField(def, v) {
    if (v === null || v === undefined || v === "") return "—";
    if (def.fieldType === "checkbox") return v ? tr("نعم", "Yes") : tr("لا", "No");
    if (def.fieldType === "date") return fmtDate(v);
    if (def.fieldType === "datetime") return fmtDateTime(v);
    if (def.fieldType === "number" || def.fieldType === "currency") return money(v);
    if (def.fieldType === "link") return `#${v}`;
    return Array.isArray(v) ? v.join("، ") : String(v);
}

// ── Export ──
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Text (or number) of a table cell, shared by the screen, Excel and PDF. */
export function cellValue(col, row, forExcel = false) {
    const v = col.value ? col.value(row) : col.cf ? row.customFields?.[col.cf.key] : row[col.field];
    if (col.cf) return forExcel && typeof v === "number" && col.cf.fieldType !== "link" ? v : formatField(col.cf, v);
    if (col.type === "money" || col.type === "number") return forExcel ? v ?? "" : money(v);
    if (col.type === "date") return fmtDate(v);
    if (col.type === "datetime") return fmtDateTime(v);
    if (col.map) return labelOf(col.map, v);
    return v ?? (forExcel ? "" : "—");
}

export async function exportExcel(name, columns, rows) {
    const XLSX = await import("xlsx");
    const sheet = XLSX.utils.aoa_to_sheet([columns.map((c) => c.header), ...rows.map((r) => columns.map((c) => cellValue(c, r, true)))]);
    sheet["!cols"] = columns.map(() => ({ wch: 20 }));
    const book = XLSX.utils.book_new();
    book.Workbook = { Views: [{ RTL: isAr() }] };
    XLSX.utils.book_append_sheet(book, sheet, "Sheet1");
    XLSX.writeFile(book, `${name.replace(/[\\/:*?"<>|]/g, "-")}.xlsx`);
}

/** Prints an HTML document through a hidden frame; the browser's dialog saves it as PDF. */
export function printHtml(html) {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden";
    frame.onload = async () => {
        const images = [...frame.contentDocument.images].filter((i) => !i.complete);
        await Promise.race([Promise.all(images.map((i) => new Promise((r) => (i.onload = i.onerror = r)))), new Promise((r) => setTimeout(r, 5000))]);
        frame.contentWindow.onafterprint = () => frame.remove();
        frame.contentWindow.focus();
        frame.contentWindow.print();
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
}

export function exportPdf(title, columns, rows, subtitle = "") {
    const cells = (r) => columns.map((c) => `<td>${esc(cellValue(c, r))}</td>`).join("");
    printHtml(`<!DOCTYPE html><html dir="${isAr() ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
        @page{size:A4 ${columns.length > 6 ? "landscape" : "portrait"};margin:12mm} body{font-family:Cairo,Tahoma,Arial,sans-serif;font-size:11px;color:#111}
        h1{font-size:17px;margin:0 0 4px} p{margin:0 0 10px;color:#555} table{width:100%;border-collapse:collapse}
        th,td{border:1px solid #ccc;padding:5px 7px;text-align:start} th{background:#f1f3f5} thead{display:table-header-group} tr{break-inside:avoid}
        </style></head><body><h1>${esc(title)}</h1><p>${esc(subtitle || fmtDateTime(new Date()))}</p>
        <table><thead><tr>${columns.map((c) => `<th>${esc(c.header)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${cells(r)}</tr>`).join("")}</tbody></table></body></html>`);
}
