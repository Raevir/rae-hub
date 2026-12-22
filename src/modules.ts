// The hub's modules. Each is a package (see modules/ and README.md): its manifest is read right
// away for the start screen and navigation; its screen is loaded only when it's opened; its
// background task (if it has one) after sign-in (ModuleBackgrounds.tsx).
//
// Adding a module: depend on its package (package.json), then add a line here.
import type { HubModule } from "@reavir/module-contract";
import { manifest as calendar } from "@reavir/calendar/manifest";
import { manifest as fgo } from "@reavir/fgo/manifest";
import { manifest as pulls } from "@reavir/pulls/manifest";

export const modules: HubModule[] = [
  { ...calendar, load: () => import("@reavir/calendar"), background: () => import("@reavir/calendar/background") },
  { ...fgo, load: () => import("@reavir/fgo") },
  { ...pulls, load: () => import("@reavir/pulls") },
];

export function findModule(id: string): HubModule | null {
  return modules.find(module => module.id === id) ?? null;
}
