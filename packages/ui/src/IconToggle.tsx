// An on/off setting shown as an icon in a bordered square (EditButton's look), lit while on; for
// a toolbar where a Switch with its label would take too much room. The label is its tooltip and
// accessible name. 44px on phones, 40px from sm.
import type { ReactNode } from "react";
import { square } from "./squareButton";

interface IconToggleProps {
  pressed: boolean;
  onChange: (pressed: boolean) => void;
  label: string;
  /** The icon; dimmed while off. */
  children: ReactNode;
  className?: string;
}

export function IconToggle({ pressed, onChange, label, children, className = "" }: IconToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={label}
      aria-label={label}
      onClick={() => onChange(!pressed)}
      className={`h-11 w-11 sm:h-10 sm:w-10 ${square(pressed)} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 ${className}`}
    >
      <span className={`flex transition-opacity ${pressed ? "" : "opacity-45 grayscale"}`} aria-hidden>{children}</span>
    </button>
  );
}
