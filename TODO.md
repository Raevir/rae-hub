# TODO

Open work first; below it, what was decided and done, in short (the details are in git history).

## Pulls

A module (`modules/pulls`, repository gacha-pulls) replacing the Google Sheet of my top-rarity
pulls: Genshin, HSR (collab banners too), ZZZ, WuWa, Endfield, Arknights, NTE, Silver Palace. Pulls added by hand; the
sheet's data imported once from its backup (`../gacha-sheet-backup`, the sheet itself is private).

- [x] Skeleton, tables (`*_pulls.sql`, applied), game rules, stats checked against the sheet's own
      totals; registered in the hub, own repository pushed
- [x] Import the sheet: 599 pulls, 19 progress rows (matches its Main tab and Pull Chart; HSR's
      Main row counts the collab 5★s but not their pulls, so its 4,459 is the sheet's slip: its HSR
      tab says 4,556). Endfield's pity is its Total − 1, as the other games count it
- [ ] Dates for the two undated last rows (WuWa Lily, HSR "Aha"): set them from their rows' edit
      button now; Arknights has none at all, so it stays out of the charts over time (or dates by
      banner, from the wiki?)
- [x] Soft and hard pity per banner (`games.ts`, the players' measures where the games don't
      publish them), Endfield's rules and rates; the bars coloured by them (`pityZone`)
- [x] Units and their icons (`*_pulls_units.sql`, applied; `src/sources.ts`): only the ones pulled.
      Imported 305 units with icons, 506 of the 599 pulls linked (`npm run import-units`)
- [ ] The 54 names the import didn't find (typos, my short names, Arknights alters and CN-only
      operators): from each pull's form (Find), my name and the source's side by side
- [x] Overview: a card per game, opening its page; checked on the phone and desktop. Only the
      limited character banner counted, grouped: pity now, pulls, luck, 50/50s
- [x] Game pages (`/m/pulls/<game>`, `/<game>/<banner>`): games and banners as tabs (`Tabs`), the
      pity now and the guarantee, the banner's numbers, its history newest first (one column
      at every width)
  - [x] Add a pull (`Add a pull` at the top; `Dialog` / `BottomSheet`): starts from the progress,
        then sets it back to 0 (guaranteed after a lost 50/50)
  - [x] Change and delete a pull (`EditButton` on its row; Undo in the toast), the progress by hand
  - [x] Changing the newest pull's 50/50 changes the guarantee, as adding it does
  - [x] Featured counts (Endfield's 120 on each banner, Silver Palace's 100 and 80) and Genshin's
        Capturing Radiance (its counter from the outcomes since 5.0, the "Radiance" outcome), worked
        out from the rows (`featured.ts`); the chances of the featured one beside the top rarity's
  - [ ] Filters (`PullDownPanel` on desktop, `BottomSheet` on phones: outcome, year), once the
        lists are long enough to want them
  - [x] Phones: the games are icon tabs at the top, in one row slid sideways (`Tabs`)
- [ ] Chart library check (Recharts vs uPlot, on the Arknights history; production build, 4× CPU
      throttle), else simple SVG; then the charts:
  - [ ] Pulls per month (the Pull Chart tab), per game and all together
  - [ ] Pity spread: how many came at each pity, soft pity visible
  - [ ] Win/loss runs on the 50/50 banners
  - [ ] My rate against the official one, over time
- [ ] Later: currency and planner, patch calendar, pack prices (the sheet's Main and Other tabs)

## FGO

### UI

#### Party Page
- [ ] Thumb hash when dragging fix
- [ ] Verify if the CE portrait crop-out is correct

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
- [ ] Machine translation of effect text, done once at import and stored: an LLM (Claude) given a
      glossary and examples built from the official JP–NA pairs already released, so wording
      matches the game's. DeepL with a glossary is the alternative.
- [ ] Maybe: build effect text from Atlas's structured functions and buffs (exact values for
      every level, no translation), one template per buff type. A start: the values are read from
      them now, with English labels from Atlas's buff names.
- [ ] Furigana generated at sync time (kuromoji / Sudachi for readings, JMdict for meanings), with
      the hand-made dictionary (744 entries, about 57% of the kanji used) kept as overrides for game
      terms; stored with the data instead of parsed on every render.
- [ ] Meanings in a tap-friendly popover instead of `title` (which phones don't show).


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
