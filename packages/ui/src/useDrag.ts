// Dragging things onto drop places, by mouse or touch: in FGO's party a portrait onto another slot, a CE onto
// another servant; in a Sortable a card to another's place. With a mouse, a drag starts once the pointer moves a few pixels; on touch, after
// holding still a moment (so a swipe still scrolls the page). Drop places are elements with
// data-drop="<id>". A tap without a drag is left to the element's own click.
//
// What's dragged follows the pointer by its own style (the `ghost` element), not by rendering the
// page again: the page renders when a drag starts and ends, and when it's over another drop place.
// First FGO's, then shared.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

const MOUSE_START_PX = 5;
const TOUCH_HOLD_MS = 280;
const TOUCH_SLOP_PX = 10;
/** With `scrolls`: this near the screen's top or bottom (px) the page scrolls, up to so much a frame. */
const EDGE_PX = 90;
const EDGE_SPEED = 14;

/**
 * For a draggable element: no text selection, no phone menu on a long press, and its images not
 * touchable themselves (Safari would otherwise lift the image under the finger, not the element).
 */
export const DRAGGABLE = "touch-manipulation select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none";

export interface Dragging<T> {
  item: T;
  /** The drop place under the pointer, if any. */
  over: string | null;
}

interface DragOptions<T> {
  /** The page scrolls while something is dragged near its top or bottom, for a page longer than the screen. */
  scrolls?: boolean;
  /** Where the pointer is while it drags (px on the screen), each time it or the page moves: for a list whose places aren't drop places. */
  onMove?: (item: T, x: number, y: number) => void;
}

export function useDrag<T>(onDrop: (item: T, target: string) => void, { scrolls = false, onMove }: DragOptions<T> = {}) {
  const moves = useRef(onMove);
  moves.current = onMove;
  const [dragging, setDragging] = useState<Dragging<T> | null>(null);
  const press = useRef<{ item: T; x: number; y: number; id: number; touch: boolean; timer: ReturnType<typeof setTimeout> | null; onTap?: () => void } | null>(null);
  const live = useRef<(Dragging<T> & { x: number; y: number }) | null>(null);
  const ghostEl = useRef<HTMLElement | null>(null);
  /** A drag just ended: the click that follows isn't a tap. */
  const justDragged = useRef(false);

  const dropAt = (x: number, y: number) => (document.elementFromPoint(x, y)?.closest("[data-drop]") as HTMLElement | null)?.dataset.drop ?? null;
  const place = () => {
    const el = ghostEl.current;
    const d = live.current;
    if (el && d) el.style.transform = `translate3d(${d.x}px, ${d.y}px, 0) translate(-50%, -50%)`;
  };

  /** Looks again at what's under the pointer: it moved, or the page did. */
  const look = () => {
    const d = live.current;
    if (!d) return;
    moves.current?.(d.item, d.x, d.y);
    const over = dropAt(d.x, d.y);
    if (over === d.over) return;
    d.over = over;
    setDragging({ item: d.item, over });
  };

  const start = useCallback((item: T, x: number, y: number) => {
    live.current = { item, x, y, over: dropAt(x, y) };
    setDragging({ item, over: live.current.over });
    navigator.vibrate?.(10);
  }, []);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      const d = live.current;
      if (d) {
        d.x = e.clientX;
        d.y = e.clientY;
        place();
        look();
        return;
      }
      const moved = Math.hypot(e.clientX - p.x, e.clientY - p.y);
      if (p.touch) {
        // Moving before the hold is over: a scroll, not a drag.
        if (moved > TOUCH_SLOP_PX) { if (p.timer) clearTimeout(p.timer); press.current = null; }
      } else if (moved > MOUSE_START_PX) start(p.item, e.clientX, e.clientY);
    };
    const end = (e: PointerEvent) => {
      const p = press.current;
      if (!p || e.pointerId !== p.id) return;
      if (p.timer) clearTimeout(p.timer);
      press.current = null;
      const d = live.current;
      live.current = null;
      if (!d) {
        if (e.type === "pointerup") p.onTap?.();
        return;
      }
      justDragged.current = true;
      setTimeout(() => { justDragged.current = false; }, 0);
      setDragging(null);
      const target = e.type === "pointerup" ? dropAt(e.clientX, e.clientY) : null;
      if (target) onDrop(d.item, target);
    };
    // While dragging by touch, the page mustn't scroll.
    const noScroll = (e: TouchEvent) => { if (live.current) e.preventDefault(); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    document.addEventListener("touchmove", noScroll, { passive: false });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      document.removeEventListener("touchmove", noScroll);
    };
  }, [onDrop, start]);

  const active = dragging !== null;
  useEffect(() => {
    if (!scrolls || !active) return;
    let frame = requestAnimationFrame(function step() {
      const y = live.current?.y ?? null;
      if (y !== null) {
        const near = y < EDGE_PX ? y - EDGE_PX : Math.max(0, y - (window.innerHeight - EDGE_PX));
        if (near) { window.scrollBy(0, Math.max(-1, Math.min(1, near / EDGE_PX)) * EDGE_SPEED); look(); }
      }
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [scrolls, active]);

  /** Handlers for a draggable element (give it the DRAGGABLE classes too). */
  const bind = useCallback((item: T, onTap?: () => void) => ({
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const touch = e.pointerType !== "mouse";
      const { clientX: x, clientY: y, pointerId: id } = e;
      const timer = touch ? setTimeout(() => { if (press.current) start(item, press.current.x, press.current.y); }, TOUCH_HOLD_MS) : null;
      press.current = { item, x, y, id, touch, timer, onTap };
    },
    // The long press mustn't open the phone's menu, nor the image drag the browser's own.
    onContextMenu: (e: { preventDefault: () => void }) => { if (live.current || press.current?.touch) e.preventDefault(); },
    onDragStart: (e: { preventDefault: () => void }) => e.preventDefault(),
    onClickCapture: (e: { stopPropagation: () => void; preventDefault: () => void }) => {
      if (justDragged.current) { e.stopPropagation(); e.preventDefault(); }
    },
  }), [start]);

  /** For the element shown under the pointer while dragging (position: fixed at the top left). */
  const ghost = useCallback((el: HTMLElement | null) => {
    ghostEl.current = el;
    place();
  }, []);

  return { dragging, bind, ghost };
}
