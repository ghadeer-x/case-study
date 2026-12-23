import type { Component } from "svelte";
import ToastClearAll from "./toast_clear_all.svelte";
import { toast as sonnerToast } from "../../vendor/sonner/index.js";

type ToastOptions = {
    /** The text below the title. A URL uses one line. */
    body?: string | { readonly url: string };
    /** The icon of the toast. An error has a default icon. */
    icon?: Component;
};

function presentationOptions(body: ToastOptions["body"]) {
    const action = ToastClearAll;
    if (typeof body === "object") {
        return {
            action,
            classes: { description: "truncate [direction:ltr] [unicode-bidi:isolate] [text-align:match-parent]" },
            description: body.url,
        };
    }
    return { action, description: body };
}

export const toast = {
    /** Closes all open toasts. The toast list is one list for the page, so this also closes the toasts of other areas. */
    dismissAll(): void {
        sonnerToast.dismiss();
    },
    error(title: string, { body, icon }: ToastOptions = {}): void {
        sonnerToast.error(title, { ...presentationOptions(body), icon });
    },
    /** Tells about a change that is not the result of a task, for example a change of mode. */
    info(title: string, { body, icon }: ToastOptions = {}): void {
        sonnerToast.info(title, { ...presentationOptions(body), icon: icon ?? null });
    },
    /** Tells that a task that the user started is complete, for example "Link copied". */
    success(title: string, { body, icon }: ToastOptions = {}): void {
        sonnerToast.success(title, { ...presentationOptions(body), icon: icon ?? null });
    },
};
