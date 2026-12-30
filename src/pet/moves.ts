// What the pet does, one frame at a time, without the page: Pet.tsx draws the result. Lengths are in
// the picture's own pixels, heights from the ground up.

/** Frames of the sheet, played one after another, each this long; `step`: how far the pet goes in one. */
export interface Clip { ms: number; step?: number; cells: number[] }
/** A part of it on its picture, facing right: heights from what it stands on. */
export interface Part { from: number; to: number; low: number; high: number }
/** Something the pet does for a while where it stands: its clip goes round `rounds` times, after
 *  `<id>.in` and before `<id>.out` (or the first backwards), where the sheet has them. */
export interface Act {
  id: string;
  name: string;
  /** The least and most rounds. */
  rounds: [number, number];
  /** How often by itself, against the others; none: only when something makes it. */
  often?: number;
  /** It's an answer to a tap: on that part of it, or anywhere no other answer is for. */
  answer?: true | Part;
  /** Its legs hang down over the edge of what it's on: only on a card, off its corners. */
  edge?: boolean;
  /** By itself only when nothing has happened for a while. */
  bored?: boolean;
  /** Goes on to its end, whatever happens but being picked up. */
  whole?: boolean;
  /** It's petted: for as long as the pointer strokes it or a finger stays on it, and that at least once
   *  through. A round of it is four strokes long, back and forward twice. */
  petted?: boolean;
  /** It's asleep: when it's been quiet, one of these, until it's touched. */
  asleep?: boolean;
}
interface Spare { behind: number; ahead: number }
/** What the pet's behaviour takes from its character (characters.ts). */
export interface Mover {
  clips: Record<string, Clip>;
  acts: Act[];
  /** Where it's picked up, on its picture. */
  hold: number[];
  /** The empty columns of its body, behind it and ahead of it: those may be past the page's edges, so
   *  that it gets to them itself. */
  spare: Spare;
  /** Peeking from past an edge (its clips `peek`, from the side, and `peek.up`): at a side it's cut off
   *  this far along its picture, and from below this high. Without it, it doesn't. */
  peeks?: { from: number; low: number };
  /** Where its head is, standing or petted. */
  head: Part;
  /** What it does poked too often, or dropped from high up. */
  cross?: string;
  /** What it does on its way to another surface, through the air; without it, it leaps there. */
  flies?: string;
  /** What it does to look at something, by how high that is from its head: from that many degrees up (0: level,
   *  -90: right under it), the highest first. */
  looks?: { does: string; from: number }[];
  /** What it does when something on the page is clicked, short ones; without them, its answers to a tap. */
  notices?: string[];
  /** What it does once it's up from its sleep. */
  wakes?: string;
  /** What it does one after another on a card that needs seeing to, or under one. */
  alerts?: { on: string[]; under: string[] };
  /** What it does when the hub shows a message, by its kind. */
  told?: Record<News, string>;
}

/** The pet itself on its picture; the sheet's frames have more round it (size.ts). */
export const BODY = { width: 100, height: 80 };
/** The empty rows of its body above the pet: that much of it may be past the top. */
export const ABOVE = 8;

/** A surface to stand on: between these places, this high. */
export interface Floor { from: number; to: number; height: number }
/** Where the pet lives: how far right its body can be and how high it can be held, but for what's empty of
 *  it (Mover's `spare`), and what it can land on besides the ground; and where the mouse is, while it's
 *  there. */
export interface Place {
  room: number; ceiling: number; floors?: Floor[]; mouse?: number;
  /** The part of the ground it may go about on, when that's not all of it. */
  ground?: { from: number; to: number };
  /** It stays on the surface it's on (a dialog's edge), and doesn't go to another by itself. */
  kept?: boolean;
  /** Where one works: it does less by itself, never runs, and stays longer where it's put. */
  quiet?: boolean;
}
/** The kinds of the hub's messages (ToastType). */
export type News = "info" | "success" | "warning" | "error";
/** The edges it can peek from. */
export type Side = "left" | "right" | "top" | "bottom";

/** Somewhere to be: its body's left edge there, and how high that surface is. */
interface Spot { x: number; y: number }

const START_FRAMES = 3;
/** Rounds of the standing frames, about 2 s each: between walks, and after it was told to stay. */
const REST_ROUNDS = [1, 4];
/** It runs to places further than this many strides of its walk. */
const FAR = 7;
/** How often it goes to another surface, by itself, rather than anything else. */
const ROAMS = 0.22;
/** And on something too small to walk about on; from one thing above the ground it rather goes on to
 *  another. */
const LEAVES = 0.5, ONWARD = 0.7;
/** How often it takes a nap up there, not touched for this long. */
const NAPS = 0.15, NAP_CALM_MS = 20_000;
/** How often it looks round to the mouse, with its back to it, rather than anything else. */
const LOOKS = 0.15;
/** Without flying, it leaps no further than this to the side: to what's further away it goes down, and
 *  over the ground. */
const LEAP = 260;
/** It walks this near to under or over where it leaps to, and leaps this much higher than it has to. */
const NEAR = 60, OVER = 14;
/** Flying to another surface: how fast (pixels per ms), and the least and most time it takes. */
const FLIES = 0.17, FLIGHT_MS = [900, 2600], ARC = 10;
/** Nothing has happened for this long: it's bored. */
const BORED_MS = 30_000;
/** Not touched for this long, it may fall asleep. */
const CALM_MS = 3 * 60_000;
/** Petted for this long without a break, it nods off. */
export const SOOTHED_MS = 4000;
/** Pokes closer together than this add up, and this many are too many. */
const POKE_MS = 2500, POKES = 3;
/** Pixels per ms², and how fast it jumps. */
const GRAVITY = 0.0012, JUMP = 0.27;
/** A frame of flying through the air, or of swinging in the hand. */
const AIR_MS = 16;
/** Dropped from higher than this, or shaken this often, it's dizzy. */
const HIGH = 150, SHAKES = 5;
/** Faster than this a drag is one way or the other (pixels per ms); turned round at the second, it's a shake. */
const DRAGS = 0.08, SHAKE_SPEED = 0.25;
/** The speed of a drag that swings it all the way. */
const SWING_SPEED = 0.25;
/** Steps of its swing in the hand on its sheet, either way (scripts/pet-sheet.mjs). */
const swings = ({ clips }: Mover) => Object.keys(clips).filter(name => name.startsWith("held.back")).length;
/** The swing's own time (per ms, a round of it about half a second), and how soon it settles (0 to 1). */
const SPRING = 0.012, SETTLES = 0.45;
/** The drag's speed fades with the pointer still: half of it gone in this long (ms). */
const FADES = 70;
/** A stroke may go this far past its head. */
const BESIDE = 12;
/** Sitting on an edge, it takes this much of that either side of its middle; and this far down its legs hang. */
const SEAT = 16, HANG = 20;
/** How fast it comes in from past the edge, falling. */
const COMES_IN = 0.12;
/** Let go with the pointer this near an edge, or with this much of it past a side, it's put away there; or flicked to a side at this speed, from the part of the page (0 to 1) next to that. */
const RIM = 4, OUT = 16, FLICK = 0.5, FLICKED_FROM = 0.35;
/** The hand lower than this, it goes below the ground: this much for each it's lower. */
const LOW = 12, SINKS = 2.5;
/** As high as it jumps in a hurry, instead of flying. */
const JUMPS_UP = 75;
/** How fast it goes past the edge it's put away at; and on its staff, with the least and most time that takes. */
const SLIDES = 0.3, FLIES_OFF = 0.3, OFF_MS = [500, 1200];
/** Coming in from there to peek, it goes this much of what's left in a ms, and no slower than the second. */
const EASES = 0.007, EASES_LEAST = 0.02;
/** Peeking (scripts/draw-mage.mjs, `leansOut`): it leans out from the first of these frames to the second, and back
 *  from the third to the last, in rounds of so many. */
