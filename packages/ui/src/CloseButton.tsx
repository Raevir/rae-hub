// The × that closes a dialog or panel: the same bordered square as EditButton's "square" look.
import { square } from "./squareButton";

interface CloseButtonProps {
  onClick: () => void;
  label?: string;
  className?: string;
}

export function CloseButton({ onClick, label = "Close", className = "" }: CloseButtonProps) {
  return (
    <button type="button" onClick={onClick} title={label} aria-label={label} className={`h-9 w-9 ${square()} ${className}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" className="h-4 w-4" aria-hidden>
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  );
}
