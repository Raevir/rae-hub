// The hub's navigation, in one of two shapes (the same width the calendar switches layouts at):
// - below 640px: a slim bar at the top with a menu button, opening a drawer of modules;
// - 640px and wider: a rail of module icons down the left side, the app's icon at its top.
// Their size is in styles.css (--hub-top, --hub-left), so modules' fixed layers keep clear of them.
import { useEffect, useState } from "react";
import type { HubModule } from "@reavir/module-contract";
import { modules } from "../modules";
import { navigate } from "../router";
import { useHost } from "../host";
import { useAccount } from "../account";
import { HomeIcon, ModuleGlyph, SettingsIcon, SignOutIcon } from "./icons";
import { HubSettings } from "./Settings";

/** The full-bleed, largest copy of the app icon (pwa-192.png has rounded corners drawn in). */
const APP_ICON = "/pwa-512.png";

function Badge({ count, className = "" }: { count: number; className?: string }) {
  return (
    <span className={`min-w-5 rounded-full bg-amber-400 px-1.5 text-center text-[11px] font-semibold leading-5 text-black tabular-nums ${className}`}>
      {count}
    </span>
  );
}

/** The app's icon as on a phone's home screen: the square picture cropped to rounded corners. */
function AppIcon({ className }: { className: string }) {
  return (
    <img
      src={APP_ICON}
      alt=""
      draggable={false}
      // About iOS's corner radius (22.5% of the side), at any size.
      className={`${className} rounded-[22.5%] object-cover shadow-md shadow-black/40 select-none`}
    />
  );
}

export function HubNav({ current, home }: { current: HubModule | null; home: boolean }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const openSettings = () => setSettingsOpen(true);
  return (
    <>
      <Rail current={current} home={home} onSettings={openSettings} />
      <PhoneBar current={current} onSettings={openSettings} />
      {settingsOpen && <HubSettings onClose={() => setSettingsOpen(false)} />}
    </>
  );
}

// ---- 640px and wider: the rail; 1024px and wider: the sidebar ------------------------------------
// One component: the rail shows icons only (names as hover labels); the sidebar, with room to
// spare, shows each module's name beside its icon. Icons are plain, in the text colour.

function Rail({ current, home, onSettings }: { current: HubModule | null; home: boolean; onSettings: () => void }) {
  const { badges } = useHost();
  const { user, signOut } = useAccount();

  return (
    <nav
      aria-label="Modules"
      className="max-sm:hidden fixed inset-y-0 left-0 z-40 flex w-(--hub-rail-w) flex-col items-center gap-2
        border-r border-white/[0.06] bg-[#020618] lg:items-stretch lg:gap-1 lg:px-3"
    >
      <RailItem label="Rae Hub" active={home} onClick={() => navigate("/")} className="mt-3 mb-2 lg:mb-4" brand>
        <AppIcon className="h-11 w-11" />
      </RailItem>

      <p className="max-lg:hidden px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-gray-500">Modules</p>

      {modules.map(module => (
        <RailItem
          key={module.id}
          label={module.name}
          active={current?.id === module.id}
          badge={badges[module.id]}
          onClick={() => navigate(`/m/${module.id}`)}
        >
          <ModuleGlyph module={module} className="h-[22px] w-[22px]" />
        </RailItem>
      ))}

      {/* The account, for the whole hub: at the bottom, out of the way. */}
      <div className="mt-auto mb-3 flex w-full flex-col items-center lg:items-stretch">
        <RailItem label="Settings" active={false} onClick={onSettings}>
          <SettingsIcon className="h-[22px] w-[22px]" />
        </RailItem>
        <p className="max-lg:hidden truncate px-3 pt-2 pb-1 text-xs text-gray-500" title={user.email}>{user.email}</p>
        <RailItem label="Sign out" active={false} onClick={signOut}>
          <SignOutIcon className="h-[22px] w-[22px]" />
        </RailItem>
      </div>
    </nav>
  );
}

function RailItem({ label, active, badge, onClick, className = "", brand = false, children }: {
  label: string;
  active: boolean;
  badge?: number;
  onClick: () => void;
  className?: string;
  /** The app's own entry at the top: its icon as is, its name larger, no highlight. */
  brand?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`group relative flex w-full justify-center lg:justify-stretch ${className}`}>
      {/* Where you are: a pill on the rail's edge, a short dot on hover. */}
      <span
        aria-hidden
        className={`absolute left-0 top-1/2 w-1 -translate-y-1/2 rounded-r-full bg-white transition-all duration-200 lg:-left-3
          ${active ? "h-6 opacity-100" : "h-2 opacity-0 group-hover:opacity-60"}`}
      />
      <button
        onClick={onClick}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className={`relative flex items-center gap-2 rounded-[12px] text-left transition-colors duration-150 lg:w-full lg:rounded-xl
          ${brand ? "gap-3 lg:px-1" : `lg:pr-3 ${active ? "bg-white/[0.08] text-white" : "text-gray-400 hover:bg-white/[0.05] hover:text-white"}`}`}
      >
        <span className={`relative flex shrink-0 items-center justify-center ${brand ? "" : "h-11 w-11"}`}>
          {children}
          {!!badge && <Badge count={badge} className="lg:hidden absolute -right-1.5 -top-1.5 ring-2 ring-[#020618]" />}
        </span>
        {/* The sidebar's name. */}
        <span className={`max-lg:hidden min-w-0 flex-1 truncate ${brand ? "text-lg font-semibold tracking-tight text-white" : "text-sm font-medium"}`}>
          {label}
        </span>
        {!!badge && <Badge count={badge} className="max-lg:hidden" />}
      </button>
      {/* The rail's name, beside it on hover or keyboard focus; the sidebar shows it already. */}
      <span
        role="tooltip"
        className="lg:hidden pointer-events-none absolute left-full top-1/2 z-50 ml-1 -translate-y-1/2 -translate-x-1 whitespace-nowrap rounded-lg
          border border-white/[0.08] bg-gray-900 px-2.5 py-1 text-sm text-white opacity-0 shadow-xl transition-all duration-150
          group-hover:translate-x-0 group-hover:opacity-100 group-has-focus-visible:translate-x-0 group-has-focus-visible:opacity-100"
      >
        {label}
      </span>
    </div>
  );
}

