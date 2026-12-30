// What the start screen's pets are drawn with (draw-pet.mjs, draw-mage.mjs): paper with a letter per
// pixel ("." for nothing, "#" the outline), ways to turn and paint parts of a figure on it, and the
// sheet of frames with its list of clips, which src/pet plays.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

/** A frame of the sheet, on the paper: the pet itself is in the middle 100 × 80 of it, standing on row
 *  87, the last of those; round that is room for effects, and below it for legs over an edge. src/pet/size.ts has the same numbers. */
const FRAME = { left: -22, top: -24, width: 144, height: 130 };
/** Wide enough for no side of a sheet to be over 4096, which is all some phones take. */
const COLUMNS = 24;

const here = name => new URL(`../src/pet/${name}`, import.meta.url);
export const readPicture = name => readFileSync(here(name), "utf8").trimEnd().split(/\r?\n/);

export const filled = c => c !== "." && c !== "#";
export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
/** Where `v` is between the two, from 0 to 1. */
export const part01 = (v, from, to) => Math.min(1, Math.max(0, (v - from) / (to - from)));
/** `count` frames of something. */
export const frames = (count, of) => Array.from({ length: count }, (_, i) => of(i, i / count));

// ---- Paper ----

const SPAN = 240, EDGE = 70;
export class Paper {
  cells = Array(SPAN * SPAN).fill(".");
  get(x, y) {
    return x < -EDGE || y < -EDGE || x >= SPAN - EDGE || y >= SPAN - EDGE ? "." : this.cells[(y + EDGE) * SPAN + x + EDGE];
  }
  set(x, y, c) {
    if (x >= -EDGE && y >= -EDGE && x < SPAN - EDGE && y < SPAN - EDGE) this.cells[(y + EDGE) * SPAN + x + EDGE] = c;
    return this;
  }
  /** Every pixel there is something on. */
  each(tell) {
    this.cells.forEach((c, i) => { if (c !== ".") tell((i % SPAN) - EDGE, Math.floor(i / SPAN) - EDGE, c); });
    return this;
  }
  /** Lays another on it as it is, moved. */
  lay(part, dx = 0, dy = 0) {
    part.each((x, y, c) => this.set(x + dx, y + dy, c));
    return this;
  }
  /** Lays another on it with its outline; `over(x, y)` is where the outline may cover what's there. */
  put(part, over = () => true) {
    const edge = [];
    part.each((x, y, c) => {
      this.set(x, y, c);
      if (filled(c)) for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (part.get(nx, ny) === ".") edge.push([nx, ny]);
    });
    for (const [x, y] of edge) if (this.get(x, y) === "." || over(x, y)) this.set(x, y, "#");
    return this;
  }
  /** Lines of letters, "." and " " leaving what's there. */
  write(x, y, lines) {
    lines.forEach((line, i) => [...line].forEach((c, j) => { if (c !== "." && c !== " ") this.set(x + j, y + i, c); }));
    return this;
  }
  /** Only the pixels where that's so. */
  only(inside) {
    const cut = new Paper();
    this.each((x, y, c) => { if (inside(x, y, c)) cut.set(x, y, c); });
    return cut;
  }
  /** Each pixel somewhere else: `from(x, y)` is where it's looked up. */
  bent(from) {
    const bent = new Paper();
    for (let y = -EDGE; y < SPAN - EDGE; y++) for (let x = -EDGE; x < SPAN - EDGE; x++) {
      const c = this.get(...from(x, y));
      if (c !== ".") bent.set(x, y, c);
    }
    return bent;
  }
}
export const paperOf = lines => new Paper().write(0, 0, lines);

// ---- Turning ----

