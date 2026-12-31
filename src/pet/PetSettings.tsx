// The hub's pet and the shrine's fox kit in the settings (components/Settings.tsx): how
// large each is, and everything it does, seen as they're changed, since the pet itself is under the sheet or
// on another page.
import { Segmented, square, Switch, useDragScroll, useStored } from "@reavir/ui";
import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "../components/icons";
import { type Character, characterOf, CHOICES, KIT, KIT_CARRYING } from "./characters";
import { BODY, type Preview, previews } from "./moves";
import { Playing } from "./Playing";
import { FRAME, pixelsAt, pixelSteps, toCss } from "./size";

/** Where the pet is: on every screen, or only the start screen. */
type Where = "everywhere" | "start";
/** The pet's character, scale (1: the usual size), where it is (everywhere, if not kept) and whether its hat is on
 *  (it is, if not kept), on this device. */
export const usePetChoice = () => useStored<{ character: string; scale: number; where?: Where; hat?: boolean }>("hub:pet", { character: CHOICES[0].id, scale: 1 });

/** The shrine's fox kit's scale, and whether it's there (it is, if not kept), on this device. */
export const useKitChoice = () => useStored<{ scale: number; shown?: boolean }>("hub:kit", { scale: 1 });

/** Every character's animations, the first of them standing. The kit's walk with the fortune is on its sheet too. */
const PREVIEWS = new Map<Character, Preview[]>(CHOICES.flatMap(c => (c.hatless ? [c, c.hatless] : [c])).map(character => [character, previews(character)] as const).concat([
  [KIT, [...previews(KIT), ...previews(KIT_CARRYING).filter(({ id }) => id === "walk").map(walk => ({ ...walk, id: "brings", name: "With a fortune" }))]],
]));

const TILE = "flex w-32 shrink-0 cursor-pointer flex-col items-center gap-2 overflow-hidden rounded-xl p-3 text-sm text-gray-100 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-300 sm:text-base @xl:w-full";
const tile = (chosen: boolean) => `${TILE} ${chosen ? "bg-sky-400/15 ring-1 ring-sky-300/50 ring-inset" : "bg-white/[0.04] hover:bg-white/[0.08]"}`;

const SLIDER = "block h-11 min-w-0 flex-1 cursor-pointer accent-amber-300 disabled:cursor-default";
const STEP = `h-11 w-11 sm:h-10 sm:w-10 ${square()} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:pointer-events-none`;

/** Round the pet in its box, in CSS px. */
const PADDING = 12;

interface ViewerProps {
  character: Character; preview: Preview; pixels: number; always: boolean;
  /** The most `pixels` can be: the box has room for that, and stays that size at every scale. */
  most: number;
  /** One drawing at a time, instead of playing. */
  stepping: boolean;
  onStepping: (stepping: boolean) => void;
}

/** An animation in its box, playing or a drawing at a time: from the one it was at, round and round. */
function Viewer({ character, preview: { frames, drawings, edge }, pixels, most, always, stepping, onStepping }: ViewerProps) {
  const [still, setStill] = useState(drawings[0]);
  const seen = useRef(still);
  const at = drawings.findIndex(({ cell }) => cell === still.cell), count = drawings.length;
  const step = (by: number) => setStill(drawings[(at + by + count) % count]);
  const toggle = (on: boolean) => {
    if (on) setStill(seen.current);
    onStepping(on);
  };
  return (
    <div className="flex min-w-0 flex-col gap-4 @xl:col-start-2 @xl:min-h-0">
      <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3">
        <Switch checked={stepping} onChange={toggle}>Frame by frame</Switch>
        <div className={`flex min-w-64 flex-1 items-center gap-3 transition-opacity ${stepping ? "" : "opacity-40"}`}>
          <button type="button" title="Previous frame" aria-label="Previous frame" disabled={!stepping} onClick={() => step(-1)} className={STEP}><ChevronLeft /></button>
          <input
            type="range"
            aria-label="Frame"
            min={1}
            max={count}
            value={at + 1}
            disabled={!stepping}
            onChange={e => setStill(drawings[Number(e.target.value) - 1])}
            className={SLIDER}
          />
          <button type="button" title="Next frame" aria-label="Next frame" disabled={!stepping} onClick={() => step(1)} className={STEP}><ChevronRight /></button>
          <span className="w-16 text-right text-sm whitespace-nowrap text-gray-100 tabular-nums sm:text-base">{stepping ? at + 1 : "–"} / {count}</span>
        </div>
      </div>

      {/* Room above it for a jump, a spell or its Z's; where the screen is short, less of that. */}
      <div
        className="flex items-end justify-center overflow-hidden rounded-xl bg-white/[0.03] ring-1 ring-white/[0.06] ring-inset"
        style={{ height: toCss((BODY.height + FRAME.above) * most) + PADDING * 2, minHeight: toCss(BODY.height * most) + PADDING * 2, paddingBlock: PADDING }}
      >
        <Playing character={character} frames={frames} pixels={pixels} always={always} edge={edge} still={stepping ? still : undefined} seen={seen} />
      </div>
    </div>
  );
}

