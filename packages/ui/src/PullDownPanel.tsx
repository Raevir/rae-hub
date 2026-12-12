// Desktop: a thin strip along the top with a round chevron that pulls a panel of controls down over
// the page (F2 does the same), and folds it up again. The calendar's header and FGO's filters use it
// (from the calendar: CLAUDE.md, "Shared code goes into a package"). Phones hide it: there the same
// controls go in a BottomSheet. `className` places the strip (fixed, below and right of the frame).
import { useEffect, type ReactNode } from "react";

interface PullDownPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  /** Where the strip goes, e.g. "top-(--hub-top) left-(--hub-left)". */
  className?: string;
  /** What it holds, for screen readers. */
  label?: string;
}

export function PullDownPanel({ open, onOpenChange, children, className = "", label = "Controls" }: PullDownPanelProps) {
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
    <header className={`fixed right-0 z-100 flex flex-col border-b border-gray-800 bg-black/50 backdrop-blur-sm max-sm:hidden ${className}`}>
      {/* The chevron, hanging below the strip. */}
      <div className="relative flex h-8 justify-center">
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
