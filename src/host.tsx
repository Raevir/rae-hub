// The services the hub gives its modules (HostServices in @reavir/module-contract): toasts,
// notifications, navigation and badges. Modules get them as their `host` prop.
import { createContext, ReactNode, useCallback, useContext, useMemo, useState } from "react";
import type { HostServices, ToastType } from "@reavir/module-contract";
import { navigate } from "./router";
import { desktopNotify, useAutostartShortcuts } from "./desktop";
import { ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from "./components/icons";

interface Toast {
  id: number;
  message: string;
  type: ToastType;
}

interface HostContextValue {
  /** The services for one module; badges are kept per module. */
  servicesFor: (moduleId: string) => HostServices;
  /** Badge counts by module id; modules without one aren't listed. */
  badges: Record<string, number>;
}

const HostContext = createContext<HostContextValue | null>(null);

const TOAST_MS = 3500;
const MAX_TOASTS = 3;
const TOAST_ICON: Record<ToastType, { Icon: typeof InfoIcon; color: string }> = {
  info: { Icon: InfoIcon, color: "text-sky-400" },
  success: { Icon: SuccessIcon, color: "text-emerald-400" },
  warning: { Icon: WarningIcon, color: "text-amber-400" },
  error: { Icon: ErrorIcon, color: "text-rose-400" },
};

let nextToastId = 0;

export function HostProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [badges, setBadges] = useState<Record<string, number>>({});

  const toast = useCallback((message: string, type: ToastType = "info") => {
    const id = ++nextToastId;
    setToasts(current => [...current.slice(-(MAX_TOASTS - 1)), { id, message, type }]);
    setTimeout(() => setToasts(current => current.filter(t => t.id !== id)), TOAST_MS);
  }, []);

  // Native in the desktop app; a toast where that isn't possible.
  const notify = useCallback((title: string, body?: string) => {
    desktopNotify(title, body)
      .then(shown => { if (!shown) toast(body ? `${title}: ${body}` : title); })
      .catch(() => toast(body ? `${title}: ${body}` : title));
  }, [toast]);

  // Desktop app: Ctrl+1/2/3 turn autostart on / show it / turn it off, for the whole hub.
  useAutostartShortcuts(toast);

  const servicesFor = useCallback((moduleId: string): HostServices => ({
    toast,
    notify,
    navigate,
    setBadge: count => setBadges(current => {
      const next = { ...current };
      if (count === null || count <= 0) delete next[moduleId];
      else next[moduleId] = count;
      return next;
    }),
  }), [toast, notify]);

  const value = useMemo(() => ({ servicesFor, badges }), [servicesFor, badges]);

  return (
    <HostContext.Provider value={value}>
      {children}
      {/* Toasts: bottom centre, above the home indicator on phones and above the module's bottom
          bar, if it has one. Over the calendar's bars (z-100) and sheets (z-150), under its dialogs. */}
      <div className="fixed inset-x-0 bottom-0 z-160 flex flex-col items-center gap-2 px-3 pb-[calc(var(--safe-bottom)+var(--module-bottom-bar)+1rem)] pointer-events-none">
        {toasts.map(t => {
          const { Icon, color } = TOAST_ICON[t.type];
          return (
            <div
              key={t.id}
              role={t.type === "error" ? "alert" : "status"}
              className="pointer-events-auto flex max-w-md items-start gap-2.5 rounded-2xl border border-white/[0.08] bg-gray-900/90 px-3.5 py-2.5 text-sm text-gray-100 shadow-xl shadow-black/40 backdrop-blur-xl"
            >
              <Icon className={`mt-px h-[18px] w-[18px] shrink-0 ${color}`} />
              <span className="min-w-0 break-words">{t.message}</span>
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
