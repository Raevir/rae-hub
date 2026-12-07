use tauri::Manager;

/// Closing the window hides it; the app keeps running in the tray (Quit is in the tray menu).
/// When Windows starts the app, it starts hidden in the tray.
pub fn setup_window(app: &tauri::App, start_hidden: bool) -> tauri::Result<()> {
    let main_window = app.get_webview_window("main").unwrap();

    if start_hidden {
        main_window.hide()?;
    }

    let window_clone = main_window.clone();
    main_window.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            let _ = window_clone.hide();
        }
    });

    Ok(())
}
