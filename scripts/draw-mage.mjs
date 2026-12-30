// Draws the mage for the start screen (src/pet/mage.png and mage.json) from the one standing picture,
// mage.txt: a letter per pixel, "." for nothing. Standing, it's that picture, breathing, with the
// hair, cape and ribbons swaying; for all else the legs are drawn anew, the staff is turned, and the
// cape and hair fly. `npm run pet` after changing it or this. With "bare" it draws all of it without the
// hat, into mage-bare.png and mage-bare.json.
import {
  distance, dizzyStars, dust, ease, ellipse, frames, joint, limb, mix, Paper, paperOf, part01, PETTED, readPicture, sleepy, swinging, turned, turnedAt, writeSheet,
} from "./pet-sheet.mjs";

const COLOURS = {
  "#": [0, 0, 0], a: [33, 1, 6], b: [3, 7, 30], c: [29, 16, 18], d: [19, 17, 38], e: [39, 28, 31],
  f: [102, 1, 17], g: [36, 32, 66], h: [52, 32, 53], i: [16, 49, 71], j: [62, 50, 32], k: [136, 1, 21],
  l: [53, 54, 63], m: [133, 14, 36], n: [27, 74, 88], o: [51, 44, 95], p: [75, 46, 79], q: [88, 75, 42],
  r: [180, 1, 26], s: [204, 1, 31], t: [124, 73, 46], u: [75, 89, 90], v: [71, 59, 131], w: [35, 103, 126],
  x: [48, 121, 124], y: [45, 112, 142], z: [127, 127, 126], A: [146, 85, 155], B: [228, 171, 2], C: [73, 172, 166],
  D: [198, 128, 88], E: [142, 143, 138], F: [144, 140, 162], G: [94, 208, 156], H: [218, 140, 115], I: [175, 125, 183],
  J: [171, 169, 169], K: [109, 198, 223], L: [227, 183, 120], M: [177, 182, 205], N: [254, 184, 153], O: [208, 160, 224],
  P: [202, 200, 201], Q: [209, 207, 217], R: [255, 240, 164], S: [225, 225, 225], T: [254, 236, 208], U: [255, 255, 255],
  // The spell's light, a blush, and the book's paper in the shade.
  "$": [150, 250, 205], "%": [66, 196, 156], "!": [240, 128, 118], ":": [226, 214, 190],
};
/** Where the picture's corner is in the frame: its ground on the frame's last row, and the body, not
 *  the staff, about the middle it turns round. All below is in the picture's own pixels. */
const LEFT = 26, TOP = 18;
const GROUND = 69;

const picture = paperOf(readPicture("mage.txt"));

// ---- The parts ----

const isLeg = (x, y) => y >= 54 && x >= 14 && x <= 27;
const isStaff = (x, y) =>
  y < 14 ? x >= 29 : y === 14 ? x >= 30 : y < 20 ? x >= 34 : y < 35 ? x >= 31 : y < 40 ? x >= 36 : y < 43 ? x >= 35 : y < 47 ? x >= 34 : y < 55 ? x >= 33 : x >= 28;
const isHair = (x, y, c) => y >= 28 && x <= 13 && "tDL".includes(c);
/** The cape's loose part, behind the arm. */
const isCape = (x, y) => y >= 40 && x <= 14;

const legs = picture.only(isLeg);
const staff = picture.only((x, y) => isStaff(x, y) && !isLeg(x, y));
/** The glove round the staff, in the outline's black: over the staff wherever that goes. */
const glove = picture.only((x, y, c) => x >= 33 && x <= 37 && y >= 41 && y <= 46 && c === "#");
/** And the hand without the staff. */
const hand = glove.only((x, y) => x <= 35 && y >= 43 && y <= 45);
const hair = picture.only(isHair);
const body = picture.only((x, y, c) => !isLeg(x, y) && !isStaff(x, y) && !isHair(x, y, c));
// The cape's top edge, where the hair is over it.
body.set(12, 39, "#");
const cape = body.only(isCape);

/** The eyes and mouth, over the face: rows 26 to 31, from column 20; those looking up from higher (`FACE_ROW`). */
const SHUT = ["#HH", "HNN   N", "H##   #"];
const FACES = {
  shut: SHUT,
  happy: ["HHHHHHH", "H#NTNT#", "#N#TT#N", "       ", "  !H!  "],
  wide: ["###HHH#", "#UnTTUn", "HUGTTUG", "NUnTTUn", "   kk", "   mm"],
  pout: ["##HHHH#", "HN#TT#N", "###TT##", "!!TTT!!N", " TTTT!NN", "  N##"],
  dizzy: ["#H#HH#H#", "N#NTTN#N", "#N#TT#N#", "NTTTTHN", " mNmNm", "  mNm"],
  down: ["HHHHHHH", "###TTT#", "HnGTTTG"],
  yawn: [...SHUT, "", "   mm", "   mm"],
  up: ["###HHH#", "#MnTNTn", "HUGTTTG", "NTTTTTH"],
  upShut: ["HHHHHHH", "###HHH#", "HNNTTNN", "NTTTTTH"],
  high: ["###HHH#", "#MnTNTn", "HUGTTTG", "NTTTTTH", "NTNHTTH", "NTTTTHN", "#NTTTN#"],
  highShut: ["HHHHHHH", "###HHH#", "HNNTTNN", "NTTTTTH", "NTNHTTH", "NTTTTHN", "#NTTTN#"],
  low: ["tHttttH", "###HHH#", "#MnTNTn", "HUGTTTG", "#NTTTN#"],
  lowShut: ["tHttttH", "HHHHHHH", "###HHH#", "HNNTTNN", "#NTTTN#"],
};
const FACE_ROW = { up: 25, upShut: 25, high: 24, highShut: 24 };

const hat = body.only((x, y, c) => y >= 14 && y <= 23 && (y <= 20 || (y === 21 && c !== "R") || (y === 22 && x <= 17) || (y === 23 && x <= 15)));
/** Without the hat. */
const BARE = process.argv.includes("bare");
/** The top of the head, which the hat covers: strands from the crown, light across them. */
const crown = ellipse(21.3, 25, 8.7, 7.6, (dx, dy) => {
  const out = Math.hypot(dx, dy), strand = Math.floor((Math.atan2(dx + 0.15, -dy) + Math.PI) * 4.2) % 3;
  if (out > 0.88) return "t";
  if (out > 0.5 && out < 0.72 && dx > -0.6) return strand === 1 ? "L" : "R";
  return strand === 0 ? "t" : strand === 1 ? "L" : "D";
}).only((x, y) => y <= 24);
/** And one that never lies down, a row a line from its tip; the tip can bend `bend` pixels forward. */
const AHOGE = ["  tD", " tL ", " D  ", " tD "];
const ahogeOn = (paper, bend) => AHOGE.reduce((on, line, i) => on.write(19 + Math.round(bend * [1, 0.6, 0.2, 0][i]), 14 + i, [line]), paper);
const hatless = body.only((x, y, c) => hat.get(x, y) !== c);
/** The body with that face; without the hat its ahoge is bent by `ahoge`. */
function faced(face, ahoge = 0) {
  const paper = new Paper();
  if (BARE) paper.lay(crown).lay(hatless);
  else paper.lay(body);
  if (face) paper.write(20, FACE_ROW[face] ?? 26, FACES[face]);
  return BARE ? ahogeOn(paper, ahoge) : paper;
}

