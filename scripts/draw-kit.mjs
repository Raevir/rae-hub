// Draws the start screen's fox kit (src/pet/kit.png and kit.json) and the shrine's gate it lives by (gate.png
// and gate.json): white with red tips, a red crescent on its forehead, and always two tails. Its fur is told
// apart by shade alone, without lines inside the figure. Walking and standing it looks where it's going; it
// faces you only sitting. `npm run pet` after changing it.
import { dizzyStars, dust, frames, Paper, PETTED, sleepy, swinging, turned, writeSheet } from "./pet-sheet.mjs";

/** The kit is drawn with its feet's outline on row 28 and its body's middle at 10: from there onto the sheet. */
const RIGHT = 40, DOWN = 59, GROUND = 87;
const TAU = 2 * Math.PI;
const sin = (t, times = 1, late = 0) => Math.sin(TAU * (t * times + late));
const noise = (i, seed = 0) => { const v = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453; return v - Math.floor(v); };
const fur = c => c === "W" || c === "a" || c === "w";
/** By how much light falls on it, from white to the deepest shade. */
const shaded = (lit, steps = [-0.12, -0.38, -0.72]) => (lit > steps[0] ? "W" : lit > steps[1] ? "a" : lit > steps[2] ? "w" : "v");
const around = [[0, 1], [1, 0], [-1, 0]];

// ---- Fur ----

/** Lays a part on it, with a soft shadow beside and under it instead of a line. */
function over(paper, part) {
  part.each((x, y) => {
    for (const [dx, dy] of around) if (part.get(x + dx, y + dy) === "." && fur(paper.get(x + dx, y + dy))) paper.set(x + dx, y + dy, dy ? "v" : "w");
  });
  return paper.lay(part);
}
const outlined = part => new Paper().put(part);

/** A tuft: an ellipse with `n` pointed locks round it, lit from the upper left. */
function puff(cx, cy, rx, ry, n, amp, seed, shade = 0) {
  const part = new Paper();
  for (let y = Math.floor(cy - ry * 1.4) - 1; y <= cy + ry * 1.4 + 1; y++) for (let x = Math.floor(cx - rx * 1.4) - 1; x <= cx + rx * 1.4 + 1; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry, d = Math.hypot(dx, dy), turns = (Math.atan2(dy, dx) / TAU) * n + noise(seed), i = Math.floor(turns), q = turns - i;
    if (d > 1 + amp * (0.5 + 0.7 * noise(((i % n) + n) % n, seed + 3)) * (1 - Math.abs(2 * q - 1)) ** 1.3 - amp * 0.35) continue;
    part.set(x, y, shaded(-dx * 0.45 - dy * 0.8 + shade + (q < 0.35 && d > 0.55 ? 0.22 : 0) - (q > 0.82 && d > 0.6 ? 0.25 : 0)));
  }
  return part;
}
/** Without locks. */
function smooth(cx, cy, rx, ry, shade = 0) {
  const part = new Paper();
  for (let y = Math.floor(cy - ry); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx); x <= cx + rx + 1; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    if (dx * dx + dy * dy <= 1) part.set(x, y, shaded(-dx * 0.35 - dy * 0.85 + shade, [-0.3, -0.55, -0.85]));
  }
  return part;
}
/** A tail along a curve (its points as a Bézier's), so thick on its way; its tip red, with a jagged edge. */
function tail(points, thick, seed) {
  const part = new Paper(), near = new Map(), count = 48;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    let q = points;
    while (q.length > 1) q = q.slice(1).map((b, j) => [q[j][0] + (b[0] - q[j][0]) * t, q[j][1] + (b[1] - q[j][1]) * t]);
    const at = t * (thick.length - 1), j = Math.min(Math.floor(at), thick.length - 2), [[x, y]] = q;
    const r = Math.max(0.6, (thick[j] + (thick[j + 1] - thick[j]) * (at - j)) * (1 + 0.16 * ((i * 0.21 + noise(seed)) % 1)));
    for (let py = Math.floor(y - r); py <= y + r + 1; py++) for (let px = Math.floor(x - r); px <= x + r + 1; px++) {
      const d = Math.hypot(px - x, py - y), key = py * 1000 + px;
      if (d > r || d / r >= (near.get(key) ?? Infinity)) continue;
      near.set(key, d / r);
      const lit = (-(py - y) / r) * 0.75 - ((px - x) / r) * 0.45 + 0.05, red = t + ((px + py) % 3 === 0 ? 0.07 : 0) > 0.7;
      part.set(px, py, red ? (lit > -0.45 ? "R" : "r") : shaded(lit, [-0.1, -0.35, -0.7]));
    }
  }
  return outlined(part);
}

