// Draws the start screen's fox (src/pet/pet.png and pet.json) from its one standing picture, pet.txt: a
// letter per pixel, "." for nothing. Walking, each leg is cut out and posed on a few bones, the tail
// swings and the head nods; for all else the body is turned, the legs are painted, and head and tail
// go where the body takes them. The outline is drawn again round the result. `npm run pet` after
// changing it or this.
import {
  distance, dizzyStars, dust, ease, ellipse, filled, frames, joint, limb, mix, Paper, paperOf, part01, PETTED, readPicture, sleepy, swinging, turned, turnedAt, writeSheet,
} from "./pet-sheet.mjs";

const COLOURS = {
  w: [255, 255, 255], l: [165, 238, 245], m: [42, 170, 214], d: [23, 80, 136], "#": [5, 26, 66], t: [22, 223, 222],
  // The tongue.
  "!": [246, 140, 156],
};
const SIZE = 100;
/** The row the outline of its paws is on. */
const GROUND = 87;
/** How far the walk goes in a frame; a paw on the ground moves back as much. */
const STEP = 2;
/** Frames a paw is on the ground, of the walk's 12. */
const FRAMES = 12, STANCE = 8;
const REACH = (STANCE * STEP) / 2;
const TURN = 2 * Math.PI;

const picture = readPicture("pet.txt");
const drawing = paperOf(picture);

const cut = inside => drawing.only((x, y, c) => filled(c) && inside(x, y));
const fill = (part, x0, x1, y0, y1, c) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!filled(part.get(x, y))) part.set(x, y, c);
  return part;
};

// ---- The parts. The far legs go on up behind the body, so nothing opens between them. ----

/** Where the near front leg's right edge is, on each row. */
const frontEdge = y => (y < 62 ? 73 : y < 66 ? 71 : 73);
const isTail = (x, y) => x <= 35 && y <= 61 && picture[y][x] !== "d";
const isNearHind = (x, y) => y >= 54 && x >= 30 && x <= (y < 59 ? 46 : y < 66 ? 47 : 45) && !(x <= 35 && y <= 61) && !(y >= 66 && "d" === picture[y][x]) && !(y >= 67 && x >= 44);
const isNearFront = (x, y) => y >= 56 && x >= 65 && x <= frontEdge(y) && !(y >= 62 && "md".includes(picture[y][x]) && x > 69);
const isFarHind = (x, y) => y >= 60 && x >= 45 && x <= 58 && !isNearHind(x, y) && picture[y][x] !== "l" && !(x > 54 && y < 63);
const isFarFront = (x, y) => y >= 63 && x >= 72 && x <= 80 && "dm".includes(picture[y][x]) && !(y === 63 && x < 76) && !(y === 64 && x < 75);

const tail = cut(isTail);
const nearHind = cut(isNearHind);
const nearFront = cut(isNearFront);
const farHind = fill(cut(isFarHind), 48, 55, 52, 61, "d");
const farFront = fill(cut(isFarFront), 74, 79, 55, 65, "d");

/** The body without its legs and tail: the outline inside it stays (the eye, the ears). */
const body = (() => {
  const g = drawing.only((x, y) => {
    if (y >= 65 || x < 36) return false;
    if ((y >= 60 && x < 54) || (y === 64 && x > 66)) return false;
    if (y >= 56 && x < 37 + (y - 55)) return false;
    return !(y >= 63 && x >= 72 && !(y === 63 && x < 76));
  });
  // Under the near front leg, and the lines beside it: in the belly's shade.
  for (let y = 57; y <= 62; y++) for (let x = 63; x <= 76; x++) if (g.get(x, y) === "#" || (y > 58 && x < 74)) g.set(x, y, "m");
  for (let x = 65; x <= 72; x++) g.set(x, 63, "m");
  return g;
})();

// ---- Standing and walking ----

const LEGS = {
  nearHind: { part: nearHind, rest: [[43, 53], [41.5, 64], [33.5, 71], [31.5, 83.5], [34.5, 84]], foot: 39.5, phase: 0, bend: 1, hind: true },
  nearFront: { part: nearFront, rest: [[70, 54], [67.5, 65], [67, 77], [68.5, 85], [71, 85.5]], foot: 70, phase: 0.25, bend: -1 },
  farHind: { part: farHind, rest: [[51, 54], [53, 64], [47.5, 72], [51.5, 82.5], [54, 83]], foot: 48.5, phase: 0.5, bend: 1, hind: true },
  farFront: { part: farFront, rest: [[77, 54], [76, 65], [74.5, 76], [76, 83.5], [78.5, 84]], foot: 77, phase: 0.75, bend: -1 },
};

