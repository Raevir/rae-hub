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
3. **Sign-in, until the hub has its own:** the module keeps its sign-in screen, drawn inside the
   hub's frame. Moving it to the hub is a later step ("One sign-in" in README.md); with one
   project, the session carries over.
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

- [ ] rae-hub: the toast features from the calendar (decision 4): an optional action (Undo),
      merging repeats, durations by type, at most three.
- [ ] calendar-app: in module mode, its toasts go to `host.toast`.
- [ ] calendar-app: desktop reminders and the start-up summary through `host.notify` instead of
      calling the Tauri plugin itself; the hub's desktop app shows them.
- [ ] calendar-app: `host.setBadge` with the number of overdue tasks, on the hub's card and tab.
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

- [ ] Move `supabase/` (config, migrations with their names unchanged, functions, seed) and the
      backend scripts (`scripts/create-tick-secrets.mjs`) from calendar-app to this repository;
      `npx supabase link` here. Nothing changes on Supabase itself: same project, same functions,
      same cron job.
- [ ] Decide where the code shared by the calendar's screens and its server function lives:
      `src/lib/recurrence.ts` and `src/lib/dueSummary.ts` import
      `supabase/functions/_shared/recurrenceRules.ts` and `notificationText.ts`, which would move
      away from the calendar. Options: keep them in calendar-app (e.g. `src/shared/`) and have the
      hub's server function use them from `modules/calendar` (check that `supabase functions
      deploy` bundles files from outside `supabase/`), or keep them in the hub and copy them into
      the calendar with a check that the copies match.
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