// ---- Below 640px: the bar and its drawer ---------------------------------------------------------

function PhoneBar({ current, onSettings }: { current: HubModule | null; onSettings: () => void }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="sm:hidden sticky top-0 z-40 border-b border-white/[0.06] bg-[#020618]/95 pt-(--safe-top)">
        <div className="flex h-(--hub-bar-h) items-center gap-1 px-1.5">
          <MenuButton open={open} onClick={() => setOpen(!open)} />
          <div className="flex min-w-0 items-center gap-2.5">
            {current ? <ModuleGlyph module={current} className="h-5 w-5 text-gray-300" /> : <AppIcon className="h-7 w-7" />}
            <span className="truncate text-[17px] font-semibold tracking-tight text-white">{current?.name ?? "Rae Hub"}</span>
          </div>
        </div>
      </header>

      <Drawer open={open} current={current} onClose={() => setOpen(false)} onSettings={onSettings} />
    </>
  );
}

/** Two lines of different length, turning into a cross when the drawer is open. */
function MenuButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={open ? "Close menu" : "Open menu"}
      aria-expanded={open}
      className="group relative z-[180] flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10"
    >
      <span className="relative block h-3 w-5">
        <span
          className={`absolute left-0 top-0 h-0.5 w-5 rounded-full bg-gray-200 transition-all duration-300 ease-out
            ${open ? "top-[5px] rotate-45" : ""}`}
        />
        <span
          className={`absolute left-0 bottom-0 h-0.5 rounded-full bg-gray-200 transition-all duration-300 ease-out
            ${open ? "bottom-[5px] w-5 -rotate-45" : "w-3 group-hover:w-5"}`}
        />
      </span>
    </button>
  );
}

function Drawer({ open, current, onClose, onSettings }: { open: boolean; current: HubModule | null; onClose: () => void; onSettings: () => void }) {
  const { badges } = useHost();
  const { user, signOut } = useAccount();

  // While open: the page behind doesn't scroll, and Escape closes it.
  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      html.style.overflow = previous;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const go = (path: string) => { onClose(); navigate(path); };

  return (
    // Over everything a module draws (the calendar's bottom bar is z-100), under the menu button.
    <div className={`sm:hidden fixed inset-0 z-[170] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 touch-none bg-black/60 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <nav
        aria-label="Modules"
        className={`absolute inset-y-0 left-0 flex w-[min(80vw,18rem)] flex-col border-r border-white/[0.08] bg-[#060b1f]
          pt-[calc(var(--safe-top)+var(--hub-bar-h)+0.5rem)] pb-(--safe-bottom) shadow-2xl transition-transform duration-300 ease-out
          ${open ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center gap-3 px-4 pb-4">
          <AppIcon className="h-11 w-11" />
          <span className="text-lg font-semibold tracking-tight text-white">Rae Hub</span>
        </div>

        <div className="flex flex-col gap-0.5 px-2">
          <DrawerItem active={!current} onClick={() => go("/")} label="Home">
            <HomeIcon className="h-5 w-5" />
          </DrawerItem>

          <p className="px-3 pt-4 pb-1 text-[11px] font-medium uppercase tracking-wider text-gray-500">Modules</p>

          {modules.map(module => (
            <DrawerItem
              key={module.id}
              active={current?.id === module.id}
              onClick={() => go(`/m/${module.id}`)}
              label={module.name}
              badge={badges[module.id]}
            >
              <ModuleGlyph module={module} className="h-5 w-5" />
            </DrawerItem>
          ))}
        </div>

        <div className="mt-auto flex flex-col gap-0.5 border-t border-white/[0.06] px-2 pt-2 pb-2">
          <DrawerItem active={false} onClick={() => { onClose(); onSettings(); }} label="Settings">
            <SettingsIcon className="h-5 w-5" />
          </DrawerItem>
          <p className="truncate px-3 pt-2 pb-1 text-xs text-gray-500">Signed in as {user.email}</p>
          <DrawerItem active={false} onClick={signOut} label="Sign out">
            <SignOutIcon className="h-5 w-5" />
          </DrawerItem>
        </div>
      </nav>
    </div>
  );
}

function DrawerItem({ active, onClick, label, badge, children }: {
  active: boolean;
  onClick: () => void;
  label: string;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex h-12 items-center gap-3 rounded-xl px-3 text-left text-[15px] transition-colors
        ${active ? "bg-white/[0.08] font-medium text-white" : "text-gray-300 active:bg-white/[0.06]"}`}
    >
      {children}
      <span className="flex-1 truncate">{label}</span>
      {!!badge && <Badge count={badge} />}
    </button>
  );
}
