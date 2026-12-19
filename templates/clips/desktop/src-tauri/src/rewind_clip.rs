use crate::capture_graph::{CaptureConsumer, CaptureGraphState, CaptureInterval, CaptureSource};
use crate::native_screen::{
    self, FinalizedNativeArtifact, NativeAudioSelection, NativeFullscreenSaveResult,
    NativeFullscreenUploadResult, NativeMediaSlice, NativeUploadMode,
};
use crate::screen_memory::{self, ScreenMemorySegmentMetadata};
use chrono::{DateTime, Utc};
use serde::Serialize;
use std::collections::BTreeSet;
use std::path::PathBuf;
#[cfg(target_os = "macos")]
use std::process::{Command, Stdio};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};

const RETROSPECTIVE_30_SECONDS: u64 = 30;
const RETROSPECTIVE_5_MINUTES: u64 = 5 * 60;
const REWIND_CLIP_AUDIO_OWNER: &str = "rewind-clip";
const REWIND_CLIP_OWNERSHIP_CHANGED: &str = "Rewind clip ownership changed";

#[derive(Default)]
pub(crate) struct RewindClipState(
    Mutex<Option<ActiveRewindClip>>,
    Mutex<Option<PendingRewindClipPreparation>>,
);

struct PendingRewindClipPreparation {
    startup_id: String,
    cancelled: bool,
}

struct PendingRewindClipPreparationGuard<'a> {
    pending: &'a Mutex<Option<PendingRewindClipPreparation>>,
    startup_id: String,
}

impl Drop for PendingRewindClipPreparationGuard<'_> {
    fn drop(&mut self) {
        let Ok(mut pending) = self.pending.lock() else {
            return;
        };
        if pending
            .as_ref()
            .is_some_and(|pending| pending.startup_id == self.startup_id)
        {
            *pending = None;
        }
    }
}

fn mark_pending_rewind_clip_cancelled(
    pending_state: &Mutex<Option<PendingRewindClipPreparation>>,
    startup_id: Option<&str>,
) -> Result<bool, String> {
    let mut pending_state = pending_state.lock().map_err(|error| error.to_string())?;
    let Some(pending) = pending_state.as_mut() else {
        return Ok(false);
    };
    if startup_id.is_some_and(|startup_id| startup_id != pending.startup_id) {
        return Ok(false);
    }
    pending.cancelled = true;
    Ok(true)
}

fn reserve_pending_rewind_clip_preparation(
    pending_state: &Mutex<Option<PendingRewindClipPreparation>>,
    startup_id: &str,
) -> Result<(), String> {
    let mut pending_state = pending_state.lock().map_err(|error| error.to_string())?;
    if pending_state.is_some() {
        return Err("a Rewind-derived clip is already prepared or active".into());
    }
    *pending_state = Some(PendingRewindClipPreparation {
        startup_id: startup_id.to_owned(),
        cancelled: false,
    });
    Ok(())
}

pub(crate) fn is_active(app: &AppHandle) -> bool {
    app.try_state::<RewindClipState>()
        .and_then(|state| {
            state
                .0
                .lock()
                .ok()
                .map(|active| active.as_ref().is_some_and(|clip| clip.activated))
        })
        .unwrap_or(false)
}

/// Whether an explicit Clip is being prepared, is prepared, or is recording
/// on the shared Rewind producer. Screen Memory asks this while holding its
/// own transition lock, and Clip code can hold these locks while it calls into
/// Screen Memory, so it never blocks: a lock held elsewhere counts as a Clip,
/// which only defers a passive cadence transition.
pub(crate) fn is_prepared_or_active(app: &AppHandle) -> bool {
    let Some(state) = app.try_state::<RewindClipState>() else {
        return false;
    };
    clip_slots_attached(&state.0, &state.1)
}

/// Read both Clip slots as one snapshot. The `active` guard stays held while
/// `pending` is read: promotion locks `active` before `pending` and clears
/// `pending` only after filling `active`, so a Clip being promoted can never
/// fall between the two reads.
fn clip_slots_attached<A, P>(active: &Mutex<Option<A>>, pending: &Mutex<Option<P>>) -> bool {
    let Ok(active) = active.try_lock() else {
        return clip_attached(None, None);
    };
    let pending = pending.try_lock().map(|pending| pending.is_some()).ok();
    clip_attached(Some(active.is_some()), pending)
}

/// `None` means that state's lock was busy.
fn clip_attached(active: Option<bool>, pending: Option<bool>) -> bool {
    active.unwrap_or(true) || pending.unwrap_or(true)
}

/// After a Clip lets go of the shared producer, apply a passive cadence flag
/// change that waited for it. The sync takes Screen Memory's transition lock,
/// which a rotation can hold for seconds while it waits for a fragment fence,
/// so it runs off the caller's thread and a Clip's stop or cancel never waits
/// for it. It re-checks the Clip slots and cadence demand under that lock, so a
/// Clip prepared in the meantime still defers it.
fn sync_passive_cadence_after_clip(app: &AppHandle) {
    let app = app.clone();
    run_off_caller_thread(move || {
        if let Err(error) = screen_memory::sync_remote_capture_profile(&app) {
            crate::logfile::diagnostic(&format!(
                "[capture-profile] code=rewind-passive-post-clip-apply-failed error={error}"
            ));
        }
    });
}

fn run_off_caller_thread(work: impl FnOnce() + Send + 'static) {
    drop(tauri::async_runtime::spawn_blocking(work));
}

struct ActiveRewindClip {
    startup_id: String,
    activated: bool,
    lease_id: Option<String>,
    pin_id: String,
    started_elapsed_ms: u64,
    pinned_segments: BTreeSet<String>,
    sources: Vec<CaptureSource>,
    retrospective_seconds: u64,
    intervals: Vec<CaptureInterval>,
    paused: bool,
    temporary_audio: Option<screen_memory::TemporaryAudioLease>,
    #[cfg(target_os = "macos")]
    shared_sink: Option<native_screen::SharedClipSink>,
}

struct TemporaryAudioLeaseGuard<'a> {
    app: &'a AppHandle,
    lease: Option<screen_memory::TemporaryAudioLease>,
}

impl TemporaryAudioLeaseGuard<'_> {
    fn take(&mut self) -> Option<screen_memory::TemporaryAudioLease> {
        self.lease.take()
    }
}

impl Drop for TemporaryAudioLeaseGuard<'_> {
    fn drop(&mut self) {
        release_temporary_audio(self.app, self.lease.take());
    }
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "kebab-case")]
pub(crate) enum RewindClipCompatibility {
    Compatible,
    NotCompatible,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RewindClipStatus {
    compatibility: RewindClipCompatibility,
    active: bool,
    retrospective_seconds: u64,
    paused: bool,
    sources: Vec<CaptureSource>,
}

fn not_compatible(detail: impl AsRef<str>) -> String {
    format!("rewind-not-compatible: {}", detail.as_ref())
}

#[tauri::command]
pub(crate) fn rewind_clip_status(
    app: AppHandle,
    state: State<'_, RewindClipState>,
) -> Result<RewindClipStatus, String> {
    let active_guard = state.0.lock().map_err(|error| error.to_string())?;
    let active = active_guard.as_ref().is_some_and(|clip| clip.activated);
    let compatible = screen_memory::rewind_clip_compatible(&app)?;
    Ok(RewindClipStatus {
        compatibility: if compatible {
            RewindClipCompatibility::Compatible
        } else {
            RewindClipCompatibility::NotCompatible
        },
        active,
        retrospective_seconds: active_guard
            .as_ref()
            .map(|active| active.retrospective_seconds)
            .unwrap_or(0),
        paused: active_guard.as_ref().is_some_and(|active| active.paused),
        sources: active_guard
            .as_ref()
            .map(|active| active.sources.clone())
            .unwrap_or_else(|| screen_memory::rewind_clip_sources(&app)),
    })
}

#[tauri::command]
pub(crate) fn rewind_clip_prepare(
    app: AppHandle,
    state: State<'_, RewindClipState>,
    startup_id: String,
    artifact_label: String,
    server_url: Option<String>,
    recording_id: Option<String>,
    auth_token: Option<String>,
    cookie: Option<String>,
    include_mic: bool,
    include_system_audio: bool,
    has_camera: bool,
) -> Result<RewindClipStatus, String> {
    {
        let active = state.0.lock().map_err(|error| error.to_string())?;
        if active.is_some() {
            return Err("a Rewind-derived clip is already prepared or active".into());
        }
        reserve_pending_rewind_clip_preparation(&state.1, &startup_id)?;
    }
    let _preparation_guard = PendingRewindClipPreparationGuard {
        pending: &state.1,
        startup_id: startup_id.clone(),
    };
    if !screen_memory::rewind_clip_compatible(&app)? {
        return Err(not_compatible(
            "Screen Memory is unavailable or not recording",
        ));
    }
    let output = artifact_path(&app, &artifact_label)?;
    native_screen::reset_native_upload_completion_state();
    let temporary_audio_owner = format!("{REWIND_CLIP_AUDIO_OWNER}:{startup_id}");
    let mut temporary_audio = TemporaryAudioLeaseGuard {
        app: &app,
        lease: if include_mic || include_system_audio {
            screen_memory::acquire_temporary_audio_consumer(
                &app,
                &temporary_audio_owner,
                CaptureConsumer::Clip,
                include_mic,
                include_system_audio,
            )?
        } else {
            None
        },
    };
    if (include_mic || include_system_audio) && temporary_audio.lease.is_none() {
        return Err(not_compatible("Screen Memory has no active audio producer"));
    }
    let sources = screen_memory::rewind_clip_sources(&app);
    #[cfg(target_os = "macos")]
    let recovery_intent = (server_url.clone(), recording_id.clone());
    #[cfg(target_os = "macos")]
    let shared_sink = match screen_memory::prepare_shared_clip_sink(
        &app,
        output,
        include_mic,
        include_system_audio,
        has_camera,
        native_screen::ClipLiveUploadConfig {
            server_url,
            recording_id,
            auth_token,
            cookie,
        },
    ) {
        Ok(sink) => sink,
        Err(error) => return Err(error),
    };
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (
            output,
            server_url,
            recording_id,
            auth_token,
            cookie,
            has_camera,
        );
        return Err(not_compatible("shared Rewind Clip sinks require macOS"));
    }
    #[cfg(target_os = "macos")]
    if let (Some(server_url), Some(recording_id)) = recovery_intent {
        if !server_url.trim().is_empty() && !recording_id.trim().is_empty() {
            let (width, height) = shared_sink.dimensions();
            if let Err(error) = native_screen::persist_recording_intent(
                shared_sink.path(),
                &recording_id,
                &server_url,
                native_screen::MP4_RECORDING_MIME_TYPE,
                Some(width),
                Some(height),
                include_mic || include_system_audio,
                include_mic,
                include_system_audio,
                has_camera,
                24,
                None,
                None,
                true,
                crate::config::feature_config(&app).voice_cleanup_enabled && include_mic,
                false,
            ) {
                shared_sink.cancel();
                return Err(error);
            }
        }
    }
    let response_sources = sources.clone();
    let mut active = match state.0.lock() {
        Ok(active) => active,
        Err(error) => {
            #[cfg(target_os = "macos")]
            shared_sink.cancel();
            return Err(error.to_string());
        }
    };
    let mut pending = match state.1.lock() {
        Ok(pending) => pending,
        Err(error) => {
            drop(active);
            #[cfg(target_os = "macos")]
            shared_sink.cancel();
            return Err(error.to_string());
        }
    };
    let is_current_startup = pending
        .as_ref()
        .is_some_and(|pending| pending.startup_id == startup_id);
    let was_cancelled = pending
        .as_ref()
        .is_some_and(|pending| pending.startup_id == startup_id && pending.cancelled);
    if !is_current_startup || was_cancelled {
        if is_current_startup {
            *pending = None;
        }
        drop(pending);
        drop(active);
        #[cfg(target_os = "macos")]
        shared_sink.cancel();
        return Err(if was_cancelled {
            "Rewind Clip startup was cancelled".into()
        } else {
            "Rewind Clip startup was superseded".into()
        });
    }
    if active.is_some() {
        drop(pending);
        drop(active);
        #[cfg(target_os = "macos")]
        shared_sink.cancel();
        return Err("a Rewind-derived clip is already prepared or active".into());
    }
    *active = Some(ActiveRewindClip {
        startup_id,
        activated: false,
        pin_id: format!("rewind-clip-{}", Utc::now().timestamp_micros()),
        lease_id: None,
        started_elapsed_ms: 0,
        pinned_segments: BTreeSet::new(),
        sources,
        retrospective_seconds: 0,
        intervals: Vec::new(),
        paused: false,
        temporary_audio: temporary_audio.take(),
        #[cfg(target_os = "macos")]
        shared_sink: Some(shared_sink),
    });
    *pending = None;
    Ok(RewindClipStatus {
        compatibility: RewindClipCompatibility::Compatible,
        active: false,
        retrospective_seconds: 0,
        paused: false,
        sources: response_sources,
    })
}