// ---- The cloth: nothing at the top of a part, all of it at its end, and the end a little behind. ----

/** How far to the side a piece of cloth is `along` its length (0 to 1): `blown` back, and swinging
 *  from where it hangs in the picture, there again every time `turn` comes round. */
const sway = (along, { blown = 0, swing = -0.7, turn, late = 1.4 }) =>
  Math.round(along * (blown + swing * (Math.sin(turn - late * along) + Math.sin(late * along))));

// ---- The legs ----

const THIGH = 9.5, SHIN = 10, ANKLE = 65;
/** Where each leg starts, under the skirt. The far one is a pixel further up. */
const LEGS = { near: { hip: [22, 45], up: 0 }, far: { hip: [23, 45], up: 1 } };
/** The picture's pump, by how far its toe points down (degrees): 0 is the picture's own, standing.
 *  Turned it's still that one and no longer: its heel stays under the leg, dark under the arch, down to
 *  the toe. The leg's end is in it too ("h" behind, "p" in front): by its "h" it's put there. */
const PUMPS = {
  // Lying on its back, toes up: the picture's, a quarter turned, its thin heel lowest.
  [-90]: ["....v", "...vv", "ppvvd", "hhvdd", "..vvv", "vv...", ".vvv."],
  [-20]: [".hp..", "vvvv.", "vdvvv", "vd..."],
  0: [".hp..", "vvv..", "vdvv.", "vddvv", ".....#"],
  20: [".hp.", "vvv.", "vdvv", "v.vv", "...v"],
  40: [".hp.", "vvv.", "vdvv", "..vv", "...v"],
  65: [".vvh", "vdvp", ".dvv", "..v."],
  90: ["vvvh", "ddvp", "vvv.", "v..."],
};
/** A foot off the ground hangs from its ankle: its toe this much further down than the leg has it. */
const HANGS_DOWN = 15;
/** The pump on a leg from that knee to that ankle. */
function pumpOf(knee, ankle, tilt) {
  const shin = (Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]) * 180) / Math.PI, turn = tilt ?? shin - 90 + HANGS_DOWN;
  return PUMPS[Object.keys(PUMPS).reduce((best, angle) => (Math.abs(angle - turn) < Math.abs(best - turn) ? angle : best))];
}

/**
 * A leg through its joints (hip, knee and ankle, or from the knee; across from a pixel's left edge,
 * down to its middle), two pixels wide whichever way it goes, dark behind and light in front as in the
 * picture. The pump at its end is turned by `tilt`; without it's off the ground, and goes with the shin.
 */
function leg(joints, tilt) {
  const g = new Paper(), [knee, ankle] = joints.slice(-2);
  let end;
  for (const [from, b] of joints.slice(1).entries()) {
    const a = joints[from], dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dy) >= Math.abs(dx)) {
      const slope = dx / dy, down = Math.sign(dy) || 1;
      // More on a row where it slants, or it would come out thin.
      const wide = Math.max(2, Math.round(1.7 * Math.hypot(1, slope)));
      for (let y = Math.round(a[1]); down * y <= down * Math.round(b[1]); y += down) {
        const x = Math.round(a[0] + slope * (y - a[1]) - wide / 2);
        for (let i = 0; i < wide; i++) g.set(x + i, y, i < wide / 2 === down > 0 ? "h" : "p");
        end = [x, y];
      }
    } else {
      const slope = dy / dx, on = Math.sign(dx), last = on > 0 ? Math.ceil(b[0]) - 1 : Math.floor(b[0]);
      const wide = Math.max(2, Math.round(1.7 * Math.hypot(1, slope)));
      for (let x = Math.floor(a[0]); on * x <= on * last; x += on) {
        const y = Math.round(a[1] + slope * (x + 0.5 - a[0]) - wide / 2 + 0.5);
        for (let i = 0; i < wide; i++) g.set(x, y + i, i < wide / 2 === on < 0 ? "h" : "p");
        end = [x, on < 0 ? y : y + wide - 1];
      }
    }
  }
  const pump = pumpOf(knee, ankle, tilt);
  const row = pump.findIndex(line => line.includes("h"));
  return g.write(end[0] - pump[row].indexOf("h"), end[1] - row, pump);
}
/** The joints of a leg whose ankle is there: how far forward of under the hip, and off the ground. */
const standingOn = (which, [forward, lift], moved, bob) => {
  const { hip, up } = LEGS[which];
  const top = [hip[0] + moved, hip[1] + bob - up], ankle = [hip[0] + moved + forward, ANKLE - lift - up];
  return [top, joint(top, ankle, THIGH, SHIN, 1), ankle];
};

// ---- A figure ----

/** The hand round the staff, what that turns about. */
const GRIP = [35.5, 44];

/**
 * The mage. `feet`: where each is (as `standingOn` has it, and how `leg` tilts it), or `limbs`: each
 * leg's joints and that tilt; a leg that's in neither isn't seen, and without both it has the picture's
 * own legs. `moved`, `bob`: how far forward and down the body is; `breath`: the shoulders a pixel
 * down; `lean`: how far forward a row is for each it's above the hips; `back`: how far back a row of the
 * head is for each it's above the neck. The staff
 * is held `lift` higher in the hand, leaning by `tilt` or turned by `swung`; or `empty`: no staff.
 * `flown`, `tossed`: how far up the cape and the hair fly, in radians; `taut`: it's held by the cape.
 * `ahoge`: how far that bends; by itself it goes a little with the hair. `hung`: all of it turned about a point, the angle and where; the legs are
 * drawn after that, or turning them would spoil the pumps, and the staff stays upright in the hand, as
 * it is on the picture.
 */
