use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconEvent},
    Emitter, Manager, WebviewWindow,
};

const OVERLAY_LABEL: &str = "snowtale-overlay";
const SETTINGS_LABEL: &str = "snowtale-settings";

fn overlay_window(app: &tauri::App) -> Option<WebviewWindow> {
    app.get_webview_window(OVERLAY_LABEL)
}

#[cfg(target_os = "windows")]
fn configure_windows_overlay(window: &WebviewWindow) -> tauri::Result<()> {
    window.set_skip_taskbar(true)?;
    window.set_decorations(false)?;
    window.set_always_on_top(true)?;

    #[cfg(windows)]
    {
        use windows::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_LAYERED, WS_EX_TRANSPARENT,
        };

        let hwnd = window.hwnd()?;
        let ex_style = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
        let layered = WS_EX_LAYERED.0 as isize;
        let transparent = WS_EX_TRANSPARENT.0 as isize;
        // 与原 macOS 的 ignoresMouseEvents=true 对齐：默认整窗穿透；
        // 仅当 Web 层判定命中伙伴/礼物/树/雪球或面板可见时，再通过命令解除穿透。
        let new_style = ex_style | layered | transparent;
        unsafe {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style);
        }
    }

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

#[tauri::command]
fn toggle_settings_window(app: tauri::AppHandle, visible: bool) -> tauri::Result<bool> {
    let Some(window) = app.get_webview_window(SETTINGS_LABEL) else {
        return Ok(false);
    };
    #[cfg(target_os = "windows")]
    {
        use windows::Win32::UI::WindowsAndMessaging::{
            GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_TRANSPARENT,
        };

        let hwnd = window.hwnd()?;
        let transparent = WS_EX_TRANSPARENT.0 as isize;
        let ex_style = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
        let new_style = if visible {
            ex_style & !transparent
        } else {
            ex_style | transparent
        };
        unsafe { SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style) };
    }

    if visible {
        let _ = window.show();
        let _ = window.set_ignore_cursor_events(false);
        let _ = window.set_always_on_top(true);
        let _ = window.set_focus();
    } else {
        let _ = window.set_ignore_cursor_events(true);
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

#[cfg(windows)]
#[tauri::command]
fn set_overlay_hit_test(window: tauri::WebviewWindow, hits: bool) -> tauri::Result<()> {
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_TRANSPARENT,
    };

    let hwnd = window.hwnd()?;
    let transparent = WS_EX_TRANSPARENT.0 as isize;
    let ex_style = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
    let new_style = if hits {
        ex_style & !transparent
    } else {
        ex_style | transparent
    };
    unsafe { SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style) };
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
fn set_overlay_hit_test(_window: tauri::WebviewWindow, _hits: bool) -> tauri::Result<()> {
    Ok(())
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
                let _ = window.set_skip_taskbar(true);
                let _ = window.set_decorations(false);
                let _ = window.set_always_on_top(true);
                #[cfg(target_os = "windows")]
                {
                    use windows::Win32::UI::WindowsAndMessaging::{
                        GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_TRANSPARENT,
                    };

                    if let Ok(hwnd) = window.hwnd() {
                        let transparent = WS_EX_TRANSPARENT.0 as isize;
                        let ex_style = unsafe { GetWindowLongPtrW(hwnd, GWL_EXSTYLE) };
                        unsafe { SetWindowLongPtrW(hwnd, GWL_EXSTYLE, ex_style | transparent) };
                    }
                }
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
        .invoke_handler(tauri::generate_handler![toggle_pause, quit_app, set_overlay_hit_test, toggle_settings_window, settings_window_visible])
        .run(tauri::generate_context!())
        .expect("error while running SnowTale Windows app");
}
