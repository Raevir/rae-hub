/** `ids` in the order `kept`, which may name some that aren't there now (they keep their place) and lack new ones: those go after the one before them in `ids`. */
export function arranged(ids: string[], kept: string[]): string[] {
  const order = [...new Set(kept)];
  ids.forEach((id, i) => { if (!order.includes(id)) order.splice(i === 0 ? 0 : order.indexOf(ids[i - 1]) + 1, 0, id); });
  return order;
}

/** `order` with `id` in the place of `to`, those between them moving one towards where it was. */
export function moved(order: string[], id: string, to: string): string[] {
  const at = order.indexOf(to);
  if (id === to || at < 0 || !order.includes(id)) return order;
  const next = order.filter(other => other !== id);
  next.splice(at, 0, id);
  return next;
}

/** How much of a row a card takes. */
export type Width = "full" | "half" | "third";
/** A row has six columns, so halves and thirds both come out whole. */
export const COLUMNS = 6;
export const SPANS: Record<Width, number> = { full: 6, half: 3, third: 2 };

/** The widths there's room for, in a list this wide (px): a card is never narrower than on a phone. */
export const widthsIn = (room: number): Width[] => (room < 672 ? ["full"] : room < 1024 ? ["full", "half"] : ["full", "half", "third"]);

/** That width, or the nearest there's room for. */
export function fitted(width: Width, room: number): Width {
  const all = widthsIn(room);
  return all.includes(width) ? width : all[all.length - 1];
}

/** Where cards of these spans come, one after another, each on the next row when it doesn't fit on this one (as the browser's grid has it). */
export function packed(spans: number[]): { row: number; column: number }[] {
  let row = 0, column = 0;
  return spans.map(span => {
    if (column + span > COLUMNS) { row++; column = 0; }
    const at = { row, column };
    column += span;
    return at;
  });
}

/**
 * Which place among the others (0: before all of them) puts a card of that span at a point (px in the
 * list): in its row, or the nearest it can be in, and as near along that as it gets; in rows that high and columns that wide. It goes by the point alone, not by where the card is now, so it
 * doesn't go back and forth as the others make room.
 */
export function placeAt(others: number[], span: number, point: { x: number; y: number }, { column: wide, row: high }: { column: number; row: number }): number {
  const places = Array.from({ length: others.length + 1 }, (_, index) => {
    const all = packed([...others.slice(0, index), span, ...others.slice(index)]), { row, column } = all[index];
    const left = column * wide, right = left + span * wide, top = row * high;
    const above = Math.max(top - point.y, 0, point.y - top - high), beside = Math.max(left - point.x, 0, point.x - right);
    return { index, above, beside, middle: Math.abs((left + right) / 2 - point.x), rows: all[all.length - 1].row };
  });
  // As near as each other, the one that leaves the fewest rows; and then the last, with the row above it full.
  return places.sort((a, b) => a.above - b.above || a.beside - b.beside || a.middle - b.middle || a.rows - b.rows || b.index - a.index)[0].index;
}

/** `order` with `id` at that place among the `others`, those of it that are there now. */
export function putAt(order: string[], id: string, others: string[], index: number): string[] {
  const next = order.filter(other => other !== id);
  next.splice(index < others.length ? next.indexOf(others[index]) : next.indexOf(others[others.length - 1]) + 1, 0, id);
  return next;
}
