import { findModule } from "./modules";
import { parseModulePath, usePath } from "./router";
import { HubNav } from "./components/HubNav";
import { StartScreen } from "./components/StartScreen";
import { ModuleBackgrounds } from "./components/ModuleBackgrounds";
import { ModuleView } from "./components/ModuleView";
import { Pet } from "./pet/Pet";
import { ActivityBar } from "@reavir/ui";

/** The hub: its navigation, then the start screen or the module the address points at. */
export function App() {
  const route = parseModulePath(usePath());
  const module = route ? findModule(route.id) : null;

  return (
    // At least the screen's height, so a module's page can fill what the navigation leaves; from
    // 640px, right of the rail.
    <div className="flex min-h-(--screen-h) flex-col pl-(--hub-left)">
      <ModuleBackgrounds />
      <HubNav current={module} home={!route} />
      {/* While anything loads or saves (every request through the hub's client, so every module's):
          a line along the top, below the hub's bar on phones and right of its rail from 640px. */}
      <ActivityBar className="top-(--hub-top) right-0 left-(--hub-left)" />
      {route ? <ModuleView module={module} rest={route.rest} /> : <StartScreen />}
      <Pet home={!route} />
    </div>
  );
}