/** Twice the size, its slanted edges kept slanted (Scale2x). */
function doubled({ width, height, cells }) {
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? "." : cells[y * width + x]);
  const out = Array(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const c = at(x, y), up = at(x, y - 1), left = at(x - 1, y), right = at(x + 1, y), down = at(x, y + 1);
    const flat = up === down || left === right, i = (y * 2) * width * 2 + x * 2;
    out[i] = !flat && left === up ? left : c;
    out[i + 1] = !flat && up === right ? right : c;
    out[i + width * 2] = !flat && left === down ? left : c;
    out[i + width * 2 + 1] = !flat && down === right ? right : c;
  }
  return { width: width * 2, height: height * 2, cells: out };
}
const large = new WeakMap();
/** A part turned about a point (clockwise, in radians), from eight times its size so its lines stay whole. */
export function turned(part, angle, [px, py]) {
  if (!large.has(part)) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    part.each((x, y) => { left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y); });
    let image = { width: right - left + 1, height: bottom - top + 1, cells: [] };
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) image.cells.push(part.get(x, y));
    for (let i = 0; i < 3; i++) image = doubled(image);
    large.set(part, { ...image, left, top });
  }
  const { width, height, cells, left, top } = large.get(part);
  const cos = Math.cos(angle), sin = Math.sin(angle), out = new Paper();
  for (let y = -EDGE; y < SPAN - EDGE; y++) for (let x = -EDGE; x < SPAN - EDGE; x++) {
    const dx = x - px, dy = y - py;
    const sx = Math.floor((px + dx * cos + dy * sin - left + 0.5) * 8), sy = Math.floor((py - dx * sin + dy * cos - top + 0.5) * 8);
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
    const c = cells[sy * width + sx];
    if (c !== ".") out.set(x, y, c);
  }
  return out;
}
/** Where that turning takes a point. */
export const turnedAt = ([x, y], angle, [px, py]) => {
  const dx = x - px, dy = y - py;
  return [px + dx * Math.cos(angle) - dy * Math.sin(angle), py + dx * Math.sin(angle) + dy * Math.cos(angle)];
};

// ---- Limbs ----

/** The joint between `a` and `b`, with bones of these lengths: to the right (1) or the left (-1). */
export function joint(a, b, first, second, side) {
  const d = distance(a, b);
  const ux = (b[0] - a[0]) / d, uy = (b[1] - a[1]) / d;
  const along = d >= first + second ? (d * first) / (first + second) : (first * first - second * second + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, first * first - along * along)) * (d >= first + second ? 0 : 1);
  return [a[0] + ux * along + side * uy * out, a[1] + uy * along - side * ux * out];
}
/** A limb through these joints, `[x, y, half its width there]`; `colour(side, along)`: across it, -1
 *  to 1 from its left going along, and which bone it's on. */
export function limb(joints, colour) {
  const part = new Paper();
  const xs = joints.map(j => j[0]), ys = joints.map(j => j[1]), most = Math.max(...joints.map(j => j[2])) + 1;
  for (let y = Math.floor(Math.min(...ys) - most); y <= Math.max(...ys) + most; y++) for (let x = Math.floor(Math.min(...xs) - most); x <= Math.max(...xs) + most; x++) {
    let best = null;
    for (let i = 0; i < joints.length - 1; i++) {
      const [ax, ay, ar] = joints[i], [bx, by, br] = joints[i + 1], length = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / length, uy = (by - ay) / length;
      const t = Math.min(1, Math.max(0, ((x - ax) * ux + (y - ay) * uy) / length));
      const off = Math.hypot(x - ax - ux * t * length, y - ay - uy * t * length) / mix(ar, br, t);
      if (off <= 1 && (!best || off < best.off)) best = { off, side: Math.sign((y - ay) * ux - (x - ax) * uy) * -off, along: i + t };
    }
    if (best) part.set(x, y, colour(best.side, best.along));
  }
  return part;
}
/** An ellipse; `colour(dx, dy)`: from its middle, -1 to 1. */
export function ellipse(cx, cy, rx, ry, colour) {
  const part = new Paper();
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    if (dx * dx + dy * dy <= 1) part.set(x, y, colour(dx, dy));
  }
  return part;
}

// ---- Effects both have; their colours go into each sheet's ----

export const EFFECTS = { "*": [255, 226, 122], "+": [255, 249, 214], "~": [196, 214, 232], "-": [130, 150, 180], "=": [232, 242, 252] };

/** Being petted, both have this many frames: the head goes back under the hand and forward again, twice
 *  (moves.ts has it follow the pointer by them). */
export const PETTED = 20;

