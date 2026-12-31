// The shrine's fortunes (omikuji): one a day, the same on every device, as it's worked out from the date alone.
// Playful ones, about the games and luck in general: nothing in them is about the day's tasks.

/** How good one is: what the pet makes of it, and only a bad one can be tied to the shrine's rope. */
export type Tone = "good" | "fair" | "bad";
export interface Level { kanji: string; name: string; tone: Tone; /** How many of a round's days it is. */ days: number; lines: string[] }

/** The levels of luck, best first. */
export const LEVELS: Level[] = [
  { kanji: "大吉", name: "Great luck", tone: "good", days: 2, lines: [
    "The stars line up, and for once they line up five in a row.",
    "What you've waited for is already on its way.",
    "Ask boldly today. The gods are in a giving mood.",
    "A golden light appears, and it isn't just the loading screen.",
    "Every door you knock on opens. A few open before you knock.",
    "Even the final boss forgets its second phase.",
  ] },
  { kanji: "中吉", name: "Fine luck", tone: "good", days: 2, lines: [
    "A good wind from behind. Keep walking.",
    "Something small goes right, and brings its friends.",
    "Patience pays out today, with a little interest.",
    "You find what you weren't looking for, and like it better.",
    "The path is clear, and someone left the chests unopened.",
  ] },
  { kanji: "小吉", name: "Small luck", tone: "good", days: 3, lines: [
    "A small blessing. Small ones stack.",
    "Purple is a lovely colour. Learn to enjoy it.",
    "One pleasant surprise, about the size of a rice ball.",
    "Luck looks your way, waves, and carries on.",
    "The treasure is modest, but nobody was guarding it.",
    "A quiet win today is still a win.",
  ] },
  { kanji: "吉", name: "Luck", tone: "good", days: 3, lines: [
    "Steady ground, clear sky. A fine time to begin something.",
    "What you build now, you'll be glad of in two patches' time.",
    "Trust the old team. It knows the way.",
    "An honest effort gets an honest reward.",
    "The fox approves. That's rarer than you think.",
  ] },
  { kanji: "末吉", name: "Luck to come", tone: "fair", days: 2, lines: [
    "Not yet, but not never. The luck is still loading.",
    "Save now, laugh later.",
    "The first try is for learning. The second one is for you.",
    "A slow start and a good ending, as in all the best stories.",
    "The seed is planted. Stop digging it up to look.",
  ] },
  { kanji: "凶", name: "Bad luck", tone: "bad", days: 1, lines: [
    "The coin lands on its edge, then falls the wrong way.",
    "Someone you already have would love to visit again.",
    "Today the chest is a mimic. Tomorrow it's a chest.",
    "Your luck stepped out for a moment. It left its shoes, so it's coming back.",
  ] },
  { kanji: "大凶", name: "Terrible luck", tone: "bad", days: 1, lines: [
    "So unlucky that it's almost impressive. Tell your friends.",
    "The only way from here is up. There's nothing below.",
    "The gods read this one twice and said sorry.",
    "Touch nothing shiny until midnight.",
  ] },
];

/** What it says of pulling, and of what drops, by how good it is. */
export const PULLS: Record<Tone, string[]> = {
  good: [
    "Ten at once. Don't look until the end.", "The 50/50 has been spoken to.", "Early, and on banner.", "Two in one ten isn't out of the question.", "One single pull, just to say hello.",
    "Skip the animation. Or don't. It's gold either way.", "Whoever you want is packing their bags.", "The weapon banner is safe. Yes, really.",
  ],
  fair: [
    "Save. The next banner is the one.", "Soft pity is a friend you haven't met yet.", "Close the banner. Close it. Good.", "Build pity in your heart, not on the banner.", "Your savings look lovely today. Leave them.",
  ],
  bad: [
    "All the way to hard pity, with a scenic view.", "The standard banner sends its regards.", "Lose this 50/50, and the next one is a promise.", "Three-star weapons need love too.", "Hide the premium currency from yourself.",
  ],
};
export const DROPS: Record<Tone, string[]> = {
  good: [
    "Crit rate and crit damage, on speaking terms.", "Every upgrade goes where you hoped.", "The right set, the right piece, the right stat.", "One run is enough. Suspicious, but enough.", "The rare one, twice.",
    "Speed. All of it into speed.", "A perfect goblet, just lying there.", "The last material you needed drops first.",
  ],
  fair: [
    "Good stats on the wrong set. Keep it anyway.", "Almost perfect. Best not to roll it again.", "Enough experience books for exactly one more level.", "One good piece, hiding in the inventory you never clean.", "Better tomorrow. The energy will keep.",
  ],
  bad: [
    "Flat defence. Again. And again.", "Four upgrades into flat HP.", "A flawless piece, for someone you don't have.", "The boss drops everything but that.", "Healing bonus on a circlet, with love.",
  ],
};

/** Always the same number for that text, 0 to 1. */
export function chance(text: string) {
  let hash = 2166136261;
  for (const c of text) hash = Math.imul(hash ^ c.codePointAt(0)!, 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
}
/** The `n`th of them, all of them in a round before any comes again, each round in another order. */
function dealt<T>(all: T[], n: number, name: string): T {
  const round = Math.floor(n / all.length);
  const order = all.map((one, i) => ({ one, at: chance(`${name} ${round} ${i}`) })).sort((a, b) => a.at - b.at);
  return order[n - round * all.length].one;
}

const DECK = LEVELS.flatMap(level => Array.from({ length: level.days }, () => level));

export interface Fortune { level: Level; line: string; pulls: string; drops: string }
/** That day's (YYYY-MM-DD). */
export function fortuneOf(day: string): Fortune {
  const n = Math.round(Date.parse(`${day}T00:00Z`) / 86_400_000), level = dealt(DECK, n, "level");
  return { level, line: dealt(level.lines, n, level.name), pulls: dealt(PULLS[level.tone], n, "pulls"), drops: dealt(DROPS[level.tone], n, "drops") };
}

/** The day's lucky one of these, by id: the same whichever others are left out. */
export const luckyOf = <T extends { id: string }>(day: string, all: T[]): T | undefined =>
  all.reduce<T | undefined>((best, one) => (!best || chance(`${day} ${one.id}`) > chance(`${day} ${best.id}`) ? one : best), undefined);
