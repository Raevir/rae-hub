import { type MouseEvent, type PointerEvent, useEffect, useLayoutEffect, useRef } from "react";
import { PET_FLOOR, STILL_FLOOR, useStored } from "@reavir/ui";
import { useHost } from "../host";
import { type Character, characterOf } from "./characters";
import { ABOVE, alerted, aloft, BODY, comeOut, dropped, type Floor, flyOff, goTo, heldAt, letGoAt, next, noticed, overHead, Pet as State, peeksAt, petEnough, petted, pickedUp, type Place, pushed, putAway, shown, standingAt, stride, stroked, tapped, told, touchdown, within } from "./moves";
import { usePetChoice } from "./PetSettings";
import { drawFrame } from "./picture";
import { present } from "./present";
import { landedOn, lit, nudged } from "./wobble";
import { bodySize, figure, frameStyle, pixelsAt, pixelSteps, toCss } from "./size";

/** A pointer moved this far (CSS px) drags the pet; less is a tap. */
const DRAG = 6;
/** A finger on it this long (ms) without dragging pets it; then it drags only from this far (CSS px) off it. */
const PRESS = 350, PETTING_DRAG = 24;
/** The mouse going back and forth over its head this many times pets it: each time this far at least, in
 *  the picture's pixels, and no longer (ms) after the last. */
const STROKES = 3, STROKE = 8, STROKE_MS = 900;
/** The hand still for this long (ms), the petting is over; a finger still on it, that goes on by itself. */
const STILL = 600;

/** The mouse swept over it this fast (CSS px per ms), measured over this long (ms), pushes it aside. */
const SWEEP = 1.5, SWEEP_MS = 40;
/** A focus or a click this soon (ms) after a key came from that. */
const KEYED = 300;

/** Half as wide as the pet is, in the picture's pixels, for what it runs into. */
const GIRTH = 16;

/** An open dialog or sheet: `role="dialog"` is on its panel in every module. */
const DIALOG = "[role=dialog]";
/** A dialog hasn't moved for this many frames: it's where it opens. */
const STEADY = 4;
/** Room (in the picture's pixels) beside a dialog for the pet to stand there. */
const BESIDE = 56;
/** Along a dialog's top edge, where it comes down: past the middle, clear of a sheet's handle. */
const ALONG = 0.78;
/** Out of a tall sheet's way it peeks from the side, this far up the page. */
const ASIDE = 0.55;

/** It points out one urgent card at a time, this long (ms) after the last, and the first this long after it's come up; each once. */
const ALERTS = 60_000, FIRST_ALERT = 6000;
const pointedOut = new Set<string>();
/** That much of the card (the picture's pixels) is on the screen then. */
const SEEN_OF = 40;

const is = (element: Element, kind: typeof PET_FLOOR) => element.getAttribute("data-pet-floor") === kind["data-pet-floor"];
const isStill = (element: Element) => is(element, STILL_FLOOR);
/** Lower than this over the ground (the picture's pixels), something isn't worth getting up on: a card nearly
 *  scrolled off the page. */
const LEAST = 10;
/** How wide the light on a card's edge is (the picture's pixels). */
const LIGHT = 96;
/** Its corners are round: the pet's middle stays this far (CSS px) from its ends. */
const corner = (element: Element, width: number) => { const radius = getComputedStyle(element).borderTopLeftRadius; return radius.endsWith("%") ? (parseFloat(radius) / 100) * width : parseFloat(radius); };

/** The start screen's ground: above its version line. The shrine's gate stands on it too. */
export const HOME_GROUND = "bottom-[calc(var(--safe-bottom)+3.25rem)] lg:bottom-[calc(var(--safe-bottom)+1.25rem)]";

/** Somewhere one is sent for something: `to` that place (CSS px from the page's left, from where it is), where it
 *  does `act`, facing that way, and `then`. It gives up after a while, and it's as if it had been there. */
export interface Errand { to: (from: number) => number; act?: string; facing?: 1 | -1; then: () => void }
const ERRAND_MS = 14_000;
/** Near enough to bring something to, in the picture's pixels: half a stride of its run. */
const THERE = 20;

/** The hub's pet, unless it's only for the start screen (`home`) and this is another. */
export function Pet({ home }: { home: boolean }) {
  const [choice] = usePetChoice();
  return home || choice.where !== "start" ? <Going home={home} character={characterOf(choice)} scale={choice.scale} name="Pet" /> : null;
}

/** Another one on the start screen, beside the pet: it stays on the ground, begins at `starts` (CSS px from the
 *  page's left), and goes about its own business there, whatever is clicked or opens, or on an `errand`. */
