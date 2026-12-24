// The agreement between the hub and its modules. A module is one of my apps (the calendar, the media
// server's web app, the FGO page) built on the hub's stack (React, Tailwind, TypeScript) and pulled
// into the hub as a package from its own repository. The hub draws it inside its frame and gives
// it services (toasts, navigation, badges) instead of each module bringing its own.
//
// A module package exports two entry points:
//   "<package>/manifest"  the ModuleManifest: small, read when the hub starts (start screen, nav);
//   "<package>"           default export: the module's screen, a component taking ModuleProps;
//                         loaded only when the module is opened;
//   "<package>/background" (optional) default export: a ModuleBackground, work the module does
//                         while the hub runs, whichever screen is open (the calendar's desktop
//                         notifications). Started once after sign-in.
//
// A module's screen is made again each time it's opened: what must happen once, or go on while
// another screen is open, belongs in its background task, not its screen.
//
// Layout: the hub draws its navigation and the module's screen beside it, in the page's flow: below
// 640px a bar at the top, from 640px a rail down the left side. A module's fixed bars (headers,
// progress bars) start at the CSS variable --hub-top (the bar's bottom edge, status bar included;
// 0 with the rail) and --hub-left (the rail's right edge; 0 with the bar), so they don't cover the
// navigation. Its overlays (dialogs, sheets) dim the whole screen, the navigation too, and keep
// their content clear of the status bar. --safe-top and --safe-bottom hold the phone's status bar
// and home indicator. A module that draws a
// bar at the bottom of the screen sets --module-bottom-bar to its height (home indicator not
// included) while it's open, and the hub keeps its toasts above it.
//
// Shipped as TypeScript source: the hub's bundler compiles it. Only types and small functions, so a
// module's repository can depend on it without pulling in the hub.
//
// Sign-in: one for the whole hub. The hub makes the only Supabase client, shows its sign-in screen
// until there is a session, and hands modules the signed-in Account; a module never signs in or out
// on its own or makes a client of its own (two clients in one page would both refresh the session).
import type { ComponentType } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Version of this contract. A module states the version it was made for; the hub refuses one made
 * for a different major version instead of failing in odd ways at runtime.
 */
export const CONTRACT_VERSION = 1;

/** A module's icon: an outline SVG component, sized and coloured by the hub through className. */
export type ModuleIcon = ComponentType<{ className?: string }> | string;

/** What the hub knows about a module before opening it. */
export interface ModuleManifest {
  /** Short, stable, URL-safe: the module's address in the hub is /m/<id>. */
  id: string;
  name: string;
  /** One line for the start screen. */
  description?: string;
  /**
   * The module's icon in the hub's navigation (and on its card, without an `image`): a component drawing an outline SVG in
   * `currentColor` on a 24 x 24 grid (the hub sets its size and colour through `className`).
   * A short text (one or two letters) also works; without either, the hub shows the name's first letter.
   */
  icon?: ModuleIcon;
  /** The address of its picture on the start screen: square, about 150 px or an SVG; the hub rounds its corners. */
  image?: string;
  /** The card's colour, as a CSS colour. */
  accent?: string;
  /** CONTRACT_VERSION the module was built against. */
  contractVersion: number;
}

/** What a module's screen receives. */
export interface ModuleProps {
  host: HostServices;
  /** The part of the address after /m/<id>, e.g. "/task/42"; "/" for the module's start. */
  path: string;
  /** The signed-in account; the hub opens modules only after signing in. */
  account: Account;
}

/** The account signed in to the hub, and its connection to the hub's Supabase project. */
export interface Account {
  user: { id: string; email?: string };
  /** The hub's Supabase client, signed in as `user`: for the module's data, files and live updates. */
  supabase: SupabaseClient;
  /** Signs out of the whole hub (every module), back to the hub's sign-in screen. */
  signOut(): Promise<void>;
  /**
   * Calls `listener` with each request the client sends from now on, until the returned function is
   * called: for a module's "something is loading" indicator.
   */
  watchRequests(listener: (request: Promise<unknown>) => void): () => void;
}

/** What a module's background task receives: the hub's services for it and the signed-in account. */
export interface BackgroundProps {
  host: HostServices;
  account: Account;
}

/**
 * Work a module does while the hub runs, whichever screen is open: started once after sign-in, and
 * stopped (the function it returns) on sign-out. Keep what it loads small: it runs at every start.
 */
export type ModuleBackground = (props: BackgroundProps) => (() => void) | void;

/** A module as the hub lists it: its manifest, how to load its screen, and its background task (if any). */
export interface HubModule extends ModuleManifest {
  load: () => Promise<{ default: ComponentType<ModuleProps> }>;
  background?: () => Promise<{ default: ModuleBackground }>;
}

export type ToastType = "info" | "success" | "warning" | "error";

/** A button in a toast, e.g. Undo. Pressing it also closes the toast. */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  type?: ToastType;
  action?: ToastAction;
  /** Stays until closed, for a message that needs reading (e.g. how to allow notifications). */
  persistent?: boolean;
}

/** What the hub does for modules, so they don't each bring their own frame, toasts or routing. */
export interface HostServices {
  /**
   * A short message in the hub's toasts (at most three; the same message twice shows once). It stays
   * longer for warnings, errors and toasts with an action; `type` alone is the same as `{ type }`.
   */
  toast(message: string, options?: ToastType | ToastOptions): void;
  /**
   * A notification outside the app's window: a native one in the desktop app (shown even when the
   * hub is hidden in the tray); elsewhere, for now, a toast.
   */
  notify(title: string, body?: string): void;
  /** Goes to a path in the hub, e.g. "/" or "/m/calendar/task/42". */
  navigate(path: string): void;
  /** A number on the module's card and navigation entry (e.g. overdue tasks); null hides it. */
  setBadge(count: number | null): void;
  /**
   * Only in the desktop app (src-tauri/), absent elsewhere: runs one of its commands on this PC (they're
   * defined in src-tauri/src, e.g. FGO's `fgo_sync`), with its arguments; what it returns, or its error.
   */
  desktop?: DesktopServices;
}

/** What the desktop app can do on its PC for a module (HostServices.desktop). */
export interface DesktopServices {
  invoke<T = unknown>(command: string, args?: Record<string, unknown>): Promise<T>;
}

/** A module's manifest, checked; for the module's own "<package>/manifest" entry. */
export function defineManifest(manifest: ModuleManifest): ModuleManifest {
  if (!/^[a-z0-9-]+$/.test(manifest.id)) {
    throw new Error(`Module id "${manifest.id}" must use only a-z, 0-9 and "-"`);
  }
  return manifest;
}

/** Whether a module was made for this version of the contract. */
export function isCompatible(module: ModuleManifest): boolean {
  return Math.floor(module.contractVersion) === Math.floor(CONTRACT_VERSION);
}
