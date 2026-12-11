# Rae Hub: notes for Claude

The hub (this repository) includes apps as modules, each in its own repository under `modules/`
(git submodules), and shared code as workspace packages under `packages/`. See README.md and
TODO.md for the plans and decisions.

## Reuse before writing

Before writing a UI component, hook or helper, look for one that already exists:

1. `packages/*`: shared packages (`@reavir/<name>`), e.g. `@reavir/module-contract`.
2. The hub's own `src/`.
3. The other modules: `modules/calendar/src`, `modules/fgo/src`, `modules/example/src`.

If something fits, use it. If it almost fits, extend it (an optional prop) rather than writing a
second one.

## Shared code goes into a package, not a copy

When a module needs something another module or the hub already has (a component such as an edit
button, bottom sheet, dialog, stepper or select; a hook; a helper), move it into a workspace
package under `packages/` and have both import it, instead of copying it:

- Shared React components and hooks: `packages/ui` (`@reavir/ui`): `BottomSheet`, `EditButton`,
  `useScrollLock` / `lockScroll`, and the loading line: `ActivityBar` with its count (`track`,
  `trackedFetch`, `useAnyActivity`, `useShownWhile`). The hub counts every request through its
  Supabase client and draws the line, so a module only needs `track()` for its other waits (e.g. a
  fetch to another site). Add to the package and export from `src/index.ts`.
- A new kind of shared code gets its own package, made the same way (`package.json` with
  `exports` pointing at `src/`, React as a peer dependency, a `tsconfig.json` extending the base).
- Keep the hub's look: Tailwind classes only. The hub's Tailwind scans `packages/*/src`
  (`src/styles.css`); the calendar's standalone page scans `packages/ui/src` (its `src/App.css`).
- Move it, update every place that used the old copy, delete the copies, and list the module's use
  of the package in its `package.json` (`"@reavir/ui": "*"`); `npm install` in the hub links it.
- Candidates seen but not moved yet: FGO's `src/ui/Dialog.tsx` and `Stepper.tsx`, the calendar's
  modals and `CustomSelect`, once another module needs one.

Modules run only inside the hub's folder (their READMEs say so), so every module may import the
hub's packages; a separate clone of a module's repository doesn't build on its own. (The calendar's
contract types are still a local copy, from before this: TODO.md, "Decisions", 1.)

## Working in the modules

- A module's changes are committed in its own repository first, then the hub's submodule pointer
  (README.md, "Pulling a module in from its repository"). Work on `main` in the module (`git switch main`: git
  checks submodules out without a branch).
- The FGO module's database lives in the hub's `supabase/migrations`; its game data comes from the
  sync (`npm run sync` in `modules/fgo`, see `scripts/sync-atlas.mjs`).
