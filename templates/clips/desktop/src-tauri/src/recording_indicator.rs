use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{
    AppHandle, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, WebviewWindowBuilder,
};

use crate::dlog;
use crate::util::{
    advance_loop_generation, build_overlay_url, configure_overlay_behavior,
    configure_recording_overlay, is_current_loop_generation, raise_to_status_level,
    set_capture_excluded, show_without_activation, start_topmost_reassert_loop,
    tray_monitor_physical_rect,
};

const PILL_LABEL: &str = "recording-pill";
static PILL_TOPMOST_GENERATION: AtomicU64 = AtomicU64::new(0);

static PILL_DETACHED: AtomicBool = AtomicBool::new(false);
static PILL_RIGHT_SIDE: AtomicBool = AtomicBool::new(false);
static PILL_EXPANDED: AtomicBool = AtomicBool::new(false);

static PILL_HOVER_GENERATION: AtomicU64 = AtomicU64::new(0);

/// Where Rust last put the pill. A move that settles anywhere else was the user's.
static PILL_PLACED_AT: Mutex<Option<(i32, i32)>> = Mutex::new(None);
static PILL_MOVE_SAVE_GENERATION: AtomicU64 = AtomicU64::new(0);
/// A drag reports a stream of moves; save once the pill has been still this long.
const PILL_MOVE_SETTLE_MS: u64 = 400;
/// Physical/logical rounding can land a placed pill a pixel off its target.
const PILL_PLACEMENT_TOLERANCE_PHYSICAL: i32 = 2;
/// When the webview last started a native drag of the pill. Only moves within
/// `PILL_DRAG_SAVE_WINDOW_MS` of it are the user's; the OS moving the window on
/// a display change is not.
static PILL_DRAG_STARTED_AT_MS: AtomicU64 = AtomicU64::new(0);
const PILL_DRAG_SAVE_WINDOW_MS: u64 = 60_000;

const PILL_W_LOGICAL: u32 = 38;
const PILL_W_EXPANDED_LOGICAL: u32 = 480;
const PILL_W_EXPANDED_MEETING_LOGICAL: u32 = 480;
const PILL_H_LOGICAL: u32 = 60;
const PILL_H_EXPANDED_LOGICAL: u32 = 340;
const PILL_BOTTOM_MARGIN_LOGICAL: u32 = 42;

const PILL_DETACHED_W_LOGICAL: u32 = 180;
const PILL_DETACHED_H_LOGICAL: u32 = 40;
const PILL_DETACHED_TOP_MARGIN_LOGICAL: u32 = 24;
const PILL_DETACHED_RIGHT_MARGIN_LOGICAL: u32 = 24;
const PILL_RIGHT_MARGIN_LOGICAL: u32 = 25;

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PillMode {
    Meeting,
    #[default]
    Clip,
}

fn scale_factor(app: &AppHandle) -> f64 {
    app.get_webview_window("popover")
        .and_then(|w| w.scale_factor().ok())
        .unwrap_or(2.0)
}

fn monitor_scale_factor(app: &AppHandle, rect: (i32, i32, u32, u32)) -> f64 {
    let (x, y, width, height) = rect;
    app.get_webview_window("popover")
        .and_then(|window| window.available_monitors().ok())
        .and_then(|monitors| {
            monitors.into_iter().find(|monitor| {
                let position = monitor.position();
                let size = monitor.size();
                position.x == x && position.y == y && size.width == width && size.height == height
            })
        })
        .map(|monitor| monitor.scale_factor())
        .unwrap_or_else(|| scale_factor(app))
}

fn edge_margin_physical(app: &AppHandle, logical: u32) -> i32 {
    (logical as f64 * scale_factor(app)) as i32
}

fn pill_position_path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_data_dir().ok()?;
    if std::fs::create_dir_all(&dir).is_err() {
        return None;
    }
    Some(dir.join("pill-position.json"))
}

fn pill_meeting_position_path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_data_dir().ok()?;
    if std::fs::create_dir_all(&dir).is_err() {
        return None;
    }
    Some(dir.join("pill-position-meeting.json"))
}

fn pill_expanded_size_path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_data_dir().ok()?;
    if std::fs::create_dir_all(&dir).is_err() {
        return None;
    }
    Some(dir.join("pill-expanded-size.json"))
}

