// A floating panel under (or above) its trigger, drawn in a portal so a scrolling list or a sheet
// doesn't clip it: a dropdown's options. It follows the trigger while the page (or a sheet, or a
// panel) scrolls, and closes when the trigger scrolls out of sight; scrolling inside the panel
// leaves it where it is. Closed by a click outside it, Escape, or its trigger made inert (a panel
// folded up). Moved here from the calendar (CLAUDE.md, "Shared code goes into a package").
//
// The hook keeps the state and the position; the caller draws the panel with createPortal and
// `panelProps` (so the panel is the same element from render to render: its scroll, and the focus
// in a search box inside it, stay).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MutableRefObject } from "react";

interface UsePortalOptions {
  /** The trigger: the panel goes under it, as wide as it (or wider, MIN_WIDTH). */
  wrapperRef: MutableRefObject<HTMLElement | null>;
  zIndex?: number;
}

/** Space kept between the panel and the edge of the screen. */
const VIEWPORT_MARGIN = 8;
/** Below this much room under the trigger, the panel opens above it if there is more room there. */
const MIN_HEIGHT_BELOW = 240;
/** Under a narrow trigger (half a phone's width) the panel is at least this wide, if the screen is. */
const MIN_WIDTH = 256;

interface Position {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  /** The room it has, for the panel's own max-height (var(--portal-room)). */
  room: number;
}

const same = (a: Position | null, b: Position) =>
  !!a && a.top === b.top && a.bottom === b.bottom && a.left === b.left && a.width === b.width && a.room === b.room;

export function usePortal({ wrapperRef, zIndex = 99999 }: UsePortalOptions) {
  const [isPortalOpen, setIsPortalOpen] = useState(false);
  const [position, setPosition] = useState<Position | null>(null);
  const portalRef = useRef<HTMLDivElement | null>(null);

  // Fixed to the viewport, under the trigger, or above it when there's more room there (e.g. in a
  // sheet at the bottom of a phone screen); never taller than the room it has.
  const updatePortalPosition = useCallback(() => {
    const trigger = wrapperRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    // The visible height: on phones, what the on-screen keyboard leaves.
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    // Scrolled out of sight, or hidden (a closed panel, or one folded up: inert): nothing to hang under.
    if (rect.bottom < 0 || rect.top > viewportHeight || (rect.width === 0 && rect.height === 0) || trigger.closest("[inert]")) {
      setIsPortalOpen(false);
      return;
    }
    const below = viewportHeight - rect.bottom - VIEWPORT_MARGIN;
    const above = rect.top - VIEWPORT_MARGIN;
    const openAbove = below < MIN_HEIGHT_BELOW && above > below;
    const screenWidth = document.documentElement.clientWidth;
    const width = Math.max(rect.width, Math.min(MIN_WIDTH, screenWidth - 2 * VIEWPORT_MARGIN));
    // Wider than the trigger: kept on the screen.
    const left = width > rect.width
      ? Math.max(VIEWPORT_MARGIN, Math.min(rect.left, screenWidth - VIEWPORT_MARGIN - width))
      : rect.left;
    const next: Position = {
      ...(openAbove ? { bottom: window.innerHeight - rect.top } : { top: rect.bottom }),
      left,
      width,
      room: Math.max(0, Math.round(openAbove ? above : below)),
    };
    setPosition(prev => (same(prev, next) ? prev : next));
  }, [wrapperRef]);

  useLayoutEffect(() => {
    if (isPortalOpen) updatePortalPosition();
    else setPosition(null);
  }, [isPortalOpen, updatePortalPosition]);

  // Follow the trigger: once a frame at most, and not for scrolling inside the panel itself.
  useEffect(() => {
    if (!isPortalOpen) return;
    let frame = 0;
    const schedule = (e?: Event) => {
      if (e?.type === "scroll" && e.target instanceof Node && portalRef.current?.contains(e.target)) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(updatePortalPosition);
    };
    // Capture, so scrolling inside a container (a dialog, a sheet, a panel) moves it too.
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    window.visualViewport?.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("scroll", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      window.visualViewport?.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
    };
  }, [isPortalOpen, updatePortalPosition]);

  // The trigger made inert while open closes it at once: a panel it's in folding up by a key, with
  // no press outside (PullDownPanel's F2), where the trigger is only clipped, not gone.
  useEffect(() => {
    if (!isPortalOpen) return;
    const observer = new MutationObserver(() => {
      if (wrapperRef.current?.closest("[inert]")) setIsPortalOpen(false);
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["inert"], subtree: true });
    return () => observer.disconnect();
  }, [isPortalOpen, wrapperRef]);

  // A press outside the trigger and the panel, or Escape, closes it.
  useEffect(() => {
    if (!isPortalOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (wrapperRef.current?.contains(target) || portalRef.current?.contains(target)) return;
      setIsPortalOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setIsPortalOpen(false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    // On the window, so it comes before a dialog's own Escape (often a capturing listener on the
    // document): the first press closes only this.
    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isPortalOpen, wrapperRef]);

  const openPortal = useCallback(() => setIsPortalOpen(true), []);
  const closePortal = useCallback(() => setIsPortalOpen(false), []);
  const togglePortal = useCallback(() => setIsPortalOpen(open => !open), []);

  /** For the panel's element: its ref and where it goes. Null while closed (or not placed yet). */
  const panelProps = position && {
    ref: portalRef,
    style: {
      position: "fixed",
      top: position.top,
      bottom: position.bottom,
      left: position.left,
      width: position.width,
      // The room it has; the panel's class can cap its height with max-h-[min(...,var(--portal-room))].
      "--portal-room": `${position.room}px`,
      zIndex,
    } as CSSProperties,
  };

  return { isPortalOpen, openPortal, closePortal, togglePortal, updatePortalPosition, portalRef, panelProps };
}
