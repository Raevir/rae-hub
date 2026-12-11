// The button that opens something for editing, said by its label (its tooltip and what screen
// readers read). Two looks:
// - "plain": a small pencil, for a row in a list (the calendar's categories and genres);
// - "square": the calendar task card's bordered square with a pen-in-a-box, for a header; with
//   `pressed` it's an on/off switch (an edit mode), lit while on.

interface EditButtonProps {
  onClick: () => void;
  /** What it edits, e.g. "Edit this servant"; its tooltip and accessible name. */
  label?: string;
  look?: "plain" | "square";
  /** An edit mode's switch: on (lit) or off. Leave out for a plain button. */
  pressed?: boolean;
  className?: string;
}

export function EditButton({ onClick, label = "Edit", look = "plain", pressed, className = "" }: EditButtonProps) {
  if (look === "square") {
    return (
      <button
        type="button"
        onClick={onClick}
        title={label}
        aria-label={label}
        aria-pressed={pressed}
        className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors
          ${pressed ? "border-sky-300/70 bg-sky-400/25 text-sky-100 hover:bg-sky-400/35" : "border-white/20 bg-black/50 text-gray-200 hover:border-white/60 hover:bg-black/70"} ${className}`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
          <path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />
          <path d="M18.4 2.6a2 2 0 0 1 2.8 2.8L12 14.6 8 16l1.4-4Z" />
        </svg>
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={`shrink-0 rounded-md p-1 text-gray-500 hover:bg-white/10 hover:text-gray-200 ${className}`}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5" aria-hidden>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    </button>
  );
}
