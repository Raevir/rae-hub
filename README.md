# Rae Hub

One place for my apps. Each app keeps its own GitLab repository, but is built on the same stack
(React, Tailwind, TypeScript) and pulled into the hub as a **module**: its code becomes part of
the hub, which draws it inside one frame and gives it shared services (toasts, navigation, badges).
No iframes, no separate sites.

## Structure

```
src/                       the hub (React, Vite, Tailwind): frame, start screen, routing, services
  modules.ts               the list of modules
  host.tsx                 what modules get from the hub: toasts, navigation, badges
  desktop.ts               desktop-only: native notifications, autostart shortcuts
  sw.ts                    the service worker: offline, images, push notifications
index.html, vite.config.ts the hub's page and build
src-tauri/                 the Windows desktop app (Tauri), a window around the hub
wrangler.jsonc, public/_headers   hosting on Cloudflare
package.json               the hub's dependencies and scripts, and the workspaces below
packages/module-contract/  the agreement between hub and modules (types, manifest, version)
modules/                   the modules' code: one folder per module (npm workspaces)
  example/                 a minimal module: the template for the others
```

## Running it

```bash
git submodule update --init   # once modules are added as submodules (see below)
git config submodule.recurse true   # once per machine: `git pull` then updates modules/ too
npm install
npm run dev                   # http://localhost:1430
```

Other commands: `npm run build`, `npm run typecheck`, `npm test`, `npm run deploy` (build and
upload to Cloudflare from this PC).

## Desktop app (Windows)

The hub as a desktop app, with what the calendar's desktop app had, now for the whole hub and every
module in it:

- runs in the **tray**: closing the window hides it; the tray menu has *Open Rae Hub* and *Quit*;
  a left click on the icon opens the window;
- **starts with Windows** if turned on, hidden in the tray: **Ctrl+1** turns it on, **Ctrl+2**
  shows whether it's on, **Ctrl+3** turns it off;
- **native notifications**: modules call `host.notify(title, body)`; in a browser that's a toast;
- **daily log files** in the app's log folder (`%LOCALAPPDATA%/local.rae.hub/logs`).

