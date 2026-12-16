// A date field (with the time, `withTime`) that always shows and takes ISO "YYYY-MM-DD" (or
// "YYYY-MM-DD HH:mm", 24-hour), whatever the system's locale: a browser's own date field shows
// the locale's format (12/16/2026). The button opens the system's picker, whose choice comes back
// in the same format. First the calendar's DateTimeField, then shared (CLAUDE.md, "Shared code goes
// into a package").
import { useRef } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/** A local date as "YYYY-MM-DD", or with its time "YYYY-MM-DD HH:mm". */
export function formatLocalDate(date: Date, withTime = false): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return withTime ? `${day} ${pad(date.getHours())}:${pad(date.getMinutes())}` : day;
}

/**
 * Reads local "YYYY-MM-DD", or with `withTime` "YYYY-MM-DD HH:mm" (a "T" between them too, as the
 * system's picker gives it). Null for anything else, and for dates that don't exist (2026-02-30, 25:00).
 */
export function parseLocalDate(text: string, withTime = false): Date | null {
  const match = withTime
    ? /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(text.trim())
    : /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [year, month, day, hours = 0, minutes = 0] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day, hours, minutes);
  const valid = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    && date.getHours() === hours && date.getMinutes() === minutes;
  return valid ? date : null;
}

interface DateFieldProps {
  /** "YYYY-MM-DD" (with the time: "YYYY-MM-DD HH:mm"), or "" when empty. */
  value: string;
  onChange: (value: string) => void;
  withTime?: boolean;
  /** The field's look (e.g. FIELD). */
  className?: string;
  id?: string;
  "aria-label"?: string;
}

export function DateField({ value, onChange, withTime = false, className = "", id, "aria-label": label }: DateFieldProps) {
  const pickerRef = useRef<HTMLInputElement>(null);
  const invalid = value.trim() !== "" && !parseLocalDate(value, withTime);

  const openPicker = () => {
    const picker = pickerRef.current;
    if (!picker) return;
    const current = parseLocalDate(value, withTime);
    picker.value = current ? formatLocalDate(current, withTime).replace(" ", "T") : "";
    try {
      picker.showPicker();
    } catch {
      picker.focus();
    }
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        spellCheck={false}
        autoComplete="off"
        value={value}
        onChange={e => onChange(e.target.value)}
        aria-invalid={invalid}
        aria-label={label}
        className={`${className} pr-10 font-mono tabular-nums aria-invalid:border-rose-400 aria-invalid:focus:border-rose-400`}
      />
      <button
        type="button"
        onClick={openPicker}
        title="Pick a date"
        aria-label="Pick a date"
        className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-gray-300 hover:bg-white/10 hover:text-white sm:size-8"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="size-4" aria-hidden>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      </button>
      {/* The system's picker, out of sight: its choice is written back in the ISO form. */}
      <input
        ref={pickerRef}
        type={withTime ? "datetime-local" : "date"}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute right-0 bottom-0 size-0 opacity-0"
        onChange={e => {
          const picked = parseLocalDate(e.target.value, withTime);
          if (picked) onChange(formatLocalDate(picked, withTime));
        }}
      />
    </div>
  );
}