// ---- Its head ----

const FRONT = ["..R...........R..", "..RR.........RR..", ".RWWW.......WWWR.", ".WPWW.......WWPW.", ".WPPWW.....WWPPW.", ".WPPPWWWWWWWPPPW.", ".WWPPWWWWWWWPPWW.", ".WWWWWWWWWWWWWWW.", "WWWWWWWWWWWWWWWWW", "WWWWWWWWWWWWWWWWW", ".aWWWWWWWWWWWWWa.", "waWWWWWWWWWWWWWaw", "..wWWWWWWWWWWWw..", "....wWWWWWWWw....", "......wWWWw......"];
/** The way it goes, and both its eyes still to be seen: as the mage is drawn. */
const TURNED = ["...R........R....", "...RR......RR....", "..RWWW....WWR....", "..WPPW...WWPW....", "..WPPWW.WWWPW....", "..WPPPWWWWWPWW...", ".WWWPWWWWWWWWW...", ".WWWWWWWWWWWWWW..", "WWWWWWWWWWWWWWW..", "WWWWWWWWWWWWWWW..", "aWWWWWWWWWWWWWWW.", "waWWWWWWWWWWWWWWK", "..wWWWWWWWWWWWWWK", "....wWWWWWWWkkw..", "......wWWWww....."];
const MOON = [".RR", "RR.", "RR.", ".RR"];
/** Facing you, and turned: the left eye and the right one, and the row they're on. */
const EYES = {
  open: [[8, [".KK.", "KYYK", "KWYK", ".yy."], [".KK.", "KYYK", "KWYK", ".yy."]], [8, [".KKK", "KYYK", "KYWK", ".yy."], ["KK.", "YYK", "YWK", "yy."]]],
  shut: [[8, [".KK.", "K..K"], [".KK.", "K..K"]], [9, [".KK.", "K..K"], [".K.", "K.K"]]],
  down: [[9, ["K..K", ".KK."], ["K..K", ".KK."]], [10, ["K..K", ".KK."], ["K.K", ".K."]]],
  dizzy: [[8, ["K..K", ".KK.", ".KK.", "K..K"], ["K..K", ".KK.", ".KK.", "K..K"]], [8, ["K..K", ".KK.", ".KK.", "K..K"], ["K.K", ".K.", ".K.", "K.K"]]],
};
function head(x, y, eyes = "open", { facing = false, flick = false } = {}) {
  const lines = facing ? FRONT : TURNED, [row, left, right] = EYES[eyes][facing ? 0 : 1], part = new Paper().write(0, 0, lines);
  if (facing) part.write(3, row, left).write(10, row, right).write(7, 12, ["KKK", ".K."]).write(7, 5, MOON).write(1, 11, ["BB"]).write(14, 11, ["BB"]);
  else part.write(4, row, left).write(11, row, right).write(8, 5, MOON).write(2, 12, ["BB"]);
  const placed = new Paper();
  // An ear flicks: its tip a pixel back.
  part.each((a, b, c) => placed.set(a + x - (flick && b < 2 && a < 6 ? 1 : 0), b + y, c));
  return placed;
}

// ---- Its legs ----

/** A leg from its top at `y`, its paw `dx` along and `up` off the ground: light, the fur beside it in shade,
 *  toes at its end. */
function leg(paper, x, y, length, far = false, dx = 0, up = 0) {
  const part = new Paper(), light = far ? "w" : "W", dark = far ? "v" : "a";
  for (let i = 0; i < length; i++) {
    const t = i / Math.max(length - 1, 1), at = Math.round(x + dx * t), row = y + i - (t > 0.5 ? up : 0);
    part.write(at, row, [light + light + dark]);
  }
  const paw = Math.round(x + dx), sole = y + length - 1 - up;
  part.set(paw + 3, sole, light).set(paw + 1, sole, "v");
  part.each((a, b) => { for (const side of [a - 1, a + 1]) if (part.get(side, b) === "." && "Wawv".includes(paper.get(side, b))) paper.set(side, b, b > y + length / 2 ? "x" : "v"); });
  return paper.lay(part);
}
/** Where a leg is in its round: how far along, and how high. */
const stepping = (t, late, wide, high) => [wide * sin(t, 1, late), Math.max(0, Math.round(high * Math.cos(TAU * (t + late))))];

