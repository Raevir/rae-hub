# TODO

Open work first; below it, what was decided and done, in short (the details are in git history).

## Open

### Deploy

- [ ] Commit and push the modules first (the hub's submodules must point at pushed commits):
      calendar-app (shared components from `@reavir/ui`, the loading line moved to the hub) and
      fgo-analytics (Phase 3 and the UI work below). Then the hub: `packages/ui`, `src/App.tsx`,
      `src/lib/supabase.ts`, `src/styles.css`, `package.json` / `package-lock.json`, `CLAUDE.md`,
      the five FGO migrations (`20261210120000` to `20261211140000`, all already applied on
      Supabase) and both submodule pointers, in one commit: the modules import `@reavir/ui`, so a
      hub build with the new pointers but without `packages/ui` fails.
- [ ] Then on the iPhone: FGO on the Home Screen app's start screen.

### Hub

- [ ] Check in the hub's desktop app (needs its first build: the C++ Build Tools): Undo from a
      toast, a calendar reminder as a native notification, the overdue badge going up and down.
- [ ] Names that could clash between modules: `localStorage` keys (prefix them, as FGO's `fgo:`),
      the image cache (`images-v1`), the Supabase session key.
- [ ] Now that modules run only inside the hub's folder: the calendar could import the contract
      (`@reavir/module-contract`) instead of its copy (`src/module/hub.ts`), and the server's shared
      rules instead of its copies (`src/shared/`, checked by `calendarCopies.test.ts`).
- [ ] More shared pieces into `@reavir/ui` as a second module needs them (CLAUDE.md): FGO's
      `Dialog` and `Stepper`, the calendar's modals and `CustomSelect`.

### FGO

- [ ] Phones: the Bond CEs table shows only faces (no names), and the CE columns only CE faces; a
      legend or names under the faces.
- [ ] Phones: the servant list at 4 faces a row (about 24 a screen); 5 would still be tappable.
- [ ] Search on Atlas's names too, besides my corrections ("Altria" no longer finds "Artoria").
- [ ] Maybe: "Altria" → "Artoria" in skill, Noble Phantasm and bond CE texts too, or a standing
      rule for names (the 11 servants' names are corrected; new ones from a sync aren't).
- [ ] Maybe: an overcharge range for effects whose count, not amount, grows with it (Castoria's
      Anti-Enforcement DEF "(1回・3ターン)<オーバーチャージで回数アップ>").
- [ ] Maybe: the hover card's portrait at Atlas's full size (the sync keeps 384 px wide).

### FGO translations (later)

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

## The calendar as the first module (done)

calendar-app became a module of the hub: its repository in `modules/calendar` (a submodule), the
hub the deployed product (its Cloudflare hosting, the calendar's Supabase project reused).

Decisions:

1. **Contract:** at first a local copy of the contract's types (`src/module/hub.ts`); the hub
   type-checks the calendar's manifest and screen against the real one. (Open above: import it.)
2. **Supabase:** one project for the hub and its modules; the normal `VITE_` names in the hub's
   `.env` (and `modules/calendar/.env` for running the calendar on its own).
3. **Sign-in:** the hub's, handed to modules as `account`; the calendar keeps its own only on its
   own (`connectToHub` in `src/lib/supabase.ts`).
4. **Toasts:** the hub's (`host.toast`, with an optional action such as Undo).
5. **Navigation:** the calendar keeps its pull-down header (desktop) and bottom bar (phones), below
   the hub's bar; its views are addresses (`/m/calendar`, `/m/calendar/calendar`,
   `/m/calendar/upcoming`).
6. **Backend and hosting in the hub:** `supabase/` moved here with its migration history; Cloudflare
   hosting is the hub's. Database changes stay compatible with the calendar code the hub is built
   with: add first, remove later (README.md, "Making changes").

Done: the module entry and CSS split; the hub's frame instead of the calendar's (module mode,
`--hub-top`, `--module-bottom-bar`); the hub's services (toasts, `host.notify` for desktop
reminders, `host.setBadge` for overdue tasks); `supabase/` and hosting moved to the hub; the hub as
the Home Screen app (manifest, icons, service worker, push; notification taps open the calendar);
calendar-app's own hosting removed and its Cloudflare app retired; the iPhone switched to the hub.

## FGO as a module (rebuild of fgo-analytics)

fgo-analytics rebuilt from scratch as the hub's module `@reavir/fgo` at `/m/fgo`: game data from
Atlas Academy instead of scraping Fandom and appmedia.jp, its data in the hub's Supabase project
instead of SQLite and Express, and a layout that works on phones.

Decisions:

1. **Repository:** fgo-analytics rewritten in place (the old `frontend/`, `backend/`, `shared/` in
   git history); in the hub as `modules/fgo`, a submodule like the calendar.
2. **Hub only:** no standalone mode; developed through the hub's dev server.
3. **Sign-in:** the hub's (`account`); the module never makes a Supabase client.
4. **Game data from Atlas, imported by hand:** a sync script (`scripts/sync-atlas.mjs`, its README),
   run when the game changes, not an API call on every page view.
5. **Game data and progress apart:** catalog tables (the same for everyone, read-only for users,
   written by the sync) and per-user tables (progress, bond CEs, corrections; row-level security),
   so a sync never touches mine.
6. **Atlas ids everywhere:** servant, skill, Noble Phantasm and trait ids are the same in JP and NA,
   so the two regions join by id; `collection_no` is the number shown in game.
7. **Images:** downloaded once from Atlas, shrunk to WebP, in the public `fgo-art` bucket; the
   hub's service worker keeps them on the device.
8. **Names:** tables prefixed `fgo_` in `public`; migrations in the hub's `supabase/migrations`.

### Phases 1-2: foundation and servants (done)

The tables, the sync (servants, skills, Noble Phantasms, traits, images; dry run, `only=`, `all`),
the full import; the servant list (face icons, search, class / rarity / owned / trait filters,
sort, remembered on the device); a servant's sheet at `/m/fgo/servant/<number>` (my progress, saved
as I go, Remove with Undo; skills with rank-ups, Noble Phantasm, appends, passives, traits); bond
points ("Next" as the game shows it); English / Japanese with furigana (F1).

