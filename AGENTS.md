# Canary
Begin every response to the user with "Piotr," including short replies,
follow-ups, and final summaries after tool use. Never put it in code, files,
commit messages, or PR descriptions.

# Rae Hub: notes for Claude

The hub (this repository) includes apps as modules, each in its own repository under `modules/`
(git submodules), and shared code as workspace packages under `packages/`. See README.md and
TODO.md for the plans and decisions.

## Reuse before writing

Before writing a UI component, hook or helper, look for one that already exists:

1. `packages/*`: shared packages (`@reavir/<name>`), e.g. `@reavir/module-contract`.
2. The hub's own `src/`.
3. The other modules: `modules/calendar/src`, `modules/fgo/src`.

If something fits, use it. If it almost fits, extend it (an optional prop) rather than writing a
second one.

Keep the same conventions across modules. Before introducing a new API, prop, helper, component,
or implementation style, check the existing modules and reuse their established pattern or refactor them, the point is to have same style all across the board. If the
same behavior already exists elsewhere, keep its naming and usage consistent instead of inventing
a parallel one. This applies to all shared behavior, not only UI.

The same action looks and behaves the same everywhere in the app: editing is always `EditButton`
(as in both FGO and the calendar), a sheet from below is always `BottomSheet`, and so on. When a
module draws its own version of something the app already has, replace it with the shared one.

The same goes for values. A value used in more than one place (a number, a setting, a set of
rules) gets one name, with a comment saying what it is and where it comes from, and every place
uses the name; a value used once stays where it's used. When a second place needs a value
that's written inline, name it then and use the name in both. Pulls' banner rules are the
example: `HOYO_CHARACTER`, `KURO`, `NTE_BOARD` and the others in `games.ts` hold what a game's
banners share, and each banner's line keeps only its own numbers.

## Phone and desktop

Every screen must look and work well on both an iPhone 14 Pro and a desktop browser. Check both
before calling UI work done:

- iPhone 14 Pro (393 × 852 CSS px, Safari and the installed home-screen app): nothing overflows
  sideways; content clears the Dynamic Island and home indicator (`env(safe-area-inset-*)`); tap
  targets are at least 44 px; inputs use 16 px text or larger so Safari doesn't zoom in; full-height
  layouts use `dvh`, not `vh`; nothing depends on hover.
- Desktop: tuned for 1440 × 1080 first, and still good up to 2560 × 1440 (the hub's rail takes
  256 px of the width). Use the extra width sensibly (not a phone column stretched to full width, nor a
  narrow column in the middle of a 2560 screen), keep text readable there; hover states, keyboard
  focus, Esc to close sheets and dialogs.
- Every width in between too (resize from 393 to 2560, and look at least at 640, 768, 1024, 1280):
  no text running into its neighbour, nothing spilling out of its box or the screen, no columns
  too narrow for what's in them. Text in a narrow cell gets `min-w-0` and `truncate` (or wraps on
  purpose); a component whose layout depends on the room it has, not the screen, uses a container
  query (`@container`, `@3xl:`) rather than a screen breakpoint.

## Sizes: as FGO's

Every module is sized as FGO's pages (`modules/fgo`), not smaller: put a new or changed page beside
FGO's at 1440 and at 2560 and match it. Desktop doesn't mean a step smaller than phones; from `2xl`
things grow, so a 2560 screen isn't a 1440 page with more empty room.

- Text: `text-sm sm:text-base`, a row's second line too (`text-xs sm:text-base`, FGO's bond rows);
  `text-xs sm:text-sm` only for chips and small counts.
- Headings over fields, groups and tiles: `FIELD_HEADING`.
- A number in a tile: `text-2xl 2xl:text-3xl`, its label uppercase as `FIELD_HEADING`, the tile
  `px-3 py-2` (FGO's party numbers, Pulls' `Stat`); the number that matters most a size up.
