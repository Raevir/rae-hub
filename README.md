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
supabase/                  the backend: database migrations and server functions (Supabase)
scripts/                   deploy and set-up scripts
package.json               the hub's dependencies and scripts, and the workspaces below
packages/module-contract/  the agreement between hub and modules (types, manifest, version)
modules/                   the modules' code: one folder per module (npm workspaces)
  calendar/                the calendar (submodule: calendar-app)
  fgo/                     FGO servants and progress (submodule: fgo-analytics)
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
  (`host` services, its `path` inside the hub and the signed-in `account`). Loaded only when the
  module is opened.

**One sign-in for the whole hub.** The hub shows its sign-in screen until there is a session, and
has the only Supabase client (`src/lib/supabase.ts`). Modules get it through `account`
(`account.supabase`, `account.user`, `account.signOut()`, `account.watchRequests()` for a loading
indicator) and never make a client of their own: two in one page would both manage the session.
Sign out is in the hub's navigation; it empties the image cache and reloads, so nothing of one
account stays in memory for the next.

A module draws only its content. It doesn't bring:

- page-wide CSS (no Tailwind import, no styles on `html`/`body`); the hub provides those;
- its own header, bottom bar, toasts, sign-in screen or Supabase client;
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

Working on a module from here: git leaves a submodule on a commit, not a branch, so first
`git switch main` in `modules/<name>`. Commit and push there (to the module's repository), then
commit the hub, which records the new commit (`modules/<name>` shows as changed). Push the
module first: the hub's deploy fetches that commit.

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
2. Build settings: build command `npm run build`, deploy command
   `npx wrangler deploy && node scripts/announce-deploy.mjs` (the second part sends "Rae Hub has
   been updated" to your devices; see "Update notifications" below).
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
Cloudflare didn't fetch it. (The same goes for `modules/fgo`; both repositories are public, so
this shouldn't happen. Push a module's commit before the hub commit that points to it.) Then:

1. In GitLab, **calendar-app → Settings → Repository → Deploy tokens**: create one with
   `read_repository` only.
2. In Cloudflare, add build variables `CALENDAR_DEPLOY_USER` and `CALENDAR_DEPLOY_TOKEN` (as a
   secret) with its username and token.
3. Change the build command to
   `git config --global url."https://${CALENDAR_DEPLOY_USER}:${CALENDAR_DEPLOY_TOKEN}@gitlab.com/".insteadOf "https://gitlab.com/" && git submodule update --init --recursive && npm ci && npm run build`.

Without Git: `npx wrangler login` once, then `npm run deploy` (builds with your `.env`).

**Update notifications.** After each deploy, devices with notifications on get "Rae Hub has been
updated" with the latest commit's subject; tapping it opens the hub, which then loads the new
version. Set-up, once:

The function is `supabase/functions/announce-update` (see "Backend (Supabase)"). From the hub's
folder, with the project linked:

1. Make a random secret (e.g. `node -e "console.log(crypto.randomUUID())"`) and give it to
   Supabase: `npx supabase secrets set DEPLOY_NOTIFY_SECRET=<secret>`.
2. Deploy the function: `npx supabase functions deploy announce-update --use-api --no-verify-jwt`
   (again after changing it).
3. Add `DEPLOY_NOTIFY_SECRET` with the same value as a **secret** build variable in Cloudflare,
   and to your `.env` for `npm run deploy`. Without it, deploys just don't notify.

## Backend (Supabase)

One Supabase project for the hub and all its modules (the calendar's, reused, so all data stays
where it is). Everything for it is in `supabase/`:

| Part | Where | What it does |
|---|---|---|
| Database and files | `supabase/migrations/` | Postgres tables, Row Level Security (each user sees only their own data), Storage buckets for images and icons. |
| Server job | `supabase/functions/tick/` | Runs every minute (`pg_cron`): creates recurring tasks, sends reminders as Web Push and to the desktop app. |
| Update notification | `supabase/functions/announce-update/` | After each deploy: "Rae Hub has been updated" (see "Update notifications" above). |
| FGO game data | `supabase/migrations/*_fgo.sql`, filled by `modules/fgo` | The game's data from Atlas Academy (read-only for users), each user's FGO progress, the `fgo-art` bucket. |
| Shared rules | `supabase/functions/_shared/` | Recurrence rules, notification wording, timezones; used by the server job, and copied into the calendar (below). |

Commands are run in the hub's folder. Nothing on Supabase changed when this moved here from
calendar-app: same project, same functions, same schedule, same migration history.

### Setting it up from scratch

1. Create a project at [supabase.com](https://supabase.com) (a region close to you). In
   **Data access**: keep **Enable Data API** on, turn **Grant API access to new tables
   automatically** off (the migrations grant access themselves), keep **Enable RLS on new
   tables automatically** on.
2. Link the hub to it and create the database (tables, access rules, storage, server-job
   functions, schedule):
   ```
   npx supabase login
   npx supabase link --project-ref <project ref>
   npx supabase db push --remote
   ```
   The project ref is the `<ref>` in `https://<ref>.supabase.co`. An existing project only needs
   the `link`, once per machine.
3. Create your account: **Authentication → Users → Add user** (email and password). Then turn off
   sign-ups: **Authentication → Sign In / Providers → Allow new users to sign up** off.
4. Generate the Web Push keys and the secret the schedule uses to call the job:
   ```
   npm run secrets:tick -- --subject mailto:<your email>
   ```
   This writes `supabase/.env.functions` (git-ignored). **Keep this file**: new keys mean every
   device has to turn reminders on again. It also prints the next steps, which are:
5. Upload the job's secrets: `npx supabase secrets set --env-file supabase/.env.functions`.
6. In the dashboard's **SQL Editor**, store the project address and the job's secret for the
   schedule:
   ```sql
   select vault.create_secret('https://<project ref>.supabase.co', 'project_url');
   select vault.create_secret('<TICK_SECRET from supabase/.env.functions>', 'tick_secret');
   ```
7. Deploy the job (`--use-api` bundles it on Supabase's side, so Docker isn't needed):
   `npx supabase functions deploy tick --use-api --no-verify-jwt`.
8. Check that the schedule calls it, after a minute or two, in the SQL Editor:
   ```sql
   select status_code, content, created from net._http_response order by created desc limit 3;
   ```
   Expect `200` and something like `{"created":0,"reminded":0,"pushed":0,...}` every minute.
9. `VITE_VAPID_PUBLIC_KEY` in `.env` (and Cloudflare's build variables) is the `VAPID_PUBLIC_KEY`
   from `supabase/.env.functions`.

### Making changes

| Change | What to do |
|---|---|
| New migration (`supabase/migrations/`) | `npx supabase db push --remote` |
| Server job (`supabase/functions/tick/`) | `npx supabase functions deploy tick --use-api --no-verify-jwt` |
| Update notification (`supabase/functions/announce-update/`) | `npx supabase functions deploy announce-update --use-api --no-verify-jwt` |
| Shared rules (`supabase/functions/_shared/`) | Deploy `tick`, and copy the changed file to `modules/calendar/src/shared/` (commit it there too). `npm test` fails while a copy differs. |

| FGO game data (a new servant in the game) | `npm run sync` in `modules/fgo` (its README) |

The server functions' tests run with the hub's (`npm test`).

## Home Screen app (phones)

The hub is an installable web app: `vite-plugin-pwa` builds its manifest ("Rae Hub") and its
service worker (`src/sw.ts`) for the hub and every module. The service worker:

- keeps the hub's files, modules included, on the device, so it opens without a connection;
- keeps downloaded images from Supabase Storage on the device;
- shows **push notifications** (the calendar's reminders), also while the app is closed or the
  phone is locked. Modules never register a service worker of their own: they subscribe through
  `navigator.serviceWorker.ready`, which is the hub's. The calendar's **More → Reminders** switch
  does exactly that inside the hub. Tapping a notification opens its address (a reminder:
  `/m/calendar`); if the hub is open already, it's brought to the front and goes there.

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

Notes and the detailed plans for the calendar and FGO modules are in [TODO.md](TODO.md).

- [x] A GitLab repository (`gitlab.com/Reavir/rae-hub`).
- [ ] Windows desktop app (Tauri), with the calendar's desktop features for the whole hub: code
      done; the first build needs the C++ Build Tools installed.
- [x] The calendar as the first real module: a module entry in calendar-app, using the hub's
      services instead of its own frame, toasts and sign-in.
- [x] FGO as the second module (fgo-analytics, rebuilt): servants, progress, effective against,
      bond CEs; game data from Atlas Academy.
- [x] One sign-in in the hub, handed to modules (`account` in `ModuleProps`).
- [x] Installable app: manifest, icons and service worker (push notifications for all modules);
      in use on the iPhone, replacing the calendar's own Home Screen app.
- [x] Hosting on Cloudflare: set up in the repository (`wrangler.jsonc`, `public/_headers`,
      `npm run deploy`); connect it in the Cloudflare dashboard ("Hosting (Cloudflare)" above).
- [ ] A shared UI package (`packages/ui`) once two modules need the same components. Starting to
      apply: FGO has a copy of the calendar's bottom sheet (`src/ui/BottomSheet.tsx`).
