// The hub's icons: outline SVGs on a 24 x 24 grid in currentColor, sized by className. Drawn here
// rather than taken from an icon font or emoji, so they look the same on every system.
import type { ReactNode } from "react";
import type { HubModule } from "@reavir/module-contract";

function Svg({ className = "h-5 w-5", children }: { className?: string; children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

type IconProps = { className?: string };

export const ChevronLeft = (p: IconProps) => <Svg {...p}><path d="m14.5 18-6-6 6-6" /></Svg>;
export const ChevronRight = (p: IconProps) => <Svg {...p}><path d="m9.5 18 6-6-6-6" /></Svg>;
export const HomeIcon = (p: IconProps) => <Svg {...p}><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1Z" /></Svg>;
export const SettingsIcon = (p: IconProps) => <Svg {...p}><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></Svg>;
export const SignOutIcon = (p: IconProps) => <Svg {...p}><path d="M14 5h3.5A1.5 1.5 0 0 1 19 6.5v11a1.5 1.5 0 0 1-1.5 1.5H14M10 8l-4 4 4 4M6 12h9" /></Svg>;
export const InfoIcon = (p: IconProps) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></Svg>;
export const SuccessIcon = (p: IconProps) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></Svg>;
export const WarningIcon = (p: IconProps) => <Svg {...p}><path d="M10.3 4.2 2.9 17a2 2 0 0 0 1.7 3h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" /><path d="M12 9.5v4M12 16.5h.01" /></Svg>;
export const CloseIcon = (p: IconProps) => <Svg {...p}><path d="M6 6l12 12M18 6 6 18" /></Svg>;
export const ErrorIcon =(p: IconProps) => <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" /></Svg>;

const DEFAULT_ACCENT = "#64748b";

/**
 * A module's picture, or without one its icon in a tile of its accent colour: the module's own SVG, its short text, or the
 * first letter of its name.
 */
const TILE = { sm: "h-7 w-7 rounded-lg", lg: "size-24 rounded-[22.5%] sm:size-32 xl:size-36 2xl:size-40" };
const GLYPH = { sm: "h-4 w-4", lg: "size-1/2" };

export function ModuleIcon({ module, size }: { module: HubModule; size: "sm" | "lg" }) {
  const accent = module.accent ?? DEFAULT_ACCENT;
  const { icon: Icon } = module;
  const tile = TILE[size];
  const glyph = GLYPH[size];
  if (module.image) return <img src={module.image} alt="" draggable={false} className={`shrink-0 object-cover select-none ${tile}`} />;

  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center ${tile}`}
      style={{ color: accent, background: `color-mix(in srgb, ${accent} 16%, transparent)` }}
    >
      {typeof Icon === "function" ? (
        <Icon className={glyph} />
      ) : (
        <span className={`font-semibold ${size === "sm" ? "text-xs" : "text-4xl"}`}>{Icon ?? module.name.charAt(0)}</span>
      )}
    </span>
  );
}

/**
 * A module's icon alone, without a tile or its colour: in the colour of the text around it, as in
 * the hub's navigation. Its own SVG, its short text, or the first letter of its name.
 */
export function ModuleGlyph({ module, className = "h-5 w-5" }: { module: HubModule; className?: string }) {
  const { icon: Icon } = module;
  if (typeof Icon === "function") return <Icon className={className} />;
  return (
    <span aria-hidden className={`flex items-center justify-center text-[15px] font-semibold leading-none ${className}`}>
      {Icon ?? module.name.charAt(0)}
    </span>
  );
}
