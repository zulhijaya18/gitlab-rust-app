use serde::Serialize;
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryUsage {
    /// RAM proses Rust ini saja, dalam byte.
    /// Proses webview (WebKit/WebContent) tidak ikut dihitung.
    pub rss_bytes: u64,
}

#[tauri::command]
pub fn memory_usage() -> MemoryUsage {
    let pid = Pid::from_u32(std::process::id());
    let mut system = System::new();
    system.refresh_processes_specifics(
        ProcessesToUpdate::Some(&[pid]),
        true,
        ProcessRefreshKind::nothing().with_memory(),
    );
    let rss_bytes = system.process(pid).map(|p| p.memory()).unwrap_or(0);
    MemoryUsage { rss_bytes }
}

/// Dari mini window: buka jendela utama dan minta React pindah ke `route`
/// (JSON yang sama dengan tipe `Route` di src/app/routes.tsx).
#[tauri::command]
pub fn open_in_main(app: tauri::AppHandle, route: Option<serde_json::Value>) {
    use tauri::Emitter;
    crate::tray::show_main(&app);
    if let Some(route) = route {
        let _ = app.emit_to(crate::tray::MAIN, "external-navigate", route);
    }
}

#[tauri::command]
pub fn quit_app(app: tauri::AppHandle) {
    app.exit(0);
}