Needs Rust (`rustup`, https://rustup.rs) and the Tauri prerequisites for Windows
(https://v2.tauri.app/start/prerequisites/).

```bash
npm run tauri dev                  # the desktop app, with the dev server (live reload)
npm run tauri build                # installers in src-tauri/target/release/bundle/
```

The JavaScript and Rust halves of each Tauri plugin must be on the same minor version
(`package.json` and `src-tauri/Cargo.toml`); the Tauri CLI refuses to build otherwise.

## What a module is

A package with two entry points (see `modules/example`):

- `<package>/manifest`: id, name, icon, colour and the contract version it was made for. The hub
  reads it on start, for the start screen and navigation.
- `<package>`: default export, the module's screen, a React component taking `ModuleProps`
  (`host` services and its `path` inside the hub). Loaded only when the module is opened.

A module draws only its content. It doesn't bring:

- page-wide CSS (no Tailwind import, no styles on `html`/`body`); the hub provides those;
- its own header, bottom bar, toasts or sign-in screen;
- listeners on the whole document (keyboard shortcuts) unless it removes them when closed;
- its own `react`, `react-dom` or `@reavir/module-contract`: they are `peerDependencies`, so
  there's one copy, the hub's.

## Pulling a module in from its repository

Each module stays in its own repository and is placed in `modules/` as a **git submodule**: its
code is in one place with the hub, you can change and run everything together, and commits still go
to the module's own repository.

```bash
git submodule add https://gitlab.com/Reavir/<repo>.git modules/<name>
npm install
```

Then:

1. Depend on its package in `package.json` (`"@reavir/<name>": "*"`).
2. Add it to `src/modules.ts`:
   `{ ...manifest, load: () => import("@reavir/<name>") }`.

The hub's repository records which commit of each module it uses. Updating a module:
`git submodule update --remote modules/<name>`, check, then commit the hub.

The module's repository needs a package entry for the hub (its `package.json` with `name`,
`exports` for `./manifest` and `.`, and the peer dependencies), next to its own app. An app can be
both: a standalone app, and a module whose screen the hub imports.

## Hosting (Cloudflare)

The hub is hosted like the calendar was: a static Cloudflare Worker (`wrangler.jsonc`), built by
Cloudflare on every push to `main`. Any path that isn't a file gets `index.html`, so module
addresses (`/m/calendar/...`) and reloads work. `public/_headers` sets the cache rules.

Set-up (once), in the Cloudflare dashboard:

1. **Workers & Pages → Create → Import a repository**: connect GitLab and pick `Reavir/rae-hub`.
   Keep the name `rae-hub` (it must match `name` in `wrangler.jsonc`).
2. Build settings: build command `npm run build`, deploy command `npx wrangler deploy`.
3. **Settings → Build → Variables and secrets**: add the three `VITE_` variables from `.env`
   (`.env.example` lists them). They must be *build* variables: the hub is static, there are no
   runtime variables. After changing them, start a new build.
4. The hub is at `https://rae-hub.<your subdomain>.workers.dev`.
5. In Supabase, **Authentication → URL Configuration**: add that address to the **Redirect URLs**.
   Keep the calendar's address as the **Site URL** until the calendar's own app is retired (see
   TODO.md, Phase 5), then switch the Site URL to the hub.

**The calendar submodule in Cloudflare's build.** The build needs `modules/calendar`, which comes
from the calendar-app repository. In the first build's log, check that it cloned the submodule: if
the build fails with `Cannot find module '@reavir/calendar'` (or an empty `modules/calendar`),
Cloudflare didn't fetch it. Then:

1. In GitLab, **calendar-app → Settings → Repository → Deploy tokens**: create one with
   `read_repository` only.
2. In Cloudflare, add build variables `CALENDAR_DEPLOY_USER` and `CALENDAR_DEPLOY_TOKEN` (as a
   secret) with its username and token.
3. Change the build command to
   `git config --global url."https://${CALENDAR_DEPLOY_USER}:${CALENDAR_DEPLOY_TOKEN}@gitlab.com/".insteadOf "https://gitlab.com/" && git submodule update --init --recursive && npm ci && npm run build`.

Without Git: `npx wrangler login` once, then `npm run deploy` (builds with your `.env`).

## Home Screen app (phones)

The hub is an installable web app: `vite-plugin-pwa` builds its manifest ("Rae Hub") and its
service worker (`src/sw.ts`) for the hub and every module. The service worker:

- keeps the hub's files, modules included, on the device, so it opens without a connection;
- keeps downloaded images from Supabase Storage on the device;
- shows **push notifications** (the calendar's reminders), also while the app is closed or the
  phone is locked. Modules never register a service worker of their own: they subscribe through
  `navigator.serviceWorker.ready`, which is the hub's. The calendar's **More → Reminders** switch
  does exactly that inside the hub.

The desktop app doesn't register it (it has native notifications).

**Installing on an iPhone** (iOS 16.4+): open the hub's address in Safari → **Share → Add to
Home Screen** → open it from the Home Screen → sign in → **Calendar → More → Reminders → Allow**.
Notifications only work in the app opened from the Home Screen, not in a Safari tab.

**Switching from the calendar's own Home Screen app:** the two are different addresses, so they
have separate sign-ins and separate notification subscriptions; while both are on, each reminder
arrives twice.

1. Install the hub as above and turn its reminders on.
2. Wait for a reminder to arrive in the hub's app.
3. Open the old Calendar app → **More → Reminders** → turn it **off** (this removes its
   subscription), then delete it from the Home Screen.
4. Retire the calendar's own Cloudflare app (TODO.md, Phase 5).

## Next steps

Notes and the detailed plan for the calendar module are in [TODO.md](TODO.md).

- [x] A GitLab repository (`gitlab.com/Reavir/rae-hub`).
- [ ] Windows desktop app (Tauri), with the calendar's desktop features for the whole hub: code
      done; the first build needs the C++ Build Tools installed.
- [ ] The calendar as the first real module: a module entry in calendar-app, using the hub's
      services instead of its own frame, toasts and sign-in.
- [ ] One sign-in in the hub, handed to modules.
- [x] Installable app: manifest, icons and service worker (push notifications for all modules);
      in use on the iPhone, replacing the calendar's own Home Screen app.
- [x] Hosting on Cloudflare: set up in the repository (`wrangler.jsonc`, `public/_headers`,
      `npm run deploy`); connect it in the Cloudflare dashboard ("Hosting (Cloudflare)" above).
- [ ] A shared UI package (`packages/ui`) once two modules need the same components.
