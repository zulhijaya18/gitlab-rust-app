//! Icon menu bar (tray) dan mini window di bawahnya.
//!
//! - Klik kiri icon: buka/tutup mini window "tray" tepat di bawah icon.
//! - Klik kanan icon: menu Open glab-rust / Quit.
//! - Menutup jendela utama hanya menyembunyikannya; app tetap hidup di
//!   menu bar dan icon Dock hilang (macOS) sampai jendela dibuka lagi.

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, Rect, Runtime, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, WindowEvent,
};

use std::sync::Mutex;
use std::time::{Duration, Instant};

pub const MAIN: &str = "main";
pub const TRAY: &str = "tray";

const TRAY_WIDTH: f64 = 360.0;
const TRAY_HEIGHT: f64 = 520.0;

/// Blur yang datang sesaat setelah tampil diabaikan: di macOS app baru aktif
/// setelah window muncul, dan event `Focused(false)` bisa datang lebih dulu.
const IGNORE_BLUR_AFTER_SHOW: Duration = Duration::from_millis(500);
/// Klik icon untuk menutup: mouse-down sudah menyembunyikan lewat blur, jadi
/// mouse-up yang datang sesaat sesudahnya tidak boleh membukanya lagi.
const CLICK_AFTER_BLUR: Duration = Duration::from_millis(300);

static SHOWN_AT: Mutex<Option<Instant>> = Mutex::new(None);
static HIDDEN_AT: Mutex<Option<Instant>> = Mutex::new(None);

fn within(slot: &Mutex<Option<Instant>>, limit: Duration) -> bool {
    slot.lock()
        .ok()
        .and_then(|at| *at)
        .is_some_and(|at| at.elapsed() < limit)
}

fn mark(slot: &Mutex<Option<Instant>>) {
    if let Ok(mut at) = slot.lock() {
        *at = Some(Instant::now());
    }
}

/// Pasang icon menu bar. Dipanggil sekali dari `setup`.
pub fn init<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open glab-rust", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit glab-rust", true, Some("CmdOrCtrl+Q"))?;
    let menu = Menu::with_items(app, &[&open, &quit])?;

    let builder = TrayIconBuilder::with_id("glab-rust")
        .tooltip("glab-rust")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_main(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                position,
                rect,
                ..
            } = event
            {
                toggle_popover(tray.app_handle(), position, rect);
            }
        });
    let builder = with_icon(app, builder)?;
    builder.build(app)?;
    Ok(())
}

/// macOS: icon template hitam-putih yang diwarnai ulang oleh sistem sesuai
/// menu bar terang/gelap. Sumber: icons/tray/tray-template.svg. Render ulang:
///   rsvg-convert -w 44 -h 44 icons/tray/tray-template.svg -o icons/tray/tray-template@2x.png
/// OS lain: icon aplikasi berwarna, karena icon hitam tidak terlihat di taskbar gelap.
fn with_icon<R: Runtime>(
    app: &AppHandle<R>,
    builder: TrayIconBuilder<R>,
) -> tauri::Result<TrayIconBuilder<R>> {
    #[cfg(target_os = "macos")]
    {
        let _ = app;
        let icon = tauri::image::Image::from_bytes(include_bytes!("../icons/tray/tray-template@2x.png"))?;
        Ok(builder.icon_templated(icon))
    }
    #[cfg(not(target_os = "macos"))]
    {
        Ok(match app.default_window_icon() {
            Some(icon) => builder.icon(icon.clone()),
            None => builder,
        })
    }
}

/// Tampilkan jendela utama dan kembalikan icon Dock.
pub fn show_main<R: Runtime>(app: &AppHandle<R>) {
    #[cfg(target_os = "macos")]
    let _ = app.set_activation_policy(tauri::ActivationPolicy::Regular);
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    hide_popover(app);
}

/// Sembunyikan jendela utama (bukan keluar) dan icon Dock.
pub fn hide_main<R: Runtime>(window: &tauri::Window<R>) {
    let _ = window.hide();
    #[cfg(target_os = "macos")]
    let _ = window.app_handle().set_activation_policy(tauri::ActivationPolicy::Accessory);
}

fn hide_popover<R: Runtime>(app: &AppHandle<R>) {
    if let Some(popover) = app.get_webview_window(TRAY) {
        let _ = popover.hide();
    }
}

fn toggle_popover<R: Runtime>(app: &AppHandle<R>, cursor: PhysicalPosition<f64>, icon: Rect) {
    let popover = match app.get_webview_window(TRAY) {
        Some(window) => window,
        None => match create_popover(app) {
            Ok(window) => window,
            Err(err) => {
                eprintln!("gagal membuat mini window: {err}");
                return;
            }
        },
    };

    if popover.is_visible().unwrap_or(false) {
        let _ = popover.hide();
        return;
    }
    if within(&HIDDEN_AT, CLICK_AFTER_BLUR) {
        return;
    }
    position_below(&popover, cursor, icon);
    mark(&SHOWN_AT);
    // Aktifkan app dulu; tanpa ini window bisa muncul di belakang atau tidak fokus.
    #[cfg(target_os = "macos")]
    let _ = app.show();
    let _ = popover.show();
    let _ = popover.set_focus();
    // Minta UI memuat ulang data setiap kali dibuka.
    let _ = popover.emit("tray-opened", ());
}

/// Mini window dibuat saat pertama dibutuhkan, supaya RAM tidak terpakai
/// kalau icon menu bar tidak pernah diklik.
fn create_popover<R: Runtime>(app: &AppHandle<R>) -> tauri::Result<WebviewWindow<R>> {
    let window = WebviewWindowBuilder::new(app, TRAY, WebviewUrl::App("index.html".into()))
        .title("glab-rust")
        .inner_size(TRAY_WIDTH, TRAY_HEIGHT)
        .resizable(false)
        .decorations(false)
        .always_on_top(true)
        .skip_taskbar(true)
        .visible(false)
        // React membaca ini di main.tsx untuk merender tampilan mini window.
        .initialization_script("window.__GLAB_VIEW__ = 'tray';")
        .build()?;

    // Tutup otomatis saat klik di luar mini window.
    let handle = window.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::Focused(false) = event {
            if within(&SHOWN_AT, IGNORE_BLUR_AFTER_SHOW) {
                return;
            }
            mark(&HIDDEN_AT);
            let _ = handle.hide();
        }
    });
    Ok(window)
}

/// Letakkan mini window di tengah bawah icon menu bar.
///
/// `rect` dari event tray tidak bisa diandalkan untuk posisi layar di macOS
/// (sering berisi 0,0), jadi posisi x memakai kursor saat klik, dan y memakai
/// tepi atas monitor tempat kursor berada + tinggi icon (= tinggi menu bar).
fn position_below<R: Runtime>(popover: &WebviewWindow<R>, cursor: PhysicalPosition<f64>, icon: Rect) {
    let Ok(Some(monitor)) = popover.monitor_from_point(cursor.x, cursor.y) else {
        return;
    };
    let scale = monitor.scale_factor();
    let area = monitor.position();
    let screen = monitor.size();
    let menu_bar = icon.size.to_physical::<f64>(scale).height.max(24.0 * scale);
    let width = TRAY_WIDTH * scale;
    let gap = 4.0 * scale;

    let left = area.x as f64 + gap;
    let right = area.x as f64 + screen.width as f64 - width - gap;
    let x = (cursor.x - width / 2.0).clamp(left, right.max(left));
    let y = area.y as f64 + menu_bar + gap;
    let _ = popover.set_position(PhysicalPosition::new(x.round() as i32, y.round() as i32));
}
