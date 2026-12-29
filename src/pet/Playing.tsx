import { type RefObject, useEffect, useRef } from "react";
import type { Character } from "./characters";
import type { Look } from "./moves";
import { drawFrame } from "./picture";
import { bodySize, frameStyle, toCss } from "./size";

/** A character doing something, over and over, in the settings. With reduced motion one frame of it,
 *  unless `always`: asked for. `still`: only that frame; `seen` is told the one it shows. Moved
 *  without rendering again, as Pet. */
export function Playing({ character, frames, pixels, always = false, still, seen }: {
  character: Character; frames: Look[]; pixels: number; always?: boolean; still?: Look; seen?: RefObject<Look>;
}) {
  const picture = useRef<HTMLCanvasElement>(null);
  const body = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let timer = 0;
    const show = (look: Look) => {
      const { cell, y } = look;
      if (seen) seen.current = look;
      drawFrame(picture.current!, character, cell, pixels);
      body.current!.style.transform = `translateY(${toCss(-Math.round(y * pixels))}px)`;
    };
    const play = (at: number) => {
      show(frames[at]);
      timer = window.setTimeout(play, frames[at].ms, (at + 1) % frames.length);
    };
    if (still) show(still);
    else if (!always && window.matchMedia("(prefers-reduced-motion: reduce)").matches) show(frames[Math.floor(frames.length / 2)]);
    else play(0);
    return () => clearTimeout(timer);
  }, [character, frames, pixels, always, still, seen]);

  return (
    <span ref={body} aria-hidden className="relative block shrink-0" style={bodySize(pixels)}>
      <canvas ref={picture} className="absolute max-w-none" style={frameStyle(pixels)} />
    </span>
  );
}
