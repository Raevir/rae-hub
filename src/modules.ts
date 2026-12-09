// The hub's modules. Each is a package (see modules/ and README.md): its manifest is read right
// away for the start screen and navigation; its screen is loaded only when it's opened.
//
// Adding a module: depend on its package (package.json), then add a line here.
import type { HubModule } from "@reavir/module-contract";
import { manifest as calendar } from "@reavir/calendar/manifest";
import { manifest as example } from "@reavir/example-module/manifest";
import { manifest as fgo } from "@reavir/fgo/manifest";

export const modules: HubModule[] = [
  { ...calendar, load: () => import("@reavir/calendar") },
  // Being rebuilt (TODO.md, "Plan: FGO as a module"): only in development until it's ready, so the
  // deployed hub doesn't show it half done.
  ...(import.meta.env.DEV ? [{ ...fgo, load: () => import("@reavir/fgo") }] : []),
  { ...example, load: () => import("@reavir/example-module") },
];

export function findModule(id: string): HubModule | null {
  return modules.find(module => module.id === id) ?? null;
}