/** Side by side where there's room: the animations on the left, scrolling by themselves; on phones
 *  they're a row that slides sideways. */
export function PetSettings() {
  const [pet, setPet] = usePetChoice();
  const [kit, setKit] = useKitChoice();
  const [whose, setWhose] = useState<"pet" | "kit">("pet");
  const [doing, setDoing] = useState<string | null>(null);
  const [stepping, setStepping] = useState(false);
  const list = useDragScroll<HTMLUListElement>();
  const range = useMemo(() => pixelSteps(), []);
  const { scale } = whose === "kit" ? kit : pet;
  const pixels = pixelsAt(scale, range);
  const setScale = (to: number) => (whose === "kit" ? setKit({ ...kit, scale: to }) : setPet({ ...pet, scale: to }));
  const current = whose === "kit" ? KIT : characterOf(pet);
  const all = PREVIEWS.get(current)!;
  const seen = all.find(({ id }) => id === doing) ?? all[0];
  const percent = `${Math.round((pixels / range.usual) * 100)}%`;
  const small = Math.max(1, Math.round(window.devicePixelRatio));

  return (
    <div className="@container h-full">
      <div className="grid gap-4 @xl:h-full @xl:grid-cols-[10rem_minmax(0,1fr)] @xl:grid-rows-[auto_minmax(0,1fr)] @xl:gap-x-6 @4xl:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 @xl:col-start-2">
          {/* As high as the scale, which may be beside it. */}
          <div className="flex min-h-11 items-center"><Segmented label="Pet" value={whose} onChange={setWhose} options={[["pet", characterOf(pet).name], ["kit", KIT.name]]} /></div>
          {whose === "kit" ? <Switch checked={kit.shown ?? true} onChange={shown => setKit({ ...kit, shown })}>Shown</Switch> : (
            <>
              {CHOICES.length > 1 && (
                <Segmented label="Character" value={current.id} onChange={character => setPet({ ...pet, character })} options={CHOICES.map(({ id, name }) => [id, name])} />
              )}
              <Segmented label="Shown on" value={pet.where ?? "everywhere"} onChange={where => setPet({ ...pet, where })} options={[["everywhere", "Everywhere"], ["start", "Start screen"]]} />
              {CHOICES.find(({ id }) => id === current.id)!.hatless && <Switch checked={pet.hat ?? true} onChange={hat => setPet({ ...pet, hat })}>Hat</Switch>}
            </>
          )}
          <div className="flex min-w-56 flex-1 items-center gap-3">
            <label className="text-sm text-gray-100 sm:text-base" htmlFor="pet-scale">Scale</label>
            <input
              id="pet-scale"
              type="range"
              min={0}
              max={range.steps.length - 1}
              value={range.steps.indexOf(pixels)}
              aria-valuetext={percent}
              onChange={e => setScale(range.steps[Number(e.target.value)] / range.usual)}
              className={SLIDER}
            />
            <span className="w-12 text-right text-sm text-gray-100 tabular-nums sm:text-base">{percent}</span>
          </div>
        </div>

        <ul ref={list} aria-label="Animations" className="flex min-w-0 gap-2 overflow-x-auto [scrollbar-width:none] @xl:col-start-1 @xl:row-span-2 @xl:row-start-1 @xl:grid @xl:min-h-0 @xl:content-start @xl:overflow-x-hidden @xl:overflow-y-auto @xl:overscroll-contain @xl:pr-2 @xl:[scrollbar-gutter:stable] @xl:[scrollbar-width:thin] @4xl:grid-cols-2">
          {all.map(({ id, name, frames, edge }) => (
            <li key={id} className="min-w-0 shrink-0">
              <button type="button" aria-pressed={id === seen.id} onClick={() => setDoing(id)} className={tile(id === seen.id)}>
                <Playing character={current} frames={frames} edge={edge} pixels={small} />
                <span className="w-full truncate text-center">{name}</span>
              </button>
            </li>
          ))}
        </ul>

        <Viewer
          key={`${current.sheet} ${seen.id}`}
          character={current}
          preview={seen}
          pixels={pixels}
          most={range.steps.at(-1)!}
          always={doing !== null}
          stepping={stepping}
          onStepping={setStepping}
        />
      </div>
    </div>
  );
}
