import { findModule } from "./modules";
import { parseModulePath, usePath } from "./router";
import { TopBar } from "./components/TopBar";
import { StartScreen } from "./components/StartScreen";
import { ModuleView } from "./components/ModuleView";

/** The hub: its bar, then the start screen or the module the address points at. */
export function App() {
  const route = parseModulePath(usePath());
  const module = route ? findModule(route.id) : null;

  return (
    // At least the screen's height, so a module's page can fill what the bar leaves.
    <div className="flex min-h-dvh flex-col">
      <TopBar current={module} />
      {route ? <ModuleView module={module} rest={route.rest} /> : <StartScreen />}
    </div>
  );
}