#[tauri::command]
pub(crate) fn rewind_clip_start(
    app: AppHandle,
    state: State<'_, RewindClipState>,
) -> Result<RewindClipStatus, String> {
    let started = std::time::Instant::now();
    let mut active_guard = state.0.lock().map_err(|error| error.to_string())?;
    let active = active_guard
        .as_mut()
        .ok_or_else(|| "no prepared Rewind-derived clip is available".to_string())?;
    if active.activated {
        return Err("a Rewind-derived clip is already active".into());
    }
    let boundary = std::time::Instant::now();
    let lease = app
        .state::<CaptureGraphState>()
        .0
        .lock()
        .map_err(|error| error.to_string())?
        .start_consumer_at(
            CaptureConsumer::Clip,
            active.sources.iter().copied(),
            boundary,
        )
        .map_err(|error| error.to_string())?;
    #[cfg(target_os = "macos")]
    if let Err(error) = active
        .shared_sink
        .as_mut()
        .ok_or_else(|| "prepared Rewind Clip sink is missing".to_string())?
        .activate()
    {
        end_clip_graph_lease(&app, &lease.id);
        return Err(error);
    }
    active.lease_id = Some(lease.id);
    active.started_elapsed_ms = lease.interval.started_elapsed_ms;
    active.activated = true;
    crate::logfile::diagnostic(&format!(
        "[rewind-latency] start boundary accepted in {}ms",
        started.elapsed().as_millis()
    ));
    Ok(RewindClipStatus {
        compatibility: RewindClipCompatibility::Compatible,
        active: true,
        retrospective_seconds: 0,
        paused: false,
        sources: active.sources.clone(),
    })
}

fn release_temporary_audio(app: &AppHandle, lease: Option<screen_memory::TemporaryAudioLease>) {
    if let Some(lease) = lease {
        if let Err(error) = screen_memory::release_temporary_audio_consumer(app, lease) {
            eprintln!("[clips-tray] Rewind Clip audio lease release failed: {error}");
        }
    }
}

fn end_clip_graph_lease(app: &AppHandle, lease_id: &str) {
    if let Ok(mut graph) = app.state::<CaptureGraphState>().0.lock() {
        let _ = graph.end_consumer(lease_id);
    }
}

#[tauri::command]
pub(crate) fn rewind_clip_extend(
    app: AppHandle,
    state: State<'_, RewindClipState>,
    seconds: u64,
) -> Result<RewindClipStatus, String> {
    if !matches!(seconds, RETROSPECTIVE_30_SECONDS | RETROSPECTIVE_5_MINUTES) {
        return Err("retrospective extension must be exactly 30 or 300 seconds".into());
    }
    let lease_id = state
        .0
        .lock()
        .map_err(|error| error.to_string())?
        .as_ref()
        .and_then(|active| active.lease_id.clone())
        .ok_or_else(|| "no Rewind-derived clip is active".to_string())?;
    let lease = app
        .state::<CaptureGraphState>()
        .0
        .lock()
        .map_err(|error| error.to_string())?
        .extend_retrospectively(&lease_id, std::time::Duration::from_secs(seconds))
        .map_err(|error| error.to_string())?;
    {
        let mut active = state.0.lock().map_err(|error| error.to_string())?;
        let active = active
            .as_mut()
            .ok_or_else(|| "no Rewind-derived clip is active".to_string())?;
        active.started_elapsed_ms = lease.interval.started_elapsed_ms;
        active.retrospective_seconds = seconds;
        for segment in screen_memory::finalized_segments_in_graph_interval(
            &app,
            lease.interval.started_elapsed_ms,
            lease.interval.ended_elapsed_ms,
        )? {
            screen_memory::pin_segment(&app, &segment.id, &active.pin_id)?;
            active.pinned_segments.insert(segment.id);
        }
    }
    Ok(RewindClipStatus {
        compatibility: RewindClipCompatibility::Compatible,
        active: true,
        retrospective_seconds: lease.retrospective_extension_ms / 1000,
        paused: false,
        sources: state
            .0
            .lock()
            .map_err(|error| error.to_string())?
            .as_ref()
            .map(|active| active.sources.clone())
            .unwrap_or_default(),
    })
}

#[tauri::command]
pub(crate) fn rewind_clip_pause(
    app: AppHandle,
    state: State<'_, RewindClipState>,
) -> Result<RewindClipStatus, String> {
    let mut active_guard = state.0.lock().map_err(|error| error.to_string())?;
    let active = active_guard
        .as_mut()
        .ok_or_else(|| "no Rewind-derived clip is active".to_string())?;
    if !active.activated || active.paused {
        return Err("Rewind-derived clip is already paused".into());
    }
    let lease_id = active
        .lease_id
        .clone()
        .ok_or_else(|| "active Clip lease is missing".to_string())?;
    let sources = active.sources.clone();
    let retrospective_seconds = active.retrospective_seconds;
    #[cfg(target_os = "macos")]
    let sink = active
        .shared_sink
        .as_ref()
        .ok_or_else(|| "active Rewind Clip sink is missing".to_string())?;
    #[cfg(target_os = "macos")]
    sink.pause()?;

    let close_result = app
        .state::<CaptureGraphState>()
        .0
        .lock()
        .map_err(|error| error.to_string())
        .and_then(|mut graph| {
            graph
                .end_consumer(&lease_id)
                .map_err(|error| error.to_string())
        });
    let closed = match close_result {
        Ok(closed) => closed,
        Err(error) => {
            #[cfg(target_os = "macos")]
            if let Err(rollback_error) = sink.resume() {
                return Err(format!(
                    "{error}. Clip pause rollback also failed: {rollback_error}"
                ));
            }
            return Err(error);
        }
    };
    let interval = closed.lease.interval;
    active.intervals.push(interval);
    active.lease_id = None;
    active.paused = true;
    Ok(RewindClipStatus {
        compatibility: RewindClipCompatibility::Compatible,
        active: true,
        retrospective_seconds,
        paused: true,
        sources,
    })
}

#[tauri::command]
pub(crate) fn rewind_clip_resume(
    app: AppHandle,
    state: State<'_, RewindClipState>,
) -> Result<RewindClipStatus, String> {
    let sources = {
        let active = state.0.lock().map_err(|e| e.to_string())?;
        let active = active
            .as_ref()
            .ok_or_else(|| "no Rewind-derived clip is active".to_string())?;
        if !active.paused {
            return Err("Rewind-derived clip is not paused".into());
        }
        active.sources.clone()
    };
    let lease = match app
        .state::<CaptureGraphState>()
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .start_consumer(CaptureConsumer::Clip, sources.iter().copied())
    {
        Ok(lease) => lease,
        Err(error) => return Err(error.to_string()),
    };
    let mut active = state.0.lock().map_err(|e| e.to_string())?;
    let active = active
        .as_mut()
        .ok_or_else(|| "no Rewind-derived clip is active".to_string())?;
    #[cfg(target_os = "macos")]
    if let Err(error) = active
        .shared_sink
        .as_ref()
        .ok_or_else(|| "active Rewind Clip sink is missing".to_string())?
        .resume()
    {
        end_clip_graph_lease(&app, &lease.id);
        return Err(error);
    }
    active.lease_id = Some(lease.id);
    active.started_elapsed_ms = lease.interval.started_elapsed_ms;
    active.sources = sources;
    active.paused = false;
    Ok(RewindClipStatus {
        compatibility: RewindClipCompatibility::Compatible,
        active: true,
        retrospective_seconds: active.retrospective_seconds,
        paused: false,
        sources: active.sources.clone(),
    })
}

