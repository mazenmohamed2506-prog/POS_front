import { esc, fmtDate, money } from "@/shared/kit";
import { resolveAssetUrl } from "@/utilities/functions";

/** Default builder layout. Items and prices are never part of it: they come from the revision. */
export const defaultLayout = () => ({
    lang: "ar", accent: "#1d4ed8", groupBy: "category", sections: [], itemSection: {}, hiddenItems: [], images: {}, gallery: [],
    columns: { image: false, qty: true, days: true, price: true, total: true },
    pricing: "items", packageTitle: "", showGroupTotals: true, showDiscount: true, showVat: true,
    title: "", intro: "", paymentTerms: "", terms: "", customFields: [],
});
export const mergeLayout = (l) => ({ ...defaultLayout(), ...(l ?? {}), columns: { ...defaultLayout().columns, ...(l?.columns ?? {}) } });
/** What a template keeps: everything except choices tied to one quotation's items. */
export const templateLayout = (l) => ({ ...l, itemSection: {}, hiddenItems: [], images: {}, gallery: [] });

const W = {
    quote: ["عرض سعر", "Quotation"], client: ["العميل", "Client"], event: ["الفعالية", "Event"], place: ["المكان", "Location"], date: ["التاريخ", "Date"],
    valid: ["صالح حتى", "Valid until"], attn: ["عناية", "Attention"], item: ["البند", "Item"], qty: ["الكمية", "Qty"], days: ["الأيام", "Days"], price: ["السعر", "Unit price"], total: ["الإجمالي", "Total"],
    subtotal: ["الإجمالي قبل الخصم", "Subtotal"], discount: ["الخصم", "Discount"], vat: ["ضريبة القيمة المضافة", "VAT"], grand: ["الإجمالي النهائي", "Grand total"], pay: ["شروط الدفع", "Payment terms"],
    terms: ["الشروط والأحكام", "Terms & conditions"], other: ["بنود أخرى", "Other items"], pack: ["باقة متكاملة", "Full package"], net: ["الصافي", "Net"], tax: ["الرقم الضريبي", "Tax no."], incl: ["شامل الضريبة", "VAT included"],
};

export function groupItems(items, layout, other = W.other[0]) {
    const groups = new Map();
    if (layout.groupBy === "section") for (const s of layout.sections) groups.set(s.id, { title: s.title, items: [] });
    for (const item of items) {
        const key = layout.groupBy === "none" ? "" : layout.groupBy === "section" ? layout.itemSection[item.lineItemId] ?? "" : item.mainCategoryName ?? "";
        const target = groups.has(key) ? key : layout.groupBy === "category" ? key : "";
        if (!groups.has(target)) groups.set(target, { title: layout.groupBy === "none" ? "" : target || other, items: [] });
        groups.get(target).items.push(item);
    }
    return [...groups.values()].filter((g) => g.items.length);
}

