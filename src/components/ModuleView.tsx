// A module's page in the hub: the module's own screen, loaded the first time it's opened.
import { ComponentType, lazy, ReactNode, Suspense, useMemo } from "react";
import { CONTRACT_VERSION, HubModule, isCompatible, ModuleProps } from "@reavir/module-contract";
import { useHost } from "../host";
import { useAccount } from "../account";
import { navigate } from "../router";
import { ModuleErrorBoundary } from "./ModuleErrorBoundary";

/** Modules' screens, made once each, so React keeps them between visits. */
const screens = new Map<string, ComponentType<ModuleProps>>();
function screenOf(module: HubModule) {
  if (!screens.has(module.id)) screens.set(module.id, lazy(module.load));
  return screens.get(module.id)!;
}

function Notice({ title, children, back = false }: { title: string; children?: ReactNode; back?: boolean }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-xl font-semibold text-white">{title}</h1>
      {children && <div className="mt-2 text-sm text-gray-400">{children}</div>}
      {back && (
        <button
          onClick={() => navigate("/")}
          className="mt-6 h-11 rounded-full border border-white/[0.12] px-5 text-sm font-medium text-white transition-colors hover:bg-white/[0.06]"
        >
          Back to the hub
        </button>
      )}
    </main>
  );
}

export function ModuleView({ module, rest }: { module: HubModule | null; rest: string }) {
  const { servicesFor } = useHost();
  const account = useAccount();
  const host = useMemo(() => (module ? servicesFor(module.id) : null), [servicesFor, module]);

  if (!module || !host) {
    return <Notice title="No such module" back>Check the address, or go back to the hub.</Notice>;
  }

  if (!isCompatible(module)) {
    return (
      <Notice title={`${module.name} needs an update`} back>
        It was made for version {module.contractVersion} of the module contract; the hub uses version {CONTRACT_VERSION}.
      </Notice>
    );
  }

  const Screen = screenOf(module);
  return (
    // One module failing doesn't take the hub down with it.
    <ModuleErrorBoundary key={module.id} name={module.name}>
      <Suspense fallback={<Notice title={`Opening ${module.name}…`} />}>
        <Screen host={host} path={rest} account={account} />
      </Suspense>
    </ModuleErrorBoundary>
  );
}