fn take_active(
    state: &State<'_, RewindClipState>,
    expected_startup_id: Option<&str>,
) -> Result<ActiveRewindClip, String> {
    take_owned_clip(&state.0, expected_startup_id, |active| active.startup_id.as_str())
}

fn take_owned_clip<A>(
    slot: &Mutex<Option<A>>,
    expected_startup_id: Option<&str>,
    startup_id: impl Fn(&A) -> &str,
) -> Result<A, String> {
    let mut slot = slot.lock().map_err(|error| error.to_string())?;
    if let (Some(expected), Some(active)) = (expected_startup_id, slot.as_ref()) {
        if startup_id(active) != expected {
            return Err(format!("{REWIND_CLIP_OWNERSHIP_CHANGED} before stop: {expected}."));
        }
    }
    slot.take().ok_or_else(|| "no Rewind-derived clip is active".to_string())
}

fn close_direct_clip_interval(
    app: &AppHandle,
    active: &mut ActiveRewindClip,
) -> Result<(), String> {
    if !active.activated {
        return Err("prepared Rewind-derived clip never reached countdown zero".into());
    }
    #[cfg(target_os = "macos")]
    active
        .shared_sink
        .as_mut()
        .ok_or_else(|| "active Rewind Clip sink is missing".to_string())?
        .deactivate();
    if let Some(lease_id) = active.lease_id.take() {
        let closed = app
            .state::<CaptureGraphState>()
            .0
            .lock()
            .map_err(|error| error.to_string())?
            .end_consumer(&lease_id)
            .map_err(|error| error.to_string())?;
        active.intervals.push(closed.lease.interval);
    }
    active.paused = false;
    Ok(())
}

fn release_active_resources(app: &AppHandle, active: &mut ActiveRewindClip) {
    for segment_id in std::mem::take(&mut active.pinned_segments) {
        let _ = screen_memory::unpin_segment(app, &segment_id, &active.pin_id);
    }
    release_temporary_audio(app, active.temporary_audio.take());
    sync_passive_cadence_after_clip(app);
}

fn artifact_path(app: &AppHandle, label: &str) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_local_data_dir()
        .map_err(|error| format!("local data directory unavailable: {error}"))?
        .join("pending-recordings");
    std::fs::create_dir_all(&dir)
        .map_err(|error| format!("pending recording directory unavailable: {error}"))?;
    Ok(dir.join(format!(
        "rewind-{label}-{}.mp4",
        chrono::Utc::now().timestamp_millis()
    )))
}

fn validate_and_plan(
    segments: &[ScreenMemorySegmentMetadata],
    start_ms: u64,
    end_ms: u64,
) -> Result<Vec<NativeMediaSlice>, String> {
    const MAX_SEGMENT_BOUNDARY_QUANTIZATION_MS: u64 = 2;
    let mut segments = segments.to_vec();
    segments.sort_by_key(|segment| segment.graph_started_elapsed_ms);
    let mut cursor = start_ms;
    let mut slices = Vec::new();
    for segment in segments {
        if segment.corrupt || segment.error.is_some() || segment.exclusion_tainted {
            return Err("selected Rewind media is corrupt, tainted, or incomplete".into());
        }
        let overlap_start = start_ms.max(segment.graph_started_elapsed_ms);
        let overlap_end = end_ms.min(segment.graph_ended_elapsed_ms);
        if overlap_start >= overlap_end {
            continue;
        }
        if overlap_start.saturating_sub(cursor) > MAX_SEGMENT_BOUNDARY_QUANTIZATION_MS {
            return Err("selected Rewind interval contains a coverage gap".into());
        }
        slices.push(NativeMediaSlice {
            path: segment.path,
            system_audio_path: segment.system_audio_path,
            microphone_path: segment.microphone_path,
            start_ms: overlap_start - segment.graph_started_elapsed_ms,
            end_ms: overlap_end - segment.graph_started_elapsed_ms,
        });
        cursor = cursor.max(overlap_end);
    }
    if end_ms.saturating_sub(cursor) > MAX_SEGMENT_BOUNDARY_QUANTIZATION_MS || slices.is_empty() {
        return Err("selected Rewind interval is not fully covered".into());
    }
    Ok(slices)
}

fn validate_and_plan_wall_clock(
    segments: &[ScreenMemorySegmentMetadata],
    started: DateTime<Utc>,
    ended: DateTime<Utc>,
) -> Result<(Vec<NativeMediaSlice>, Vec<ScreenMemorySegmentMetadata>), String> {
    const MAX_SEGMENT_BOUNDARY_QUANTIZATION_MS: i64 = 2;
    let mut timed = segments
        .iter()
        .filter_map(|segment| {
            let segment_started = DateTime::parse_from_rfc3339(&segment.started_at)
                .ok()?
                .with_timezone(&Utc);
            let segment_ended = DateTime::parse_from_rfc3339(&segment.ended_at)
                .ok()?
                .with_timezone(&Utc);
            Some((segment_started, segment_ended, segment.clone()))
        })
        .collect::<Vec<_>>();
    timed.sort_by_key(|(segment_started, _, _)| *segment_started);

    let mut cursor = started;
    let mut slices = Vec::new();
    let mut selected = Vec::new();
    let mut previous: Option<(Option<String>, u64, DateTime<Utc>)> = None;
    for (wall_started, wall_ended, segment) in timed {
        let graph_duration_ms = segment
            .graph_ended_elapsed_ms
            .checked_sub(segment.graph_started_elapsed_ms)
            .filter(|duration| *duration > 0);
        let duration_ms = graph_duration_ms.unwrap_or_else(|| {
            wall_ended
                .signed_duration_since(wall_started)
                .num_milliseconds()
                .max(0) as u64
        });
        let normalized_started = previous
            .as_ref()
            .and_then(
                |(previous_epoch, previous_graph_end, previous_normalized_end)| {
                    let same_epoch = segment.graph_epoch_id.is_some()
                        && segment.graph_epoch_id == *previous_epoch;
                    let graph_skew = segment
                        .graph_started_elapsed_ms
                        .abs_diff(*previous_graph_end);
                    (same_epoch && graph_skew <= 2).then_some(*previous_normalized_end)
                },
            )
            .unwrap_or(wall_started);
        let normalized_ended = normalized_started
            + chrono::Duration::milliseconds(i64::try_from(duration_ms).unwrap_or(i64::MAX));
        previous = Some((
            segment.graph_epoch_id.clone(),
            segment.graph_ended_elapsed_ms,
            normalized_ended,
        ));

        let overlap_start = started.max(normalized_started).max(cursor);
        let overlap_end = ended.min(normalized_ended);
        if overlap_start >= overlap_end {
            continue;
        }
        if segment.corrupt || segment.error.is_some() || segment.exclusion_tainted {
            return Err("selected Rewind media is corrupt, tainted, or incomplete".into());
        }
        if overlap_start
            .signed_duration_since(cursor)
            .num_milliseconds()
            > MAX_SEGMENT_BOUNDARY_QUANTIZATION_MS
        {
            return Err("selected Rewind interval contains a coverage gap".into());
        }
        let start_ms = overlap_start
            .signed_duration_since(normalized_started)
            .num_milliseconds()
            .max(0) as u64;
        let end_ms = overlap_end
            .signed_duration_since(normalized_started)
            .num_milliseconds()
            .max(0) as u64;
        slices.push(NativeMediaSlice {
            path: segment.path.clone(),
            system_audio_path: segment.system_audio_path.clone(),
            microphone_path: segment.microphone_path.clone(),
            start_ms,
            end_ms,
        });
        selected.push(segment);
        cursor = cursor.max(overlap_end);
    }
    if ended.signed_duration_since(cursor).num_milliseconds() > MAX_SEGMENT_BOUNDARY_QUANTIZATION_MS
        || slices.is_empty()
    {
        return Err("selected Rewind interval is not fully covered".into());
    }
    Ok((slices, selected))
}

struct RetainedAudioPlan {
    slices: Vec<NativeMediaSlice>,
    include_mic: bool,
    include_system_audio: bool,
}

fn plan_retained_audio(
    mut slices: Vec<NativeMediaSlice>,
    selected: &[ScreenMemorySegmentMetadata],
    requested_mic: bool,
    requested_system_audio: bool,
) -> RetainedAudioPlan {
    let captures_audio = |segment: &ScreenMemorySegmentMetadata| {
        segment.capture_mode == crate::config::RewindCaptureMode::VisualsAudio
    };
    let include_mic = requested_mic
        && selected.iter().any(|segment| {
            captures_audio(segment)
                && segment
                    .microphone_path
                    .as_ref()
                    .is_some_and(|path| path.exists())
        });
    let include_system_audio = requested_system_audio
        && selected.iter().any(|segment| {
            captures_audio(segment)
                && segment
                    .system_audio_path
                    .as_ref()
                    .is_some_and(|path| path.exists())
        });

    for (slice, segment) in slices.iter_mut().zip(selected) {
        if !include_system_audio
            || !captures_audio(segment)
            || !slice
                .system_audio_path
                .as_ref()
                .is_some_and(|path| path.exists())
        {
            slice.system_audio_path = None;
        }
        if !include_mic
            || !captures_audio(segment)
            || !slice
                .microphone_path
                .as_ref()
                .is_some_and(|path| path.exists())
        {
            slice.microphone_path = None;
        }
    }
    RetainedAudioPlan {
        slices,
        include_mic,
        include_system_audio,
    }
}

fn select_audio(
    sources: &[CaptureSource],
    include_mic: bool,
    include_system_audio: bool,
) -> Result<NativeAudioSelection, String> {
    if (include_mic && !sources.contains(&CaptureSource::Microphone))
        || (include_system_audio && !sources.contains(&CaptureSource::SystemAudio))
    {
        return Err(not_compatible("requested audio was not captured by Rewind"));
    }
    Ok(match (include_mic, include_system_audio) {
        (false, false) => NativeAudioSelection::None,
        (false, true) => NativeAudioSelection::System,
        (true, false) => NativeAudioSelection::Microphone,
        (true, true) => NativeAudioSelection::MixBoth,
    })
}

