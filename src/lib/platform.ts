/** True inside the Tauri desktop app, false in a browser or the installed web app. */
export const isTauri = (): boolean =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