/** A leg's joints in the walk, `t` from 0 to 1. */
function walking({ rest, foot, phase, bend, hind }, t, bob) {
  const p = (t + phase) % 1, stance = STANCE / FRAMES;
  const lengths = rest.slice(1).map((j, i) => distance(rest[i], j));
  let x, lift = 0, lean, toe = 0;
  if (p < stance) {
    const s = p / stance;
    x = REACH - 2 * REACH * s;
    lean = hind ? mix(-3, 6, ease(s)) : mix(-2.5, 3, s);
    toe = hind ? Math.max(0, s - 0.75) * 1.6 : 0;
  } else {
    const s = (p - stance) / (1 - stance);
    x = mix(-REACH, REACH, ease(s));
    lift = Math.sin(Math.PI * s) * 4;
    lean = hind ? mix(6, -3, s) + Math.sin(Math.PI * s) * 2 : mix(3, -2.5, s) + Math.sin(Math.PI * s) * 2;
    toe = Math.sin(Math.PI * Math.min(1, s + 0.15)) * 0.9;
  }
  const ankle = [foot + x, rest[3][1] - lift];
  const hock = [ankle[0] + lean, ankle[1] - Math.sqrt(lengths[2] ** 2 - lean ** 2)];
  // The shoulder blade slides with the leg.
  const hip = [rest[0][0] + (x / REACH) * (hind ? 0.5 : 2), rest[0][1] + bob];
  const restToe = Math.atan2(rest[4][1] - rest[3][1], rest[4][0] - rest[3][0]) + toe;
  return [hip, joint(hip, hock, lengths[0], lengths[1], bend), hock, ankle, [ankle[0] + Math.cos(restToe) * lengths[3], ankle[1] + Math.sin(restToe) * lengths[3]]];
}

function nearest(joints, x, y) {
  let best = { off: Infinity };
  for (let i = 0; i < joints.length - 1; i++) {
    const [ax, ay] = joints[i], length = distance(joints[i], joints[i + 1]);
    const ux = (joints[i + 1][0] - ax) / length, uy = (joints[i + 1][1] - ay) / length;
    const along = (x - ax) * ux + (y - ay) * uy, side = (y - ay) * ux - (x - ax) * uy;
    const t = Math.min(1, Math.max(0, along / length));
    const off = Math.hypot(x - ax - ux * t * length, y - ay - uy * t * length);
    if (off < best.off - 1e-6) best = { off, bone: i, t: along / length, over: along < 0 ? along : along > length ? along - length : 0, side };
  }
  return best;
}

/** Only the part's largest piece: what came loose while posing goes. */
function whole(part) {
  const seen = new Set();
  let largest = [];
  part.each((x, y, c) => {
    if (!filled(c) || seen.has(`${x},${y}`)) return;
    const piece = [[x, y]];
    seen.add(`${x},${y}`);
    for (const [px, py] of piece) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = px + dx, ny = py + dy, key = `${nx},${ny}`;
      if (!filled(part.get(nx, ny)) || seen.has(key)) continue;
      seen.add(key);
      piece.push([nx, ny]);
    }
    if (piece.length > largest.length) largest = piece;
  });
  const only = new Paper();
  for (const [x, y] of largest) only.set(x, y, part.get(x, y));
  return only;
}

/** A leg's part moved from its joints in the picture to these: each pixel is looked up beside the
 *  bone it's nearest to. */
function pose({ part, rest }, joints) {
  const g = new Paper();
  // No lower than it stands: the ground.
  let ground = 0;
  part.each((x, y) => { ground = Math.max(ground, y); });
  for (let y = 0; y <= ground; y++) for (let x = 0; x < SIZE; x++) {
    const n = nearest(joints, x, y);
    // Past a bone's end only as far as a bend needs, or a straight leg's next part shows twice.
    if (n.off > 10 || Math.abs(n.over) > (n.bone === 0 || n.bone === 3 ? 6 : 2)) continue;
    const a = rest[n.bone], b = rest[n.bone + 1], length = distance(a, b);
    const ux = (b[0] - a[0]) / length, uy = (b[1] - a[1]) / length;
    const along = n.over ? (n.over < 0 ? n.over : length + n.over) : n.t * length;
    const sx = Math.round(a[0] + ux * along - uy * n.side), sy = Math.round(a[1] + uy * along + ux * n.side);
    if (Math.abs(nearest(rest, sx, sy).bone - n.bone) > 1) continue;
    const c = part.get(sx, sy);
    if (filled(c)) g.set(x, y, c);
  }
  // A pixel missing at a bend, or one sticking out.
  for (let pass = 0; pass < 2; pass++) for (let y = 1; y < SIZE - 1; y++) for (let x = 1; x < SIZE - 1; x++) {
    const around = [g.get(x - 1, y), g.get(x + 1, y), g.get(x, y - 1), g.get(x, y + 1)].filter(filled);
    if (!filled(g.get(x, y)) && around.length >= 3) g.set(x, y, around[0]);
    else if (filled(g.get(x, y)) && around.length === 0) g.set(x, y, ".");
  }
  return whole(g);
}