pub(crate) fn materialize_recent_exact(
    app: &AppHandle,
    duration: std::time::Duration,
    output: PathBuf,
) -> Result<FinalizedNativeArtifact, String> {
    let duration_ms = u64::try_from(duration.as_millis())
        .map_err(|_| "requested Rewind export is too long".to_string())?;
    if duration_ms == 0 || duration > crate::capture_graph::MAX_RETROSPECTIVE_EXTENSION {
        return Err("Rewind export must be between one millisecond and five minutes".into());
    }
    let fenced = screen_memory::fence_active_for_clip(app)?;
    let end_ms = fenced.graph_ended_elapsed_ms;
    let start_ms = end_ms
        .checked_sub(duration_ms)
        .ok_or_else(|| "Rewind does not yet contain the full requested range".to_string())?;
    materialize_graph_interval_exact(
        app,
        start_ms,
        end_ms,
        fenced.started_at,
        fenced.ended_at,
        output,
        "explicit recent Rewind export",
        None,
    )
}

fn materialize_wall_clock_exact(
    app: &AppHandle,
    started_at: &str,
    ended_at: &str,
    output: PathBuf,
    include_mic: bool,
    include_system_audio: bool,
) -> Result<FinalizedNativeArtifact, String> {
    let started = DateTime::parse_from_rfc3339(started_at)
        .map_err(|_| "Rewind handoff start must be an RFC3339 timestamp.".to_string())?
        .with_timezone(&Utc);
    let ended = DateTime::parse_from_rfc3339(ended_at)
        .map_err(|_| "Rewind handoff end must be an RFC3339 timestamp.".to_string())?
        .with_timezone(&Utc);
    let duration = ended.signed_duration_since(started);
    if duration.num_milliseconds() < 1
        || duration.num_milliseconds()
            > i64::try_from(crate::capture_graph::MAX_RETROSPECTIVE_EXTENSION.as_millis())
                .unwrap_or(i64::MAX)
    {
        return Err("Rewind handoff must be between one millisecond and five minutes.".into());
    }
    let materialize = || {
        materialize_retained_wall_clock_exact(
            app,
            started,
            ended,
            output.clone(),
            include_mic,
            include_system_audio,
        )
    };
    match materialize() {
        Ok(artifact) => Ok(artifact),
        Err(initial_error) => {
            if Utc::now().signed_duration_since(ended).num_minutes() <= 6
                && screen_memory::fence_active_for_clip(app).is_ok()
            {
                materialize()
            } else {
                Err(initial_error)
            }
        }
    }
}

fn materialize_retained_wall_clock_exact(
    app: &AppHandle,
    started: DateTime<Utc>,
    ended: DateTime<Utc>,
    output: PathBuf,
    include_mic: bool,
    include_system_audio: bool,
) -> Result<FinalizedNativeArtifact, String> {
    let segments = screen_memory::finalized_segments(app)?;
    let (slices, selected) = validate_and_plan_wall_clock(&segments, started, ended)?;
    let pin_id = format!("rewind-wall-clock-{}", Utc::now().timestamp_micros());
    let mut pinned_segments = Vec::new();
    let outcome = (|| {
        for segment in &selected {
            screen_memory::pin_segment(app, &segment.id, &pin_id)?;
            pinned_segments.push(segment.id.clone());
        }
        let audio = plan_retained_audio(slices, &selected, include_mic, include_system_audio);
        if (include_mic && !audio.include_mic)
            || (include_system_audio && !audio.include_system_audio)
        {
            eprintln!(
                "[clips-tray] earlier screen time is missing requested audio tracks (microphone available: {}, system audio available: {})",
                audio.include_mic, audio.include_system_audio
            );
        }
        let audio_selection = match (audio.include_mic, audio.include_system_audio) {
            (false, false) => NativeAudioSelection::None,
            (true, false) => NativeAudioSelection::Microphone,
            (false, true) => NativeAudioSelection::System,
            (true, true) => NativeAudioSelection::MixBoth,
        };
        native_screen::materialize_mp4_slices_exact(&audio.slices, &output, audio_selection)?;
        let first = selected
            .first()
            .ok_or_else(|| "no Rewind media selected".to_string())?;
        Ok(FinalizedNativeArtifact::rewind_mp4(
            output,
            ended
                .signed_duration_since(started)
                .num_milliseconds()
                .max(0) as u128,
            first.width,
            first.height,
            audio.include_mic,
            audio.include_system_audio,
        ))
    })();
    for segment_id in pinned_segments {
        let _ = screen_memory::unpin_segment(app, &segment_id, &pin_id);
    }
    outcome
}

fn materialize_graph_interval_exact(
    app: &AppHandle,
    start_ms: u64,
    end_ms: u64,
    started_at: String,
    ended_at: String,
    output: PathBuf,
    label: &str,
    requested_audio: Option<(bool, bool)>,
) -> Result<FinalizedNativeArtifact, String> {
    if end_ms <= start_ms {
        return Err("The selected Rewind handoff range is empty.".into());
    }
    let interval = CaptureInterval {
        started_at,
        ended_at,
        started_elapsed_ms: start_ms,
        ended_elapsed_ms: end_ms,
    };
    let graph_state = app.state::<CaptureGraphState>();
    let (pin_id, has_screen_gap) = {
        let mut graph = graph_state.0.lock().map_err(|error| error.to_string())?;
        let status = graph
            .status_at(std::time::Instant::now())
            .map_err(|error| error.to_string())?;
        let has_gap = status.coverage_gaps.iter().any(|gap| {
            gap.source == CaptureSource::Screen
                && gap.interval.started_elapsed_ms < end_ms
                && gap.interval.ended_elapsed_ms > start_ms
        });
        let pin = graph
            .pin_interval(&interval, Some(label.into()))
            .map_err(|error| error.to_string())?;
        (pin.id, has_gap)
    };
    let mut pinned_segments = Vec::new();
    let outcome = (|| {
        if has_screen_gap {
            return Err("selected Rewind interval contains a recorded coverage gap".into());
        }
        let segments = screen_memory::finalized_segments_in_graph_interval(app, start_ms, end_ms)?;
        for segment in &segments {
            screen_memory::pin_segment(app, &segment.id, &pin_id)?;
            pinned_segments.push(segment.id.clone());
        }
        let slices = validate_and_plan(&segments, start_ms, end_ms)?;
        let audio_available = segments
            .iter()
            .all(|segment| segment.capture_mode == crate::config::RewindCaptureMode::VisualsAudio);
        let (include_mic, include_system_audio) =
            requested_audio.unwrap_or((audio_available, audio_available));
        if (include_mic || include_system_audio) && !audio_available {
            return Err("The selected Rewind range does not contain the requested audio.".into());
        }
        let audio_selection = match (include_mic, include_system_audio) {
            (false, false) => NativeAudioSelection::None,
            (true, false) => NativeAudioSelection::Microphone,
            (false, true) => NativeAudioSelection::System,
            (true, true) => NativeAudioSelection::MixBoth,
        };
        native_screen::materialize_mp4_slices_exact(&slices, &output, audio_selection)?;
        let first = segments
            .first()
            .ok_or_else(|| "no Rewind media selected".to_string())?;
        Ok(FinalizedNativeArtifact::rewind_mp4(
            output,
            u128::from(end_ms.saturating_sub(start_ms)),
            first.width,
            first.height,
            include_mic,
            include_system_audio,
        ))
    })();
    for segment_id in pinned_segments {
        let _ = screen_memory::unpin_segment(app, &segment_id, &pin_id);
    }
    if let Ok(mut graph) = graph_state.0.lock() {
        graph.release_pin(&pin_id);
    }
    outcome
}

#[tauri::command]
pub(crate) async fn rewind_agent_handoff_upload(
    app: AppHandle,
    request_id: String,
    started_at: String,
    ended_at: String,
    server_url: String,
    recording_id: String,
    auth_token: Option<String>,
    cookie: Option<String>,
    upload_mode: Option<String>,
    include_mic: bool,
    include_system_audio: bool,
) -> Result<NativeFullscreenUploadResult, String> {
    let safe_request_id: String = request_id
        .chars()
        .filter(|character| {
            character.is_ascii_alphanumeric() || *character == '-' || *character == '_'
        })
        .collect();
    if safe_request_id != request_id || !safe_request_id.starts_with("handoff-") {
        return Err("Invalid Rewind handoff request ID.".into());
    }
    let output_dir = app
        .path()
        .app_data_dir()
        .map_err(|error| format!("app data directory unavailable: {error}"))?
        .join("screen-memory")
        .join("agent-handoffs");
    std::fs::create_dir_all(&output_dir)
        .map_err(|error| format!("agent handoff directory unavailable: {error}"))?;
    let output = output_dir.join(format!("{safe_request_id}.mp4"));
    let artifact = materialize_wall_clock_exact(
        &app,
        &started_at,
        &ended_at,
        output.clone(),
        include_mic,
        include_system_audio,
    )?;
    let result = native_screen::upload_finalized_native_artifact(
        &app,
        &artifact,
        server_url,
        recording_id.clone(),
        auth_token.unwrap_or_default(),
        cookie.unwrap_or_default(),
        NativeUploadMode::from_option(upload_mode),
        artifact.mic_captured || artifact.system_audio_captured,
        false,
    )
    .await;
    native_screen::clear_native_upload_retry_cancelled(&recording_id);
    let _ = std::fs::remove_file(output);
    result
}

#[tauri::command]
pub(crate) async fn rewind_agent_handoff_preview(
    app: AppHandle,
    request_id: String,
    started_at: String,
    ended_at: String,
    include_mic: bool,
    include_system_audio: bool,
) -> Result<String, String> {
    let safe_request_id: String = request_id
        .chars()
        .filter(|character| {
            character.is_ascii_alphanumeric() || *character == '-' || *character == '_'
        })
        .collect();
    if safe_request_id != request_id || !safe_request_id.starts_with("handoff-") {
        return Err("Invalid Rewind handoff request ID.".into());
    }
    let output_dir = rewind_preview_directory(&app)?;
    cleanup_expired_preview_artifacts(&output_dir, std::time::Duration::from_secs(15 * 60))?;
    std::fs::create_dir_all(&output_dir)
        .map_err(|error| format!("local preview directory unavailable: {error}"))?;
    let output = output_dir.join(format!("{safe_request_id}-preview.mp4"));
    let preview = output.clone();
    tauri::async_runtime::spawn_blocking(move || {
        materialize_wall_clock_exact(
            &app,
            &started_at,
            &ended_at,
            preview,
            include_mic,
            include_system_audio,
        )
    })
    .await
    .map_err(|error| format!("local handoff preview worker failed: {error}"))??;

    #[cfg(target_os = "macos")]
    Command::new("/usr/bin/open")
        .arg(&output)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("could not open Rewind handoff preview: {error}"))?;

    let expiring_output = output.clone();
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(15 * 60));
        let _ = std::fs::remove_file(expiring_output);
    });

    Ok(output.to_string_lossy().to_string())
}

