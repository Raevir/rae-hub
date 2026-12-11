# TODO

## Plan: the calendar as the first module

**Goal:** calendar-app becomes a module of the hub. Its repository is placed in `modules/calendar`
as a git submodule; the hub imports its module entry. The **hub is the deployed product**: its
Cloudflare hosting and its Supabase project (the calendar's existing project, reused, so all data
stays where it is). calendar-app is no longer deployed on its own; it still runs on its own
locally (`npm run dev` in `modules/calendar`), for testing it in isolation.

**Approach:** first make it appear in the hub as it is (a "walking skeleton"), then move the parts
the hub now owns (frame, navigation, toasts, notifications, backend, hosting) from the calendar to
the hub, one at a time, checking the calendar on its own after each step.

**Workflow:** work on the calendar in `modules/calendar` (`git switch main` there first: git
checks submodules out without a branch). Commit and push it there, to calendar-app's repository,
then commit the updated submodule in the hub.

### Decisions

1. **The module contract in calendar-app:** a local copy of the contract's types
   (`src/module/hub.ts`). TypeScript compares shapes, not names, and the hub type-checks the
   calendar's manifest and screen against the real contract, so a mismatch fails the hub's build.
   (Later, with several modules: publish `@reavir/module-contract` to the GitLab package registry.)
