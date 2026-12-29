// The characters the start screen's pet can be. Each has a sheet of frames and the list of its clips
// (scripts/draw-pet.mjs draws the fox's, draw-mage.mjs the mage's); one added here is in the pet's
// options. Every one has the clips moves.ts plays for moving about, and those of its own `acts`.
import mageSheet from "./mage.json";
import mage from "./mage.png";
import type { Act, Mover, Part } from "./moves";
import foxSheet from "./pet.json";
import fox from "./pet.png";

export interface Character extends Mover { id: string; name: string; sheet: string; rows: number }

/** Both have these: dizzy after a high drop or a shaking, and asleep when it's been quiet. */
const DIZZY: Act = { id: "dizzy", name: "Dizzy", rounds: [2, 3], whole: true };
const SLEEP: Act = { id: "sleep", name: "Sleeping", rounds: [12, 30], asleep: true };

/** The mage's staff and hat, to tap: with all the room beside and above them, or they'd be too small for a
 *  finger. */
const STAFF: Part = { from: 56, to: 100, low: 0, high: 80 }, HAT: Part = { from: 0, to: 56, low: 45, high: 80 };

export const CHARACTERS: Character[] = [
  {
    id: "fox", name: "Fox", sheet: fox, ...foxSheet, spare: { behind: 2, ahead: 3 }, heldSpare: { behind: 15, ahead: 1, above: 0 }, head: { from: 50, to: 94, low: 38, high: 76 },
    acts: [
      { id: "sit", name: "Sitting", rounds: [2, 6], often: 3, answer: true },
      { id: "dive", name: "Snow dive", rounds: [1, 3], often: 1, answer: true },
      { id: "pat", name: "Petted", rounds: [1, 1], petted: true },
      SLEEP, DIZZY,
    ],
  },
  {
    id: "mage", name: "Mage", sheet: mage, ...mageSheet, spare: { behind: 28, ahead: 20 }, heldSpare: { behind: 28, ahead: 27, above: 6 }, cross: "pout", flies: "sit", head: { from: 32, to: 60, low: 34, high: 60 },
    acts: [
      { id: "sit", name: "Sitting", rounds: [2, 6], often: 2, answer: true },
      { id: "read", name: "Reading", rounds: [3, 7], often: 2, answer: true },
      { id: "spell", name: "Spell", rounds: [1, 1], often: 1, answer: STAFF, whole: true },
      { id: "pout", name: "Pouting", rounds: [1, 2], whole: true },
      { id: "pat", name: "Petted", rounds: [1, 1], petted: true },
      { id: "bare", name: "Hat off", rounds: [1, 1], petted: true, answer: HAT },
      SLEEP, { id: "doze", name: "Dozing", rounds: [6, 15], asleep: true }, DIZZY,
    ],
  },
];

/** Those the pet can be, in the settings' order. */
export const CHOICES = CHARACTERS.filter(({ id }) => [
  // "fox", // Out for now, while the mage is worked on; all of it is still here.
  "mage",
].includes(id));

/** The chosen one, or the first when it can't be chosen. */
export const characterOf = (id: string) => CHOICES.find(c => c.id === id) ?? CHOICES[0];