const LEANS = [2, 8, 21, 27], PEEKS = 30;
/** Something clicked: how often it looks there, and how often it runs there; else it does something. */
const LOOKS_THERE = 0.55, GOES = 0.15;
/** Rounds of standing where one works, after it was put down. */
const PUT_ROUNDS = 8;
/** The fastest it can be thrown. */
const THROW = 0.45;
/** Pushed aside: how far it goes, on the same height, and how fast it leaves the ground. */
const PUSHED = 120, PUSHED_UP = 0.2;

export interface Pet {
  /** Its body's left edge, and how high it is off the ground. */
  x: number;
  y: number;
  /** 1 to the right, -1 to the left. */
  facing: 1 | -1;
  doing: "stand" | "start" | "walk" | "run" | "stop" | "crouch" | "air" | "land" | "held" | "act" | "fly" | "peek";
  frame: number;
  /** Peeking: from there; or flying off to. On its way there `target` is 1 past the edge, and 0 back in from that. */
  peeking: Side | null;
  /** Where it's going; null to stand. */
  target: number | null;
  /** Where it's going on another surface. */
  goal: Spot | null;
  /** Where it was sent while in the air (as goTo has it): it goes once it's down. */
  sent: { x: number; height: number } | null;
  /** On its way there through the air: from where, and how long it takes and has been. */
  trip: (Spot & { ms: number; at: number }) | null;
  hurry: boolean;
  /** Rounds of standing left before it does something by itself. */
  rest: number;
  act: { id: string; part: "in" | "on" | "out"; rounds: number } | null;
  /** What it does next, once it can. */
  wish: string[];
  /** How fast it moves through the air or in the hand, in pixels per ms. */
  vx: number;
  vy: number;
  /** In the hand: how far it swings, from -1 (ahead) to 1 (back), and how fast (per ms). */
  swing: number;
  swinging: number;
  /** The pointer is petting it. */
  petting: boolean;
  /** The frame of being petted that has its head under the hand; null: that goes by the clock. */
  hand: number | null;
  /** How long it has been petted without a break. */
  soothed: number;
  /** The highest it has been since it left the ground. */
  peak: number;
  shakes: number;
  /** Since it was last touched, and its recent pokes. */
  calm: number;
  pokes: number;
  /** Its last answer to a tap: the next one is another, if it has any. */
  answered: string | null;
  /** The way it turns for what it does next, when that's for something over there. */
  towards: 1 | -1 | null;
  /** It was pushed out of the way, and hasn't gone anywhere by itself since. */
  pushed: boolean;
}

/** That place, or the nearest its body can be, facing that way; or whichever way it turns there. */
export function within(x: number, { room }: Place, { behind, ahead }: Spare, facing?: 1 | -1) {
  const either = Math.min(behind, ahead), [left, right] = facing === 1 ? [behind, ahead] : facing === -1 ? [ahead, behind] : [either, either];
  // In less room than it's wide, what's empty of it is past both sides.
  return Math.min(Math.max(room, -left - right) + right, Math.max(-left, x));
}
const between = ([least, most]: number[], random: () => number) => least + Math.floor(random() * (most - least + 1));

export const standingAt = (x: number): Pet => ({
  x, y: 0, facing: 1, doing: "stand", frame: 0, peeking: null, target: null, goal: null, sent: null, trip: null, hurry: false, rest: REST_ROUNDS[0], act: null, wish: [],
  vx: 0, vy: 0, swing: 0, swinging: 0, petting: false, hand: null, soothed: 0, peak: 0, shakes: 0, calm: 0, pokes: 0, answered: null, towards: null, pushed: false,
});

/** The highest thing under it to stand on. */
export const floorUnder = ({ floors = [] }: Place, x: number, y: number) =>
  floors.reduce((best, { from, to, height }) => {
    const middle = x + BODY.width / 2;
    return middle >= from && middle <= to && height <= y && height > best ? height : best;
  }, 0);

/** Everything to stand on: the ground, and what's above it, where there's room on that. */
const surfaces = ({ room, floors = [] }: Place): Floor[] => [{ from: 0, to: room + BODY.width, height: 0 }, ...floors.filter(({ from, to }) => to >= from)];
/** How high the page's top is. */
const topOf = ({ ceiling }: Place) => ceiling + BODY.height - ABOVE;
/** The surface there, that high; the ground when there's none. */
const surfaceAt = (place: Place, x: number, height: number) => {
  const all = surfaces(place), middle = x + BODY.width / 2;
  return all.find(({ from, to, height: h }) => h === height && middle >= from && middle <= to) ?? all[0];
};
/** Where its left edge can be, for its middle to be on that surface. */
const reach = (place: Place, { from, to, height }: Floor, who: Mover): [number, number] =>
  height ? [within(from - BODY.width / 2, place, who.spare), within(to - BODY.width / 2, place, who.spare)] : [
    within((place.ground?.from ?? -Infinity) - Math.min(who.spare.behind, who.spare.ahead), place, who.spare),
    within((place.ground?.to ?? Infinity) - BODY.width + Math.min(who.spare.behind, who.spare.ahead), place, who.spare),
  ];

