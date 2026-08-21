import qzTray from "qz-tray";

function getQz() {
    if (typeof window !== "undefined" && window.qz && window.qz.websocket) {
        return window.qz;
    }
    if (qzTray && qzTray.websocket) {
        return qzTray;
    }
    if (qzTray && qzTray.default && qzTray.default.websocket) {
        return qzTray.default;
    }
    return qzTray || {};
}

class QZService {
    constructor() {
        this.connected = false;
        this.connectionPromise = null;
    }

    /**
     * Connect to QZ Tray WebSocket.
     * Reuses an active connection or connection promise to avoid redundant connection attempts.
     */
    async connect() {
        const qz = getQz();
        if (!qz || !qz.websocket) {
            this.connected = false;
            return false;
        }

        try {
            if (typeof qz.websocket.isActive === 'function' && qz.websocket.isActive()) {
                this.connected = true;
                return true;
            }
        } catch {
            // Ignore error checking active status
        }

        if (this.connectionPromise) {
            return this.connectionPromise;
        }

        this.connectionPromise = (async () => {
            try {
                // Connect with no cert config (will request user approval on first action)
                await qz.websocket.connect();
                this.connected = true;
                return true;
            } catch (err) {
                this.connected = false;
                console.warn("Failed to connect to QZ Tray WebSocket:", err);
                return false;
            } finally {
                this.connectionPromise = null;
            }
        })();

        return this.connectionPromise;
    }

    /**
     * Disconnect from QZ Tray WebSocket.
     */
    async disconnect() {
        const qz = getQz();
        try {
            if (qz?.websocket?.isActive && qz.websocket.isActive()) {
                await qz.websocket.disconnect();
            }
        } catch (err) {
            console.warn("Error disconnecting from QZ Tray:", err);
        } finally {
            this.connected = false;
        }
    }

    /**
     * Checks if QZ Tray is currently connected.
     */
    isConnected() {
        const qz = getQz();
        try {
            return !!(qz?.websocket?.isActive && qz.websocket.isActive());
        } catch {
            return false;
        }
    }

    /**
     * Fetch the list of available printers from QZ Tray.
     */
    async getPrinters() {
        const qz = getQz();
        if (!qz?.printers) return [];
        try {
            const connected = await this.connect();
            if (!connected) return [];
            return await qz.printers.find();
        } catch (err) {
            console.error("Error finding printers:", err);
            return [];
        }
    }

    /**
     * Send a raw kick command to trigger the cash drawer.
     * Supports Pin 2 (\x1B\x70\x00\x19\xFA) and Pin 5 (\x1B\x70\x01\x19\xFA).
     * @param {string} printerName - Target printer name
     * @param {number} pin - 2 or 5 (defaults to 2)
     */
    async kickDrawer(printerName, pin = 2) {
        const qz = getQz();
        try {
            const connected = await this.connect();
            if (!connected) throw new Error("QZ Tray is not connected");

            const config = qz.configs.create(printerName);
            // ESC/POS Drawer Kick command
            // Pin 2: \x1B\x70\x00\x19\xFA (Hex: 1B700019FA)
            // Pin 5: \x1B\x70\x01\x19\xFA (Hex: 1B700119FA)
            const commandHex = pin === 5 ? "1B700119FA" : "1B700019FA";

            const rawData = [
                {
                    type: "raw",
                    format: "command",
                    flavor: "hex",
                    data: commandHex
                }
            ];

            await qz.print(config, rawData);
            return true;
        } catch (err) {
            console.error("Failed to kick drawer via QZ Tray:", err);
            throw err;
        }
    }

    /**
     * Send a raw cut paper command to the printer.
     * Full cut command: \x1D\x56\x41\x00 (Hex: 1D564100)
     */
    async cutPaper(printerName) {
        const qz = getQz();
        try {
            const connected = await this.connect();
            if (!connected) return false;

            const config = qz.configs.create(printerName);
            const rawData = [
                {
                    type: "raw",
                    format: "command",
                    flavor: "hex",
                    data: "1D564100"
                }
            ];
            await qz.print(config, rawData);
            return true;
        } catch (err) {
            console.warn("Failed to cut paper via QZ Tray raw command:", err);
            return false;
        }
    }

