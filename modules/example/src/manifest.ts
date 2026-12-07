// What the hub shows before opening the module: kept apart from the screen, so the hub's start
// doesn't load every module's code.
import { CONTRACT_VERSION, defineManifest } from "@reavir/module-contract";

export const manifest = defineManifest({
  id: "example",
  name: "Example",
  description: "A minimal module: the template for the others",
  icon: "🧩",
  accent: "#22c55e",
  contractVersion: CONTRACT_VERSION,
});
