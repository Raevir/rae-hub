import { modules } from "../modules";
import { navigate } from "../router";
import { useHost } from "../host";
import { ChevronRight, ModuleIcon } from "./icons";

/** The hub's start: a card per module, and at the bottom which version this is. */
export function StartScreen() {
  const { badges } = useHost();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-5 pb-[calc(var(--safe-bottom)+1.25rem)] sm:pt-10">
      <h1 className="sr-only">Rae Hub</h1>

      {/* minmax(0, 1fr): a column never grows past the screen for a long description. */}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
        {modules.map(module => (
          <li key={module.id} className="min-w-0">
            <button
              onClick={() => navigate(`/m/${module.id}`)}
              className="group flex h-full w-full items-center gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4 text-left
                transition-colors hover:border-white/[0.14] hover:bg-white/[0.05] active:bg-white/[0.07]"
            >
              <ModuleIcon module={module} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-lg font-semibold text-white">{module.name}</span>
                  {!!badges[module.id] && (
                    <span className="min-w-5 rounded-full bg-amber-400 px-1.5 text-center text-[11px] font-semibold leading-5 text-black tabular-nums">
                      {badges[module.id]}
                    </span>
                  )}
                </span>
                {module.description && (
                  <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-gray-400 sm:text-base">{module.description}</span>
                )}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-gray-600 transition-colors group-hover:text-gray-400" />
            </button>
          </li>
        ))}
      </ul>

      <p className="mt-auto flex flex-wrap justify-center gap-x-3 pt-8 text-xs text-gray-500 tabular-nums sm:text-sm">
        <span>Version {__APP_VERSION__}{__APP_COMMIT__ && ` (${__APP_COMMIT__})`}</span>
        <span>Built <time dateTime={__APP_BUILT__}>{new Date(__APP_BUILT__).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" })}</time></span>
      </p>
    </main>
  );
}
