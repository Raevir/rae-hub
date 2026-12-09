import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { HostProvider } from "./host";
import { AccountGate } from "./account";
import { registerSW } from "virtual:pwa-register";
import { isTauri } from "./lib/platform";
import "./styles.css";

// The service worker (src/sw.ts) makes the hub installable and shows push notifications, for every
// module. The desktop app doesn't need it: it has native notifications.
if (!isTauri()) registerSW({ immediate: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HostProvider>
      <AccountGate>
        <App />
      </AccountGate>
    </HostProvider>
  </StrictMode>,
);