export function Companion(props: { character: Character; scale: number; name: string; starts: () => number; errand: Errand | null }) {
  return <Going home {...props} />;
}

interface GoingProps {
  home: boolean; character: Character; scale: number; name: string;
  /** A Companion's. */
  starts?: () => number;
  errand?: Errand | null;
}

/** One pet over whatever screen is open, beside the hub's navigation, its ground at the bottom of the
 *  screen: it goes about there and on every PET_FLOOR, and does things by itself. At `home` it goes to where
 *  something that isn't a button is tapped; any other click it answers, looking there, running there or doing something; it looks at what the keyboard's focus goes to; and in a module it's calmer by itself. A dialog or sheet
 *  never covers it: it gets up on its top edge, or where there's no room above goes beside it, or (phones) peeks
 *  from the side until that's closed. Dragged past an edge or flicked to a side it's put away there, peeking,
 *  until it's tapped or taken back. Tapped itself, it answers, by where; stroked over its head with the
 *  mouse, or by a finger that stays on it, it's petted, and in a while nods off; the mouse swept over it quickly pushes it aside; dragged, it's picked up, and falls when let go. Only its own figure is in the way of what's behind it. It points out
 *  the cards that are urgent (urgentFloor). On desktop
 *  it can be dragged into the hub's sidebar and stays there, until it's dragged back. Its
 *  character and scale are in the settings (PetSettings). Moved without rendering again: it's a frame
 *  every 60 ms or less. */