function figure({
  feet, limbs, moved = 0, bob = 0, breath = 0, lift = 0, staffBob = bob, tilt = 0, swung = 0, empty = false, turn = 0, cape: caped = {}, locks = {},
  ribbons = {}, face, lean = 0, back = 0, flown = 0, tossed = 0, taut = false, hung,
  ahoge = tossed > 0.9 ? 1 : tossed > 0.1 ? -Math.min(2, 4 * tossed) : sway(0.75, { turn, late: 1.9, ...locks }),
}) {
  const whole = new Paper(), paper = new Paper();
  const leaning = v => Math.round(lean * Math.max(0, 52 - v)) - Math.round(back * Math.max(0, 34 - v));
  const hang = part => (hung ? turned(part, ...hung) : part);
  const putLeg = which => {
    const foot = feet?.[which];
    const [joints, tilt] = foot ? [standingOn(which, foot, moved, bob), foot[2]] : limbs?.[which] ?? [];
    if (!joints) return;
    // Its joints are across from a pixel's edge, the turning is about its middle.
    const at = hung ? joints.map(([x, y]) => turnedAt([x - 0.5, y], ...hung)).map(([x, y]) => [x + 0.5, y]) : joints;
    whole.put(leg(at, tilt), () => true);
  };
  if (feet || limbs) putLeg("far");
  else whole.lay(legs);

  if (!empty) {
    const held = staff.bent((x, y) => {
      const v = y - staffBob + lift;
      // Leaning about the hand, whole rows at a time.
      let u = x - moved - leaning(GRIP[1]) - Math.round(tilt * (44 - v) / 42);
      const cloth = { turn, ...ribbons };
      if (u >= 46 && v >= 11 && v <= 22) u -= sway(part01(v, 11, 19), cloth);
      // The two by its foot, each on its own side of the pole.
      if (v >= 57 && u >= 36) u = Math.max(36, u - sway(part01(v, 57, 64), cloth));
      if (v >= 57 && v <= 63 && u <= 32) u = Math.min(32, u - sway(part01(v, 57, 63), cloth));
      return [u, v];
    });
    const grip = [GRIP[0] + moved + leaning(GRIP[1]), GRIP[1] + staffBob], [x, y] = hung ? turnedAt(grip, ...hung) : grip;
    whole.lay(swung ? turned(held, swung, grip) : held, Math.round(x - grip[0]), Math.round(y - grip[1]));
  }
  if (feet || limbs) putLeg("near");

  // Breathing out, all above the waist is a pixel lower: a row of the blouse goes.
  const above = v => (breath && v <= 37 ? v - 1 : v);
  const place = part => part.bent((x, y) => { const v = above(y - bob); return [x - moved - leaning(v), v]; });
  if (flown || taut) {
    if (taut) paper.put(tautCape);
    else paper.lay(place(turned(cape, flown, [14, 43])));
    // What was behind the cape's fold gets its edge.
    const rest = place(faced(face, ahoge).only((x, y) => !isCape(x, y)));
    paper.lay(rest);
    rest.each((x, y, c) => { if (y - bob >= 40 && filledAt(c) && paper.get(x - 1, y) === ".") paper.set(x - 1, y, "#"); });
  } else {
    paper.lay(faced(face, ahoge).bent((x, y) => {
      const v = above(y - bob);
      let u = x - moved - leaning(v);
      // The cape hangs from the shoulder: all of it swings at its far edge, nothing at the waist.
      if (v >= 41 && u < 17) u -= Math.round(part01(17 - u, 0, 7) * sway(part01(v, 41, 55), { turn, ...caped }));
      return [u, v];
    }));
  }
  paper.lay(tossed ? place(turned(hair, tossed, [13, 29])) : hair.bent((x, y) => {
    const v = above(y - bob);
    return [x - moved - leaning(v) - sway(part01(v, 28, 38), { turn, late: 2, ...locks }), v];
  }));
  paper.lay(empty ? hand : glove, moved + leaning(GRIP[1]), bob);
  return whole.lay(hang(paper));
}
const filledAt = c => c !== "." && c !== "#";
const onFrame = paper => new Paper().lay(paper, LEFT, TOP);
const shifted = (paper, dx, dy) => new Paper().lay(paper, Math.round(dx), Math.round(dy));

// ---- Standing and walking ----

const TURN = 2 * Math.PI;
/** Walking, the body is a little ahead of where it stands, so the foot it sets off from stays put. */
const AHEAD = 2;
/** How far the staff is off the ground on the way. */
const LIFT = 2;
/** On the way the cape and hair blow back and swing; the staff is held still, its ribbons too. */
const windy = { cape: { blown: -2.7, swing: 1.1 }, locks: { blown: -2.1, swing: 1 }, ribbons: { blown: -2, swing: 0 } };

/** How far a frame of the walk goes; a foot on the ground goes back as much. */
const STEP = 2;
/** The foot through the walk, from where it's put down: on its heel, then flat, then up on its toe,
 *  which stays where it was; and off the ground, brought forward. */
const WALK = [
  [6, 0, -20], [4, 0, 0], [2, 0, 0], [0, 0, 0], [-2, 0, 0], [-3, 1, 20], [-4, 1, 40],
  [-6, 3], [-5, 4], [-3, 4], [3, 2, 0], [7, 1, -20],
];
const walk = frames(WALK.length, (i, t) => {
  // Down on both feet, up over the one it's on.
  const down = f => ((f + WALK.length) % 6 < 2 ? 1 : 0);
  return figure({
    feet: { far: WALK[i], near: WALK[(i + 6) % 12] },
    moved: AHEAD, bob: down(i), staffBob: 0, lift: LIFT, turn: 2 * TURN * t, ...windy,
  });
});

const standing = (i, t, more) => figure({ breath: i >= 4 && i < 9 ? 1 : 0, turn: TURN * t, ...more });
const stand = frames(12, (i, t) => standing(i, t));
const blink = frames(12, (i, t) => standing(i, t, { face: i === 6 || i === 7 ? "shut" : undefined }));

/** From standing to the walk's first frame: the far foot, which is behind when standing, comes
 *  forward; the near one stays where it is. */
const start = [
  { far: [-6, 4], near: [-3, 0, 0] },
  { far: [2, 4, 20], near: [-4, 0, 0] },
  { far: [4, 2, 0], near: [-4, 1, 20] },
].map((feet, i) => {
  const some = ({ blown }) => ({ blown: (blown * (i + 1)) / 4 });
  return figure({ feet, moved: i, lift: i ? LIFT : 1, cape: some(windy.cape), locks: some(windy.locks), ribbons: some(windy.ribbons) });
});

// ---- Running, jumping, falling ----

const RUN_STEP = 4;
/** On the ground for four of its eight frames, then kicked up behind and brought forward. */
const RUN = [
  [6, 0, 0], [2, 0, 0], [-2, 0, 0], [-6, 2, 40], [-9, 6], [-7, 7], [6, 5, 0], [8, 3, -20],
];
const run = frames(RUN.length, (i, t) => figure({
  feet: { far: RUN[i], near: RUN[(i + 4) % 8] },
  moved: AHEAD, bob: [1, 2, 0, -1][i % 4], lift: 5, swung: 0.5, lean: 0.13, turn: 2 * TURN * t,
  flown: 0.62 + 0.12 * Math.sin(2 * TURN * t), tossed: 0.5 + 0.14 * Math.sin(2 * TURN * t - 1), ribbons: { blown: -3, swing: 0 },
}));

const crouching = (bob, more) => figure({ feet: { far: [2, 0, 0], near: [-4, 0, 0] }, bob, staffBob: 0, moved: 1, ...more });
const crouch = [crouching(2), crouching(5), crouching(4, { lean: 0.08 })];
const rise = frames(2, i => figure({
  feet: { far: [4, 8 + i, 20], near: [-5, 1, 40] }, moved: 2, lift: 6, swung: 0.22, lean: 0.06,
  cape: { blown: 1.5, swing: 0 }, locks: { blown: 2, swing: 0 }, ribbons: { blown: -1, swing: 0 }, turn: i,
}));
const fall = frames(4, (i, t) => figure({
  feet: { far: [3, 5 + (i % 2)], near: [-3, 3 - (i % 2)] }, moved: 1, lift: 4, swung: -0.12, face: "wide",
  flown: 1.15 + 0.16 * Math.sin(TURN * t), tossed: 1.25 + 0.2 * Math.sin(TURN * t - 1), ribbons: { blown: 0, swing: 1 }, turn: TURN * t,
}));
const land = [[7, "shut"], [6, "shut"], [4], [2], [1]].map(([bob, face], i) => {
  const paper = crouching(bob, { face, flown: i < 2 ? 0.7 - i * 0.4 : 0, tossed: i < 2 ? 0.6 - i * 0.3 : 0 });
  if (i < 4) dust(paper, 14, 34, GROUND, i / 4);
  return paper;
});

