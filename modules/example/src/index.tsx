// The module's screen: drawn by the hub inside its frame, below its bar. A module draws only its
// content: no page-wide styles, no header or bottom bar of its own, no listeners on the whole
// document. Everything else comes from the hub through `host`.
import { useState } from "react";
import type { ModuleProps } from "@reavir/module-contract";

export default function ExampleModule({ host, path }: ModuleProps) {
  const [count, setCount] = useState(0);

  const bump = () => {
    const next = count + 1;
    setCount(next);
    host.setBadge(next);
  };

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-bold text-white">Example module</h1>
      <p className="mt-2 text-sm text-gray-400">
        Drawn by the hub. Its address inside the hub: <code className="text-sky-300">{path}</code>
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          onClick={() => host.toast("Hello from the example module", "success")}
          className="h-11 rounded-xl bg-sky-600 px-4 font-semibold text-white hover:bg-sky-500"
        >
          Show a toast
        </button>
        <button
          onClick={() => host.notify("Example module", "A notification from a module")}
          className="h-11 rounded-xl border border-white/15 px-4 text-white hover:bg-white/5"
        >
          Send a notification
        </button>
        <button onClick={bump} className="h-11 rounded-xl border border-white/15 px-4 text-white hover:bg-white/5">
          Badge: {count}
        </button>
        <button
          onClick={() => host.navigate("/m/example/details")}
          className="h-11 rounded-xl border border-white/15 px-4 text-white hover:bg-white/5"
        >
          Go to /details
        </button>
      </div>
    </main>
  );
}
