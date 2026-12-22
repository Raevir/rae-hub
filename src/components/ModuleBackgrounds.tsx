// The modules' background tasks (the contract's ModuleBackground): started once after sign-in,
// whichever screen is open, and stopped on sign-out. The calendar's: the desktop app's
// notifications, the summary at start and the server's reminders. Renders nothing.
import { useEffect, useRef } from "react";
import { isCompatible } from "@reavir/module-contract";
import { useAccount } from "../account";
import { useHost } from "../host";
import { modules } from "../modules";

export function ModuleBackgrounds() {
  const account = useAccount();
  // The services as they are now, without starting the tasks again when they change: only a new
  // sign-in does (a task started again would send its start-up work again).
  const { servicesFor } = useHost();
  const services = useRef(servicesFor);
  services.current = servicesFor;

  useEffect(() => {
    let stopped = false;
    const stops: (() => void)[] = [];
    for (const module of modules) {
      if (!module.background || !isCompatible(module)) continue;
      module.background()
        .then(({ default: start }) => {
          if (stopped) return;
          const stop = start({ host: services.current(module.id), account });
          if (stop) stops.push(stop);
        })
        .catch(error => console.error(`${module.name}'s background task failed`, error));
    }
    return () => {
      stopped = true;
      for (const stop of stops) stop();
    };
  }, [account]);

  return null;
}