// ---- Picked up by the cape ----

/** What the pointer has hold of: the cape's hem, pulled up behind the head. */
const PINCH = [5, 16];
/** The cape then, tight from there to the shoulders: folds running to where it's pinched, its lining
 *  along the lower edge, and what's over the fingers. */
const tautCape = (() => {
  const part = new Paper(), root = [15, 41], length = Math.hypot(root[0] - PINCH[0], root[1] - PINCH[1]);
  const ux = (root[0] - PINCH[0]) / length, uy = (root[1] - PINCH[1]) / length;
  for (let y = PINCH[1] - 4; y < 50; y++) for (let x = PINCH[0] - 6; x < 24; x++) {
    const along = ((x - PINCH[0]) * ux + (y - PINCH[1]) * uy) / length, off = (x - PINCH[0]) * uy - (y - PINCH[1]) * ux;
    if (along < -0.14 || along > 1) continue;
    const half = along < 0 ? 1.1 - along * 14 : (1.1 + 6.6 * along ** 1.25) * Math.sqrt(1 - part01(along, 0.75, 1.15) ** 2), side = off / half;
    if (Math.abs(side) > 1) continue;
    part.set(x, y, side < -0.66 && along > 0.12 ? (along > 0.6 ? "f" : "k") : "ogovog"[Math.min(5, Math.floor((side + 0.66) * 3.6))] ?? "g");
  }
  return part;
})();
/** How it hangs, and how far it swings either way (radians). */
const HANGS = 0.2, SWING = 0.12;
const heldAt = step => frames(10, (i, t) => {
  const kick = Math.sin(TURN * t), late = Math.sin(TURN * t - 0.9), trail = -1.2 * step;
  return figure({
    feet: {
      // Right behind the near one as they cross.
      far: Math.abs(kick) > 0.1 && [-1 + trail + 4.5 * kick, Math.max(0, 3 * kick)],
      near: [trail - 4.5 * kick, 1 + Math.max(0, -3 * kick)],
    },
    lift: 4, ribbons: { swing: 0 }, face: "wide", tossed: -0.1 - 0.05 * step + 0.06 * late, turn: TURN * t, taut: true, hung: [HANGS + step * SWING, PINCH],
  });
});

// ---- Peeking from past the page's edge ----

/** Round once: how far out it leans (0 to 1), out for a good look round and back again; and its eyes. */
const PEEKS = 30;
const leansOut = i => ease(part01(i, 2, 8)) - ease(part01(i, 21, 27));
const peeksWith = i => (i === 0 || i === 13 || i === 28 ? "shut" : undefined);
/** From the side: its head first, the rest of it and its staff stay behind the edge. */
const peek = frames(PEEKS, (i, t) => figure({
  empty: true, lean: 0.04 + 0.07 * leansOut(i), face: peeksWith(i), breath: i % 10 > 4 ? 1 : 0, turn: TURN * t, locks: { blown: 2 * leansOut(i), swing: -0.6 },
}));
/** From below: straight up, as far as `bob` lets it; as little as from the side, and only every other round. */
const peekUp = frames(2 * PEEKS, (i, t) => figure({ empty: true, bob: 3 - Math.round(2 * leansOut(i)), face: peeksWith(i % PEEKS), turn: 2 * TURN * t, locks: { swing: -0.4 } }));

// ---- On the levitating staff ----

/** The staff on its side, its head in front, under someone sitting. */
const level = turned(staff, Math.PI / 2, GRIP);
const SEAT = { x: -12, y: 10 };
/** How high it floats. */
const HOVER = -7;
/** Legs over the staff, swinging by turns, `t` round once, the near one behind first; `calm`, they stay
 *  about like that. The feet are apart or one right behind the other, never half over each other. */
const dangling = (t, calm = 0) => {
  const swing = Math.cos(TURN * t);
  const shin = (x, a) => [[[23, 51], [x, 53.5], [x + SHIN * Math.sin(a), 53.5 + SHIN * Math.cos(a)]]];
  return {
    near: shin(31, mix(-0.5 * swing, -0.46 + 0.05 * swing, calm)),
    far: shin(33, mix(0.5 * swing - 0.2, 0.05 + 0.05 * swing, calm)),
  };
};
/** A shimmer under what floats. */
function shimmer(paper, t, from, to) {
  for (let i = 0; i < 7; i++) {
    const at = (t + i * 0.37) % 1, x = Math.round(mix(from, to, (i * 0.618) % 1));
    if (at < 0.75) paper.set(x, Math.round(GROUND - 1 - (1 - at) * 9), at < 0.3 ? "$" : "%");
  }
}
function seated(t, { hover = HOVER + Math.round(1.2 * Math.sin(TURN * t)), calm, more = {}, face } = {}) {
  const paper = new Paper().lay(level, SEAT.x, SEAT.y + hover);
  paper.lay(figure({ limbs: dangling(t, calm), empty: true, face, turn: TURN * t, ...more }), 0, hover);
  shimmer(paper, t, 0, 52);
  return paper;
}
const mount = [
  crouching(3),
  shifted(figure({ feet: { far: [2, 2], near: [-3, 1] }, lift: 0, swung: 0.5, locks: { blown: 1.5, swing: 0 } }), 0, -4),
  (() => {
    const paper = new Paper().lay(turned(staff, 1.05, GRIP), SEAT.x * 0.5, SEAT.y * 0.5 - 9);
    return paper.lay(figure({ feet: { far: [5, 6], near: [-1, 5] }, empty: true, tossed: 0.3 }), 0, -11);
  })(),
  seated(0, { hover: HOVER - 2 }),
  seated(0, { hover: HOVER + 1 }),
];
const sit = frames(24, (i, t) => seated((t * 2) % 1, { face: i === 9 || i === 10 ? "shut" : i > 13 && i < 21 ? "happy" : undefined, more: { breath: i % 12 > 5 ? 1 : 0 } }));

const BOOK = [
  "####...####",
  "#UUU###UUU#",
  "#U-UU:UU-U#",
  "#UUUU:U--U#",
  "#U--U:UUUU#",
  "k#UUU:UUU#k",
  ".kk##:##kk.",
  "...kk#kk...",
];
/** A page on its way over, from right to left. */
const PAGES = [
  ["......####", ".....#SSU#", ".....#SSS#", ".....#SSS#", "......#SS#"],
  ["....###", "....#S#", "....#S#", "....#S#", "....#S#", "....#S#"],
  [".####", ".#USS#", ".#SSS#", ".#SSS#", ".#SS#"],
];
const reading = (t, page, face) => {
  const paper = seated(t, { face, calm: 1 });
  const y = 33 + HOVER + Math.round(1.2 * Math.sin(TURN * t - 0.8));
  paper.write(34, y, BOOK);
  if (page !== undefined) paper.write(34, y - 1, PAGES[page]);
  return paper;
};
const read = frames(36, (i, t) => reading((t * 3) % 1, i >= 28 && i < 31 ? i - 28 : undefined, i === 14 || i === 15 ? "shut" : "down"));
/** The book comes out of a glitter. */
const glitter = (paper, x, y, t) => {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = 2 + 9 * t;
    paper.write(Math.round(x + r * Math.cos(a)) - 1, Math.round(y + r * 0.8 * Math.sin(a)) - 1, t < 0.5 && i % 2 ? [" * ", "*+*", " * "] : [" * "]);
  }
  return paper;
};
const open = [0, 0.35, 0.7].map((t, i) => glitter(i < 2 ? seated(0, { calm: (i + 1) / 3 }) : reading(0, undefined, "down"), 39, 30, t));