function Going({ home, character, scale, name, starts, errand = null }: GoingProps) {
  const grounded = !!starts;
  const ground = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const picture = useRef<HTMLCanvasElement>(null);
  /** The light on the edge of the card it came down on: which, and how far along it (0 to 1). */
  const light = useRef<HTMLDivElement>(null);
  const lighted = useRef<{ element: Element; along: number } | null>(null);
  const state = useRef<State | null>(null);
  /** A pixel of the picture, in CSS px; 0 until it's measured. */
  const size = useRef(0);
  /** And in the screen's own. */
  const drawnAt = useRef(1);
  /** How long its walking frames are shown, against the usual: small, it trots, or it would take minutes. */
  const pace = useRef(1);
  const timer = useRef(0);
  const played = useRef(0);
  /** The finger or mouse on it: where it came down, and since when it drags. */
  const pointer = useRef<{ id: number; x: number; y: number; moved: number | null } | null>(null);
  const pressed = useRef(0);
  /** The strokes over its head: where the last one turned or has got to, which way it goes, how many
   *  there were, and when the last began. */
  const stroke = useRef({ x: 0, way: 0, count: 0, at: 0 });
  const enough = useRef(0);
  /** Where the mouse was last, back to SWEEP_MS ago. */
  const trail = useRef<{ x: number; y: number; at: number }[]>([]);
  /** A drag or petting ends with a click, which isn't a tap. */
  const notATap = useRef(false);
  const who = useRef(character);
  who.current = character;
  const { news } = useHost();
  const heard = useRef(news);
  /** Measures everything again. */
  const refit = useRef(() => {});
  const atHome = useRef(home);
  atHome.current = home;
  /** The dialog on top, while there's one: where it was last seen, for how many frames, and whether it went
   *  aside for that by itself. */
  const dialog = useRef<{ element: Element; top: number; steady: number } | null>(null);
  const aside = useRef(false);
  const following = useRef(0);
  /** On desktop it's in one of two places, and stays in the one it was put in: the page, or the hub's sidebar. */
  const [sidebar, setSidebar] = useStored("hub:pet-sidebar", false);
  const inSidebar = useRef(sidebar && !grounded);
  /** What it was sent for: since when, and whether it's there. */
  const sent = useRef<{ errand: Errand; since: number; there: boolean } | null>(null);
  /** When it may next point out a card. */
  const alertAt = useRef(0);
  /** What there is to stand on is another now. */
  const lookAgain = useRef(() => {});

  /** Where it can be, measured again when anything there changes size (`fit`). */
  const place = useRef<Place>({ room: 0, ceiling: 0 });
  /** What its floors were measured from, all of each (its place's `floors` are only their tops), and
   *  those it's in front of now. */
  const elements = useRef<Element[]>([]);
  const boxes = useRef<{ left: number; right: number; top: number; bottom: number }[]>([]);
  const passing = useRef(new Set<number>());
  /** On its card, wherever that has gone. */
  const placeLight = () => {
    if (!lighted.current) return;
    const { element, along } = lighted.current, { left, top } = ground.current!.getBoundingClientRect(), box = element.getBoundingClientRect();
    Object.assign(light.current!.style, { left: `${box.left - left}px`, top: `${box.top - top}px`, width: `${box.width}px`, borderRadius: getComputedStyle(element).borderRadius });
    light.current!.style.setProperty("--frame", `${element.getAttribute("data-pet-frame") ?? 2}px`);
    Object.assign((light.current!.firstElementChild as HTMLElement).style, { left: `${along * 100}%`, width: `${LIGHT * size.current}px` });
  };
  const measure = () => {
    const { left, right, top, bottom } = ground.current!.getBoundingClientRect(), pixel = size.current;
    const ceiling = Math.floor((bottom - top) / pixel - BODY.height) + ABOVE;
    boxes.current = [];
    const floors: Floor[] = elements.current.map(element => {
      const box = element.getBoundingClientRect(), inset = corner(element, box.width);
      boxes.current.push({ left: (box.left - left) / pixel, right: (box.right - left) / pixel, top: (bottom - box.top) / pixel, bottom: (bottom - box.bottom) / pixel });
      // A message slides in and out: it's where it stays in between.
      const slid = isStill(element) ? parseFloat(getComputedStyle(element).translate.split(" ")[1]) || 0 : 0;
      // Whole pixels, as its own places are, or it could be just past an end.
      return { from: Math.ceil((box.left - left + inset) / pixel), to: Math.floor((box.right - left - inset) / pixel), height: (bottom - box.top + slid) / pixel };
    });
    placeLight();
    // One with no room for it above has nothing to stand on: its head would be off the page.
    const all = floors.map(f => (f.height <= ceiling && f.height >= LEAST ? f : { ...f, to: f.from - 1 })), room = Math.floor((right - left) / pixel - BODY.width);
    place.current = { mouse: place.current.mouse, room, ceiling, floors: all, quiet: !atHome.current || inSidebar.current };
    // It may have just closed.
    if (!dialog.current || !elements.current.includes(dialog.current.element)) return;
    const { right: end } = boxes.current[0], beside = room + BODY.width - end;
    place.current.kept = true;
    if (all[0].to < all[0].from && beside >= BESIDE) place.current.ground = { from: end, to: room + BODY.width };
    // Nothing rocks a dialog.
    boxes.current = [];
  };

  /** The sidebar, down to the account's part, when it's there and wide enough for the pet. */
  const sidebarBox = () => {
    if (grounded) return null;
    const account = document.querySelector("[data-pet-sidebar]"), width = account?.closest("nav")?.getBoundingClientRect().width ?? 0;
    const { behind, ahead } = who.current.spare;
    return account && width >= (BODY.width - behind - ahead) * size.current ? { width, bottom: account.getBoundingClientRect().top } : null;
  };
  /** Its ground is where it's put: the page's by its classes, the sidebar's measured. */
  const layGround = () => {
    const box = inSidebar.current ? sidebarBox() : null;
    inSidebar.current = !!box;
    Object.assign(ground.current!.style, box ? { top: "0", left: "0", right: "auto", width: `${box.width}px`, bottom: `${window.innerHeight - box.bottom}px` } : { top: "", left: "", right: "", width: "", bottom: "" });
  };
  /** Dragged over to the other one: it stays under the pointer. */
  const changeGround = (to: boolean) => {
    const was = ground.current!.getBoundingClientRect();
    inSidebar.current = to;
    layGround();
    const now = ground.current!.getBoundingClientRect(), pet = state.current!;
    state.current = { ...pet, x: pet.x + (was.left - now.left) / size.current, y: pet.y + (now.bottom - was.bottom) / size.current };
    lookAgain.current();
  };
  const dialogs = () => (grounded ? [] : [...document.querySelectorAll(DIALOG)]);
  const floorsHere = () => (inSidebar.current || grounded ? [] : [...document.querySelectorAll("[data-pet-floor]")]);

  const draw = () => {
    const { x, y, facing } = state.current!;
    const pixels = drawnAt.current;
    body.current!.style.transform = `translate(${toCss(Math.round(x * pixels))}px, ${toCss(-Math.round(y * pixels))}px) scale(${facing}, ${state.current!.peeking === "top" && state.current!.target !== 1 ? -1 : 1})`;
    // Past an edge it's behind that, and what's seen of it is little to tap.
    button.current!.toggleAttribute("data-peeking", !!state.current!.peeking);
    // Carried over from one to the other, or in the narrow sidebar, it isn't cut off at the side.
    ground.current!.style.overflowX = inSidebar.current || state.current!.doing === "held" ? "visible" : "";
    ground.current!.style.overflowY = state.current!.peeking || y < 0 ? "clip" : "";
    drawFrame(picture.current!, who.current, shown(state.current!, who.current).cell, pixels);
  };

  /** What it comes past, or is dragged past, it runs into: that rocks, once each time. */
  const bump = (from: number) => {
    const { x, y } = state.current!, middle = x + BODY.width / 2;
    boxes.current.forEach(({ left, right, top, bottom }, i) => {
      const there = middle + GIRTH > left && middle - GIRTH < right && y < top - 2 && y + BODY.height - ABOVE > bottom;
      if (there && !passing.current.has(i) && x !== from && is(elements.current[i], PET_FLOOR)) nudged(elements.current[i], x > from ? 1 : -1);
      if (there) passing.current.add(i);
      else passing.current.delete(i);
    });
  };

  /** A card that needs seeing to, and hasn't been pointed out: off to that. */
  const pointOut = (now: number) => {
    if (dialog.current || document.hidden) return;
    const nameOf = (element: Element) => element.getAttribute("data-pet-urgent"), page = place.current.ceiling + BODY.height;
    const at = elements.current.findIndex((element, i) => nameOf(element) && !pointedOut.has(nameOf(element)!) && boxes.current[i]?.top > SEEN_OF && boxes.current[i].bottom < page - SEEN_OF);
    const to = at < 0 ? state.current! : alerted(state.current!, who.current, place.current, boxes.current[at]);
    if (to === state.current) return;
    pointedOut.add(nameOf(elements.current[at])!);
    alertAt.current = now + ALERTS;
    state.current = to;
  };

  /** Sent for something: there once it can go, then what it's there for, and that's that. */
  const onErrand = (now: number) => {
    const on = sent.current, pet = state.current!;
    if (!on) return;
    const { errand: { to, act, facing, then }, since, there } = on, over = () => { sent.current = null; then(); };
    if (now - since > ERRAND_MS) return over();
    // Near enough already: it stops at the end of its stride.
    if (!act && pet.doing === "walk" && pet.target !== null && Math.abs(pet.target - pet.x) <= THERE) state.current = { ...pet, target: null };
    if (pet.doing !== "stand" || pet.goal || pet.sent || pet.wish.length) return;
    if (there) return over();
    const { left } = ground.current!.getBoundingClientRect(), pixel = size.current;
    const going = goTo(pet, who.current, place.current, (to(left + (pet.x + BODY.width / 2) * pixel) - left) / pixel);
    const away = going.target === null ? 0 : Math.abs(going.target - pet.x);
    // For something it does there it goes as near as its strides get it.
    if (away > (act ? stride(who.current, "walk") : THERE)) { if (pet.target === null) state.current = { ...going, hurry: true }; }
    else if (!act) { state.current = { ...pet, target: null }; over(); }
    else if (pet.target === null) {
      on.there = true;
      state.current = { ...pet, facing: facing ?? pet.facing, wish: [act] };
    }
  };

  /** The next frame now, and the ones after it each in its time. */
  const play = () => {
    clearTimeout(timer.current);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = performance.now(), flying = aloft(state.current!);
    // Falling and swinging go by the clock: its frames are too short to come on time.
    const was = state.current!;
    state.current = next(was, place.current, who.current, !still && !sent.current, Math.random, flying ? Math.min(40, now - played.current) : undefined);
    const { on, hard } = touchdown(was, state.current, place.current);
    if (on >= 0 && boxes.current[on] && !isStill(elements.current[on])) {
      const element = elements.current[on], { left, right } = boxes.current[on], along = (state.current.x + BODY.width / 2 - left) / (right - left);
      if (is(element, PET_FLOOR)) landedOn(element, picture.current!, along * 2 - 1, hard);
      else {
        lighted.current = { element, along };
        placeLight();
        lit(light.current!, hard);
      }
    }
    bump(was.x);
    played.current = now;
    const moving = state.current.doing === "walk" || state.current.doing === "run";
    // With reduced motion it only moves when it's sent somewhere or touched.
    if (still && state.current.doing === "stand") state.current.frame = 0;
    if (!still && !grounded && now >= alertAt.current) pointOut(now);
    onErrand(now);
    draw();
    timer.current = window.setTimeout(play, shown(state.current, who.current).ms * (moving ? pace.current : 1));
  };

  useLayoutEffect(() => {
    const fit = () => {
      const before = size.current, was = state.current;
      // What it stands on, to have it there still when that's elsewhere.
      const on = was && !aloft(was) && !was.peeking ? place.current.floors?.findIndex(f => f.height === was.y && was.x + BODY.width / 2 >= f.from && was.x + BODY.width / 2 <= f.to) ?? -1 : -1;
      const along = on < 0 ? 0 : (was!.x + BODY.width / 2 - place.current.floors![on].from) / (place.current.floors![on].to - place.current.floors![on].from);
      const under = on < 0 ? null : elements.current[on];
      const goal = was?.goal, towards = goal && elements.current[place.current.floors?.findIndex(f => f.height === goal.y) ?? -1];
      const pixels = pixelsAt(scale);
      drawnAt.current = pixels;
      size.current = toCss(pixels);
      pace.current = Math.min(1, Math.sqrt(pixels / pixelSteps().usual));
      layGround();
      Object.assign(body.current!.style, bodySize(pixels));
      Object.assign(picture.current!.style, frameStyle(pixels));
      Object.assign(button.current!.style, figure(pixels, who.current.figure));
      const top = dialogs().at(-1);
      elements.current = inSidebar.current ? [] : top ? [top] : floorsHere();
      measure();
      const { room, floors = [] } = place.current;
      state.current ??= standingAt(starts ? Math.round(within(spot({ clientX: starts(), clientY: 0 })[0] - BODY.width / 2, place.current, who.current.spare)) : Math.max(0, Math.round(room / 2)));
      // Another size: its middle stays where it is on the screen, and so does where it's going.
      if (before && before !== size.current) {
        const moved = (x: number) => Math.round(((x + BODY.width / 2) * before) / size.current - BODY.width / 2);
        const { x, y, target } = state.current;
        state.current = { ...state.current, x: moved(x), y: (y * before) / size.current, target: target === null || state.current.doing === "peek" ? target : moved(target) };
      }
      if (state.current.peeking) {
        // At the edge still, wherever that is now; on its way there it gets there by itself.
        if (state.current.doing === "peek" && state.current.target === null) Object.assign(state.current, peeksAt(state.current, place.current, who.current));
        return draw();
      }
      if (state.current.doing === "held") return;
      const ahead = towards && floors[elements.current.indexOf(towards)];
      // Where it's going is still there, if elsewhere; or it comes down on what there is.
      if (goal && before === size.current && (!goal.y || (ahead && ahead.to >= ahead.from))) state.current = { ...state.current, goal: { ...goal, y: ahead ? ahead.height : 0 } };
      else if (state.current.goal && was) state.current = aloft(state.current) || state.current.doing === "fly" ? dropped({ ...state.current, act: null, goal: null, trip: null, vx: 0 }) : { ...state.current, goal: null };
      const floor = under ? floors[elements.current.indexOf(under)] : undefined;
      // Gone, or too large for there now, it falls.
      if (under && (!floor || floor.to < floor.from)) state.current = dropped({ ...state.current, act: null, target: null, vx: 0 });
      else if (floor) state.current = { ...state.current, x: Math.round(floor.from + along * (floor.to - floor.from) - BODY.width / 2), y: floor.height };
      state.current = { ...state.current, x: within(state.current.x, place.current, who.current.spare, state.current.facing), y: Math.max(0, state.current.y) };
      draw();
    };
    // Another character may not have what this one was doing.
    if (state.current?.act && !character.acts.some(({ id }) => id === state.current!.act!.id)) state.current = { ...standingAt(state.current.x), y: state.current.y };
    if (state.current) state.current.wish = [];
    /** The dialog's frame by frame, as it slides in, is dragged or changes: what's on it goes with it. */
    const follow = () => {
      const now = dialog.current;
      if (!now) return;
      const { top } = now.element.getBoundingClientRect();
      if (top !== now.top) { Object.assign(now, { top, steady: 0 }); fit(); }
      else if (++now.steady === STEADY) { fit(); makeWay(); }
      following.current = requestAnimationFrame(follow);
    };
    const observer = new ResizeObserver(() => fit());
    /** What there is to stand on, whenever something on the page comes or goes. */
    const look = () => {
      const top = dialogs().at(-1), before = elements.current;
      if (top !== dialog.current?.element) {
        cancelAnimationFrame(following.current);
        dialog.current = top ? { element: top, top: NaN, steady: 0 } : null;
        fit();
        if (top) follow();
        else if (aside.current) {
          aside.current = false;
          if (state.current!.peeking) tell(comeOut(state.current!, who.current, place.current));
        }
      } else if (!top) {
        const now = floorsHere();
        // They can be elsewhere too, by what came or went above them.
        if (now.length || before.length) fit();
      }
      for (const element of before) if (!elements.current.includes(element)) observer.unobserve(element);
      for (const element of elements.current) if (!before.includes(element)) observer.observe(element);
    };
    dialog.current = null;
    elements.current = [];
    refit.current = fit;
    lookAgain.current = () => { look(); fit(); };
    fit();
    look();
    for (const element of [ground.current!, ...elements.current]) observer.observe(element);
    let looking = 0, scrolling = 0;
    const changes = new MutationObserver(() => { looking ||= requestAnimationFrame(() => { looking = 0; look(); }); });
    changes.observe(document.body, { childList: true, subtree: true });
    const onScroll = () => { if (elements.current.length) scrolling ||= requestAnimationFrame(() => { scrolling = 0; fit(); }); };
    const events: [keyof WindowEventMap, (event: never) => void][] = [["click", onPage], ["keydown", onKey], ["keyup", onKey], ["focusin", onFocus], ["pointermove", onMouse], ["pointerdown", onPress], ["pointerup", onRelease], ["pointercancel", onRelease], ["scroll", onScroll], ["resize", fit]];
    for (const [name, on] of events) window.addEventListener(name, on as EventListener, true);
    document.documentElement.addEventListener("pointerleave", onMouseGone);
    return () => {
      observer.disconnect();
      changes.disconnect();
      for (const frame of [looking, scrolling, following.current]) cancelAnimationFrame(frame);
      for (const [name, on] of events) window.removeEventListener(name, on as EventListener, true);
      document.documentElement.removeEventListener("pointerleave", onMouseGone);
    };
  }, [scale, character]);

  useEffect(() => {
    played.current = performance.now();
    alertAt.current = played.current + FIRST_ALERT;
    play();
    return () => { for (const { current } of [timer, pressed, enough]) clearTimeout(current); };
  }, []);

  /** Standing, asleep or let go, it reacts at once; on its way, at the end of its stride. */
  const tell = (to: State) => {
    const at = state.current!;
    state.current = to;
    if (to.doing === "stand" || to.doing !== at.doing || to.act?.part !== at.act?.part) play();
  };

  useEffect(() => {
    sent.current = errand && { errand, since: performance.now(), there: false };
    if (!errand) return;
    // Whatever it's doing it gets up from.
    const { x } = state.current!;
    tell(goTo(state.current!, who.current, place.current, x + BODY.width / 2));
  }, [errand]);

  // The others on the page know where it is, and can tell it something.
  useEffect(() => {
    if (grounded) return;
    present.middle = () => {
      if (inSidebar.current || state.current!.peeking) return null;
      const { left, right } = button.current!.getBoundingClientRect();
      return (left + right) / 2;
    };
    present.tell = (what, x) => tell(told(state.current!, who.current, place.current, what, spot({ clientX: x, clientY: 0 })[0]));
    return () => { present.middle = present.tell = undefined; };
  }, []);

  // A new message at the bottom of the screen, in its middle; where that would cover it, it gets up on it.
  useEffect(() => {
    if (grounded || news === heard.current) return;
    heard.current = news;
    if (!news) return;
    refit.current();
    const pet = state.current!, reacts = (to: State) => told(to, who.current, place.current, news.type, spot({ clientX: window.innerWidth / 2, clientY: 0 })[0]);
    if (reacts(pet) === pet) return;
    const middle = pet.x + BODY.width / 2, messages = (place.current.floors ?? []).filter((f, i) => isStill(elements.current[i]) && f.to >= f.from);
    const covered = !pet.peeking && messages.some(f => pet.y < f.height && middle + GIRTH > f.from && middle - GIRTH < f.to), [top] = messages;
    tell(reacts(covered ? goTo(pet, who.current, place.current, Math.max(top.from, Math.min(top.to, middle)), top.height) : pet));
  }, [news]);

  /** Where that is, in the picture's pixels: from the left, and up from the ground. */
  const spot = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const { left, bottom } = ground.current!.getBoundingClientRect();
    return [(clientX - left) / size.current, (bottom - clientY) / size.current] as const;
  };

  /** A dialog is open, and where it stays: out of its way. */
  const makeWay = () => {
    const pet = state.current!, { floors = [], room, ground: beside } = place.current, [edge] = floors;
    if (inSidebar.current || pet.doing === "held" || pet.peeking) return;
    if (edge && edge.to >= edge.from) return tell(goTo(pet, who.current, place.current, edge.from + (edge.to - edge.from) * ALONG, edge.height));
    if (beside) return tell(goTo(pet, who.current, place.current, (beside.from + beside.to) / 2));
    if (!who.current.peeks || !window.matchMedia("(width < 40rem)").matches) return;
    aside.current = true;
    tell(flyOff(pet, who.current, place.current, pet.x > room / 2 ? "right" : "left", (place.current.ceiling + BODY.height) * ASIDE));
  };

  /** Anywhere on the page: at home, where that does nothing else, it goes there; elsewhere it answers it. */
  const onPage = (event: globalThis.MouseEvent) => {
    const at = event.target as Element;
    if (grounded || ground.current!.contains(at)) return;
    // From the keyboard, or by the page itself: that's nowhere.
    if (!event.detail) {
      if (byKey()) tell(noticed(state.current!, who.current, place.current, ...middleOf(at)));
      return;
    }
    const goes = atHome.current && !inSidebar.current && !dialog.current && at.closest("main") && !at.closest("button, a, input");
    tell((goes ? goTo : noticed)(state.current!, who.current, place.current, ...spot(event)));
  };
  const keyed = useRef(-Infinity);
  const onKey = (event: KeyboardEvent) => { keyed.current = event.timeStamp; };
  const byKey = () => performance.now() - keyed.current < KEYED;
  const middleOf = (element: Element) => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return spot({ clientX: (left + right) / 2, clientY: (top + bottom) / 2 });
  };
  /** The keyboard's focus goes somewhere (Tab, the arrows): its eyes follow. */
  const onFocus = (event: FocusEvent) => {
    const at = event.target;
    if (!grounded && at instanceof Element && byKey() && !ground.current!.contains(at)) tell(noticed(state.current!, who.current, place.current, ...middleOf(at), () => 0));
  };
  /** While something else on the page is dragged, it isn't in the way of where that's dropped. */
  const onPress = (event: globalThis.PointerEvent) => {
    if (!ground.current!.contains(event.target as Element)) button.current!.style.pointerEvents = "none";
  };
  const onRelease = () => { button.current!.style.pointerEvents = ""; };

  /** A hand moves over its head, or somewhere else: enough strokes pet it (a finger already does), and
   *  its head goes with them. */
  const strokes = (event: globalThis.PointerEvent | PointerEvent) => {
    const pet = state.current!, [x, height] = spot(event), over = overHead(pet, who.current, x, height), last = stroke.current;
    if (over === null) return;
    const gone = x - last.x;
    if (!last.way && !last.count) stroke.current = { x, way: 0, count: 1, at: event.timeStamp };
    else if (Math.sign(gone) === last.way) last.x = x;
    else if (Math.abs(gone) >= STROKE) stroke.current = { x, way: Math.sign(gone), count: !last.way || event.timeStamp - last.at < STROKE_MS ? last.count + (last.way ? 1 : 0) : 1, at: event.timeStamp };
    const { way, count } = stroke.current;
    if (!pet.petting && count >= STROKES) tell(petted(pet, who.current));
    if (!state.current!.petting || !way) return;
    state.current = stroked(state.current!, who.current, over, way === state.current!.facing);
    clearTimeout(enough.current);
    enough.current = window.setTimeout(() => {
      state.current = pointer.current ? { ...state.current!, hand: null } : petEnough(state.current!);
      stroke.current.count = stroke.current.way = 0;
    }, STILL);
  };

  /** The mouse goes quickly over its middle, to a side: it's pushed that way. One that comes to it slows down
   *  before that. */
  const sweeps = (event: globalThis.PointerEvent) => {
    const now = { x: event.clientX, y: event.clientY, at: event.timeStamp }, last = trail.current.at(-1);
    trail.current = [...trail.current.filter(({ at }) => now.at - at <= SWEEP_MS), now];
    const [first] = trail.current, across = now.x - first.x;
    if (!last || last.at < first.at || Math.abs(across) < SWEEP * (now.at - first.at) || Math.abs(across) <= Math.abs(now.y - first.y)) return;
    const box = button.current!.getBoundingClientRect(), middle = (box.left + box.right) / 2;
    if ((last.x - middle) * (now.x - middle) > 0 || last.x === now.x) return;
    const y = last.y + ((now.y - last.y) * (middle - last.x)) / (now.x - last.x);
    if (y < box.top || y > box.bottom) return;
    const to = pushed(state.current!, who.current, place.current, across > 0 ? 1 : -1);
    if (to === state.current) return;
    played.current = performance.now();
    tell(to);
  };

  const onMouse = (event: globalThis.PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    place.current.mouse = spot(event)[0];
    if (event.buttons) return;
    sweeps(event);
    strokes(event);
  };
  const onMouseGone = () => { place.current.mouse = undefined; };

  const onPointerDown = (event: PointerEvent) => {
    notATap.current = false;
    if (event.button || pointer.current) return;
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: null };
    button.current!.setPointerCapture(event.pointerId);
    // The mouse pets by stroking.
    if (event.pointerType === "mouse") return;
    pressed.current = window.setTimeout(() => {
      const to = petted(state.current!, who.current);
      if (to === state.current) return;
      notATap.current = true;
      tell(to);
    }, PRESS);
  };
  const onPointerMove = (event: PointerEvent) => {
    const held = pointer.current;
    if (held?.id !== event.pointerId) return;
    if (held.moved === null) {
      if (state.current!.petting && event.pointerType !== "mouse") {
        const box = button.current!.getBoundingClientRect();
        const off = Math.max(box.left - event.clientX, event.clientX - box.right, box.top - event.clientY, event.clientY - box.bottom);
        if (off < PETTING_DRAG) return strokes(event);
      } else if (Math.hypot(event.clientX - held.x, event.clientY - held.y) < DRAG) return;
      clearTimeout(pressed.current);
      held.moved = event.timeStamp;
      played.current = performance.now();
      tell(pickedUp(state.current!));
    }
    const box = sidebarBox(), over = !!box && event.clientX < box.width;
    if (over !== inSidebar.current) changeGround(over);
    const { x } = state.current!;
    state.current = heldAt(state.current!, who.current, place.current, ...spot(event), event.timeStamp - held.moved);
    held.moved = event.timeStamp;
    bump(x);
    draw();
  };
  const onPointerEnd = (event: PointerEvent) => {
    const held = pointer.current;
    if (held?.id !== event.pointerId) return;
    pointer.current = null;
    clearTimeout(pressed.current);
    if (state.current!.petting) state.current = petEnough(state.current!);
    if (held.moved === null) return;
    notATap.current = true;
    played.current = performance.now();
    // The pointer taken away by the system isn't let go anywhere.
    const side = event.type === "pointerup" && !inSidebar.current ? letGoAt(state.current!, who.current, place.current, ...spot(event)) : null;
    aside.current = false;
    if (!grounded) setSidebar(inSidebar.current);
    tell(side ? putAway(state.current!, side) : dropped(state.current!));
  };
  const onTap = (event: MouseEvent) => {
    event.stopPropagation();
    if (!notATap.current && state.current!.peeking) {
      aside.current = false;
      tell(comeOut(state.current!, who.current, place.current));
    } else if (!notATap.current) tell(tapped(state.current!, who.current, event.detail ? spot(event) : undefined, Math.random, place.current));
    notATap.current = false;
  };

  return (
    // What's round the pet (a spell's light) may be past the sides, but never scrolls the page.
    // In front of dialogs and sheets while there's one, and of the phone's top bar then, else only of the pages and their bars. The hub's messages
    // and open dropdowns are over it. At home the ground is above the version line.
    <div
      ref={ground}
      className={`pointer-events-none fixed top-(--hub-top) right-0 left-(--hub-left) overflow-x-clip select-none ${grounded ? "z-140" : "z-155 [body:has([role=dialog])_&]:top-(--safe-top) [body:has([role=dialog])_&]:z-310"}
        ${home ? HOME_GROUND : "bottom-[calc(var(--safe-bottom)+var(--module-bottom-bar))]"}`}
    >
      <div ref={light} aria-hidden className="absolute h-14 overflow-hidden opacity-0">
        {/* The blue of the mage's staff. */}
        <div className="absolute inset-y-0 -translate-x-1/2 bg-[radial-gradient(50%_100%_at_50%_0,rgb(109_198_223/0.4),transparent)] before:absolute before:inset-x-0 before:top-0 before:h-(--frame) before:bg-linear-to-r before:from-transparent before:via-[#6dc6df] before:to-transparent" />
      </div>
      <div ref={body} className="absolute bottom-0 left-0">
        <canvas ref={picture} className="absolute max-w-none" />
        {/* The figure itself; however small, a finger's width to tap (`before`). */}
        <button
          ref={button}
          aria-label={name}
          onClick={onTap}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          className="pointer-events-auto absolute bottom-0 left-1/2 -translate-x-1/2 cursor-grab touch-none rounded-2xl [-webkit-touch-callout:none] before:absolute before:bottom-0 before:left-1/2 before:h-full before:min-h-11 before:w-full before:min-w-11 before:-translate-x-1/2 data-peeking:before:h-[calc(100%+1rem)] data-peeking:before:w-[calc(100%+2.5rem)] focus-visible:outline-2 focus-visible:outline-white/40 active:cursor-grabbing"
        />
      </div>
    </div>
  );
}
