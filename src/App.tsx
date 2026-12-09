import { findModule } from "./modules";
import { parseModulePath, usePath } from "./router";
import { HubNav } from "./components/HubNav";
import { StartScreen } from "./components/StartScreen";
import { ModuleView } from "./components/ModuleView";

/** The hub: its navigation, then the start screen or the module the address points at. */
export function App() {
  const route = parseModulePath(usePath());
  const module = route ? findModule(route.id) : null;

  return (
    // At least the screen's height, so a module's page can fill what the navigation leaves; from
    // 640px, right of the rail.
    <div className="flex min-h-dvh flex-col pl-(--hub-left)">
      <HubNav current={module} home={!route} />
      {route ? <ModuleView module={module} rest={route.rest} /> : <StartScreen />}
    </div>
  );
}