/** Where the tail starts. */
const DOCK = [37, 53];
/** The tail turned round where it starts, more towards its end, the tip a little behind. */
function swing(angle, tip, bob = 0) {
  const g = new Paper();
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < 40; x++) {
    const w = ease(Math.min(1, Math.max(0, (37 - x) / 26)));
    const high = ease(Math.min(1, Math.max(0, (46 - y) / 26))) * w;
    const a = -(angle * w + tip * high), dx = x - DOCK[0], dy = y - bob - DOCK[1];
    const c = tail.get(Math.round(DOCK[0] + dx * Math.cos(a) - dy * Math.sin(a)), Math.round(DOCK[1] + dx * Math.sin(a) + dy * Math.cos(a)));
    if (filled(c)) g.set(x, y, c);
  }
  // Turning leaves single pixels standing out of the edge.
  return g.only((x, y) => x >= 36 || [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([nx, ny]) => filled(g.get(nx, ny))).length >= 2);
}

/** The body, `bob` lower, and its head `nod` lower still. */
function trunk(bob, nod, blink) {
  const g = body.bent((x, y) => {
    const head = x >= 57 && y - bob < 46 ? nod : 0;
    return nod < 0 && x >= 66 && y - bob >= 46 + nod && y - bob < 46 ? [x, y - bob] : [x, y - bob - head];
  });
  if (blink) for (let y = 33; y <= 35; y++) for (let x = 82; x <= 87; x++) {
    g.set(x, y + bob + nod, (y === 35 && x >= 83) || (y === 34 && x === 82) ? "#" : "l");
  }
  return g;
}

function draw({ joints, bob = 0, nod = 0, angle = 0, tip = 0, blink = false }) {
  const paper = new Paper();
  paper.put(pose(LEGS.farHind, joints.farHind));
  paper.put(pose(LEGS.farFront, joints.farFront));
  paper.put(swing(angle, tip, bob));
  // The tail runs into the body without a line between them.
  paper.put(trunk(bob, nod, blink), (x, y) => !(x <= 37 && y - bob >= 50 && y - bob <= 54));
  paper.put(pose(LEGS.nearHind, joints.nearHind), (x, y) => y - bob >= 59);
  paper.put(pose(LEGS.nearFront, joints.nearFront), (x, y) => y - bob >= 58);
  return paper;
}

const legs = of => Object.fromEntries(Object.entries(LEGS).map(([name, leg]) => [name, of(leg)]));
const standing = legs(leg => leg.rest);

const walk = frames(FRAMES, (i, t) => {
  const turn = TURN * t;
  const bob = Math.round(0.5 + 0.5 * Math.sin(2 * turn));
  return { joints: legs(leg => walking(leg, t, bob)), bob, nod: Math.round(0.5 * Math.sin(2 * turn - 1.2)), angle: 0.09 * Math.sin(turn), tip: 0.12 * Math.sin(turn - 1) };
});
const stand = blink => frames(FRAMES, (i, t) => {
  const turn = TURN * t;
  return draw({ joints: standing, nod: i >= 4 && i < 9 ? 1 : 0, angle: 0.07 * Math.sin(turn), tip: 0.16 * (Math.sin(turn - 1) + Math.sin(1)), blink: blink && (i === 6 || i === 7) });
});
const start = [0.3, 0.6, 0.85].map(t => draw({
  joints: Object.fromEntries(Object.keys(LEGS).map(name => [name, standing[name].map((j, i) => {
    const to = walk[0].joints[name][i];
    return [mix(j[0], to[0], t), mix(j[1], to[1], t) - (LEGS[name].phase % 0.5 && i > 1 ? 2 * Math.sin(Math.PI * t) : 0)];
  })])),
}));

// ---- Any other pose ----

const head = body.only((x, y) => x >= 57 && y <= 41);
const torso = body.only((x, y, c) => y >= 42 && filled(c));
/** Where the head sits on the neck. */
const NECK = [76, 44];

/** The eye, over columns 81 to 88 from row 32. */
const FACES = {
  shut: ["llllll", ".lllll", ".#lllll", "..#####"],
  happy: ["wwllww", ".lw##wl", ".l#ww#l", ".#wwww#", "llllll"],
  wide: ["l####ll", "#wwww#l", "#ww##w#", "#wt##w#", "l####ll"],
  dizzy: ["l#www#w", "ww#w#ww", "www#www", "ww#w#ww", "l#www#w"],
};
/** The head with its ears laid back. */
const flatEared = head.bent((x, y) => (y < 27 ? [x + Math.round((27 - y) * 0.4), Math.round(27 - (27 - y) / 0.75)] : [x, y]));
/** The head with this face; `yawn`: how far its mouth is open, 0 to 1; `flat`: its ears are back. */
function headWith(face, yawn = 0, flat = false) {
  const paper = new Paper();
  if (yawn > 0.1) {
    const chin = [mix(90, 87, yawn), mix(41, 49, yawn)];
    paper.lay(limb([[80, 40, 2], [mix(90, 89, yawn), mix(40, 44, yawn), 2.5 * yawn + 0.5]], () => "d"));
    paper.put(limb([[78, 41, 1.6], [...chin, 1.3]], side => (side > 0 ? "l" : "w")));
    if (yawn > 0.5) paper.lay(limb([[82, 42, 0.8], [88, 45.5, 1]], () => "!"));
  }
  paper.lay(flat ? flatEared : head);
  return face ? paper.write(81, 32, FACES[face]) : paper;
}

