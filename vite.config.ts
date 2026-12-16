/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { execSync } from "node:child_process";
import { version } from "./package.json";

// Set by the Tauri CLI when the desktop app runs on another device (e.g. a phone) in development.
// (`process` is typed through vitest/config above, which brings Node's types.)
const tauriDevHost = process.env.TAURI_DEV_HOST;

/** The commit it's built from, for the start screen; "" where Git can't tell. */
function commit() {
  try { return execSync("git rev-parse --short=7 HEAD", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return ""; }
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commit()),
    __APP_BUILT__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    tailwindcss(),
    // Installable web app (the Home Screen app on phones): manifest, plus the service worker in
    // src/sw.ts (offline app shell, images, push notifications) for the hub and every module. The
    // hub registers it itself (src/main.tsx), outside the Tauri desktop app.
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectRegister: false,
      manifest: {
        id: "/",
        name: "Rae Hub",
        short_name: "Rae Hub",
        start_url: "/",
        scope: "/",
        display: "standalone",
        theme_color: "#020618",
        background_color: "#020618",
        icons: [
          { src: "pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png" },
          { src: "pwa-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      injectManifest: {
        // The hub's files and every module's, so the whole app opens offline.
        globPatterns: ["**/*.{js,css,html,svg,png,webp,ico}"],
      },
      // Service worker in `npm run dev` too, so notifications can be tried locally.
      devOptions: { enabled: true, type: "module" },
    }),
  ],
  resolve: {
    // One React for the hub and every module (each module also lists it, for running on its own).
    dedupe: ["react", "react-dom"],
  },
  test: {
    // The hub's own tests, its server functions' included; each module runs its tests in its own
    // repository.
    include: ["src/**/*.test.{ts,tsx}", "packages/**/*.test.{ts,tsx}", "supabase/**/*.test.ts"],
  },
  // Keep Rust's errors visible in the terminal during `npm run tauri dev`.
  clearScreen: false,
  server: {
    // The calendar's dev server uses 1420; the hub sits next to it, so both can run at once. The
    // desktop app (src-tauri/tauri.conf.json, devUrl) expects this exact port.
    port: 1430,
    strictPort: true,
    host: tauriDevHost || false,
    hmr: tauriDevHost ? { protocol: "ws", host: tauriDevHost, port: 1431 } : undefined,
    watch: {
      // The desktop app's Rust code and build folder: not part of the web app.
      ignored: ["**/src-tauri/**"],
    },
  },
});
