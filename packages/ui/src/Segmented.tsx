// A choice between a few options, side by side, the chosen one lit: FGO's "All / Any" and the
// calendar's "Due as" and "Repeat" switches, then shared (CLAUDE.md, "Shared code goes into a
// package"). `compact`: small, beside a field's label. `disabled`: shown greyed, not to be changed.
interface SegmentedProps<T extends string> {
  /** What it chooses, for screen readers. */
  label: string;
  /** The chosen one; null: none yet. */
  value: T | null;
  options: [key: T, text: string][];
  onChange: (value: T) => void;
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}

export function Segmented<T extends string>({ label, value, options, onChange, compact = false, disabled = false, className = "" }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={`inline-flex shrink-0 bg-white/[0.04] transition-opacity ${compact ? "rounded-lg p-0.5" : "rounded-xl p-1"} ${disabled ? "opacity-40" : ""} ${className}`}>
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          disabled={disabled}
          onClick={() => onChange(key)}
          className={`cursor-pointer whitespace-nowrap transition-colors disabled:cursor-default
            ${compact ? "h-9 rounded-md px-2.5 text-sm sm:h-7 sm:px-2 sm:text-xs" : "h-9 rounded-lg px-3 text-sm sm:h-8 sm:text-base"}
            ${value === key ? "bg-white/[0.12] text-white" : "text-gray-400 enabled:hover:text-gray-200"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
