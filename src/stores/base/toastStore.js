import { defineStore } from "pinia";
import { sanitizeErrorString } from "@/utilities/functions";

export const useToastStore = defineStore("toast", () => {
    let toastService = null;
    const recentMessages = new Map();
    let lastSuccessTime = 0;

    function setToastService(service) {
        toastService = service;
    }

    function clearAll() {
        if (!toastService) return;
        try {
            if (typeof toastService.removeAllGroups === "function") {
                toastService.removeAllGroups();
            } else if (typeof toastService.removeAll === "function") {
                toastService.removeAll();
            }
        } catch {
            // Ignored
        }
    }

    function formatMessage(msg) {
        if (!msg) return "";
        if (typeof msg === "string") return sanitizeErrorString(msg);
        if (Array.isArray(msg)) return msg.filter(Boolean).map(sanitizeErrorString).filter(Boolean).join(" • ");
        if (typeof msg === "object") {
            if (msg.detail) return sanitizeErrorString(String(msg.detail));
            if (msg.message) return sanitizeErrorString(String(msg.message));
            if (msg.error) return sanitizeErrorString(String(msg.error));
            return "";
        }
        return sanitizeErrorString(String(msg));
    }

    function isDuplicate(severity, text) {
        const key = `${severity}:${text.trim().toLowerCase()}`;
        const now = Date.now();
        const lastTime = recentMessages.get(key) || 0;

        // Clean up old entries periodically
        if (recentMessages.size > 40) {
            for (const [k, time] of recentMessages.entries()) {
                if (now - time > 10000) recentMessages.delete(k);
            }
        }

        if (now - lastTime < 2500) {
            return true;
        }

        recentMessages.set(key, now);
        return false;
    }

    function dispatchToast(options) {
        if (!toastService) return;
        // Always dismiss previous toasts immediately so only ONE is ever visible on screen
        clearAll();
        toastService.add(options);
    }

    function addSuccessToast(message, summary = "تمت العملية بنجاح", life = 3000) {
        const text = formatMessage(message);
        if (!text) return;
        if (isDuplicate("success", text)) return;

        dispatchToast({
            severity: "success",
            summary,
            detail: text,
            life,
        });
    }

    function addErrorToast(message, summary = "تنبيه في النظام", life = 5000) {
        const text = formatMessage(message);
        if (!text) return;
        if (isDuplicate("error", text)) return;

        dispatchToast({
            severity: "error",
            summary,
            detail: text,
            life,
        });
    }

    function addWarningToast(message, summary = "تنبيه مهم", life = 4500) {
        const text = formatMessage(message);
        if (!text) return;
        if (isDuplicate("warn", text)) return;

        dispatchToast({
            severity: "warn",
            summary,
            detail: text,
            life,
        });
    }

    function addInfoToast(message, summary = "إشعار", life = 3500) {
        const text = formatMessage(message);
        if (!text) return;
        if (isDuplicate("info", text)) return;

        dispatchToast({
            severity: "info",
            summary,
            detail: text,
            life,
        });
    }

    return {
        setToastService,
        addSuccessToast,
        addErrorToast,
        addWarningToast,
        addInfoToast,
        clearAll,
    };
});


