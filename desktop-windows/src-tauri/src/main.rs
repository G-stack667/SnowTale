// Prevent additional backtrace noise on Windows release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    snowtale_windows_lib::run()
}
