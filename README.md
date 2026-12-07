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
index.html, vite.config.ts the hub's page and build
package.json               the hub's dependencies and scripts, and the workspaces below
packages/module-contract/  the agreement between hub and modules (types, manifest, version)
modules/                   the modules' code: one folder per module (npm workspaces)
  example/                 a minimal module: the template for the others
```

## Running it

```bash
git submodule update --init   # once modules are added as submodules (see below)
npm install
npm run dev                   # http://localhost:1430
```

Other commands: `npm run build`, `npm run typecheck`, `npm test`.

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

## Hosting

The hub is a single-page app: the host must serve `index.html` for every path (e.g. `/m/calendar`),
so links and reloads inside a module work.

## Next steps

- [x] A GitLab repository (`gitlab.com/Reavir/rae-hub`).
- [ ] The calendar as the first real module: a module entry in calendar-app, using the hub's
      services instead of its own frame, toasts and sign-in.
- [ ] One sign-in in the hub, handed to modules.
- [ ] Installable app: manifest, icons and service worker (push notifications for all modules).
- [ ] Windows app with Tauri, like the calendar (`src-tauri/` at the root, wrapping the hub).
- [ ] Hosting (e.g. Cloudflare, like the calendar).
- [ ] A shared UI package (`packages/ui`) once two modules need the same components.