/** Half the width of a leg at each joint, and its bones' lengths as in the picture. */
const BUILD = {
  hind: { wide: [6, 4.6, 2.1, 1.35, 1.35], bones: [11.2, 10.6, 12.7, 3] },
  front: { wide: [4, 2.7, 1.7, 1.35, 1.35], bones: [11.3, 12, 8.1, 2.6] },
};
const PAINT = {
  near: (side, along) => (along > 0.8 && side < -0.35 ? "l" : "w"),
  far: (side, along) => (side < -0.45 || along < 0.7 ? "d" : "m"),
};
/** Where each leg starts, on the body as in the picture. */
const HIPS = { nearHind: [43, 54], farHind: [50, 55], nearFront: [70, 54], farFront: [76, 54] };

/** A painted leg from its hip to a paw there: `lean`: how far forward the hock is of the ankle, `toe`:
 *  how far the paw points down, in radians. */
function painted(name, hip, [x, y], { lean = 0, toe = 0 } = {}) {
  const hind = name.endsWith("Hind"), { wide, bones } = BUILD[hind ? "hind" : "front"];
  const hock = [x + lean, y - Math.sqrt(Math.max(0, bones[2] ** 2 - lean ** 2))];
  const knee = joint(hip, hock, bones[0], bones[1], hind ? 1 : -1);
  const points = [hip, knee, hock, [x, y], [x + Math.cos(toe) * bones[3], y + Math.sin(toe) * bones[3]]];
  return limb(points.map(([px, py], i) => [px, py, wide[i]]), PAINT[name.startsWith("near") ? "near" : "far"]);
}

/**
 * The fox in any pose. `angle`: how far its body is turned about `about` (its front down), `move`:
 * and moved. `paws`: per leg `[x, y, { lean, toe }]`. `nose`: how the head is on the neck,
 * `{ x, y, angle, face, yawn, flat }`. `tail`: `{ turn, angle, tip }`: turned as a whole, and swung. `more`:
 * painted after the body, before the near legs.
 */
function fox({ angle = 0, about = [55, 52], move = [0, 0], paws = {}, nose = {}, tail: tailed = {}, more, before, headless = false, tailless = false }) {
  const paper = new Paper();
  const to = point => { const [x, y] = turnedAt(point, angle, about); return [x + move[0], y + move[1]]; };
  const trunkPart = new Paper().lay(angle ? turned(torso, angle, about) : torso, Math.round(move[0]), Math.round(move[1]));
  const leg = name => { if (paws[name]) { const [x, y, how] = paws[name]; return painted(name, to(HIPS[name]), [x, y], how); } };
  for (const name of ["farHind", "farFront"]) if (paws[name]) paper.put(leg(name));
  if (!tailless) {
    const dock = to(DOCK), swung = swing(tailed.angle ?? 0, tailed.tip ?? 0);
    const part = tailed.turn ? turned(swung, tailed.turn, DOCK).only((x, y, c) => filled(c)) : swung;
    paper.put(new Paper().lay(part, Math.round(dock[0] - DOCK[0]), Math.round(dock[1] - DOCK[1])));
  }
  before?.(paper);
  const [bx, by] = to([39, 53]);
  paper.put(trunkPart, (x, y) => Math.hypot(x - bx, y - by) > 4);
  more?.(paper);
  // A near leg has its line only outside the body, and round the thigh low down.
  for (const name of ["nearHind", "nearFront"]) if (paws[name]) {
    const [hx, hy] = to(HIPS[name]);
    paper.put(leg(name), (x, y) => trunkPart.get(x, y) === "." || Math.hypot(x - hx, y - hy) > 7.5);
  }
  if (!headless) {
    const [nx, ny] = to(NECK), at = [nx + (nose.x ?? 0), ny + (nose.y ?? 0)];
    const whole = headWith(nose.face, nose.yawn, nose.flat);
    // The neck between, where the head is further from the body than in the picture.
    const [sx, sy] = to([73, 49]);
    paper.put(limb([[sx, sy, 6], [at[0] - 1, at[1] - 3, 4.4]], side => (side > 0.55 ? "l" : "w")), (x, y) => trunkPart.get(x, y) === ".");
    paper.lay(nose.angle ? turned(whole, nose.angle, NECK) : whole, Math.round(at[0] - NECK[0]), Math.round(at[1] - NECK[1]));
  }
  return paper;
}

const onAllFours = (more = {}, bob = 0) => fox({
  move: [0, bob], paws: { nearHind: [31.5, 84, { lean: 2 }], farHind: [51, 83, { lean: -4 }], nearFront: [68.5, 85], farFront: [76, 84] }, ...more,
});

