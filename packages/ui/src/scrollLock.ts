// Stops the page behind a modal or sheet from scrolling, by wheel and by dragging.
//
// It sets `overflow: hidden` on <html> as well as <body>: the browser scrolls the page by <html>'s
// overflow when <html> sets one (Rae Hub's styles set `overflow-x: clip` there), and then hiding
// <body>'s alone does nothing. Locks are counted, so a sheet closing under an open modal (or the
// image picker over the edit modal) doesn't let the page scroll again while the other is open.
import { useEffect } from "react";

let locks = 0;
let saved: { html: string; body: string } | null = null;

/** Locks the page's scrolling; returns the function that releases this lock. */
export function lockScroll(): () => void {
  if (locks++ === 0) {
    const html = document.documentElement;
    const body = document.body;
    saved = { html: html.style.overflow, body: body.style.overflow };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
  }

  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks === 0 && saved) {
      document.documentElement.style.overflow = saved.html;
      document.body.style.overflow = saved.body;
      saved = null;
    }
  };
}

/** Keeps the page from scrolling while the component is shown (and `active`). */
export function useScrollLock(active = true) {
  useEffect(() => (active ? lockScroll() : undefined), [active]);
}
