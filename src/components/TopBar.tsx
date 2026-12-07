import type { HubModule } from "@reavir/module-contract";
import { modules } from "../modules";
import { navigate } from "../router";
import { useHost } from "../host";

/** The hub's bar: its name (home), and on wider screens a tab per module. */
export function TopBar({ current }: { current: HubModule | null }) {
  const { badges } = useHost();

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#020618]/85 pt-(--safe-top) backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        {current ? (
          <button
            onClick={() => navigate("/")}
            className="-ml-2 flex h-11 items-center gap-2 rounded-lg px-2 text-gray-300 hover:bg-white/5 hover:text-white"
            aria-label="Back to the hub"
          >
            <span aria-hidden>←</span>
            <span className="font-semibold text-white">{current.icon} {current.name}</span>
          </button>
        ) : (
          <button onClick={() => navigate("/")} className="text-lg font-bold tracking-tight text-white">
            Rae Hub
          </button>
        )}

        <nav className="ml-auto hidden gap-1 sm:flex" aria-label="Modules">
          {modules.map(module => (
            <button
              key={module.id}
              onClick={() => navigate(`/m/${module.id}`)}
              aria-current={current?.id === module.id ? "page" : undefined}
              className={`relative flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm
                ${current?.id === module.id ? "bg-white/10 text-white" : "text-gray-400 hover:bg-white/5 hover:text-white"}`}
            >
              <span aria-hidden>{module.icon}</span>
              {module.name}
              {badges[module.id] && (
                <span className="ml-1 rounded-full bg-amber-500 px-1.5 text-xs font-bold text-black">{badges[module.id]}</span>
              )}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
