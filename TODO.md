# TODO

Open work first; below it, what was decided and done, in short (the details are in git history).

## Pulls

A module (`modules/pulls`, repository gacha-pulls) replacing the Google Sheet of my top-rarity
pulls: Genshin, HSR (collab banners too), ZZZ, WuWa, Endfield, Arknights, NTE, Silver Palace. Pulls added by hand; the
sheet's data imported once from its backup (`../gacha-sheet-backup`, the sheet itself is private).

- [ ] [Manual] MArknights elusine name
- [ ] Arknights' standard rows have no dates, so their banner has no per-month or rate chart. Their
      names are the featured operators, mostly featured more than once, so a name doesn't give a date
- [ ] Fetch each game's banner and store the images and the data the same way a character is stored. Only Arknights' limited banners are in so far; a pull without a date already
      takes its banner's start from these lists (`bannerDates.ts`)
- [ ] Then: banners picked in a pull's form the way a unit is (UnitPicker), from these lists;
      Endfield's featured count and carry-over following the picked banner; the banner's picture
      in the history
- [x] A sharper Silver Palace icon (`src/assets/games/silverpalace.webp`, also the calendar's
      genre icon, `silverpalace-2.webp`): from its 512px app icon
- [x] Currency and planner (the sheet's Main and Other tabs): a Planner tab after a game's banners
      (`Planner.tsx`): what I hold, my income, and by a date the pulls, the chances of the top
      rarity and the featured one, and the day it's sure. Currencies in `src/games/currencies.ts`, their
      pictures from `scripts/currency-icons.mjs`; saved in `pulls_wallets`
- [x] The planner's banners: Character, Weapon or Both (the character, then the weapon); the weapon
      banner's own ticket and the standard one held (`weapon_tickets`, `standard_tickets`); the
      pulls the middle rarity's duplicates bring back estimated (`games.ts`, `exchange`)
- [ ] [Manual] The planner's gaps (`src/games/currencies.ts`, `src/games/games.ts`): NTE's premium currency and
      tickets unknown (Annulith only), and whether its Arcs are bought with Annulith (its weapon
      banner isn't planned); Endfield's weapon banner isn't planned (Arsenal Tickets, not
      Oroberyl) and its standard ticket is unknown; Arknights' standard ticket; the exchange of
      Endfield, Arknights, NTE and Silver Palace (their middle rarity's rate isn't known either);
      the exchange's numbers (Genshin 2 a 4★ and 5 a Fate, HSR and ZZZ 8 and 20, WuWa 3 and 8) to
      check; Silver Palace's numbers (160 a pull, Philosopher's Stone 1:1) are the players'
      guides'; the income of HSR, ZZZ and WuWa is only daily missions and the monthly card,
      Endfield's, NTE's and Silver Palace's is empty (Genshin's and Arknights' are the sheet's)
- [ ] After banners: the patch calendar (each game's versions and phases: the planner's dates).
      It fills `src/games/versions.ts`, empty so far: income that comes each version (Battle Pass,
      Special Program) isn't counted until then
- [ ] Later: pack prices (the sheet's Main tab: each pack's price and currency per USD and PLN)

## FGO
### Translations

Japanese comes from Atlas Academy's JP data; English content arrives on the English (NA) servers
about two years later, so Japan-only servants, skills and Noble Phantasms need English from
elsewhere.

- [ ] English, in order of priority: `official` (Atlas NA, once released there) > `manual` (my
      corrections) > `community` (Atlas's community names, `lang=en`) > `machine` (below). Done:
      names have `name_en_source` (`official` / `community`), a sync takes `official` when NA has
      it, and my corrections (`fgo_text_edits`: servant names, skill and NP names and texts) are
      shown over Atlas's. Left: `machine`, and effect text for JP-only content (`detail_en` is
      official only, so it shows in Japanese unless corrected by hand). Buff names Atlas has no
      English for show in Japanese in the values (白馬の王子).
- [x] Machine translation (December 2026: decided): of Japan-only skills', Noble Phantasms' and
      bond CEs' names and texts, servants' names, buff names in the values and NP types. Done once outside
      the app, in Claude Code, with the official JP–NA pairs as glossary and examples (free: no
      service, no key); kept in `modules/fgo/src/data/translations.json`, the Japanese each was made
      from beside it (a changed text shows in Japanese until translated again). Official English and
      my corrections come first; the sheet marks machine English with an "MT" chip. After an update:
      `npm run untranslated` (in modules/fgo) lists what's new, then ask Claude Code to translate it.
      Each text keeps the Japanese text's parts (＋ ＆) and duration brackets, so its numbers go in
      (checked by `src/i18n/translations.test.ts`). Done (December 2026): 406 skills, 77 NPs, 5
      servants, 54 bond CEs, 71 buff names, 23 NP types.