fn cleanup_expired_preview_artifacts(
    directory: &std::path::Path,
    max_age: std::time::Duration,
) -> Result<(), String> {
    let now = std::time::SystemTime::now();
    let Ok(entries) = std::fs::read_dir(directory) else {
        return Ok(());
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let expired = entry
            .metadata()
            .ok()
            .and_then(|metadata| metadata.modified().ok())
            .and_then(|modified| now.duration_since(modified).ok())
            .is_some_and(|age| age >= max_age);
        if path.is_file() && expired {
            std::fs::remove_file(&path)
                .map_err(|error| format!("could not remove expired preview: {error}"))?;
        }
    }
    Ok(())
}

pub(crate) fn clear_preview_artifacts(app: &AppHandle) -> Result<(), String> {
    remove_preview_directory(&rewind_preview_directory(app)?)
}

fn remove_preview_directory(directory: &std::path::Path) -> Result<(), String> {
    match std::fs::remove_dir_all(directory) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(format!("could not clear local Rewind previews: {error}")),
    }
}

const REWIND_PREVIEW_MAX_MILLISECONDS: i64 = (RETROSPECTIVE_5_MINUTES * 1_000) as i64;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct RewindPreviewWindow {
    path: String,
    duration_ms: u64,
    width: Option<u32>,
    height: Option<u32>,
}

// Every preview writer and sweeper goes through this helper: the launch and delete sweeps clear
// this exact folder, so a second spelling of the path would leave footage behind.
pub(crate) fn rewind_preview_directory(app: &AppHandle) -> Result<PathBuf, String> {
    let local_data = app
        .path()
        .app_local_data_dir()
        .map_err(|error| format!("local preview directory unavailable: {error}"))?;
    Ok(rewind_preview_directory_in(&local_data))
}

fn rewind_preview_directory_in(local_data_dir: &std::path::Path) -> PathBuf {
    local_data_dir.join("rewind-previews")
}

fn validate_preview_window(started_at: &str, ended_at: &str) -> Result<(), String> {
    let started = DateTime::parse_from_rfc3339(started_at)
        .map_err(|_| "Rewind preview start must be an RFC3339 timestamp.".to_string())?
        .with_timezone(&Utc);
    let ended = DateTime::parse_from_rfc3339(ended_at)
        .map_err(|_| "Rewind preview end must be an RFC3339 timestamp.".to_string())?
        .with_timezone(&Utc);
    let duration_ms = ended.signed_duration_since(started).num_milliseconds();
    if duration_ms <= 0 {
        return Err("Rewind preview end must be after its start.".into());
    }
    if duration_ms > REWIND_PREVIEW_MAX_MILLISECONDS {
        return Err("Rewind preview must be 5 minutes or shorter.".into());
    }
    Ok(())
}

fn rewind_preview_file_name() -> String {
    use std::hash::{BuildHasher, Hasher};
    // A reused RandomState hashes the same way every time, so build a new one per name.
    let token = std::collections::hash_map::RandomState::new()
        .build_hasher()
        .finish();
    format!("preview-{token:016x}.mp4")
}

#[tauri::command]
pub(crate) async fn rewind_preview_window(
    app: AppHandle,
    started_at: String,
    ended_at: String,
) -> Result<RewindPreviewWindow, String> {
    validate_preview_window(&started_at, &ended_at)?;
    let directory = rewind_preview_directory(&app)?;
    std::fs::create_dir_all(&directory)
        .map_err(|error| format!("Rewind preview folder unavailable: {error}"))?;
    let output = directory.join(rewind_preview_file_name());
    let worker_output = output.clone();
    let materialized = tauri::async_runtime::spawn_blocking(move || {
        materialize_wall_clock_exact(&app, &started_at, &ended_at, worker_output, false, false)
    })
    .await
    .map_err(|error| format!("Rewind preview worker failed: {error}"))?;
    let artifact = match materialized {
        Ok(artifact) => artifact,
        Err(error) => {
            let _ = std::fs::remove_file(&output);
            return Err(error);
        }
    };
    Ok(RewindPreviewWindow {
        path: output.to_string_lossy().into_owned(),
        duration_ms: u64::try_from(artifact.duration_ms)
            .map_err(|_| "Rewind preview duration is out of range.".to_string())?,
        width: artifact.width,
        height: artifact.height,
    })
}

#[tauri::command]
pub(crate) async fn rewind_preview_discard(app: AppHandle, path: String) -> Result<(), String> {
    let directory = rewind_preview_directory(&app)?;
    let file = resolve_discardable_preview(std::path::Path::new(&path), &directory)?;
    std::fs::remove_file(&file)
        .map_err(|error| format!("could not discard Rewind preview: {error}"))
}

fn resolve_discardable_preview(
    path: &std::path::Path,
    directory: &std::path::Path,
) -> Result<PathBuf, String> {
    let canonical_directory = std::fs::canonicalize(directory)
        .map_err(|error| format!("Rewind preview folder unavailable: {error}"))?;
    let canonical_file = std::fs::canonicalize(path)
        .map_err(|error| format!("Rewind preview file unavailable: {error}"))?;
    if !is_path_inside_directory(&canonical_file, &canonical_directory) || !canonical_file.is_file()
    {
        return Err("Only Rewind preview files can be discarded.".into());
    }
    Ok(canonical_file)
}

// Both arguments must be canonical: `starts_with` compares components lexically, so a raw
// `previews/../secret.mp4` would pass against `previews`.
fn is_path_inside_directory(file: &std::path::Path, directory: &std::path::Path) -> bool {
    file.starts_with(directory)
}

fn materialize(
    app: &AppHandle,
    active: ActiveRewindClip,
    label: &str,
    include_mic: bool,
    include_system_audio: bool,
    recovery: Option<(&str, &str, bool)>,
) -> Result<FinalizedNativeArtifact, String> {
    let mut intervals = active.intervals.clone();
    let mut lease_ended = active.lease_id.is_none();
    let mut graph_pin_ids = Vec::new();
    let mut pinned = BTreeSet::new();
    let outcome = (|| -> Result<FinalizedNativeArtifact, String> {
        if let Some(lease_id) = active.lease_id.as_deref() {
            let fenced = screen_memory::fence_active_for_clip(app)?;
            let closed = app
                .state::<CaptureGraphState>()
                .0
                .lock()
                .map_err(|e| e.to_string())?
                .end_consumer(lease_id)
                .map_err(|e| e.to_string())?;
            lease_ended = true;
            let mut interval = closed.lease.interval;
            interval.ended_elapsed_ms =
                interval.ended_elapsed_ms.min(fenced.graph_ended_elapsed_ms);
            intervals.push(interval);
        }
        if intervals.is_empty() {
            return Err("Rewind-derived clip has no recorded intervals".into());
        }
        let graph_status = app
            .state::<CaptureGraphState>()
            .0
            .lock()
            .map_err(|error| error.to_string())?
            .status_at(std::time::Instant::now())
            .map_err(|error| error.to_string())?;
        if graph_status.coverage_gaps.iter().any(|gap| {
            intervals.iter().any(|interval| {
                gap.interval.started_elapsed_ms < interval.ended_elapsed_ms
                    && gap.interval.ended_elapsed_ms > interval.started_elapsed_ms
                    && active.sources.contains(&gap.source)
            })
        }) {
            return Err("selected Rewind interval contains a recorded coverage gap".into());
        }
        let mut slices = Vec::new();
        let mut first_segment = None;
        let mut duration_ms = 0u128;
        for interval in &intervals {
            let pin = app
                .state::<CaptureGraphState>()
                .0
                .lock()
                .map_err(|e| e.to_string())?
                .pin_interval(interval, Some("rewind-derived clip".into()))
                .map_err(|e| e.to_string())?;
            graph_pin_ids.push(pin.id.clone());
            let segments = screen_memory::finalized_segments_in_graph_interval(
                app,
                interval.started_elapsed_ms,
                interval.ended_elapsed_ms,
            )?;
            for segment in &segments {
                screen_memory::pin_segment(app, &segment.id, &pin.id)?;
                pinned.insert((segment.id.clone(), pin.id.clone()));
            }
            if first_segment.is_none() {
                first_segment = segments.first().cloned();
            }
            slices.extend(validate_and_plan(
                &segments,
                interval.started_elapsed_ms,
                interval.ended_elapsed_ms,
            )?);
            duration_ms += (interval.ended_elapsed_ms - interval.started_elapsed_ms) as u128;
        }
        let output = artifact_path(app, label)?;
        let audio = select_audio(&active.sources, include_mic, include_system_audio)?;
        let first = first_segment
            .as_ref()
            .ok_or_else(|| "no Rewind media selected".to_string())?;
        if let Some((server_url, recording_id, has_camera)) = recovery {
            native_screen::persist_recording_intent(
                &output,
                recording_id,
                server_url,
                native_screen::MP4_RECORDING_MIME_TYPE,
                first.width,
                first.height,
                include_mic || include_system_audio,
                include_mic,
                include_system_audio,
                has_camera,
                24,
                None,
                None,
                true,
                false,
                false,
            )?;
        }
        native_screen::materialize_mp4_slices_exact(&slices, &output, audio)?;
        Ok(FinalizedNativeArtifact::rewind_mp4(
            output,
            duration_ms,
            first.width,
            first.height,
            include_mic,
            include_system_audio,
        ))
    })();
    if !lease_ended {
        if let (Some(lease_id), Ok(mut graph)) = (
            active.lease_id.as_deref(),
            app.state::<CaptureGraphState>().0.lock(),
        ) {
            let _ = graph.end_consumer(lease_id);
        }
    }
    for (segment_id, pin_id) in pinned {
        let _ = screen_memory::unpin_segment(app, &segment_id, &pin_id);
    }
    for pin_id in graph_pin_ids {
        if let Ok(mut graph) = app.state::<CaptureGraphState>().0.lock() {
            graph.release_pin(&pin_id);
        }
    }
    for segment_id in &active.pinned_segments {
        let _ = screen_memory::unpin_segment(app, segment_id, &active.pin_id);
    }
    release_temporary_audio(app, active.temporary_audio);
    sync_passive_cadence_after_clip(app);
    outcome
}

