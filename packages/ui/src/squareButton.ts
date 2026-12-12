// The bordered square of a header or toolbar button (EditButton's "square" look, CloseButton,
// IconToggle): one look for all of them. `square(pressed)` for an on/off one.
export const SQUARE = "flex shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors";
const OFF = "border-white/20 bg-black/50 text-gray-200 hover:border-white/60 hover:bg-black/70";
const ON = "border-sky-300/70 bg-sky-400/25 text-sky-100 hover:bg-sky-400/35";
export const square = (pressed = false) => `${SQUARE} ${pressed ? ON : OFF}`;