/** One round of the walk or run. The pet only stops or turns at the end of one, where its legs are as
 *  in the frames from standing to walking. */
export const stride = (who: Mover, gait: "walk" | "run") => (who.clips[gait].step ?? 0) * who.clips[gait].cells.length;

/** Which way to go to the target, or 0 when it's as near as whole strides get. */
function way({ x, target }: Pet, [least, most]: [number, number], step: number): 1 | -1 | 0 {
  if (target === null) return 0;
  const left = Math.max(least, Math.min(most, target)) - x;
  if (Math.abs(left) <= step / 2) return 0;
  const side = left > 0 ? 1 : -1;
  const next = x + side * step;
  // Not past the end it goes to; it may still be on its way in.
  return (side > 0 ? next > most : next < least) ? 0 : side;
}

/** Somewhere else to go on what it stands on: at least a few strides away where there's room for it. */
function elsewhere(x: number, [least, most]: [number, number], step: number, random: () => number) {
  const away = Math.min(step * 3, (most - least) / 2);
  const before = Math.max(0, x - least - away), after = Math.max(0, most - x - away);
  const at = random() * (before + after);
  return at < before ? least + at : x + away + at - before;
}

const standing = (pet: Pet, rest: number): Pet => ({ ...pet, doing: "stand", frame: 0, act: null, rest });
const isSleep = (id: string | undefined, who: Mover) => who.acts.some(a => a.asleep && a.id === id);
const isPetted = (id: string | undefined, who: Mover) => who.acts.some(a => a.petted && a.id === id);
const begin = (pet: Pet, who: Mover, id: string, random: () => number): Pet => {
  const act = who.acts.find(a => a.id === id);
  if (!act) return standing(pet, REST_ROUNDS[0]);
  // Asleep it faces right, or its Z's would be the wrong way round.
  const facing = act.asleep ? 1 : pet.towards ?? pet.facing;
  return { ...pet, facing, towards: null, doing: "act", frame: 0, act: { id, part: who.clips[`${id}.in`] ? "in" : "on", rounds: between(act.rounds, random) } };
};
/** One of its ways to sleep. */
const aSleep = (who: Mover, random: () => number) => {
  const ways = who.acts.filter(a => a.asleep);
  return ways[Math.floor(random() * ways.length)].id;
};
const fallAsleep = (pet: Pet, who: Mover, random: () => number): Pet => begin({ ...pet, calm: 0 }, who, aSleep(who, random), random);
/** Done with what it did: on to what it does next, or it stands (and goes where it was sent first). Up from
 *  its sleep with nothing else to do, it stretches. */
const after = (pet: Pet, who: Mover, random: () => number): Pet =>
  !pet.wish.length && !pet.goal && pet.target === null && who.wakes && isSleep(pet.act?.id, who) ? begin(pet, who, who.wakes, random) :
  pet.wish.length && !pet.goal ? begin({ ...pet, wish: pet.wish.slice(1) }, who, pet.wish[0], random) : standing(pet, pet.pushed ? PUT_ROUNDS : between(REST_ROUNDS, random));
const hop = (pet: Pet): Pet => ({ ...pet, doing: "crouch", frame: 0 });
const falling = (pet: Pet): Pet => ({ ...pet, doing: "air", frame: 0, vx: 0, vy: 0, peak: pet.y, goal: null, trip: null });
/** Off to its goal on another surface. */
function depart(pet: Pet, who: Mover): Pet {
  const { x, y } = pet, goal = pet.goal!, away = goal.x - x;
  const off: Pet = { ...pet, target: null, facing: Math.abs(away) < 4 ? pet.facing : away > 0 ? 1 : -1 };
  // With something to react to there, it just jumps when that's low enough.
  if (!who.flies || (pet.wish.length && Math.abs(away) <= LEAP && goal.y > y && goal.y - y <= JUMPS_UP)) return hop(off);
  const ms = Math.min(FLIGHT_MS[1], Math.max(FLIGHT_MS[0], Math.hypot(away, goal.y - y) / FLIES));
  return { ...off, doing: "fly", frame: 0, act: { id: who.flies, part: "in", rounds: 1 }, trip: { x, y, ms, at: 0 } };
}

/** What it can do where it is: on an edge only what's a card's, with room to sit there. */
const canDo = ({ x, y, calm }: Pet, place?: Place) => {
  const { from, to } = place && !place.kept && y > 0 ? surfaceAt(place, x, y) : { from: 0, to: 0 }, middle = x + BODY.width / 2;
  return ({ edge, bored }: Act) => (!bored || calm >= BORED_MS) && (!edge || (middle - SEAT >= from && middle + SEAT <= to));
};

/** Something to do by itself. */
function decide(pet: Pet, place: Place, who: Mover, random: () => number): Pet {
  if (pet.calm >= CALM_MS && random() < 0.5) return fallAsleep(pet, who, random);
  const side = place.mouse === undefined ? pet.facing : place.mouse < pet.x + BODY.width / 2 ? -1 : 1;
  if (side !== pet.facing && random() < LOOKS) return { ...standing(pet, between(REST_ROUNDS, random)), facing: side };
  const here = surfaceAt(place, pet.x, pet.y), others = place.kept ? [] : surfaces(place).filter(s => s.from !== here.from || s.height !== here.height);
  if (place.quiet && random() < 0.5) return standing(pet, between(REST_ROUNDS, random));
  if (here.height && pet.calm >= NAP_CALM_MS && random() < NAPS) return fallAsleep(pet, who, random);
  const [from, till] = reach(place, here, who), above = others.filter(s => s.height);
  if (others.length && random() < (till - from < 2 * stride(who, "walk") ? LEAVES : ROAMS)) {
    const among = here.height && above.length && random() < ONWARD ? above : others;
    const to = among[Math.floor(random() * among.length)], [least, most] = reach(place, to, who);
    return { ...pet, frame: 0, goal: { x: Math.round(least + random() * (most - least)), y: to.height }, hurry: !place.quiet && random() < 0.35, rest: 1 };
  }
  const does = random();
  if (does < 0.12) return hop(pet);
  const acts = who.acts.filter(a => a.often).filter(canDo(pet, place));
  if (does < 0.42 && acts.length) {
    let at = random() * acts.reduce((sum, a) => sum + a.often!, 0);
    return begin(pet, who, (acts.find(a => (at -= a.often!) < 0) ?? acts[0]).id, random);
  }
  return { ...pet, frame: 0, target: elsewhere(pet.x, reach(place, here, who), stride(who, "walk"), random), hurry: !place.quiet && random() < 0.35, rest: 1 };
}

