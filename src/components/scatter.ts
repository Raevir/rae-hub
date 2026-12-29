/** Where a thing is on the page, from 0 (left, top) to 1 (right, bottom). */
export interface Spot { x: number; y: number; /** How much of its own width is left of `x`. */ before: number }

/** So many things scattered over a page: each has a strip of its width and a height to itself, in no
 *  order, so none covers another while the strips are as wide as they are. */
export function scatter(count: number, random = Math.random): Spot[] {
  const shuffled = () => {
    const all = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    return all;
  };
  const strips = shuffled(), heights = shuffled();
  return strips.map((strip, i) => {
    const before = 0.1 + random() * 0.8;
    return { x: (strip + before) / count, before, y: (heights[i] + 0.1 + random() * 0.8) / count };
  });
}