fn load_expanded_size(app: &AppHandle) -> Option<(u32, u32)> {
    let path = pill_expanded_size_path(app)?;
    let bytes = std::fs::read(&path).ok()?;
    let value: serde_json::Value = serde_json::from_slice(&bytes).ok()?;
    let w = value.get("w")?.as_u64()? as u32;
    let h = value.get("h")?.as_u64()? as u32;
    Some((w, h))
}

#[tauri::command]
pub async fn recording_pill_save_expanded_size(
    app: AppHandle,
    w: u32,
    h: u32,
) -> Result<(), String> {
    let Some(path) = pill_expanded_size_path(&app) else {
        return Ok(());
    };
    let body =
        serde_json::to_vec(&serde_json::json!({ "w": w, "h": h })).map_err(|e| e.to_string())?;
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, &body).is_err() {
        return Ok(());
    }
    if std::fs::rename(&tmp, &path).is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
    Ok(())
}

fn pill_detached_position_path(app: &AppHandle) -> Option<PathBuf> {
    let dir = app.path().app_data_dir().ok()?;
    if std::fs::create_dir_all(&dir).is_err() {
        return None;
    }
    Some(dir.join("pill-position-detached.json"))
}

#[derive(Deserialize)]
struct MeetingPillPosition {
    x: i32,
    y: i32,
    #[serde(default)]
    anchor: Option<String>,
}

fn load_meeting_position(app: &AppHandle) -> Option<MeetingPillPosition> {
    let path = pill_meeting_position_path(app)?;
    let bytes = std::fs::read(&path).ok()?;
    serde_json::from_slice(&bytes).ok()
}

fn save_meeting_position_to_disk(app: &AppHandle, x: i32, y: i32, width: u32) {
    let Some(path) = pill_meeting_position_path(app) else {
        return;
    };
    let body = match serde_json::to_vec(&serde_json::json!({
        "x": x + width as i32,
        "y": y,
        "anchor": "right",
    })) {
        Ok(b) => b,
        Err(_) => return,
    };
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, &body).is_err() {
        return;
    }
    if std::fs::rename(&tmp, &path).is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
}

fn right_anchored_x(right_edge: i32, width: u32, min_x: i32, max_x: i32) -> i32 {
    (right_edge - width as i32).clamp(min_x, max_x)
}

fn meeting_position_x(position: &MeetingPillPosition, width: u32, min_x: i32, max_x: i32) -> i32 {
    right_anchored_x(position.x, width, min_x, max_x)
}

fn load_detached_position(app: &AppHandle) -> Option<(i32, i32)> {
    let path = pill_detached_position_path(app)?;
    let bytes = std::fs::read(&path).ok()?;
    let value: serde_json::Value = serde_json::from_slice(&bytes).ok()?;
    let x = value.get("x")?.as_i64()? as i32;
    let y = value.get("y")?.as_i64()? as i32;
    Some((x, y))
}

fn save_detached_position_to_disk(app: &AppHandle, x: i32, y: i32) {
    let Some(path) = pill_detached_position_path(app) else {
        return;
    };
    let body = match serde_json::to_vec(&serde_json::json!({ "x": x, "y": y })) {
        Ok(b) => b,
        Err(_) => return,
    };
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, &body).is_err() {
        return;
    }
    if std::fs::rename(&tmp, &path).is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
}

fn load_pill_position(app: &AppHandle) -> Option<(i32, i32)> {
    let path = pill_position_path(app)?;
    let bytes = std::fs::read(&path).ok()?;
    let value: serde_json::Value = serde_json::from_slice(&bytes).ok()?;
    let x = value.get("x")?.as_i64()? as i32;
    let y = value.get("y")?.as_i64()? as i32;
    Some((x, y))
}

fn save_pill_position_to_disk(app: &AppHandle, x: i32, y: i32) {
    let Some(path) = pill_position_path(app) else {
        return;
    };
    let body = match serde_json::to_vec(&serde_json::json!({ "x": x, "y": y })) {
        Ok(b) => b,
        Err(_) => return,
    };
    let tmp = path.with_extension("json.tmp");
    if std::fs::write(&tmp, &body).is_err() {
        return;
    }
    if std::fs::rename(&tmp, &path).is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
}

