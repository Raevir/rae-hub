import { modules } from "../modules";
import { navigate } from "../router";
import { useHost } from "../host";
import { ChevronRight, ModuleIcon } from "./icons";

function greeting(hour: number) {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

/** The hub's start: a greeting, then a card per module. */
export function StartScreen() {
  const { badges } = useHost();
  const now = new Date();

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-[calc(var(--safe-bottom)+2rem)] pt-7 sm:pt-10">
      <p className="text-[13px] font-medium uppercase tracking-wider text-gray-500">
        {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
      </p>
      <h1 className="mt-1 text-[28px] font-semibold tracking-tight text-white">{greeting(now.getHours())}</h1>

      {/* minmax(0, 1fr): a column never grows past the screen for a long description. */}
      <ul className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map(module => (
          <li key={module.id} className="min-w-0">
            <button
              onClick={() => navigate(`/m/${module.id}`)}
              className="group flex h-full w-full items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-3.5 text-left
                transition-colors hover:border-white/[0.14] hover:bg-white/[0.05] active:bg-white/[0.07]"
            >
              <ModuleIcon module={module} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate font-semibold text-white">{module.name}</span>
                  {!!badges[module.id] && (
                    <span className="min-w-5 rounded-full bg-amber-400 px-1.5 text-center text-[11px] font-semibold leading-5 text-black tabular-nums">
                      {badges[module.id]}
                    </span>
                  )}
                </span>
                {module.description && (
                  <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-gray-400">{module.description}</span>
                )}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-gray-600 transition-colors group-hover:text-gray-400" />
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
