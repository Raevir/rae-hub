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
  /**
   * A bar at the bottom, below the content (which scrolls above it), above the home indicator or
   * the keyboard: a form's buttons, in a row. As Dialog's.
   */
  footer?: WithClose;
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

/** How a slide goes: how long it takes, and its curve. */
interface Slide { ms: number; easing: string }
/** Quick to start, then a long, soft finish, as on iOS: sliding in, and back up after a pull. */
const SOFT = "cubic-bezier(0.32, 0.72, 0, 1)";
const SLIDE_IN: Slide = { ms: 350, easing: SOFT };
/** Closed by a button or a slow pull: nothing to wait for any more, so shorter. */
const SLIDE_OUT: Slide = { ms: 280, easing: SOFT };
/** Closed by a flick: goes on at the finger's speed (the curve starts as steep as a straight line). */
const flickOut = (distance: number, speed: number): Slide => ({
  ms: Math.round(Math.min(320, Math.max(120, distance / speed))),
  easing: "cubic-bezier(0.33, 0.33, 0.67, 1)",
});

/** A drag down closes the sheet past this much of its height, or this far (px) on a tall one... */
const CLOSE_FRACTION = 0.3;
const CLOSE_DISTANCE = 140;
/** Let go moving up at least this fast (px per ms), it stays, however far down it is. */
const STAY_VELOCITY = 0.1;
/** ...or when let go moving down at least this fast (px per ms), as a flick. */
const CLOSE_VELOCITY = 0.5;
/** A flick's speed is the one over its last this long (ms); held still that long before letting go, it's none. */
const FLICK_MS = 100;
/** The content has to have been at its top, not scrolling, this long (ms) before a pull drags the sheet. */
const SCROLL_REST_MS = 100;
/** A finger has to move this far (px) to tell a pull from a tap, a scroll or a sideways swipe. */
const PULL_SLOP = 3;

/** Whether a touch here is the content's own: a field being edited (its cursor, its selection), a
 * slider, or something inside the sheet that is itself scrolled down. */
function keepsTouch(target: EventTarget | null, scroller: HTMLElement): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest("input[type=range]")) return true;
  const field = target.closest("input, textarea, [contenteditable=true]");
  if (field && field === document.activeElement) return true;
  for (let el: Element | null = target; el && el !== scroller; el = el.parentElement) if (el.scrollTop > 0) return true;
  return false;
}

/**
 * Closed by dragging it down, tapping outside it, or Escape. Its top (the handle and title) always
 * drags it; its content does too when a touch starts with it scrolled to the top, and otherwise
 * scrolls. The page behind doesn't scroll while it's open.
 */
