import { useEffect, useState } from "react";

/** What to tell of a change, by name: every place showing the same choice. */
const watching = new Map<string, Set<(value: unknown) => void>>();

/**
 * A choice kept on this device (localStorage, as JSON, under `name`, e.g. `pulls:planner-mode`): the
 * same on every page and after a reload, and in every component using that name at once. A value it
 * can't read is the `initial` one. First Pulls', then shared.
 */
export function useStored<T>(name: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const kept = localStorage.getItem(name);
      return kept === null ? initial : (JSON.parse(kept) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    const told = (next: unknown) => setValue(() => next as T);
    const all = watching.get(name) ?? new Set();
    watching.set(name, all.add(told));
    return () => { all.delete(told); };
  }, [name]);
  const store = (next: T) => {
    watching.get(name)?.forEach(tell => tell(next));
    try { localStorage.setItem(name, JSON.stringify(next)); } catch { /* not remembered */ }
  };
  return [value, store];
}
