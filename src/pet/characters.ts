// The characters the start screen's pet can be. Each has a sheet of frames and the list of its clips
// (scripts/draw-pet.mjs draws the fox's, draw-mage.mjs the mage's); one added here is in the pet's
// options. Every one has the clips moves.ts plays for moving about, and those of its own `acts`.
import mageSheet from "./mage.json";
import mage from "./mage.png";
import mageBareSheet from "./mage-bare.json";
import mageBare from "./mage-bare.png";
import type { Act, Mover, Part } from "./moves";
import foxSheet from "./pet.json";
import fox from "./pet.png";

export interface Character extends Mover {
  id: string; name: string; sheet: string; rows: number;
  /** The same one without its hat, if it can take that off. */
  hatless?: Character;
}

/** Both have these: dizzy after a high drop or a shaking, and asleep when it's been quiet. */
const DIZZY: Act = { id: "dizzy", name: "Dizzy", rounds: [2, 3], whole: true };
const SLEEP: Act = { id: "sleep", name: "Sleeping", rounds: [12, 30], asleep: true };

/** The mage's staff, to tap: with all the room beside and above it, or it'd be too small for a finger. */
const STAFF: Part = { from: 56, to: 100, low: 0, high: 80 };

export const CHARACTERS: Character[] = [
  {
    id: "fox", name: "Fox", sheet: fox, ...foxSheet, spare: { behind: 2, ahead: 3 }, head: { from: 50, to: 94, low: 38, high: 76 },
    acts: [
      { id: "sit", name: "Sitting", rounds: [2, 6], often: 3, answer: true },
      { id: "dive", name: "Snow dive", rounds: [1, 3], often: 1, answer: true },
      { id: "pat", name: "Petted", rounds: [1, 1], petted: true },
      SLEEP, DIZZY,
    ],
  },
  {
    id: "mage", name: "Mage", sheet: mage, ...mageSheet, spare: { behind: 28, ahead: 20 }, peeks: { from: 52, low: 30 }, cross: "pout", flies: "sit", wakes: "stretch", alerts: { on: ["startled", "low"], under: ["startled", "look"] }, notices: ["cheer", "spell"],
    looks: [{ does: "look", from: 14 }, { does: "perk", from: -20 }, { does: "low", from: -90 }],
    told: { success: "cheer", info: "perk", warning: "startled", error: "startled" }, head: { from: 32, to: 60, low: 34, high: 60 },
    acts: [
      { id: "sit", name: "Sitting", rounds: [2, 6], often: 2, answer: true },
      { id: "read", name: "Reading", rounds: [3, 7], often: 2, answer: true },
      { id: "perch", name: "Sitting on a card", rounds: [4, 9], often: 4, answer: true, edge: true },
      { id: "crossed", name: "Legs crossed", rounds: [3, 7], often: 2, answer: true },
      { id: "tiny", name: "Tiny book", rounds: [3, 6], often: 2, answer: true },
      { id: "twirl", name: "Twirling the staff", rounds: [1, 1], often: 1, bored: true, whole: true },
      { id: "sneeze", name: "Sneezing", rounds: [1, 1], often: 1, whole: true },
      { id: "garden", name: "Flower field", rounds: [1, 1], often: 1, answer: STAFF, whole: true },
      { id: "spell", name: "Spell", rounds: [1, 1], often: 1, answer: STAFF, whole: true },
      { id: "stretch", name: "Stretching", rounds: [1, 1], whole: true },
      { id: "pout", name: "Pouting", rounds: [1, 2], whole: true },
      { id: "look", name: "Looking up", rounds: [1, 1] },
      { id: "low", name: "Looking down", rounds: [1, 1] },
      { id: "cheer", name: "Cheering", rounds: [1, 1], whole: true },
      { id: "perk", name: "Curious", rounds: [1, 1], whole: true },
      { id: "startled", name: "Startled", rounds: [1, 1], whole: true },
      { id: "pat", name: "Petted", rounds: [1, 1], petted: true },
      SLEEP, { id: "doze", name: "Dozing", rounds: [6, 15], asleep: true }, DIZZY,
    ],
  },
];

const mageOne = CHARACTERS.find(({ id }) => id === "mage")!;
mageOne.hatless = { ...mageOne, ...mageBareSheet, sheet: mageBare };

/** Those the pet can be, in the settings' order. */
export const CHOICES = CHARACTERS.filter(({ id }) => [
  // "fox", // Out for now, while the mage is worked on; all of it is still here.
  "mage",
].includes(id));

/** The chosen one, or the first when it can't be chosen; with its hat, unless that's off. */
export function characterOf({ character, hat = true }: { character: string; hat?: boolean }) {
  const one = CHOICES.find(({ id }) => id === character) ?? CHOICES[0];
  return (!hat && one.hatless) || one;
}
