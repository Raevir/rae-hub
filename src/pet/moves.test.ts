import { describe, expect, it } from "vitest";
import { CHARACTERS, KIT, KIT_CARRYING, type Character } from "./characters";
import { alerted, BODY, comeOut, dropped, floorUnder, flyOff, goTo, heldAt, letGoAt, next, noticed, overHead, type Pet, peeksAt, petEnough, petted, pickedUp, type Place, previews, pushed, putAway, shown, SOOTHED_MS, standingAt, stride, stroked, tapped, told, touchdown } from "./moves";
import { COLUMNS } from "./size";

const PLACE: Place = { room: 500, ceiling: 300 };
/** Always the same luck, from this seed. */
const luck = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

describe.each([...CHARACTERS, KIT].flatMap(c => (c.hatless ? [c, { ...c.hatless, name: `${c.name} without its hat` }] : [c])))("the $name", who => {
  const run = (pet: Pet, frames: number, { place = PLACE, wanders = false, random = luck() } = {}) => {
    for (let i = 0; i < frames; i++) pet = next(pet, place, who, wanders, random);
    return pet;
  };
  /** Until that's so; not at all if it never is. */
  const until = (pet: Pet, is: (pet: Pet) => boolean, place = PLACE) => {
    for (let i = 0; i < 5000; i++) {
      if (is(pet)) return pet;
      pet = next(pet, place, who, false, luck());
    }
    throw new Error(`still ${pet.doing} ${pet.act?.id}`);
  };
  const does = (id: string) => (pet: Pet) => pet.act?.id === id;
  const sleeps = (pet: Pet) => who.acts.some(a => a.asleep && does(a.id)(pet));
  const stands = (pet: Pet) => pet.doing === "stand" && !pet.wish.length;

  it("has every clip its moves need, on its sheet", () => {
    const { clips, rows, acts } = who;
    for (const name of ["walk", "stand", "blink", "start", "run", "crouch", "rise", "fall", "land", "held", "held.back1", "held.ahead1", ...acts.map(a => a.id)]) {
      expect(clips[name], name).toBeDefined();
    }
    expect(clips.start.cells).toHaveLength(3);
    for (const { cells } of Object.values(clips)) for (const cell of cells) expect(cell).toBeLessThan(rows * COLUMNS);
    for (const { frames } of previews(who)) {
      expect(frames.length).toBeGreaterThan(3);
      for (const { cell, y } of frames) { expect(cell).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0); }
    }
  });

  it("has every drawing on its sheet to look at one by one, once in each animation", () => {
    const all = previews(who);
    for (const { frames, drawings } of all) {
      const cells = drawings.map(({ cell }) => cell);
      expect(new Set(cells).size).toBe(cells.length);
      for (const { cell } of frames) expect(cells).toContain(cell);
    }
    const drawn = new Set(all.flatMap(({ drawings }) => drawings.map(({ cell }) => cell)));
    for (const [name, { cells }] of Object.entries(who.clips)) for (const cell of cells) expect(drawn, name).toContain(cell);
  });

  it("walks or runs to where it's sent, either way, and stands there", () => {
    for (const [middle, gait] of [[250 - 4 * stride(who, "walk"), "walk"], [250 + 3 * stride(who, "walk"), "walk"], [540, "run"]] as const) {
      const begun = until(goTo(standingAt(200), who, PLACE, middle), pet => pet.doing === "walk" || pet.doing === "run");
      expect(begun.doing).toBe(gait);
      const pet = until(begun, stands);
      expect(pet.facing).toBe(middle < 250 ? -1 : 1);
      expect(Math.abs(pet.x + BODY.width / 2 - middle)).toBeLessThanOrEqual(stride(who, "walk"));
    }
  });

  it("turns round only after standing", () => {
    let pet = run(goTo(standingAt(200), who, PLACE, 500), 10);
    pet = goTo(pet, who, PLACE, 50);
    let back = false;
    for (let i = 0; i < 1000; i++) {
      const after = next(pet, PLACE, who, false);
      if (after.facing !== pet.facing) expect(pet.doing).toBe("stand");
      pet = after;
      back ||= pet.facing === -1;
    }
    expect(back).toBe(true);
  });

  it("answers a tap, standing or on its way", () => {
    const answers = who.acts.filter(a => a.answer === true && !a.edge).map(a => a.id);
    for (const pet of [standingAt(200), run(goTo(standingAt(100), who, PLACE, 500), 10)]) {
      const after = until(tapped(pet, who, undefined, luck()), p => p.doing === "act");
      expect(answers).toContain(after.act!.id);
      expect(stands(until(after, stands))).toBe(true);
    }
  });

  it("sits on an edge only on a card, with room for it", () => {
    const edges = who.acts.filter(a => a.edge).map(a => a.id), card: Place = { ...PLACE, floors: [{ from: 100, to: 400, height: 200 }] };
    if (!edges.length) return;
    const does = (x: number, y: number, place: Place) => {
      const seen = new Set<string>();
      for (let seed = 1; seed < 200; seed++) for (const id of tapped({ ...standingAt(x), y }, who, undefined, luck(seed * 7919), place).wish) seen.add(id);
      return edges.some(id => seen.has(id));
    };
    expect(does(200, 200, card)).toBe(true);
    // Not on the ground, at a card's corner, nor on a dialog.
    expect(does(200, 0, card)).toBe(false);
    expect(does(55, 200, card)).toBe(false);
    expect(does(200, 200, { ...card, kept: true })).toBe(false);
    let pet = standingAt(200), sat = 0;
    for (let i = 0, random = luck(3); i < 60_000; i++) {
      pet = next(pet, card, who, true, random);
      if (pet.doing === "act" && edges.includes(pet.act!.id)) { sat++; expect(pet.y).toBe(200); }
    }
    expect(sat).toBeGreaterThan(0);
  });

  it("answers by where it's tapped, whichever way it faces", () => {
    const parts = who.acts.flatMap(({ id, answer: a }) => (typeof a === "object" ? [{ id, along: (a.from + a.to) / 2, up: (a.low + a.high) / 2 }] : []));
    for (const facing of [1, -1] as const) for (const { id, along, up } of parts) {
      const pet = { ...standingAt(200), y: 50, facing }, at = [facing === 1 ? 200 + along : 200 + BODY.width - along, 50 + up] as const;
      const same = parts.filter(p => p.along === along && p.up === up).map(p => p.id), other = same.find(o => o !== id) ?? id;
      for (let seed = 1; seed < 9; seed++) expect(same).toContain(tapped(pet, who, at, luck(seed * 7919)).wish[0]);
      // Another of that part's once it's done, or the same again when that's the only one.
      expect(tapped({ ...pet, answered: other }, who, at).wish).toEqual([id]);
    }
  });

  it("has another answer every time, if it has more than one", () => {
    const answers = who.acts.filter(a => a.answer === true && !a.edge).map(a => a.id), random = luck(5);
    let pet = standingAt(200), last = "";
    for (let i = 0; i < 6; i++) {
      pet = { ...until(tapped(pet, who, undefined, random), p => p.doing === "act"), pokes: 0 };
      expect(answers).toContain(pet.act!.id);
      if (answers.length > 1) expect(pet.act!.id).not.toBe(last);
      last = pet.act!.id;
      pet = until(pet, stands);
    }
  });

  it("is cross when poked too often, if it's the kind to be", () => {
    let pet = standingAt(200);
    for (let i = 0; i < 3; i++) pet = tapped(pet, who, undefined, luck());
    if (who.cross) until(pet, does(who.cross));
    else expect(pet.wish).toHaveLength(1);
  });

  it("falls asleep only after a quiet while, and wakes when touched", () => {
    const quiet = (calm: number) => {
      const ways = new Set<string>();
      for (let seed = 1; seed < 60; seed++) {
        const pet = run({ ...standingAt(200), facing: -1, calm, frame: 11, rest: 1 }, 1, { wanders: true, random: luck(seed * 7919) });
        if (!sleeps(pet)) continue;
        ways.add(pet.act!.id);
        expect(pet.facing).toBe(1);
      }
      return [...ways].sort();
    };
    const ways = who.acts.filter(a => a.asleep).map(a => a.id).sort();
    expect(quiet(0)).toEqual([]);
    expect(quiet(10 * 60_000)).toEqual(ways);
    for (const id of ways) {
      const asleep: Pet = { ...standingAt(200), doing: "act", act: { id, part: "on", rounds: 20 } };
      const woken = tapped(asleep, who);
      expect(woken.act!.part).toBe("out");
      expect(until(woken, stands).act).toBeNull();
      // Sent somewhere, it wakes and goes.
      expect(until(goTo(asleep, who, PLACE, 400), p => p.doing === "walk" || p.doing === "run").facing).toBe(1);
    }
  });

  it("hangs where it's held, and falls when let go", () => {
    const [hx, hy] = who.hold;
    const held = heldAt(pickedUp(standingAt(200)), who, PLACE, 300, 150, 16);
    expect(held).toMatchObject({ doing: "held", x: 300 - hx, y: 150 - (88 - hy) });
    expect(heldAt(held, who, PLACE, 9999, 9999, 16)).toMatchObject({ x: PLACE.room + BODY.width - hx, y: PLACE.ceiling + hy - 2 * 8 });
    expect(heldAt(held, who, PLACE, -99, -99, 16)).toMatchObject({ x: -hx, y: -30 });
    let pet = dropped({ ...held, vx: 0 });
    const heights = [pet.y];
    while (pet.doing === "air") heights.push((pet = next(pet, PLACE, who, false)).y);
    expect(heights).toEqual([...heights].sort((a, b) => b - a));
    expect(pet).toMatchObject({ doing: "land", y: 0, wish: [] });
    expect(until(pet, stands).x).toBe(300 - hx);
  });

  it("let go at the edge, comes in without a jump and stands with all of it on the page", () => {
    for (const [x, way] of [[-99, 1], [-99, -1], [9999, 1], [9999, -1]] as const) {
      let pet = dropped({ ...heldAt({ ...pickedUp(standingAt(200)), facing: way }, who, PLACE, x, 250, 16), vx: 0 });
      while (!stands(pet)) {
        const to = next(pet, PLACE, who, false);
        expect(Math.abs(to.x - pet.x)).toBeLessThan(2);
        pet = to;
      }
      const { behind, ahead } = who.spare, [left, right] = way === 1 ? [behind, ahead] : [ahead, behind];
      expect(pet.x).toBeGreaterThanOrEqual(-left);
      expect(pet.x).toBeLessThanOrEqual(PLACE.room + right);
    }
  });

  it("let go at an edge is put away there, peeks, and comes back when it's called", () => {
    const at = (x: number, height: number, vx = 0) => letGoAt({ ...heldAt(pickedUp(standingAt(200)), who, PLACE, x, height, 16), vx }, who, PLACE, x, height);
    expect(at(300, 150)).toBeNull();
    if (!who.peeks) return expect(at(0, 150)).toBeNull();
    const top = PLACE.ceiling + BODY.height;
    expect([at(0, 150), at(PLACE.room + BODY.width, 150), at(300, top), at(300, 0)]).toEqual(["left", "right", "top", "bottom"]);
    // Flicked to the side it's near; not across the page.
    expect([at(120, 150, -0.8), at(480, 150, 0.8), at(480, 150, -0.8), at(300, 150, 0.8)]).toEqual(["left", "right", null, null]);
    for (const side of ["left", "right", "top", "bottom"] as const) {
      const there = until(putAway({ ...pickedUp(standingAt(200)), y: 60 }, side), p => p.doing === "peek" && p.target === null);
      expect(run(there, 500, { wanders: true })).toMatchObject({ doing: "peek", peeking: side, x: there.x, y: there.y });
      expect(goTo(there, who, PLACE, 300)).toBe(there);
      const back = until(comeOut(there, who, PLACE), stands);
      expect(back).toMatchObject({ y: 0, peeking: null });
      expect(back.x).toBeGreaterThanOrEqual(-who.spare.behind);
      expect(back.x).toBeLessThanOrEqual(PLACE.room + who.spare.behind);
    }
  });

  it("goes by itself only to what has room on it", () => {
    // The higher one is scrolled off the page.
    const page: Place = { ...PLACE, floors: [{ from: 100, to: 400, height: 150 }, { from: 100, to: 99, height: 900 }], quiet: true };
    const been = new Set<number>(), random = luck(7);
    let pet = standingAt(200);
    for (let i = 0; i < 60_000; i++) { pet = next({ ...pet, calm: 0 }, page, who, true, random); if (pet.doing === "stand") been.add(pet.y); }
    expect([...been].sort((a, b) => a - b)).toEqual([0, 150]);
  });

  it("pushed aside comes down clear of where it was, and looks back", () => {
    const pet = standingAt(200), quiet: Place = { ...PLACE, quiet: true };
    for (const side of [1, -1] as const) {
      const off = pushed(pet, who, PLACE, side), there = until(off, stands, quiet);
      expect(off).toMatchObject({ doing: "air", facing: side });
      expect((there.x - 200) * side).toBeGreaterThanOrEqual(BODY.width);
      expect(there).toMatchObject({ y: 0, facing: who.looks ? -side : side });
      // What's clicked where it was doesn't bring it back.
      expect(noticed(there, who, quiet, 250, 0, () => 0.6).target).toBeNull();
    }
    // At the end of the page it goes the other way; on a dialog it stays on that; peeking, held or petted it isn't pushed.
    expect(until(pushed(standingAt(490), who, PLACE, 1), stands).x).toBeLessThanOrEqual(490 - BODY.width);
    const edge: Place = { ...PLACE, floors: [{ from: 100, to: 400, height: 200 }], kept: true };
    expect(until(pushed({ ...pet, y: 200 }, who, edge, 1), stands, edge).y).toBe(200);
    for (const busy of [pickedUp(pet), putAway(pet, "left"), { ...pet, petting: true }]) expect(pushed(busy, who, PLACE, 1)).toBe(busy);
    if (who.cross) expect(pushed({ ...pet, pokes: 2 }, who, PLACE, 1).wish).toEqual([who.cross]);
  });

  it("goes to an urgent card and points that out, unless it's busy", () => {
    if (!who.alerts) return;
    const card = { left: 300, right: 500, top: 150, bottom: 50 }, place: Place = { ...PLACE, quiet: true, floors: [{ from: 300, to: 500, height: 150 }] }, pet = standingAt(20);
    // Under it, on the ground, where there's no room on it.
    const cases: [Place, string[], number][] = [[place, who.alerts.on, 150], [{ ...place, floors: [] }, who.alerts.under, 0]];
    for (const [where, does, y] of cases) {
      const there = until(alerted(pet, who, where, card), p => p.act?.id === does[0], where);
      expect(there).toMatchObject({ y });
      expect(Math.abs(there.x + BODY.width / 2 - 400)).toBeLessThan(BODY.width / 2);
      expect(until(there, p => p.act?.id === does[1], where).y).toBe(y);
    }
    for (const busy of [pickedUp(pet), { ...pet, pushed: true }, putAway(pet, "left"), goTo(pet, who, place, 300)]) expect(alerted(busy, who, place, card)).toBe(busy);
  });

  it("flies off to a side and peeks from there", () => {
    if (!who.peeks) return;
    for (const side of ["left", "right"] as const) {
      const off = flyOff(standingAt(200), who, PLACE, side, 120);
      expect(until(off, p => p.doing === "peek" && p.target === 0).x).toBe(side === "left" ? -BODY.width : PLACE.room + BODY.width);
      const there = until(off, p => p.doing === "peek" && p.target === null);
      expect(there).toMatchObject({ peeking: side, y: 120, facing: side === "left" ? 1 : -1 });
      expect(there).toMatchObject(peeksAt(there, PLACE, who));
      expect(until(comeOut(off, who, PLACE), stands).peeking).toBeNull();
    }
  });

  it("answers every click, whatever it's doing: looks there, runs there or does something", () => {
    const pet = standingAt(200), edge: Place = { ...PLACE, floors: [{ from: 100, to: 400, height: 200 }], kept: true };
    if (who.looks) for (const [x, height, facing, does] of [[500, 200, 1, "look"], [260, 300, 1, "look"], [500, 40, 1, "perk"], [0, 10, -1, "perk"]] as const) {
      expect(until(noticed(pet, who, PLACE, x, height, () => 0), p => p.act?.id === does)).toMatchObject({ facing, x: 200 });
    }
    if (who.looks) expect(noticed({ ...pet, y: 200 }, who, edge, 300, 0, () => 0).wish).toEqual(["low"]);
    const there = until(noticed(pet, who, PLACE, 500, 10, () => 0.6), p => stands(p) && p.target === null);
    if (who.looks) expect(Math.abs(there.x + BODY.width / 2 - 500)).toBeLessThanOrEqual(stride(who, "walk"));
    // On a dialog it stays there, however far off that was.
    expect(until(noticed({ ...pet, y: 200 }, who, edge, 590, 0, () => 0.6), p => stands(p) && p.target === null, edge).y).toBe(200);
    // Walking the other way, sitting, asleep, in the air or at something it has to finish: right after that, turned to it.
    const act = (id: string): Pet => ({ ...pet, doing: "act", act: { id, part: "on", rounds: 1 } });
    const others = [until({ ...pet, target: 400 }, p => p.doing === "walk"), act("sit"), act(who.acts.find(a => a.asleep)!.id), act("dizzy"), dropped({ ...pet, y: 60 })];
    for (const busy of others) for (const luck of [0, 0.6, 0.99]) {
      const answers = noticed(busy, who, PLACE, 0, 10, () => luck), [id] = answers.wish;
      expect(id).toBeDefined();
      expect(until(answers, p => p.act?.id === id && p.wish.length === 0 && p.act.part !== "out").facing).toBe(-1);
    }
  });

  it("does another thing of its own every time, and turns from one look to the next at once", () => {
    const random = luck(3), pet = standingAt(200);
    for (let i = 0, last: string | null = null; i < 40; i++) {
      const p = noticed({ ...pet, answered: last }, who, PLACE, 300, 10, random);
      if (p.wish.length && !who.looks?.some(l => l.does === p.wish[0])) { expect(p.wish[0]).not.toBe(last); last = p.answered; }
    }
    if (!who.looks) return;
    const looks = until(noticed(pet, who, PLACE, 500, 200, () => 0), p => p.act?.id === "look" && p.act.part === "on");
    expect(next(noticed(looks, who, PLACE, 0, 10, () => 0), PLACE, who, false)).toMatchObject({ facing: -1, act: { id: "perk", part: "on" } });
    // On its way to somewhere else it gets there first.
    const low: Place = { ...PLACE, floors: [{ from: 100, to: 400, height: 60 }] };
    expect(until(noticed(goTo(pet, who, low, 250, 60), who, low, 500, 200, () => 0), p => p.act?.id === "look", low).y).toBe(60);
  });

  it("reacts to the hub's messages by their kind, and only bad news wakes it", () => {
    const pet = standingAt(200);
    if (!who.told) return expect(told(pet, who, PLACE, "success", 300).doing).toBe("crouch");
    for (const news of ["info", "success", "warning", "error"] as const) {
      const walking = run(goTo(pet, who, PLACE, 500), 10), sitting: Pet = { ...pet, doing: "act", act: { id: "sit", part: "on", rounds: 5 } };
      for (const p of [pet, walking, sitting]) expect(until(until(told(p, who, PLACE, news, 0), does(who.told[news])), stands)).toBeDefined();
    }
    const asleep: Pet = { ...pet, doing: "act", act: { id: "sleep", part: "on", rounds: 20 } };
    expect(told(asleep, who, PLACE, "success", 0)).toBe(asleep);
    expect(until(told(asleep, who, PLACE, "error", 0), does(who.told.error))).toBeDefined();
    // Up on the message itself, and glad there.
    const low: Place = { ...PLACE, floors: [{ from: 100, to: 400, height: 60 }] };
    for (const id of [null, "sit", who.looks![0].does]) {
      const busy: Pet = id ? { ...pet, doing: "act", act: { id, part: "on", rounds: 5 } } : pet;
      expect(until(told(goTo(busy, who, low, 250, 60), who, low, "success", 250), does(who.told.success), low).y).toBe(60);
    }
    // Sent up to a dialog, it gets there all the same.
    const above: Place = { ...PLACE, floors: [{ from: 100, to: 400, height: 200 }], kept: true };
    const up = until(told(goTo(pet, who, above, 300, 200), who, above, "success", 0), p => stands(p) && !p.goal, above);
    expect(up.y).toBe(200);
  });

  it("stays on a dialog's edge, or beside it, and never runs where one works", () => {
    const edge = { from: 100, to: 400, height: 200 };
    const above: Place = { ...PLACE, floors: [edge], kept: true, quiet: true }, beside: Place = { ...PLACE, ground: { from: 500, to: 600 }, kept: true, quiet: true };
    for (const [place, x] of [[above, 200], [beside, 505]] as const) {
      const random = luck(7);
      let pet = until(goTo(standingAt(x), who, place, x + BODY.width / 2, 300), p => stands(p) && !p.goal && p.target === null, place);
      for (let i = 0; i < 20_000; i++) {
        pet = next(pet, place, who, true, random);
        expect(pet.doing).not.toBe("run");
        if (place === above) expect(pet.y).toBeGreaterThanOrEqual(200);
        else expect(pet.x).toBeGreaterThanOrEqual(500 - who.spare.behind);
      }
    }
  });

  it("goes beside a dialog from wherever it was", () => {
    const beside: Place = { ...PLACE, ground: { from: 420, to: 600 }, kept: true, quiet: true };
    const pet = until(goTo(standingAt(150), who, beside, 510), p => stands(p) && p.target === null, beside);
    expect(pet.x).toBeGreaterThanOrEqual(420 - who.spare.behind);
  });

  it("swings behind the pointer a step at a time, and comes to rest", () => {
    const swings = Object.keys(who.clips).filter(name => name.startsWith("held.back")).length;
    const steps = Array.from({ length: 2 * swings + 1 }, (_, i) => (i === swings ? "held" : i < swings ? `held.ahead${swings - i}` : `held.back${i - swings}`));
    const step = (pet: Pet) => steps.findIndex(name => who.clips[name].cells.includes(shown(pet, who).cell));
    let pet = pickedUp(standingAt(200)), at = step(pet), most = at, least = at;
    expect(at).toBe(swings);
    for (let i = 0; i < 300; i++) {
      if (i < 40) pet = heldAt(pet, who, PLACE, 210 + i * 6, 150, 16);
      pet = next(pet, PLACE, who, false);
      expect(Math.abs(step(pet) - at)).toBeLessThanOrEqual(1);
      at = step(pet); most = Math.max(most, at); least = Math.min(least, at);
    }
    // Not thrown about: past the middle it comes a step at most.
    expect([most, least >= swings - 1, at]).toEqual([2 * swings, true, swings]);
  });

  it("is petted while it's pressed, if it's the kind to be", () => {
    const ways = who.acts.filter(a => a.petted).map(a => a.id), pet = petted(standingAt(200), who, luck());
    if (!ways.length) return expect(pet).toEqual(standingAt(200));
    const long = until(pet, p => p.soothed > SOOTHED_MS / 2);
    expect(ways).toContain(long.act?.id);
    expect(stands(until(petEnough(long), stands))).toBe(true);
    // Let go of at once, it's still petted the once.
    expect(ways).toContain(until(petEnough(pet), p => p.doing === "act").act!.id);
    for (const [i, id] of ways.entries()) expect(petted(standingAt(0), who, () => i / ways.length).wish).toEqual([id]);
  });

  it("nods off petted for long, and sleeps on under the hand and after it", () => {
    const ways = who.acts.filter(a => a.asleep).map(a => a.id).sort(), slept = new Set<string>();
    for (let seed = 1; seed < 30; seed++) {
      const random = luck(seed * 7919);
      let pet = petted(standingAt(200), who, random), ms = 0;
      while (!sleeps(pet) && ms < 20_000) {
        ms += shown(pet, who).ms;
        // The mouse keeps stroking.
        pet = next(seed % 2 && pet.act?.part === "on" ? stroked(pet, who, (ms % 500) / 500, ms % 1000 < 500) : pet, PLACE, who, true, random);
      }
      expect(ms).toBeGreaterThan(SOOTHED_MS);
      expect(ms).toBeLessThan(SOOTHED_MS + 3000);
      slept.add(pet.act!.id);
      const under = run(pet, 3000, { wanders: true, random });
      expect(under.act).toMatchObject({ id: pet.act!.id, part: "on" });
      const alone = run(petEnough(under), 60, { wanders: true, random });
      expect(sleeps(alone)).toBe(true);
      // Petted again it sleeps on; tapped it wakes, and by itself in time.
      expect(petted(alone, who, random).act).toEqual(alone.act);
      expect(tapped(alone, who).act!.part).toBe("out");
      expect(stands(until(alone, stands))).toBe(true);
    }
    expect([...slept].sort()).toEqual(ways);
  });

  it("nods off only from petting without a break", () => {
    let pet = petted(standingAt(200), who, luck());
    for (let i = 0; i < 6; i++) {
      pet = until(pet, p => p.soothed > SOOTHED_MS * 0.7);
      pet = petted(run(petEnough(pet), 1), who, luck());
      expect(pet.soothed).toBe(0);
      expect(sleeps(pet)).toBe(false);
    }
  });

  it("has its head go with the hand that strokes it, and on by itself without one", () => {
    const on = until(petted(standingAt(200), who, luck()), pet => pet.act?.part === "on"), { cells } = who.clips[on.act!.id];
    let pet = on;
    const seen: number[] = [];
    for (const forward of [false, true, false, true, false]) for (const gone of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      pet = next(stroked(pet, who, forward ? gone : 1 - gone, forward), PLACE, who, false);
      seen.push(shown(pet, who).cell);
    }
    expect(seen).toEqual([...cells, ...cells.slice(0, 5)]);
    expect(run({ ...pet, soothed: 0 }, 30).frame).toBe(pet.frame);
    expect(run({ ...pet, hand: null }, 1).frame).toBe(pet.frame + 1);
    expect(stands(until(petEnough(pet), stands))).toBe(true);
  });

  it("knows where its head is, whichever way it faces", () => {
    const pet = { ...standingAt(200), y: 50 }, { from, to, low, high } = who.head, height = 50 + (low + high) / 2;
    expect(overHead(pet, who, 200 + from, height)).toBe(0);
    expect(overHead(pet, who, 200 + to, height)).toBe(1);
    expect(overHead({ ...pet, facing: -1 }, who, 300 - to, height)).toBe(1);
    expect(overHead(pet, who, 200 + from, 60)).toBeNull();
    expect(overHead(pet, who, 200 - 20, height)).toBeNull();
  });

  it("looks round to the mouse only now and then", () => {
    const looks = (mouse?: number) => {
      const random = luck(7);
      let turns = 0;
      for (let i = 0; i < 300; i++) {
        const pet = run({ ...standingAt(200), rest: 1, frame: who.clips.stand.cells.length - 1 }, 1, { wanders: true, random, place: { ...PLACE, mouse } });
        if (pet.facing === -1 && pet.doing === "stand" && pet.target === null) turns++;
      }
      return turns / 300;
    };
    expect(looks()).toBe(0);
    expect(looks(450)).toBe(0);
    expect(looks(20)).toBeGreaterThan(0.08);
    expect(looks(20)).toBeLessThan(0.25);
  });

  it("is dizzy dropped from high up, or shaken", () => {
    const high = until(dropped({ ...pickedUp(standingAt(200)), y: 260 }), does("dizzy"));
    if (who.cross) until(high, does(who.cross));
    // Straight from the landing, without standing up in between.
    const landed = until(dropped({ ...pickedUp(standingAt(200)), y: 260 }), p => p.doing === "land");
    expect(until(landed, p => p.doing !== "land").act?.id).toBe("dizzy");
    let pet = { ...pickedUp(standingAt(200)), y: 20 };
    for (let i = 0; i < 12; i++) for (let j = 0; j < 5; j++) pet = heldAt(pet, who, PLACE, 250 + (i % 2 ? 1 : -1) * (j - 2) * 20, 120, 16);
    until(dropped(pet), does("dizzy"));
  });

  it("lands on what's under it, and falls off its edge", () => {
    const place: Place = { ...PLACE, floors: [{ from: 200, to: 400, height: 90 }] };
    expect(floorUnder(place, 250, 100)).toBe(90);
    expect(floorUnder(place, 250, 80)).toBe(0);
    expect(floorUnder(place, 0, 100)).toBe(0);
    const pet = until({ ...dropped({ ...pickedUp(standingAt(250)), y: 140 }), vx: 0 }, stands, place);
    expect(pet.y).toBe(90);
    expect(until(goTo(pet, who, place, 540), p => stands(p) && p.y === 0, place).x).toBe(490);
    // Gone from under it, it falls.
    expect(until(pet, p => stands(p) && p.y === 0).x).toBe(pet.x);
  });

  it("goes to where it's sent on another surface and back, and stays on what it stands on by itself", () => {
    const place: Place = { ...PLACE, floors: [{ from: 40, to: 240, height: 180 }, { from: 260, to: 460, height: 180 }, { from: 40, to: 240, height: 60 }] };
    // Beside it, below it past its own edge, up through the lower one, and the ground right under it.
    let pet = standingAt(400);
    for (const [x, at, height] of [[140, 200, 180], [300, 200, 180], [100, 70, 60], [100, 300, 180], [100, 0, 0]]) {
      pet = until(goTo(pet, who, place, x, at), p => stands(p) && !p.goal && p.target === null && p.y === height, place);
      expect(Math.abs(pet.x + BODY.width / 2 - x)).toBeLessThanOrEqual(stride(who, "walk"));
      expect(pet.act).toBeNull();
    }
    const been = new Set<number>(), random = luck(5);
    for (let i = 0; i < 60_000; i++) {
      pet = next(pet, place, who, true, random);
      expect(pet.act?.id).not.toBe("dizzy");
      if (pet.doing === "stand") { been.add(pet.y); expect(floorUnder(place, pet.x, pet.y)).toBe(pet.y); }
    }
    expect([...been].sort((a, b) => a - b)).toEqual([0, 60, 180]);
  });

  it("comes down on what it was sent to, and not on the ground", () => {
    const place: Place = { room: 700, ceiling: 400, floors: [{ from: 40, to: 110, height: 200 }, { from: 250, to: 320, height: 120 }] };
    const on = (height: number, from: Pet) => {
      const seen: number[] = [];
      let pet = goTo(from, who, place, 285, height);
      for (let i = 0; i < 1500; i++) { const was = pet; pet = next(pet, place, who, false, luck()); const down = touchdown(was, pet, place); if (down.on >= 0) { seen.push(down.on); expect(down.hard).toBeGreaterThan(0); expect(down.hard).toBeLessThanOrEqual(1); } }
      return seen;
    };
    // From one straight to the other.
    expect(on(130, { ...standingAt(30), y: 200 })).toEqual([1]);
    expect(on(0, { ...standingAt(30), y: 200 })).toEqual([]);
  });

  it("naps up there now and then, and goes from one to another", () => {
    const place: Place = { room: 700, ceiling: 400, floors: [{ from: 40, to: 110, height: 200 }, { from: 250, to: 320, height: 120 }] };
    const ends = Array.from({ length: 300 }, (_, i) => {
      const pet = { ...standingAt(30), y: 200, rest: 1, calm: 30_000, frame: who.clips.stand.cells.length - 1 }, random = luck(i + 1);
      for (let j = 0; j < 5; j++) random();
      return next(pet, place, who, true, random);
    });
    const share = (is: (pet: Pet) => boolean) => ends.filter(is).length / ends.length;
    expect(share(sleeps)).toBeGreaterThan(0.08);
    expect(share(sleeps)).toBeLessThan(0.25);
    expect(share(pet => pet.goal?.y === 120)).toBeGreaterThan(share(pet => pet.goal?.y === 0));
  });

  it("gets to something far away in the air, over the ground if it can't fly", () => {
    const place: Place = { room: 700, ceiling: 400, floors: [{ from: 40, to: 110, height: 200 }, { from: 600, to: 670, height: 120 }] };
    let pet = goTo({ ...standingAt(30), y: 200 }, who, place, 635, 130), touched = false;
    for (let i = 0; i < 3000 && !(stands(pet) && pet.y === 120); i++) { pet = next(pet, place, who, false, luck()); touched ||= pet.y === 0; }
    expect(pet).toMatchObject({ doing: "stand", y: 120, x: 585 });
    expect(touched).toBe(!who.flies);
  });

  it("goes on to where it's sent in the air", () => {
    const place: Place = { ...PLACE, floors: [{ from: 40, to: 240, height: 180 }] };
    const up = until(goTo(standingAt(100), who, place, 140, 200), p => p.y > 20, place);
    expect(until(goTo(up, who, place, 400), p => stands(p) && !p.sent && p.y === 0 && p.target === null, place).x).toBeGreaterThan(300);
  });

  it("can be picked up on its way through the air", () => {
    const place: Place = { ...PLACE, floors: [{ from: 40, to: 240, height: 180 }] };
    const up = until(goTo(standingAt(100), who, place, 140, 200), p => p.y > 20, place);
    expect(until(dropped({ ...pickedUp(up), y: 100 }), stands, place)).toMatchObject({ y: 0, goal: null, trip: null });
  });

  it("stays inside, and does everything by itself in time", () => {
    for (const room of [0, 20, 171, 500]) {
      const did = new Set<string>(), random = luck(room + 3);
      let pet = standingAt(Math.round(room / 2));
      for (let i = 0; i < 60_000; i++) {
        pet = next(pet, { room, ceiling: 100 }, who, true, random);
        did.add(pet.act?.id ?? pet.doing);
        if (pet.x < -Math.max(who.spare.behind, who.spare.ahead) || pet.x > room + Math.max(who.spare.behind, who.spare.ahead) || pet.y < 0) throw new Error(`at ${pet.x}, ${pet.y} of ${room}`);
        shown(pet, who);
      }
      for (const { id, often, asleep, edge } of who.acts) if ((often && !edge) || asleep) expect(did).toContain(id);
      expect(did).toContain("air");
      // In little room it depends on how much of its body is empty.
      if (room > 100 || (room === 0 && 2 * Math.min(who.spare.behind, who.spare.ahead) < 2 * stride(who, "walk"))) expect(did.has("walk")).toBe(room > 100);
      if (room === 500) expect(did).toContain("run");
    }
  });

  it("comes back inside when the room shrinks, and stands without wandering", () => {
    expect(run(standingAt(400), 200, { place: { room: 100, ceiling: 100 } }).x).toBe(100 + who.spare.ahead);
    expect(run(standingAt(100), 2000)).toMatchObject({ x: 100, doing: "stand" });
  });
});

describe("the fox kit with a fortune", () => {
  it("has it in its mouth wherever it goes, and at the rope", () => {
    const has = (who: Character) => new Set(["stand", "blink", "start", "walk", "run", "sit"].flatMap(name => who.clips[name].cells));
    for (const cell of has(KIT_CARRYING)) expect(has(KIT)).not.toContain(cell);
    expect(Object.keys(KIT_CARRYING.clips).sort()).toEqual(Object.keys(KIT.clips).sort());
    expect(KIT_CARRYING.clips.tie).toEqual(KIT.clips.tie);
  });
});