### Phase 3: analysis (done)

No trait matrix (hundreds of traits); what the old Traits page was for is covered by the trait
filter and "Effective against".

- [x] Bond 16, and the bond CE check (Bond CEs tab): my bond CEs by number from Atlas, conditions
      as groups of traits, against my servants still worth farming.
- [x] "Effective against": from Atlas's structured data, special attacks and buffs against
      traits, and protection (immunity, resistance); a list filter narrowed by kind, and a
      section in the sheet. Each servant's own bond CE in the sheet.
- [x] Skill and Noble Phantasm values (`effect_values`), read by the sync from Atlas's functions:
      skills at level 10, Noble Phantasms as ranges by NP level or overcharge; triggers, counters
      and pick-an-ally skills followed; units checked against the old app's appmedia texts.
      Atlas's `{{…}}` placeholders filled in at sync time. Every value listed under its skill, and
      put into the official text where its parts line up (`src/data/skillTextPlacement.json` for
      hand-written placements).
- [x] All of a servant's Noble Phantasms that aren't upgrades (Mélusine, Space Ishtar's cards…),
      with AoE / Single target / Support; rank-ups and upgrades numbered.
- [x] My corrections (`fgo_text_edits`, never touched by a sync): servant names, and skill and
      Noble Phantasm names and texts, edited as the sheet shows them; Atlas's original kept beside
      them. "Altria" → "Artoria" saved for the 11 servants named so.
- [x] Applied the migrations and `npm run sync all`: every skill and Noble Phantasm with values,
      none unknown (the rest: "効果なし" skills, Van Gogh's Curse of the Sunflower, two "???" NPs).

### Phase 4: the UI (done)

- [x] The servant sheet: wider on desktop, its left column (portrait, section links) staying in
      view; on phones, the face opens the portrait full width. One edit button in the header (the
      calendar card's square one), always in view: in edit mode the bond, progress and skill
      levels (one row, 1-10, per skill) can be changed and names and texts corrected.
- [x] Bond as the game shows it: gems for 1-10, past 10 a big prismatic gem and 11-16 in 1-6's
      colours; picked by tapping a gem in edit mode; nothing moves between levels or modes.
- [x] Progress folded by default (bond always shown); "Effective against" as a table.
- [x] The list: bigger faces on desktop, the portrait and both names on hover; both trait filters
      typed and picked (as the old app's); the filters on the Bond CEs tab too; "My bond CEs"
      folded.
- [x] `@reavir/ui` (the hub's `packages/ui`): the bottom sheet, edit button, scroll lock and the
      loading line, shared by the calendar and FGO; the hub shows the loading line for every
      request.
