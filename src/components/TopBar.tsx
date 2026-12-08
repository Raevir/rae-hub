import type { HubModule } from "@reavir/module-contract";
import { modules } from "../modules";
import { navigate } from "../router";
import { useHost } from "../host";
import { ChevronLeft, ModuleIcon } from "./icons";

function Badge({ count }: { count: number }) {
  return (
    <span className="min-w-5 rounded-full bg-amber-400 px-1.5 text-center text-[11px] font-semibold leading-5 text-black tabular-nums">
      {count}
    </span>
  );
}

/**
 * The hub's bar: on the start screen the hub's name; in a module a back button and the module's
 * icon and name. On wider screens, a tab per module.
 */
export function TopBar({ current }: { current: HubModule | null }) {
  const { badges } = useHost();

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#020618]/95 pt-(--safe-top)">
      <div className="mx-auto flex h-(--hub-bar-h) max-w-6xl items-center gap-2 px-3 sm:px-4">
        {current ? (
          <>
            <button
              onClick={() => navigate("/")}
              aria-label="Back to the hub"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-gray-300 transition-colors hover:bg-white/[0.06] hover:text-white active:bg-white/10"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2.5">
              <ModuleIcon module={current} size="sm" />
              <span className="truncate text-[17px] font-semibold tracking-tight text-white">{current.name}</span>
            </div>
          </>
        ) : (
          <button onClick={() => navigate("/")} className="px-1 text-[17px] font-semibold tracking-tight text-white">
            Rae Hub
          </button>
        )}

        <nav className="ml-auto hidden items-center gap-1 sm:flex" aria-label="Modules">
          {modules.map(module => {
            const active = current?.id === module.id;
            return (
              <button
                key={module.id}
                onClick={() => navigate(`/m/${module.id}`)}
                aria-current={active ? "page" : undefined}
                className={`flex h-9 items-center gap-2 rounded-full pl-1.5 pr-3 text-sm transition-colors
                  ${active ? "bg-white/[0.08] text-white" : "text-gray-400 hover:bg-white/[0.05] hover:text-white"}`}
              >
                <ModuleIcon module={module} size="sm" />
                {module.name}
                {!!badges[module.id] && <Badge count={badges[module.id]} />}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