- A face or icon in a list row follows the screen's width: `size-[clamp(3rem,3.4vw,5rem)]`
  (48px on phones, about 49 at 1440, 80 at 2560; FGO's `FACE_SIZE`).
- A button in a row or a card's header: a bordered square, 44px on phones and 36 to 40 from `sm`
  (`EditButton look="square"`, `IconToggle`, FGO's row buttons), not a bare small icon.
- Cards and panels: `p-4`, `2xl:p-5`. A side column beside a list: about `26rem` from `xl`,
  `30rem` to `32rem` from `2xl` (FGO's bond page, Pulls' game page).
- A wide dialog's content is zoomed 1.15× from 1920px (`Dialog wide`).

## Nothing moves while it's being used

Typing in a field, or picking something, never moves or resizes that field, the controls around it
or the dialog, sheet or dropdown it's in. The content that changes does so below them.

- A dialog or sheet with a search, or whose content changes while it's open: `tall` (on
  `BottomSheet`, and on `Dialog`), which keeps its height whatever is in it. Or anchor it at
  the top, so it only grows downwards (the calendar's task form).
- A list filtered on a page: at least a screen tall with `min-h-dvh [overflow-anchor:none]`, so the
  page doesn't shorten, nor scroll after a row that went, under a sticky search.
- A count or status beside a field keeps the room of its longest text (FGO's `SearchCount`).
- A message or value that comes and goes has its place kept, or goes on a line that's there anyway.
- A dropdown keeps the height it opened with, and its field doesn't grow while it's open
  (`CustomSelect` does both).

Measure it rather than judge by eye, in every module the change touches (a shared component: FGO
and the calendar): the field's `getBoundingClientRect()` before and after typing many, few and no
matches, and after picking several; on the phone and on desktop; at the top of the page and
scrolled down.

## Dates in ISO

A date typed or picked is always ISO, whatever the system's locale: `YYYY-MM-DD`, with the time
`YYYY-MM-DD HH:mm` (24-hour). Use `DateField` from `@reavir/ui`, never `<input type="date">` or
`datetime-local` on their own: browsers show those in the locale's format (12/16/2026).
Dates shown as text keep their written-out style ("2 Dec 2026", "Due Dec 21, 03:00"): only fields are ISO.

## No hints in the UI

The app has one user, who knows how everything in it works: no help text under controls, no
how-to or example placeholders ("e.g. 2052"), no explanatory tooltips or "(?)", no instructions in
empty states ("Tap + to add…"), no keyboard-shortcut reminders in labels. Plain labels, values,
counts, statuses and error messages stay; an icon-only button keeps a short name ("Pin") as its
tooltip and accessible name.

## Shared code goes into a package, not a copy

When a module needs something another module or the hub already has (a component such as an edit
button, bottom sheet, dialog, stepper or select; a hook; a helper), move it into a workspace
package under `packages/` and have both import it, instead of copying it:

- Shared React components and hooks: `packages/ui` (`@reavir/ui`): `BottomSheet`, `BottomNav` (a module's
  pages and main actions on phones: the bar at the bottom, icons only), `EditButton`,
  `CustomSelect` (the filter dropdowns, one or several choices, with search), `PullDownPanel`
  (desktop: the strip at the top whose chevron or F2 pulls down a module's controls and filters;
  phones put the same controls in a `BottomSheet`), `Switch` (an on/off setting: use it instead of
  a checkbox), `IconToggle` (the same on/off as an icon in a square, for a toolbar), `CloseButton`
  (the × of a dialog, with `EditButton`'s square look), `DateField` (a date, or with `withTime` a
  date and time, always ISO), `Dialog` (desktop's dialog in the middle of
  the screen; phones use `BottomSheet`), `Tabs` (a module's pages or a page's parts), `Segmented`
  (a choice between a few options side by side; `compact` beside a label), `useIsPhone` / `isTouch`,
  a form's look (`FIELD`, `NUMBER_FIELD`, `FIELD_HEADING`, and the buttons `PRIMARY_BUTTON`,
  `PLAIN_BUTTON`, `DANGER_BUTTON`), `useStored` (a choice kept on this device, the same in every component that uses it),
  `Sortable` (a page's cards in the order and widths I give them, or hidden, while an `EditButton` with `pressed` is on), `useDrag`
  (dragging by mouse or touch, onto drop places or in a list), `useWidth` (an element's width, as it changes), `usePortal`, `useScrollLock` / `lockScroll`, and the loading line: `ActivityBar` with its count (`track`, `trackedFetch`, `useAnyActivity`,
  `useShownWhile`). The hub counts every request through its
  Supabase client and draws the line, so a module only needs `track()` for its other waits (e.g. a
  fetch to another site). Add to the package and export from `src/index.ts`.
- A new kind of shared code gets its own package, made the same way (`package.json` with
  `exports` pointing at `src/`, React as a peer dependency, a `tsconfig.json` extending the base).
- Keep the hub's look: Tailwind classes only. The hub's Tailwind scans `packages/*/src`
  (`src/styles.css`); the calendar's standalone page scans `packages/ui/src` (its `src/App.css`).
- Move it, update every place that used the old copy, delete the copies, and list the module's use
  of the package in its `package.json` (`"@reavir/ui": "*"`); `npm install` in the hub links it.
- Candidates seen but not moved yet: FGO's `src/ui/Stepper.tsx`, the calendar's modals, once
  another module needs one.

Modules run only inside the hub's folder (their READMEs say so), so every module may import the
hub's packages; a separate clone of a module's repository doesn't build on its own. (The calendar's
contract types are still a local copy, from before this: TODO.md, "Decisions", 1.)

## Working in the modules

- A module's changes are committed in its own repository first, then the hub's submodule pointer
  (README.md, "Pulling a module in from its repository"). Work on `main` in the module (`git switch main`: git
  checks submodules out without a branch).
- The FGO module's database lives in the hub's `supabase/migrations`; its game data comes from the
  sync (`npm run sync` in `modules/fgo`, see `scripts/sync-atlas.mjs`).

## Command execution

Run routine, non-destructive commands directly without asking for confirmation.
This includes inspecting files, git status/diff, typechecks, tests, builds, and
local validation. Ask only before destructive actions or external writes.
