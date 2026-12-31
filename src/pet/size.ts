// How large the pet is. Its usual size has a pixel of its picture on a whole number of the screen's own;
// the scale goes from half to twice that, a tenth at a time (picture.ts keeps the pixels even).
import { ABOVE, BODY } from "./moves";

/** A frame of a sheet: the pet's body, and the room for effects on its left (and right) and above it
 *  (and below it, for legs over an edge). scripts/pet-sheet.mjs has the same numbers. */
export const FRAME = { width: 144, height: 130, left: 22, above: 32 };
export const COLUMNS = 24;

/** The scale's ends, in tenths of the usual size. */
const LEAST = 5, MOST = 20;

/** The screen pixels a pixel of the picture takes: usually (more on larger screens), and at every step
 *  of the scale. By the screen, not the window: only the scale changes the pet's size. */
export function pixelSteps({ width, height }: { width: number; height: number } = window.screen, density = window.devicePixelRatio) {
  const size = Math.min(width, height) < 640 ? 4 / 3 : width < 1536 ? 2 : 3;
  const usual = Math.max(1, Math.round(size * density));
  return { usual, steps: Array.from({ length: MOST - LEAST + 1 }, (_, i) => ((LEAST + i) * usual) / 10) };
}

/** The step nearest to a scale (1: the usual size). */
export function pixelsAt(scale: number, { usual, steps } = pixelSteps()) {
  if (!Number.isFinite(scale)) return usual;
  return steps.reduce((best, pixels) => (Math.abs(pixels - usual * scale) < Math.abs(best - usual * scale) ? pixels : best));
}

/** Screen pixels as CSS px. */
export const toCss = (pixels: number) => pixels / window.devicePixelRatio;

/** The room (CSS px) one of the usual size needs over what it stands on. */
export const headroom = () => (BODY.height - ABOVE + 12) * toCss(pixelSteps().usual);

/** The pet's body on the screen, a pixel of its picture this many screen pixels. */
export const bodySize = (pixels: number) => ({
  // Even, so that turned round it's still on whole screen pixels.
  width: `${toCss(2 * Math.round((BODY.width / 2) * pixels))}px`, height: `${toCss(Math.round(BODY.height * pixels))}px`,
});

/** The part of that with the figure in it, in its middle: what's tapped and picked up. */
export const figure = (pixels: number, { width, height } = { width: BODY.width * 0.56, height: BODY.height - ABOVE }) => ({ width: `${width * toCss(pixels)}px`, height: `${height * toCss(pixels)}px` });

/** One frame of a sheet, over the body's corner: more than the body all round. */
export const frameStyle = (pixels: number) => ({
  left: `${toCss(-Math.round(FRAME.left * pixels))}px`,
  top: `${toCss(-Math.round(FRAME.above * pixels))}px`,
  width: `${toCss(Math.round(FRAME.width * pixels))}px`,
  height: `${toCss(Math.round(FRAME.height * pixels))}px`,
});