/** The surface it's just come down on, by its place in `floors`, and how hard (0 to 1); -1 for the ground
 *  or when it hasn't. */
export function touchdown(before: Pet, pet: Pet, { floors = [] }: Place) {
  const landed = before.doing === "air" && pet.doing === "land", alighted = before.act?.part === "on" && pet.act?.part === "out" && pet.doing === "fly";
  const middle = pet.x + BODY.width / 2;
  const on = landed || alighted ? floors.findIndex(({ from, to, height }) => height === pet.y && middle >= from && middle <= to) : -1;
  return { on, hard: alighted ? 0.45 : Math.min(1, 0.5 + (before.peak - pet.y) / HIGH) };
}

/** The clip it's in now, and whether that's played backwards. */
function playing({ doing, frame, rest, vy, act, swing, peeking, target, pushed }: Pet, who: Mover): { name: string; back?: boolean } {
  switch (doing) {
    // It blinks every other round of standing.
    case "stand": return { name: rest % 2 ? "blink" : "stand" };
    case "stop": return { name: "start", back: true };
    case "peek":
      if (target === 1) return { name: peeking === "top" ? "rise" : peeking !== "bottom" && who.clips.shoved ? "shoved" : "fall" };
      return { name: peeking === "left" || peeking === "right" ? "peek" : "peek.up" };
    case "air": return { name: pushed && who.clips.shoved ? "shoved" : vy > 0 ? "rise" : "fall" };
    case "held": {
      const most = swings(who), step = Math.max(-most, Math.min(most, Math.round(swing * most)));
      return { name: step ? `held.${step > 0 ? "back" : "ahead"}${Math.abs(step)}` : "held" };
    }
    case "fly":
    case "act": {
      const { id, part } = act!;
      if (part === "on") return { name: id };
      return part === "out" && !who.clips[`${id}.out`] ? { name: `${id}.in`, back: true } : { name: `${id}.${part}` };
    }
    default: return { name: doing, back: frame < 0 };
  }
}

/** Through the air or in the hand: it moves by the clock, whichever frame it's in. */
export const aloft = ({ doing, act, target }: Pet) => doing === "air" || doing === "held" || (doing === "peek" && target !== null) || (doing === "fly" && act!.part === "on");

/** Its place on the sheet, and how long it's shown. */
export function shown(pet: Pet, who: Mover) {
  const { name, back } = playing(pet, who), { cells, ms } = who.clips[name];
  // In the air a frame is one of flying, not of the clip.
  const frame = aloft(pet) ? Math.floor((pet.frame * AIR_MS) / ms) : pet.frame;
  const at = frame % cells.length;
  return { cell: cells[back ? cells.length - 1 - at : at], ms: aloft(pet) ? AIR_MS : ms };
}