/** The parts that move one after another as it lies down, each turning about where it's joined on. */
const HIPS = [22, 50], NECK = [20, 34], LOCKS = [13, 29], SHOULDER = [14, 43];
const isHead = (x, y) => y <= 33;
const headOf = (face, ahoge) => faced(face === "awake" ? undefined : face, ahoge).only(isHead);
/** The body below that, breathing: the chest a pixel fuller, then the belly. */
const torsos = [0, 1, 2, 3].map(full => body.only((x, y) => !isHead(x, y) && !isCape(x, y)).lay(hand).bent((x, y) => {
  const swelled = (full & 1 && y >= 36 && y < 43) || (full & 2 && y >= 43 && y < 48);
  return [swelled && x > 22 ? x - 1 : x, y];
}));
/** On its back this is how far the body and the head have turned, and where the hips are: they're lowest,
 *  on the staff, and the head a little up. Its hair and cape hang down off that. */
const LAIN = { back: -1.35, nape: -1.4, hips: [31, 52] };
/** A leg straight out to the right, as far as the ankle: thigh, knee and calf, light in front and dark
 *  behind as in the picture. */
const STRAIGHT = paperOf([
  "pppp.............",
  "pppppppp.........",
  "ppppppppppppppppp",
  "hhhhhhhhhhhhhhhhh",
]);
/** Where the ankle is on that. */
const STRAIGHT_ANKLE = [16, 2];
/** A leg on its way there from hanging down, `t` from 0 to 1, with more and more to be seen of it. */
function stretching(hip, ankle, t) {
  const half = distance(hip, ankle) / 2, knee = joint(hip, ankle, mix(THIGH, half, t), mix(SHIN, half, t), 1);
  const calf = [mix(knee[0], ankle[0], 0.4), mix(knee[1], ankle[1], 0.4)];
  const [x, y] = ankle.map(Math.round), pump = pumpOf(knee, ankle), row = pump.findIndex(line => line.includes("h"));
  const part = limb([[...hip, mix(1, 1.5, t)], [...knee, mix(1, 1.3, t)], [...calf, mix(1, 1.1, t)], [...ankle, 1]], side => (side < -0.1 ? "h" : "p"));
  return part.write(x - pump[row].indexOf("h"), y - row, pump);
}
/**
 * On the staff, somewhere between sitting (all 0) and lying (all 1). `down`: how far the hips and the
 * staff have come; `back`, `nape`: how far the back and the head have; `near`, `far`: how far each foot
 * is on its way up onto the staff; `hair`, `cape`: how these hang, in radians; `full`: as `torsos` has it.
 */
function reclined({ down, back, nape, near, far, hair: hairs = 0, cape: capes = 0, hover = 0, full = 0, face = "shut", ahoge = 0 }) {
  const sunk = Math.round(mix(HOVER, -1, down) + hover), top = 41 + SEAT.y + sunk;
  const hips = [Math.round(mix(HIPS[0], LAIN.hips[0], down)), Math.round(mix(HIPS[1], LAIN.hips[1], down)) + sunk];
  const off = [hips[0] - HIPS[0], hips[1] - HIPS[1]];
  /** Where a joint of the upright figure is now, and a part of it turned about that. */
  const at = (point, angle, about = HIPS, by = off) => turnedAt(point, angle, about).map((v, i) => v + by[i]);
  const placed = (part, angle, joint, to) => shifted(turned(part, angle, joint), to[0] - joint[0], to[1] - joint[1]);
  const neck = at(NECK, LAIN.back * back), head = at(LOCKS, LAIN.nape * nape, NECK, [neck[0] - NECK[0], neck[1] - NECK[1]]);
  const pole = new Paper().lay(level, SEAT.x, SEAT.y + sunk);
  const strands = placed(hair, hairs, LOCKS, head), cloth = placed(cape, capes, SHOULDER, at(SHOULDER, LAIN.back * back));
  // Each foot from where it hangs, up over the staff and along it.
  const lying = (which, x, [out, up], t) => {
    const [, , sat] = dangling(0)[which][0], to = [hips[0] + out, top - up];
    if (t === 1) return shifted(STRAIGHT, to[0] - STRAIGHT_ANKLE[0], to[1] - STRAIGHT_ANKLE[1]).write(to[0], to[1] - 2, PUMPS[-90]);
    // The far one comes to lie a little over the near one, all of it.
    const [hx, hy] = at([x, 50], LAIN.back * back);
    return stretching([hx, hy - t * up], [mix(sat[0], to[0], t), mix(sat[1] + sunk, to[1], t) - 5 * Math.sin(Math.PI * t)], t);
  };
  const paper = new Paper(), behind = back > 0.55;
  if (behind) paper.lay(cloth).lay(strands);
  paper.lay(pole);
  paper.put(lying("far", 24, [23, 3], far)).put(lying("near", 23, [17, 0], near));
  if (!behind) paper.lay(cloth);
  const trunk = placed(torsos[full], LAIN.back * back, HIPS, hips);
  // Turned that far, its outline has gaps along the top.
  if (behind) paper.put(trunk);
  else paper.lay(trunk);
  paper.lay(placed(headOf(face, ahoge), LAIN.nape * nape, NECK, neck));
  return behind ? paper : paper.lay(strands);
}
/** Lying there: how its hair and cape hang, swinging a little with the staff; and it breathes. */
const HANGING = { hair: -0.25, cape: -0.45 };
const asleep = { down: 1, back: 1, nape: 1, near: 1, far: 1, ...HANGING };
const sleep = frames(30, (i, t) => {
  const swing = 0.07 * Math.sin(TURN * t - 1);
  const paper = reclined({
    ...asleep, hover: 1.2 * Math.sin(TURN * t), hair: HANGING.hair + swing, cape: HANGING.cape + swing / 2, ahoge: i >= 8 && i < 18 ? -1 : 0,
    full: (i >= 4 && i < 16 ? 1 : 0) + (i >= 6 && i < 19 ? 2 : 0),
  });
  shimmer(paper, (t * 2) % 1, -4, 56);
  sleepy(paper, 2, 22, t);
  return paper;
});
/** Sitting, it nods, yawns, and leans back: the back first and the head after it, chin down until then,
 *  a foot up and then the other. The staff gives under it, and hair and cape swing out last. */
const drowsy = [[0.04, "shut"], [0.1, "shut"], [0, "yawn"], [-0.06, "yawn"], [-0.06, "yawn"], [0, "shut"]].map(([nod, face]) =>
  reclined({ down: 0, back: Math.max(0, -nod), nape: -nod * 1.6, near: 0, far: 0, face }));
