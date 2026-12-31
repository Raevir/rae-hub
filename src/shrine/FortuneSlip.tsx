// The day's fortune, on its paper, which unrolls: in a dialog, or on phones a sheet. A bad one can be tied to the
// shrine's rope.
import { GAMES, useHiddenGames } from "@reavir/games";
import { BottomSheet, Dialog, PLAIN_BUTTON, PRIMARY_BUTTON, useIsPhone } from "@reavir/ui";
import { type ReactNode, useLayoutEffect, useMemo, useRef } from "react";
import { useAccount } from "../account";
import { findModule } from "../modules";
import { fortuneOf, luckyOf } from "./fortunes";

const UNROLL_MS = 900;
/** Besides the games there are: FGO has a module of its own. */
const FGO = findModule("fgo");
const PLAYED = [...GAMES.map(({ id, name, icon }) => ({ id: id as string, name, icon: icon as string | undefined })), ...(FGO ? [{ id: FGO.id, name: FGO.name, icon: FGO.image }] : [])];

const MINCHO = "font-['Hiragino_Mincho_ProN','Yu_Mincho','MS_Mincho',serif]";

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="border-t border-[#e0b8a4] py-2.5">
      <dt className="text-sm font-semibold text-[#a32424]">{name}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}

/** `onTie`: for a bad one that isn't tied yet. */
export function FortuneSlip({ day, onClose, onTie }: { day: string; onClose: () => void; onTie?: () => void }) {
  const phone = useIsPhone();
  const hidden = useHiddenGames(useAccount().supabase);
  const { level, line, pulls, drops } = useMemo(() => fortuneOf(day), [day]);
  const lucky = hidden && luckyOf(day, PLAYED.filter(({ id }) => !(hidden as string[]).includes(id)));
  const paper = useRef<HTMLDivElement>(null);

  // Its room is there from the start: only what's seen of it grows.
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const unrolls = paper.current!.animate([{ clipPath: "inset(0 0 92% 0)" }, { clipPath: "inset(0)" }], { duration: UNROLL_MS, easing: "cubic-bezier(0.3, 0, 0.2, 1)" });
    return () => unrolls.cancel();
  }, []);

  const body = (
    <div ref={paper} className="mx-auto w-full max-w-sm bg-[#faf4e4] p-2 text-base text-[#3c2c2c] 2xl:max-w-md 2xl:text-lg">
      <div className="border-2 border-[#cc362a]">
        <p lang="ja" className={`bg-[#cc362a] py-1.5 text-center text-lg tracking-[0.3em] text-[#fffaec] ${MINCHO}`}>おみくじ</p>
        <div className="px-4 pt-4 pb-2 sm:px-6">
          <p lang="ja" className={`text-center text-6xl leading-tight text-[#a01e1e] 2xl:text-7xl ${MINCHO}`}>{level.kanji}</p>
          <p className="mt-1 text-center font-semibold">{level.name}</p>
          <p className="my-4 text-center text-balance">{line}</p>
          <dl>
            <Part name="Pulls">{pulls}</Part>
            <Part name="Drops">{drops}</Part>
            <Part name="Lucky game">
              <span className="flex h-8 min-w-0 items-center gap-2.5">
                {lucky?.icon && <img src={lucky.icon} alt="" draggable={false} className="size-8 shrink-0 rounded-lg object-cover" />}
                <span className="truncate">{lucky?.name}</span>
              </span>
            </Part>
          </dl>
        </div>
      </div>
    </div>
  );
  const buttons = (close: () => void) => onTie && (
    <>
      <button type="button" onClick={close} className={`${PLAIN_BUTTON} ml-auto`}>Keep</button>
      <button type="button" onClick={onTie} className={PRIMARY_BUTTON}>Tie it up</button>
    </>
  );
  return phone
    ? <BottomSheet title="Fortune" onClose={onClose} footer={onTie && (close => buttons(close))}>{body}</BottomSheet>
    : <Dialog title="Fortune" onClose={onClose} footer={buttons(onClose)}><div className="p-6">{body}</div></Dialog>;
}
