// The rules of the hub's toasts (drawn by HostProvider in host.tsx), apart from React so they can be
// tested: how long each stays, how many at once, and what happens to a repeat.
import type { ToastAction, ToastOptions, ToastType } from "@reavir/module-contract";

export interface Toast {
  id: number;
  message: string;
  type: ToastType;
  action?: ToastAction;
  persistent: boolean;
  /** Fading out; gone after LEAVE_MS. */
  leaving: boolean;
}

/** At most this many at once: a new one closes the oldest. */
export const MAX_TOASTS = 3;
/** The fade out. */
export const LEAVE_MS = 300;

/** How long toasts stay, by type: errors take longer to read; an action needs time to reach. */
const DURATION_MS: Record<ToastType, number> = {
  success: 2500,
  info: 3500,
  warning: 5000,
  error: 6000,
};
const ACTION_DURATION_MS = 5000;

/** `toast(message, "error")` is the same as `toast(message, { type: "error" })`. */
export function toastOptions(options?: ToastType | ToastOptions): Required<Pick<ToastOptions, "type" | "persistent">> & ToastOptions {
  const given = typeof options === "string" ? { type: options } : options ?? {};
  return { ...given, type: given.type ?? "info", persistent: given.persistent ?? false };
}

/** How long a toast stays; null for one that stays until closed. */
export function toastDuration(toast: Pick<Toast, "type" | "action" | "persistent">): number | null {
  if (toast.persistent) return null;
  return Math.max(DURATION_MS[toast.type], toast.action ? ACTION_DURATION_MS : 0);
}

/**
 * What showing `message` does to the toasts on screen: if the same message is showing (e.g. one
 * error from several failed requests), that one stays instead (`repeatOf`); otherwise the oldest
 * close (`closing`) to keep at most MAX_TOASTS.
 */
export function planToast(shown: Toast[], message: string): { repeatOf?: Toast; closing: Toast[] } {
  const active = shown.filter(t => !t.leaving);
  const repeatOf = active.find(t => t.message === message);
  if (repeatOf) return { repeatOf, closing: [] };
  return { closing: active.slice(0, Math.max(0, active.length - MAX_TOASTS + 1)) };
}