/** The pet a frame later, `ms` after the last. `wanders`: does things by itself. */
export function next(before: Pet, place: Place, who: Mover, wanders: boolean, random = Math.random, ms = shown(before, who).ms): Pet {
  const calm = before.calm + ms;
  const soothed = before.petting && isPetted(before.act?.id, who) ? before.soothed + ms : 0;
  const pet = { ...before, calm, soothed, pokes: calm > POKE_MS ? 0 : before.pokes };
  const on = reach(place, surfaceAt(place, pet.x, pet.y), who), frame = pet.frame + 1, pace = stride(who, "walk");
  switch (pet.doing) {
    case "stand": {
      const x = within(pet.x, place, who.spare, pet.facing);
      // What it stood on is gone.
      if (floorUnder(place, x, pet.y) < pet.y) return falling({ ...pet, x });
      if (pet.sent) return goTo({ ...pet, x, sent: null }, who, place, pet.sent.x, pet.sent.height);
      // On its way to another surface, it does that there.
      if (pet.wish.length && !pet.goal) return begin({ ...pet, x, wish: pet.wish.slice(1) }, who, pet.wish[0], random);
      let { target } = pet;
      if (pet.goal) {
        const away = pet.goal.x - x;
        target = !who.flies && Math.abs(away) > NEAR * 1.5 ? pet.goal.x - Math.sign(away) * NEAR : null;
        if (!way({ ...pet, x, target }, on, pace)) {
          const { goal } = pet;
          if (who.flies || !pet.y || !goal.y || Math.abs(away) <= LEAP) return depart({ ...pet, x }, who);
          return depart({ ...pet, x, goal: { x: within(x + Math.sign(away) * NEAR, place, who.spare), y: 0 }, sent: { x: goal.x + BODY.width / 2, height: goal.y } }, who);
        }
      }
      const side = way({ ...pet, x, target }, on, pace);
      if (side) return { ...pet, x, target, facing: side, doing: "start", frame: 0 };
      if (frame < who.clips.stand.cells.length) return { ...pet, x, frame, target: null };
      const rest = pet.rest - 1;
      if (rest > 0 || !wanders) return { ...pet, x, frame: 0, target: null, rest: Math.max(0, rest) };
      return decide({ ...pet, x, target: null, rest: 1, pushed: false }, place, who, random);
    }
    case "start":
      if (frame < START_FRAMES) return { ...pet, frame };
      return { ...pet, doing: pet.hurry && way(pet, on, stride(who, "run")) === pet.facing ? "run" : "walk", frame: 0 };
    case "walk":
    case "run": {
      const { step = 0, cells } = who.clips[pet.doing];
      const went = { ...pet, x: pet.x + pet.facing * step, frame: frame % cells.length };
      // Over an edge.
      if (floorUnder(place, went.x, pet.y) < pet.y) return { ...went, doing: "air", frame: 0, vx: (pet.facing * step) / who.clips[pet.doing].ms, vy: 0, peak: pet.y };
      if (went.frame) return went;
      if (went.hurry && way(went, on, stride(who, "run")) === went.facing) return { ...went, doing: "run" };
      if (way(went, on, pace) === went.facing) return { ...went, doing: "walk" };
      return { ...went, doing: "stop", frame: 0 };
    }
    case "stop":
      return frame < START_FRAMES ? { ...pet, frame } : standing(pet, Math.max(pet.rest, between(REST_ROUNDS, random)));
    case "crouch":
      if (frame < who.clips.crouch.cells.length) return { ...pet, frame };
      if (pet.goal) {
        // As fast as it takes to come down there from a little above the higher of the two.
        const { x, y } = pet.goal, top = Math.max(pet.y, y) + OVER, vy = Math.sqrt(2 * GRAVITY * (top - pet.y));
        return { ...pet, doing: "air", frame: 0, vx: (x - pet.x) / (vy / GRAVITY + Math.sqrt((2 * (top - y)) / GRAVITY)), vy, peak: pet.y };
      }
      // Up and down again on the same thing, not over its edge.
      const lands = pet.x + pet.facing * 0.05 * ((2 * JUMP) / GRAVITY);
      return { ...pet, doing: "air", frame: 0, vx: lands < on[0] || lands > on[1] ? 0 : pet.facing * 0.05, vy: JUMP, peak: pet.y };
    case "air": {
      // Let go at the page's edge, it comes in as far as it has to on its feet.
      const inside = within(pet.x + pet.vx * ms, place, who.spare, pet.facing) - pet.x, most = (Math.abs(pet.vx) + COMES_IN) * ms;
      const vy = pet.vy - GRAVITY * ms, x = pet.x + Math.max(-most, Math.min(most, inside)), y = pet.y + ((pet.vy + vy) / 2) * ms;
      const peak = Math.max(pet.peak, y), floor = pet.goal ? pet.goal.y : floorUnder(place, x, pet.y);
      if (vy > 0 || y > floor) return { ...pet, x, y, vy, peak, frame };
      // Where it meant to be, whatever it came past.
      if (pet.goal) return { ...pet, ...pet.goal, doing: "land", frame: 0, vx: 0, vy: 0, goal: null };
      const high = peak - floor > HIGH, dizzy = high || pet.shakes >= SHAKES;
      const wish = [...(dizzy ? ["dizzy"] : []), ...(high && who.cross ? [who.cross] : [])];
      return { ...pet, x: Math.round(x), y: floor, doing: "land", frame: 0, vx: 0, vy: 0, shakes: 0, wish: wish.length ? wish : pet.wish };
    }
    case "land":
      if (frame < who.clips.land.cells.length) return { ...pet, frame };
      return place.quiet && !pet.wish.length ? standing(pet, PUT_ROUNDS) : after(pet, who, random);
    case "peek": {
      if (pet.target === null) return { ...pet, frame: frame % who.clips[playing(pet, who).name].cells.length, ...peeksAt(pet, place, who) };
      const goes = pet.target === 1, to = goes ? pastEdge(pet, place, who) : peeksAt(pet, place, who), left = Math.hypot(to.x - pet.x, to.y - pet.y);
      const step = (goes ? SLIDES : Math.max(EASES_LEAST, left * EASES)) * ms;
      if (step >= left) return goes ? comesIn({ ...pet, ...to }) : { ...pet, ...to, frame: 0, target: null };
      return { ...pet, x: pet.x + ((to.x - pet.x) * step) / left, y: pet.y + ((to.y - pet.y) * step) / left, frame: goes ? frame : 0 };
    }
    case "held": {
      // It trails behind the pointer, and swings to rest once that's still.
      const to = Math.max(-1, Math.min(1, (pet.vx * pet.facing) / SWING_SPEED));
      const swinging = pet.swinging + ((to - pet.swing) * SPRING ** 2 - 2 * SETTLES * SPRING * pet.swinging) * ms;
      return { ...pet, frame, swinging, swing: pet.swing + swinging * ms, vx: pet.vx * 0.5 ** (ms / FADES) };
    }
    case "fly": {
      const act = pet.act!, trip = pet.trip!, goal = pet.goal!;
      if (act.part === "on") {
        const at = trip.at + ms, t = Math.min(1, at / trip.ms), gone = t * t * (3 - 2 * t);
        if (t === 1 && pet.peeking) return comesIn({ ...pet, ...goal });
        if (t === 1) return { ...pet, ...goal, frame: 0, goal: null, act: { ...act, part: "out" } };
        const y = trip.y + (goal.y - trip.y) * gone + ARC * Math.sin(Math.PI * t);
        return { ...pet, x: trip.x + (goal.x - trip.x) * gone, y, frame, trip: { ...trip, at } };
      }
      if (frame < who.clips[playing(pet, who).name].cells.length) return { ...pet, frame };
      return act.part === "in" ? { ...pet, frame: 0, act: { ...act, part: "on" } } : standing({ ...pet, trip: null }, between(REST_ROUNDS, random));
    }
    case "act": {
      const act = pet.act!, name = playing(pet, who).name;
      if (act.part === "on" && soothed >= SOOTHED_MS) return finished({ ...pet, hand: null, wish: [aSleep(who, random)] }, who);
      if (act.part === "on" && pet.petting && pet.hand !== null && isPetted(act.id, who)) return { ...pet, frame: pet.hand };
      if (frame < who.clips[name].cells.length) return { ...pet, frame };
      if (act.part === "in") {
        const on: Pet = { ...pet, frame: 0, act: { ...act, part: "on" } };
        // Something else came up while it was getting to it.
        return pet.wish.length || pet.goal || pet.target !== null ? finished(on, who) : on;
      }
      if (act.part === "on" && pet.petting) return { ...pet, frame: 0 };
      if (act.part === "on" && act.rounds > 1) return { ...pet, frame: 0, act: { ...act, rounds: act.rounds - 1 } };
      if (act.part === "on" && who.clips[`${act.id}.in`]) return { ...pet, frame: 0, act: { ...act, part: "out" } };
      return after(pet, who, random);
    }
  }
}