export function BottomSheet({ title, onClose, children, headerAction, heading, tall = false, onTop = false, footer }: BottomSheetProps) {
  const aboveKeyboard = useAboveKeyboard(tall);
  const [shown, setShown] = useState(false);
  const [closing, setClosing] = useState(false);
  /** How far the sheet is dragged down (px), or null when not being dragged. */
  const [dragY, setDragY] = useState<number | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(SLIDE_IN);
  /** `grabY`: where the finger took hold; `startY`: where it would have with the sheet all the way up. */
  const drag = useRef<{ grabY: number; startY: number; lastY: number; recent: { y: number; time: number }[] } | null>(null);

  useScrollLock();

  // Slide in after the first paint, so the transition runs.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  /** Slides out, then closes. */
  const slideOut = (how: Slide) => {
    if (closing) return;
    setSlide(how);
    setClosing(true);
    setDragY(null);
    setShown(false);
    setTimeout(onClose, how.ms);
  };
  const close = () => slideOut(SLIDE_OUT);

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

  const startDrag = (y: number, time: number) => {
    // Taken hold of while still sliding: from where it is.
    const at = panelRef.current ? Math.max(0, new DOMMatrixReadOnly(getComputedStyle(panelRef.current).transform).m42) : 0;
    drag.current = { grabY: y, startY: y - at, lastY: y, recent: [{ y, time }] };
    setSlide(SLIDE_IN);
    setDragY(at);
  };

  const moveDrag = (y: number, time: number) => {
    const d = drag.current;
    if (!d) return;
    d.lastY = y;
    d.recent = [...d.recent.filter(r => time - r.time <= FLICK_MS), { y, time }];
    setDragY(Math.max(0, y - d.startY));
  };

  const endDrag = (time: number) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const height = panelRef.current?.offsetHeight ?? 0;
    const dragged = Math.max(0, d.lastY - d.grabY);
    const first = d.recent[0];
    const last = d.recent[d.recent.length - 1];
    const speed = (last.y - first.y) / Math.max(1, last.time - first.time);
    const moving = time - last.time < FLICK_MS;
    if (dragged > 10 && moving && speed > CLOSE_VELOCITY) slideOut(flickOut(height - (d.lastY - d.startY), speed));
    else if (dragged > Math.min(height * CLOSE_FRACTION, CLOSE_DISTANCE) && !(moving && speed < -STAY_VELOCITY)) close();
    else setDragY(null); // back up, with the transition
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    if (closing || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    startDrag(e.clientY, e.timeStamp);
  };

  // Dragging by the content. Touch events, not pointer events: once the browser takes a touch for
  // scrolling, pointer events stop; and only a listener that isn't passive (React's are) may tell it
  // not to scroll. Safari asks once, at the first move: that one decides.
  const scrollRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ startDrag, moveDrag, endDrag, closing });
  latest.current = { startDrag, moveDrag, endDrag, closing };
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    /** A touch that may still become a pull, where it began; "pull": it is one; null: the content's own. */
    let touch: { x: number; y: number } | "pull" | null = null;
    let scrolledAt = -Infinity;
    const onScroll = () => { scrolledAt = performance.now(); };
    const onStart = (e: TouchEvent) => {
      if (touch === "pull") { touch = null; drag.current = null; setDragY(null); return; } // a second finger: back up
      const rested = scroller.scrollTop <= 0 && performance.now() - scrolledAt > SCROLL_REST_MS;
      touch = e.touches.length === 1 && rested && !latest.current.closing && !keepsTouch(e.target, scroller)
        ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
        : null;
    };
    const onMove = (e: TouchEvent) => {
      if (!touch) return;
      const { clientX, clientY } = e.touches[0];
      if (touch !== "pull") {
        const down = clientY - touch.y;
        const across = Math.abs(clientX - touch.x);
        if (Math.abs(down) < PULL_SLOP && across < PULL_SLOP) return;
        if (down <= across || !e.cancelable) { touch = null; return; } // up, sideways, or scrolling already
        touch = "pull";
        latest.current.startDrag(clientY, e.timeStamp);
      }
      e.preventDefault();
      latest.current.moveDrag(clientY, e.timeStamp);
    };
    const onEnd = (e: TouchEvent) => {
      if (touch === "pull") latest.current.endDrag(e.timeStamp);
      touch = null;
    };
    const onCancel = () => {
      if (touch === "pull") { drag.current = null; setDragY(null); } // taken over by the system: not let go
      touch = null;
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    scroller.addEventListener("touchstart", onStart, { passive: true });
    scroller.addEventListener("touchmove", onMove, { passive: false });
    scroller.addEventListener("touchend", onEnd);
    scroller.addEventListener("touchcancel", onCancel);
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      scroller.removeEventListener("touchstart", onStart);
      scroller.removeEventListener("touchmove", onMove);
      scroller.removeEventListener("touchend", onEnd);
      scroller.removeEventListener("touchcancel", onCancel);
    };
  }, []);

  const dragging = dragY !== null;
  const height = panelRef.current?.offsetHeight || 1;
  const transform = dragging ? `translateY(${dragY}px)` : shown ? "translateY(0)" : "translateY(100%)";
  const transition = (property: string) => (dragging ? "none" : `${property} ${slide.ms}ms ${slide.easing}`);
  const backdropOpacity = !shown ? 0 : dragging ? Math.max(0, 1 - dragY / height) : 1;

  return createPortal(
    <div
      className={`fixed inset-0 flex flex-col justify-end ${onTop ? "z-250" : "z-150"}`}
      style={aboveKeyboard ? { top: aboveKeyboard.top, height: aboveKeyboard.height, bottom: "auto" } : undefined}
    >
      <div
        className="fixed inset-0 touch-none bg-black/60"
        style={{ opacity: backdropOpacity, transition: transition("opacity") }}
        onClick={close}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-label={title}
        className={`relative flex flex-col overflow-hidden rounded-t-2xl border-t border-white/10 bg-gray-900 text-gray-100
          ${tall ? "h-[calc(100%-var(--safe-top)-1rem)]" : "max-h-[calc(100dvh-var(--safe-top)-1rem)]"} ${aboveKeyboard ? "" : "pb-(--safe-bottom)"}
          ${dragging ? "will-change-transform" : ""}`}
        style={{ transform, transition: transition("transform") }}
      >
        <div
          className="cursor-grab touch-none select-none active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={e => moveDrag(e.clientY, e.timeStamp)}
          onPointerUp={e => endDrag(e.timeStamp)}
          onPointerCancel={e => endDrag(e.timeStamp)}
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
            of pushing the sheet's bottom off the screen (iOS Safari doesn't shrink it without). flex-1:
            down to the sheet's bottom, so a tall one drags by its empty part too. */}
        <div ref={scrollRef} className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 ${footer ? "pb-4" : "pb-8"}`}>{typeof children === "function" ? children(close) : children}</div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-white/10 px-4 py-3">{typeof footer === "function" ? footer(close) : footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
