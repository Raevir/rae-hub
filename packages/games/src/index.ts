// The games I play, for the whole hub: Pulls tracks their pulls (with its own rules beside these:
// modules/pulls/src/games/games.ts), and the calendar's genres can each be one of them
// (task_genres.game). Which are turned off is one setting for every module (hidden.ts).
//
// Each game's icon: from the calendar's genre icons (its `genre-icons` bucket), so the two can part
// later. Silver Palace's came the other way: its 512px app icon, scaled to the calendar's icon size
// (128px WebP), then given to the calendar's genre too (`silverpalace-2.webp`).
import arknightsIcon from "./icons/arknights.webp";
import endfieldIcon from "./icons/endfield.webp";
import genshinIcon from "./icons/genshin.webp";
import hsrIcon from "./icons/hsr.webp";
import nteIcon from "./icons/nte.webp";
import silverPalaceIcon from "./icons/silverpalace.webp";
import wuwaIcon from "./icons/wuwa.webp";
import zzzIcon from "./icons/zzz.webp";

/** The games' ids, also in the database's checks (rae-hub: supabase/migrations/*_hub_games.sql). */
export type GameId = "genshin" | "hsr" | "zzz" | "wuwa" | "endfield" | "arknights" | "nte" | "silverpalace";

export interface GameInfo {
  id: GameId;
  name: string;
  /** For a tab or a narrow place. */
  short: string;
  /** A colour of its own, for charts: each a step of the dataviz palette's dark hues, near the game's own (Pulls' CHART_ORDER). */
  colour: string;
  /** Its icon's address (square, 128px). */
  icon: string;
}

/** In Pulls' order: its tabs and the hub's settings list them so. */
export const GAMES: GameInfo[] = [
  { id: "genshin", name: "Genshin Impact", short: "Genshin", colour: "#338ced", icon: genshinIcon },
  { id: "hsr", name: "Honkai: Star Rail", short: "Star Rail", colour: "#9887ef", icon: hsrIcon },
  { id: "zzz", name: "Zenless Zone Zero", short: "ZZZ", colour: "#d28e05", icon: zzzIcon },
  { id: "wuwa", name: "Wuthering Waves", short: "WuWa", colour: "#00a888", icon: wuwaIcon },
  { id: "endfield", name: "Arknights: Endfield", short: "Endfield", colour: "#e76624", icon: endfieldIcon },
  { id: "arknights", name: "Arknights", short: "Arknights", colour: "#eb6263", icon: arknightsIcon },
  { id: "nte", name: "Neverness to Everness", short: "NTE", colour: "#e24d8b", icon: nteIcon },
  { id: "silverpalace", name: "Silver Palace", short: "Silver Palace", colour: "#0aac23", icon: silverPalaceIcon },
];

export const gameInfo = (id: GameId): GameInfo => GAMES.find(g => g.id === id)!;

export const isGameId = (id: string): id is GameId => GAMES.some(g => g.id === id);

export { loadHiddenGames, onHiddenGamesChange, saveHiddenGames, useHiddenGames } from "./hidden";
