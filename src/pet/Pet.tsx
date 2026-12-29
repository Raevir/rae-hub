import { type MouseEvent, type PointerEvent, useEffect, useLayoutEffect, useRef } from "react";
import { characterOf } from "./characters";
import { ABOVE, aloft, BODY, dropped, type Floor, goTo, heldAt, next, overHead, Pet as State, petEnough, petted, pickedUp, type Place, shown, standingAt, stroked, tapped, touchdown, within } from "./moves";
import { usePetChoice } from "./PetSettings";
import { drawFrame } from "./picture";
import { landedOn, nudged } from "./wobble";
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

/** Half as wide as the pet is, in the picture's pixels, for what it runs into. */
const GIRTH = 16;

/** On what the pet can stand on, along its top edge: spread on the element. */
export const PET_FLOOR = { "data-pet-floor": "" };
/** Its corners are round: the pet's middle stays this far (CSS px) from its ends. */
const corner = (element: Element, width: number) => { const radius = getComputedStyle(element).borderTopLeftRadius; return radius.endsWith("%") ? (parseFloat(radius) / 100) * width : parseFloat(radius); };

/** A pet over all of the page's part it's put in (which is `relative`), its ground at the bottom of
 *  that: it goes about there and on every PET_FLOOR in it, does things by itself, or goes to where
 *  something that isn't a button is tapped. Tapped itself, it answers, by where; stroked over its head with the
 *  mouse, or by a finger that stays on it, it's petted, and in a while nods off; dragged, it's picked up, and falls when let go. Only its own figure is in the way of what's behind it. Its
 *  character and scale are in the settings (PetSettings). Moved without rendering again: it's a frame
 *  every 60 ms or less. */
