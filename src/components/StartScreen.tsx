import { modules } from "../modules";
import { navigate } from "../router";
import { useHost } from "../host";

/** The hub's start: a card per module. */
export function StartScreen() {
  const { badges } = useHost();

  return (
    <main className="mx-auto max-w-6xl px-4 pb-[calc(var(--safe-bottom)+2rem)] pt-6">
      <h1 className="text-2xl font-bold text-white">Hello</h1>
      <p className="mt-1 text-sm text-gray-400">Everything in one place.</p>

      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map(module => (
          <li key={module.id}>
            <button
              onClick={() => navigate(`/m/${module.id}`)}
              className="relative flex w-full items-center gap-4 rounded-2xl border border-white/10 bg-gray-900/60 p-4 text-left
                transition hover:border-white/25 hover:bg-gray-900"
            >
              <span
                aria-hidden
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl"
                style={{ background: `${module.accent ?? "#64748b"}33`, boxShadow: `inset 0 0 0 1px ${module.accent ?? "#64748b"}66` }}
              >
                {module.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-white">{module.name}</span>
                {module.description && <span className="block truncate text-sm text-gray-400">{module.description}</span>}
              </span>
              {badges[module.id] && (
                <span className="absolute right-3 top-3 rounded-full bg-amber-500 px-2 text-xs font-bold text-black">
                  {badges[module.id]}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