// ---- What it carries ----

/** The fortune, held by its edge and swinging a little; or flat across its mouth, facing you. */
const hanging = (x, y, t) => {
  const part = new Paper(), d = Math.round(0.9 * sin(t, 2));
  ["iiiiiii", "iRRRRRi", "iiiiiii", "ikkikki", "iiiiiii", "ikikkii", "iiiiiii"].forEach((line, i) => part.write(x + (i > 3 ? d : 0), y + i, [line]));
  return outlined(part);
};
const across = (x, y) => outlined(new Paper().write(x, y, ["iiiiiiiii", "iRRRRRRRi", "iiiiiiiii", "ikkikkkii", "iiiiiiiii"]));

// ---- Poses ----

/** Onto the sheet, with its outline. */
const done = paper => new Paper().lay(outlined(paper), RIGHT, DOWN);

/** Both tails up behind it, from its hip: `t` sways them, `back` lays them back in the wind. */
function tails(paper, x, y, t, { back = 0, lift = 0 } = {}) {
  const a = sin(t), b = sin(t, 1, 0.22), at = (dx, dy) => [x - dx - back * (6 - dy) * 0.35, y + dy + back * Math.max(0, -dy) * 0.62 - lift];
  paper.lay(tail([[x, y], at(11, 3), at(15 - a, -6), at(12 - 2.2 * a, -16)], [1.3, 2.9, 3.2, 0.9], 2));
  paper.lay(tail([[x, y], at(6, 0), at(8 - b, -10), at(3 - 2.2 * b, -19)], [1.3, 2.7, 2.9, 0.9], 6));
}
/** On its four legs. `gait`: each leg's place, `[dx, up]`, far ones first, back and front; `down`: how far its
 *  body is let down; `with_`: the fortune in its mouth. */
function onFours(t, { gait = [[0, 0], [0, 0], [0, 0], [0, 0]], down = 0, nod = 0, eyes, flick, carries = false, back = 0, stretch = 0 } = {}) {
  const paper = new Paper(), [farBack, farFront, nearBack, nearFront] = gait;
  tails(paper, 5, 16 + down, t, { back });
  leg(paper, 4 - stretch, 20 + down, 8 - down, true, ...farBack);
  leg(paper, 14 + stretch, 20 + down, 8 - down, true, ...farFront);
  over(paper, puff(9.5, 17.5 + down, 8 + stretch * 0.4, 4.7 - stretch * 0.2, 11, 0.11, 3, -0.12));
  leg(paper, 2 - stretch, 18 + down, 10 - down, false, ...nearBack);
  leg(paper, 12 + stretch, 18 + down, 10 - down, false, ...nearFront);
  const y = down + nod;
  if (carries) over(paper, hanging(21 + stretch, 14 + y, t));
  over(paper, head(10 + stretch, y, eyes, { flick }));
  return paper;
}
const WALKING = [0.5, 0.75, 0, 0.25], RUNNING = [0.12, 0.62, 0, 0.5];
const walking = (t, i, more = {}) => onFours(t, { gait: WALKING.map(late => stepping(t, late, 2.4, 1.7)), nod: i % 6 > 2 ? 1 : 0, eyes: i === 9 ? "shut" : "open", ...more });
const running = (t, more = {}) => onFours(t, { gait: RUNNING.map(late => stepping(t, late, 5.4, 3.4)), nod: Math.round(1.2 * sin(t, 1, 0.2)), back: 1, stretch: Math.round(0.8 + 0.8 * sin(t, 1, 0.5)), ...more });