/** Where it is, peeking. */
export function peeksAt({ x, y, peeking, facing }: Pet, place: Place, who: Mover): Spot {
  const { from, low } = who.peeks!;
  switch (peeking) {
    case "left": return { x: -from, y: Math.max(0, Math.min(place.ceiling, y)) };
    case "right": return { x: Math.max(0, place.room) + from, y: Math.max(0, Math.min(place.ceiling, y)) };
    case "bottom": return { x: within(x, place, who.spare, facing), y: -low };
    // Upside down, its feet up there.
    default: return { x: within(x, place, who.spare, facing), y: topOf(place) - BODY.height + low };
  }
}
/** And all of it past that edge. */
function pastEdge(pet: Pet, place: Place, who: Mover): Spot {
  const { x, y } = peeksAt(pet, place, who);
  switch (pet.peeking) {
    case "left": return { x: -BODY.width, y };
    case "right": return { x: Math.max(0, place.room) + BODY.width, y };
    case "bottom": return { x, y: -BODY.height };
    default: return { x, y: topOf(place) };
  }
}
/** To the edge, or back from it into the page. */
const facingEdge = ({ peeking, facing }: Pet, back: 1 | -1): 1 | -1 => (peeking === "left" ? (-back as 1 | -1) : peeking === "right" ? back : facing);
/** Past the edge now, it comes back in as far as it peeks. */
const comesIn = (pet: Pet): Pet => ({ ...pickedUp(pet), doing: "peek", peeking: pet.peeking, facing: facingEdge(pet, -1), target: 0 });
/** Put away past an edge: it goes out there, and peeks from there until it's called or taken back. */
export function putAway(pet: Pet, side: Side): Pet {
  const away: Pet = { ...pickedUp(pet), doing: "peek", peeking: side, target: 1 };
  return { ...away, facing: facingEdge(away, 1) };
}
/** Out of the way by itself, on its staff if it flies: past a side, that high, to peek from there. */
export function flyOff(pet: Pet, who: Mover, place: Place, side: "left" | "right", y: number): Pet {
  const off = putAway(pet, side);
  if (!who.flies) return { ...off, y };
  const goal = pastEdge({ ...off, y }, place, who), ms = Math.min(OFF_MS[1], Math.max(OFF_MS[0], Math.hypot(goal.x - pet.x, goal.y - pet.y) / FLIES_OFF));
  return { ...off, doing: "fly", target: null, act: { id: who.flies, part: "in", rounds: 1 }, goal, trip: { x: pet.x, y: pet.y, ms, at: 0 } };
}
/** Something happened: peeking, it leans out for a look, or stays that way for longer. */
function leansOut(pet: Pet): Pet {
  const at = pet.frame % PEEKS;
  if (pet.doing !== "peek" || pet.target !== null || (at >= LEANS[0] && at < LEANS[1]) || (at > LEANS[2] && at < LEANS[3])) return pet;
  return { ...pet, frame: pet.frame - at + (at >= LEANS[1] && at <= LEANS[2] ? LEANS[1] : LEANS[0]) };
}
/** The edge it's put away at when it's let go with the pointer there; null: it's on the page. */
export function letGoAt(pet: Pet, who: Mover, place: Place, x: number, height: number): Side | null {
  if (!who.peeks) return null;
  const wide = Math.max(0, place.room) + BODY.width, inside = within(pet.x, place, who.spare, pet.facing);
  if (x <= RIM || inside - pet.x > OUT || (pet.vx <= -FLICK && x < wide * FLICKED_FROM)) return "left";
  if (x >= wide - RIM || pet.x - inside > OUT || (pet.vx >= FLICK && x > wide * (1 - FLICKED_FROM))) return "right";
  if (height >= topOf(place) - RIM) return "top";
  return height <= RIM ? "bottom" : null;
}
/** Called back from where it peeks: a hop onto the page, or from high up a flight down. */
export function comeOut(pet: Pet, who: Mover, place: Place): Pet {
  const out: Pet = { ...pickedUp(pet), doing: "stand" };
  if (pet.y <= HIGH / 2) return { ...dropped(out), vy: Math.max(JUMP, upFrom(pet.y)) };
  const x = Math.round(within(pet.x + (pet.peeking === "left" ? NEAR : pet.peeking === "right" ? -NEAR : 0), place, who.spare));
  return depart({ ...out, goal: { x, y: floorUnder(place, x, pet.y) } }, who);
}
/** How fast it has to leave from below the ground to come down on it. */
const upFrom = (y: number) => Math.sqrt(2 * GRAVITY * Math.max(0, OUT - y));

/** Something on the page was clicked there, and it always answers: it looks there, up or down as it has to, does
 *  something of its own, another thing every time, or runs there on what it stands on. Looking at the last one it
 *  turns to this at once; whatever else it's doing it finishes or gets up from first, and asleep it wakes. */
export function noticed(pet: Pet, who: Mover, place: Place, x: number, height: number, random = Math.random): Pet {
  if (pet.peeking) return leansOut(pet);
  if (pet.doing === "held" || pet.petting) return pet;
  const away = x - pet.x - BODY.width / 2, facing = Math.abs(away) < 4 ? pet.facing : away < 0 ? -1 : 1, luck = random();
  const up = (Math.atan2(height - pet.y - (who.head.low + who.head.high) / 2, Math.abs(away)) * 180) / Math.PI;
  const look = who.looks?.find(({ from }) => up >= from)?.does, sees = !!who.looks?.some(({ does }) => does === pet.act?.id);
  if (sees && pet.act!.part === "in" && pet.act!.id === look && pet.facing === facing) return pet;
  const stands = (pet.doing === "stand" && pet.target === null && !pet.goal && !pet.sent) || (sees && pet.act!.part !== "in");
  const now: Pet = { ...(stands ? { ...standing(pet, Math.max(1, pet.rest)), facing } : pet), calm: 0 };
  // Not back to where it was in the way.
  if (stands && !pet.pushed && luck >= LOOKS_THERE && luck < LOOKS_THERE + GOES) {
    const [least, most] = reach(place, surfaceAt(place, pet.x, pet.y), who), target = Math.round(Math.max(least, Math.min(most, x - BODY.width / 2)));
    if (Math.abs(target - pet.x) > stride(who, "run")) return { ...now, wish: [], target, hurry: true, rest: 0 };
  }
  const own = (who.notices ?? who.acts.filter(a => a.answer === true).filter(canDo(pet, place)).map(a => a.id)).filter(id => id !== pet.answered);
  const other = !look || luck >= LOOKS_THERE + GOES ? own[Math.floor(random() * own.length)] : undefined, does = other ?? look;
  if (!does) return stands ? hop(now) : pet;
  return finished({ ...now, ...(pet.goal || pet.sent || place.kept ? {} : staying(pet)), answered: other ?? pet.answered, wish: [does], towards: facing }, who);
}

/** The hub shows a message, that far along: it turns to it and is glad, curious or startled, once it's done
 *  with its stride. On its way to another surface or a dialog's it gets there first; only bad news wakes it. */
export function told(pet: Pet, who: Mover, place: Place, news: News, x: number): Pet {
  if (pet.peeking) return leansOut(pet);
  if (pet.doing === "held" || pet.petting || (isSleep(pet.act?.id, who) && news !== "warning" && news !== "error")) return pet;
  const does = who.told?.[news], still = pet.doing === "stand" || pet.doing === "act";
  const turned: Pet = { ...pet, calm: 0, towards: null, facing: !still || isSleep(pet.act?.id, who) ? pet.facing : x < pet.x + BODY.width / 2 ? -1 : 1 };
  if (!does) return pet.doing === "stand" && pet.target === null && !pet.goal ? hop(turned) : pet;
  return finished({ ...turned, ...(pet.goal || place.kept ? {} : staying(pet)), wish: [does] }, who);
}

