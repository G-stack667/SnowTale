use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconEvent},
    Manager, WebviewWindow,
};

#[cfg(target_os = "windows")]
use window_shadows::set_shadow;

const OVERLAY_LABEL: &str = "snowtale-overlay";

fn overlay_window(app: &tauri::App) -> Option<WebviewWindow> {
    app.get_webview_window(OVERLAY_LABEL)
}

#[cfg(target_os = "windows")]
fn configure_windows_overlay(window: &WebviewWindow) -> tauri::Result<()> {
    use tauri::window::WindowLevel;

    window.set_skip_taskbar(true)?;
    window.set_decorations(false)?;
    window.set_transparent(true)?;
    window.set_always_on_top(true)?;
    window.set_window_level(WindowLevel::AlwaysOnTop)?;

    // The snow layer itself will be click-through; the settings panel is a separate
    // interactive surface rendered inside the webview.
    #[cfg(windows)]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_LAYERED, WS_EX_TRANSPARENT,
        };

        let hwnd = HWND(window.hwnd()?.0 as isize);
        let ex_style = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
        let layered = WS_EX_LAYERED.0 as isize;
        let transparent = WS_EX_TRANSPARENT.0 as isize;
        let new_style = ex_style | layered | transparent;
        unsafe {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style);
        }
    }

    let _ = set_shadow(window, false);
    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn configure_windows_overlay(_window: &WebviewWindow) -> tauri::Result<()> {
    Ok(())
}

#[tauri::command]
fn toggle_pause(app: tauri::AppHandle) -> tauri::Result<bool> {
    let state = app.state::<std::sync::Mutex<bool>>();
    let mut paused = state.lock().map_err(|_| anyhow::anyhow!("pause state lock failed"))?;
    *paused = !*paused;
    Ok(*paused)
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(std::sync::Mutex::new(false))
        .setup(|app| {
            if let Some(window) = overlay_window(app) {
                configure_windows_overlay(&window)?;
            }

            let pause = MenuItem::with_id(app, "pause", "暂停 / 继续", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "退出 SnowTale", true, None::<&str>)?;
            let tray_menu = Menu::with_items(app, &[&pause, &quit])?;

            if let Some(tray) = app.tray_by_id("main") {
                tray.set_menu(Some(tray_menu))?;
            }

            Ok(())
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                if let Some(window) = tray.app_handle().get_webview_window(OVERLAY_LABEL) {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        })
        .on_menu_event(|app, event| match event.id.as_ref() {
            "pause" => {
                if let Some(window) = app.get_webview_window(OVERLAY_LABEL) {
                    let _ = window.emit("toggle-pause", ());
                }
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![toggle_pause, quit_app])
        .run(tauri::generate_context!())
        .expect("error while running SnowTale Windows app");
}
