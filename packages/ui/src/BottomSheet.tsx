// A panel that slides up from the bottom of the screen, for the phone layout. First the calendar's,
// then shared by the modules (@reavir/ui).
import { type PointerEvent as ReactPointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useScrollLock } from "./scrollLock";

interface BottomSheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** At the right of the title bar, which stays in place while the content scrolls (e.g. an edit switch). */
  headerAction?: ReactNode;
  /** Shown in the title bar instead of the title (which still names the sheet), e.g. both names. */
  heading?: ReactNode;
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
export function BottomSheet({ title, onClose, children, headerAction, heading }: BottomSheetProps) {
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(); }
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
    <div className="fixed inset-0 z-150 flex flex-col justify-end">
      <div
        className={`absolute inset-0 touch-none bg-black/60 ${dragging ? "" : "transition-opacity duration-200"}`}
        style={{ opacity: backdropOpacity }}
        onClick={close}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-label={title}
        className={`relative flex max-h-[calc(100dvh-var(--safe-top)-1rem)] flex-col overflow-hidden rounded-t-2xl border-t border-white/10 bg-gray-900 pb-(--safe-bottom) text-gray-100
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
            {headerAction && <div onPointerDown={e => e.stopPropagation()} className="ml-3 shrink-0">{headerAction}</div>}
            <button onClick={close} className="sr-only">Close</button>
          </div>
        </div>
        {/* min-h-0: allowed to shrink below its content, so it scrolls inside the sheet's height instead
            of pushing the sheet's bottom off the screen (iOS Safari doesn't shrink it without). */}
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-8">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