export function Pet() {
  const ground = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const picture = useRef<HTMLCanvasElement>(null);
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
  /** A drag or petting ends with a click, which isn't a tap. */
  const notATap = useRef(false);
  const [choice] = usePetChoice();
  const character = characterOf(choice.character);
  const who = useRef(character);
  who.current = character;

  /** Where it can be, measured again when anything there changes size (`fit`). */
  const place = useRef<Place>({ room: 0, ceiling: 0 });
  /** What its floors were measured from, all of each (its place's `floors` are only their tops), and
   *  those it's in front of now. */
  const elements = useRef<Element[]>([]);
  const boxes = useRef<{ left: number; right: number; top: number; bottom: number }[]>([]);
  const passing = useRef(new Set<number>());
  const measure = () => {
    const { left, right, bottom, height } = ground.current!.getBoundingClientRect(), pixel = size.current;
    const ceiling = Math.floor(height / pixel - BODY.height) + ABOVE;
    boxes.current = [];
    const floors: Floor[] = elements.current.map(element => {
      const box = element.getBoundingClientRect(), inset = corner(element, box.width);
      boxes.current.push({ left: (box.left - left) / pixel, right: (box.right - left) / pixel, top: (bottom - box.top) / pixel, bottom: (bottom - box.bottom) / pixel });
      return { from: (box.left - left + inset) / pixel, to: (box.right - left - inset) / pixel, height: (bottom - box.top) / pixel };
    });
    // One with no room for it above has nothing to stand on: its head would be off the page.
    place.current = { mouse: place.current.mouse, room: Math.floor((right - left) / pixel - BODY.width), ceiling, floors: floors.map(f => (f.height <= ceiling ? f : { ...f, to: f.from - 1 })) };
  };

  const draw = () => {
    const { x, y, facing } = state.current!;
    const pixels = drawnAt.current;
    body.current!.style.transform = `translate(${toCss(Math.round(x * pixels))}px, ${toCss(-Math.round(y * pixels))}px) scaleX(${facing})`;
    drawFrame(picture.current!, who.current, shown(state.current!, who.current).cell, pixels);
  };

  /** What it comes past, or is dragged past, it runs into: that rocks, once each time. */
  const bump = (from: number) => {
    const { x, y } = state.current!, middle = x + BODY.width / 2;
    boxes.current.forEach(({ left, right, top, bottom }, i) => {
      const there = middle + GIRTH > left && middle - GIRTH < right && y < top - 2 && y + BODY.height - ABOVE > bottom;
      if (there && !passing.current.has(i) && x !== from) nudged(elements.current[i], x > from ? 1 : -1);
      if (there) passing.current.add(i);
      else passing.current.delete(i);
    });
  };

  /** The next frame now, and the ones after it each in its time. */
  const play = () => {
    clearTimeout(timer.current);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = performance.now(), flying = aloft(state.current!);
    // Falling and swinging go by the clock: its frames are too short to come on time.
    const was = state.current!;
    state.current = next(was, place.current, who.current, !still, Math.random, flying ? Math.min(40, now - played.current) : undefined);
    const { on, hard } = touchdown(was, state.current, place.current);
    if (on >= 0) {
      const { left, right } = boxes.current[on], middle = state.current.x + BODY.width / 2;
      landedOn(elements.current[on], picture.current!, ((middle - left) / (right - left)) * 2 - 1, hard);
    }
    bump(was.x);
    played.current = now;
    const moving = state.current.doing === "walk" || state.current.doing === "run";
    // With reduced motion it only moves when it's sent somewhere or touched.
    if (still && state.current.doing === "stand") state.current.frame = 0;
    draw();
    timer.current = window.setTimeout(play, shown(state.current, who.current).ms * (moving ? pace.current : 1));
  };

  useLayoutEffect(() => {
    const fit = () => {
      const before = size.current, was = state.current;
      // What it stands on, to have it there still when that's elsewhere.
      const on = was && !aloft(was) ? place.current.floors?.findIndex(f => f.height === was.y && was.x + BODY.width / 2 >= f.from && was.x + BODY.width / 2 <= f.to) ?? -1 : -1;
      const along = on < 0 ? 0 : (was!.x + BODY.width / 2 - place.current.floors![on].from) / (place.current.floors![on].to - place.current.floors![on].from);
      const pixels = pixelsAt(choice.scale);
      drawnAt.current = pixels;
      size.current = toCss(pixels);
      pace.current = Math.min(1, Math.sqrt(pixels / pixelSteps().usual));
      Object.assign(body.current!.style, bodySize(pixels));
      Object.assign(picture.current!.style, frameStyle(pixels));
      Object.assign(button.current!.style, figure(pixels));
      measure();
      const { room, floors = [] } = place.current;
      state.current ??= standingAt(Math.max(0, Math.round(room / 2)));
      // Another size: its middle stays where it is on the screen, and so does where it's going.
      if (before && before !== size.current) {
        const moved = (x: number) => Math.round(((x + BODY.width / 2) * before) / size.current - BODY.width / 2);
        const { x, y, target } = state.current;
        state.current = { ...state.current, x: moved(x), y: (y * before) / size.current, target: target === null ? null : moved(target) };
      }
      // On its way to where something was: it comes down on what there is.
      if (state.current.goal && was) state.current = aloft(state.current) || state.current.doing === "fly" ? dropped({ ...state.current, act: null, goal: null, trip: null, vx: 0 }) : { ...state.current, goal: null };
      const floor = floors[on];
      // Too large for there now, it falls.
      if (floor && floor.to < floor.from) state.current = dropped({ ...state.current, act: null, target: null, vx: 0 });
      else if (floor) state.current = { ...state.current, x: Math.round(floor.from + along * (floor.to - floor.from) - BODY.width / 2), y: floor.height };
      state.current = { ...state.current, x: within(state.current.x, place.current, who.current.spare, state.current.facing), y: Math.max(0, state.current.y) };
      draw();
    };
    // Another character may not have what this one was doing.
    if (state.current?.act && !character.acts.some(({ id }) => id === state.current!.act!.id)) state.current = { ...standingAt(state.current.x), y: state.current.y };
    if (state.current) state.current.wish = [];
    const page = ground.current!.parentElement!;
    elements.current = [...page.querySelectorAll("[data-pet-floor]")];
    fit();
    const observer = new ResizeObserver(fit);
    for (const element of [page, ...elements.current]) observer.observe(element);
    page.addEventListener("click", onPage);
    page.addEventListener("pointermove", onMouse);
    page.addEventListener("pointerleave", onMouseGone);
    return () => {
      observer.disconnect();
      page.removeEventListener("click", onPage);
      page.removeEventListener("pointermove", onMouse);
      page.removeEventListener("pointerleave", onMouseGone);
    };
  }, [choice.scale, character]);

  useEffect(() => {
    played.current = performance.now();
    play();
    return () => { for (const { current } of [timer, pressed, enough]) clearTimeout(current); };
  }, []);

  /** Standing, asleep or let go, it reacts at once; on its way, at the end of its stride. */
  const tell = (to: State) => {
    const at = state.current!;
    state.current = to;
    if (to.doing === "stand" || to.doing !== at.doing || to.act?.part !== at.act?.part) play();
  };

  /** Where that is, in the picture's pixels: from the left, and up from the ground. */
  const spot = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const { left, bottom } = ground.current!.getBoundingClientRect();
    return [(clientX - left) / size.current, (bottom - clientY) / size.current] as const;
  };

  /** Anywhere on the page that does nothing else. */
  const onPage = (event: globalThis.MouseEvent) => {
    if ((event.target as Element).closest("button, a, input")) return;
    tell(goTo(state.current!, who.current, place.current, ...spot(event)));
  };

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

  const onMouse = (event: globalThis.PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    place.current.mouse = spot(event)[0];
    if (!event.buttons) strokes(event);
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
    tell(dropped(state.current!));
  };
  const onTap = (event: MouseEvent) => {
    event.stopPropagation();
    if (!notATap.current) tell(tapped(state.current!, who.current, event.detail ? spot(event) : undefined));
    notATap.current = false;
  };

  return (
    // What's round the pet (a spell's light) may be past the sides, but never scrolls the page.
    <div ref={ground} className="pointer-events-none absolute inset-0 overflow-x-clip select-none">
      <div ref={body} className="absolute bottom-0 left-0">
        <canvas ref={picture} className="absolute max-w-none" />
        {/* The figure itself; however small, a finger's width to tap (`before`). */}
        <button
          ref={button}
          aria-label="Pet"
          onClick={onTap}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          className="pointer-events-auto absolute bottom-0 left-1/2 -translate-x-1/2 cursor-grab touch-none rounded-2xl [-webkit-touch-callout:none] before:absolute before:bottom-0 before:left-1/2 before:h-full before:min-h-11 before:w-full before:min-w-11 before:-translate-x-1/2 focus-visible:outline-2 focus-visible:outline-white/40 active:cursor-grabbing"
        />
      </div>
    </div>
  );
}
