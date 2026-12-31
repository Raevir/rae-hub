// Draws a frame of a character's sheet on a canvas, in the screen's own pixels. Where a pixel of the
// picture isn't a whole number of those, it's drawn larger first and then brought down: the pixels
// stay even, with only a soft edge between them, instead of some being wider than others.
import { COLUMNS, FRAME } from "./size";

/** Whose sheet it is: a character's, or the shrine's gate's. */
interface Drawn { sheet: string }
const sheets = new Map<string, HTMLImageElement>();
function sheetOf({ sheet }: Drawn) {
  let image = sheets.get(sheet);
  if (!image) {
    image = new Image();
    image.src = sheet;
    sheets.set(sheet, image);
  }
  return image;
}

interface Shown { character: Drawn; cell: number; pixels: number }
/** What each canvas should show, or does. */
const shown = new WeakMap<HTMLCanvasElement, Shown & { drawn: boolean }>();
let large: HTMLCanvasElement | null = null;

/** That place on the sheet, a pixel of it this many screen pixels; once the sheet is loaded. */
export function drawFrame(canvas: HTMLCanvasElement, character: Drawn, cell: number, pixels: number) {
  const before = shown.get(canvas);
  if (before?.drawn && before.character === character && before.cell === cell && before.pixels === pixels) return;
  const image = sheetOf(character), drawn = image.complete && image.naturalWidth > 0;
  shown.set(canvas, { character, cell, pixels, drawn });
  if (!drawn) {
    image.addEventListener("load", () => {
      const now = shown.get(canvas);
      if (now && !now.drawn) drawFrame(canvas, now.character, now.cell, now.pixels);
    }, { once: true });
    return;
  }
  const width = Math.round(FRAME.width * pixels), height = Math.round(FRAME.height * pixels);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const from = [(cell % COLUMNS) * FRAME.width, Math.floor(cell / COLUMNS) * FRAME.height, FRAME.width, FRAME.height] as const;
  const context = canvas.getContext("2d")!;
  context.clearRect(0, 0, width, height);
  if (Number.isInteger(pixels)) {
    context.imageSmoothingEnabled = false;
    context.drawImage(image, ...from, 0, 0, width, height);
    return;
  }
  large ??= document.createElement("canvas");
  large.width = FRAME.width * Math.ceil(pixels);
  large.height = FRAME.height * Math.ceil(pixels);
  const enlarged = large.getContext("2d")!;
  enlarged.imageSmoothingEnabled = false;
  enlarged.drawImage(image, ...from, 0, 0, large.width, large.height);
  context.imageSmoothingEnabled = true;
  context.drawImage(large, 0, 0, width, height);
}
