// A dialog in the middle of the screen, for desktop (phones use BottomSheet). A shaded bar on top
// holds its title, an action (e.g. an edit switch) and the ×, and stays while the content scrolls.
// Closed by the ×, clicking outside it, or Escape. The page behind doesn't scroll while it's open.
// First FGO's, then shared (CLAUDE.md, "Shared code goes into a package").
import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { CloseButton } from "./CloseButton";
import { useScrollLock } from "./scrollLock";

interface DialogProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Wider, for a servant's sheet. */
  wide?: boolean;
  /** Between the usual width and `wide`, for two columns; not zoomed on large screens. */
  medium?: boolean;
  /**
   * Always its full height, whatever its content (as BottomSheet's): for a search or a form whose
   * content changes, so nothing in it moves as the dialog would grow or shrink around its middle.
   */
  tall?: boolean;
  /** Beside the × in the top bar (e.g. an edit switch). */
  headerAction?: ReactNode;
  /** Shown in the top bar instead of the title (which still names the dialog), e.g. both names. */
  heading?: ReactNode;
  /**
   * A bar at the bottom, below the content (which scrolls above it): a form's buttons, in a row.
   * In a `tall` one, at the dialog's bottom whatever the content's height.
   */
  footer?: ReactNode;
}

const HEIGHT = {
  wide: "max-h-[min(92dvh,60rem)] min-[90rem]:max-h-[92dvh]",
  wideTall: "h-[min(92dvh,60rem)] min-[90rem]:h-[92dvh]",
  medium: "max-h-[min(92dvh,60rem)]",
  mediumTall: "h-[min(92dvh,48rem)] 2xl:h-[min(92dvh,56rem)]",
  normal: "max-h-[min(92dvh,60rem)]",
  normalTall: "h-[min(92dvh,48rem)]",
};

const WIDTH = {
  wide: "max-w-6xl min-[120rem]:max-w-[100rem]",
  medium: "max-w-5xl 2xl:max-w-7xl",
  normal: "max-w-3xl",
};

export function Dialog({ title, onClose, children, wide = false, medium = false, tall = false, headerAction, heading, footer }: DialogProps) {
  const width = wide ? "wide" : medium ? "medium" : "normal";
  useScrollLock();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-150 flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex w-full ${WIDTH[width]} ${HEIGHT[`${width}${tall ? "Tall" : ""}`]} flex-col overflow-hidden rounded-2xl border border-white/10 bg-gray-900 text-gray-100 shadow-2xl`}
      >
        <div className="flex shrink-0 items-center gap-3 border-b border-white/10 bg-gray-950/70 py-2.5 pr-3 pl-6">
          <h2 className={`min-w-0 flex-1 font-semibold text-white ${heading ? "" : "truncate"} ${wide ? "text-xl min-[120rem]:text-2xl" : "text-lg"}`}>{heading ?? title}</h2>
          {headerAction}
          <CloseButton onClick={onClose} />
        </div>
        {/* From 1920px wide (a 2560 screen), the wide one's contents a size up: its text is sized for 1440. */}
        <div className={`overflow-y-auto overscroll-contain ${tall ? "flex-1 [scrollbar-gutter:stable]" : ""} ${wide ? "min-[120rem]:[zoom:1.15]" : ""}`}>{children}</div>
        {footer && (
          <div className={`flex shrink-0 flex-wrap items-center gap-2 border-t border-white/10 px-6 py-3 ${wide ? "min-[120rem]:[zoom:1.15]" : ""}`}>{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