fn default_bottom_center(app: &AppHandle, w: u32, h: u32) -> (i32, i32) {
    let scale = scale_factor(app);
    let bottom_margin = (PILL_BOTTOM_MARGIN_LOGICAL as f64 * scale) as i32;
    let (mx, my, mw, mh) = tray_monitor_physical_rect(app);
    let x = (mx + (mw as i32 - w as i32) / 2).max(mx);
    let y = (my + mh as i32 - h as i32 - bottom_margin).max(my);
    (x, y)
}

fn default_center_right(app: &AppHandle, w: u32, h: u32) -> (i32, i32) {
    let right_margin = edge_margin_physical(app, PILL_RIGHT_MARGIN_LOGICAL);
    let (mx, my, mw, mh) = tray_monitor_physical_rect(app);
    let x = (mx + mw as i32 - w as i32 - right_margin).max(mx);
    let (_, h_exp) = pill_size_physical(app, true);
    let max_y_exp = (my + mh as i32 - h_exp as i32).max(my);
    let y = (my + (mh as i32 - h as i32) / 2).clamp(my, max_y_exp);
    (x, y)
}

fn pill_size_physical(app: &AppHandle, expanded: bool) -> (u32, u32) {
    let scale = scale_factor(app);
    let detached = PILL_DETACHED.load(Ordering::Relaxed);
    let (w_log, h_log) = if detached {
        (PILL_DETACHED_W_LOGICAL, PILL_DETACHED_H_LOGICAL)
    } else if expanded {
        let w = if PILL_RIGHT_SIDE.load(Ordering::Relaxed) {
            PILL_W_EXPANDED_MEETING_LOGICAL
        } else {
            PILL_W_EXPANDED_LOGICAL
        };
        (w, PILL_H_EXPANDED_LOGICAL)
    } else {
        (PILL_W_LOGICAL, PILL_H_LOGICAL)
    };
    let w = (w_log as f64 * scale) as u32;
    let h = (h_log as f64 * scale) as u32;
    (w, h)
}

fn default_top_right(app: &AppHandle, w: u32, _h: u32) -> (i32, i32) {
    let top_margin = edge_margin_physical(app, PILL_DETACHED_TOP_MARGIN_LOGICAL);
    let right_margin = edge_margin_physical(app, PILL_DETACHED_RIGHT_MARGIN_LOGICAL);
    let (mx, my, mw, _mh) = tray_monitor_physical_rect(app);
    let x = (mx + mw as i32 - w as i32 - right_margin).max(mx);
    let y = (my + top_margin).max(my);
    (x, y)
}

