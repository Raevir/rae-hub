// A minimal router: the address is the state. "/" is the start screen, "/m/<id>/..." a module.
// Small enough not to need a routing library yet.
import { useSyncExternalStore } from "react";

const NAVIGATE_EVENT = "hub:navigate";

function subscribe(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(NAVIGATE_EVENT, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(NAVIGATE_EVENT, onChange);
  };
}

/** The current path, e.g. "/" or "/m/calendar". */
export function usePath(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

/** Goes to `path` inside the hub, with a history entry so Back works. */
export function navigate(path: string) {
  if (path === window.location.pathname) return;
  window.history.pushState(null, "", path);
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

/** "/m/calendar/task/42" → { id: "calendar", rest: "/task/42" }; null for other paths. */
export function parseModulePath(path: string): { id: string; rest: string } | null {
  const match = /^\/m\/([^/]+)(\/.*)?$/.exec(path);
  return match ? { id: decodeURIComponent(match[1]), rest: match[2] ?? "/" } : null;
}