// ---- Running, jumping, falling ----

const RUN_STEP = 6;
/** A paw through the gallop: how far forward, off the ground, and how its lower leg leans. */
const GALLOP = [
  [9, 0, -3, 0], [3, 0, 0, 0], [-3, 0, 4, 0], [-9, 1, 8, 0.5], [-16, 6, 9, 1.2], [-11, 11, 9, 1.4], [2, 10, 3, 0.9], [11, 4, -4, 0.1],
];
const run = frames(8, i => {
  const paw = (x, late) => { const [ahead, up, lean, toe] = GALLOP[(i + late) % 8]; return [x + ahead, 84.5 - up, { lean, toe }]; };
  const turn = (TURN * (i - 1.5)) / 8;
  return fox({
    angle: -0.13 * Math.cos(turn), move: [0, [1, 2, 0, -2, -1, 1, 0, -1][i]],
    paws: { nearHind: paw(38, 0), farHind: paw(44, 1), nearFront: paw(70, 4), farFront: paw(75, 5) },
    nose: { x: Math.round(Math.cos(turn)), y: Math.round(1.4 * Math.cos(turn)) + 1 },
    tail: { turn: -0.42 + 0.1 * Math.sin(turn), angle: 0.12 * Math.sin(turn - 1), tip: 0.2 * Math.sin(turn - 2) },
  });
});

const crouch = [3, 8, 6].map((bob, i) => onAllFours({ angle: i === 2 ? -0.1 : 0.04, tail: { turn: -0.12 * (i + 1) }, nose: { y: 1 } }, bob));
const rise = frames(2, i => fox({
  angle: -0.42, move: [0, -2],
  paws: { nearHind: [24, 83 - i, { lean: 8, toe: 1.1 }], farHind: [32, 84 - i, { lean: 7, toe: 1.1 }], nearFront: [80, 63 + i, { lean: 1, toe: 1.3 }], farFront: [86, 60 + i, { lean: 1, toe: 1.3 }] },
  nose: { angle: -0.12 }, tail: { turn: -0.62, angle: 0.05 * i },
}));
const fall = frames(4, (i, t) => {
  const w = Math.sin(TURN * t);
  return fox({
    angle: 0.2, move: [0, -4],
    paws: { nearHind: [24, 74 + w, { lean: 8, toe: 1.2 }], farHind: [31, 77 - w, { lean: 8, toe: 1.2 }], nearFront: [84, 84 + w, { lean: -5, toe: 0.5 }], farFront: [90, 82 - w, { lean: -5, toe: 0.5 }] },
    nose: { face: "wide" }, tail: { turn: 0.42 + 0.08 * w, angle: 0.12 * w, tip: 0.2 * Math.sin(TURN * t - 1) },
  });
});
const land = [[9, 0.16], [8, 0.05], [5, 0], [2, 0], [1, 0]].map(([bob, angle], i) => {
  const paper = onAllFours({ angle, nose: { face: i < 2 ? "shut" : undefined, y: i < 2 ? 2 : 0 }, tail: { turn: [0.3, 0.05, -0.15, -0.05, 0][i] } }, bob);
  if (i < 4) dust(paper, 26, 82, GROUND, i / 4);
  return paper;
});

// ---- Held by the fur of its neck ----

/** What the pointer has hold of. */
const SCRUFF = [65, 22];
const heldAt = lean => frames(6, (i, t) => {
  const w = Math.sin(TURN * t), angle = -1.05 + lean, about = [71, 46], move = [SCRUFF[0] + 5 - 71, SCRUFF[1] + 5 - 46];
  const at = (x, y) => { const [px, py] = turnedAt([x, y], angle, about); return [px + move[0], py + move[1]]; };
  const [hx, hy] = at(...HIPS.nearHind), [fx, fy] = at(...HIPS.nearFront);
  return fox({
    angle, about, move,
    paws: {
      nearFront: [fx + 13 + w, fy + 19, { lean: -4, toe: 1.1 }], farFront: [fx + 18 - w, fy + 15, { lean: -4, toe: 1.1 }],
      nearHind: [hx + 9 - 1.5 * w, hy + 17 + w, { lean: -4, toe: 1 }], farHind: [hx + 15 + 1.5 * w, hy + 13 - w, { lean: -4, toe: 1 }],
    },
    nose: { face: "wide", x: 2, y: 2 + Math.round(0.6 * w) },
    tail: { turn: -0.75 + lean * 0.5, angle: 0.22 * w, tip: 0.3 * Math.sin(TURN * t - 1) },
    // The fur pulled up to a point.
    before: paper => paper.put(limb([[SCRUFF[0] + 5, SCRUFF[1] + 11, 4], [SCRUFF[0] + 1, SCRUFF[1] + 3, 1.6], [SCRUFF[0], SCRUFF[1], 0.8]], side => (side > 0.2 ? "l" : "w"))),
  });
});

// ---- Sitting ----

