// The phone layout's navigation: a bar at the bottom of the screen, within thumb reach, the same in
// every module. Icons only (each with its name for screen readers), lit while on; flat, like the hub's bar
// at the top. From 640px it isn't there: modules have their tabs and the pull-down panel.
import type { ReactNode } from "react";

export interface BottomNavItem {
  /** Its name: not shown, but read out. */
  label: string;
  icon: ReactNode;
  onClick: () => void;
  /** The page shown, or a view that's switched on. */
  active?: boolean;
  /** It goes to a page (rather than switching something on or opening a sheet). */
  page?: boolean;
  /** How many, e.g. filters set; nothing at 0. */
  badge?: number;
  disabled?: boolean;
}

/**
 * While it's shown, --bottom-nav-h holds its height (without the home indicator under it), for the
 * page to end above it, and so does --module-bottom-bar, for the hub's toasts.
 */
const HEIGHT = "@media (width < 40rem) { :root { --bottom-nav-h: 3.25rem; --module-bottom-bar: 3.25rem; } }";

export function BottomNav({ label, items }: { label: string; items: BottomNavItem[] }) {
  return (
    <>
      <style>{HEIGHT}</style>
      <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-100 border-t border-white/[0.06] bg-[#020618] pb-(--safe-bottom) sm:hidden">
        <div className="flex h-(--bottom-nav-h) items-stretch px-2">
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              disabled={item.disabled}
              aria-label={item.badge ? `${item.label} (${item.badge})` : item.label}
              aria-current={item.page && item.active ? "page" : undefined}
              aria-pressed={item.page || item.active === undefined ? undefined : item.active}
              className={`flex min-w-0 flex-1 touch-manipulation items-center justify-center transition-colors active:text-white ${item.active ? "text-white" : "text-gray-500"}`}
            >
              <span className="relative flex">
                {item.icon}
                {!!item.badge && (
                  <span className="absolute -top-1.5 left-full -ml-2 h-4 min-w-4 rounded-full bg-sky-400 px-1 text-center text-[10px] leading-4 font-bold text-gray-950 tabular-nums">{item.badge}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}

/** The bar's icons: one size, one line. `children`: the drawing, 24 x 24. */
export function NavIcon({ children }: { children: ReactNode }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className="size-6" aria-hidden>{children}</svg>;
}

/** Filters, the same in every module. */
export const FilterNavIcon = () => <NavIcon><path d="M4 7h16M7 12h10M10 17h4" /></NavIcon>;
