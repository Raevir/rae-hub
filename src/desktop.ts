// What the hub does only in the Tauri desktop app (src-tauri/), for itself and all its modules:
// native notifications, turning autostart on and off, and the commands modules may run on this PC
// (HostServices.desktop). In a browser these do nothing (or say so).
// Plugin code is imported only when needed, so the web app doesn't load it.
import { useEffect } from "react";
import type { DesktopServices, ToastType } from "@reavir/module-contract";
import { isTauri } from "./lib/platform";

/** Permission to show notifications, asked for once per run. */
let permission: Promise<boolean> | null = null;

/**
 * Shows a native notification in the desktop app, asking for permission the first time.
 * Returns false when it couldn't (not the desktop app, or not allowed), so the caller can fall back.
 */
export async function desktopNotify(title: string, body?: string): Promise<boolean> {
  if (!isTauri()) return false;
  const { isPermissionGranted, requestPermission, sendNotification } = await import("@tauri-apps/plugin-notification");
  permission ??= (async () => (await isPermissionGranted()) || (await requestPermission()) === "granted")();
  if (!(await permission)) return false;
  sendNotification({ title, body });
  return true;
}

/** A module's command run by the desktop app (src-tauri/src); none outside it. */
export const desktopServices: DesktopServices | undefined = isTauri()
  ? { invoke: async (command, args) => (await import("@tauri-apps/api/core")).invoke(command, args) }
  : undefined;

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Ctrl+1 / Ctrl+2 / Ctrl+3: turn autostart on / show whether it's on / turn it off, as in the
 * calendar's desktop app. Autostart starts the hub hidden in the tray when Windows starts.
 */
export function useAutostartShortcuts(toast: (message: string, type?: ToastType) => void) {
  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      if (!e.ctrlKey || !["1", "2", "3"].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();

      if (!isTauri()) {
        toast("Autostart is only available in the desktop app");
        return;
      }

      const autostart = await import("@tauri-apps/plugin-autostart");
      try {
        if (e.key === "1") {
          await autostart.enable();
          toast("Autostart on", "success");
        } else if (e.key === "2") {
          toast(`Autostart is ${(await autostart.isEnabled()) ? "on" : "off"}`);
        } else {
          await autostart.disable();
          toast("Autostart off", "success");
        }
      } catch (error) {
        toast(`Couldn't change autostart: ${describe(error)}`, "error");
      }
    };

    // Capture: before anything in a module can take the keys.
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [toast]);
}