/** The client-facing document as HTML; used for the preview and for print/PDF. It only knows client prices. */
export function quoteHtml(doc, rawLayout, extraFields = []) {
    const l = mergeLayout(rawLayout), r = doc.revision, c = doc.company, cur = c.currency || "EGP";
    const w = (k) => esc(l.lang === "both" ? `${W[k][0]} / ${W[k][1]}` : W[k][l.lang === "en" ? 1 : 0]);
    const rtl = l.lang !== "en", accent = /^#[0-9a-f]{6}$/i.test(l.accent) ? l.accent : "#1d4ed8";
    const name = (o) => (l.lang === "en" ? o.nameEn || o.name : l.lang === "both" && o.nameEn ? `${o.name} / ${o.nameEn}` : o.name);
    const text = (title, body) => (body?.trim() ? `<section class="text">${title ? `<h3>${title}</h3>` : ""}<p>${esc(body)}</p></section>` : "");
    const img = (u) => `<img src="${esc(resolveAssetUrl(u))}" alt="">`;
    const amount = (n) => `<bdi>${money(n)}</bdi>`;
    const pack = l.pricing === "package", col = { ...l.columns, price: l.columns.price && !pack, total: l.columns.total && !pack };
    const shown = r.items.filter((i) => !l.hiddenItems.includes(i.lineItemId));

    const heads = [["item", true], ["qty", col.qty], ["days", col.days], ["price", col.price], ["total", col.total]].filter((x) => x[1]);
    const span = heads.length + (col.image ? 1 : 0);
    const body = groupItems(shown, l, l.lang === "en" ? W.other[1] : W.other[0]).map((g) => `
        ${g.title ? `<tr class="group"><td colspan="${span}">${esc(g.title)}</td></tr>` : ""}
        ${g.items.map((i) => `<tr>${col.image ? `<td class="pic">${l.images[i.lineItemId] ? img(l.images[i.lineItemId]) : ""}</td>` : ""}<td>${esc(i.description)}</td>
            ${col.qty ? `<td class="n">${amount(i.quantity)}</td>` : ""}${col.days ? `<td class="n">${amount(i.days)}</td>` : ""}${col.price ? `<td class="n">${amount(i.unitPrice)}</td>` : ""}${col.total ? `<td class="n">${amount(i.totalPrice)}</td>` : ""}</tr>`).join("")}
        ${col.total && l.showGroupTotals && g.title ? `<tr class="sum"><td colspan="${span - 1}">${w("total")}</td><td class="n">${amount(g.items.reduce((s, i) => s + i.totalPrice, 0))}</td></tr>` : ""}`).join("");

    // Hiding the discount or VAT line folds its amount into the line above, so the figures always add up.
    const net = r.subtotal - r.discountAmount, lines = [];
    if (l.showDiscount && r.discountAmount) lines.push([w("subtotal"), r.subtotal], [w("discount"), -r.discountAmount]);
    if (l.showVat && r.vatAmount) lines.push([w("net"), net], [`${w("vat")} ${r.vatPercent}%`, r.vatAmount]);
    const totalLabel = `${w("grand")}${!l.showVat && r.vatAmount ? ` (${w("incl")})` : ""}`;
    const fact = (k, v) => (v ? `<div><dt>${w(k)}</dt><dd>${esc(v)}</dd></div>` : "");

    return `<!DOCTYPE html><html lang="${rtl ? "ar" : "en"}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(doc.number)} Rev ${r.revisionNumber}</title><style>
        @page{size:A4;margin:14mm} *{box-sizing:border-box} body{font-family:Cairo,"Segoe UI",Tahoma,Arial,sans-serif;color:#1f2937;font-size:12.5px;line-height:1.6;margin:0;padding:8px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        header{display:flex;justify-content:space-between;gap:20px;border-bottom:3px solid ${accent};padding-bottom:12px} header img{max-height:64px;max-width:180px} header h2{margin:0;font-size:18px} header p{margin:0;color:#6b7280;font-size:11px}
        h1{font-size:22px;margin:0;color:${accent}} dl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px 20px;margin:14px 0} dt{color:#6b7280;font-size:11px} dd{margin:0;font-weight:700}
        table{width:100%;border-collapse:collapse;margin:12px 0} thead{display:table-header-group} th{background:${accent};color:#fff;padding:7px;text-align:start} td{padding:7px;border-bottom:1px solid #e5e7eb} tr{break-inside:avoid}
        .n{text-align:end;white-space:nowrap} .group td{background:#f3f4f6;font-weight:700} .sum td{font-weight:700;color:#4b5563} .pic{width:80px} .pic img{width:70px;height:50px;object-fit:cover}
        .totals{width:320px;margin-inline-start:auto;break-inside:avoid} .totals tr:last-child td{border-top:2px solid ${accent};font-size:15px;font-weight:700;color:${accent}} .pack{border:2px solid ${accent};padding:12px;font-size:16px;font-weight:700;margin:12px 0}
        .text{margin:14px 0;break-inside:avoid} .text h3{margin:0 0 4px;font-size:14px;color:${accent}} .text p{margin:0;white-space:pre-line} .gallery{display:grid;grid-template-columns:repeat(2,1fr);gap:10px} .gallery img{width:100%;max-height:260px;object-fit:cover;break-inside:avoid}
        </style></head><body>
        <header><div>${c.logoUrl ? img(c.logoUrl) : ""}<h2>${esc(name(c))}</h2><p>${esc([c.address, c.phone, c.email, c.website].filter(Boolean).join(" · "))}</p>${c.taxNumber ? `<p>${w("tax")}: ${esc(c.taxNumber)}</p>` : ""}</div>
        <div style="text-align:end"><h1>${l.title?.trim() ? esc(l.title) : w("quote")}</h1><p><bdi>${esc(doc.number)} · Rev ${r.revisionNumber}</bdi></p></div></header>
        <dl>${fact("client", name(doc.client))}${fact("attn", doc.client.contactName)}${fact("tax", doc.client.taxNumber)}${fact("event", doc.event.name)}${fact("place", doc.event.location)}
        ${fact("date", `${fmtDate(doc.event.startAt)} - ${fmtDate(doc.event.endAt)}`)}${fact("valid", r.validUntil && fmtDate(r.validUntil))}${extraFields.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        ${text("", l.intro)}${pack ? `<div class="pack">${l.packageTitle?.trim() ? esc(l.packageTitle) : w("pack")}</div>` : ""}
        ${shown.length ? `<table><thead><tr>${col.image ? "<th></th>" : ""}${heads.map(([k]) => `<th class="${k === "item" ? "" : "n"}">${w(k)}</th>`).join("")}</tr></thead><tbody>${body}</tbody></table>` : ""}
        <table class="totals"><tbody>${lines.map(([k, v]) => `<tr><td>${k}</td><td class="n">${amount(v)}</td></tr>`).join("")}<tr><td>${totalLabel}</td><td class="n">${amount(r.total)} ${esc(cur)}</td></tr></tbody></table>
        ${text(w("pay"), l.paymentTerms)}${text(w("terms"), l.terms)}${l.gallery.length ? `<div class="gallery">${l.gallery.map(img).join("")}</div>` : ""}</body></html>`;
}
