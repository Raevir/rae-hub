//! The desktop app: a window around the hub (and so around every module in it), plus what only a
//! desktop app can do, for the whole hub:
//! - start with Windows (autostart plugin; started hidden, in the tray);
//! - keep running in the tray when the window is closed;
//! - show native notifications (the hub and its modules send them through the notification
//!   plugin, see `notify` in src/host.tsx);
//! - write daily log files (logging.rs);
//! - run FGO's sync on this PC, from its Updates page (fgo.rs).
//!
//! The same as the calendar's desktop app (calendar-app/src-tauri), for the hub instead of the
//! calendar alone.

mod fgo;
mod logging;
mod tray;
mod window;

/// Passed by the autostart plugin when Windows starts the app.
const AUTOSTART_ARG: &str = "--autostart";

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![AUTOSTART_ARG]),
        ))
        .plugin(tauri_plugin_notification::init())
        .manage(fgo::SyncState::default())
        .invoke_handler(tauri::generate_handler![fgo::fgo_sync, fgo::fgo_unpushed, fgo::fgo_push])
        .setup(|app| {
            use tauri::Manager;

            let log_guard = logging::init(app.handle()).expect("Failed to initialize logging");
            app.manage(log_guard);

            let started_with_windows = std::env::args().any(|arg| arg == AUTOSTART_ARG);
            tracing::info!(started_with_windows, "Rae Hub starting");
            window::setup_window(app, started_with_windows)?;
            tray::create_tray(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
