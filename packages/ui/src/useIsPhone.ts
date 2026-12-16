// Which layout: the phone's (a bar at the bottom, sheets from below) or the desktop's. The same
// width as Tailwind's `sm` and the hub's phone layout (top bar instead of the rail). First the
// calendar's and FGO's own copies, then shared (CLAUDE.md, "Shared code goes into a package").
import { useSyncExternalStore } from "react";

const PHONE_QUERY = "(width < 40rem)";

const query = typeof window !== "undefined" ? window.matchMedia(PHONE_QUERY) : null;

const subscribe = (onChange: () => void) => {
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
};

/** Whether the phone layout is in use. For layouts that differ in structure, not just in style. */
export function useIsPhone(): boolean {
  return useSyncExternalStore(subscribe, () => query?.matches ?? false);
}

/** Whether the main input is touch (no hover, imprecise pointer). */
export const isTouch = () =>
  typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
