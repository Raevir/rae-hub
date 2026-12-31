import { modules } from "../modules";
import { navigate } from "../router";
import { useHost } from "../host";
import { PET_FLOOR } from "@reavir/ui";
import { headroom } from "../pet/size";
import { Shrine } from "../shrine/Shrine";
import { Badge } from "./Badge";
import { ModuleIcon } from "./icons";
import { scatter } from "./scatter";
import { Version } from "./Version";

/** Where each module's picture is: somewhere else every time the app starts, and there until it's closed. */
const SPOTS = scatter(modules.length);

/** The hub's start: a picture per module, here and there on the page, and at the bottom, without the
 *  sidebar, which version this is, and the shrine on the ground. The pet goes about on all of it, the pictures too: over the highest and under the lowest there's
 *  room for one of the usual size. */
export function StartScreen() {
  const { badges } = useHost();
  const room = headroom();

  return (
    <main className="flex w-full flex-1 flex-col pb-[calc(var(--safe-bottom)+1.25rem)]">
      <h1 className="sr-only">Rae Hub</h1>

      <div className="relative flex-1" style={{ minHeight: `calc(${2 * room}px + 10rem)` }}>
        <ul className="absolute inset-x-4 sm:inset-x-8" style={{ top: room, bottom: room }}>
          {modules.map((module, i) => (
            <li
              key={module.id}
              className="absolute w-max"
              style={{ left: `${SPOTS[i].x * 100}%`, top: `${SPOTS[i].y * 100}%`, translate: `${SPOTS[i].before * -100}% ${SPOTS[i].y * -100}%` }}
            >
              <button
                {...PET_FLOOR}
                title={module.name}
                aria-label={module.name}
                onClick={() => navigate(`/m/${module.id}`)}
                className="relative block cursor-pointer rounded-[22.5%] shadow-lg shadow-black/40 transition duration-150 active:brightness-90
                  focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white/60"
              >
                <ModuleIcon module={module} size="lg" />
                {!!badges[module.id] && <Badge count={badges[module.id]} className="absolute -top-1.5 -right-1.5 ring-2 ring-[#020618]" />}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <Shrine />

      <Version className="flex flex-wrap justify-center gap-x-3 px-4 pt-3 text-xs sm:text-sm lg:hidden" />
    </main>
  );
}
