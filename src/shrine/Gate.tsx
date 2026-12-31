import { type Ref, useEffect, useRef } from "react";
import sheet from "../pet/gate.json";
import picture from "../pet/gate.png";
import { drawFrame } from "../pet/picture";
import { bodySize, frameStyle, pixelSteps, toCss } from "../pet/size";

/** `ring`: asked for a fortune, which comes out and stays in the box. */
export type GateLook = "still" | "tied" | "ring";
const CLIPS: Record<GateLook, (keyof typeof sheet.clips)[]> = { still: ["still"], tied: ["tied"], ring: ["ring", "out"] };
/** How long a fortune takes to come out. */
export const RING_MS = sheet.clips.ring.ms * sheet.clips.ring.cells.length;
const GATE = { sheet: picture };

/** Places along its picture, in its pixels: the box, and where on the rope a bad fortune is tied (scripts/draw-kit.mjs, `TIED`). */
export const BOX = 56, TIED = 48;
/** What's empty of the picture either side of it, and how high it is. */
const FIGURE = { left: 11, width: 82, height: 66 };

/** The shrine's red gate, always the usual size, on the same ground as the pet: tapped, it gives the day's fortune. */
export function Gate({ look, onTap, ref }: { look: GateLook; onTap: () => void; ref: Ref<HTMLDivElement> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pixels = pixelSteps().usual, css = toCss(pixels);

  useEffect(() => {
    let timer = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const play = (clip: number, at: number) => {
      const { ms, cells } = sheet.clips[CLIPS[look][clip]], last = clip === CLIPS[look].length - 1;
      drawFrame(canvas.current!, GATE, cells[at], pixels);
      if (still && last) return;
      timer = window.setTimeout(() => (at + 1 < cells.length ? play(clip, at + 1) : play(last ? clip : clip + 1, 0)), ms);
    };
    play(0, 0);
    return () => clearTimeout(timer);
  }, [look, pixels]);

  return (
    <div ref={ref} className="pointer-events-none relative" style={bodySize(pixels)}>
      <canvas ref={canvas} className="absolute max-w-none" style={frameStyle(pixels)} />
      <button
        type="button"
        title="Fortune"
        aria-label="Fortune"
        onClick={onTap}
        className="pointer-events-auto absolute bottom-0 cursor-pointer rounded-xl [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60"
        style={{ left: FIGURE.left * css, width: FIGURE.width * css, height: FIGURE.height * css }}
      />
    </div>
  );
}
