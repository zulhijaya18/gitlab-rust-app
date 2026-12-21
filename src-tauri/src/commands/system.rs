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
