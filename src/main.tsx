import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { HostProvider } from "./host";
import { AccountGate } from "./account";
import { registerSW } from "virtual:pwa-register";
import { isTauri } from "./lib/platform";
import { navigate } from "./router";
import "./styles.css";

// The service worker (src/sw.ts) makes the hub installable and shows push notifications, for every
// module. The desktop app doesn't need it: it has native notifications.
if (!isTauri()) {
  registerSW({ immediate: true });
  // A notification tapped while the hub is open: go to its address (src/sw.ts, "notificationclick").
  navigator.serviceWorker?.addEventListener("message", event => {
    const data = event.data as { type?: string; path?: unknown } | null;
    if (data?.type === "hub:open" && typeof data.path === "string" && data.path.startsWith("/")) navigate(data.path);
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HostProvider>
      <AccountGate>
        <App />
      </AccountGate>
    </HostProvider>
  </StrictMode>,
);
