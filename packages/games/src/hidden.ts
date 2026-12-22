// Which games are turned off (rae-hub: supabase/migrations/*_hub_games.sql, `hub_settings`): one
// setting for every module, changed in the hub's settings. Pulls leaves them out of its overview and
// tabs; the calendar leaves their genres out of its selects and their tasks out of its lists (the
// database works that out: `task_genres.game_hidden`, `tasks.genre_hidden`), and the server sends
// no reminders for them. Read once per account and page; a change here reaches every module at once.
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { GameId } from "./index";

let read: { user: string | undefined; hidden: Promise<GameId[]> } | null = null;
/** The last known, for a module that starts after it was read. */
let latest: GameId[] | null = null;
const listeners = new Set<(hidden: GameId[]) => void>();

function fail(error: { message: string; code?: string }): never {
  throw Object.assign(new Error(error.message), { code: error.code });
}

const userOf = async (supabase: SupabaseClient) => (await supabase.auth.getSession()).data.session?.user.id;

/** The games turned off: none before anything is saved. Read again after a failure. */
export async function loadHiddenGames(supabase: SupabaseClient): Promise<GameId[]> {
  const user = await userOf(supabase);
  if (read && read.user === user) return read.hidden;
  const hidden = Promise.resolve(supabase.from("hub_settings").select("hidden_games").maybeSingle()).then(({ data, error }) => {
    if (error) fail(error);
    return ((data as { hidden_games: GameId[] } | null)?.hidden_games ?? []);
  });
  read = { user, hidden };
  hidden.then(h => { latest = h; }, () => { if (read?.hidden === hidden) read = null; });
  return hidden;
}

function tell(hidden: GameId[]) {
  latest = hidden;
  if (read) read = { ...read, hidden: Promise.resolve(hidden) };
  for (const listener of listeners) listener(hidden);
}

/** Saves the games turned off: every module shows the change at once; put back if it couldn't be saved. */
export async function saveHiddenGames(supabase: SupabaseClient, hidden: GameId[]): Promise<void> {
  const before = latest ?? [];
  tell(hidden);
  const { error } = await supabase.from("hub_settings")
    .upsert({ hidden_games: hidden, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) {
    tell(before);
    fail(error);
  }
}

/** Calls `listener` with each change made in this page, until the returned function is called. */
export function onHiddenGamesChange(listener: (hidden: GameId[]) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The games turned off, kept up to date; null until read (or if it couldn't be). */
export function useHiddenGames(supabase: SupabaseClient): GameId[] | null {
  const [hidden, setHidden] = useState<GameId[] | null>(latest);
  useEffect(() => {
    let active = true;
    loadHiddenGames(supabase).then(h => active && setHidden(h), error => console.error("Couldn't read the games turned off", error));
    const stop = onHiddenGamesChange(setHidden);
    return () => { active = false; stop(); };
  }, [supabase]);
  return hidden;
}
