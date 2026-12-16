// A form's look, the same in every module: its fields and the headings over them. First FGO's
// (its CE and party forms), then shared (CLAUDE.md, "Shared code goes into a package").

/** The heading over a field or a group of them. */
export const FIELD_HEADING = "text-xs font-semibold tracking-wide text-gray-400 uppercase sm:text-sm";
/** A text field, as wide as its place (16px text on phones: Safari doesn't zoom in). */
export const FIELD = "h-11 sm:h-10 w-full min-w-0 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-base text-gray-100 placeholder:text-gray-500 focus:border-amber-300/60 sm:text-sm focus:outline-none";
/** A field for a number, narrow and right-aligned. */
export const NUMBER_FIELD = "h-11 w-20 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-right text-base text-gray-100 tabular-nums placeholder:text-gray-500 focus:border-amber-300/60 focus:outline-none sm:h-10 sm:text-sm";
/** A form's or page's main action (Save, Add bond). */
export const PRIMARY_BUTTON = "h-11 shrink-0 rounded-xl bg-amber-400/20 px-4 text-sm font-semibold text-amber-100 ring-1 ring-amber-300/60 hover:bg-amber-400/30 disabled:opacity-40 sm:h-10 sm:text-base";
/** A quiet one beside it (Cancel). */
export const PLAIN_BUTTON = "h-11 shrink-0 rounded-xl px-4 text-sm text-gray-300 hover:bg-white/[0.06] sm:h-10 sm:text-base";
/** One that takes something away (Delete). */
export const DANGER_BUTTON = "h-11 shrink-0 rounded-xl px-3 text-sm text-rose-300 hover:bg-rose-500/10 sm:h-10 sm:text-base";
