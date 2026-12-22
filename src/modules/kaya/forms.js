import { EXPENSE_KIND, METHODS, optionsOf, tr } from "@/shared/kit";

export const eventFields = (row) => [
    { key: "name", label: tr("اسم الفعالية", "Event name"), required: true },
    { key: "clientId", label: tr("العميل", "Client"), type: "link", url: "/clients/lookup", currentLabel: row?.clientName, required: true },
    { key: "startAt", label: tr("بداية الفعالية", "Starts"), type: "datetime", required: true },
    { key: "endAt", label: tr("نهاية الفعالية", "Ends"), type: "datetime", required: true },
    { key: "setupAt", label: tr("موعد التجهيز", "Setup"), type: "datetime" },
    { key: "teardownAt", label: tr("موعد الفك", "Teardown"), type: "datetime" },
    { key: "location", label: tr("المكان", "Location") },
    { key: "managerUserId", label: tr("مدير الفعالية", "Event manager"), type: "link", url: "/lookups/managers", currentLabel: row?.managerName },
    { key: "discountAmount", label: tr("خصم على الإجمالي", "Discount on total"), type: "currency", min: 0, default: 0 },
    { key: "vatPercent", label: tr("ضريبة القيمة المضافة %", "VAT %"), type: "number", min: 0, max: 100, default: 0 },
    { key: "paymentDueAt", label: tr("موعد استحقاق السداد", "Payment due"), type: "date" },
    { key: "notes", label: tr("ملاحظات", "Notes"), type: "longtext" },
];

const moneyBase = () => [
    { key: "amount", label: tr("المبلغ", "Amount"), type: "currency", min: 0.01, required: true },
    { key: "date", label: tr("التاريخ", "Date"), type: "date", required: true },
    { key: "method", label: tr("طريقة الدفع", "Method"), type: "select", options: optionsOf(METHODS), required: true, default: "Cash" },
    { key: "reference", label: tr("رقم المرجع / الإيصال", "Reference") },
];
const notes = () => ({ key: "notes", label: tr("ملاحظات", "Notes"), type: "longtext" });

export const clientPaymentFields = (row) => [
    { key: "eventId", label: tr("الفعالية", "Event"), type: "link", url: "/events/lookup?onlyActive=false", currentLabel: row?.eventName, required: true, wide: true },
    ...moneyBase(), notes(),
];
export const supplierPaymentFields = (row) => [
    { key: "supplierId", label: tr("المورد", "Supplier"), type: "link", url: "/suppliers/lookup", currentLabel: row?.supplierName, required: true },
    { key: "eventId", label: tr("الفعالية", "Event"), type: "link", url: "/events/lookup?onlyActive=false", currentLabel: row?.eventName, required: true },
    ...moneyBase(), notes(),
];
export const expenseFields = (row, categories) => [
    { key: "kind", label: tr("نوع المصروف", "Kind"), type: "select", options: optionsOf(EXPENSE_KIND), required: true, default: "Event" },
    { key: "eventId", label: tr("الفعالية", "Event"), type: "link", url: "/events/lookup?onlyActive=false", currentLabel: row?.eventName, required: true, show: (f) => f.kind === "Event" },
    { key: "expenseCategoryId", label: tr("بند المصروف", "Category"), type: "select", options: categories.map((c) => ({ value: c.id, label: c.name })), required: true },
    { key: "description", label: tr("الوصف", "Description") },
    ...moneyBase(),
    { key: "paidBy", label: tr("صُرف بواسطة", "Paid by") },
    { key: "attachmentUrl", label: tr("مرفق", "Attachment"), type: "file", folder: "expenses" },
    notes(),
];
