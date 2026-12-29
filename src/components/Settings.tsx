// The hub's settings, for every module: which games I play (@reavir/games). A game turned off is
// left out of Pulls (its overview and tabs) and of the calendar (its genre in the selects, its tasks
// in the lists, their reminders); its pulls and tasks stay, and come back when it's on again. And the
// start screen's pet; one group at a time, chosen in the title bar. A Dialog on desktop, a BottomSheet
// on phones; opened from the navigation's Settings.
import { GAMES, saveHiddenGames, useHiddenGames, type GameId } from "@reavir/games";
import { BottomSheet, Dialog, Segmented, Switch, useIsPhone } from "@reavir/ui";
import { useState } from "react";
import { useAccount } from "../account";
import { useHost } from "../host";
import { PetSettings } from "../pet/PetSettings";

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
    <ul aria-label="Games" className="grid gap-x-10 gap-y-1 sm:grid-cols-2">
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
  );
}

type Group = "games" | "pet";

export function HubSettings({ onClose }: { onClose: () => void }) {
  const phone = useIsPhone();
  const [group, setGroup] = useState<Group>("games");
  const groups = <Segmented<Group> label="Settings" value={group} onChange={setGroup} options={[["games", "Games"], ["pet", "Pet"]]} />;
  const body = group === "games" ? <GameSwitches /> : <PetSettings />;
  return phone
    ? <BottomSheet title="Settings" onClose={onClose} headerAction={groups} tall>{body}</BottomSheet>
    // A dialog's content brings its own room (as FGO's); the sheet has it.
    : <Dialog title="Settings" onClose={onClose} headerAction={groups} medium tall><div className="h-full p-6">{body}</div></Dialog>;
}