function sitting(t, { eyes = "open", facing = true, nod = 0, aside = 0, down = 0, carries = false } = {}) {
  const paper = new Paper(), a = sin(t), b = sin(t, 1, 0.22);
  paper.lay(tail([[11, 20], [25, 23], [29 + a, 13], [25 + 2.2 * a, 3]], [1.3, 2.9, 3.2, 0.9], 2));
  paper.lay(tail([[11, 19], [19, 20], [22 + b, 10], [18 + 2.2 * b, -1]], [1.3, 2.6, 2.8, 0.9], 6));
  const body = puff(8.5, 20.5 + down / 2, 5.2, 6.6 - down / 2, 9, 0.1, 4, -0.38).lay(smooth(4.2, 25, 3.2, 3.4, 0.1)).lay(smooth(12.8, 25, 3.2, 3.4, 0.1));
  over(paper, body);
  leg(paper, 5, 19 + down, 10 - down);
  leg(paper, 9, 19 + down, 10 - down);
  const y = 2 + nod + down;
  over(paper, head((facing ? 0 : 2) + aside, y, eyes, { facing }));
  if (carries) over(paper, across(4, 16 + y - 2));
  return paper;
}

/** Curled up, one tail over its paws and the other round its back. */
function curled(t, eyes = "down") {
  const breath = 0.6 * sin(t), paper = new Paper();
  paper.lay(tail([[24, 22], [34, 23], [33, 12], [23, 12 - breath]], [2.4, 3, 2.8, 0.9], 8));
  over(paper, puff(15, 20.5 - breath, 11, 7 + breath, 13, 0.1, 4));
  over(paper, head(0, 12, eyes, { facing: true }));
  const front = tail([[25, 21], [27, 27], [18, 27], [10, 26]], [2.4, 2.9, 2.6, 0.9], 5);
  return paper.lay(front.only((x, y) => y <= 28));
}
/** Down on its front paws, its back up and both tails going. */
function playing(t, i) {
  const paper = new Paper(), a = sin(t, 3), b = sin(t, 3, 0.2);
  paper.lay(tail([[3, 15], [-5, 13], [-7 + 2 * a, 4], [-2 + 4 * a, -3]], [1.8, 3.2, 3, 0.9], 1));
  paper.lay(tail([[4, 14], [2, 8], [4 + 2 * b, 1], [9 + 4 * b, -3]], [1.8, 3, 2.8, 0.9], 5));
  leg(paper, 6, 18, 10, true);
  over(paper, puff(6.5, 17, 6, 5, 9, 0.13, 3, -0.15));
  leg(paper, 2, 18, 10);
  over(paper, puff(13, 21, 6, 4, 9, 0.12, 6));
  over(paper, new Paper().write(13, 25, ["WWWWWWWWWWWWWW", "WWWWWWWWWWWWWW", "vWWWWWWWWWaWaW"]));
  return over(paper, head(10, 9 + (i % 6 > 2 ? 1 : 0)));
}
/** Up on its hind legs, its paws at the rope, with the paper until that's tied. */
function reaching(t, up, carries) {
  const paper = new Paper(), high = Math.round(up * 5);
  tails(paper, 6, 22, t);
  over(paper, puff(9, 21 - high / 2, 5, 6.4 + high / 2, 9, 0.1, 4, -0.2).lay(smooth(5.5, 25.4, 3.4, 2.8, 0.1)).lay(smooth(11.5, 25.4, 3.4, 2.8, 0.1)));
  leg(paper, 3, 25, 4);
  leg(paper, 10, 25, 4);
  // Both forelegs from its chest up past its chin, one pulling and then the other.
  const pull = Math.round(sin(t, 2));
  for (const [x, side, dark] of [[15, pull, "w"], [12, -pull, "a"]]) {
    const arm = new Paper();
    for (let i = 0; i <= 12; i++) arm.write(Math.round(x + i * 0.75), Math.round(17 - high - i * (0.95 + 0.06 * side)), [`WW${dark}`, `WW${dark}`]);
    over(paper, arm);
  }
  if (carries) paper.lay(outlined(new Paper().write(23, -1 - high, ["ii.ii", "iiiii", ".iRi.", ".iii.", ".iRi.", ".iii."])));
  return over(paper, head(1, 3 - high, up === 1 ? "open" : "down"));
}
/** Through the air: `rise` on its way up, or down again. */
function leaping(t, rise) {
  const paper = new Paper(), r = rise ? 1 : -1, flutter = sin(t);
  paper.lay(tail([[3, 18], [-6, 20 + r], [-13, 18 + 3 * r + flutter], [-18, 13 + 5 * r + 2 * flutter]], [1.8, 3.2, 3.2, 0.9], 2));
  paper.lay(tail([[3, 17], [-5, 14 + r], [-11, 11 + 3 * r + flutter], [-15, 5 + 5 * r + 2 * flutter]], [1.8, 3, 2.9, 0.9], 6));
  over(paper, new Paper().write(-4, 19, ["...WWWW", ".WWWWWv", "WWWWv..", "WaW...."]).write(16, rise ? 18 : 20, ["WWWWW..", "vWWWWW.", ".vvWWWW", "....WaW"]));
  over(paper, puff(9.5, 18, 8.5, 4.4, 11, 0.11, 3, -0.15));
  return over(paper, head(10, 1 - r));
}