fn anchored_rect(
    app: &AppHandle,
    expanded: bool,
    previous_position: Option<(i32, i32, u32, u32)>,
) -> (u32, u32, i32, i32) {
    let (mut w, mut h) = pill_size_physical(app, expanded);
    if expanded && !PILL_DETACHED.load(Ordering::Relaxed) {
        if let Some((sw, sh)) = load_expanded_size(app) {
            let (_, _, mw, mh) = tray_monitor_physical_rect(app);
            w = sw.min(mw);
            h = sh.min(mh);
        }
    }
    let (mx, my, mw, mh) = tray_monitor_physical_rect(app);
    let max_x = (mx + mw as i32 - w as i32).max(mx);
    let max_y = (my + mh as i32 - h as i32).max(my);

    if PILL_DETACHED.load(Ordering::Relaxed) {
        let (x, y) = match load_detached_position(app) {
            Some((sx, sy)) => (sx.clamp(mx, max_x), sy.clamp(my, max_y)),
            None => default_top_right(app, w, h),
        };
        return (w, h, x, y);
    }

    if PILL_RIGHT_SIDE.load(Ordering::Relaxed) {
        if let Some((px, py, prev_w, _prev_h)) = previous_position {
            let prev_right = px + prev_w as i32;
            let x = right_anchored_x(prev_right, w, mx, max_x);
            let y = py.clamp(my, max_y);
            return (w, h, x, y);
        }
        let (_, h_exp) = pill_size_physical(app, true);
        let max_y_exp = (my + mh as i32 - h_exp as i32).max(my);
        let (x, y) = match load_meeting_position(app) {
            Some(position) if position.anchor.as_deref() == Some("right") => (
                meeting_position_x(&position, w, mx, max_x),
                position.y.clamp(my, max_y_exp),
            ),
            Some(position) => {
                let target_scale = monitor_scale_factor(app, (mx, my, mw, mh));
                let expanded_w =
                    (PILL_W_EXPANDED_MEETING_LOGICAL as f64 * scale_factor(app)) as u32;
                let right_margin = (PILL_RIGHT_MARGIN_LOGICAL as f64 * target_scale) as i32;
                let legacy_right_edge = position.x + expanded_w as i32;
                let monitor_right = mx + mw as i32;
                let migration_tolerance = (4.0 * target_scale) as i32;
                if (legacy_right_edge - (monitor_right - right_margin)).abs() <= migration_tolerance
                {
                    save_meeting_position_to_disk(app, position.x, position.y, expanded_w);
                    (
                        right_anchored_x(legacy_right_edge, w, mx, max_x),
                        position.y.clamp(my, max_y_exp),
                    )
                } else {
                    (position.x.clamp(mx, max_x), position.y.clamp(my, max_y_exp))
                }
            }
            None => default_center_right(app, w, h),
        };
        return (w, h, x, y);
    }

    if let Some((px, py, prev_w, prev_h)) = previous_position {
        let prev_center_x = px + prev_w as i32 / 2;
        let prev_bottom = py + prev_h as i32;
        let x = (prev_center_x - w as i32 / 2).clamp(mx, max_x);
        let y = (prev_bottom - h as i32).clamp(my, max_y);
        return (w, h, x, y);
    }

    let (x, y) = match load_pill_position(app) {
        Some((sx, sy)) => (sx.clamp(mx, max_x), sy.clamp(my, max_y)),
        None => default_bottom_center(app, w, h),
    };
    (w, h, x, y)
}

#[derive(Debug, PartialEq, Serialize)]
pub struct PageRect {
    x: f64,
    y: f64,
    width: f64,
    height: f64,
}

/// Where the collapsed pill sat inside the panel that now covers it, in the
/// page's own pixels, so the page can tell a press on the pill from one on the
/// panel that just opened under the pointer.
fn covered_pill_rect(
    (pill_x, pill_y, pill_w, pill_h): (i32, i32, u32, u32),
    (_, _, panel_x, panel_y): (u32, u32, i32, i32),
    scale: f64,
) -> PageRect {
    PageRect {
        x: f64::from(pill_x - panel_x) / scale,
        y: f64::from(pill_y - panel_y) / scale,
        width: f64::from(pill_w) / scale,
        height: f64::from(pill_h) / scale,
    }
}

/// Size and move the pill, remembering where it was put so a later move event
/// can tell this placement from a user's drag.
fn place_pill(window: &WebviewWindow, (w, h, x, y): (u32, u32, i32, i32)) {
    if let Ok(mut placed) = PILL_PLACED_AT.lock() {
        *placed = Some((x, y));
    }
    let _ = window.set_size(tauri::Size::Physical(PhysicalSize::new(w, h)));
    let _ = window.set_position(PhysicalPosition::new(x, y));
}

/// The expanded panel has native resize grips and a minimum size; the capsule
/// has neither. Relax them before shrinking and apply them after growing, so a
/// minimum size never holds a collapsing pill open.
fn set_pill_resize_limits(window: &WebviewWindow, expanded: bool) {
    let _ = window.set_resizable(expanded);
    if expanded {
        let scale = window.scale_factor().unwrap_or(2.0);
        let _ = window.set_min_size(Some(tauri::Size::Physical(PhysicalSize::new(
            (360.0 * scale) as u32,
            (260.0 * scale) as u32,
        ))));
    } else {
        let _ = window.set_min_size(None::<tauri::Size>);
    }
}

fn moved_by_user(current: (i32, i32), placed: Option<(i32, i32)>) -> bool {
    match placed {
        Some((x, y)) => {
            (current.0 - x).abs() > PILL_PLACEMENT_TOLERANCE_PHYSICAL
                || (current.1 - y).abs() > PILL_PLACEMENT_TOLERANCE_PHYSICAL
        }
        None => true,
    }
}

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis() as u64)
        .unwrap_or(0)
}

