// The hub's settings, for every module: which games I play (@reavir/games). A game turned off is
// left out of Pulls (its overview and tabs) and of the calendar (its genre in the selects, its tasks
// in the lists, their reminders); its pulls and tasks stay, and come back when it's on again. A
// Dialog on desktop, a BottomSheet on phones; opened from the navigation's Settings.
import { GAMES, saveHiddenGames, useHiddenGames, type GameId } from "@reavir/games";
import { BottomSheet, Dialog, FIELD_HEADING, Switch, useIsPhone } from "@reavir/ui";
import { useAccount } from "../account";
import { useHost } from "../host";

function GameSwitches() {
  const { supabase } = useAccount();
  const { servicesFor } = useHost();
  const hidden = useHiddenGames(supabase);
  const toggle = (id: GameId, on: boolean) => {
    if (!hidden) return;
    saveHiddenGames(supabase, on ? hidden.filter(h => h !== id) : [...hidden, id])
      .catch(error => servicesFor("hub").toast(`Couldn't save the games: ${error instanceof Error ? error.message : error}`, "error"));
  };
  return (
    <section>
      <h3 className={`mb-2 ${FIELD_HEADING}`}>Games</h3>
      <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
        {GAMES.map(game => (
          <li key={game.id} className="min-w-0">
            <Switch checked={!hidden?.includes(game.id)} disabled={!hidden} onChange={on => toggle(game.id, on)} className="w-full">
              <span className="flex min-w-0 items-center gap-3">
                <img src={game.icon} alt="" width={128} height={128} draggable={false} className="size-8 shrink-0 rounded-lg bg-white/[0.04] object-cover" />
                <span className="truncate">{game.name}</span>
              </span>
            </Switch>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HubSettings({ onClose }: { onClose: () => void }) {
  const phone = useIsPhone();
  return phone
    ? <BottomSheet title="Settings" onClose={onClose}><GameSwitches /></BottomSheet>
    // A dialog's content brings its own room (as FGO's); the sheet has it.
    : <Dialog title="Settings" onClose={onClose}><div className="p-6"><GameSwitches /></div></Dialog>;
}
