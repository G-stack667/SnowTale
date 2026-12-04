use std::fs;
use std::io::{self, ErrorKind};
use std::path::PathBuf;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconEvent},
    Emitter, Manager, WebviewWindow,
};

#[cfg(target_os = "windows")]
use windows::Win32::Foundation::HWND;
#[cfg(target_os = "windows")]
use windows::Win32::UI::WindowsAndMessaging::{
    GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_LAYERED, WS_EX_TRANSPARENT,
};

const OVERLAY_LABEL: &str = "snowtale-overlay";
const SETTINGS_LABEL: &str = "snowtale-settings";
const SCREENSAVER_LABEL: &str = "snowtale-screensaver";

fn overlay_window(app: &tauri::App) -> Option<WebviewWindow> {
    app.get_webview_window(OVERLAY_LABEL)
}

#[cfg(target_os = "windows")]
fn apply_transparent(hwnd: HWND, transparent: bool) -> tauri::Result<()> {
    let ex_style = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
    let layered = WS_EX_LAYERED.0 as isize;
    let transparent_style = WS_EX_TRANSPARENT.0 as isize;
    let mut new_style = if transparent {
        ex_style | layered | transparent_style
    } else {
        (ex_style | layered) & !transparent_style
    };
    if !transparent {
        new_style &= !WS_EX_LAYERED.0 as isize;
    }
    unsafe { SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style) };
    Ok(())
}

#[cfg(target_os = "windows")]
fn configure_windows_overlay(window: &WebviewWindow) -> tauri::Result<()> {
    window.set_skip_taskbar(true)?;
    window.set_decorations(false)?;
    window.set_always_on_top(true)?;
    apply_transparent(window.hwnd()?, true)?;
    Ok(())
}

#[cfg(target_os = "windows")]
fn configure_windows_settings(window: &WebviewWindow) -> tauri::Result<()> {
    window.set_skip_taskbar(true)?;
    window.set_decorations(false)?;
    window.set_always_on_top(true)?;
    window.set_ignore_cursor_events(true)?;
    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn configure_windows_overlay(_window: &WebviewWindow) -> tauri::Result<()> {
    Ok(())
}

#[cfg(not(target_os = "windows"))]
fn configure_windows_settings(_window: &WebviewWindow) -> tauri::Result<()> {
    Ok(())
}

#[cfg(target_os = "windows")]
fn settings_rect(window: &WebviewWindow) -> tauri::Result<(f64, f64, f64, f64)> {
    let size = window.outer_size()?.to_logical::<f64>(window.scale_factor()?);
    let pos = window.outer_position()?.to_logical::<f64>(window.scale_factor()?);
    Ok((pos.x, pos.y, size.width, size.height))
}

#[tauri::command]
fn toggle_pause(app: tauri::AppHandle) -> Result<bool, String> {
    let state = app.state::<std::sync::Mutex<bool>>();
    let mut paused = state.lock().map_err(|_| "pause state lock failed".to_string())?;
    *paused = !*paused;
    let result = *paused;
    if let Some(window) = app.get_webview_window(OVERLAY_LABEL) {
        let _ = window.emit("toggle-pause", ());
    }
    Ok(result)
}

#[tauri::command]
fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}

#[tauri::command]
fn pause_state(app: tauri::AppHandle) -> Result<bool, String> {
    let state = app.state::<std::sync::Mutex<bool>>();
    let paused = state.lock().map_err(|_| "pause state lock failed".to_string())?;
    Ok(*paused)
}

#[tauri::command]
fn toggle_settings_window(app: tauri::AppHandle, visible: bool) -> tauri::Result<bool> {
    let Some(window) = app.get_webview_window(SETTINGS_LABEL) else {
        return Ok(false);
    };
    if visible {
        #[cfg(target_os = "windows")]
        apply_transparent(window.hwnd()?, false)?;
        let _ = window.set_ignore_cursor_events(false);
        let _ = window.show();
        let _ = window.set_always_on_top(true);
        let _ = window.set_focus();
    } else {
        let _ = window.set_ignore_cursor_events(true);
        #[cfg(target_os = "windows")]
        apply_transparent(window.hwnd()?, true)?;
        let _ = window.hide();
        let _ = window.emit("settings-window-closed", ());
    }
    Ok(visible)
}

#[tauri::command]
fn settings_window_visible(app: tauri::AppHandle) -> tauri::Result<bool> {
    let Some(window) = app.get_webview_window(SETTINGS_LABEL) else {
        return Ok(false);
    };
    Ok(window.is_visible().unwrap_or(false))
}