fn dragged_recently() -> bool {
    let started = PILL_DRAG_STARTED_AT_MS.load(Ordering::SeqCst);
    started != 0 && now_ms().saturating_sub(started) <= PILL_DRAG_SAVE_WINDOW_MS
}

fn save_pill_position(app: &AppHandle, window: &WebviewWindow, position: PhysicalPosition<i32>) {
    if PILL_DETACHED.load(Ordering::Relaxed) {
        save_detached_position_to_disk(app, position.x, position.y);
    } else if PILL_RIGHT_SIDE.load(Ordering::Relaxed) {
        if let Ok(size) = window.outer_size() {
            save_meeting_position_to_disk(app, position.x, position.y, size.width);
        }
    } else {
        save_pill_position_to_disk(app, position.x, position.y);
    }
}

/// Save where the user dragged the pill, if they did since Rust last placed it.
/// Runs before Rust resizes, moves or hides the pill, so a drag that has not
/// settled yet is not lost to the new placement.
fn commit_user_move(app: &AppHandle, window: &WebviewWindow) {
    if !dragged_recently() || !window.is_visible().unwrap_or(false) {
        return;
    }
    let Ok(position) = window.outer_position() else {
        return;
    };
    let placed = PILL_PLACED_AT.lock().ok().and_then(|placed| *placed);
    if !moved_by_user((position.x, position.y), placed) {
        return;
    }
    save_pill_position(app, window, position);
    if let Ok(mut placed) = PILL_PLACED_AT.lock() {
        *placed = Some((position.x, position.y));
    }
}

/// The native window drag swallows the mouseup the webview saved on, so a
/// dragged pill went back to its old spot the next time anything re-anchored
/// it. Save from the window's own move events instead, once it settles.
fn schedule_save_after_move(app: &AppHandle) {
    let generation = advance_loop_generation(&PILL_MOVE_SAVE_GENERATION);
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(PILL_MOVE_SETTLE_MS)).await;
        if !is_current_loop_generation(&PILL_MOVE_SAVE_GENERATION, generation) {
            return;
        }
        if let Some(window) = app.get_webview_window(PILL_LABEL) {
            commit_user_move(&app, &window);
        }
    });
}

#[tauri::command]
pub async fn recording_pill_prewarm(app: AppHandle) -> Result<(), String> {
    if app.get_webview_window(PILL_LABEL).is_some() {
        return Ok(());
    }
    PILL_EXPANDED.store(false, Ordering::SeqCst);
    let win = build_pill_window(&app, false)?;
    let _ = win;
    Ok(())
}

fn build_pill_window(app: &AppHandle, expanded: bool) -> Result<WebviewWindow, String> {
    let rect = anchored_rect(app, expanded, None);
    let url = build_overlay_url("recording-pill");
    let win = WebviewWindowBuilder::new(app, PILL_LABEL, url)
        .title("Recording")
        .decorations(false)
        .transparent(true)
        .always_on_top(true)
        .skip_taskbar(true)
        .resizable(false)
        .shadow(true)
        .visible(false)
        .focused(false)
        .accept_first_mouse(true)
        .build()
        .map_err(|e| {
            eprintln!("[clips-tray] recording-pill build failed: {}", e);
            e.to_string()
        })?;
    place_pill(&win, rect);
    let app_for_moves = app.clone();
    win.on_window_event(move |event| {
        if let tauri::WindowEvent::Moved(_) = event {
            if dragged_recently() {
                schedule_save_after_move(&app_for_moves);
            }
        }
    });
    set_capture_excluded(&win);
    // Prewarm builds the pill long before it is shown, so convert it at creation.
    configure_recording_overlay(&win);
    Ok(win)
}

