// Desktop: a thin strip along the top with a round chevron that pulls a panel of controls down over
// the page (F2 does the same), and folds it up again. The calendar's header and FGO's filters use it
// (from the calendar: CLAUDE.md, "Shared code goes into a package"). Phones hide it: there the same
// controls go in a BottomSheet. `className` places the strip (fixed, below and right of the frame).
// With a `bar` (FGO's page tabs) the strip holds it, always in view, and the panel pulls down below
// it. The strip's height is --pull-down-h on the page while it's there (0 on phones), for what
// sticks under it (a search bar) and the room above the page.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

/** The see-through background of a module's bar at the top on desktop: this strip's, and Pulls' tabs'.
    From sm only: phones have the hub's bar there. */
export const TOP_BAR = "sm:border-b sm:border-gray-800 sm:bg-black/50 sm:backdrop-blur-sm";

interface PullDownPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  /** Where the strip goes, e.g. "top-(--hub-top) left-(--hub-left)". */
  className?: string;
  /** What it holds, for screen readers. */
  label?: string;
  /** What the strip itself holds, in view while the panel is folded up (FGO's page tabs). */
  bar?: ReactNode;
}

export function PullDownPanel({ open, onOpenChange, children, className = "", label = "Controls", bar }: PullDownPanelProps) {
  // The strip's height, for the page (--pull-down-h).
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = strip.current;
    if (!element) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--pull-down-h", `${element.offsetHeight}px`);
    set();
    const observer = new ResizeObserver(set);
    observer.observe(element);
    return () => { observer.disconnect(); root.style.removeProperty("--pull-down-h"); };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        e.stopPropagation();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open && !document.querySelector('[role="combobox"][aria-expanded="true"]')) {
        // Not while one of its dropdowns is open: Escape closes that first.
        onOpenChange(false);
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [open, onOpenChange]);

  return (
    <header className={`fixed right-0 z-100 flex flex-col max-sm:hidden ${TOP_BAR} ${className}`}>
      {/* The strip (its bar, if any), and the chevron hanging below it. */}
      <div ref={strip} className={`relative flex justify-center ${bar ? "" : "h-8"}`}>
        {bar && <div className="min-w-0 flex-1">{bar}</div>}
        <button
          type="button"
          aria-expanded={open}
          aria-label={label}
          onClick={() => onOpenChange(!open)}
          className="group absolute -bottom-4 z-10 rounded-full border border-gray-700 bg-gray-900/90 p-2 backdrop-blur-sm transition-all duration-300 hover:scale-110 hover:border-gray-500"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 text-gray-400 transition-all duration-500 ease-in-out group-hover:text-white ${open ? "rotate-180" : ""}`} aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>

      <div
        className={`overflow-hidden transition-all duration-500 ease-in-out ${open ? "max-h-[85dvh] overflow-y-auto opacity-100" : "max-h-0 opacity-0"}`}
        inert={!open}
      >
        <div className="px-6 py-4">{children}</div>
      </div>
    </header>
  );
}
