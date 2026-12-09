// The calendar's screens use the same rules and wording as the server job (repeat previews, the
// desktop app's start-up summary), so the calendar keeps exact copies of these files in its
// src/shared/: it still builds and runs on its own, outside the hub. The originals are here; after
// changing one, copy it over (see README.md, "Backend (Supabase)").
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SHARED = ["recurrenceRules.ts", "notificationText.ts", "timezone.ts"];

const read = (url: URL) => readFileSync(fileURLToPath(url), "utf8").replace(/\r\n/g, "\n");

describe("the calendar's copies of the shared server code", () => {
  for (const file of SHARED) {
    it(`modules/calendar/src/shared/${file} matches supabase/functions/_shared/${file}`, () => {
      const original = read(new URL(`./${file}`, import.meta.url));
      const copy = read(new URL(`../../../modules/calendar/src/shared/${file}`, import.meta.url));
      expect(copy).toBe(original);
    });
  }
});