#[tauri::command]
pub async fn recording_pill_show(
    app: AppHandle,
    meeting_id: Option<String>,
    mode: Option<PillMode>,
) -> Result<(), String> {
    let mode = mode.unwrap_or_default();
    if let Some(existing) = app.get_webview_window(PILL_LABEL) {
        commit_user_move(&app, &existing);
    }
    let was_detached = PILL_DETACHED.swap(false, Ordering::SeqCst);
    PILL_RIGHT_SIDE.store(matches!(mode, PillMode::Meeting), Ordering::SeqCst);
    let mode_str = match mode {
        PillMode::Meeting => "meeting",
        PillMode::Clip => "clip",
    };
    dlog!(
        "[clips-tray] recording_pill_show mode={} meeting_id={:?}",
        mode_str,
        meeting_id
    );

    if let Some(existing) = app.get_webview_window(PILL_LABEL) {
        // Meeting starts, tray clicks and opening the popover all call this on a
        // pill that is already up. Re-anchoring it each time snapped a dragged
        // pill back to its saved spot, so one on screen stays as it is; only a
        // hidden pill goes back to where it was last left.
        let on_screen = existing.is_visible().unwrap_or(false) && !was_detached;
        if !on_screen {
            let expanded = PILL_EXPANDED.load(Ordering::Relaxed);
            if !expanded {
                set_pill_resize_limits(&existing, false);
            }
            place_pill(&existing, anchored_rect(&app, expanded, None));
            if expanded {
                set_pill_resize_limits(&existing, true);
            }
        }
        use tauri::Emitter;
        let _ = app.emit(
            "clips:pill-context",
            serde_json::json!({
                "meetingId": meeting_id,
                "mode": mode_str,
                "shown": true,
            }),
        );
        configure_overlay_behavior(&existing);
        show_without_activation(&existing);
        raise_to_status_level(&existing);
        start_pill_hover_tracking(&app);
        start_topmost_reassert_loop(&app, PILL_LABEL, &PILL_TOPMOST_GENERATION);
        return Ok(());
    }

    PILL_EXPANDED.store(false, Ordering::SeqCst);
    let win = build_pill_window(&app, false)?;
    show_without_activation(&win);
    raise_to_status_level(&win);
    start_pill_hover_tracking(&app);
    start_topmost_reassert_loop(&app, PILL_LABEL, &PILL_TOPMOST_GENERATION);

    use tauri::Emitter;
    let _ = app.emit(
        "clips:pill-context",
        serde_json::json!({
            "meetingId": meeting_id,
            "mode": mode_str,
            "shown": true,
        }),
    );

    Ok(())
}

fn cursor_inside_pill_frame(window: &WebviewWindow) -> bool {
    let (Ok(c), Ok(p), Ok(s)) = (
        window.cursor_position(),
        window.outer_position(),
        window.outer_size(),
    ) else {
        return false;
    };
    let right = p.x + s.width as i32;
    let bottom = p.y + s.height as i32;
    c.x >= p.x as f64 && c.x <= right as f64 && c.y >= p.y as f64 && c.y <= bottom as f64
}

fn start_pill_hover_tracking(app: &AppHandle) {
    let generation = advance_loop_generation(&PILL_HOVER_GENERATION);
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        use tauri::Emitter;
        // `None` so a replacement tracker always reports where the pointer is,
        // even "not hovered": the one it replaced may have last said "hovered".
        let mut prev: Option<bool> = None;
        while is_current_loop_generation(&PILL_HOVER_GENERATION, generation) {
            let Some(win) = app.get_webview_window(PILL_LABEL) else {
                break;
            };
            let inside = cursor_inside_pill_frame(&win);
            if prev != Some(inside) {
                prev = Some(inside);
                let _ = win.emit("clips:pill-hover", serde_json::json!({ "hovered": inside }));
            }
            tokio::time::sleep(Duration::from_millis(80)).await;
        }
    });
}

fn stop_pill_hover_tracking() {
    advance_loop_generation(&PILL_HOVER_GENERATION);
}

#[tauri::command]
pub async fn recording_pill_expand(
    app: AppHandle,
    expanded: bool,
) -> Result<Option<PageRect>, String> {
    let Some(window) = app.get_webview_window(PILL_LABEL) else {
        PILL_EXPANDED.store(expanded, Ordering::SeqCst);
        return Ok(None);
    };
    // A hidden pill belongs to a meeting that has ended. Its webview can still
    // react to that meeting's late events; the next show sizes it collapsed.
    if !window.is_visible().unwrap_or(false) {
        return Ok(None);
    }
    PILL_EXPANDED.store(expanded, Ordering::SeqCst);
    commit_user_move(&app, &window);
    let prev_size = window.outer_size().ok();
    let prev_pos = window.outer_position().ok();
    let previous = match (prev_pos, prev_size) {
        (Some(p), Some(s)) => Some((p.x, p.y, s.width, s.height)),
        _ => None,
    };
    let rect = anchored_rect(&app, expanded, previous);
    if !expanded {
        set_pill_resize_limits(&window, false);
    }
    place_pill(&window, rect);
    if !expanded {
        return Ok(None);
    }
    set_pill_resize_limits(&window, true);
    let scale = window.scale_factor().unwrap_or(1.0);
    Ok(previous.map(|pill| covered_pill_rect(pill, rect, scale)))
}

