import type { ToastItem } from "./Toast";

let addToastFn: ((toast: Omit<ToastItem, "id">) => void) | null = null;

/** Show a toast from anywhere — call without needing React context */
export function showToast(message: string, type: ToastItem["type"] = "error") {
  addToastFn?.({ message, type });
}

/** Called by ToastContainer to register the add function */
export function registerToastHandler(fn: (toast: Omit<ToastItem, "id">) => void) {
  addToastFn = fn;
}

export function unregisterToastHandler() {
  addToastFn = null;
}
