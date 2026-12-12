// An on/off setting with its label, instead of a bare checkbox: the whole row is the target (44px
// tall on phones), the switch slides and lights when on. `tone` picks the light's colour.
import type { ReactNode } from "react";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
  /** A second, smaller line under the label. */
  hint?: ReactNode;
  tone?: "amber" | "sky";
  disabled?: boolean;
  className?: string;
}

const TONES = {
  amber: "bg-amber-400",
  sky: "bg-sky-400",
};

export function Switch({ checked, onChange, children, hint, tone = "amber", disabled = false, className = "" }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`group flex min-h-11 cursor-pointer items-center gap-3 rounded-lg text-left text-sm text-gray-200 disabled:cursor-default disabled:opacity-40 sm:min-h-9 sm:text-base ${className}`}
    >
      <span
        className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors
          ${checked ? TONES[tone] : "bg-white/15 group-hover:bg-white/25"} group-focus-visible:ring-2 group-focus-visible:ring-white/70`}
        aria-hidden
      >
        <span className={`absolute left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : ""}`} />
      </span>
      <span className="min-w-0">
        <span className="block">{children}</span>
        {hint && <span className="block text-xs text-gray-500 sm:text-sm">{hint}</span>}
      </span>
    </button>
  );
}