const leanBack = frames(15, i => {
  const t = (i + 1) / 15, over = (from, to) => ease(part01(t, from, to));
  const back = over(0, 0.68), nape = over(0.22, 0.82) - 0.12 * Math.sin(Math.PI * part01(t, 0, 0.45));
  const settled = part01(t, 0.6, 1), swings = Math.sin(settled * TURN) * (1 - settled);
  return reclined({
    down: over(0.05, 0.72), back, nape, near: over(0.1, 0.6), far: over(0.3, 0.8),
    hover: 2.6 * swings, hair: HANGING.hair * over(0.2, 0.7) + 0.5 * swings, cape: HANGING.cape * over(0.2, 0.7) + 0.3 * swings,
  });
});
const lieDown = [...drowsy, ...leanBack];

// ---- Dozing on the ground, against the staff ----

/** Half as wide as a leg is drawn up in front of it: at the hip, the knee, the calf and the ankle. */
const DRAWN_UP = [2.1, 1.7, 1.5, 1];
/** Such a leg from the hip to where its ankle is, the foot flat on the ground. */
function drawnUp(hip, ankle) {
  const knee = joint(hip, ankle, 11, SHIN, 1), [thigh, bend, wide, thin] = DRAWN_UP;
  const calf = [mix(knee[0], ankle[0], 0.4), mix(knee[1], ankle[1], 0.4)];
  const part = limb([[...hip, thigh], [...knee, bend], [...calf, wide], [...ankle, thin]], side => (side > 0.1 ? "h" : "p"));
  return part.only((x, y) => y <= ankle[1]).write(Math.round(ankle[0]) - 1, Math.round(ankle[1]), PUMPS[0]);
}
/** What would be in the ground lies on it. */
const grounded = part => {
  const lying = new Paper();
  part.each((x, y, c) => lying.set(x, Math.min(y, GROUND), c));
  return lying;
};
/** How far down it is when it sits on the ground. */
const SAT = 15;
/**
 * Sitting down in front of the staff, which stands by itself: `drop` lower than standing and `out`
 * (0 to 1) with its feet and cape; `nod`: how far its head has turned; `full`: as `torsos` has it.
 */
function sunkDown({ drop = SAT, out = 1, nod = 0, full = 0, face = "shut", ahoge = 0 }) {
  const hips = [Math.round(mix(HIPS[0], 19, out)), HIPS[1] + drop], off = [hips[0] - HIPS[0], drop], back = 0.08 * out;
  const at = point => turnedAt(point, back, HIPS).map((v, i) => v + off[i]);
  const placed = (part, angle, about, to) => shifted(turned(part, angle, about), to[0] - about[0], to[1] - about[1]);
  const neck = at(NECK), locks = turnedAt(LOCKS, nod, NECK).map((v, i) => v + neck[i] - NECK[i]);
  // The skirt's hem goes from the ground behind it up to its legs: nothing of it is below those.
  const low = hips[1] - 3, skirted = (x, y) => y < low || y - hips[1] <= 3 - (x - hips[0] + 3) * 0.9;
  const body = grounded(placed(torsos[full], back, HIPS, hips)).only(skirted);
  const paper = new Paper().lay(staff.only((x, y) => x > 30 || y < 57)).lay(grounded(placed(cape, 0.75 * out, SHOULDER, at(SHOULDER)))).lay(body);
  paper.put(drawnUp([hips[0] + 6, hips[1] - 3], [mix(27, 41, out), ANKLE - 1])).put(drawnUp([hips[0] + 2, hips[1] - 2], [mix(20, 34, out), ANKLE]));
  // The skirt is over where they come out of it.
  const lap = body.only((x, y) => y >= hips[1] - 8 && x + (y - hips[1] + 8) / 2 <= hips[0] + 6);
  paper.lay(lap);
  lap.each((x, y, c) => { if (c !== "#" && lap.get(x + 1, y) === "." && "hp".includes(paper.get(x + 1, y))) paper.set(x + 1, y, "#"); });
  lap.each((x, y, c) => { if (c !== "#" && y >= low) for (const [nx, ny] of [[x + 1, y], [x, y + 1]]) if (paper.get(nx, ny) === "." && ny <= Math.min(GROUND, hips[1] + 3)) paper.set(nx, ny, "#"); });
  return paper.lay(placed(hair, nod * 0.15, LOCKS, locks)).lay(placed(headOf(face, ahoge), nod, NECK, neck));
}
/** Its head against the staff. */
const RESTS = 0.34;
/** Two breaths; in the second one its head slips, and it nestles up to the staff again. */
const doze = frames(60, (i, t) => {
  const breath = i % 30;
  const paper = sunkDown({
    nod: [0.4, 0.46, 0.46, 0.38, 0.28, 0.28][Math.floor((i - 42) / 2)] ?? RESTS,
    full: (breath >= 4 && breath < 16 ? 1 : 0) + (breath >= 6 && breath < 19 ? 2 : 0),
    // It springs as the head slips and comes back.
    ahoge: [-1, -2, -1, 1, 1, 0][Math.floor((i - 42) / 2)] ?? 0,
  });
  sleepy(paper, 4, 26, (t * 2) % 1);
  return paper;
});
/** It yawns, slides down by the staff with its hand on that, puts its feet out, and nods off: once it
 *  comes to with a start, the second time it doesn't. */
const slideDown = [2, 5, 8].map(drop => crouching(drop, { face: "shut" }));
const nodOff = [
  ...["shut", "yawn", "yawn", "yawn", "yawn", "shut"].map(face => figure({ face })),
  ...slideDown,
  sunkDown({ drop: 12, out: 0.85 }), sunkDown({ drop: 16, out: 0.95 }), sunkDown({}), sunkDown({}),
  ...[0.06, 0.12, 0.2, 0.28, 0.34].map(nod => sunkDown({ nod })),
  ...[0.1, 0, 0].map(nod => sunkDown({ nod, face: "awake" })),
  ...[0, 0.05, 0.05, 0.12, 0.2, 0.28, 0.38, 0.36].map(nod => sunkDown({ nod })),
];
const wakeUp = [
  ...[0.2, 0.06].map(nod => sunkDown({ nod })), ...[0, 0, 0].map(nod => sunkDown({ nod, face: "awake" })), sunkDown({}), sunkDown({ face: "awake" }),
  sunkDown({ drop: 12, out: 0.85, face: "awake" }), crouching(7), crouching(4), crouching(1),
];

// ---- Feelings ----

/** The small cloud of someone huffing. */
const PUFF = [[" == ", "====", " == "], [" ==  ", "====~", " ==~ "], ["  ~ ", " ~~~", "  ~ "]];
const pout = frames(20, (i, t) => {
  const paper = figure({
    feet: { near: [-3, 0, 0], far: [4, 0, 0] }, face: "pout", breath: i % 10 > 4 ? 1 : 0, turn: TURN * t, lift: 0,
  });
  const huff = i % 10;
  if (huff >= 5 && huff < 8) paper.write(30 + (huff - 5) * 2, 27 - (huff - 5), PUFF[huff - 5]);
  // The cross little mark over the hat, throbbing.
  if (i % 10 < 2) paper.write(3, 5, [" s   s ", " s   s ", "ss   ss", "       ", "ss   ss", " s   s ", " s   s "]);
  else if (i % 10 < 8) paper.write(4, 6, [" s s ", "ss ss", "     ", "ss ss", " s s "]);
  return paper;
});

