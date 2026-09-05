import { defineStore } from "pinia";
import { sanitizeErrorString } from "@/utilities/functions";

export const useToastStore = defineStore("toast", () => {
    let toastService = null;

    function setToastService(service) {
        toastService = service;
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

    function addSuccessToast(message, summary = "تمت العملية بنجاح", life = 3500) {
        const text = formatMessage(message);
        if (!text) return;
        if (toastService) {
            toastService.add({
                severity: "success",
                summary,
                detail: text,
                life,
            });
        }
    }

    function addErrorToast(message, summary = "فشل في تنفيذ العملية", life = 6000) {
        const text = formatMessage(message);
        if (!text) return;
        if (toastService) {
            toastService.add({
                severity: "error",
                summary,
                detail: text,
                life,
            });
        }
    }

    function addWarningToast(message, summary = "تنبيه مهم", life = 4500) {
        const text = formatMessage(message);
        if (!text) return;
        if (toastService) {
            toastService.add({
                severity: "warn",
                summary,
                detail: text,
                life,
            });
        }
    }

    function addInfoToast(message, summary = "إشعار النظام", life = 3500) {
        const text = formatMessage(message);
        if (!text) return;
        if (toastService) {
            toastService.add({
                severity: "info",
                summary,
                detail: text,
                life,
            });
        }
    }

    return {
        setToastService,
        addSuccessToast,
        addErrorToast,
        addWarningToast,
        addInfoToast,
    };
});