/** A card needs seeing to: it goes there, unless it's busy, and points that out; on it, or under it where there's no
 *  room on that. */
export function alerted(pet: Pet, who: Mover, place: Place, { left, right, top, bottom }: { left: number; right: number; top: number; bottom: number }): Pet {
  if (!who.alerts || pet.doing !== "stand" || pet.goal || pet.target !== null || pet.wish.length || pet.pushed || pet.petting) return pet;
  const middle = (left + right) / 2, fits = floorUnder(place, middle - BODY.width / 2, top) === top;
  const going = goTo(pet, who, place, middle, fits ? top : bottom), { target } = going;
  // First there, on the same thing too, and then that.
  const goal = going.goal ?? (target !== null && Math.abs(target - pet.x) > BODY.width / 2 ? { x: target, y: pet.y } : null);
  return { ...going, target: null, goal, wish: fits ? who.alerts.on : who.alerts.under };
}

/** Has it finish what it's doing, unless that goes on to its end. */
function finished(pet: Pet, who: Mover): Pet {
  if (pet.doing !== "act" || pet.act!.part !== "on" || who.acts.find(a => a.id === pet.act!.id)?.whole) return pet;
  return who.clips[`${pet.act!.id}.in`] ? { ...pet, frame: 0, act: { ...pet.act!, part: "out" } } : standing(pet, 1);
}

/** Sent to a place: `x` is where its middle should be, on the first thing to stand on from that
 *  height down. In the air it comes down first. */
export function goTo(pet: Pet, who: Mover, place: Place, x: number, height = 0): Pet {
  if (pet.peeking) return pet;
  if (pet.doing === "air" || pet.doing === "fly" || pet.doing === "crouch") return { ...pet, sent: { x, height } };
  const left = within(x - BODY.width / 2, place, who.spare), y = floorUnder(place, left, height);
  const to = surfaceAt(place, left, y), here = surfaceAt(place, pet.x, pet.y);
  const same = to.from === here.from && to.height === here.height, [least, most] = reach(place, to, who);
  const at = Math.round(Math.max(least, Math.min(most, left)));
  return finished({
    ...pet, target: same ? at : null, goal: same ? null : { x: at, y },
    hurry: Math.abs(at - pet.x) > FAR * stride(who, "walk"), rest: 0, calm: 0, pushed: false,
  }, who);
}

/** Going nowhere any more, unless it's already in the air. */
const staying = ({ doing, goal }: Pet) => ({ target: null, goal: doing === "air" || doing === "fly" || doing === "crouch" ? goal : null });

/** How far along its picture, facing right, and how high over what it stands on a point is. */
const onIt = ({ x, y, facing }: Pet, px: number, height: number) => [facing === 1 ? px - x : x + BODY.width - px, height - y];

/** Tapped, `at` that point (from the left, and up from the ground) if it's known: it answers, once it
 *  stands; asleep it wakes up, and poked too often it's cross. */
export function tapped(pet: Pet, who: Mover, at?: readonly [number, number], random = Math.random, place?: Place): Pet {
  const pokes = pet.pokes + 1, touched = { ...pet, pokes, calm: 0, towards: null, ...staying(pet) };
  if (isSleep(pet.act?.id, who)) return finished(touched, who);
  if (who.cross && pokes >= POKES && pet.act?.id !== who.cross) return finished({ ...touched, pokes: 0, wish: [who.cross] }, who);
  const [along, up] = at ? onIt(pet, ...at) : [-1, -1];
  const there = who.acts.filter(({ answer: a }) => typeof a === "object" && along >= a.from && along < a.to && up >= a.low && up < a.high);
  const all = (there.length ? there : who.acts.filter(a => a.answer === true).filter(canDo(pet, place))).filter(a => a.id !== pet.act?.id);
  const others = all.filter(a => a.id !== pet.answered), answers = others.length ? others : all;
  if (pet.wish.length || !answers.length || (pet.doing === "act" && who.acts.find(a => a.id === pet.act!.id)?.whole)) return touched;
  const answered = answers[Math.floor(random() * answers.length)].id;
  return finished({ ...touched, answered, wish: [answered] }, who);
}

/** A finger stays on it or the mouse strokes it: it's petted, one way or another, if it's the kind to be;
 *  asleep, or about to be, it sleeps on. */
export function petted(pet: Pet, who: Mover, random = Math.random): Pet {
  const ways = who.acts.filter(a => a.petted);
  if (!ways.length || pet.peeking) return pet;
  const { id, part } = pet.act ?? {};
  if ((part !== "out" && (isPetted(id, who) || isSleep(id, who))) || isSleep(pet.wish[0], who)) return { ...pet, petting: true, calm: 0 };
  return finished({ ...pet, petting: true, calm: 0, ...staying(pet), wish: [ways[Math.floor(random() * ways.length)].id] }, who);
}
/** Under the hand, `at` from the back of its head (0) to the front (1) and going `forward` or back: its
 *  head goes along. */
export function stroked(pet: Pet, who: Mover, at: number, forward: boolean): Pet {
  const cells = who.clips[who.acts.find(a => a.petted)!.id].cells.length, stroke = cells / 4;
  // The first of a round goes back, the next one forward.
  const was = Math.floor((pet.hand ?? 0) / stroke), now = was % 2 === (forward ? 1 : 0) ? was : (was + 1) % 4;
  const gone = Math.max(0, Math.min(1, forward ? at : 1 - at));
  return { ...pet, calm: 0, hand: now * stroke + Math.min(stroke - 1, Math.floor(gone * stroke)) };
}
/** And let go of: that ends with its round. */
export const petEnough = (pet: Pet): Pet => ({ ...pet, petting: false, hand: null });

/** Where a point is over its head, from its back (0) to its front (1); null when it isn't. */
export function overHead(pet: Pet, { head: { from, to, low, high } }: Mover, px: number, height: number) {
  const [along, up] = onIt(pet, px, height);
  return along < from - BESIDE || along > to + BESIDE || up < low || up > high + BESIDE ? null : Math.max(0, Math.min(1, (along - from) / (to - from)));
}

/** Picked up. */
export const pickedUp = (pet: Pet): Pet => ({ ...pet, doing: "held", frame: 0, towards: null, peeking: null, act: null, wish: [], target: null, goal: null, sent: null, trip: null, vx: 0, vy: 0, swing: 0, swinging: 0, petting: false, pushed: false, hand: null, soothed: 0, shakes: 0, calm: 0, pokes: 0 });

