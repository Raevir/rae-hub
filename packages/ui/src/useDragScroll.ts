// A row that scrolls sideways, slid with the mouse as touch slides it: press and drag, or turn the
// wheel over it. A drag of more than a few pixels isn't a click, so the tab or button it started on
// isn't chosen. A turn of the wheel stays with what it began on, as the browser does between
// scrolling boxes: one that began on the row scrolls only the row, its end reached or not; only one
// begun at the end (going that way) scrolls the page. A touchpad's sideways swipe, touch and pens
// scroll natively and are left alone.
import { useEffect, useRef } from "react";

/** Pixels the pointer moves before a press becomes a drag. */
const SLOP = 5;
/** A pause in the wheel this long (ms) ends a turn of it: the next begins afresh. */
const WHEEL_PAUSE = 300;

export function useDragScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let start: { x: number; left: number; id: number } | null = null;
    let dragged = false;

    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || el.scrollWidth <= el.clientWidth) return;
      start = { x: e.clientX, left: el.scrollLeft, id: e.pointerId };
      dragged = false;
    };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      if (!dragged && Math.abs(dx) < SLOP) return;
      if (!dragged) {
        dragged = true;
        el.setPointerCapture(start.id);
        el.style.cursor = "grabbing";
      }
      el.scrollLeft = start.left - dx;
    };
    const up = () => {
      if (start && el.hasPointerCapture(start.id)) el.releasePointerCapture(start.id);
      start = null;
      el.style.cursor = "";
    };
    // The click that ends a drag: not a choice.
    const click = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.stopPropagation();
      e.preventDefault();
    };

    // An up-and-down wheel over a row with more to show: the row's, for the whole turn it began on it.
    let turn: { row: boolean; last: number } | null = null;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const end = el.scrollWidth - el.clientWidth;
      if (end <= 0) return;
      const dy = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? e.deltaY * el.clientWidth : e.deltaY;
      if (!turn || e.timeStamp - turn.last > WHEEL_PAUSE) {
        const atEnd = (dy < 0 && el.scrollLeft <= 0) || (dy > 0 && el.scrollLeft >= end - 1);
        turn = { row: !atEnd, last: e.timeStamp };
      }
      turn.last = e.timeStamp;
      if (!turn.row) return;
      e.preventDefault();
      el.scrollLeft = Math.max(0, Math.min(end, el.scrollLeft + dy));
    };

    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("click", click, true);
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("click", click, true);
    };
  }, []);

  return ref;
}
