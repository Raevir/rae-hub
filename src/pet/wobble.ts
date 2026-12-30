// What the pet does to the things it can stand on (@reavir/ui's petFloor.ts): they give under it, and rock when it
// runs into them. They're moved for a moment only, by a transform, so nothing else on the page is.

/** The most one gives (CSS px) and tips (degrees) when it's landed on, and the same when it's nudged. */
const DIP = 7, TIP = 4, PUSH = 11, ROCK = 7;
/** How far it is each way, a part of the first, while it comes to rest. */
const RINGS = [1, -0.55, 0.3, -0.15, 0.06];
const LANDED_MS = 700, NUDGED_MS = 950, LIT_MS = 600;

function rock(element: Element, ms: number, at: (ring: number) => Keyframe) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate([at(0), ...RINGS.map((ring, i) => ({ ...at(ring), offset: (i + 0.8) / (RINGS.length + 0.8) })), at(0)], { duration: ms, easing: "ease-in-out" });
}

/** Landed on, `side` of its middle (-1 its left end, 1 its right), more or less `hard` (0 to 1); the pet's
 *  `picture` goes down with it. */
export function landedOn(element: Element, picture: Element, side: number, hard: number) {
  rock(element, LANDED_MS, ring => ({ translate: `0 ${ring * DIP * hard}px`, rotate: `${ring * TIP * hard * side}deg` }));
  rock(picture, LANDED_MS, ring => ({ translate: `0 ${ring * DIP * hard}px` }));
}

/** A card's top edge lights up, more or less `hard`, and fades. */
export function lit(light: Element, hard: number) {
  light.animate([{ opacity: 0 }, { opacity: 0.4 + 0.6 * hard, offset: 0.15 }, { opacity: 0 }], { duration: LIT_MS, easing: "ease-out" });
}

/** Run into, by something going to the right (1) or the left (-1). */
export function nudged(element: Element, way: number) {
  rock(element, NUDGED_MS, ring => ({ translate: `${ring * PUSH * way}px 0`, rotate: `${ring * ROCK * way}deg` }));
}
