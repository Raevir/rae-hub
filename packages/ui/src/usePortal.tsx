// A floating panel under (or above) its trigger, drawn in a portal so a scrolling list or a sheet
// doesn't clip it: a dropdown's options. Closed by a click outside it or Escape. Moved here from the
// calendar (CLAUDE.md, "Shared code goes into a package").
import { useState, useRef, useCallback, useEffect, useLayoutEffect, type CSSProperties, type MutableRefObject, type ReactNode } from 'react';
import ReactDOM from 'react-dom';

interface UsePortalComponentOptions {
  wrapperRef?: MutableRefObject<HTMLElement | null>;
  container?: Element | DocumentFragment;
  className?: string;
  style?: CSSProperties;
  zIndex?: number;
  initialOpen?: boolean;
}

/** Space kept between the portal and the edge of the screen. */
const VIEWPORT_MARGIN = 8;
/** Below this much room under the trigger, the portal opens above it if there is more room there. */
const MIN_HEIGHT_BELOW = 240;

export function usePortal({
  wrapperRef,
  container = document.body,
  className = "",
  style = {},
  zIndex = 99999,
  initialOpen = false
}: UsePortalComponentOptions) {
  const [isPortalOpen, setIsPortalOpen] = useState(initialOpen);
  const [portalStyle, setPortalStyle] = useState<{
    top?: number; bottom?: number; left: number; width?: number; maxHeight?: number;
  }>({
    top: 0,
    left: 0,
  });

  const portalRef = useRef<HTMLDivElement | null>(null);

  // Fixed to the viewport, under the trigger, or above it when there is more room there (e.g. in
  // a sheet at the bottom of a phone screen); never taller than the room it has.
  const updatePortalPosition = useCallback(() => {
    if (!wrapperRef) return;
    const wr = wrapperRef.current;
    if (!wr) return;

    const rect = wr.getBoundingClientRect();
    // The visible height: on phones, what the on-screen keyboard leaves.
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    const below = viewportHeight - rect.bottom - VIEWPORT_MARGIN;
    const above = rect.top - VIEWPORT_MARGIN;
    const openAbove = below < MIN_HEIGHT_BELOW && above > below;

    setPortalStyle({
      ...(openAbove ? { bottom: window.innerHeight - rect.top } : { top: rect.bottom }),
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(0, openAbove ? above : below),
    });
  }, [wrapperRef]);

  // Update position on mount and when dependencies change
  useLayoutEffect(() => {
    if (isPortalOpen) {
      updatePortalPosition();
    }
  }, [isPortalOpen, updatePortalPosition]);

  // Handle resize and scroll events
  useEffect(() => {
    if (!isPortalOpen) return;

    const handleResize = () => updatePortalPosition();
    const handleScroll = () => updatePortalPosition();

    // Capture, so scrolling inside a container (a modal, a sheet) moves it too.
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, true);
    window.visualViewport?.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll, true);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, [isPortalOpen, updatePortalPosition]);

  // Handle click outside and escape key
  useEffect(() => {
    if (!isPortalOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;

      // don't close if clicking on trigger or portal content
      if (wrapperRef?.current?.contains(target)) return;
      if (portalRef?.current?.contains(target)) return;

      setIsPortalOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsPortalOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isPortalOpen, wrapperRef]);

  const openPortal = useCallback(() => setIsPortalOpen(true), []);
  const closePortal = useCallback(() => setIsPortalOpen(false), []);
  const togglePortal = useCallback(() => setIsPortalOpen(prev => !prev), []);

  const PortalComponent = ({ children }: { children: ReactNode }) => {
    const portalContent = (
      isPortalOpen && (
        <div
          ref={portalRef}
          className={className}
          style={{
            position: 'fixed',
            top: portalStyle.top,
            bottom: portalStyle.bottom,
            left: portalStyle.left,
            width: portalStyle.width,
            // The room it has; className can cap the height with max-h-[min(...,var(--portal-room))].
            '--portal-room': portalStyle.maxHeight !== undefined ? `${portalStyle.maxHeight}px` : undefined,
            ...style,
            zIndex
          } as CSSProperties}
        >
          {children}
        </div>
      )
    );

    return typeof document !== 'undefined' ? (
      ReactDOM.createPortal(portalContent, container)
    ) : null;
  };

  return {
    isPortalOpen,
    openPortal,
    closePortal,
    togglePortal,
    setPortalStyle,
    updatePortalPosition,
    PortalComponent,
    portalRef
  };
}