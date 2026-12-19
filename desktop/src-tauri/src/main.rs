// A window around the web app in ../web (copied from the repository root by build.sh); no commands, no plugins.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    #[cfg(target_os = "linux")]
    webkit_nvidia_fixes();
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("error while running White Noise Generator");
}

/// On NVIDIA's own driver WebKitGTK can show a blank window (and on Wayland fail with "Error 71"). Tauri's Linux
/// notes list these variables as the workaround; set them only there, and never over a value the person set.
#[cfg(target_os = "linux")]
fn webkit_nvidia_fixes() {
    if !std::path::Path::new("/proc/driver/nvidia/version").exists() {
        return;
    }
    let wayland = std::env::var_os("WAYLAND_DISPLAY").is_some_and(|v| !v.is_empty())
        || std::env::var("XDG_SESSION_TYPE").as_deref() == Ok("wayland");
    let mut fixes = vec![("WEBKIT_DISABLE_DMABUF_RENDERER", "1")];
    if wayland {
        fixes.push(("__NV_DISABLE_EXPLICIT_SYNC", "1"));
    }
    for (name, value) in fixes {
        if std::env::var_os(name).is_none() {
            // Before any thread starts.
            std::env::set_var(name, value);
        }
    }
}