/** Held by its scruff, here on the sheet: it hangs from there, and swings about it. */
const HOLD = [50, 60], SWING = 0.34;
const hung = t => {
  const paper = new Paper(), a = sin(t), sway = Math.round(sin(t, 1, 0.1));
  paper.lay(tail([[8, 24], [1, 27], [-3 + a, 33], [1 + a, 37]], [1.3, 2.6, 2.6, 0.9], 2)).lay(tail([[9, 24], [5, 30], [3 - a, 35], [8 - a, 38]], [1.3, 2.4, 2.4, 0.9], 6));
  over(paper, puff(10, 20, 5, 8.4, 9, 0.1, 4, -0.2));
  leg(paper, 7, 25, 7, true, sway);
  leg(paper, 11, 25, 7, false, -sway);
  leg(paper, 9, 18, 6, true, 1 + sway);
  leg(paper, 13, 18, 6, false, 1 - sway);
  return over(paper, head(6, 5));
};
const held = step => frames(10, (i, t) => turned(new Paper().lay(outlined(hung(t)), HOLD[0] - 10, HOLD[1] - 13), step * SWING, HOLD));

// ---- Everything it does ----

/** Back (0) under the hand and forward (1), twice in all the frames. */
const stroked = i => { const at = (i % (PETTED / 4)) / (PETTED / 4 - 1), back = Math.floor(i / (PETTED / 4)) % 2 === 0; return back ? 1 - at : at; };
const standing = (more = {}) => frames(12, (i, t) => done(onFours(t, { nod: i > 5 ? 1 : 0, flick: i === 8, ...more })));
const blinking = (more = {}) => frames(12, (i, t) => done(onFours(t, { nod: i > 5 ? 1 : 0, eyes: i === 4 ? "shut" : "open", ...more })));
const starting = (more = {}) => [0.33, 0.66, 1].map(part => done(onFours(0, { gait: WALKING.map(late => stepping(0, late, 2.4 * part, 0)), ...more })));
const withZs = (paper, t) => { sleepy(paper, RIGHT + 14, DOWN + 6, t); return paper; };
const carrying = { carries: true };

