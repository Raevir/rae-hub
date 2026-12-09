# TODO

## Notes

- **The desktop app (`src-tauri/`) has never been built.** It's the calendar's desktop app made
  for the whole hub, but this machine has no C++ Build Tools, which Rust needs on Windows. Test it
  on another machine:
  1. Install the Rust toolchain (https://rustup.rs) and *Build Tools for Visual Studio 2022* with
     **Desktop development with C++**
     (`winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"`).
  2. In PowerShell or the VS Code terminal (not Git Bash, where `link` is a different program):
     `npm install`, then `npm run tauri dev`.
  3. Check: tray icon and its menu (Open, Quit), closing hides to the tray, Ctrl+1/2/3 autostart,
     a native notification from the example module, a log file in `%LOCALAPPDATA%/local.rae.hub/logs`.
  4. Then tick "Windows desktop app" in README.md's next steps.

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

- [ ] Both READMEs: how the calendar runs alone (local testing) and inside the hub; updating the
      submodule; that calendar-app is no longer deployed on its own.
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
- [ ] Notification taps open the hub's start screen: the server sends `url: "/"`. When the server
      function moves here, send `/m/calendar` instead.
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
   root, the old `frontend/`, `backend/` and `shared/` removed (they stay in git history). Work on a
   `module` branch until the rebuild can replace the old app; then merge it into main. In the hub:
   `modules/fgo` as a submodule, like the calendar.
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
- The trait filter (all / any of the chosen traits) as a database function; the 20% bond CE check
  (`BOND_20_CONDITIONS`: traits and classes) in the browser, with trait ids instead of names.

### Sync script (Atlas → Supabase)

- Politely: a generic User-Agent (`rae-hub-sync`), about one request a second, images and
  unchanged servants skipped. Atlas `/info` tells whether JP/NA changed since the last sync.
- New or changed servants: the small lists (`export/JP/basic_servant_lang_en.json`, 0.5 MB, and
  `export/NA/basic_servant.json`) say which; then `/nice/JP/servant/{id}?lang=en` and, if released
  there, `/nice/NA/servant/{id}` for each. The first full import may use the bulk exports instead
  (`nice_servant_lang_en.json`, 67 MB) rather than ~1,000 single requests.
- Writes with upserts, so running it twice changes nothing; `--dry-run` prints what would change.

### Phase 1: foundation

- [x] fgo-analytics, branch `module`: the package `@reavir/fgo` (manifest, screen, tsconfig) in
      place of the old app (the furigana dictionary kept: `src/data/furigana.json`);
      `modules/fgo` submodule (`branch = module` in `.gitmodules`) and entry in `src/modules.ts`,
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
- [ ] **Next: the full import, on the other machine.** The database is ready there too (migrations
      are on Supabase, not per machine); only the code and the key are needed:
      1. Get the latest: `git pull` in the hub, then `git submodule update --init` and, in
         `modules/fgo`, `git switch module` and `git pull` (submodules check out without a branch;
         FGO's work is on `module`).
      2. `npm install` in the hub.
      3. The hub's `.env` with `VITE_SUPABASE_URL` (the sync takes the project's address from it),
         and `modules/fgo/.env` with `SUPABASE_SERVICE_ROLE_KEY=<the secret key>` (Supabase:
         Project Settings → API Keys). Neither is in git.
      4. In `modules/fgo`: `npm run sync dry-run` (should say ~472 servants to sync: all but the
         three done), then `npm run sync`. It downloads Atlas's two bulk files (~70 and ~46 MB) once,
         then uploads ~1,200 images (about 10 minutes); safe to stop and run again, it skips what's
         stored. Options take no dashes (`only=2,487`, not `--only`), for PowerShell's sake.
      5. Check: `npm run sync dry-run` says it's syncing 0; FGO in `npm run dev` shows every face.

### Phase 2: servants

- [ ] The servant list: grid of portraits on desktop, a compact card list on phones; search (JP
      and EN names), class, rarity and trait filters (a panel on desktop, a bottom sheet on phones);
      sort; more loaded on scroll.
- [ ] A servant's page or sheet: skills, append skills, NP, traits; editing my progress (level,
      bond, skill levels, NP level) inline.
- [ ] JP/EN switch (F1, as before), with furigana from the hand-made dictionary for now.

### Phase 3: analysis

- [ ] Traits page (the trait matrix of today's app), with Atlas traits.
- [ ] The 20% bond CE check.
- [ ] Check on phone and desktop sizes; then merge `module` into main in fgo-analytics, set
      `.gitmodules` back to main, and list FGO in production (`src/modules.ts`).

## Later (TBD): FGO translations

Japanese comes from Atlas Academy's JP data; English content arrives on the English (NA) servers
about two years later, so Japan-only servants, skills and Noble Phantasms need English from
elsewhere. Decide and build after the FGO module works.

- [ ] Japanese text from the Atlas JP export instead of scraping appmedia.jp.
- [ ] English, in order of priority, recorded per text (an `en_source` column):
      `official` (Atlas NA, once released there) > `manual` (my own override) > `community`
      (Atlas's community name mappings, `lang=en`; confirm the export names in their docs) >
      `machine` (see below). Each sync replaces `community`/`machine` with `official` when NA
      catches up.
- [ ] Machine translation of effect text, done once at import and stored: an LLM (Claude) given a
      glossary and examples built from the official JP–NA pairs already released, so wording
      matches the game's. DeepL with a glossary is the alternative.
- [ ] Maybe later: build effect text from Atlas's structured functions and buffs (exact values for
      every level, no translation), one template per buff type actually used.
- [ ] Furigana generated at sync time (kuromoji / Sudachi for readings, JMdict for meanings), with
      the hand-made dictionary (744 entries, about 57% of the kanji used) kept as overrides for game
      terms; stored with the data instead of parsed on every render.
- [ ] Meanings in a tap-friendly popover instead of `title` (which phones don't show).