/** Down on its haunches, `down` from 0 to 1. */
function sitting(down, { nose, tail: tailed, before } = {}) {
  const angle = -0.66 * down, about = [72, 56];
  const [hx, hy] = turnedAt([44, 56], angle, about);
  return fox({
    angle, about, before,
    paws: {
      nearFront: [mix(68.5, 69.5, down), 85], farFront: [mix(76, 75, down), 84],
      ...(down < 0.8 ? { nearHind: [mix(31.5, 44, down), 84, { lean: mix(2, -5, down) }], farHind: [mix(51, 55, down), 83, { lean: mix(-4, -8, down) }] } : {}),
    },
    more: down < 0.8 ? undefined : paper => {
      paper.put(limb([[51, 84.6, 1.7], [61, 84.8, 1.5]], () => "m"));
      paper.put(ellipse(hx + 3, hy - 0.5, 9.5, 11.5, (dx, dy) => (dy > 0.72 || (dx < -0.72 && dy > -0.2) ? "l" : "w")), (x, y) => x > hx + 2 || y > hy + 4);
      paper.put(limb([[hx + 2, 84.6, 1.9], [hx + 13, 85, 1.5]], side => (side > 0.2 ? "l" : "w")));
    },
    nose: { x: 3 * down, y: -1 * down, ...nose }, tail: { turn: -0.12 * down, ...tailed },
  });
}
const wag = t => ({ turn: 0.1 + 0.27 * Math.sin(TURN * t), angle: 0.2 * Math.sin(TURN * t - 0.9), tip: 0.25 * Math.sin(TURN * t - 1.6) });
const sitIn = [0.35, 0.7, 1].map(down => sitting(down));
const sit = frames(24, i => sitting(1, {
  tail: wag((i % 8) / 8), nose: { face: i === 5 ? "shut" : i >= 13 && i < 21 ? "happy" : undefined, angle: i >= 13 && i < 21 ? -0.1 : 0, y: -1 + (i % 8 > 3 ? 1 : 0) },
}));

// ---- Its head petted ----

/** Sitting, its head goes with the strokes, back and forward, and down under them. */
const pat = frames(PETTED, (i, t) => {
  const stroke = TURN * t * 2;
  return sitting(1, {
    nose: { face: "happy", flat: true, x: 3 + Math.round(Math.cos(stroke)), y: Math.sin(stroke) < 0.3 ? 1 : 0, angle: 0.02 + 0.08 * Math.cos(stroke) }, tail: wag((i % 10) / 10),
  });
});

// ---- Dizzy ----

const dizzyIn = [onAllFours({ nose: { face: "dizzy", y: 3 }, tail: { turn: -0.3 } }, 5), sitting(0.6, { nose: { face: "dizzy", y: 3 } })];
const dizzy = frames(16, (i, t) => {
  const w = Math.sin(TURN * t), around = [68 + 2 * w, 21];
  const paper = new Paper();
  dizzyStars(paper, ...around, t, false);
  paper.lay(sitting(1, { nose: { face: "dizzy", x: 3 + 2 * w, y: 2 + Math.round(0.6 * Math.cos(2 * TURN * t)), angle: 0.13 * w }, tail: { turn: -0.12, tip: 0.1 * w } }));
  dizzyStars(paper, ...around, t, true);
  return paper;
});

// ---- Curled up asleep, and the stretch after ----

const shaded = (dx, dy) => (dy > 0.8 ? "m" : dy > 0.52 || dx < -0.84 ? "l" : "w");
function curled(breath, { face = "shut", settle = 1 } = {}) {
  const paper = new Paper(), top = 73 - breath * 0.5;
  // The back and haunches, the head laid on its paws, and the tail round the front of it all.
  paper.put(ellipse(47, top, 28, 14 + breath * 0.5, shaded));
  paper.put(ellipse(33, 75.5, 13, 11, (dx, dy) => (dy > 0.6 ? "l" : "w")), (x, y) => x > 34 && y < 84);
  const curl = turned(headWith(face), 0.3, NECK);
  paper.lay(curl, -9, Math.round(mix(12, 32, settle)));
  paper.put(limb([[22, 77, 4], [30, 82, 5], [46, 82.5, 5.2], [60, 81.5, 4.6], [70, 81.5, 3], [77, 80, 0.8]], (side, along) => (side < -0.5 ? "m" : side < -0.1 || along > 4.2 ? "l" : "w")));
  return paper;
}
const sleepIn = [onAllFours({ nose: { y: 3 } }, 5), sitting(0.7, { nose: { y: 6, face: "shut" } }), curled(0, { settle: 0.75 })];
const sleep = frames(30, (i, t) => {
  const paper = curled(i % 15 > 6 ? 1 : 0);
  sleepy(paper, 78, 52, t);
  return paper;
});
/** Its front paws far out, the chest down and the tail up, with a yawn. */
const stretched = (far, yawn, shiver = 0) => fox({
  angle: 0.36 * far, about: [42, 56], move: [-3 * far, 0],
  paws: {
    nearHind: [31.5 - 2 * far, 84, { lean: 2 }], farHind: [47 - 2 * far, 83, { lean: -3 }],
    nearFront: [mix(68.5, 85, far) + shiver, 84.5, { lean: mix(0, -7.6, far) }], farFront: [mix(76, 90, far) + shiver, 83.5, { lean: mix(0, -7.6, far) }],
  },
  nose: { y: -3 * far, x: 1 * far, angle: -0.42 * yawn, face: yawn > 0.2 || far > 0.8 ? "shut" : undefined, yawn },
  tail: { turn: 0.3 * far, angle: 0.2 * far, tip: 0.2 * shiver },
});
const stretch = [
  curled(1, { face: undefined }), curled(0, { face: "shut", settle: 0.85 }), sitting(0.6, { nose: { face: "shut", y: 3 } }),
  stretched(0.3, 0), stretched(0.7, 0.2), stretched(1, 0.5), stretched(1, 0.9), stretched(1, 1, 1), stretched(1, 1), stretched(1, 1, 1), stretched(1, 1), stretched(1, 0.7),
  stretched(1, 0.3), stretched(0.7, 0), stretched(0.3, 0),
];

