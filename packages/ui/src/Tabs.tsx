// A row of tabs: a module's pages, or the parts of one. The one shown is lit. First FGO's pages
// (on desktop), then shared (CLAUDE.md, "Shared code goes into a package"). More than fit scroll
// sideways in their row, not the page.
import type { ReactNode } from "react";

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
  className?: string;
}

export function Tabs<T extends string>({ label, items, value, onChange, className = "" }: TabsProps<T>) {
  return (
    <nav className={`flex gap-1 overflow-x-auto [scrollbar-width:none] ${className}`} aria-label={label}>
      {items.map(t => (
        <button
          key={t.key}
          type="button"
          aria-current={value === t.key ? "page" : undefined}
          onClick={() => onChange(t.key)}
          className={`h-11 shrink-0 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors sm:h-9 sm:text-base
            ${value === t.key ? "bg-white/[0.1] text-white" : "text-gray-400 hover:bg-white/[0.05] hover:text-gray-200"}`}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}