// ---- Something clicked, and a message of the hub's: good news, news, bad news ----

/** The mark over its hat, popping up: the blue of the staff's eye, or red. */
const mark = (paper, colour, i, last) => {
  if (i < 1 || i > last) return paper;
  return paper.write(18, i === 1 ? 5 : i === 2 ? 1 : 2, ["####", "#cc#", "#cc#", "#cc#", "#cc#", "####", "#cc#", "####"].map(row => row.replaceAll("c", colour)));
};
/** Looking at something, by how far the head goes back for it (or forward): a little hop, the mark popping up,
 *  and it looks a while, blinking once; and back in two steps. */
const LOOKS = 16;
const PERKS = [-1, 3, 5, 5, 3, -1];
const looking = (back, face, shut) => {
  const turning = part => ({ back: back * part, face: part > 0.5 ? face : undefined });
  return {
    in: PERKS.map((up, i) => {
      const more = { ...turning(i / PERKS.length), ahoge: [0, -2, -2, 1, 2, 1][i] };
      return shifted(mark(up < 0 ? crouching(1, more) : figure({ feet: { far: [3, 1, 10], near: [-4, 2, 30] }, ...more }), "K", i, LOOKS), 0, -Math.max(0, up));
    }),
    on: frames(LOOKS, (i, t) => mark(standing(i, t, { back, face: i === 9 || i === 10 ? shut : face }), "K", i + PERKS.length, PERKS.length + 7)),
    out: [turning(0.72), turning(0.33)].map(more => standing(0, 0, more)),
  };
};
const lookHigh = looking(0.27, "high", "highShut"), lookUp = looking(0.18, "up", "upShut"), lookAhead = looking(-0.1, undefined, "shut"), lookDown = looking(-0.16, "low", "lowShut");
/** Two jumps for joy, the staff up, glitter round it. */
const HOPS = [0, 0, 3, 6, 7, 6, 3, 0];
const cheer = frames(20, i => {
  const up = i < 16 ? HOPS[i % 8] : 0, down = i < 16 && i % 8 === 0 ? 3 : i % 8 === 1 || i === 16 ? 2 : 0, falls = i < 16 && i % 8 > 4;
  const paper = shifted(up ? figure({
    feet: { far: [3, 2, 20], near: [-4, 3, 40] }, lift: 5, face: "happy", turn: i, ahoge: falls ? 2 : -2,
    flown: falls ? 0.35 : 0.08, tossed: falls ? 0.4 : 0.08, ribbons: { blown: 0, swing: 1 },
  }) : crouching(down, { lift: i < 16 ? 4 : 2, face: "happy", turn: i, ahoge: i % 8 === 1 ? 1 : 0 }), 0, -up);
  if (i > 2 && i < 18) for (const [x, y, from] of [[8, 16, 0], [25, 4, 3], [46, 26, 5], [5, 38, 2]]) {
    const at = (i + from) % 8;
    if (at < 4) paper.write(x - 1, y - 1 - up, at === 1 || at === 2 ? [" * ", "*+*", " * "] : ["   ", " * ", "   "]);
  }
  return paper;
});
/** It perks up, and has a look. */
const perk = frames(18, (i, t) => mark(standing(0, t, { bob: i === 0 ? 1 : 0, staffBob: 0, face: i === 11 || i === 12 ? "shut" : undefined, ahoge: [0, -2, 2, 1, -1, 0][i] ?? 0 }), "K", i, 14));
/** It starts back, hair and cape up, and trembles a moment. */
const startled = frames(20, (i, t) => {
  const much = part01(i, 0, 2) * (1 - part01(i, 12, 18)), shiver = i > 2 && i < 9 ? i % 2 : 0;
  return mark(shifted(figure({
    feet: { far: [2, 0, 0], near: [-4, 0, 0] }, lean: -0.1 * much, lift: Math.round(3 * much), face: i < 15 ? "wide" : undefined,
    flown: 0.4 * much, tossed: 0.45 * much, turn: TURN * t,
  }), shiver, 0), "s", i, 15);
});

/** Going down on its knees, `drop` lower, without the staff: a crouch, the near heel coming up, and then
 *  on the knees with that foot on its toe behind, before the skirt; the far one is hidden by it. */
const kneeling = (drop, more) => {
  const pose = { empty: true, bob: drop, cape: { blown: -1.5 * part01(drop, 4, 12), swing: -0.5 }, ...more };
  if (drop < 8) return figure({ feet: { far: [3, 0, 0], near: drop < 5 ? [-3, 0, 0] : [-4, 1, 20] }, ...pose });
  const paper = figure({ limbs: {}, ...pose });
  return paper.put(leg([[30, GROUND - (drop < 11 ? 4 : 2)], [19, GROUND - 3.5]], 90));
};
/** The staff falling forward: turned so far, its foot on the ground and slipping back to `foot`. */
const falling = (angle, foot) => {
  const part = turned(staff, angle, [33.5, GROUND]), down = new Paper();
  // The ribbon under its head crumples on the ground.
  part.each((x, y, c) => down.set(x, Math.min(y, GROUND), c));
  return shifted(down, foot - 33.5, 0);
};
/** All the way: its foot and its head both on the ground, and where the foot is. */
const FELL = 1.35;
const FOOT = 27;
const woozy = frames(16, (i, t) => {
  const paper = new Paper().lay(falling(FELL, FOOT));
  dizzyStars(paper, 21, 21, t, false);
  paper.lay(kneeling(12, { face: "dizzy", breath: i >= 5 && i < 12 ? 1 : 0, cape: { blown: -1.5, swing: 0 }, locks: { swing: 0 } }));
  dizzyStars(paper, 21, 21, t, true);
  return paper;
});
/** Its knees give way, the staff slips out of the hand, falls and bounces once. */
const slump = [[0.06, 33, 3], [0.2, 33, 6], [0.45, 32, 9], [0.75, 31, 12], [1.12, 28, 12], [FELL, FOOT, 12], [1.24, FOOT, 12], [FELL, FOOT, 12]].map(([angle, foot, drop], i) => {
  const paper = new Paper().lay(falling(angle, foot)).lay(kneeling(drop, { face: i < 2 ? "wide" : "dizzy" }));
  if (i >= 5) dust(paper, 68, 78, GROUND, (i - 4) / 4);
  return paper;
});
/** Itself again, it has the staff fly back up into the hand. */
const recover = [[1.25, FOOT, 12], [1, 29, 11], [0.7, 30, 9], [0.35, 32, 6], [0.12, 33, 3]].map(([angle, foot, drop], i) => {
  const paper = new Paper().lay(falling(angle, foot), 0, -Math.round(5 * Math.sin((Math.PI * (i + 1)) / 6))).lay(kneeling(drop, { face: i < 2 ? "shut" : undefined }));
  shimmer(paper, i / 5, 34, 34 + 50 * Math.sin(angle));
  return paper;
});