    /**
     * Formats receipt data as a beautiful HTML document.
     */
    generateReceiptHTML(order, settings) {
        const storeName = settings.storeName || "نقطة البيع";
        const receiptHeader = (settings.receiptHeader || "").replace(/\n/g, "<br>");
        const receiptFooter = (settings.receiptFooter || "").replace(/\n/g, "<br>");
        const currency = settings.currency || "EGP";

        const itemsHtml = (order.items || []).map(item => `
            <tr style="border-bottom: 1px dashed #ccc;">
                <td style="padding: 6px 0; text-align: right; font-size: 12px; font-weight: bold; max-width: 170px; word-wrap: break-word;">
                    ${item.name}
                    <div style="font-size: 10px; font-weight: normal; color: #555;">
                        ${item.qty} × ${item.price.toFixed(2)} ${currency}
                    </div>
                </td>
                <td style="padding: 6px 0; text-align: left; vertical-align: bottom; font-weight: bold; font-size: 12px;">
                    ${item.total.toFixed(2)} ${currency}
                </td>
            </tr>
        `).join("");

        const methodRaw = String(order.paymentMethod || 'cash').trim().toLowerCase();
        const paymentMethodText = (methodRaw === 'cash' || methodRaw === 'نقدي')
            ? 'نقدي (كاش)' 
            : (methodRaw === 'card' || methodRaw === 'بطاقة')
                ? 'بطاقة بنكية' 
                : (methodRaw === 'banktransfer' || methodRaw === 'bank_transfer' || methodRaw === 'تحويل')
                    ? 'تحويل بنكي'
                    : (methodRaw === 'credit' || methodRaw === 'آجل' || methodRaw === 'اجل')
                        ? 'آجل (على الحساب)'
                        : (order.paymentMethod || 'نقدي (كاش)');

        const discountHtml = order.discount > 0 
            ? `<tr>
                <td style="padding: 4px 0; text-align: right; font-size: 11px;">الخصم:</td>
                <td style="padding: 4px 0; text-align: left; font-size: 11px; color: #ef4444; font-weight: bold;">-${order.discount.toFixed(2)} ${currency}</td>
               </tr>`
            : "";

        const taxHtml = (order.tax && order.tax > 0)
            ? `<tr>
                <td style="padding: 4px 0; text-align: right; font-size: 11px;">الضريبة:</td>
                <td style="padding: 4px 0; text-align: left; font-size: 11px;">${order.tax.toFixed(2)} ${currency}</td>
               </tr>`
            : "";

        const paperSize = settings.paperSize || "80mm";
        let pageRule = "size: 80mm auto; margin: 0;";
        let bodyWidth = "74mm";
        let fontSize = "11px";
        let padding = "3mm 2mm";

        if (paperSize === "58mm") {
            pageRule = "size: 58mm auto; margin: 0;";
            bodyWidth = "50mm";
            fontSize = "9.5px";
            padding = "2mm 1.5mm";
        } else if (paperSize === "A4") {
            pageRule = "size: A4 portrait; margin: 12mm 15mm;";
            bodyWidth = "100%";
            fontSize = "13px";
            padding = "0";
        } else if (paperSize === "A5") {
            pageRule = "size: A5 portrait; margin: 8mm 10mm;";
            bodyWidth = "100%";
            fontSize = "11.5px";
            padding = "0";
        }

        return `
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head>
            <meta charset="UTF-8">
            <title>فاتورة - ${order.orderNumber}</title>
            <style>
                @page {
                    ${pageRule}
                }
                * {
                    box-sizing: border-box;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }
                body {
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif, 'Courier New';
                    font-size: ${fontSize};
                    line-height: 1.35;
                    color: #000000;
                    margin: 0 auto;
                    padding: ${padding};
                    width: ${bodyWidth};
                    max-width: ${bodyWidth};
                    background: #ffffff;
                }
                .text-center { text-align: center; }
                .divider { border-top: 1px dashed #000000; margin: 6px 0; }
                table { width: 100%; border-collapse: collapse; }
                .store-title { margin: 0; font-size: 16px; font-weight: 800; }
                .receipt-meta { font-size: 10.5px; color: #222222; margin-top: 4px; line-height: 1.4; }
                .item-row td { padding: 4px 0; vertical-align: top; }
                .item-name { font-weight: 700; font-size: 11px; word-break: break-word; }
                .item-meta { font-size: 10px; color: #444444; font-weight: normal; margin-top: 1px; }
                .summary-table td { padding: 3px 0; }
                .grand-total-row td {
                    padding: 6px 0;
                    border-top: 1px solid #000000;
                    border-bottom: 1px solid #000000;
                    font-size: 13.5px;
                    font-weight: 800;
                }
            </style>
        </head>
        <body>
            <div class="text-center">
                <h2 class="store-title">${storeName}</h2>
                <div style="font-size: 10.5px; margin-top: 2px; font-weight: 600;">فاتورة بيع إلكترونية مبسطة</div>
                ${receiptHeader ? `<div style="font-size: 10px; margin-top: 3px; line-height: 1.3;">${receiptHeader}</div>` : ""}
            </div>
            
            <div class="divider"></div>
            
            <div class="receipt-meta">
                <div><strong>رقم الفاتورة:</strong> ${order.orderNumber}</div>
                <div><strong>التاريخ:</strong> ${new Date(order.date).toLocaleString('ar-EG')}</div>
                ${order.customerName ? `<div><strong>العميل:</strong> ${order.customerName}</div>` : ""}
            </div>
            
            <div class="divider"></div>
            
            <table>
                <thead>
                    <tr style="border-bottom: 1px solid #000000; font-size: 10.5px;">
                        <th style="text-align: right; padding: 2px 0;">الصنف</th>
                        <th style="text-align: left; padding: 2px 0;">الإجمالي</th>
                    </tr>
                </thead>
                <tbody>
                    ${(order.items || []).map(item => `
                        <tr class="item-row" style="border-bottom: 1px dashed #e5e7eb;">
                            <td style="text-align: right;">
                                <div class="item-name">${item.name}</div>
                                <div class="item-meta">${item.qty} × ${item.price.toFixed(2)} ${currency}</div>
                            </td>
                            <td style="text-align: left; vertical-align: bottom; font-weight: 700; font-size: 11px;">
                                ${item.total.toFixed(2)}
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
            
            <div class="divider"></div>
            
            <table class="summary-table">
                <tbody>
                    <tr>
                        <td style="text-align: right; font-size: 11px;">المجموع الفرعي:</td>
                        <td style="text-align: left; font-size: 11px; font-weight: 600;">${order.subtotal.toFixed(2)} ${currency}</td>
                    </tr>
                    ${discountHtml}
                    ${taxHtml}
                    <tr class="grand-total-row">
                        <td style="text-align: right;">الإجمالي الكلي:</td>
                        <td style="text-align: left;">${order.total.toFixed(2)} ${currency}</td>
                    </tr>
                </tbody>
            </table>
            
            <div class="divider"></div>
            
            <div class="text-center" style="font-size: 10px;">
                <div style="margin: 3px 0;">طريقة الدفع: <strong>${paymentMethodText}</strong></div>
                ${receiptFooter ? `<div style="margin-top: 4px; line-height: 1.3;">${receiptFooter}</div>` : ""}
                <div style="margin-top: 8px; font-weight: 700;">شكراً لزيارتكم ونتطلع لخدمتكم دائماً!</div>
            </div>
        </body>
        </html>
        `;
    }

    /**
     * Prints an HTML receipt cleanly in the browser using an isolated iframe.
     * Prevents modal boxes, toasts, scrollbars, and extra headers/footers from printing.
     */
    printViaBrowser(htmlContent) {
        let iframe = document.getElementById('receipt-print-iframe');
        if (!iframe) {
            iframe = document.createElement('iframe');
            iframe.id = 'receipt-print-iframe';
            iframe.style.position = 'fixed';
            iframe.style.right = '0';
            iframe.style.bottom = '0';
            iframe.style.width = '0';
            iframe.style.height = '0';
            iframe.style.border = '0';
            iframe.style.zIndex = '-1';
            document.body.appendChild(iframe);
        }

        const doc = iframe.contentWindow.document;
        doc.open();
        doc.write(htmlContent);
        doc.close();

        setTimeout(() => {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();
        }, 300);
    }

    /**
     * Prints a receipt html silently to the specified printer and kicks the cash drawer if configured.
     * Wraps operations in strict try/catch blocks so any printer error is caught and propagated cleanly.
     * @param {string} printerName - Target printer name
     * @param {string} htmlContent - HTML receipt content
     * @param {boolean} autoOpenDrawer - True if we should pulse the cash drawer
     */
    async printReceipt(printerName, htmlContent, autoOpenDrawer = true) {
        try {
            const connected = await this.connect();
            if (!connected) {
                throw new Error("QZ Tray is not connected. Make sure the local QZ Tray application is running.");
            }

            // 1. Kick the cash drawer first if autoOpenDrawer is enabled
            if (autoOpenDrawer) {
                await this.kickDrawer(printerName, 2).catch(e => {
                    console.warn("Could not kick cash drawer, proceeding with receipt print", e);
                });
            }

            // 2. Print HTML receipt
            const qz = getQz();
            const config = qz.configs.create(printerName);
            const printData = [{
                type: 'html',
                format: 'plain',
                data: htmlContent
            }];
            await qz.print(config, printData);

            // 3. Append Cut Paper raw command to cut paper at the end
            await this.cutPaper(printerName).catch(e => {
                console.warn("Could not execute paper cut command", e);
            });

            return true;
        } catch (err) {
            console.error("QZ Tray silent print transaction error:", err);
            throw err;
        }
    }
}

export default new QZService();
