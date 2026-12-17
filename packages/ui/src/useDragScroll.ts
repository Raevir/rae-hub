// A row that scrolls sideways, slid with the mouse as touch slides it: press and drag, or turn the
// wheel over it. A drag of more than a few pixels isn't a click, so the tab or button it started on
// isn't chosen. The wheel scrolls the row until its end, then the page as usual; a touchpad's
// sideways swipe, touch and pens scroll natively and are left alone.
import { useEffect, useRef } from "react";

/** Pixels the pointer moves before a press becomes a drag. */
const SLOP = 5;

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

    // An up-and-down wheel, over a row with more to show that way: the row, not the page.
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const end = el.scrollWidth - el.clientWidth;
      if (end <= 0) return;
      const dy = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaMode === WheelEvent.DOM_DELTA_PAGE ? e.deltaY * el.clientWidth : e.deltaY;
      if ((dy < 0 && el.scrollLeft <= 0) || (dy > 0 && el.scrollLeft >= end - 1)) return;
      e.preventDefault();
      el.scrollLeft += dy;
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