// ---- Into the snow ----

/** A pile of snow, `high` of its height; `lump`: a bulge where something is about to come out. */
function pile(high, lump = 0) {
  const snow = new Paper(), h = 27 * high, colour = (dx, dy) => (dy > -0.12 ? "l" : "w");
  if (high < 0.05) return snow;
  for (const [x, rx, ry] of [[62, 34, 1], [44, 20, 0.62], [80, 19, 0.66], [57, 18, 1.18 + lump], [70, 15, 1.08]]) {
    snow.lay(ellipse(x, GROUND - 1, rx * (0.5 + 0.5 * high), h * ry, colour).only((px, py) => py < GROUND));
  }
  // White on top, blue in the folds and at the foot.
  const shades = snow.bent((x, y) => [x, y]);
  snow.each((x, y) => {
    const deep = [4, 9].filter(d => shades.get(x, y - d) !== ".").length;
    shades.set(x, y, y > GROUND - 3 ? "m" : y > GROUND - 7 || (deep === 2 && (x * 31 + y * y * 17) % 37 < 2) ? "l" : "w");
  });
  return shades;
}
/** Snow thrown up from (x, y), `t` from 0 to 1. */
function spray(paper, x, y, t, much = 14, wide = 34) {
  for (let i = 0; i < much; i++) {
    const a = -Math.PI * (0.12 + (0.76 * ((i * 0.618) % 1))), speed = 0.6 + ((i * 0.37) % 0.6);
    const px = Math.round(x + Math.cos(a) * wide * speed * t * 1.5), py = Math.round(y + Math.sin(a) * 40 * speed * t + 44 * t * t);
    if (py >= GROUND || t >= 1) continue;
    if (i % 3) paper.write(px, py, t < 0.6 ? ["w=", "=~"] : ["="]);
    else paper.write(px - 1, py - 1, t < 0.7 ? [" = ", "=w=", " = "] : ["w"]);
  }
}
const airborne = (angle, up, tailed, x = 0) => fox({
  angle, move: [x, -up],
  paws: (() => {
    const at = (px, py) => { const [ax, ay] = turnedAt([px, py], angle, [55, 52]); return [ax + x, ay - up]; };
    const paw = (px, py, toe) => [...at(px, py), { lean: 6 * Math.sin(angle), toe }];
    return { nearHind: paw(28, 76, 1.2 + angle), farHind: paw(36, 79, 1.2 + angle), nearFront: paw(84, 74, 0.6 + angle), farFront: paw(90, 70, 0.6 + angle) };
  })(),
  nose: { angle: angle * 0.8 }, tail: { turn: tailed },
});
/** In front of the fox: the pile, over what's gone into it. */
const behindPile = (inside, high, lump) => new Paper().lay(inside.only((x, y) => y < GROUND)).put(pile(high, lump));
const upright = (part, x, y) => new Paper().lay(part, x, y);
/** The tail standing out of the pile, wiggling, and now and then the hind paws. */
function buried(t, { kick = 0, deep = 0 } = {}) {
  const w = Math.sin(TURN * t * 3), inside = new Paper();
  const swung = turned(swing(0.24 * w, 0.4 * Math.sin(TURN * t * 3 - 1)), 0.75 + 0.2 * w, DOCK).only((x, y, c) => filled(c));
  if (kick) for (const [x, side, c] of [[72, 1, "far"], [66, -1, "near"]]) {
    inside.put(limb([[x, 66, 2.4], [x + 2 + side * w, 57 - kick * 4, 1.7], [x + 5 + side * 2 * w, 54 - kick * 4, 1.5]], PAINT[c]));
  }
  inside.put(upright(swung, 62 - DOCK[0], 64 + deep - DOCK[1]));
  return behindPile(inside, 1);
}
const dive = [
  // The snow falls into a pile behind it; it looks, crouches, and leaps.
  ...[0.15, 0.45, 0.8, 1].map((high, i) => {
    const paper = new Paper().put(pile(high));
    for (let j = 0; j < 9; j++) paper.write(30 + ((j * 23 + i * 7) % 66), 6 + ((j * 17 + i * 21) % 60), j % 2 ? ["="] : [" = ", "=w=", " = "]);
    return paper.lay(draw({ joints: standing, nod: i > 1 ? 1 : 0 }));
  }),
  ...[4, 8].map(bob => new Paper().put(pile(1)).lay(onAllFours({ tail: { turn: -0.2 }, nose: { face: "happy" } }, bob))),
  ...[[-0.45, 10, -0.5], [-0.25, 24, -0.4], [0.35, 27, 0]].map(([angle, up, tailed]) => new Paper().put(pile(1)).lay(airborne(angle, up, tailed))),
  behindPile(airborne(0.85, 18, 0.3, -10), 1),
  behindPile(airborne(1.25, 2, 0.4, -13), 1),
  ...[0.12, 0.32, 0.52, 0.72, 0.9].map((t, i) => { const paper = i ? buried(0, { kick: i < 3 ? 1 : 0, deep: Math.max(0, 2 - i) }) : behindPile(airborne(1.4, -14, 0.5, -12), 1); spray(paper, 62, 58, t, 20); return paper; }),
];
const wiggle = frames(24, (i, t) => {
  const paper = buried(t, { kick: i >= 14 && i < 20 ? 1 : 0 });
  if (i % 8 < 5) spray(paper, 60, 58, (i % 8) / 6 + 0.1, 5, 14);
  return paper;
});
/** Up with its head, out, and the snow shaken off. */
const peeking = (up, face) => {
  const inside = new Paper().put(limb([[57, 82, 11], [60, 70 - up * 0.4, 9], [63, 64 - up, 5.5]], side => (side > 0.6 ? "l" : side < -0.75 ? "l" : "w")));
  return behindPile(inside.lay(headWith(face), -13, 24 - up), 1);
};
const shaking = i => {
  const w = [-1, 1][i % 2], paper = new Paper().put(pile(Math.max(0, 0.32 - i * 0.05)));
  const wet = draw({ joints: standing, angle: 0.22 * w, tip: 0.35 * w });
  // The body rolls: its back one way, the belly the other.
  paper.lay(wet.bent((x, y) => [y > 72 ? x : x - Math.round(w * 1.7 * Math.cos((y - 20) / 13)), y]));
  for (let j = 0; j < 16; j++) {
    const a = j * 2.4 + i, r = 14 + ((i * 9 + j * 13) % 34);
    const x = Math.round(56 + r * 1.35 * Math.cos(a)), y = Math.round(46 + r * 0.95 * Math.sin(a));
    if (y < GROUND - 1) paper.write(x, y, j % 3 ? ["w=", "=~"] : ["="]);
  }
  return paper;
};
const shake = [
  behindPile(new Paper(), 1, 0.25), peeking(2, "shut"), peeking(12, "wide"), peeking(15, "wide"), peeking(15, "wide"), peeking(15, "happy"), peeking(14, "happy"), peeking(8, "shut"),
  (() => { const paper = behindPile(airborne(-0.3, 14, -0.4), 0.8); spray(paper, 62, 66, 0.35, 18); return paper; })(),
  (() => { const paper = behindPile(onAllFours({}, 5), 0.42); spray(paper, 62, 70, 0.6, 18); return paper; })(),
  ...frames(9, shaking),
];

