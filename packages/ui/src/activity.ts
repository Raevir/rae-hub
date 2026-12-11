// What the app is waiting for, so the screen can show that something is happening (ActivityBar).
// One count for the whole app: the hub counts every request its Supabase client makes (all the
// modules use that client), the calendar on its own counts its own client's (`trackedFetch`), and
// any other wait (an image, an Atlas lookup) is added with `track`. Live updates (Realtime) don't
// count: that connection stays open.
import { useEffect, useState, useSyncExternalStore } from "react";

let pending = 0;
const listeners = new Set<() => void>();

function change(by: number) {
  pending += by;
  listeners.forEach(listener => listener());
}

/** Counts `promise` as work in progress until it settles. Returns it unchanged. */
export function track<T>(promise: Promise<T>): Promise<T> {
  change(1);
  return promise.finally(() => change(-1));
}

/** `fetch`, counted as work in progress. */
export const trackedFetch: typeof fetch = (input, init) => track(fetch(input, init));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Whether anything is in progress right now (without smoothing; see useShownWhile). */
export function useAnyActivity(): boolean {
  return useSyncExternalStore(subscribe, () => pending > 0);
}

/** Show an indicator only for work that takes at least this long... */
const SHOW_AFTER_MS = 250;
/** ...and once shown, keep it this long, so it doesn't blink. */
const MIN_VISIBLE_MS = 500;

/**
 * `active`, smoothed for showing an indicator: quick work never shows it, and once shown it stays
 * long enough to be seen instead of flashing.
 */
export function useShownWhile(active: boolean): boolean {
  const [shown, setShown] = useState(false);
  const [shownAt, setShownAt] = useState(0);

  useEffect(() => {
    if (active && !shown) {
      const timer = setTimeout(() => { setShown(true); setShownAt(Date.now()); }, SHOW_AFTER_MS);
      return () => clearTimeout(timer);
    }
    if (!active && shown) {
      const timer = setTimeout(() => setShown(false), Math.max(0, shownAt + MIN_VISIBLE_MS - Date.now()));
      return () => clearTimeout(timer);
    }
  }, [active, shown, shownAt]);

  return shown;
}
