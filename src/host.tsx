// The services the hub gives its modules (HostServices in @reavir/module-contract): toasts,
// notifications, navigation and badges. Modules get them as their `host` prop.
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { HostServices, ToastOptions, ToastType } from "@reavir/module-contract";
import { STILL_FLOOR } from "@reavir/ui";
import { navigate } from "./router";
import { desktopNotify, desktopServices, useAutostartShortcuts } from "./desktop";
import { LEAVE_MS, planToast, toastDuration, toastOptions, type Toast } from "./toasts";
import { CloseIcon, ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from "./components/icons";

interface HostContextValue {
  /** The services for one module; badges are kept per module. */
  servicesFor: (moduleId: string) => HostServices;
  /** Badge counts by module id; modules without one aren't listed. */
  badges: Record<string, number>;
  /** The last message shown, a toast or a native notification; the pet reacts to every new one. */
  news: { type: ToastType } | null;
}

const HostContext = createContext<HostContextValue | null>(null);

const TOAST_ICON: Record<ToastType, { Icon: typeof InfoIcon; color: string }> = {
  info: { Icon: InfoIcon, color: "text-sky-400" },
  success: { Icon: SuccessIcon, color: "text-emerald-400" },
  warning: { Icon: WarningIcon, color: "text-amber-400" },
  error: { Icon: ErrorIcon, color: "text-rose-400" },
};

let nextToastId = 0;

/** The toasts on screen, and what opens, closes and pauses them (the rules are in toasts.ts). */
function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [news, setNews] = useState<HostContextValue["news"]>(null);
  // The same list, read by the timers without waiting for a render.
  const listRef = useRef<Toast[]>([]);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const commit = (next: Toast[]) => {
    listRef.current = next;
    setToasts(next);
  };
  const clearTimer = (id: number) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  };

  const dismiss = useCallback((id: number) => {
    const shown = listRef.current.find(t => t.id === id);
    if (!shown || shown.leaving) return;
    clearTimer(id);
    commit(listRef.current.map(t => (t.id === id ? { ...t, leaving: true } : t)));
    timers.current.set(id, setTimeout(() => {
      timers.current.delete(id);
      commit(listRef.current.filter(t => t.id !== id));
    }, LEAVE_MS));
  }, []);

  /** Closes the toast after its time; again from the start when called again (repeat, hover). */
  const schedule = useCallback((toast: Toast) => {
    clearTimer(toast.id);
    const duration = toastDuration(toast);
    if (duration !== null) timers.current.set(toast.id, setTimeout(() => dismiss(toast.id), duration));
  }, [dismiss]);

  const show = useCallback((message: string, options?: ToastType | ToastOptions) => {
    const { repeatOf, closing } = planToast(listRef.current, message);
    if (repeatOf) {
      schedule(repeatOf);
      return;
    }
    closing.forEach(t => dismiss(t.id));
    const { type, action, persistent } = toastOptions(options);
    const toast: Toast = { id: ++nextToastId, message, type, action, persistent, leaving: false };
    commit([...listRef.current, toast]);
    setNews({ type });
    schedule(toast);
  }, [dismiss, schedule]);

  // Kept open while the pointer is on it, to read it or reach its button.
  const pause = useCallback((id: number) => clearTimer(id), []);
  const resume = useCallback((id: number) => {
    const shown = listRef.current.find(t => t.id === id);
    if (shown && !shown.leaving) schedule(shown);
  }, [schedule]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  return { toasts, news, setNews, show, dismiss, pause, resume };
}

export function HostProvider({ children }: { children: ReactNode }) {
  const { toasts, news, setNews, show: toast, dismiss, pause, resume } = useToasts();
  const [badges, setBadges] = useState<Record<string, number>>({});

  // Native in the desktop app; a toast where that isn't possible.
  const notify = useCallback((title: string, body?: string) => {
    desktopNotify(title, body)
      .then(shown => { if (shown) setNews({ type: "info" }); else toast(body ? `${title}: ${body}` : title); })
      .catch(() => toast(body ? `${title}: ${body}` : title));
  }, [toast]);

  // Desktop app: Ctrl+1/2/3 turn autostart on / show it / turn it off, for the whole hub.
  useAutostartShortcuts(toast);

  const servicesFor = useCallback((moduleId: string): HostServices => ({
    toast,
    notify,
    navigate,
    ...(desktopServices && { desktop: desktopServices }),
    setBadge: count => setBadges(current => {
      const next = { ...current };
      if (count === null || count <= 0) delete next[moduleId];
      else next[moduleId] = count;
      return next;
    }),
  }), [toast, notify]);

  const value = useMemo(() => ({ servicesFor, badges, news }), [servicesFor, badges, news]);

  return (
    <HostContext.Provider value={value}>
      {children}
      {/* Toasts: bottom centre, newest lowest, above the home indicator on phones and above the
          module's bottom bar, if it has one. Over every dialog and sheet, and the pet in front of
          those (z-310). */}
      <div className="fixed inset-x-0 bottom-0 z-320 flex flex-col items-center gap-2 px-3 pb-[calc(var(--safe-bottom)+var(--module-bottom-bar)+1rem)] pointer-events-none">
        {toasts.map(t => {
          const { Icon, color } = TOAST_ICON[t.type];
          return (
            <div
              key={t.id}
              {...STILL_FLOOR}
              role={t.type === "error" ? "alert" : "status"}
              onMouseEnter={() => pause(t.id)}
              onMouseLeave={() => resume(t.id)}
              className={`pointer-events-auto flex min-h-11 max-w-md items-center gap-2.5 rounded-2xl border border-white/[0.08] bg-gray-900/90 py-1 pl-3.5 pr-1 text-sm text-gray-100 shadow-xl shadow-black/40 backdrop-blur-xl transition duration-300 ease-out starting:translate-y-2 starting:opacity-0 ${t.leaving ? "translate-y-2 opacity-0" : ""}`}
            >
              <Icon className={`h-[18px] w-[18px] shrink-0 ${color}`} />
              <span className="min-w-0 flex-1 break-words py-1.5">{t.message}</span>
              {t.action && (
                <button
                  type="button"
                  onClick={() => { t.action!.onClick(); dismiss(t.id); }}
                  className="h-9 shrink-0 cursor-pointer rounded-lg px-3 font-semibold text-sky-300 hover:bg-white/10 active:bg-white/10"
                >
                  {t.action.label}
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss"
                onClick={() => dismiss(t.id)}
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-gray-400 hover:bg-white/10 hover:text-white"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </HostContext.Provider>
  );
}

export function useHost(): HostContextValue {
  const context = useContext(HostContext);
  if (!context) throw new Error("useHost must be used within HostProvider");
  return context;
}
