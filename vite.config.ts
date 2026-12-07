import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The calendar's dev server uses 1420; the hub sits next to it, so both can run at once.
    port: 1430,
    strictPort: true,
  },
});
