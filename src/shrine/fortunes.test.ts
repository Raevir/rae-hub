import { describe, expect, it } from "vitest";
import { DROPS, fortuneOf, LEVELS, luckyOf, PULLS } from "./fortunes";

const days = (count: number, from = "2027-01-01") => Array.from({ length: count }, (_, i) => new Date(Date.parse(`${from}T00:00Z`) + i * 86_400_000).toISOString().slice(0, 10));
const ROUND = LEVELS.reduce((sum, { days }) => sum + days, 0);

describe("the day's fortune", () => {
  it("is the same all day, and has all its parts from its own level", () => {
    for (const day of days(400)) {
      const fortune = fortuneOf(day);
      expect(fortuneOf(day)).toEqual(fortune);
      expect(fortune.level.lines).toContain(fortune.line);
      expect(PULLS[fortune.level.tone]).toContain(fortune.pulls);
      expect(DROPS[fortune.level.tone]).toContain(fortune.drops);
    }
  });

  it("is every level as often as it should be, over a round", () => {
    const n = Math.round(Date.parse("2027-01-01T00:00Z") / 86_400_000), start = days(ROUND)[(ROUND - (n % ROUND)) % ROUND];
    const drawn = days(ROUND, start).map(day => fortuneOf(day).level.kanji);
    for (const { kanji, days: often } of LEVELS) expect(drawn.filter(k => k === kanji)).toHaveLength(often);
  });

  it("comes to every line in the end", () => {
    const seen = new Set(days(3000).flatMap(day => { const { line, pulls, drops } = fortuneOf(day); return [line, pulls, drops]; }));
    for (const line of [...LEVELS.flatMap(l => l.lines), ...Object.values(PULLS).flat(), ...Object.values(DROPS).flat()]) expect(seen, line).toContain(line);
  });

  it("has a lucky game that stays, whichever others are turned off", () => {
    const games = ["genshin", "hsr", "zzz", "wuwa", "fgo"].map(id => ({ id }));
    for (const day of days(50)) {
      const lucky = luckyOf(day, games)!;
      for (const { id } of games) if (id !== lucky.id) expect(luckyOf(day, games.filter(g => g.id !== id))).toBe(lucky);
    }
    expect(new Set(days(200).map(day => luckyOf(day, games)!.id)).size).toBe(games.length);
    expect(luckyOf("2027-01-01", [])).toBeUndefined();
  });
});