#[tauri::command]
pub(crate) async fn rewind_clip_stop_and_upload(
    app: AppHandle,
    state: State<'_, RewindClipState>,
    server_url: String,
    recording_id: String,
    auth_token: Option<String>,
    cookie: Option<String>,
    upload_mode: Option<String>,
    include_mic: bool,
    include_system_audio: bool,
    has_camera: bool,
    expected_startup_id: Option<String>,
) -> Result<NativeFullscreenUploadResult, String> {
    #[cfg(target_os = "macos")]
    let active = {
        let stop_started = std::time::Instant::now();
        let mut active = take_active(&state, expected_startup_id.as_deref())?;
        if let Err(error) = close_direct_clip_interval(&app, &mut active) {
            if let Some(sink) = active.shared_sink.take() {
                sink.cancel();
            }
            release_active_resources(&app, &mut active);
            return Err(error);
        }
        let uploaded_before_stop = active
            .shared_sink
            .as_ref()
            .and_then(|sink| sink.uploaded_bytes_now());
        crate::logfile::diagnostic(&format!(
            "[rewind-latency] stop boundary accepted in {}ms",
            stop_started.elapsed().as_millis()
        ));
        let mut sink = active
            .shared_sink
            .take()
            .ok_or_else(|| "active Rewind Clip sink is missing".to_string())?;
        if active.retrospective_seconds == 0 {
            let sink_path = sink.path().to_path_buf();
            let (sink_width, sink_height) = sink.dimensions();
            let logical_duration_ms = sink.duration_ms();
            let result = sink.finalize_writer();
            release_active_resources(&app, &mut active);
            let mut result = match result {
                Ok(result) => result,
                Err(error) => {
                    let recovery_error = native_screen::persist_shared_clip_recording(
                        &app,
                        &sink_path,
                        &server_url,
                        &recording_id,
                        logical_duration_ms as u128,
                        Some(sink_width),
                        Some(sink_height),
                        include_mic,
                        include_system_audio,
                        has_camera,
                        crate::config::feature_config(&app).voice_cleanup_enabled && include_mic,
                        Some(&error),
                    )
                    .err();
                    let error = match recovery_error {
                        Some(recovery_error) => {
                            format!("{error}. Recovery metadata also failed: {recovery_error}")
                        }
                        None => error,
                    };
                    native_screen::emit_native_upload_finished(
                        &app,
                        &server_url,
                        &recording_id,
                        false,
                        Some(error.clone()),
                        Some(&sink_path),
                    );
                    return Err(error);
                }
            };
            if let Err(error) = native_screen::persist_shared_clip_recording(
                &app,
                &result.path,
                &server_url,
                &recording_id,
                result.duration_ms as u128,
                Some(result.width),
                Some(result.height),
                include_mic,
                include_system_audio,
                has_camera,
                crate::config::feature_config(&app).voice_cleanup_enabled && include_mic,
                None,
            ) {
                sink.cancel_upload();
                native_screen::emit_native_upload_finished(
                    &app,
                    &server_url,
                    &recording_id,
                    false,
                    Some(error.clone()),
                    Some(&result.path),
                );
                return Err(error);
            }
            result.verification_pending = match sink.finalize_upload(result.duration_ms).await {
                Ok(pending) => pending,
                Err(error) => {
                    let _ = native_screen::persist_shared_clip_recording(
                        &app,
                        &result.path,
                        &server_url,
                        &recording_id,
                        result.duration_ms as u128,
                        Some(result.width),
                        Some(result.height),
                        include_mic,
                        include_system_audio,
                        has_camera,
                        crate::config::feature_config(&app).voice_cleanup_enabled && include_mic,
                        Some(&error),
                    );
                    native_screen::emit_native_upload_finished(
                        &app,
                        &server_url,
                        &recording_id,
                        false,
                        Some(error.clone()),
                        Some(&result.path),
                    );
                    return Err(format!(
                        "{error}. The clip was saved locally and can be retried from the Clips menu."
                    ));
                }
            };
            if let Some(uploaded) = uploaded_before_stop {
                let percent = if result.bytes == 0 {
                    0
                } else {
                    uploaded.saturating_mul(100) / result.bytes
                };
                crate::logfile::diagnostic(&format!(
                    "[rewind-latency] uploaded before Stop: {uploaded}/{} bytes ({percent}%)",
                    result.bytes
                ));
            }
            native_screen::emit_native_upload_finished(
                &app,
                &server_url,
                &recording_id,
                true,
                None,
                Some(&result.path),
            );
            if !result.verification_pending {
                native_screen::clear_shared_clip_recording(&app, &recording_id, &result.path);
            }
            return Ok(result.into_native_upload_result(recording_id));
        }

        if let Err(error) = sink.abandon_for_rewind_materialization().await {
            release_active_resources(&app, &mut active);
            return Err(error);
        }
        active
    };
    #[cfg(not(target_os = "macos"))]
    let active = take_active(&state, expected_startup_id.as_deref())?;
    let artifact = materialize(
        &app,
        active,
        &recording_id,
        include_mic,
        include_system_audio,
        Some((&server_url, &recording_id, has_camera)),
    )?;
    native_screen::persist_shared_clip_recording(
        &app,
        &artifact.path,
        &server_url,
        &recording_id,
        artifact.duration_ms,
        artifact.width,
        artifact.height,
        include_mic,
        include_system_audio,
        has_camera,
        artifact.audio_cleanup_applied,
        None,
    )?;
    let recovery_server_url = server_url.clone();
    let recovery_recording_id = recording_id.clone();
    let artifact_path = artifact.path.clone();
    let result = native_screen::upload_finalized_native_artifact(
        &app,
        &artifact,
        server_url,
        recording_id.clone(),
        auth_token.unwrap_or_default(),
        cookie.unwrap_or_default(),
        NativeUploadMode::from_option(upload_mode),
        include_mic || include_system_audio,
        has_camera,
    )
    .await;
    match &result {
        Ok(upload) if !upload.verification_pending => {
            native_screen::clear_shared_clip_recording(
                &app,
                &recovery_recording_id,
                &artifact_path,
            );
        }
        Err(error) => {
            let _ = native_screen::persist_shared_clip_recording(
                &app,
                &artifact_path,
                &recovery_server_url,
                &recovery_recording_id,
                artifact.duration_ms,
                artifact.width,
                artifact.height,
                include_mic,
                include_system_audio,
                has_camera,
                artifact.audio_cleanup_applied,
                Some(error),
            );
        }
        _ => {}
    }
    result
}

#[tauri::command]
pub(crate) async fn rewind_clip_stop_and_save(
    app: AppHandle,
    state: State<'_, RewindClipState>,
    folder_name: String,
    file_role: String,
    include_mic: bool,
    include_system_audio: bool,
    expected_startup_id: Option<String>,
) -> Result<NativeFullscreenSaveResult, String> {
    #[cfg(target_os = "macos")]
    let active = {
        let stop_started = std::time::Instant::now();
        let mut active = take_active(&state, expected_startup_id.as_deref())?;
        if let Err(error) = close_direct_clip_interval(&app, &mut active) {
            if let Some(sink) = active.shared_sink.take() {
                sink.cancel();
            }
            release_active_resources(&app, &mut active);
            return Err(error);
        }
        eprintln!(
            "[rewind-latency] local stop boundary accepted in {}ms",
            stop_started.elapsed().as_millis()
        );
        let mut sink = active
            .shared_sink
            .take()
            .ok_or_else(|| "active Rewind Clip sink is missing".to_string())?;
        if active.retrospective_seconds == 0 {
            let result = sink.finalize_writer();
            release_active_resources(&app, &mut active);
            let result = result?;
            let artifact = FinalizedNativeArtifact::rewind_mp4(
                result.path,
                result.duration_ms as u128,
                Some(result.width),
                Some(result.height),
                include_mic,
                include_system_audio,
            );
            let saved = native_screen::save_finalized_native_artifact_to_local_export(
                &app,
                &artifact,
                &folder_name,
                &file_role,
            )?;
            native_screen::clear_shared_clip_recording(&app, &folder_name, &artifact.path);
            return Ok(saved);
        }
        if let Err(error) = sink.abandon_for_rewind_materialization().await {
            release_active_resources(&app, &mut active);
            return Err(error);
        }
        active
    };
    #[cfg(not(target_os = "macos"))]
    let active = take_active(&state, expected_startup_id.as_deref())?;
    let artifact = materialize(
        &app,
        active,
        &folder_name,
        include_mic,
        include_system_audio,
        None,
    )?;
    native_screen::save_finalized_native_artifact_to_local_export(
        &app,
        &artifact,
        &folder_name,
        &file_role,
    )
}

#[tauri::command]
pub(crate) fn rewind_clip_cancel(
    app: AppHandle,
    state: State<'_, RewindClipState>,
    startup_id: Option<String>,
) -> Result<(), String> {
    let mut active_state = state.0.lock().map_err(|error| error.to_string())?;
    if startup_id.as_deref().is_some_and(|startup_id| {
        active_state
            .as_ref()
            .is_some_and(|active| active.startup_id.as_str() != startup_id)
    }) {
        return Ok(());
    }
    if active_state.is_none()
        && mark_pending_rewind_clip_cancelled(&state.1, startup_id.as_deref())?
    {
        return Ok(());
    }
    let active = active_state.take();
    drop(active_state);
    if let Some(mut active) = active {
        if let Some(lease_id) = active.lease_id.as_deref() {
            let _ = app
                .state::<CaptureGraphState>()
                .0
                .lock()
                .map_err(|error| error.to_string())?
                .end_consumer(lease_id);
        }
        #[cfg(target_os = "macos")]
        if let Some(sink) = active.shared_sink.take() {
            sink.cancel();
        }
        release_active_resources(&app, &mut active);
    }
    Ok(())
}

