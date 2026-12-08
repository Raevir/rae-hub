// What the hub shows before opening the module: kept apart from the screen, so the hub's start
// doesn't load every module's code.
import { CONTRACT_VERSION, defineManifest } from "@reavir/module-contract";

/** Four tiles: outline, 24 x 24, in the colour the hub gives it. */
function ExampleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" className={className} aria-hidden>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  );
}

export const manifest = defineManifest({
  id: "example",
  name: "Example",
  description: "A minimal module: the template for the others",
  icon: ExampleIcon,
  accent: "#22c55e",
  contractVersion: CONTRACT_VERSION,
});