- [ ] Check the machine translations that are guesses (wordplay, rare words, names with no
      official English): `npm run guesses` (in modules/fgo) lists them with what to check; take a
      guess's `guess` and `note` out of `translations.json` once checked (62 in December 2026)
- [ ] Maybe: build effect text from Atlas's structured functions and buffs (exact values for
      every level, no translation), one template per buff type. A start: the values are read from
      them now, with English labels from Atlas's buff names.
- [ ] Furigana generated at sync time (kuromoji / Sudachi for readings, JMdict for meanings), with
      the hand-made dictionary (744 entries, about 57% of the kanji used) kept as overrides for game
      terms; stored with the data instead of parsed on every render.
- [x] Meanings in a tap-friendly popover instead of `title` (which phones don't show): a word with
      a meaning is underlined (dotted) and a tap, click or Enter shows its reading and meaning under
      it (`usePortal`)


## MCP server

One server for the whole hub, so Claude (desktop, phone, Claude Code) can read and write the
modules' data: no chat in the hub, the Claude apps are the chat. It reuses each module's own logic,
so its answers match the app's.

- One Supabase Edge Function, `supabase/functions/mcp` (beside `tick` and `announce-update`), added
  once as a connector in Claude. The official MCP TypeScript SDK, Streamable HTTP transport
- Each module owns its tools in its own repository (`modules/<module>/mcp/tools.ts`, a list of
  tools, as each exports its `manifest`); the function only collects them
- As me, never as admin: each request's sign-in makes its Supabase client, so Row Level Security
  limits it to my rows. Never the service role. Sign-in: OAuth through Supabase Auth for the
  Claude apps (check it on our plan first), or a personal token for Claude Code alone
- Writes return what changed and what was there before (so "undo that" works); deletes are
  separate tools marked destructive; dates in and out as `YYYY-MM-DD HH:mm` in `settings.timezone`
- The Atlas sync stays a script, and reminders and repeats stay with `tick`

Decisions open: OAuth from the start or a token first; all writes or reads only to begin with;
tools in each module's repository (my pick) or one `packages/mcp`.

- [ ] Groundwork: split Pulls' `games.ts` into rules (data) and icons (UI), so it loads outside
      the browser; the calendar's `api/tasks.ts` takes a client passed in, as FGO's and Pulls' do;
      the function's skeleton with sign-in, and `hub_modules`. Checked in Claude Code with a
      token, then in the Claude app with OAuth
- [ ] Pulls: `pulls_games` (rules), `pulls_status` (pity, guarantee, 4★ counts, the chances:
      `outlook`), `pulls_add` (as quick add: `batch.ts`), `pulls_record_top` (name matched in the
      game's catalog, `findUnits`; pity resets as in the add-pull step), `pulls_set_progress` (as
      `ProgressSheet`), `pulls_history` (`listPulls`), `pulls_stats` (`summarize`), `pulls_edit` /
      `pulls_delete`. A new unit is saved without its icon and the app makes it on the next visit
      (the server has no canvas)
- [ ] Calendar: `calendar_tasks` (range, upcoming, overdue; `lib/search`), `calendar_create_task`
      (`_shared/recurrenceRules`), `calendar_update_task` / `calendar_complete_task`,
      `calendar_delete_task`, `calendar_categories` / `calendar_genres` (and a new genre with its
      icon from a URL), `calendar_next_occurrence` (`previewNextTask`)
- [ ] FGO, reading first: `fgo_servants` (`listServants`, my name edits, `filter.ts`),
      `fgo_servant` (skills and NP with numbers, `applyTextEdits`), `fgo_roster` (`bond/check`),
      `fgo_best_bond_party` (`bestParties`, `bond/party.ts` runs on the server as is),
      `fgo_bond_gain`, `fgo_updates` (and mark reviewed); then `fgo_update_owned`, `fgo_parties`
- [ ] `hub_today`: tasks due or overdue, each game's pity (soft pity, a guarantee), FGO updates to
      review; once the modules have tools
- [ ] Tests: each handler with vitest against a local Supabase (`supabase start`, the same RLS),
      then the MCP Inspector and the Claude app