#[tauri::command]
fn settings_window_rect(app: tauri::AppHandle) -> tauri::Result<Option<(f64, f64, f64, f64)>> {
    let Some(window) = app.get_webview_window(SETTINGS_LABEL) else {
        return Ok(None);
    };
    if !window.is_visible().unwrap_or(false) {
        return Ok(None);
    }
    #[cfg(target_os = "windows")]
    return settings_rect(&window).map(Some);
    #[cfg(not(target_os = "windows"))]
    Ok(None)
}

#[cfg(windows)]
#[tauri::command]
fn set_overlay_hit_test(window: tauri::WebviewWindow, hits: bool) -> tauri::Result<()> {
    apply_transparent(window.hwnd()?, !hits)
}

#[cfg(not(windows))]
#[tauri::command]
fn set_overlay_hit_test(_window: tauri::WebviewWindow, _hits: bool) -> tauri::Result<()> {
    Ok(())
}

#[cfg(windows)]
fn startup_shortcut_path() -> io::Result<PathBuf> {
    let Some(home) = std::env::var_os("USERPROFILE") else {
        return Err(io::Error::new(ErrorKind::InvalidInput, "USERPROFILE unavailable"));
    };
    let dir = PathBuf::from(home)
        .join("AppData")
        .join("Roaming")
        .join("Microsoft")
        .join("Windows")
        .join("Start Menu")
        .join("Programs")
        .join("Startup");
    fs::create_dir_all(&dir)?;
    Ok(dir.join("SnowTale.lnk"))
}

#[cfg(windows)]
#[tauri::command]
fn login_enabled() -> tauri::Result<bool> {
    Ok(startup_shortcut_path().map_err(tauri::Error::Io)?.exists())
}

#[cfg(not(windows))]
#[tauri::command]
fn login_enabled() -> tauri::Result<bool> {
    Ok(false)
}

#[tauri::command]
fn start_screensaver(app: tauri::AppHandle) -> tauri::Result<bool> {
    let Some(window) = app.get_webview_window(SCREENSAVER_LABEL) else {
        return Ok(false);
    };
    let _ = window.show();
    let _ = window.set_always_on_top(true);
    Ok(true)
}

#[tauri::command]
fn close_screensaver(app: tauri::AppHandle) -> tauri::Result<()> {
    if let Some(window) = app.get_webview_window(SCREENSAVER_LABEL) {
        let _ = window.hide();
    }
    Ok(())
}

#[cfg(windows)]
#[tauri::command]
fn set_login(_app: tauri::AppHandle, on: bool) -> tauri::Result<bool> {
    let shortcut = startup_shortcut_path().map_err(tauri::Error::Io)?;
    if on {
        let exe = std::env::current_exe().map_err(tauri::Error::Io)?;
        let script = format!(
            "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('{}'); $s.TargetPath='{}'; $s.WorkingDirectory='{}'; $s.Save()",
            shortcut.display(),
            exe.display(),
            exe.parent().map(|p| p.display().to_string()).unwrap_or_default()
        );
        let shell = std::process::Command::new("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", &script])
            .status()
            .map_err(tauri::Error::Io)?;
        if !shell.success() {
            return Err(tauri::Error::Io(io::Error::new(
                ErrorKind::Other,
                "startup shortcut creation failed",
            )));
        }
    } else if shortcut.exists() {
        fs::remove_file(&shortcut).map_err(tauri::Error::Io)?;
    }
    Ok(shortcut.exists())
}

#[cfg(not(windows))]
#[tauri::command]
fn set_login(_app: tauri::AppHandle, _on: bool) -> tauri::Result<bool> {
    Ok(false)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(std::sync::Mutex::new(false))
        .setup(|app| {
            if let Some(window) = overlay_window(app) {
                configure_windows_overlay(&window)?;
                if let Some(monitor) = window.current_monitor()? {
                    let size = monitor.size();
                    let _ = window.set_size(tauri::PhysicalSize::new(size.width, size.height));
                    let _ = window.set_position(tauri::PhysicalPosition::new(0, 0));
                }
            }
            if let Some(window) = app.get_webview_window(SETTINGS_LABEL) {
                configure_windows_settings(&window)?;
                let _ = window.hide();
            }
            if let Some(window) = app.get_webview_window(SCREENSAVER_LABEL) {
                let _ = window.hide();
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
        .invoke_handler(tauri::generate_handler![toggle_pause, pause_state, quit_app, set_overlay_hit_test, toggle_settings_window, settings_window_visible, settings_window_rect, login_enabled, set_login, start_screensaver, close_screensaver])
        .run(tauri::generate_context!())
        .expect("error while running SnowTale Windows app");
}
