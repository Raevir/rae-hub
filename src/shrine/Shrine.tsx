// The start screen's shrine: a red gate at the left of the pet's ground, and the fox kit that lives by it. Tapped,
// the gate gives the day's fortune (fortunes.ts), once a day: the kit fetches it from the box and brings it to the
// pet, and it unrolls (FortuneSlip). A bad one can be tied to the gate's rope, which the kit does too; it hangs
// there for the rest of the day. The kit's size, and whether it's there, are in the pet's settings.
import { formatLocalDate, useStored } from "@reavir/ui";
import { useEffect, useMemo, useRef, useState } from "react";
import { KIT, KIT_CARRYING } from "../pet/characters";
import { Companion, type Errand, HOME_GROUND } from "../pet/Pet";
import { useKitChoice, usePetChoice } from "../pet/PetSettings";
import { present } from "../pet/present";
import { pixelsAt, pixelSteps, toCss } from "../pet/size";
import { FortuneSlip } from "./FortuneSlip";
import { fortuneOf, type Tone } from "./fortunes";
import { BOX, Gate, RING_MS, TIED } from "./Gate";

/** What's going on: the kit goes for the fortune, brings it, or takes a bad one back to the rope. */
type Doing = "nothing" | "fetching" | "bringing" | "tying";

/** Where the kit sits by itself, past the gate's right end, in the gate's pixels. */
const BY_THE_GATE = 112;
/** Between the kit's middle and the paper it holds up to the rope, in its own pixels. */
const REACH = 15;
/** Half of the pet and half of the kit, each in its own pixels: how near it comes with the fortune. */
const HERS = 18, ITS = 26;
/** The pet's seen what it says this long after it opens: by then she's on the dialog. */
const TOLD_MS = 1600;
const TELLS = { good: "success", fair: "info", bad: "error" } as const satisfies Record<Tone, string>;

export function Shrine() {
  const [kit] = useKitChoice(), [pet] = usePetChoice();
  const [kept, keep] = useStored<{ day: string; tied?: boolean } | null>("hub:fortune", null);
  const [doing, setDoing] = useState<Doing>("nothing");
  /** The day whose fortune is open. */
  const [open, setOpen] = useState<string | null>(null);
  const gate = useRef<HTMLDivElement>(null);
  const asked = useRef(0), timer = useRef(0), telling = useRef(0);
  const shown = kit.shown ?? true, tied = kept?.day === formatLocalDate(new Date()) && !!kept.tied;
  useEffect(() => () => { clearTimeout(timer.current); clearTimeout(telling.current); }, []);

  /** A place along the gate's picture, in CSS px from the page's left. */
  const along = (at: number) => gate.current!.getBoundingClientRect().left + at * toCss(pixelSteps().usual);

  const show = () => {
    const day = formatLocalDate(new Date());
    clearTimeout(timer.current);
    setDoing("nothing");
    setOpen(day);
    if (kept?.day === day) return;
    keep({ day });
    telling.current = window.setTimeout(() => present.tell?.(TELLS[fortuneOf(day).level.tone], window.innerWidth / 2), TOLD_MS);
  };
  const latest = useRef(show);
  latest.current = show;

  const onGate = () => {
    if (kept?.day === formatLocalDate(new Date()) || doing === "fetching" || doing === "bringing") return show();
    asked.current = performance.now();
    setDoing("fetching");
    if (!shown) timer.current = window.setTimeout(() => latest.current(), RING_MS);
  };
  const tie = () => {
    keep({ day: open!, tied: true });
    setOpen(null);
    setDoing(shown ? "tying" : "nothing");
  };

  const errand = useMemo<Errand | null>(() => {
    switch (doing) {
      case "fetching": return {
        to: () => along(BOX),
        // It waits until the fortune's out.
        then: () => { timer.current = window.setTimeout(() => setDoing("bringing"), Math.max(0, asked.current + RING_MS - performance.now())); },
      };
      case "bringing": return {
        to: from => {
          const her = present.middle?.() ?? null, apart = HERS * toCss(pixelsAt(pet.scale)) + ITS * toCss(pixelsAt(kit.scale));
          return her === null ? window.innerWidth / 2 : her + (from < her ? -apart : apart);
        },
        then: () => latest.current(),
      };
      case "tying": return { to: () => along(TIED) + REACH * toCss(pixelsAt(kit.scale)), act: "tie", facing: -1, then: () => setDoing("nothing") };
      default: return null;
    }
  }, [doing, pet.scale, kit.scale]);

  return (
    <>
      <div className={`pointer-events-none fixed left-(--hub-left) sm:ml-[3vw] ${HOME_GROUND}`}>
        <Gate ref={gate} look={doing === "fetching" ? "ring" : tied && doing !== "tying" ? "tied" : "still"} onTap={onGate} />
      </div>
      {shown && (
        <Companion
          character={doing === "bringing" || doing === "tying" ? KIT_CARRYING : KIT}
          scale={kit.scale}
          name="Fox kit"
          starts={() => along(BY_THE_GATE)}
          errand={errand}
        />
      )}
      {open && <FortuneSlip day={open} onClose={() => setOpen(null)} onTie={fortuneOf(open).level.tone === "bad" && !tied ? tie : undefined} />}
    </>
  );
}