await writeSheet("kit", {
  stand: { ms: 170, frames: standing() },
  blink: { ms: 170, frames: blinking() },
  start: { ms: 60, frames: starting() },
  walk: { ms: 70, step: 1, frames: frames(12, (i, t) => done(walking(t, i))) },
  run: { ms: 50, step: 6, frames: frames(6, (_, t) => done(running(t))) },
  crouch: { ms: 55, frames: [1, 2, 3].map(down => done(onFours(0, { down }))) },
  rise: { ms: 90, frames: frames(2, (_, t) => done(leaping(t, true))) },
  fall: { ms: 80, frames: frames(4, (_, t) => done(leaping(t, false))) },
  land: { ms: 60, frames: [3, 3, 2, 1, 0].map((down, i) => { const paper = done(onFours(0, { down })); if (i < 4) dust(paper, RIGHT + 1, RIGHT + 18, GROUND, (i + 0.5) / 4); return paper; }) },
  ...swinging(54, held, 1),
  "sit.in": { ms: 80, frames: [done(onFours(0, { down: 2 })), done(sitting(0, { facing: false, down: 2 })), done(sitting(0, { facing: false }))] },
  sit: { ms: 110, frames: frames(24, (i, t) => done(sitting(t, { nod: i > 13 ? 1 : 0, eyes: i === 9 ? "shut" : "open" }))) },
  "play.in": { ms: 80, frames: [done(onFours(0, { down: 1 })), done(onFours(0, { down: 3 }))] },
  play: { ms: 80, frames: frames(24, (i, t) => done(playing(t, i))) },
  "sleep.in": { ms: 140, frames: [done(sitting(0, { eyes: "down" })), done(sitting(0, { eyes: "down", nod: 1 })), done(sitting(0, { eyes: "down", down: 2 })), done(curled(0, "open")), done(curled(0))] },
  sleep: { ms: 130, frames: frames(30, (_, t) => withZs(done(curled(t)), t)) },
  "sleep.out": { ms: 130, frames: [done(curled(0, "open")), done(curled(0, "open")), done(sitting(0, { eyes: "shut", down: 2 })), done(sitting(0, { eyes: "shut" })), done(sitting(0))] },
  "pat.in": { ms: 70, frames: [done(sitting(0, { facing: false })), done(sitting(0, { eyes: "shut" }))] },
  pat: { ms: 70, frames: frames(PETTED, (i, t) => done(sitting(t, { eyes: "shut", nod: 1, aside: Math.round(stroked(i) * 2 - 1) }))) },
  "dizzy.in": { ms: 80, frames: [done(onFours(0, { down: 2, eyes: "shut" })), done(sitting(0, { eyes: "dizzy", down: 1 }))] },
  dizzy: { ms: 80, frames: frames(16, (_, t) => {
    const paper = new Paper(), x = RIGHT + 8, y = DOWN + 1;
    dizzyStars(paper, x, y, t, false);
    paper.lay(done(sitting(t, { eyes: "dizzy", aside: Math.round(sin(t)), nod: Math.round(0.5 + 0.5 * sin(t, 1, 0.25)) })));
    dizzyStars(paper, x, y, t, true);
    return paper;
  }) },
  "tie.in": { ms: 80, frames: [done(onFours(0, { down: 1, carries: true })), done(reaching(0, 0, true)), done(reaching(0, 0.5, true))] },
  tie: { ms: 90, frames: frames(20, (i, t) => done(reaching(t, 1, i < 15))) },
  "tie.out": { ms: 90, frames: [done(reaching(0, 0.5, false)), done(reaching(0, 0, false)), done(onFours(0, { down: 1 }))] },
  // The same with the fortune in its mouth (characters.ts puts these in their places).
  "with.stand": { ms: 170, frames: standing(carrying) },
  "with.blink": { ms: 170, frames: blinking(carrying) },
  "with.start": { ms: 60, frames: starting(carrying) },
  "with.walk": { ms: 70, step: 1, frames: frames(12, (i, t) => done(walking(t, i, carrying))) },
  "with.run": { ms: 50, step: 6, frames: frames(6, (_, t) => done(running(t, carrying))) },
  "with.sit": { ms: 110, frames: frames(24, (i, t) => done(sitting(t, { nod: i > 13 ? 1 : 0, eyes: i === 9 ? "shut" : "open", carries: true }))) },
}, {
  "#": [0, 0, 0], W: [255, 255, 255], a: [238, 241, 252], w: [214, 221, 242], v: [180, 190, 222], x: [140, 150, 192],
  P: [250, 186, 196], B: [255, 214, 220], K: [26, 24, 44], k: [70, 66, 100], Y: [255, 208, 92], y: [214, 148, 48], R: [214, 52, 48], r: [154, 28, 40], i: [255, 238, 190],
}, { hold: HOLD });

// ---- The gate ----

/** Where on the rope a bad fortune is tied: between its strips. src/shrine/Gate.tsx has the same place. */
const TIED = 22;
/** On its stone, the rope and its paper strips swaying, the lantern lit; `wild`: how much they swing, being asked
 *  for a fortune; `slip`: how far that has come out of the box (0 to 1); `tied`: a bad one on the rope. */
