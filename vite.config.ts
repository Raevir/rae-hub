import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Set by the Tauri CLI when the desktop app runs on another device (e.g. a phone) in development.
// @ts-expect-error process is a Node.js global; the web app's types don't include Node's.
const tauriDevHost = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react(), tailwindcss()],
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