2. **Supabase settings:** one project for the hub and its modules (the calendar's existing one), so
   the normal names (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`) in the
   hub's `.env`; `modules/calendar/.env` has the same, for running the calendar on its own.
3. **Sign-in: the hub's.** (First the module kept its own sign-in screen inside the hub's frame.)
   Now the hub signs in once for every module and hands them its Supabase client and account
   (`account` in `ModuleProps`); in the hub the calendar uses them instead of its own client
   (`connectToHub` in `src/lib/supabase.ts`), and keeps its own sign-in only when run on its own.
4. **Toasts:** move the calendar's toast features into the hub's toasts (`toast` gains an optional
   action) and have the calendar use `host.toast`, so there's one toast area.
5. **Navigation inside the hub:** the calendar keeps its own controls: the pull-down header on
   desktop (below the hub's bar) and the bottom bar on phones (the hub keeps its toasts above it,
   `--module-bottom-bar`). The views become addresses: `/m/calendar` (tasks),
   `/m/calendar/calendar`, `/m/calendar/upcoming`. (A compact toolbar at the top of the content
   was tried first and dropped: two bars at the top, out of thumb reach, icon-only on phones.)
6. **Backend and hosting move to the hub:** the `supabase/` folder (migrations, server functions)
   moves from calendar-app to this repository with its migration history unchanged, so
   `supabase db push` keeps working; Cloudflare hosting is the hub's (see Phase 5).

### Phase 1: in the hub as it is (done)

- [x] calendar-app: the package is `@reavir/calendar`, with `exports` for `./manifest` and `.`.
- [x] calendar-app: `src/module/manifest.ts`, `src/module/hub.ts` (contract types) and
      `src/module/index.tsx`: the screen, wrapping the calendar as it is (toasts, sign-in, data).
- [x] calendar-app: global CSS split: `src/module.css` (the calendar's own styles, used by both)
      and `src/App.css` (Tailwind and page-wide rules, standalone only, imported by `main.tsx`).
- [x] rae-hub: `modules/calendar` submodule, `@reavir/calendar` dependency, entry in
      `src/modules.ts`, Supabase settings in `.env` (`.env.example` documents them).
- [x] rae-hub: one React (`resolve.dedupe`); the hub's tests scoped to its own folders; Tailwind
      scans the hub's `src/` and every module's `src/**/*.{ts,tsx}`.
- [x] Checked: in the hub, the calendar loads its tasks with its styles and completes a task (Undo
      toast), on phone and desktop sizes; on its own it's unchanged (56 tests, build, screenshots).

### Phase 2: the hub's frame instead of the calendar's (done)

- [x] calendar-app: a "module mode", set by the module entry (`src/module/HubContext.tsx`,
      `useHub()`), in which it doesn't draw its header, bottom bar or status-bar strip; it never
      registered a service worker as a module (only `main.tsx` does). The standalone app keeps all of
      them. The activity bar stays, below the hub's bar.
- [x] calendar-app: the compact toolbar for module mode (`ModuleToolbar.tsx`: Tasks/Calendar,
      Upcoming, Filters, More, Create; Filters and More are bottom sheets on phones, a panel and a
      menu on desktop), and the views as addresses (`src/module/views.ts`): `/m/calendar`,
      `/m/calendar/upcoming`, `/m/calendar/calendar`, `/m/calendar/calendar/upcoming`.
- [x] calendar-app: modals, sheets, the activity bar and toasts start below the hub's bar: the hub
      sets `--hub-top` (`src/styles.css`, documented in the contract), the calendar's
      `--cal-frame-top` / `--cal-safe-top` (`module.css`) follow it while
      `<html data-calendar-mode="module">` is set.
- [x] calendar-app: keyboard shortcuts only while the module is open (listeners go with it); in the
      hub, Ctrl+1/2/3 are the hub's only; F1 switches the view through the address; F2 belonged to
      the header, which module mode doesn't draw.
- [x] Checked in the hub at 1280x800 and 390x844 (Playwright): one bar, nothing under the hub's
      bar (toolbar sticks below it while scrolling), Filters/More/Categories, Back through the
      views, leaving the calendar removes the marker. Fixed on the way: on phones the task grid
      was wider than the screen (a wrapping flex column grows to its widest card).
- [x] Replaced `ModuleToolbar` with the calendar's own header (desktop, F2 again) and bottom bar
      (phones), as on its own; the hub's toasts stay above a module's bottom bar
      (`--module-bottom-bar`, set by the calendar's `module.css`).

### Phase 3: the hub's services

- [x] rae-hub: the toast features from the calendar (decision 4): an optional action (Undo),
      merging repeats, durations by type, at most three.
- [x] calendar-app: in module mode, its toasts go to `host.toast`.
- [x] calendar-app: desktop reminders and the start-up summary through `host.notify` instead of
      calling the Tauri plugin itself; the hub's desktop app shows them.
- [x] calendar-app: `host.setBadge` with the number of overdue tasks, on the hub's card and tab.
- [ ] Check: Undo from a toast, a reminder as a native notification in the hub's desktop app, the
      badge going up and down.

### Phase 4: tidying up

- [x] Both READMEs: how the calendar runs alone (local testing) and inside the hub; updating the
      submodule (and `git switch main` before working in one); that calendar-app is no longer
      deployed on its own; its own service worker and desktop app only for running on its own.
- [x] Note for later: the calendar's service worker and push reminders belong to the hub once it is
      an installable app ("Installable app" in README.md).
- [ ] Note for later: names that could clash with future modules: `localStorage` keys, the image
      cache (`images-v1`), the Supabase session key.

### Phase 5: backend and hosting in the hub

- [x] Moved `supabase/` (config, migrations with their names unchanged, functions, seed) and
      `scripts/create-tick-secrets.mjs` (`npm run secrets:tick`) from calendar-app to this
      repository; `npx supabase link` here (README.md, "Backend (Supabase)"). Nothing changed on
      Supabase itself: same project, same functions, same cron job. The server functions' tests
      run with the hub's.
- [x] The code shared by the calendar's screens and the server job (`recurrenceRules.ts`,
      `notificationText.ts`, `timezone.ts`): the originals are in the hub
      (`supabase/functions/_shared/`), the calendar keeps exact copies in `src/shared/` so it still
      runs on its own; `calendarCopies.test.ts` fails while a copy differs.
- [x] Hosting in the repository: `wrangler.jsonc` (Worker `rae-hub`, SPA fallback for `/m/...`),
      `public/_headers`, `npm run deploy`; checked with `wrangler deploy --dry-run`.
- [x] Hosting in the Cloudflare dashboard: connect `Reavir/rae-hub`, the three `VITE_` build
      variables, the hub's address in Supabase's Redirect URLs (README.md, "Hosting (Cloudflare)").
      Check in the first build's log that the calendar submodule was fetched (fallback in README).
- [x] The hub as the Home Screen app: manifest, icons and the service worker (offline, images, push)
      moved from the calendar to the hub; the calendar's Reminders switch subscribes the hub's
      service worker. Checked on the production build: service worker in control, manifest,
      Reminders found it, a pushed reminder shown, opens offline.
- [x] On the iPhone, once the hub is deployed: install it, turn reminders on, check one arrives,
      then turn reminders off in the old Calendar app and delete it (README.md, "Home Screen app").
- [x] Notification taps open the calendar: the server job sends `url: "/m/calendar"`
      (`CALENDAR_URL`, `supabase/functions/tick/messages.ts`); the service worker, when the hub is
      open already, brings it to the front and tells it to go there (`hub:open` message, main.tsx).
- [x] Deployed the server job for it (`tick` version 7, 2026-12-10); the service worker part went
      out with the hub's deploy.
- [x] Tap a reminder on the iPhone, with the app closed and with it open on another screen: both
      should land on the calendar.
- [x] calendar-app's repository no longer deploys itself: `wrangler.jsonc`, `public/_headers`, the
      `deploy` script, `wrangler` (and its 114 locked packages) and the Cloudflare badges removed;
      its README points at Rae Hub for hosting and reminders.
- [x] Retire the calendar's Cloudflare app in the dashboard **after the iPhone has switched** (step
      above): in the old Calendar app turn Reminders off and delete it; Cloudflare → `calendar-app`
      → Settings → Build → disconnect, then delete the Worker; Supabase → Authentication → URL
      Configuration: Site URL to the hub, the calendar's address out of the Redirect URLs; GitLab
      calendar-app → Settings → Webhooks / Integrations: remove anything Cloudflare left. Then: switch Supabase's Site URL to the hub, remove the calendar's Worker and
      disconnect its build, and remove `wrangler.jsonc`, `public/_headers`, the `deploy` script,
      `wrangler` and the Cloudflare badges from calendar-app.
- [ ] Rule from then on: database changes stay compatible with the calendar code the hub is built
      with (add first, remove later).

## Plan: FGO as a module (rebuild of fgo-analytics)

**Goal:** fgo-analytics is rebuilt from scratch as the hub's module `@reavir/fgo` at `/m/fgo`:
game data from Atlas Academy instead of scraping Fandom and appmedia.jp, its data in the hub's
Supabase project instead of SQLite and Express, and a layout that works on phones.

### Decisions

1. **Repository:** the fgo-analytics repository, rewritten in place: the module package at its
   root, the old `frontend/`, `backend/` and `shared/` removed (they stay in git history). Work on
   main, like the calendar (first on a `module` branch; main was fast-forwarded to it once the
   import was done). In the hub: `modules/fgo` as a submodule, like the calendar.
2. **Hub only:** no standalone mode (no own `main.tsx`, sign-in, PWA or service worker); it's
   developed through the hub's dev server.
3. **Sign-in:** the hub's (`account` in `ModuleProps`); the module never makes a Supabase client.
4. **Game data from Atlas, imported by hand:** a sync script, run when a new servant comes out,
   not an API call on every page view. The old Fandom/appmedia data and translations are dropped.
   English: Atlas NA (official) where released; for Japan-only content, Atlas's community names
   (`lang=en`) for now; effect text stays Japanese until "FGO translations" below is done.
5. **Game data and progress apart:** catalog tables (the same for everyone, readable when signed
   in, written only by the sync) and progress tables (per user, row-level security). A sync can
   then never touch my levels and bonds.
6. **Everything keyed by Atlas ids:** servant ids (e.g. 100100), skill, Noble Phantasm and trait
   ids are the same in JP and NA, so the two regions join by id (checked: Artoria's skills and NP
   match; the NA file lacks only the JP-only upgrade). `collection_no` is the number shown in game.
7. **Images:** icons and portraits downloaded once from Atlas, shrunk to WebP (sharp), stored in a
   public Supabase Storage bucket (`fgo-art`: game art, nothing personal); the hub's service worker
   keeps them on the device.
8. **Names:** tables prefixed `fgo_` in the `public` schema (a separate `fgo` schema would have to
   be exposed in the API settings); migrations in the hub's `supabase/migrations`, the sync script
   in the module's repository (`scripts/`), using the service-role key from a local `.env`.

### Data (first draft)

- Catalog: `fgo_servants` (id, collection_no, names JP/EN with `en_source`, class, rarity,
  attribute, gender, cards, lv_max, bond_growth, image paths, `na_released`), `fgo_skills`
  (id, names, details, cooldowns, icon), `fgo_servant_skills` (servant, skill, kind
  active/passive/append, num, priority, unlock condition: rank-ups are separate rows),
  `fgo_noble_phantasms` (id, servant, num, priority, name, ruby, rank, type, card, details,
  effect flags), `fgo_traits` (Atlas id and key, display names), `fgo_servant_traits`.
- Progress: `fgo_owned_servants` (user, servant, level, ascension, bond level and points, NP
  level), `fgo_owned_skills` (user, servant, kind, num, level).
- The trait filter (all / any of the chosen traits) and the 20% bond CE check
  (`BOND_20_CONDITIONS`: traits and classes) in the browser, with trait ids instead of names. (First
  planned as a database function; the browser reads the ~7,700 servant-trait rows once instead, in
  parallel pages: no migration, and the trait matrix and the bond CE check need them there anyway.)

### Sync script (Atlas → Supabase)

- Politely: a generic User-Agent (`rae-hub-sync`), about one request a second, images and
  unchanged servants skipped. Atlas `/info` tells whether JP/NA changed since the last sync.
- New or changed servants: the small lists (`export/JP/basic_servant_lang_en.json`, 0.5 MB, and
  `export/NA/basic_servant.json`) say which; then `/nice/JP/servant/{id}?lang=en` and, if released
  there, `/nice/NA/servant/{id}` for each. The first full import may use the bulk exports instead
  (`nice_servant_lang_en.json`, 67 MB) rather than ~1,000 single requests.
- Writes with upserts, so running it twice changes nothing; `--dry-run` prints what would change.

### Phase 1: foundation

- [x] fgo-analytics: the package `@reavir/fgo` (manifest, screen, tsconfig) in
      place of the old app (the furigana dictionary kept: `src/data/furigana.json`);
      `modules/fgo` submodule and entry in `src/modules.ts`,
      **only in development** (`import.meta.env.DEV`) until Phase 3: the deployed hub doesn't list it.
- [x] Migration `20261209090000_fgo.sql`: catalog and progress tables, row-level security, the
      `fgo-art` bucket. Checked on PGlite: users read the catalog but can't write it, see only their
      own progress; the sync state is service-role only.
- [x] Sync script (`modules/fgo/scripts/sync-atlas.mjs`): servants, skills, Noble Phantasms,
      traits, images; the mapping tested on two saved servants (one NA, one JP-only); dry run against
      Atlas for three servants.
- [x] The hub's service worker keeps the `fgo-art` images (cache `fgo-art-v1`, not emptied on
      signing out: game art, the same for everyone).
- [x] Applied: both FGO migrations pushed (`20261209090000_fgo.sql`, and
      `20261209100000_fgo_priority_integer.sql`: Atlas's priorities can be as large as an id);
      `npm run sync only=1,2,487` worked (Mash, Altria, Dynamite Rikyu).
- [x] The full import (`npm run sync` in `modules/fgo`): every servant and its images. To run
      it on another machine: `git submodule update --init`, `git switch main` in `modules/fgo`,
      `npm install` in the hub, the hub's `.env` (`VITE_SUPABASE_URL`) and `modules/fgo/.env`
      (`SUPABASE_SERVICE_ROLE_KEY`, Supabase: Project Settings → API Keys); neither is in git.
      Options take no dashes (`only=2,487`, `dry-run`), for PowerShell's sake.
- [x] fgo-analytics: main fast-forwarded to `module`; the hub's submodule follows main.

### Phase 2: servants

- [x] The servant list (`src/servants/`): every servant as a face icon, like the game's list, on
      phones and desktop (class in a corner, frame in the rarity's colour, my level on the ones I
      own, the rest dimmed once I own some). The whole catalog loads at once (~475 rows, ~50 KB;
      faces ~5 KB each, ~2.3 MB in all, loaded lazily and kept by the service worker), and search
      (EN/JP name, number), class, rarity and owned filters and sort run in the browser. Filters in
      a bar on desktop, a bottom sheet on phones; remembered on the device (`fgo:servant-list`).
- [x] Trait filter (all / any of the chosen traits; `src/api/traits.ts`, `TraitPicker.tsx`): the
      106 traits and ~7,700 servant-trait rows read once, in parallel pages of 1,000, the first time
      the filter is used. A dialog on desktop (chosen traits shown, each removable, in the bar), a
      section of the Filters sheet on phones; remembered with the other filters.
- [x] Checked in `npm run dev` (Playwright, signed in, 1280x800 and 390x844): 475 tiles, search,
      class and rarity filters, filter sheet on phones, no sideways scroll, no console errors.
- [x] A servant's sheet (`src/servants/ServantSheet.tsx`, at `/m/fgo/servant/<number>`, so Back
      closes it): a dialog with the portrait on desktop, a bottom sheet on phones. My progress
      first (Add to my servants; level, ascension, NP level, bond, skill and append levels with
      steppers, saved 0.6 s after the last change and on closing; Remove with Undo), then skills
      (the rank-up in use, earlier versions named), Noble Phantasm, append and passive skills,
      traits. Text in English where there is some, Japanese otherwise.
- [x] Checked the sheet the same way: add a servant, change level / skill / append, close (grid
      badge updates), reload (saved), Remove and Undo, Back closes it, its address reopens it,
      a JP-only servant's Japanese text.
- [x] Bond points in the sheet (`bond.ts`): "Next" as the game shows it, typed; the total points
      under the bond level. A new bond level starts with all its points to go.
- [x] JP/EN switch (`src/i18n/`): F1 while FGO is open, and an EN/JP button (the bar on desktop,
      the Filters sheet on phones); remembered (`fgo:lang`). Japanese with furigana from the
      hand-made dictionary, loaded the first time Japanese is shown; the meaning on hover. Readings
      split by word part (輝ける: かがやけ|る) are lined up with the kana in the term. Fixed one entry
      (宝具威 → 宝具威力).
- [x] Checked the same way: Dragon + Saberface (all: 18, any: 70), remembered after a reload; JP
      sheet with furigana, F1 back to English; bond 5 with Next 100,000 saved (210,000 points);
      the phone's Filters sheet with traits. No console errors; servant #2 removed again after.

### Phase 3: analysis

Decided: no trait matrix (hundreds of traits). The old Traits page was a table of hand-made traits,
replaced by Atlas's. What it was for: "my servants that are Dragon" (the list's Owned + trait
filter does it) and "the enemy is Divine: who has a special attack against it" (below).

- [x] Skill values (migration `20261211100000_fgo_skill_values.sql`, `fgo_skills.effect_values`):
      read by the sync from Atlas's structured functions (`skillValues` in `scripts/atlas.mjs`), at
      the highest level (level 10; a passive's only one). Each value's unit by function or buff type
      (per mille, per hundred for NP, plain for stars/HP/flat damage, none for Invincible or trait
      ids), checked against the old app's appmedia descriptions (90% of their numbers found, the
      rest explained: newer JP crit-rate buffs on star skills, cut-short passive texts). Triggers
      (NP on each Buster attack, delayed effects, counters) show what the skill they run does, so
      the sync fetches those skills too, every level and overcharge, a few levels deep (cached);
      pick-an-ally skills (Princess Order, Thirty Birds: `script.condBranchSkillInfo`) show each
      pick's values under its own heading. Atlas's `{{1:Value:m}}` placeholders in effect text
      (skills, NPs, bond CEs) filled in with the numbers at sync time.
- [x] Noble Phantasm values (migration `20261211120000_fgo_np_values_text_edits.sql`,
      `fgo_noble_phantasms.effect_values`, `npValues`): from NP level 1 at 100% overcharge to what
      they reach, as appmedia writes ranges ("400%~600%", by NP level or by overcharge, each value
      on its own); a special attack's multiplier is an effect of its own, against its trait.
- [x] In the sheet, under each skill and Noble Phantasm: every value, one effect a line (target
      with an icon and colour by side: self, one ally, party, one enemy, all enemies; the column as
      wide as the list's longest); always shown, while editing too, so nothing is lost to the
      text's wording. And the numbers put into the official text where its parts (split at ＋ ＆
      + &) line up with the effects, appmedia-style ("(3ターン/30%)"): 85% of skills, about 60% of
      NPs; the crit-rate buff the text doesn't mention set apart first; a hand-written placement
      for others in `src/data/skillTextPlacement.json` (one example: Summer Mordred's Cigarette
      Lion). Rank-ups: "Rank-up 1/2" badges, the earlier versions under the name.
- [x] Noble Phantasms that aren't upgrades all shown (`npEntries`): Mélusine, Ptolemaios, Space
      Ishtar's three cards, Emiya's Arts/Buster, Barghest's and Jade Rabbit's area/single target…
      (by card and target; a quest-unlocked version is an upgrade, "Upgrade n", Mash's without the
      count); AoE / Single target / Support shown; a card tile where skills have their icon.
- [x] My corrections to skill and Noble Phantasm names and texts (`fgo_text_edits`, per user, never
      touched by a sync): a pencil on each opens a form in place with the text as the sheet shows
      it, numbers and all, Atlas's original under each field and Atlas's with numbers once changed;
      a corrected text is shown as written; "Atlas's text" takes a correction back.
- [x] Applied both migrations; `npm run sync all`: 2,106 of 2,124 skills and 701 of 703 Noble
      Phantasms with values, no unknown effects, no placeholders left (the rest: "効果なし" skills,
      Van Gogh's Curse of the Sunflower, the two "???" NPs). Checked in the browser: Altria,
      Emiya, Mélusine, Space Ishtar, Mash, Barghest, Elisabeth, Passionlip; editing saved and taken
      back (no corrections left).
- [ ] Maybe: an overcharge range for effects whose count, not amount, grows with it (Castoria's
      Anti-Enforcement DEF "(1回・3ターン)<オーバーチャージで回数アップ>").

- [x] Bond 16 (the game's cap since its latest update): migration `20261210120000_fgo_bond_ces.sql`.
- [x] The bond CE check (`src/bond/`, tab "Bond CEs" at `/m/fgo/bond`): my bond CEs, kept per user
      (`fgo_bond_ces`), added by CE number from Atlas Academy (name, icon, and the conditions when
      Atlas lists them; it can't express "and" ones), changed or deleted (Undo). Conditions are
      groups of traits, all of or any of each, every group needed: class, alignment, attribute and
      gender are traits too (Those from Chaldea: all of Chaotic, and any of the seven knight
      classes). "Add the old app's seven" fills an empty list (matched to Atlas by effect text).
      Table of my servants × CEs (fits, Σ), sortable by servant, bond, a CE or Σ; switches hide
      bond 16 and bond 10-15 with no points to go (waiting for a material); a servant opens its
      sheet (`/m/fgo/bond/servant/<number>`).
- [x] Applied, and checked in the browser (three temporary owned servants, removed after): the
      old app's seven added; hidden by default: bond 16 and bond 12 with no points to go; Altria
      fits Checking Reports, Needle of Sincerity, Blessed Bride; add by number (Atlas lookup),
      delete, Undo; the sheet from a row; phone layout.
- [x] "Effective against" (migration `20261210140000_fgo_effects.sql`, `fgo_servant_effects`):
      read by the sync from Atlas's structured data, not the text. Noble Phantasms' special
      attacks (`damageNpIndividual` / `…StateIndividualFix`: `Target`; `…IndividualSum`:
      `TargetList`; `…AndOrCheckIndividuality`: `AndCheckIndividualityList`), and buffs against
      traits (`ckOpIndv`): damage up (`upDamage`, `upDamageIndividuality(Activeonly)`), attack up
      (`upAtk`: the append skills' Anti-<class>), critical damage up, defence up; from NPs, skills
      (rank-ups too), passives, append skills and the bond CE; whether allies get it too. Also
      protection: immune (`avoidState`), resistance up (`upTolerance`), resists buff removal
      (`upToleranceSubstate`), and lowering the enemy's resistance (`downTolerance`, only when put
      on enemies), instant death chance (`upGrantInstantdeath`). States work both ways: Buff Charm
      lists who deals more to charmed enemies and who isn't charmed. A list filter ("any of"),
      narrowed by kind if wanted (chips in two rows, Deal more / Protect, each with how many
      servants it would match for the chosen traits), and a section in the sheet, per trait. Dry
      run: 1,750 effects for 475 servants, 114 targets.
- [x] Each servant's own bond CE (`fgo_ces`, `fgo_servants.bond_ce_id`, Atlas `bondEquip`): name,
      effect (NA's English where released), icon (`ces/<id>.webp`) in the sheet; its effects count
      in "Effective against".
- [x] Applied `20261210140000_fgo_effects.sql`; `npm run sync all`: 475 servants, 1,750 effects,
      475 bond CEs (icons uploaded, none failed), 155 traits. Checked in the browser: 114 targets;
      Buff Charm 16 servants (special attack 4, damage up 4, critical 2, lowers resistance 2,
      immune 6, resistance up 4; immune or resistance up: 10); Dragon 13 (special attack 5);
      Siegfried's and Beni-Enma's sheets (effects per trait, bond CE with its text, Atlas's
      "[servantName …]" filled in); phone: Burn + immune 11, "Effective against" above the traits.
- [x] Checked everything again on phone and desktop sizes (list, sheet, traits, JP/furigana,
      bond points, bond CEs, Effective against); FGO listed in production (`src/modules.ts`), and
      checked in a production build (`vite build` + `vite preview`): on the start screen and in the
      navigation, its own chunk loaded when opened (the furigana dictionary in another).
- [ ] Deploy: commit and push fgo-analytics first (the hub's submodule must point at a pushed
      commit), then the hub (`modules/fgo`, `src/modules.ts`, the four FGO Phase 3 migrations, all
      already applied on Supabase). Then on the iPhone: FGO on the Home Screen app's start screen.

## Later (TBD): FGO translations

Japanese comes from Atlas Academy's JP data; English content arrives on the English (NA) servers
about two years later, so Japan-only servants, skills and Noble Phantasms need English from
elsewhere. Decide and build after the FGO module works.

- [x] Japanese text from the Atlas JP export instead of scraping appmedia.jp (the sync, Phase 1).
- [ ] English, in order of priority, recorded per text (an `en_source` column):
      `official` (Atlas NA, once released there) > `manual` (my own override) > `community`
      (Atlas's community name mappings, `lang=en`; confirm the export names in their docs) >
      `machine` (see below). Each sync replaces `community`/`machine` with `official` when NA
      catches up. Partly done: names have `name_en_source` with `official` and `community`, and a
      sync takes `official` when NA has it; `manual` exists as my corrections (`fgo_text_edits`,
      names and texts of skills and NPs, per user), kept apart rather than as an `en_source`; left:
      `machine`, and a source for effect text (`detail_en` is official only, so Japan-only text
      shows in Japanese; it can be written in by hand now). Buff names Atlas has no English for
      show in Japanese in the values (白馬の王子).
- [ ] Machine translation of effect text, done once at import and stored: an LLM (Claude) given a
      glossary and examples built from the official JP–NA pairs already released, so wording
      matches the game's. DeepL with a glossary is the alternative.
- [ ] Maybe later: build effect text from Atlas's structured functions and buffs (exact values for
      every level, no translation), one template per buff type actually used. A start: the values
      are read from them now (Phase 3), with English labels from Atlas's buff names.
- [ ] Furigana generated at sync time (kuromoji / Sudachi for readings, JMdict for meanings), with
      the hand-made dictionary (744 entries, about 57% of the kanji used) kept as overrides for game
      terms; stored with the data instead of parsed on every render.
- [ ] Meanings in a tap-friendly popover instead of `title` (which phones don't show).