// ---- The sheet: each clip's frames, and how long one is shown. src/pet/moves.ts plays them. ----

await writeSheet("pet", {
  walk: { ms: 60, step: STEP, frames: walk.map(draw) },
  stand: { ms: 170, frames: stand(false) },
  blink: { ms: 170, frames: stand(true) },
  start: { ms: 60, frames: start },
  run: { ms: 50, step: RUN_STEP, frames: run },
  crouch: { ms: 55, frames: crouch },
  rise: { ms: 90, frames: rise },
  fall: { ms: 80, frames: fall },
  land: { ms: 60, frames: land },
  ...swinging(100, step => heldAt(step * 0.1), 4),
  "dizzy.in": { ms: 80, frames: dizzyIn },
  dizzy: { ms: 80, frames: dizzy },
  "sit.in": { ms: 80, frames: sitIn },
  sit: { ms: 70, frames: sit },
  "pat.in": { ms: 80, frames: [...sitIn, sitting(1, { nose: { face: "shut", flat: true, y: 1 } })] },
  pat: { ms: 70, frames: pat },
  "sleep.in": { ms: 140, frames: sleepIn },
  sleep: { ms: 130, frames: sleep },
  "sleep.out": { ms: 130, frames: stretch },
  "dive.in": { ms: 75, frames: dive },
  dive: { ms: 65, frames: wiggle },
  "dive.out": { ms: 80, frames: shake },
}, COLOURS, { hold: SCRUFF });