/** In the hand, `ms` after the last time: it's held at `x`, that high off the ground. */
export function heldAt(pet: Pet, who: Mover, place: Place, x: number, height: number, ms: number): Pet {
  const [hx, hy] = who.hold;
  // The hand stays on the page; the pet can hang past its edges, to be put away there.
  const at = Math.max(0, Math.min(Math.max(0, place.room) + BODY.width, x)) - (pet.facing === 1 ? hx : BODY.width - hx);
  const hand = Math.max(0, Math.min(topOf(place), height));
  const y = hand < LOW ? (hand - LOW) * SINKS : Math.max(0, hand - (BODY.height + ABOVE - hy));
  const speed = ms > 0 ? (at - pet.x) / ms : 0, vx = pet.vx * 0.7 + speed * 0.3;
  const shook = Math.abs(speed) > SHAKE_SPEED && Math.sign(speed) !== Math.sign(pet.vx) && Math.abs(pet.vx) > DRAGS;
  return { ...pet, x: at, y, vx, shakes: pet.shakes + (shook ? 1 : 0), calm: 0 };
}

/** Pushed aside, to the right (1) or the left (-1): it's knocked off its feet and comes down clear of where it was,
 *  or over the edge of what it stood on; the other way where there's no room for that. Too often, it's cross. */
export function pushed(pet: Pet, who: Mover, place: Place, side: 1 | -1): Pet {
  if (pet.petting || pet.doing === "held" || pet.doing === "peek" || pet.doing === "air" || pet.doing === "fly") return pet;
  const [least, most] = place.kept ? reach(place, surfaceAt(place, pet.x, pet.y), who) : [within(-Infinity, place, who.spare), within(Infinity, place, who.spare)];
  const to = (way: number) => Math.max(least, Math.min(most, pet.x + way * PUSHED)) - pet.x;
  const there = to(side), back = to(-side), gone = Math.abs(there) < BODY.width && Math.abs(back) > Math.abs(there) ? back : there, pokes = pet.pokes + 1, cross = !!who.cross && pokes >= POKES;
  return {
    ...pickedUp(pet), doing: "air", facing: gone > 0 ? 1 : -1, vx: gone / ((2 * PUSHED_UP) / GRAVITY), vy: PUSHED_UP, peak: pet.y,
    // It looks back at who did that.
    pokes: cross ? 0 : pokes, wish: cross ? [who.cross!] : who.looks?.filter(({ from }) => from <= 0).slice(0, 1).map(({ does }) => does) ?? [], towards: gone > 0 ? -1 : 1, pushed: true,
  };
}

/** Let go: it falls, with what it was thrown with. */
export const dropped = (pet: Pet): Pet => ({ ...pet, doing: "air", frame: 0, vx: Math.max(-THROW, Math.min(THROW, pet.vx)), vy: pet.y < 0 ? upFrom(pet.y) : 0, peak: pet.y });

// ---- The same, to look at in the settings ----

/** A frame to look at: its place on the sheet, how long, and how high. */
export interface Look { cell: number; ms: number; y: number }
/** `drawings`: every one on the sheet for it, once each, to look at one by one; not all of them come
 *  up in the `frames` it plays. `edge`: how high the edge is it sits on, if it does. */
export interface Preview { id: string; name: string; frames: Look[]; drawings: Look[]; edge?: number }

/** Every animation a character has, each once through. */
export function previews(who: Mover): Preview[] {
  const clip = (name: string, { times = 1, back = false, y = 0 } = {}): Look[] => {
    const { cells, ms } = who.clips[name], once = (back ? [...cells].reverse() : cells).map(cell => ({ cell, ms, y }));
    return Array.from({ length: times }, () => once).flat();
  };
  /** Through the air from a height, to the ground. */
  const flight = (y: number, vy: number, pushed = false) => {
    let pet: Pet = { ...standingAt(0), doing: "air", y, vy, peak: y, pushed };
    const looks: Look[] = [];
    while (pet.doing === "air") {
      looks.push({ ...shown(pet, who), y: pet.y });
      pet = next(pet, { room: 0, ceiling: 0 }, who, false);
    }
    return looks;
  };
  /** Hanging a while, then swung about and coming to rest. */
  const carried = () => {
    let pet: Pet = { ...pickedUp(standingAt(0)) };
    return Array.from({ length: 260 }, (_, i) => {
      if (i >= 100 && i < 190) pet = { ...pet, vx: i < 145 ? SWING_SPEED : -SWING_SPEED };
      pet = next(pet, { room: 0, ceiling: 0 }, who, false);
      return { ...shown(pet, who), y: 0 };
    });
  };
  const act = ({ id, name, rounds, edge }: Act) => {
    const into = who.clips[`${id}.in`], out = who.clips[`${id}.out`];
    const frames = [...(into ? clip(`${id}.in`) : []), ...clip(id, { times: Math.min(2, rounds[1]) }), ...(out ? clip(`${id}.out`) : into ? clip(`${id}.in`, { back: true }) : []), ...clip("stand").slice(0, 2)];
    return edge ? { id, name, edge: HANG, frames: frames.map(look => ({ ...look, y: HANG })) } : { id, name, frames };
  };
  const all: (Omit<Preview, "drawings"> & { more?: Look[] })[] = [
    { id: "stand", name: "Standing", frames: [...clip("stand"), ...clip("blink")] },
    { id: "walk", name: "Walking", frames: clip("walk"), more: clip("start") },
    { id: "run", name: "Running", frames: clip("run") },
    { id: "jump", name: "Jumping", frames: [...clip("stand").slice(0, 2), ...clip("crouch"), ...flight(0, JUMP), ...clip("land")] },
    { id: "fall", name: "Falling", frames: clip("fall") },
    ...(who.clips.shoved ? [{ id: "pushed", name: "Pushed aside", frames: [...clip("stand").slice(0, 2), ...flight(0, PUSHED_UP, true), ...clip("land")] }] : []),
    { id: "land", name: "Landing", frames: [...flight(24, 0), ...clip("land"), ...clip("stand").slice(0, 3)] },
    { id: "held", name: "Dragged", frames: carried(), more: Object.keys(who.clips).filter(name => name.startsWith("held.")).flatMap(name => clip(name)) },
    ...(who.peeks ? [{ id: "peek", name: "Peeking", frames: clip("peek"), more: clip("peek.up") }] : []),
    ...who.acts.map(act),
  ];
  return all.map(({ more = [], ...preview }) => {
    const looks = [...preview.frames, ...more];
    return { ...preview, drawings: looks.filter(({ cell }, i) => looks.findIndex(look => look.cell === cell) === i) };
  });
}