#[tauri::command]
pub async fn recording_pill_hide(app: AppHandle) -> Result<(), String> {
    stop_pill_hover_tracking();
    advance_loop_generation(&PILL_TOPMOST_GENERATION);
    PILL_EXPANDED.store(false, Ordering::SeqCst);
    if let Some(w) = app.get_webview_window(PILL_LABEL) {
        commit_user_move(&app, &w);
        // Hide the pill rather than close it. Tauri keeps a closed webview's
        // event listeners under its label and delivers their events to the
        // next window built with that label, so each rebuilt pill fielded every
        // closed pill's events: thousands of "Couldn't find callback id"
        // warnings a minute while a meeting's audio levels streamed.
        let _ = w.hide();
        set_pill_resize_limits(&w, false);
        use tauri::Emitter;
        let _ = app.emit("clips:pill-hidden", ());
    }
    Ok(())
}

/// Start a native drag of the pill, noting the time so the moves it produces
/// are saved as the user's.
#[tauri::command]
pub async fn recording_pill_start_drag(window: WebviewWindow) -> Result<(), String> {
    PILL_DRAG_STARTED_AT_MS.store(now_ms(), Ordering::SeqCst);
    window.start_dragging().map_err(|err| err.to_string())
}

#[tauri::command]
pub async fn recording_pill_set_detached(app: AppHandle, detached: bool) -> Result<(), String> {
    if let Some(window) = app.get_webview_window(PILL_LABEL) {
        commit_user_move(&app, &window);
    }
    let prev = PILL_DETACHED.swap(detached, Ordering::SeqCst);
    if prev == detached {
        return Ok(());
    }
    if let Some(window) = app.get_webview_window(PILL_LABEL) {
        PILL_EXPANDED.store(false, Ordering::SeqCst);
        set_pill_resize_limits(&window, false);
        place_pill(&window, anchored_rect(&app, false, None));
        use tauri::Emitter;
        let _ = app.emit(
            "clips:pill-detached",
            serde_json::json!({ "detached": detached }),
        );
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{
        covered_pill_rect, meeting_position_x, moved_by_user, MeetingPillPosition, PageRect,
    };

    #[test]
    fn meeting_restore_uses_current_width_after_expansion() {
        let position: MeetingPillPosition =
            serde_json::from_str(r#"{"x":1870,"y":100,"anchor":"right","width":960}"#).unwrap();

        assert_eq!(meeting_position_x(&position, 76, 0, 1844), 1794);
    }

    #[test]
    fn a_pill_resting_where_rust_put_it_was_not_moved_by_the_user() {
        assert!(!moved_by_user((2918, 1096), Some((2918, 1096))));
        // Physical/logical rounding on a Retina display.
        assert!(!moved_by_user((2919, 1095), Some((2918, 1096))));
    }

    #[test]
    fn a_pill_that_settled_elsewhere_was_dragged() {
        assert!(moved_by_user((922, 958), Some((2918, 1096))));
        assert!(moved_by_user((2918, 1100), Some((2918, 1096))));
    }

    #[test]
    fn the_covered_pill_is_measured_from_the_panels_corner_in_page_pixels() {
        let rect = covered_pill_rect((1000, 900, 76, 120), (960, 680, 116, 340), 2.0);
        assert_eq!(
            rect,
            PageRect {
                x: 442.0,
                y: 280.0,
                width: 38.0,
                height: 60.0
            }
        );
    }

    #[test]
    fn a_pill_rust_never_placed_counts_as_moved() {
        assert!(moved_by_user((10, 10), None));
    }
}