pub(crate) fn pin_finalized_segment_if_active(
    app: &AppHandle,
    segment: &ScreenMemorySegmentMetadata,
) -> Result<(), String> {
    let Some(state) = app.try_state::<RewindClipState>() else {
        return Ok(());
    };
    let Ok(mut active) = state.0.try_lock() else {
        return Ok(());
    };
    let Some(active) = active.as_mut() else {
        return Ok(());
    };
    if !active.activated || active.paused {
        return Ok(());
    }
    if segment.graph_ended_elapsed_ms >= active.started_elapsed_ms {
        screen_memory::pin_segment(app, &segment.id, &active.pin_id)?;
        active.pinned_segments.insert(segment.id.clone());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::RewindCaptureMode;

    fn segment(id: &str, start: u64, end: u64) -> ScreenMemorySegmentMetadata {
        ScreenMemorySegmentMetadata {
            id: id.into(),
            path: PathBuf::from(format!("{id}.mp4")),
            file_name: format!("{id}.mp4"),
            mime_type: "video/mp4".into(),
            started_at: String::new(),
            ended_at: String::new(),
            duration_ms: (end - start) as u128,
            width: Some(1280),
            height: Some(720),
            bytes: 1,
            system_audio_path: None,
            microphone_path: None,
            corrupt: false,
            error: None,
            capture_mode: RewindCaptureMode::VisualsAudio,
            exclusion_tainted: false,
            graph_epoch_id: Some("test-epoch".into()),
            graph_started_elapsed_ms: start,
            graph_ended_elapsed_ms: end,
        }
    }

    fn wall_segment(
        id: &str,
        started_at: &str,
        ended_at: &str,
        epoch: &str,
    ) -> ScreenMemorySegmentMetadata {
        let mut value = segment(id, 0, 100);
        value.started_at = started_at.into();
        value.ended_at = ended_at.into();
        value.graph_epoch_id = Some(epoch.into());
        value
    }

    #[test]
    fn slice_math_has_no_pre_roll_and_exact_overlap() {
        let slices =
            validate_and_plan(&[segment("a", 0, 100), segment("b", 100, 200)], 50, 150).unwrap();
        assert_eq!(
            slices,
            vec![
                NativeMediaSlice {
                    path: PathBuf::from("a.mp4"),
                    system_audio_path: None,
                    microphone_path: None,
                    start_ms: 50,
                    end_ms: 100
                },
                NativeMediaSlice {
                    path: PathBuf::from("b.mp4"),
                    system_audio_path: None,
                    microphone_path: None,
                    start_ms: 0,
                    end_ms: 50
                }
            ]
        );
    }

    #[test]
    fn gaps_and_taint_fail_closed() {
        assert!(validate_and_plan(&[segment("a", 0, 100), segment("b", 101, 200)], 0, 200).is_ok());
        assert!(
            validate_and_plan(&[segment("a", 0, 100), segment("b", 103, 200)], 0, 200).is_err()
        );
        assert!(validate_and_plan(&[segment("a", 0, 90), segment("b", 100, 200)], 0, 200).is_err());
        let mut tainted = segment("a", 0, 100);
        tainted.exclusion_tainted = true;
        assert!(validate_and_plan(&[tainted], 0, 100).is_err());
    }

    #[test]
    fn retrospective_choices_are_strictly_bounded() {
        assert!(matches!(30, RETROSPECTIVE_30_SECONDS));
        assert!(matches!(300, RETROSPECTIVE_5_MINUTES));
    }

    #[test]
    fn visuals_reject_audio_and_audio_mode_preserves_each_choice() {
        assert!(select_audio(&[CaptureSource::Screen], true, false).is_err());
        let sources = [
            CaptureSource::Screen,
            CaptureSource::SystemAudio,
            CaptureSource::Microphone,
        ];
        assert_eq!(
            select_audio(&sources, false, false).unwrap(),
            NativeAudioSelection::None
        );
        assert_eq!(
            select_audio(&sources, false, true).unwrap(),
            NativeAudioSelection::System
        );
        assert_eq!(
            select_audio(&sources, true, false).unwrap(),
            NativeAudioSelection::Microphone
        );
        assert_eq!(
            select_audio(&sources, true, true).unwrap(),
            NativeAudioSelection::MixBoth
        );
    }

    #[test]
    fn retained_screen_history_without_complete_audio_exports_video_only() {
        let mut visual = segment("visual", 0, 100);
        visual.capture_mode = RewindCaptureMode::Visuals;
        visual.system_audio_path = Some(PathBuf::from("visual.system.wav"));
        visual.microphone_path = Some(PathBuf::from("visual.mic.wav"));
        let slice = NativeMediaSlice {
            path: PathBuf::from("visual.mp4"),
            system_audio_path: visual.system_audio_path.clone(),
            microphone_path: visual.microphone_path.clone(),
            start_ms: 0,
            end_ms: 100,
        };

        let plan = plan_retained_audio(vec![slice], &[visual], true, true);

        assert!(!plan.include_mic);
        assert!(!plan.include_system_audio);
        assert_eq!(plan.slices.len(), 1);
        assert!(plan.slices[0].system_audio_path.is_none());
        assert!(plan.slices[0].microphone_path.is_none());
    }

    #[test]
    fn retained_screen_history_keeps_microphone_when_system_audio_is_missing() {
        let microphone_path = std::env::current_exe().unwrap();
        let mut visual = segment("visual", 0, 100);
        visual.microphone_path = Some(microphone_path.clone());
        let slice = NativeMediaSlice {
            path: PathBuf::from("visual.mp4"),
            system_audio_path: None,
            microphone_path: Some(microphone_path.clone()),
            start_ms: 0,
            end_ms: 100,
        };

        let plan = plan_retained_audio(vec![slice], &[visual], true, true);

        assert!(plan.include_mic);
        assert!(!plan.include_system_audio);
        assert_eq!(plan.slices[0].microphone_path, Some(microphone_path));
        assert!(plan.slices[0].system_audio_path.is_none());
    }

    #[test]
    fn retained_screen_history_keeps_system_audio_without_an_unrequested_microphone() {
        let system_audio_path = std::env::current_exe().unwrap();
        let mut visual = segment("visual", 0, 100);
        visual.system_audio_path = Some(system_audio_path.clone());
        let slice = NativeMediaSlice {
            path: PathBuf::from("visual.mp4"),
            system_audio_path: Some(system_audio_path.clone()),
            microphone_path: None,
            start_ms: 0,
            end_ms: 100,
        };

        let plan = plan_retained_audio(vec![slice], &[visual], false, true);

        assert!(!plan.include_mic);
        assert!(plan.include_system_audio);
        assert!(plan.slices[0].microphone_path.is_none());
        assert_eq!(plan.slices[0].system_audio_path, Some(system_audio_path));
    }

    #[test]
    fn retained_screen_history_keeps_audio_from_each_segment_that_has_it() {
        let available_audio_path = std::env::current_exe().unwrap();
        let mut system_only = segment("system-only", 0, 50);
        system_only.system_audio_path = Some(available_audio_path.clone());
        let mut microphone_only = segment("microphone-only", 50, 100);
        microphone_only.microphone_path = Some(available_audio_path.clone());
        let mut visuals_only = segment("visuals-only", 100, 150);
        visuals_only.capture_mode = RewindCaptureMode::Visuals;
        visuals_only.system_audio_path = Some(available_audio_path.clone());
        visuals_only.microphone_path = Some(available_audio_path.clone());

        let selected = [system_only, microphone_only, visuals_only];
        let slices = selected
            .iter()
            .map(|segment| NativeMediaSlice {
                path: segment.path.clone(),
                system_audio_path: segment.system_audio_path.clone(),
                microphone_path: segment.microphone_path.clone(),
                start_ms: 0,
                end_ms: 50,
            })
            .collect();
        let plan = plan_retained_audio(slices, &selected, true, true);

        assert!(plan.include_mic);
        assert!(plan.include_system_audio);
        assert_eq!(
            plan.slices[0].system_audio_path,
            Some(available_audio_path.clone())
        );
        assert!(plan.slices[0].microphone_path.is_none());
        assert!(plan.slices[1].system_audio_path.is_none());
        assert_eq!(plan.slices[1].microphone_path, Some(available_audio_path));
        assert!(plan.slices[2].system_audio_path.is_none());
        assert!(plan.slices[2].microphone_path.is_none());
    }

    #[test]
    fn ordered_intervals_exclude_paused_media() {
        let segments = [
            segment("before", 0, 100),
            segment("paused", 100, 200),
            segment("after", 200, 300),
        ];
        let mut slices = validate_and_plan(&segments, 0, 100).unwrap();
        slices.extend(validate_and_plan(&segments, 200, 300).unwrap());
        assert_eq!(slices.len(), 2);
        assert_eq!(slices[0].path, PathBuf::from("before.mp4"));
        assert_eq!(slices[1].path, PathBuf::from("after.mp4"));
    }

    #[test]
    fn wall_clock_planning_crosses_capture_graph_epochs() {
        let started = DateTime::parse_from_rfc3339("2026-07-19T10:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let ended = DateTime::parse_from_rfc3339("2026-07-19T10:00:00.200Z")
            .unwrap()
            .with_timezone(&Utc);
        let segments = [
            wall_segment(
                "before-restart",
                "2026-07-19T10:00:00Z",
                "2026-07-19T10:00:00.100Z",
                "epoch-before-restart",
            ),
            wall_segment(
                "after-restart",
                "2026-07-19T10:00:00.100Z",
                "2026-07-19T10:00:00.200Z",
                "epoch-after-restart",
            ),
        ];
        let (slices, selected) = validate_and_plan_wall_clock(&segments, started, ended).unwrap();
        assert_eq!(slices.len(), 2);
        assert_eq!(selected[0].id, "before-restart");
        assert_eq!(selected[1].id, "after-restart");
    }

    #[test]
    fn wall_clock_planning_uses_graph_continuity_across_rotation_skew() {
        let started = DateTime::parse_from_rfc3339("2026-07-19T10:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let ended = DateTime::parse_from_rfc3339("2026-07-19T10:00:00.200Z")
            .unwrap()
            .with_timezone(&Utc);
        let first = wall_segment(
            "before-rotation",
            "2026-07-19T10:00:00Z",
            "2026-07-19T10:00:00.100Z",
            "same-epoch",
        );
        let mut second = wall_segment(
            "after-rotation",
            "2026-07-19T10:00:00.150Z",
            "2026-07-19T10:00:00.250Z",
            "same-epoch",
        );
        second.graph_started_elapsed_ms = 100;
        second.graph_ended_elapsed_ms = 200;
        let (slices, selected) =
            validate_and_plan_wall_clock(&[first, second], started, ended).unwrap();
        assert_eq!(slices.len(), 2);
        assert_eq!(selected[1].id, "after-rotation");
        assert_eq!(slices[1].start_ms, 0);
        assert_eq!(slices[1].end_ms, 100);
    }

    #[test]
    fn wall_clock_planning_rejects_real_gaps() {
        let started = DateTime::parse_from_rfc3339("2026-07-19T10:00:00Z")
            .unwrap()
            .with_timezone(&Utc);
        let ended = DateTime::parse_from_rfc3339("2026-07-19T10:00:00.200Z")
            .unwrap()
            .with_timezone(&Utc);
        let mut first = wall_segment(
            "a",
            "2026-07-19T10:00:00Z",
            "2026-07-19T10:00:00.090Z",
            "one",
        );
        first.graph_ended_elapsed_ms = 90;
        let segments = [
            first,
            wall_segment(
                "b",
                "2026-07-19T10:00:00.100Z",
                "2026-07-19T10:00:00.200Z",
                "two",
            ),
        ];
        assert!(validate_and_plan_wall_clock(&segments, started, ended).is_err());
    }

    #[test]
    fn a_busy_or_present_clip_defers_passive_cadence_transitions() {
        assert!(!clip_attached(Some(false), Some(false)));
        assert!(clip_attached(Some(true), Some(false)));
        assert!(clip_attached(Some(false), Some(true)));
        assert!(clip_attached(None, Some(false)));
        assert!(clip_attached(Some(false), None));
    }

    #[test]
    fn clip_slots_read_as_one_snapshot_and_count_a_busy_slot_as_attached() {
        let active: Mutex<Option<u8>> = Mutex::new(None);
        let pending: Mutex<Option<u8>> = Mutex::new(None);
        assert!(!clip_slots_attached(&active, &pending));

        *pending.lock().unwrap() = Some(1);
        assert!(clip_slots_attached(&active, &pending));

        {
            let mut active_guard = active.lock().unwrap();
            assert!(clip_slots_attached(&active, &pending));
            *active_guard = Some(1);
        }
        *pending.lock().unwrap() = None;
        assert!(clip_slots_attached(&active, &pending));

        *active.lock().unwrap() = None;
        let pending_guard = pending.lock().unwrap();
        assert!(clip_slots_attached(&active, &pending));
        drop(pending_guard);
        assert!(!clip_slots_attached(&active, &pending));
    }

    #[test]
    fn post_clip_cadence_sync_never_holds_up_clip_cleanup() {
        let transition = std::sync::Arc::new(Mutex::new(()));
        let rotation = transition.lock().unwrap();
        let (ran, finished) = std::sync::mpsc::channel();
        let worker_transition = std::sync::Arc::clone(&transition);
        run_off_caller_thread(move || {
            let _transition = worker_transition.lock().unwrap();
            ran.send(()).unwrap();
        });
        assert!(finished
            .recv_timeout(std::time::Duration::from_millis(50))
            .is_err());
        drop(rotation);
        finished
            .recv_timeout(std::time::Duration::from_secs(5))
            .expect("the deferred sync runs once the transition lock is free");
    }

    #[test]
    fn cancellation_marks_only_the_matching_in_flight_startup() {
        let pending = Mutex::new(Some(PendingRewindClipPreparation {
            startup_id: "startup-current".into(),
            cancelled: false,
        }));
        let guard = PendingRewindClipPreparationGuard {
            pending: &pending,
            startup_id: "startup-current".into(),
        };

        assert!(!mark_pending_rewind_clip_cancelled(&pending, Some("startup-old")).unwrap());
        assert!(mark_pending_rewind_clip_cancelled(&pending, Some("startup-current")).unwrap());
        assert!(pending.lock().unwrap().as_ref().unwrap().cancelled);

        drop(guard);
        assert!(pending.lock().unwrap().is_none());
    }

    #[test]
    fn cancelled_pending_startup_blocks_retry_until_cleanup_finishes() {
        let pending = Mutex::new(Some(PendingRewindClipPreparation {
            startup_id: "startup-cancelled".into(),
            cancelled: true,
        }));
        let old_guard = PendingRewindClipPreparationGuard {
            pending: &pending,
            startup_id: "startup-cancelled".into(),
        };

        assert!(reserve_pending_rewind_clip_preparation(&pending, "startup-retry").is_err());
        assert_eq!(
            pending.lock().unwrap().as_ref().unwrap().startup_id,
            "startup-cancelled"
        );

        drop(old_guard);
        assert!(pending.lock().unwrap().is_none());
        reserve_pending_rewind_clip_preparation(&pending, "startup-retry").unwrap();
        assert_eq!(
            pending.lock().unwrap().as_ref().unwrap().startup_id,
            "startup-retry"
        );
        assert!(reserve_pending_rewind_clip_preparation(&pending, "startup-3").is_err());
    }

    #[test]
    fn expired_preview_cleanup_removes_files() {
        let directory = std::env::temp_dir().join(format!(
            "clips-rewind-preview-test-{}",
            Utc::now().timestamp_micros()
        ));
        std::fs::create_dir_all(&directory).unwrap();
        let preview = directory.join("preview.mp4");
        std::fs::write(&preview, b"preview").unwrap();
        cleanup_expired_preview_artifacts(&directory, std::time::Duration::ZERO).unwrap();
        assert!(!preview.exists());
        let _ = std::fs::remove_dir_all(directory);
    }

    #[test]
    fn rewind_preview_window_accepts_utc_and_offset_ranges_up_to_five_minutes() {
        assert!(validate_preview_window("2026-10-09T12:00:00Z", "2026-10-09T12:00:30Z").is_ok());
        assert!(
            validate_preview_window("2026-10-09T08:00:00-04:00", "2026-10-09T12:00:30Z").is_ok()
        );
        assert!(validate_preview_window("2026-10-09T11:55:00Z", "2026-10-09T12:00:00Z").is_ok());
    }

    #[test]
    fn rewind_preview_window_rejects_bad_ranges_with_clear_errors() {
        let empty = validate_preview_window("2026-10-09T12:00:00Z", "2026-10-09T12:00:00Z");
        assert_eq!(
            empty.unwrap_err(),
            "Rewind preview end must be after its start."
        );
        let reversed = validate_preview_window("2026-10-09T12:00:30Z", "2026-10-09T12:00:00Z");
        assert_eq!(
            reversed.unwrap_err(),
            "Rewind preview end must be after its start."
        );
        let too_long = validate_preview_window("2026-10-09T12:00:00Z", "2026-10-09T12:05:00.001Z");
        assert_eq!(
            too_long.unwrap_err(),
            "Rewind preview must be 5 minutes or shorter."
        );
        let not_rfc3339 = validate_preview_window("2026-10-09 12:00:00", "2026-10-09T12:00:30Z");
        assert_eq!(
            not_rfc3339.unwrap_err(),
            "Rewind preview start must be an RFC3339 timestamp."
        );
        let bad_end = validate_preview_window("2026-10-09T12:00:00Z", "soon");
        assert_eq!(
            bad_end.unwrap_err(),
            "Rewind preview end must be an RFC3339 timestamp."
        );
    }

    #[test]
    fn rewind_preview_inside_check_is_component_based() {
        let directory = std::path::Path::new("/data/rewind-previews");
        assert!(is_path_inside_directory(
            std::path::Path::new("/data/rewind-previews/preview-1.mp4"),
            directory
        ));
        assert!(!is_path_inside_directory(
            std::path::Path::new("/data/rewind-previews-old/preview-1.mp4"),
            directory
        ));
        assert!(!is_path_inside_directory(
            std::path::Path::new("/data/screen-memory/segments/a.mp4"),
            directory
        ));
    }

    #[test]
    fn rewind_preview_directory_is_the_one_the_sweeps_clear() {
        let local = std::env::temp_dir().join(format!(
            "clips-rewind-preview-dir-test-{}",
            Utc::now().timestamp_micros()
        ));
        let directory = rewind_preview_directory_in(&local);
        assert_eq!(directory, local.join("rewind-previews"));
        std::fs::create_dir_all(&directory).unwrap();
        let preview = directory.join("preview.mp4");
        std::fs::write(&preview, b"preview").unwrap();
        remove_preview_directory(&directory).unwrap();
        assert!(!preview.exists());
        assert!(!directory.exists());
        remove_preview_directory(&directory).unwrap();
        let _ = std::fs::remove_dir_all(local);
    }

    #[test]
    fn rewind_preview_discard_only_removes_files_inside_previews() {
        let base = std::env::temp_dir().join(format!(
            "clips-rewind-preview-discard-test-{}",
            Utc::now().timestamp_micros()
        ));
        let previews = base.join("previews");
        std::fs::create_dir_all(&previews).unwrap();
        let inside = previews.join("preview-inside.mp4");
        let outside = base.join("outside.mp4");
        std::fs::write(&inside, b"preview").unwrap();
        std::fs::write(&outside, b"not a preview").unwrap();

        let traversal = previews.join("..").join("outside.mp4");
        assert!(resolve_discardable_preview(&traversal, &previews).is_err());
        assert!(resolve_discardable_preview(&outside, &previews).is_err());
        assert!(resolve_discardable_preview(&previews, &previews).is_err());
        assert!(resolve_discardable_preview(&previews.join("missing.mp4"), &previews).is_err());
        assert!(outside.exists());

        let resolved = resolve_discardable_preview(&inside, &previews).unwrap();
        std::fs::remove_file(&resolved).unwrap();
        assert!(!inside.exists());

        #[cfg(unix)]
        {
            let link = previews.join("preview-link.mp4");
            std::os::unix::fs::symlink(&outside, &link).unwrap();
            assert!(resolve_discardable_preview(&link, &previews).is_err());
            assert!(outside.exists());
        }

        let _ = std::fs::remove_dir_all(base);
    }

    #[test]
    fn a_stale_stop_leaves_the_newer_clip_running() {
        let slot = Mutex::new(Some("startup-new".to_string()));

        let stale = take_owned_clip(&slot, Some("startup-old"), |id| id.as_str());

        assert!(stale.unwrap_err().starts_with(REWIND_CLIP_OWNERSHIP_CHANGED));
        assert_eq!(slot.lock().unwrap().as_deref(), Some("startup-new"));
        assert_eq!(
            take_owned_clip(&slot, Some("startup-new"), |id| id.as_str()).unwrap(),
            "startup-new"
        );
        assert!(slot.lock().unwrap().is_none());
    }
}
