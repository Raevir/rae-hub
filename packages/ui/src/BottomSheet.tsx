// A panel that slides up from the bottom of the screen, for the phone layout. First the calendar's,
// then shared by the modules (@reavir/ui).
import { type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "./scrollLock";

/** Content that can close the sheet itself, sliding out as it does: given the function that does it. */
type WithClose = ReactNode | ((close: () => void) => ReactNode);

interface BottomSheetProps {
  title: string;
  onClose: () => void;
  children: WithClose;
  /** At the right of the title bar, which stays in place while the content scrolls (e.g. an edit switch). */
  headerAction?: WithClose;
  /** Shown in the title bar instead of the title (which still names the sheet), e.g. both names. */
  heading?: ReactNode;
  /**
   * As tall as the screen allows whatever its content, and above the on-screen keyboard: for a list
   * with a search, whose field would otherwise move (or go under the keyboard) as the list shortens.
   */
  tall?: boolean;
  /** Above dialogs too (a field's options, opened from one). */
  onTop?: boolean;
}

/** The open sheets, the latest last: Escape closes only that one. */
const openSheets: object[] = [];

/** The part of the screen the on-screen keyboard leaves, while it's up; null otherwise. */
function useAboveKeyboard(active: boolean) {
  const [area, setArea] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active || !viewport) return;
    const update = () => {
      // Much shorter than the page: the keyboard (not the browser's bars, nor a pinch zoom).
      const keyboard = viewport.scale < 1.01 && window.innerHeight - viewport.height > 120;
      setArea(keyboard ? { top: viewport.offsetTop, height: viewport.height } : null);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [active]);
  return area;
}

/** How long sliding in or out takes (ms); matches `duration-200` below. */
const SLIDE_MS = 200;
/** A drag down closes the sheet past this much of its height... */
const CLOSE_FRACTION = 0.3;
/** ...or when let go moving down at least this fast (px per ms), as a flick. */
const CLOSE_VELOCITY = 0.5;

/**
 * Closed by dragging its top (the handle and title) down, tapping outside it, or Escape. The page
 * behind doesn't scroll while it's open.
 */
export function BottomSheet({ title, onClose, children, headerAction, heading, tall = false, onTop = false }: BottomSheetProps) {
  const aboveKeyboard = useAboveKeyboard(tall);
  const [shown, setShown] = useState(false);
  const [closing, setClosing] = useState(false);
  /** How far the sheet is dragged down (px), or null when not being dragged. */
  const [dragY, setDragY] = useState<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; lastY: number; lastT: number; velocity: number } | null>(null);

  useScrollLock();

  // Slide in after the first paint, so the transition runs.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  /** Slides out, then closes. */
  const close = () => {
    if (closing) return;
    setClosing(true);
    setDragY(null);
    setShown(false);
    setTimeout(onClose, SLIDE_MS);
  };

  const self = useRef({});
  useEffect(() => {
    const me = self.current;
    openSheets.push(me);
    return () => { openSheets.splice(openSheets.indexOf(me), 1); };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && openSheets[openSheets.length - 1] === self.current) { e.stopPropagation(); close(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  });

  const onPointerDown = (e: ReactPointerEvent) => {
    if (closing || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, velocity: 0 };
    setDragY(0);
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dt = e.timeStamp - d.lastT;
    if (dt > 0) d.velocity = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    setDragY(Math.max(0, e.clientY - d.startY));
  };

  const onPointerUp = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const height = panelRef.current?.offsetHeight ?? 0;
    const dragged = Math.max(0, d.lastY - d.startY);
    if (dragged > height * CLOSE_FRACTION || (dragged > 10 && d.velocity > CLOSE_VELOCITY)) close();
    else setDragY(null); // back up, with the transition
  };

  const dragging = dragY !== null;
  const height = panelRef.current?.offsetHeight || 1;
  const transform = dragging ? `translateY(${dragY}px)` : shown ? "translateY(0)" : "translateY(100%)";
  const backdropOpacity = !shown ? 0 : dragging ? Math.max(0, 1 - dragY / height) : 1;

  return createPortal(
    <div
      className={`fixed inset-0 flex flex-col justify-end ${onTop ? "z-250" : "z-150"}`}
      style={aboveKeyboard ? { top: aboveKeyboard.top, height: aboveKeyboard.height, bottom: "auto" } : undefined}
    >
      <div
        className={`fixed inset-0 touch-none bg-black/60 ${dragging ? "" : "transition-opacity duration-200"}`}
        style={{ opacity: backdropOpacity }}
        onClick={close}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-label={title}
        className={`relative flex flex-col overflow-hidden rounded-t-2xl border-t border-white/10 bg-gray-900 text-gray-100
          ${tall ? "h-[calc(100%-var(--safe-top)-1rem)]" : "max-h-[calc(100dvh-var(--safe-top)-1rem)]"} ${aboveKeyboard ? "" : "pb-(--safe-bottom)"}
          ${dragging ? "" : "transition-transform duration-200 ease-out"}`}
        style={{ transform }}
      >
        <div
          className="cursor-grab touch-none select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="flex justify-center pt-2 pb-1">
            <div className="h-1 w-10 rounded-full bg-white/25" />
          </div>
          <div className="flex items-center px-4 pt-1 pb-3">
            <h2 className={`min-w-0 flex-1 text-lg font-semibold ${heading ? "" : "truncate"}`}>{heading ?? title}</h2>
            {/* Not part of the drag: a tap on it is a tap. */}
            {headerAction && <div onPointerDown={e => e.stopPropagation()} className="ml-3 shrink-0">{typeof headerAction === "function" ? headerAction(close) : headerAction}</div>}
            <button onClick={close} className="sr-only">Close</button>
          </div>
        </div>
        {/* min-h-0: allowed to shrink below its content, so it scrolls inside the sheet's height instead
            of pushing the sheet's bottom off the screen (iOS Safari doesn't shrink it without). */}
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-8">{typeof children === "function" ? children(close) : children}</div>
      </div>
    </div>,
    document.body,
  );
}
