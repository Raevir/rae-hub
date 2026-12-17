// A row of tabs: a module's pages, or the parts of one. The one shown is lit. First FGO's pages
// (on desktop), then shared (CLAUDE.md, "Shared code goes into a package"). More than fit scroll
// sideways in their row, not the page: slid by touch, dragged or wheeled with the mouse (useDragScroll),
// and the one shown is brought into view.
import { useEffect, type ReactNode } from "react";
import { useDragScroll } from "./useDragScroll";

export interface TabItem<T extends string> {
  key: T;
  label: ReactNode;
}

interface TabsProps<T extends string> {
  /** What they choose between, for screen readers. */
  label: string;
  items: TabItem<T>[];
  value: T;
  onChange: (key: T) => void;
  /** Taller tabs, for labels with a big icon (Pulls' games). */
  large?: boolean;
  className?: string;
}

export function Tabs<T extends string>({ label, items, value, onChange, large = false, className = "" }: TabsProps<T>) {
  const ref = useDragScroll<HTMLElement>();

  // The one shown, scrolled into the row's view (only the row: the page stays where it is).
  useEffect(() => {
    const row = ref.current;
    const tab = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !tab) return;
    const r = row.getBoundingClientRect();
    const t = tab.getBoundingClientRect();
    const pad = parseFloat(getComputedStyle(row).paddingLeft) || 0;
    if (t.left < r.left + pad) row.scrollLeft -= r.left + pad - t.left;
    else if (t.right > r.right - pad) row.scrollLeft += t.right - (r.right - pad);
  }, [ref, value]);

  const size = large ? "h-14 px-2 sm:h-12 sm:px-3" : "h-11 px-3 sm:h-9";
  return (
    <nav ref={ref} className={`flex gap-1 overflow-x-auto select-none [scrollbar-width:none] ${className}`} aria-label={label}>
      {items.map(t => (
        <button
          key={t.key}
          type="button"
          aria-current={value === t.key ? "page" : undefined}
          onClick={() => onChange(t.key)}
          // relative: a label's screen-reader-only text stays in its tab (and the row's clip), not past the screen.
          className={`${size} relative shrink-0 rounded-lg text-sm font-medium whitespace-nowrap transition-colors sm:text-base
            ${value === t.key ? "bg-white/[0.1] text-white" : "text-gray-400 hover:bg-white/[0.05] hover:text-gray-200"}`}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}
