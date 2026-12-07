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

**Goal:** calendar-app becomes a module of the hub *and* stays a standalone app. Its repository is
placed in `modules/calendar` as a git submodule; the hub imports its module entry; on its own it
still runs, deploys and installs as today. Its database migrations and server functions stay in
calendar-app and are deployed from there.

**Approach:** first make it appear in the hub as it is (a "walking skeleton"), then move the parts
the hub now owns (frame, navigation, toasts, notifications) from the calendar to the hub, one at a
time, checking the standalone app after each step.

### Decisions to make first

1. **The module contract in calendar-app.** The contract lives in this repository, so calendar-app
   can't install it on its own. Options:
   - **a. A local copy of the contract's types in calendar-app** (`src/module/hub.ts`). TypeScript
     compares shapes, not names, and the hub type-checks the calendar's manifest and screen against
     the real contract, so a mismatch fails the hub's build. No infrastructure. *Recommended to
     start.*
   - b. Publish `@reavir/module-contract` to the GitLab package registry and install it in both.
     Cleaner with several modules; needs a token for installs.
2. **Supabase settings when inside the hub.** The hub's build reads the hub's `.env`, not the
   calendar's. Options:
   - **a. The hub's `.env` holds them under calendar-specific names** (`VITE_CALENDAR_SUPABASE_URL`,
     `VITE_CALENDAR_SUPABASE_ANON_KEY`, `VITE_CALENDAR_VAPID_PUBLIC_KEY`), which the calendar reads
     in module mode, so other modules' settings can't collide. *Recommended.*
   - b. The hub passes settings to the module (a `config` in its props): more contract to design.
3. **Sign-in, until the hub has its own.** *Recommended:* the module keeps its sign-in screen,
   drawn inside the hub's frame. Moving it to the hub is a later, separate step ("One sign-in" in
   README.md).
4. **Toasts.** The calendar's toasts can do more than the hub's (an Undo button, merging repeats,
   longer for errors). *Recommended:* move those features into the hub's toasts (`toast` gains an
   optional action) and have the calendar use `host.toast`, so there's one toast area.
5. **The calendar's navigation inside the hub.** Its bottom bar (Calendar/Tasks, Upcoming, +,
   Filters, More) and desktop header are its own frame. *Recommended:* in module mode a compact
   toolbar at the top of its content (view switch, Upcoming, +, Filters, More); the views become
   addresses: `/m/calendar` (tasks), `/m/calendar/calendar`, `/m/calendar/upcoming`.

### Phase 1: in the hub as it is

- [ ] calendar-app: name the package `@reavir/calendar`; add `exports` for `./manifest` and `.`.
- [ ] calendar-app: `src/module/manifest.ts` (id `calendar`, name, icon, colour, contract version)
      and `src/module/index.tsx`: the screen, wrapping the calendar's current content (`App` with
      its providers: toasts, sign-in, data) and reading the module-mode settings (decision 2).
- [ ] calendar-app: split its global CSS: what the module needs (animations, card styles, the
      `--bottom-nav-h` and safe-area variables' defaults) into a module stylesheet without
      `@import "tailwindcss"` or rules on `html`/`body`; the standalone app keeps importing both.
- [ ] rae-hub: `git submodule add https://gitlab.com/Reavir/calendar-app.git modules/calendar`,
      depend on `@reavir/calendar`, add it to `src/modules.ts`, calendar settings in `.env`.
- [ ] rae-hub: make sure there's one React (`resolve.dedupe` in `vite.config.ts`) and that the
      hub's tests don't pick up the calendar's (scope `vitest` to the hub's own folders, or include
      the calendar's on purpose).
- [ ] Check: the calendar opens in the hub (sign in, tasks load, edit, complete); the standalone
      calendar is unchanged (its tests and screenshots).

### Phase 2: the hub's frame instead of the calendar's

- [ ] calendar-app: a "module mode" (set by the module entry, not guessed) in which it doesn't draw
      its header, bottom bar, activity bar or status-bar strip, and doesn't register a service
      worker; the standalone app keeps all of them.
- [ ] calendar-app: the compact toolbar for module mode (decision 5), and the views as addresses:
      it reads `path` and moves with `host.navigate`.
- [ ] calendar-app: modals and sheets sized for the hub's frame (below the hub's bar, not the whole
      screen's safe areas).
- [ ] calendar-app: keyboard shortcuts only while the module is open; none that the hub owns
      (Ctrl+1/2/3 autostart is the hub's now; F2 toggled the header, which module mode doesn't have).
- [ ] Check on phone and desktop sizes: no double bars, nothing under the hub's bar, Back works.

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

- [ ] Both READMEs: how the calendar runs alone and inside the hub; updating the submodule.
- [ ] Note for later: the calendar's service worker and push reminders belong to the hub once it is
      an installable app ("Installable app" in README.md); until then, push stays with the
      standalone calendar.
- [ ] Note for later: names that could clash with future modules: `localStorage` keys, the image
      cache (`images-v1`), the Supabase session key.