/** Z's rising from a sleeper's head, one after another, over a clip of `count` frames. */
export function sleepy(paper, x, y, t) {
  for (const [late, size] of [[0, 3], [0.36, 4], [0.7, 5]]) {
    const at = (t + 1 - late) % 1;
    if (at > 0.8) continue;
    const zx = Math.round(x + at * 12 + 2 * Math.sin(at * 9)), zy = Math.round(y - at * 24), c = at > 0.62 ? "-" : "=";
    for (let i = 0; i < size; i++) paper.set(zx + i, zy, c).set(zx + i, zy + size - 1, c).set(zx + size - 1 - i, zy + i, c);
  }
}
/** Stars going round over a dizzy head: `front` those before it, or those behind. */
export function dizzyStars(paper, x, y, t, front) {
  for (let i = 0; i < 4; i++) {
    const a = 2 * Math.PI * (t + i / 4);
    if (Math.sin(a) >= 0 !== front) continue;
    const sx = Math.round(x + 15 * Math.cos(a)), sy = Math.round(y + 4 * Math.sin(a));
    if (front) paper.write(sx - 2, sy - 2, ["  *  ", " *** ", "**+**", " *** ", " * * "]);
    else paper.write(sx - 1, sy - 1, [" * ", "*+*", " * "]);
  }
}
/** Dust either side of feet that came down, `t` from 0 to 1. */
export function dust(paper, left, right, ground, t) {
  for (const [x, side] of [[left, -1], [right, 1]]) for (let i = 0; i < 3; i++) {
    const r = (i === 1 ? 2.1 : 1.5) * (1 - t) + 0.4;
    paper.lay(ellipse(x + side * (2 + i * 3 + t * 9), ground - 1.5 - (i === 1 ? 1.5 : 0) - i * t * 3 - r / 2, r, r, () => (t < 0.5 ? "=" : "~")));
  }
}

// ---- Carried ----

/** The clips of hanging from the pointer: straight down, and each step of swinging back (`held.back1`
 *  and on) and ahead, `steps` either way (src/pet/moves.ts goes through as many as there are).
 *  `heldAt(step)`: its frames, `step` from `-steps` (ahead) to `steps` (back). */
export const swinging = (ms, heldAt, steps) => Object.fromEntries([
  ["held", { ms, frames: heldAt(0) }],
  ...frames(steps, i => [[`held.back${i + 1}`, { ms, frames: heldAt(i + 1) }], [`held.ahead${i + 1}`, { ms, frames: heldAt(-i - 1) }]]).flat(),
]);

// ---- The sheet ----

/**
 * Writes a character's `<name>.png` and `<name>.json`. `clips`: by name, `{ ms, step, frames }`: how
 * long each frame (a Paper) is shown, and how far the pet goes in it. A frame drawn twice is in the
 * sheet once. `more`: what else the json has.
 */
export async function writeSheet(name, clips, colours, more = {}) {
  const cells = new Map(), list = {};
  for (const [clip, { frames: drawn, ...rest }] of Object.entries(clips)) {
    list[clip] = { ...rest, cells: drawn.map((paper, i) => {
      const key = paper.cells.join("");
      if (!cells.has(key)) cells.set(key, { paper, where: `${name} ${clip} ${i}` });
      return [...cells.keys()].indexOf(key);
    }) };
  }
  const { left, top, width, height } = FRAME, rows = Math.ceil(cells.size / COLUMNS), all = { ...EFFECTS, ...colours };
  const pixels = Buffer.alloc(width * COLUMNS * height * rows * 4);
  [...cells.values()].forEach(({ paper, where }, i) => paper.each((x, y, c) => {
    if (x < left || y < top || x >= left + width || y >= top + height) throw new Error(`${where} is outside its frame at ${x}, ${y}`);
    if (!all[c]) throw new Error(`${where} has no colour ${c}`);
    pixels.set([...all[c], 255], ((Math.floor(i / COLUMNS) * height + y - top) * width * COLUMNS + (i % COLUMNS) * width + x - left) * 4);
  }));
  await sharp(pixels, { raw: { width: width * COLUMNS, height: height * rows, channels: 4 } })
    .png({ palette: true, compressionLevel: 9 }).toFile(fileURLToPath(here(`${name}.png`)));
  const lines = Object.entries(list).map(([clip, what]) => `    ${JSON.stringify(clip)}: ${JSON.stringify(what)}`);
  writeFileSync(here(`${name}.json`), `{\n${Object.entries({ rows, ...more }).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},\n`).join("")}  "clips": {\n${lines.join(",\n")}\n  }\n}\n`);
}
