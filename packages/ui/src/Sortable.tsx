// A page's cards in the order I put them, as wide as I made them and without those I hid, all kept on this
// device (useStored). They're in rows of six columns, a card taking all of one, half or a third, where there's
// room for that. While `editing` (a switch of the page's: EditButton with `pressed`) every card is a low
// tile of its own width, its top in it, so many fit the screen: dragged to where it should be (on touch
// after holding still a moment, so a swipe still scrolls), moved with the arrow keys, or sent to the top or the bottom, its width
// chosen on it, and whether it's shown: a hidden one is dimmed there, in its place. What's in them isn't used meanwhile, but stays as it was.
import { type KeyboardEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { arranged, COLUMNS, fitted, moved, placeAt, putAt, SPANS, type Width, widthsIn } from "./order";
import { IconToggle } from "./IconToggle";
import { Segmented } from "./Segmented";
import { square } from "./squareButton";
import { DRAGGABLE, useDrag } from "./useDrag";
import { useStored } from "./useStored";
import { useWidth } from "./useWidth";

export interface SortableItem {
  id: string;
  /** Its name, for the one being dragged and for screen readers. */
  name: string;
  /** Its width until I choose one, which may go by the list's (px). Left out: always all of it and shown, with nothing to choose. */
  width?: Width | ((room: number) => Width);
  card: ReactNode;
}

const MOVE_MS = 180;
/** Between the cards (`gap-3`), px. */
const GAP = 12;
const PLACE: Record<Width, string> = { full: "col-span-6", half: "col-span-3", third: "col-span-2" };
const NAMES: Record<Width, string> = { full: "Full", half: "Half", third: "Third" };

/** `name`: what the order is kept under, with `:widths` the widths, with `:hidden` the hidden ones. `editingClassName`: more for the list while it's edited. */
export function Sortable({ name, label, items, editing, editingClassName = "" }: {
  name: string; label: string; items: SortableItem[]; editing: boolean; editingClassName?: string;
}) {
  const [kept, keep] = useStored<string[]>(name, []);
  const [chosen, choose] = useStored<Record<string, Width>>(`${name}:widths`, {});
  const [hidden, hide] = useStored<string[]>(`${name}:hidden`, []);
  const [list, room] = useWidth<HTMLUListElement>();
  const order = arranged(items.map(({ id }) => id), kept), widths = widthsIn(room);
  const shown = order.flatMap(id => {
    const item = items.find(i => i.id === id);
    if (!item) return [];
    const off = !!item.width && hidden.includes(id);
    if (off && !editing) return [];
    const usual = typeof item.width === "function" ? item.width(room) : item.width;
    return [{ ...item, off, sized: !!usual, width: fitted(usual ? chosen[id] ?? usual : "full", room) }];
  });
  /** Where each tile was, in the list; empty while not edited. */
  const places = useRef(new Map<string, { x: number; y: number }>());
  const refocus = useRef<string | null>(null);
  /** As tall as it was when a drag began, so the page doesn't get shorter under the pointer. */
  const [tall, setTall] = useState(0);

  const { dragging, bind, ghost } = useDrag<string>(() => {}, {
    scrolls: true,
    // They make room at once, not only when it's dropped.
    onMove: (id, x, y) => {
      const box = list.current!.getBoundingClientRect(), high = (list.current!.firstElementChild as HTMLElement).offsetHeight + GAP;
      if (!tall) setTall(box.height);
      const others = shown.filter(item => item.id !== id), one = shown.find(item => item.id === id);
      if (!one) return;
      const index = placeAt(others.map(o => SPANS[o.width]), SPANS[one.width], { x: x - box.left + GAP / 2, y: y - box.top + GAP / 2 }, { column: (box.width + GAP) / COLUMNS, row: high });
      if (index !== shown.indexOf(one)) keep(putAt(order, id, others.map(o => o.id), index));
    },
  });
  if (!dragging && tall) setTall(0);

  const layout = shown.map(({ id, width }) => `${id} ${width}`).join("\n");
  useLayoutEffect(() => {
    const was = places.current;
    places.current = new Map();
    if (!editing) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (const tile of [...list.current!.children] as HTMLElement[]) {
      const id = tile.dataset.sortable!, x = tile.offsetLeft, y = tile.offsetTop, from = was.get(id);
      places.current.set(id, { x, y });
      if (from && !still && (from.x !== x || from.y !== y)) tile.animate([{ transform: `translate(${from.x - x}px, ${from.y - y}px)` }, { transform: "none" }], { duration: MOVE_MS, easing: "ease-out" });
      if (refocus.current === id) { tile.focus({ preventScroll: true }); tile.scrollIntoView({ block: "nearest" }); }
    }
    refocus.current = null;
  }, [layout, editing]);

  const onKey = (e: KeyboardEvent, id: string) => {
    const step = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : 0;
    // Not from the choice of its width.
    if (!step || e.target !== e.currentTarget) return;
    e.preventDefault();
    const to = shown[shown.findIndex(item => item.id === id) + step];
    if (!to) return;
    refocus.current = id;
    keep(moved(order, id, to.id));
  };

  /** Before all the others, or after them; the page stays where it is, for the next one. */
  const send = (id: string, first: boolean) => {
    const others = shown.flatMap(item => (item.id === id ? [] : item.id));
    keep(putAt(order, id, others, first ? 0 : others.length));
  };

  return (
    <>
      <ul ref={list} aria-label={label} style={tall ? { minHeight: tall } : undefined} className={`relative grid grid-cols-6 gap-3 ${editing ? `content-start [overflow-anchor:none] ${editingClassName}` : ""}`}>
        {/* Once it's measured: a chart is drawn to its card's width. */}
        {room > 0 && shown.map(({ id, name: title, width, sized, off, card }, at) => (
          <li
            key={id}
            data-sortable={id}
            {...(editing && { ...bind(id), tabIndex: 0, "aria-label": title, onKeyDown: (e: KeyboardEvent) => onKey(e, id) })}
            // What's in a card goes by its card's width (`@container`); and a tooltip over the next one is in front of it.
            className={`relative min-w-0 @container ${PLACE[width]} ${editing
              ? `h-28 cursor-grab overflow-hidden rounded-xl ring-1 outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${DRAGGABLE} ${dragging?.item === id ? "bg-sky-400/15 ring-sky-400/70" : "ring-white/20"}`
              : "focus-within:z-10 hover:z-10"}`}
          >
            <div inert={editing} className={`grid h-full grid-cols-[minmax(0,1fr)] ${editing ? "pointer-events-none" : ""} ${off || dragging?.item === id ? "opacity-30" : ""}`}>{card}</div>
            {editing && (
              <>
                <span className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-linear-to-t from-[#020618] to-transparent" aria-hidden />
                <span className="absolute right-2 bottom-2 flex items-center gap-2 rounded-lg bg-[#0a0e1f] pl-1 text-gray-300">
                  <svg viewBox="0 0 24 24" fill="currentColor" className="size-5" aria-hidden>
                    {[6, 12, 18].map(y => [9, 15].map(x => <circle key={`${x} ${y}`} cx={x} cy={y} r={1.6} />))}
                  </svg>
                  <span className="flex gap-1.5" onPointerDown={e => e.stopPropagation()}>
                    {([["To the top", true], ["To the bottom", false]] as const).map(([label, first]) => (
                      <button
                        key={label}
                        type="button"
                        title={label}
                        aria-label={label}
                        disabled={at === (first ? 0 : shown.length - 1)}
                        onClick={() => send(id, first)}
                        className={`h-11 w-11 sm:h-10 sm:w-10 ${square()} focus-visible:outline-2 focus-visible:outline-sky-300 disabled:cursor-default disabled:opacity-40`}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`size-5 ${first ? "" : "rotate-180"}`} aria-hidden>
                          <path d="M5 4h14M12 20V9M7 14l5-5 5 5" />
                        </svg>
                      </button>
                    ))}
                    {sized && (
                      <IconToggle pressed={!off} onChange={on => hide(on ? hidden.filter(h => h !== id) : [...hidden, id])} label="Shown">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-5">
                          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                          <circle cx={12} cy={12} r={3} />
                          {off && <path d="M4 20 20 4" />}
                        </svg>
                      </IconToggle>
                    )}
                  </span>
                </span>
                {sized && widths.length > 1 && (
                  // At the left, where a tile stays when its width changes; and it isn't dragged by it.
                  <span className="absolute bottom-2 left-2 rounded-lg bg-[#0a0e1f] ring-1 ring-white/15" onPointerDown={e => e.stopPropagation()}>
                    <Segmented label="Width" compact value={width} options={widths.map(w => [w, NAMES[w]])} onChange={w => choose({ ...chosen, [id]: w })} />
                  </span>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
      {dragging && (
        <span ref={ghost} className="pointer-events-none fixed top-0 left-0 z-300 rounded-lg bg-sky-500/90 px-3 py-2 text-sm font-semibold text-white shadow-2xl will-change-transform sm:text-base">
          {items.find(({ id }) => id === dragging.item)?.name}
        </span>
      )}
    </>
  );
}