// ---- Its head petted ----

const petted = (down, t, face, ahoge) => figure({ face, breath: down, turn: TURN * t, cape: { swing: 0 }, locks: { swing: 0 }, ahoge });
/** Its head is a pixel down under the strokes and once a round up again; the rest is still, only its ahoge
 *  wags for joy. Whoever pets it isn't drawn: that's the pointer. */
const stroked = frames(PETTED, (i, t) => petted(i < PETTED * 0.3 || i >= PETTED * 0.7 ? 1 : 0, t, "happy", Math.round(2 * Math.sin(2 * TURN * t))));
/** Its eyes close as it's touched. */
const touched = [petted(0, 0, "shut", 0), petted(1, 0, "shut", 0)];
// ---- The spell ----

/** A ring of light on the ground, runes going round in it: the half behind the mage or in front. */
function circle(paper, size, t, front) {
  const [cx, cy, rx, ry] = [24, GROUND - 1, 36 * size, 6 * size];
  const half = a => Math.sin(a) >= 0 === front;
  for (let i = 0; i < 260; i++) {
    const a = (TURN * i) / 260;
    if (!half(a)) continue;
    paper.set(Math.round(cx + rx * Math.cos(a)), Math.round(cy + ry * Math.sin(a)), "$");
    if (size > 0.5) paper.set(Math.round(cx + rx * 0.78 * Math.cos(a)), Math.round(cy + ry * 0.7 * Math.sin(a)), "%");
  }
  if (size > 0.8) for (let i = 0; i < 12; i++) {
    const a = TURN * (i / 12 + t);
    if (half(a)) paper.write(Math.round(cx + rx * 0.89 * Math.cos(a)) - 1, Math.round(cy + ry * 0.85 * Math.sin(a)), [i % 3 ? "+" : "+*+"]);
  }
}
/** Light rising out of the ring: streaks, and the crosses of a healing spell. */
function motes(paper, t, much, front) {
  for (let i = 0; i < 22; i++) {
    const a = i * 2.399, depth = Math.sin(a);
    if (depth >= 0 !== front || i / 22 >= much) continue;
    const at = (t * 2 + i * 0.271) % 1, x = Math.round(24 + 33 * Math.cos(a)), y = Math.round(GROUND - 2 + 4 * depth - at * (42 + (i % 5) * 6));
    if (i % 4 === 0) paper.write(x - 2, y - 2, at < 0.75 ? ["  $  ", "  +  ", "$+++$", "  +  ", "  $  "] : ["     ", "  %  ", " %$% ", "  %  "]);
    else for (let j = 0; j < 3 + (i % 3); j++) if (at < 0.9) paper.set(x, y + j, at > 0.65 ? "%" : j ? "$" : "+");
  }
}
const spell = frames(32, i => {
  const t = i / 32, grown = part01(i, 3, 9) * (1 - part01(i, 27, 32)), much = part01(i, 5, 12) * (1 - part01(i, 24, 30));
  const raised = Math.round(7 * part01(i, 0, 4) * (1 - part01(i, 26, 31))), up = part01(i, 6, 11) * (1 - part01(i, 24, 29));
  const wave = Math.sin(TURN * t * 4);
  const paper = new Paper();
  if (grown > 0.1) circle(paper, grown, t * 0.7, false);
  motes(paper, t, much, false);
  paper.lay(figure({
    face: i > 3 && i < 21 ? "shut" : i >= 21 && i < 31 ? "happy" : undefined, lift: raised, turn: TURN * t * 2,
    flown: up > 0.1 ? 0.55 * up + 0.08 * wave : 0, tossed: up > 0.1 ? 0.6 * up + 0.1 * Math.sin(TURN * t * 4 - 1) : 0,
  }));
  // The staff's eye lights up, then flashes.
  if (i > 4 && i < 27) {
    const eye = [40, 11 - raised], r = i >= 18 && i < 22 ? [4, 8, 11, 7][i - 18] : 2 + (i % 3 === 0 ? 1 : 0);
    paper.lay(ellipse(...eye, 2, 2, () => "+"));
    for (let j = 2; j <= r + 1; j++) for (const [dx, dy] of [[j, 0], [-j, 0], [0, j], [0, -j]]) paper.set(eye[0] + dx, eye[1] + dy, j > r - 1 ? "%" : "$");
    if (r > 5) for (let j = 2; j < r * 0.6; j++) for (const [dx, dy] of [[j, j], [-j, j], [j, -j], [-j, -j]]) paper.set(eye[0] + dx, eye[1] + dy, "$");
  }
  motes(paper, t, much, true);
  if (grown > 0.1) circle(paper, grown, t * 0.7, true);
  return paper;
});

// ---- The sheet: each clip's frames, and how long one is shown. src/pet/moves.ts plays them. ----

const clips = {
  walk: { ms: 60, step: STEP, frames: walk },
  stand: { ms: 170, frames: stand },
  blink: { ms: 170, frames: blink },
  ...Object.fromEntries(Object.entries({ look: lookUp, high: lookHigh, ahead: lookAhead, low: lookDown })
    .flatMap(([name, { in: there, on, out }]) => [[`${name}.in`, { ms: 55, frames: there }], [name, { ms: 110, frames: on }], [`${name}.out`, { ms: 80, frames: out }]])),
  start: { ms: 60, frames: start },
  run: { ms: 55, step: RUN_STEP, frames: run },
  crouch: { ms: 55, frames: crouch },
  rise: { ms: 90, frames: rise },
  fall: { ms: 80, frames: fall },
  land: { ms: 60, frames: land },
  ...swinging(54, heldAt, 1),
  peek: { ms: 110, frames: peek },
  "peek.up": { ms: 110, frames: peekUp },
  "dizzy.in": { ms: 80, frames: slump },
  dizzy: { ms: 80, frames: woozy },
  "dizzy.out": { ms: 80, frames: recover },
  pout: { ms: 110, frames: pout },
  cheer: { ms: 70, frames: cheer },
  perk: { ms: 90, frames: perk },
  startled: { ms: 75, frames: startled },
  "sit.in": { ms: 80, frames: mount },
  sit: { ms: 110, frames: sit },
  "read.in": { ms: 80, frames: [...mount, ...open] },
  read: { ms: 110, frames: read },
  "sleep.in": { ms: 80, frames: [...mount, ...lieDown] },
  sleep: { ms: 130, frames: sleep },
  // Woken, it's up sooner than it lay down.
  "sleep.out": { ms: 70, frames: [...mount, ...leanBack.filter((_, i) => i % 2 === 0)].reverse() },
  "doze.in": { ms: 90, frames: nodOff },
  doze: { ms: 130, frames: doze },
  "doze.out": { ms: 80, frames: wakeUp },
  spell: { ms: 70, frames: spell },
  "pat.in": { ms: 70, frames: touched },
  pat: { ms: 70, frames: stroked },
};
for (const clip of Object.values(clips)) clip.frames = clip.frames.map(onFrame);
await writeSheet(BARE ? "mage-bare" : "mage", clips, COLOURS, { hold: [PINCH[0] + LEFT, PINCH[1] + TOP] });