function gate(t, { wild = 0, slip = 0, tied = false } = {}) {
  const paper = new Paper(), rect = (part, x, y, w, h, c) => { for (let j = 0; j < h; j++) part.write(x, y + j, [c.repeat(w)]); return part; };
  const posts = new Paper();
  for (const x of [10, 50]) {
    rect(rect(posts, x, 10, 5, 48, "R"), x + 3, 10, 2, 48, "r");
    rect(rect(posts, x - 1, 54, 7, 6, "n"), x - 1, 54, 7, 1, "b");
  }
  // The top beam turns up at its ends.
  for (let i = -37; i <= 37; i++) [..."bnRRr"].forEach((c, j) => posts.set(Math.trunc(32 + i * (j < 2 ? 1 : 0.95)), 6 - Math.round((Math.abs(i) / 37) ** 2.6 * 4) + j, c));
  rect(rect(posts, 4, 20, 57, 4, "R"), 4, 23, 57, 1, "r");
  rect(rect(posts, 29, 11, 7, 9, "n"), 30, 12, 5, 7, "Y").write(31, 13, ["kkk", ".k.", "kkk", ".k.", "kkk"]);
  const sag = at => 26 + Math.round((3 + wild * sin(t, 4)) * Math.sin(Math.PI * at));
  for (let i = 0; i <= 36; i++) posts.write(14 + i, sag(i / 36), [Math.floor(i / 2) % 2 ? "H" : "h"]).write(14 + i, sag(i / 36) + 1, [Math.floor(i / 2) % 2 ? "h" : "H"]);
  [19, 27, 35, 43].forEach((x, j) => {
    const swing = Math.round((1 + wild) * sin(t, wild ? 4 : 1, j * 0.16)), y = sag((x - 14) / 36) + 2;
    posts.write(x - 1, y, swing <= 0 ? ["WW.", ".WW", "WW."] : ["WW.", "WW.", ".WW"]);
    if (wild) posts.write(x - 1 + swing, y + 3, [swing > 0 ? ".WW" : "WW."]);
  });
  if (tied) posts.write(TIED, sag(0.24) - 1, ["i.i", "iii", ".i.", "iRi", ".i.", "iRi", ".i."]);
  rect(posts, 0, 60, 64, 3, "s");
  rect(posts, 0, 62, 64, 1, "t");
  for (let x = 3; x < 64; x += 7) posts.set(x, 61, "t");
  paper.put(posts);
  // The offering box, and the fortune coming out of it.
  const shakes = wild ? Math.round(sin(t, 5)) : 0, box = new Paper();
  if (slip) paper.put(new Paper().write(29, 51 - Math.round(slip * 9), ["iiiiiii", "iRRRRRi", "iiiiiii", "ikkikki", "iiiiiii", "ikikkii", "iiiiiii", "iiiiiii", "iiiiiii"]));
  rect(rect(box, 22, 50, 20, 2, "O"), 23, 52, 18, 6, "o");
  for (let x = 24; x < 40; x += 3) rect(box, x, 50, 1, 2, "k");
  rect(rect(box, 23, 55, 18, 1, "m"), 22, 58, 20, 1, "m");
  paper.put(new Paper().lay(box, shakes));
  const lit = Math.floor(t * 4) % 2 === 0 ? [".sLLLs.", ".sLYLs.", ".sLLLs."] : [".sLLLs.", ".sYLYs.", ".sLLLs."];
  paper.put(new Paper().write(-12, 49, ["...S...", ".SSSSS.", "SSSSSSS", ...lit, ".sssss.", "...S...", "...s...", "...S...", "...s...", ".SSSSS.", "sssssss"]).lay(new Paper(), 0, 1));
  return new Paper().lay(paper, 24, GROUND - 63);
}
const RING = 20;
await writeSheet("gate", {
  still: { ms: 130, frames: frames(24, (_, t) => gate(t)) },
  tied: { ms: 130, frames: frames(24, (_, t) => gate(t, { tied: true })) },
  // Asked: everything swings, and a fortune comes out.
  ring: { ms: 60, frames: frames(RING, (i, t) => gate(t, { wild: Math.sin(Math.PI * Math.min(1, t * 1.25)) * 1.6, slip: Math.max(0, (i - 11) / (RING - 12)) })) },
  out: { ms: 130, frames: frames(24, (_, t) => gate(t, { slip: 1 })) },
}, {
  "#": [0, 0, 0], R: [212, 58, 42], r: [164, 36, 34], n: [44, 40, 58], b: [66, 60, 82], Y: [240, 196, 92], k: [24, 22, 34], H: [226, 196, 128], h: [186, 150, 88], W: [255, 255, 255],
  i: [255, 238, 190], S: [158, 162, 178], s: [158, 162, 178], t: [122, 126, 146], O: [182, 122, 74], o: [140, 88, 54], m: [100, 60, 42], L: [255, 226, 150],
});
